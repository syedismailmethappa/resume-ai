from django.conf import settings
from django.db import models
from apps.core.models import TimeStampedUUIDModel


class InterviewSession(TimeStampedUUIDModel):
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="interviews")
    mode = models.CharField(max_length=64)
    job_role = models.CharField(max_length=160)
    experience_level = models.CharField(max_length=64)
    difficulty = models.CharField(max_length=32, default="Standard")
    language = models.CharField(max_length=8, default="en")
    duration_seconds = models.PositiveIntegerField(default=0)
    config = models.JSONField(default=dict)
    transcript = models.JSONField(default=list)
    report = models.JSONField(default=dict)

    class Meta:
        ordering = ["-created_at"]


class SkillAssessmentAttempt(TimeStampedUUIDModel):
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="skill_attempts")
    track = models.CharField(max_length=120)
    difficulty = models.CharField(max_length=32, default="Standard")
    score = models.PositiveSmallIntegerField()
    total = models.PositiveSmallIntegerField()
    weak_topics = models.JSONField(default=list)

    class Meta:
        ordering = ["-created_at"]


class CodingBookmark(TimeStampedUUIDModel):
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="coding_bookmarks")
    problem_slug = models.SlugField(max_length=80)
    solved = models.BooleanField(default=False)

    class Meta:
        unique_together = [("owner", "problem_slug")]


class CodingProgress(TimeStampedUUIDModel):
    owner = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="coding_progress")
    solved_slugs = models.JSONField(default=list)
    bookmarked_slugs = models.JSONField(default=list)
    practice_streak = models.PositiveIntegerField(default=0)
    last_practice_date = models.CharField(max_length=16, blank=True)
