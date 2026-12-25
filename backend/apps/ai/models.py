from django.conf import settings
from django.db import models
from apps.core.models import TimeStampedUUIDModel


class AIConversation(TimeStampedUUIDModel):
    MODES = [
        ("Resume Coach", "Resume Coach"),
        ("Interview Coach", "Interview Coach"),
        ("Coding Mentor", "Coding Mentor"),
        ("Career Advisor", "Career Advisor"),
        ("Salary Negotiation Coach", "Salary Negotiation Coach"),
        ("Learning Mentor", "Learning Mentor"),
    ]
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="ai_conversations")
    title = models.CharField(max_length=160, default="New conversation")
    mode = models.CharField(max_length=48, choices=MODES, default="Career Advisor")
    attached_resume_id = models.UUIDField(null=True, blank=True)
    attached_interview_id = models.UUIDField(null=True, blank=True)
    attached_job_description = models.TextField(blank=True)

    class Meta:
        ordering = ["-updated_at"]


class AIMessage(TimeStampedUUIDModel):
    ROLES = [("user", "User"), ("assistant", "Assistant")]
    conversation = models.ForeignKey(AIConversation, on_delete=models.CASCADE, related_name="messages")
    role = models.CharField(max_length=16, choices=ROLES)
    content = models.TextField()

    class Meta:
        ordering = ["created_at"]


class AIUsageLog(TimeStampedUUIDModel):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="ai_usage")
    feature = models.CharField(max_length=80)
    model_name = models.CharField(max_length=80)
    input_chars = models.PositiveIntegerField(default=0)
    output_chars = models.PositiveIntegerField(default=0)
    succeeded = models.BooleanField(default=True)
    error_code = models.CharField(max_length=64, blank=True)

    class Meta:
        ordering = ["-created_at"]
