import logging
from functools import lru_cache

from django.conf import settings
from django.contrib.auth import login
from django.contrib.auth.hashers import check_password
from django.contrib.auth.views import LoginView
from django.http import Http404
from django.shortcuts import get_object_or_404, redirect
from django.utils.http import url_has_allowed_host_and_scheme
from django.views.decorators.http import require_POST

from registrations.models import User

from .models import PracticePair

# A short note beside an account on the debug login page, so testers know which one to use.
DEBUG_ACCOUNT_HINTS = {
    "dbgi-practice": "Use this for testing",
    "owner-practice": "Use this for testing",
}

logger = logging.getLogger(__name__)

# Passwords are stored as one-way hashes, so only a known test password can be recognized and shown.
KNOWN_TEST_PASSWORD = "testpass123"


@lru_cache(maxsize=256)
def _uses_known_test_password(encoded_password):
    return check_password(KNOWN_TEST_PASSWORD, encoded_password)


class DevelopmentLoginView(LoginView):
    template_name = "registration/login.html"

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        if settings.DEBUG:
            users = (
                User.objects.filter(is_active=True)
                .select_related("company")
                .order_by("company__name", "username")
            )
            for user in users:
                user.debug_password = (
                    KNOWN_TEST_PASSWORD if _uses_known_test_password(user.password) else ""
                )
                user.debug_hint = DEBUG_ACCOUNT_HINTS.get(user.username, "")
            active = {user.pk: user for user in users}
            pairs = [
                {
                    "position": pair.position,
                    "end_user_name": pair.end_user_name,
                    "first": active[pair.first_user_id],
                    "second": active[pair.second_user_id],
                }
                for pair in PracticePair.objects.all()
                if pair.first_user_id in active and pair.second_user_id in active
            ]
            paired = {pair[side].pk for pair in pairs for side in ("first", "second")}
            context["development_pairs"] = pairs
            context["development_company_users"] = [
                user for user in users if not user.is_dbgi_admin and user.pk not in paired
            ]
            admins = [user for user in users if user.is_dbgi_admin]
            # The owner is listed with the superadmins for testers, even without the superuser flag.
            context["development_admin_users"] = admins
            context["development_admin_groups"] = [
                group
                for group in (
                    {
                        "key": "super-admin",
                        "title": "DBGI Super administrators",
                        "users": [user for user in admins if user.is_superuser or user.is_owner],
                    },
                    {
                        "key": "admin",
                        "title": "DBGI administrators",
                        "users": [
                            user for user in admins if not (user.is_superuser or user.is_owner)
                        ],
                    },
                )
                if group["users"]
            ]
        return context


@require_POST
def development_login(request):
    if not settings.DEBUG:
        raise Http404
    user = get_object_or_404(User, username=request.POST.get("username", ""), is_active=True)
    login(request, user, backend="django.contrib.auth.backends.ModelBackend")
    logger.info("Development login used", extra={"user_id": user.pk})
    requested_next = request.POST.get("next", "")
    if requested_next and url_has_allowed_host_and_scheme(
        requested_next,
        allowed_hosts={request.get_host()},
        require_https=request.is_secure(),
    ):
        return redirect(requested_next)
    return redirect("/")
