from django.conf import settings
from django.db import models
from apps.core.models import TimeStampedUUIDModel


class JobApplication(TimeStampedUUIDModel):
    STAGES = [
        ("Interested", "Interested"),
        ("Saved", "Saved"),
        ("Applied", "Applied"),
        ("Recruiter Screening", "Recruiter Screening"),
        ("Technical Assessment", "Technical Assessment"),
        ("Interview", "Interview"),
        ("Final Interview", "Final Interview"),
        ("Offer", "Offer"),
        ("Rejected", "Rejected"),
        ("Withdrawn", "Withdrawn"),
    ]
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="applications")
    company = models.CharField(max_length=120)
    role = models.CharField(max_length=160)
    location = models.CharField(max_length=120, blank=True)
    work_arrangement = models.CharField(max_length=24, blank=True)
    salary = models.CharField(max_length=80, blank=True)
    stage = models.CharField(max_length=40, choices=STAGES, default="Saved")
    priority = models.CharField(max_length=16, default="Medium")
    applied_date = models.DateField(null=True, blank=True)
    interview_date = models.DateField(null=True, blank=True)
    follow_up_date = models.DateField(null=True, blank=True)
    recruiter_name = models.CharField(max_length=120, blank=True)
    recruiter_email = models.EmailField(blank=True)
    job_url = models.URLField(blank=True)
    job_description = models.TextField(blank=True)
    resume_id = models.UUIDField(null=True, blank=True)
    cover_letter_id = models.UUIDField(null=True, blank=True)
    notes = models.TextField(blank=True)
    timeline = models.JSONField(default=list)

    class Meta:
        ordering = ["-updated_at"]


class RoadmapMilestone(TimeStampedUUIDModel):
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="roadmap_items")
    title = models.CharField(max_length=160)
    phase = models.CharField(max_length=48)
    duration_weeks = models.PositiveSmallIntegerField(default=2)
    description = models.TextField(blank=True)
    deliverable = models.CharField(max_length=240, blank=True)
    due_date = models.DateField(null=True, blank=True)
    completed = models.BooleanField(default=False)

    class Meta:
        ordering = ["created_at"]


class Portfolio(TimeStampedUUIDModel):
    owner = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="portfolio")
    headline = models.CharField(max_length=180, blank=True)
    bio = models.TextField(blank=True)
    theme = models.CharField(max_length=40, default="modern-professional")
    show_projects = models.BooleanField(default=True)
    show_experience = models.BooleanField(default=True)
    show_skills = models.BooleanField(default=True)
    show_education = models.BooleanField(default=True)
    show_certifications = models.BooleanField(default=True)
    include_email = models.BooleanField(default=False)
    include_phone = models.BooleanField(default=False)
    include_location = models.BooleanField(default=True)
    public_enabled = models.BooleanField(default=False)
    seo_title = models.CharField(max_length=160, blank=True)
    seo_description = models.CharField(max_length=320, blank=True)
    featured_resume_id = models.UUIDField(null=True, blank=True)


class Notification(TimeStampedUUIDModel):
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notifications")
    title = models.CharField(max_length=160)
    detail = models.TextField(blank=True)
    read = models.BooleanField(default=False)

    class Meta:
        ordering = ["-created_at"]


class ActivityEntry(TimeStampedUUIDModel):
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="activity_entries")
    action = models.CharField(max_length=220)
    category = models.CharField(max_length=40, default="Account")

    class Meta:
        ordering = ["-created_at"]
