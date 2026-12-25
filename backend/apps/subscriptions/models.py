from django.conf import settings
from django.db import models
from apps.core.models import TimeStampedUUIDModel


class Plan(TimeStampedUUIDModel):
    slug = models.SlugField(unique=True)
    name = models.CharField(max_length=64)
    price_inr_monthly = models.PositiveIntegerField(default=0)
    ai_monthly_limit = models.PositiveIntegerField(default=50)
    features = models.JSONField(default=list)
    is_active = models.BooleanField(default=True)


class UserSubscription(TimeStampedUUIDModel):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="subscription")
    plan = models.ForeignKey(Plan, on_delete=models.PROTECT)
    status = models.CharField(max_length=32, default="active")
    provider = models.CharField(max_length=32, blank=True)
    provider_subscription_id = models.CharField(max_length=120, blank=True)
