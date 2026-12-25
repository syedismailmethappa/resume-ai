from django.conf import settings
from django.db import models
from apps.core.models import TimeStampedUUIDModel


class Resume(TimeStampedUUIDModel):
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="resumes")
    title = models.CharField(max_length=160)
    template_id = models.CharField(max_length=64, default="modern-professional")
    personal_info = models.JSONField(default=dict)
    sections = models.JSONField(default=list)
    style_settings = models.JSONField(default=dict)

    class Meta:
        ordering = ["-updated_at"]


class ResumeVersion(TimeStampedUUIDModel):
    resume = models.ForeignKey(Resume, on_delete=models.CASCADE, related_name="versions")
    label = models.CharField(max_length=120)
    snapshot = models.JSONField()


class ATSAnalysis(TimeStampedUUIDModel):
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="ats_analyses")
    resume = models.ForeignKey(Resume, on_delete=models.SET_NULL, null=True, blank=True)
    source_name = models.CharField(max_length=160)
    job_title = models.CharField(max_length=160)
    job_description = models.TextField()
    overall_score = models.PositiveSmallIntegerField()
    weights = models.JSONField(default=dict)
    categories = models.JSONField(default=list)
    matched_keywords = models.JSONField(default=list)
    missing_keywords = models.JSONField(default=list)
    recommendations = models.JSONField(default=list)

    class Meta:
        ordering = ["-created_at"]


class CoverLetter(TimeStampedUUIDModel):
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="cover_letters")
    title = models.CharField(max_length=180)
    company = models.CharField(max_length=120)
    role = models.CharField(max_length=120)
    tone = models.CharField(max_length=32, default="Professional")
    length = models.CharField(max_length=24, default="Standard")
    content = models.TextField()
    versions = models.JSONField(default=list)

    class Meta:
        ordering = ["-updated_at"]
