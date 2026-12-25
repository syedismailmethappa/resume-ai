from rest_framework.permissions import BasePermission


class IsOwner(BasePermission):
    """Strictly enforce per-record ownership on user-owned resources."""

    def has_object_permission(self, request, view, obj):
        owner = getattr(obj, "owner", None) or getattr(obj, "user", None)
        return owner is not None and owner == request.user
