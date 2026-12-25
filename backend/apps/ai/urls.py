import json
from django.urls import path
from rest_framework import serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from apps.core.permissions import IsOwner
from .gemini_service import AIServiceError, extract_pdf_text_in_memory, generate_text, get_gemini_diagnostics
from .models import AIConversation, AIMessage, AIUsageLog


class AIMessageSerializer(serializers.ModelSerializer):
    class Meta:
        model = AIMessage
        fields = ["id", "role", "content", "created_at"]


class AIConversationSerializer(serializers.ModelSerializer):
    messages = AIMessageSerializer(many=True, read_only=True)

    class Meta:
        model = AIConversation
        fields = [
            "id",
            "title",
            "mode",
            "attached_resume_id",
            "attached_interview_id",
            "attached_job_description",
            "messages",
            "created_at",
            "updated_at",
        ]


class AIConversationViewSet(viewsets.ModelViewSet):
    serializer_class = AIConversationSerializer
    permission_classes = [IsOwner]

    def get_queryset(self):
        return AIConversation.objects.filter(owner=self.request.user)

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)

    @action(detail=True, methods=["post"], url_path="messages")
    def add_message(self, request, pk=None):
        conv = self.get_object()
        role = request.data.get("role", "user")
        content = str(request.data.get("content", "")).strip()
        if role not in ("user", "assistant") or not content:
            return Response({"error": "Valid role and non-empty content are required."}, status=400)
        msg = AIMessage.objects.create(conversation=conv, role=role, content=content)
        conv.save(update_fields=["updated_at"])
        return Response(AIMessageSerializer(msg).data, status=status.HTTP_201_CREATED)


class AIUsageView(APIView):
    def get(self, request):
        total = AIUsageLog.objects.filter(user=request.user, succeeded=True).count()
        return Response({"total_requests": total})


