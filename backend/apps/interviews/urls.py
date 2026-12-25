from django.urls import include, path
from rest_framework import serializers, viewsets
from rest_framework.routers import DefaultRouter
from apps.core.permissions import IsOwner
from .models import CodingBookmark, InterviewSession, SkillAssessmentAttempt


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


router = DefaultRouter()
router.register("interviews", InterviewSessionViewSet, basename="interview")
router.register("assessments", SkillAssessmentAttemptViewSet, basename="assessment")
router.register("coding-bookmarks", CodingBookmarkViewSet, basename="coding-bookmark")

urlpatterns = [path("", include(router.urls))]
