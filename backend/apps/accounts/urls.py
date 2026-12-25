from django.urls import path
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from apps.ai.models import AIConversation
from apps.core.models import AuditLog
from apps.interviews.models import CodingProgress, InterviewSession, SkillAssessmentAttempt
from apps.jobs.models import ActivityEntry, JobApplication, Portfolio, RoadmapMilestone
from apps.resumes.models import ATSAnalysis, CoverLetter, Resume
from .models import CareerPreference, UserProfile, UserSettings
from .serializers import (
    CareerPreferenceSerializer,
    ChangePasswordSerializer,
    RegisterSerializer,
    UserMeSerializer,
    UserProfileSerializer,
    UserSettingsSerializer,
)


class RegisterView(generics.CreateAPIView):
    permission_classes = [permissions.AllowAny]
    serializer_class = RegisterSerializer

    def perform_create(self, serializer):
        user = serializer.save()
        AuditLog.objects.create(user=user, action="user.registered", resource="accounts.User")


class MeView(APIView):
    def get(self, request):
        return Response(UserMeSerializer(request.user).data)

    def patch(self, request):
        serializer = UserMeSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    def delete(self, request):
        user = request.user
        AuditLog.objects.create(user=None, action="user.deleted", resource="accounts.User")
        user.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class ProfileView(generics.RetrieveUpdateAPIView):
    serializer_class = UserProfileSerializer

    def get_object(self):
        obj, _ = UserProfile.objects.get_or_create(user=self.request.user)
        return obj


class PreferencesView(generics.RetrieveUpdateAPIView):
    serializer_class = CareerPreferenceSerializer

    def get_object(self):
        obj, _ = CareerPreference.objects.get_or_create(user=self.request.user)
        return obj


class SettingsView(generics.RetrieveUpdateAPIView):
    serializer_class = UserSettingsSerializer

    def get_object(self):
        obj, _ = UserSettings.objects.get_or_create(user=self.request.user)
        return obj


class ChangePasswordView(APIView):
    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = request.user
        if not user.check_password(serializer.validated_data["current_password"]):
            return Response({"error": "Current password is incorrect."}, status=status.HTTP_400_BAD_REQUEST)
        user.set_password(serializer.validated_data["new_password"])
        user.save(update_fields=["password"])
        AuditLog.objects.create(user=user, action="user.password_changed", resource="accounts.User")
        return Response({"ok": True})


class ExportUserDataView(APIView):
    def get(self, request):
        u = request.user
        cp = CodingProgress.objects.filter(owner=u).first()
        portfolio = Portfolio.objects.filter(owner=u).first()
        payload = {
            "exported_at": timezone.now().isoformat(),
            "account": UserMeSerializer(u).data,
            "resumes": list(Resume.objects.filter(owner=u).values()),
            "ats_analyses": list(ATSAnalysis.objects.filter(owner=u).values()),
            "interviews": list(InterviewSession.objects.filter(owner=u).values()),
            "applications": list(JobApplication.objects.filter(owner=u).values()),
            "cover_letters": list(CoverLetter.objects.filter(owner=u).values()),
            "roadmap": list(RoadmapMilestone.objects.filter(owner=u).values()),
            "skill_attempts": list(SkillAssessmentAttempt.objects.filter(owner=u).values()),
            "coding_progress": {
                "solved_slugs": cp.solved_slugs if cp else [],
                "bookmarked_slugs": cp.bookmarked_slugs if cp else [],
                "practice_streak": cp.practice_streak if cp else 0,
                "last_practice_date": cp.last_practice_date if cp else "",
            },
            "conversations": [
                {
                    "id": str(c.id),
                    "title": c.title,
                    "mode": c.mode,
                    "messages": list(c.messages.values("role", "content", "created_at")),
                }
                for c in AIConversation.objects.filter(owner=u)
            ],
            "portfolio": {
                "headline": portfolio.headline,
                "bio": portfolio.bio,
                "theme": portfolio.theme,
                "public_enabled": portfolio.public_enabled,
            }
            if portfolio
            else None,
            "activity": list(ActivityEntry.objects.filter(owner=u).values("action", "category", "created_at")[:100]),
        }
        return Response(payload)


urlpatterns = [
    path("register/", RegisterView.as_view(), name="auth-register"),
    path("token/", TokenObtainPairView.as_view(), name="token-obtain"),
    path("token/refresh/", TokenRefreshView.as_view(), name="token-refresh"),
    path("me/", MeView.as_view(), name="auth-me"),
    path("profile/", ProfileView.as_view(), name="auth-profile"),
    path("preferences/", PreferencesView.as_view(), name="auth-preferences"),
    path("settings/", SettingsView.as_view(), name="auth-settings"),
    path("change-password/", ChangePasswordView.as_view(), name="auth-change-password"),
    path("export/", ExportUserDataView.as_view(), name="auth-export"),
]
