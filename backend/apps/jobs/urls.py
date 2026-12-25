from django.urls import include, path
from rest_framework import serializers, viewsets
from rest_framework.routers import DefaultRouter
from apps.core.permissions import IsOwner
from .models import JobApplication, Notification, Portfolio, RoadmapMilestone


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


router = DefaultRouter()
router.register("applications", JobApplicationViewSet, basename="application")
router.register("roadmap", RoadmapMilestoneViewSet, basename="roadmap")
router.register("portfolios", PortfolioViewSet, basename="portfolio")
router.register("notifications", NotificationViewSet, basename="notification")

urlpatterns = [path("", include(router.urls))]
