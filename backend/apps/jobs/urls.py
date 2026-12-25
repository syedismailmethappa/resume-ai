from django.urls import include, path
from rest_framework import serializers, status, viewsets
from rest_framework.response import Response
from rest_framework.routers import DefaultRouter
from rest_framework.views import APIView
from apps.ai.models import AIUsageLog
from apps.core.permissions import IsOwner
from apps.interviews.models import CodingProgress, InterviewSession, SkillAssessmentAttempt
from apps.resumes.models import ATSAnalysis, Resume
from .models import ActivityEntry, JobApplication, Notification, Portfolio, RoadmapMilestone


class JobApplicationSerializer(serializers.ModelSerializer):
    class Meta:
        model = JobApplication
        exclude = ["owner"]


class RoadmapMilestoneSerializer(serializers.ModelSerializer):
    class Meta:
        model = RoadmapMilestone
        exclude = ["owner"]


class PortfolioSerializer(serializers.ModelSerializer):
    class Meta:
        model = Portfolio
        exclude = ["owner"]


class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        exclude = ["owner"]


class ActivityEntrySerializer(serializers.ModelSerializer):
    class Meta:
        model = ActivityEntry
        exclude = ["owner"]


class OwnedModelViewSet(viewsets.ModelViewSet):
    permission_classes = [IsOwner]

    def get_queryset(self):
        return self.queryset.filter(owner=self.request.user)

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)


class JobApplicationViewSet(OwnedModelViewSet):
    queryset = JobApplication.objects.all()
    serializer_class = JobApplicationSerializer
    filterset_fields = ["stage", "priority"]
    search_fields = ["company", "role", "location"]


class RoadmapMilestoneViewSet(OwnedModelViewSet):
    queryset = RoadmapMilestone.objects.all()
    serializer_class = RoadmapMilestoneSerializer
    filterset_fields = ["phase", "completed"]


class PortfolioViewSet(OwnedModelViewSet):
    queryset = Portfolio.objects.all()
    serializer_class = PortfolioSerializer


class NotificationViewSet(OwnedModelViewSet):
    queryset = Notification.objects.all()
    serializer_class = NotificationSerializer


class ActivityEntryViewSet(OwnedModelViewSet):
    queryset = ActivityEntry.objects.all()
    serializer_class = ActivityEntrySerializer


class PortfolioMeView(APIView):
    permission_classes = [IsOwner]

    def get(self, request):
        obj, _ = Portfolio.objects.get_or_create(owner=request.user)
        return Response(PortfolioSerializer(obj).data)

    def patch(self, request):
        obj, _ = Portfolio.objects.get_or_create(owner=request.user)
        serializer = PortfolioSerializer(obj, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class RoadmapBulkReplaceView(APIView):
    permission_classes = [IsOwner]

    def post(self, request):
        items = request.data.get("items", [])
        if not isinstance(items, list):
            return Response({"error": "items must be a list."}, status=status.HTTP_400_BAD_REQUEST)
        RoadmapMilestone.objects.filter(owner=request.user).delete()
        created = []
        for raw in items[:40]:
            s = RoadmapMilestoneSerializer(data=raw)
            if s.is_valid():
                created.append(s.save(owner=request.user))
        return Response(RoadmapMilestoneSerializer(created, many=True).data, status=status.HTTP_201_CREATED)


class NotificationsMarkAllReadView(APIView):
    permission_classes = [IsOwner]

    def post(self, request):
        updated = Notification.objects.filter(owner=request.user, read=False).update(read=True)
        return Response({"updated": updated})


class AnalyticsSummaryView(APIView):
    permission_classes = [IsOwner]

    def get(self, request):
        u = request.user
        apps = list(JobApplication.objects.filter(owner=u).values("stage"))
        applied = [a for a in apps if a["stage"] not in ("Interested", "Saved")]
        interview_stages = {"Recruiter Screening", "Technical Assessment", "Interview", "Final Interview", "Offer"}
        reached_interview = [a for a in apps if a["stage"] in interview_stages]
        roadmap_qs = RoadmapMilestone.objects.filter(owner=u)
        roadmap_total = roadmap_qs.count()
        roadmap_done = roadmap_qs.filter(completed=True).count()
        cp = CodingProgress.objects.filter(owner=u).first()
        return Response(
            {
                "resume_count": Resume.objects.filter(owner=u).count(),
                "ats_count": ATSAnalysis.objects.filter(owner=u).count(),
                "interview_count": InterviewSession.objects.filter(owner=u).count(),
                "assessment_count": SkillAssessmentAttempt.objects.filter(owner=u).count(),
                "application_count": len(apps),
                "interview_conversion_rate": round((len(reached_interview) / len(applied)) * 100) if applied else 0,
                "roadmap_total": roadmap_total,
                "roadmap_completed": roadmap_done,
                "ai_usage_count": AIUsageLog.objects.filter(user=u, succeeded=True).count(),
                "coding_solved_count": len(cp.solved_slugs) if cp else 0,
                "practice_streak": cp.practice_streak if cp else 0,
            }
        )


router = DefaultRouter()
router.register("applications", JobApplicationViewSet, basename="application")
router.register("roadmap", RoadmapMilestoneViewSet, basename="roadmap")
router.register("portfolios", PortfolioViewSet, basename="portfolio")
router.register("notifications", NotificationViewSet, basename="notification")
router.register("activity", ActivityEntryViewSet, basename="activity")

urlpatterns = [
    path("portfolios/me/", PortfolioMeView.as_view(), name="portfolio-me"),
    path("roadmap/bulk-replace/", RoadmapBulkReplaceView.as_view(), name="roadmap-bulk-replace"),
    path("notifications/mark-all-read/", NotificationsMarkAllReadView.as_view(), name="notifications-read-all"),
    path("analytics/summary/", AnalyticsSummaryView.as_view(), name="analytics-summary"),
    path("", include(router.urls)),
]