class AIDiagnosticsView(APIView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "ai"

    def get(self, request):
        check_live = request.query_params.get("live") == "1"
        return Response(get_gemini_diagnostics(check_connectivity=check_live))


# 1. Contextual Resume AI Writing Assistant
class ResumeAssistView(APIView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "ai"

    ACTION_INSTRUCTIONS = {
        "improve": "Improve clarity, precision, and sentence flow while keeping the exact meaning.",
        "grammar": "Fix grammar, spelling, and punctuation errors only. Preserve voice and facts.",
        "professional": "Rewrite in a crisp, formal, executive-ready professional tone.",
        "shorten": "Make this more concise and punchy without dropping important verified facts.",
        "expand": "Elaborate on how the described work is structured or delivered without inventing metrics or new tools.",
        "summary": "Draft a focused 2-3 sentence professional summary strictly based on the provided experience and skills.",
        "bullets": "Refine into sharp, scannable resume bullet points starting with strong action verbs.",
        "action_verbs": "Replace weak verbs with strong, accurate action verbs.",
        "achievements": "Highlight concrete outcomes already present in the text. Do NOT fabricate numbers or percentages.",
        "tailor": "Align phrasing with target job description terminology ONLY where truthfully supported by the user text.",
        "paragraph_to_bullets": "Convert the paragraph into 3-5 clear bullet points (one per line starting with '• ').",
    }

    def post(self, request):
        action_name = request.data.get("action")
        content = request.data.get("content", "")
        context = request.data.get("context", "")
        job_description = request.data.get("jobDescription", "")
        if not action_name or (not isinstance(content, str) and not context):
            return Response({"error": "Missing required action or content."}, status=400)
        instruction = self.ACTION_INSTRUCTIONS.get(action_name, self.ACTION_INSTRUCTIONS["improve"])
        try:
            result = generate_text(
                user=request.user,
                feature=f"resume.{action_name}",
                system_instruction=(
                    "You are CareerPilot AI, a rigorous, truthful resume editor. "
                    "Never invent qualifications, employers, degrees, certifications, skills, dates, or numerical metrics. "
                    "Return JSON with keys: suggestion, rationale, caution."
                ),
                prompt=json.dumps({
                    "task": instruction,
                    "originalText": content,
                    "profileContext": context,
                    "targetJobDescription": job_description,
                }),
                expect_json=True,
                fallback={"suggestion": content, "rationale": "Refined phrasing for clarity.", "caution": ""},
            )
            return Response(result)
        except AIServiceError as exc:
            return Response({"error": exc.message}, status=exc.status_code)


# 2. PDF Text Extraction (in-memory only, 5MB limit)
class ExtractPDFView(APIView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "ai"

    def post(self, request):
        b64 = request.data.get("base64", "")
        mime_type = request.data.get("mimeType", "application/pdf")
        file_name = request.data.get("fileName", "resume.pdf")
        if not b64 or not isinstance(b64, str):
            return Response({"error": "No PDF payload provided."}, status=400)
        if mime_type and mime_type != "application/pdf":
            return Response({"error": "Only application/pdf files are supported on this endpoint."}, status=400)
        try:
            text = extract_pdf_text_in_memory(user=request.user, base64_data=b64, file_name=file_name)
            return Response({"text": text})
        except AIServiceError as exc:
            return Response({"error": exc.message}, status=exc.status_code)


# 3. ATS Intelligence Deep Analysis
class ATSAnalyzeView(APIView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "ai"

    def post(self, request):
        resume_text = str(request.data.get("resumeText", "")).strip()
        if not resume_text:
            return Response({"error": "Resume text is required."}, status=400)
        try:
            result = generate_text(
                user=request.user,
                feature="ats.analyze",
                system_instruction=(
                    "You are an objective resume/ATS reviewer. Ground feedback strictly in the resume and job description. "
                    "Never fabricate experience or advise listing unpossessed skills. Return JSON with keys: "
                    "executiveSummary (string), criticalIssues (array), improvementSuggestions (array), "
                    "sectionFeedback (array of {section,status,note}), jobComparisons (array of {requirement,alignment,evidence}), "
                    "proposedRewrite (string)."
                ),
                prompt=json.dumps({
                    "jobTitle": request.data.get("jobTitle", "Target Role"),
                    "jobDescription": str(request.data.get("jobDescription", ""))[:6000],
                    "deterministicChecks": request.data.get("deterministicSummary", {}),
                    "resumeText": resume_text[:14000],
                }),
                expect_json=True,
            )
            return Response(result)
        except AIServiceError as exc:
            return Response({"error": exc.message}, status=exc.status_code)


# 4. Adaptive AI Interviewer Next Question
class InterviewNextView(APIView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "ai"

    def post(self, request):
        config = request.data.get("config") or {}
        if not config.get("jobRole"):
            return Response({"error": "Interview role configuration is required."}, status=400)
        lang_note = (
            "Respond strictly in natural, professional Tamil (தமிழ்) while keeping standard technical terms readable."
            if config.get("language") == "ta"
            else "Respond strictly in clear, professional English."
        )
        try:
            result = generate_text(
                user=request.user,
                feature="interview.next",
                system_instruction=(
                    f"You are an adaptive mock interviewer conducting a {config.get('mode')} interview for a "
                    f"{config.get('experienceLevel')} {config.get('jobRole')} role at {config.get('difficulty')} difficulty. "
                    f"{lang_note} Ask ONE focused question. Do NOT infer emotions, honesty, personality, or hiring suitability. "
                    "Return JSON with keys: acknowledgment, question, competency, hint, followUpReason."
                ),
                prompt=json.dumps({
                    "questionNumber": int(request.data.get("questionIndex", 0)) + 1,
                    "totalQuestions": config.get("questionCount", 5),
                    "realisticMode": bool(config.get("realisticMode", False)),
                    "resumeContext": str(config.get("resumeContext", ""))[:4000],
                    "jobDescription": str(config.get("jobDescription", ""))[:4000],
                    "previousTurns": request.data.get("history", []),
                }),
                expect_json=True,
            )
            return Response(result)
        except AIServiceError as exc:
            return Response({"error": exc.message}, status=exc.status_code)


# 5. Interview Evaluation Report (transcript-only)
class InterviewReportView(APIView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "ai"

    def post(self, request):
        config = request.data.get("config") or {}
        lang_note = (
            "Write feedback in Tamil (தமிழ்) with clear technical terms."
            if config.get("language") == "ta"
            else "Write feedback in clear English."
        )
        try:
            result = generate_text(
                user=request.user,
                feature="interview.report",
                system_instruction=(
                    f"Evaluate a practice mock interview transcript ONLY. {lang_note} "
                    "Score technical accuracy, relevance, clarity, and problem solving. "
                    "Do NOT infer emotions, honesty, personality, facial appearance, voice traits, or hiring suitability. "
                    "Return JSON with keys: overallScore, technicalKnowledge, answerRelevance, communicationClarity, "
                    "problemSolving, starAnalysis, strengths, improvements, questionFeedback (array of {question,score,feedback,suggestedAnswer}), "
                    "recommendedTopics, nextPlan."
                ),
                prompt=json.dumps({"config": config, "transcript": request.data.get("history", [])}),
                expect_json=True,
            )
            return Response(result)
        except AIServiceError as exc:
            return Response({"error": exc.message}, status=exc.status_code)


# 6. Career Copilot Chat
class CopilotChatView(APIView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "ai"

    def post(self, request):
        messages = request.data.get("messages", [])
        context = request.data.get("userContext", {})
        mode = context.get("mode", "Career Advisor")
        transcript = "\n\n".join(
            f"{m.get('role', 'user').title()}: {m.get('content', '')}" for m in messages[-12:]
        )
        try:
            reply = generate_text(
                user=request.user,
                feature=f"copilot.{mode}",
                system_instruction=(
                    f"You are CareerPilot AI operating as a {mode}. "
                    "Ground advice in provided user context. Never invent credentials or guarantee hiring outcomes."
                ),
                prompt=f"Context: {json.dumps(context)[:4000]}\n\nConversation:\n{transcript}",
            )
            return Response({"reply": reply})
        except AIServiceError as exc:
            return Response({"error": exc.message}, status=exc.status_code)


# 7. Tailored Cover Letter Generator
class CoverLetterGenerateView(APIView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "ai"

    def post(self, request):
        try:
            content = generate_text(
                user=request.user,
                feature="cover_letter.generate",
                system_instruction=(
                    "Write a crisp, authentic, non-generic cover letter strictly grounded in the candidate resume facts. "
                    "Do NOT invent employers, degrees, metrics, or skills. Keep under 350 words with clean paragraphs."
                ),
                prompt=json.dumps({
                    "company": request.data.get("company", ""),
                    "role": request.data.get("role", ""),
                    "tone": request.data.get("tone", "professional"),
                    "resumeSummary": str(request.data.get("resumeSummary", ""))[:4000],
                    "jobDescription": str(request.data.get("jobDescription", ""))[:4000],
                }),
            )
            return Response({"content": content})
        except AIServiceError as exc:
            return Response({"error": exc.message}, status=exc.status_code)


# 8. Personalized Career Roadmap Generator
class RoadmapGenerateView(APIView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "ai"

    def post(self, request):
        try:
            result = generate_text(
                user=request.user,
                feature="roadmap.generate",
                system_instruction=(
                    "Create a realistic 6-milestone career progression roadmap divided into phases "
                    "(Foundation, Core Mastery, Portfolio, Interview Readiness). Do NOT fabricate course URLs. "
                    "Return JSON with key: milestones (array of {title, phase, durationWeeks, description, deliverable})."
                ),
                prompt=json.dumps({
                    "currentRole": request.data.get("currentRole", ""),
                    "desiredRole": request.data.get("desiredRole", ""),
                    "skills": request.data.get("skills", []),
                    "weeklyHours": request.data.get("weeklyHours", ""),
                }),
                expect_json=True,
                fallback={"milestones": []},
            )
            return Response(result)
        except AIServiceError as exc:
            return Response({"error": exc.message}, status=exc.status_code)


# 9. Coding Arena Static AI Review (never executes submitted code server-side)
class CodeReviewView(APIView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "ai"

    def post(self, request):
        code = str(request.data.get("code", ""))[:10000]
        try:
            result = generate_text(
                user=request.user,
                feature="coding.review",
                system_instruction=(
                    "Provide a structured static code review as JSON (verdict, timeComplexity, spaceComplexity, "
                    "strengths, issues, improvedHint). Never pretend to execute submitted code."
                ),
                prompt=json.dumps({
                    "problemTitle": request.data.get("problemTitle", ""),
                    "problemPrompt": request.data.get("problemPrompt", ""),
                    "language": request.data.get("language", "python"),
                    "code": code,
                }),
                expect_json=True,
            )
            if isinstance(result, dict):
                result["reviewType"] = "ai-static-review"
            return Response(result)
        except AIServiceError as exc:
            return Response({"error": exc.message}, status=exc.status_code)


# 10. Coding Arena Hint / Solution Explanation
class CodingExplainView(APIView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "ai"

    def post(self, request):
        mode = request.data.get("mode", "hint")
        sys_prompt = (
            "Provide one concise, actionable hint for solving this interview coding problem without revealing the full solution."
            if mode == "hint"
            else "Explain the optimal approach, step-by-step reasoning, time complexity, space complexity, and key edge cases clearly."
        )
        try:
            result = generate_text(
                user=request.user,
                feature=f"coding.{mode}",
                system_instruction=f"{sys_prompt} Return JSON with keys: explanation, timeComplexity, spaceComplexity.",
                prompt=json.dumps({
                    "problemTitle": request.data.get("problemTitle", ""),
                    "problemPrompt": request.data.get("problemPrompt", ""),
                    "language": request.data.get("language", "python"),
                    "currentCode": str(request.data.get("code", ""))[:6000],
                }),
                expect_json=True,
            )
            return Response(result)
        except AIServiceError as exc:
            return Response({"error": exc.message}, status=exc.status_code)


# 11. AI-Assisted Skill Assessment Generator
class AssessmentGenerateView(APIView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "ai"

    def post(self, request):
        n = min(6, max(3, int(request.data.get("count", 4) or 4)))
        try:
            result = generate_text(
                user=request.user,
                feature="assessment.generate",
                system_instruction=(
                    "Generate accurate, non-ambiguous technical assessment questions with 4 options, exact correctIndex (0-3), "
                    "and concise educational explanation. Return JSON with key: questions (array of {topic, prompt, options, correctIndex, explanation})."
                ),
                prompt=json.dumps({
                    "topic": request.data.get("topic", "JavaScript"),
                    "difficulty": request.data.get("difficulty", "Standard"),
                    "questionType": request.data.get("questionType", "Scenario-based"),
                    "count": n,
                }),
                expect_json=True,
                fallback={"questions": []},
            )
            return Response(result)
        except AIServiceError as exc:
            return Response({"error": exc.message}, status=exc.status_code)


# 12. Cover Letter Refine Actions
class CoverLetterActionView(APIView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "ai"

    def post(self, request):
        original = str(request.data.get("content", ""))
        try:
            content = generate_text(
                user=request.user,
                feature="cover_letter.refine",
                system_instruction=(
                    "Revise the cover letter per the requested action. "
                    "Never fabricate employer facts, applicant employers, degrees, metrics, or skills. Return plain text only."
                ),
                prompt=json.dumps({
                    "action": request.data.get("action", "improve"),
                    "tone": request.data.get("tone", ""),
                    "role": request.data.get("role", ""),
                    "company": request.data.get("company", ""),
                    "content": original[:8000],
                }),
            )
            return Response({"content": content or original})
        except AIServiceError as exc:
            return Response({"error": exc.message}, status=exc.status_code)


# 13. Prepare for This Job AI Workflow
class PrepareJobView(APIView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "ai"

    def post(self, request):
        try:
            result = generate_text(
                user=request.user,
                feature="pipeline.prepare_job",
                system_instruction=(
                    "You are CareerPilot AI preparing a candidate for a specific job application. Analyze the job description "
                    "strictly against the provided resume. Never invent qualifications, skills, or metrics. Return JSON with keys: "
                    "summary, missingSkills, resumeImprovements, coverLetterDraft, interviewQuestions, prepChecklist."
                ),
                prompt=json.dumps({
                    "company": request.data.get("company", ""),
                    "role": request.data.get("role", ""),
                    "jobDescription": str(request.data.get("jobDescription", ""))[:6000],
                    "resumeText": str(request.data.get("resumeText", ""))[:6000],
                }),
                expect_json=True,
            )
            return Response(result)
        except AIServiceError as exc:
            return Response({"error": exc.message}, status=exc.status_code)


urlpatterns = [
    path("conversations/", AIConversationViewSet.as_view({"get": "list", "post": "create"})),
    path(
        "conversations/<uuid:pk>/",
        AIConversationViewSet.as_view({"get": "retrieve", "patch": "partial_update", "delete": "destroy"}),
    ),
    path(
        "conversations/<uuid:pk>/messages/",
        AIConversationViewSet.as_view({"post": "add_message"}),
        name="ai-conversation-messages",
    ),
    path("usage/", AIUsageView.as_view(), name="ai-usage"),
    path("diagnostics/", AIDiagnosticsView.as_view(), name="ai-diagnostics"),
    # All 13 Gemini endpoints migrated from server.ts
    path("resume-assist/", ResumeAssistView.as_view(), name="ai-resume-assist"),
    path("extract-pdf/", ExtractPDFView.as_view(), name="ai-extract-pdf"),
    path("ats-analyze/", ATSAnalyzeView.as_view(), name="ai-ats-analyze"),
    path("interview/next/", InterviewNextView.as_view(), name="ai-interview-next"),
    path("interview/report/", InterviewReportView.as_view(), name="ai-interview-report"),
    path("copilot/", CopilotChatView.as_view(), name="ai-copilot"),
    path("cover-letter/", CoverLetterGenerateView.as_view(), name="ai-cover-letter"),
    path("roadmap/", RoadmapGenerateView.as_view(), name="ai-roadmap"),
    path("code-review/", CodeReviewView.as_view(), name="ai-code-review"),
    path("coding-explain/", CodingExplainView.as_view(), name="ai-coding-explain"),
    path("assessment-generate/", AssessmentGenerateView.as_view(), name="ai-assessment-generate"),
    path("cover-letter-action/", CoverLetterActionView.as_view(), name="ai-cover-letter-action"),
    path("prepare-job/", PrepareJobView.as_view(), name="ai-prepare-job"),
]
