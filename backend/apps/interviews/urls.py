from django.urls import include, path
from rest_framework import serializers, viewsets
from rest_framework.response import Response
from rest_framework.routers import DefaultRouter
from rest_framework.views import APIView
from apps.core.permissions import IsOwner
from .models import CodingBookmark, CodingProgress, InterviewSession, SkillAssessmentAttempt


class InterviewSessionSerializer(serializers.ModelSerializer):
    class Meta:
        model = InterviewSession
        exclude = ["owner"]


class SkillAssessmentAttemptSerializer(serializers.ModelSerializer):
    class Meta:
        model = SkillAssessmentAttempt
        exclude = ["owner"]


class CodingBookmarkSerializer(serializers.ModelSerializer):
    class Meta:
        model = CodingBookmark
        exclude = ["owner"]


class CodingProgressSerializer(serializers.ModelSerializer):
    class Meta:
        model = CodingProgress
        fields = ["solved_slugs", "bookmarked_slugs", "practice_streak", "last_practice_date", "updated_at"]


class InterviewSessionViewSet(viewsets.ModelViewSet):
    serializer_class = InterviewSessionSerializer
    permission_classes = [IsOwner]

    def get_queryset(self):
        return InterviewSession.objects.filter(owner=self.request.user)

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)


class SkillAssessmentAttemptViewSet(viewsets.ModelViewSet):
    serializer_class = SkillAssessmentAttemptSerializer
    permission_classes = [IsOwner]

    def get_queryset(self):
        return SkillAssessmentAttempt.objects.filter(owner=self.request.user)

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)


class CodingBookmarkViewSet(viewsets.ModelViewSet):
    serializer_class = CodingBookmarkSerializer
    permission_classes = [IsOwner]

    def get_queryset(self):
        return CodingBookmark.objects.filter(owner=self.request.user)

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)


class CodingProgressMeView(APIView):
    permission_classes = [IsOwner]

    def get(self, request):
        obj, _ = CodingProgress.objects.get_or_create(owner=request.user)
        return Response(CodingProgressSerializer(obj).data)

    def patch(self, request):
        obj, _ = CodingProgress.objects.get_or_create(owner=request.user)
        serializer = CodingProgressSerializer(obj, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


router = DefaultRouter()
router.register("interviews", InterviewSessionViewSet, basename="interview")
router.register("assessments", SkillAssessmentAttemptViewSet, basename="assessment")
router.register("coding-bookmarks", CodingBookmarkViewSet, basename="coding-bookmark")

urlpatterns = [
    path("coding-progress/me/", CodingProgressMeView.as_view(), name="coding-progress-me"),
    path("", include(router.urls)),
]
