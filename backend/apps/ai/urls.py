from django.urls import path
from rest_framework import serializers, viewsets
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from apps.core.permissions import IsOwner
from .gemini_service import AIServiceError, generate_text
from .models import AIConversation, AIMessage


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
                    "Never invent user credentials or guarantee hiring outcomes."
                ),
                prompt=f"Context: {context}\n\nConversation:\n{transcript}",
            )
            return Response({"reply": reply})
        except AIServiceError as exc:
            return Response({"error": exc.message}, status=exc.status_code)


class CodeReviewView(APIView):
    """AI-assisted static code review ONLY. Never executes submitted code server-side."""

    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "ai"

    def post(self, request):
        code = str(request.data.get("code", ""))[:10000]
        problem = str(request.data.get("problemTitle", ""))
        language = str(request.data.get("language", "python"))
        try:
            result = generate_text(
                user=request.user,
                feature="coding.review",
                system_instruction=(
                    "Provide a structured static code review (verdict, timeComplexity, spaceComplexity, "
                    "strengths, issues, improvedHint) as JSON. Note that this is an AI review, not execution."
                ),
                prompt=f"Problem: {problem}\nLanguage: {language}\nCode:\n{code}",
                expect_json=True,
            )
            result["reviewType"] = "ai-static-review"
            return Response(result)
        except AIServiceError as exc:
            return Response({"error": exc.message}, status=exc.status_code)


urlpatterns = [
    path("conversations/", AIConversationViewSet.as_view({"get": "list", "post": "create"})),
    path(
        "conversations/<uuid:pk>/",
        AIConversationViewSet.as_view({"get": "retrieve", "patch": "partial_update", "delete": "destroy"}),
    ),
    path("copilot/", CopilotChatView.as_view(), name="ai-copilot"),
    path("code-review/", CodeReviewView.as_view(), name="ai-code-review"),
]
