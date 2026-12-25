from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models
from apps.core.models import TimeStampedUUIDModel


class UserManager(BaseUserManager):
    def create_user(self, email, password=None, **extra_fields):
        if not email:
            raise ValueError("Email address is required.")
        email = self.normalize_email(email)
        user = self.model(email=email, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        extra_fields.setdefault("is_verified", True)
        return self.create_user(email, password, **extra_fields)


class User(AbstractBaseUser, PermissionsMixin, TimeStampedUUIDModel):
    email = models.EmailField(unique=True, db_index=True)
    full_name = models.CharField(max_length=150, blank=True)
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    is_verified = models.BooleanField(default=False)
    onboarding_completed = models.BooleanField(default=False)

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = []
    objects = UserManager()

    def __str__(self):
        return self.email


class UserProfile(TimeStampedUUIDModel):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="profile")
    headline = models.CharField(max_length=180, blank=True)
    education = models.CharField(max_length=180, blank=True)
    experience_level = models.CharField(max_length=64, blank=True)
    current_role = models.CharField(max_length=120, blank=True)
    desired_role = models.CharField(max_length=120, blank=True)
    technical_skills = models.JSONField(default=list, blank=True)
    soft_skills = models.JSONField(default=list, blank=True)
    preferred_location = models.CharField(max_length=120, blank=True)
    career_goals = models.TextField(blank=True)


class CareerPreference(TimeStampedUUIDModel):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="preferences")
    preferred_industry = models.CharField(max_length=120, blank=True)
    learning_availability = models.CharField(max_length=80, blank=True)
    interview_confidence = models.PositiveSmallIntegerField(default=3)
    target_roles = models.JSONField(default=list, blank=True)


class UserSettings(TimeStampedUUIDModel):
    THEME_CHOICES = [("light", "Light"), ("dark", "Dark"), ("system", "System")]
    LANG_CHOICES = [("en", "English"), ("ta", "Tamil")]

    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="settings")
    theme = models.CharField(max_length=16, choices=THEME_CHOICES, default="dark")
    language = models.CharField(max_length=8, choices=LANG_CHOICES, default="en")
    ai_consent_given = models.BooleanField(default=True)
    notify_interviews = models.BooleanField(default=True)
    notify_follow_ups = models.BooleanField(default=True)
