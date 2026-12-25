from django.contrib.auth import get_user_model
from rest_framework import serializers
from .models import CareerPreference, UserProfile, UserSettings

User = get_user_model()


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)

    class Meta:
        model = User
        fields = ["id", "email", "full_name", "password"]

    def create(self, validated_data):
        user = User.objects.create_user(
            email=validated_data["email"],
            password=validated_data["password"],
            full_name=validated_data.get("full_name", ""),
        )
        UserProfile.objects.create(user=user)
        CareerPreference.objects.create(user=user)
        UserSettings.objects.create(user=user)
        return user


class UserProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = UserProfile
        exclude = ["user", "id", "created_at", "updated_at"]


class UserSettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = UserSettings
        exclude = ["user", "id", "created_at", "updated_at"]


class UserMeSerializer(serializers.ModelSerializer):
    profile = UserProfileSerializer(read_only=True)
    settings = UserSettingsSerializer(read_only=True)

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "full_name",
            "is_verified",
            "onboarding_completed",
            "profile",
            "settings",
            "created_at",
        ]
        read_only_fields = ["id", "email", "is_verified", "created_at"]
