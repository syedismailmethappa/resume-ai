from django.conf import settings
from django.urls import path
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

PLANS = [
    {
        "slug": "free",
        "name": "Free",
        "price_inr_monthly": 0,
        "currency": "INR",
        "features": ["Resume Studio & 20 templates", "ATS scoring", "Coding Arena", "Job Pipeline"],
    },
    {
        "slug": "pro",
        "name": "Pro",
        "price_inr_monthly": 299,
        "currency": "INR",
        "features": ["Higher AI quotas", "Unlimited snapshots", "Extended portfolio themes"],
    },
    {
        "slug": "premium",
        "name": "Premium",
        "price_inr_monthly": 599,
        "currency": "INR",
        "features": ["Highest AI quotas", "Full job preparation suites", "Priority export bundles"],
    },
]


class PlanListView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        return Response({"billing_enabled": settings.ENABLE_BILLING, "plans": PLANS})


class CheckoutView(APIView):
    """Guarded by ENABLE_BILLING=false so no fake payment flow is ever simulated."""

    def post(self, request):
        if not settings.ENABLE_BILLING:
            return Response(
                {
                    "detail": "Billing is disabled (ENABLE_BILLING=false). Configure Razorpay credentials before enabling.",
                    "billing_enabled": False,
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        return Response(
            {"detail": "Connect Razorpay order creation using server-side RAZORPAY_KEY_ID/SECRET."},
            status=status.HTTP_501_NOT_IMPLEMENTED,
        )


urlpatterns = [
    path("plans/", PlanListView.as_view(), name="subscription-plans"),
    path("checkout/", CheckoutView.as_view(), name="subscription-checkout"),
]
