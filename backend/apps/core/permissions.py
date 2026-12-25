from rest_framework.permissions import BasePermission


class IsOwner(BasePermission):
    """Require authentication and strictly enforce per-record ownership."""

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated)

    def has_object_permission(self, request, view, obj):
        owner = getattr(obj, "owner", None) or getattr(obj, "user", None)
        return owner is not None and owner == request.user
