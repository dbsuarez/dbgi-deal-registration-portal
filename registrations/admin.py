from datetime import timedelta

from django import forms
from django.contrib import admin, messages
from django.contrib.auth.admin import GroupAdmin as BaseGroupAdmin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from django.contrib.auth.models import Group
from django.db.models import F, OuterRef, Subquery, Window
from django.db.models.functions import Rank
from django.urls import reverse
from django.utils import timezone
from django.utils.html import format_html, format_html_join
from unfold.admin import ModelAdmin, TabularInline
from unfold.forms import AdminPasswordChangeForm, UserChangeForm, UserCreationForm
from unfold.widgets import UnfoldBooleanSwitchWidget

from .audit import changed_labels, registration_snapshot
from .models import (
    Company,
    CompetitorBrand,
    CompetitorBrandAlias,
    CompetitorItem,
    CompetitorModel,
    EndUser,
    EndUserAlias,
    EndUserClassificationOption,
    MatchingSuggestion,
    NotificationEventSetting,
    Opportunity,
    OpportunityRanking,
    OpportunityScope,
    PortalSetting,
    PriceApprovalRenewal,
    Product,
    ProductLandedCost,
    ProductPrice,
    ProjectChange,
    PublicHoliday,
    RankingTieDecision,
    Registration,
    RegistrationAttachment,
    RegistrationCategoryApproval,
    RegistrationEvent,
    RegistrationItem,
    RegistrationItemApproval,
    RegistrationNotification,
    RegistrationReviewDecision,
    RepeatOrder,
    RepeatOrderLine,
    User,
)
from .notifications import (
    notify_admin_status_change,
    notify_price_decision,
    retry_notification_email,
)
from .price_rules import price_warnings, project_price_rows, rank_text
from .ranking import (
    latest_rank_orders,
    latest_tie_decisions,
    rank_scope,
    ranked_registrations,
)


@admin.register(Company)
class CompanyAdmin(ModelAdmin):
    list_display = ("name", "partner_code", "is_active", "created_at")
    list_filter = ("is_active",)
    search_fields = ("name", "partner_code")


@admin.register(User)
class PortalUserAdmin(BaseUserAdmin, ModelAdmin):
    form = UserChangeForm
    add_form = UserCreationForm
    change_password_form = AdminPasswordChangeForm
    fieldsets = (
        *BaseUserAdmin.fieldsets,
        (
            "Portal profile",
            {
                "fields": (
                    "company",
                    "role",
                    "is_owner",
                    "designation",
                    "phone_number",
                    "show_end_user_field_help",
                )
            },
        ),
    )
    add_fieldsets = (
        *BaseUserAdmin.add_fieldsets,
        (
            "Portal access",
            {
                "fields": (
                    "company",
                    "role",
                    "designation",
                    "phone_number",
                    "show_end_user_field_help",
                    "is_staff",
                    "is_superuser",
                    "is_active",
                )
            },
        ),
    )
    list_display = (
        "username",
        "email",
        "designation",
        "phone_number",
        "company",
        "role",
        "is_staff",
        "is_active",
    )
    list_filter = ("role", "is_staff", "is_active", "company")
    search_fields = (
        "username",
        "first_name",
        "last_name",
        "email",
        "designation",
        "phone_number",
        "company__name",
    )


class ProductPriceInline(TabularInline):
    """Add-only price history: a saved price can never be edited or deleted."""

    model = ProductPrice
    extra = 0
    fields = ("unit_price", "effective_from", "reason", "vat_basis", "created_by", "created_at")
    readonly_fields = ("vat_basis", "created_by", "created_at")

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


class ProductLandedCostInline(TabularInline):
    """Add-only landed cost history (DBGI only). No approved price may go below it."""

    model = ProductLandedCost
    extra = 0
    verbose_name = "landed cost"
    verbose_name_plural = "landed costs (DBGI only; no approved price may go below it)"
    fields = ("unit_cost", "effective_from", "reason", "created_by", "created_at")
    readonly_fields = ("created_by", "created_at")

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(Product)
class ProductAdmin(ModelAdmin):
    list_display = (
        "code",
        "name",
        "category",
        "currency",
        "current_price",
        "current_landed_cost",
        "is_active",
    )
    list_filter = ("category", "is_active")
    search_fields = ("code", "name", "category")
    inlines = (ProductPriceInline, ProductLandedCostInline)

    def get_queryset(self, request):
        return super().get_queryset(request).with_list_price().with_landed_cost()

    @admin.display(description="Current list price", ordering="list_price")
    def current_price(self, obj):
        return obj.list_price

    @admin.display(description="Landed cost", ordering="landed_cost")
    def current_landed_cost(self, obj):
        # A product without one cannot be priced until it is entered.
        return obj.landed_cost if obj.landed_cost is not None else "Not entered"

    def save_formset(self, request, form, formset, change):
        for price in formset.save(commit=False):
            price.created_by = request.user
            price.save()
        formset.save_m2m()


class CompetitorBrandAliasInline(TabularInline):
    model = CompetitorBrandAlias
    extra = 0
    fields = ("name",)


class CompetitorModelInline(TabularInline):
    model = CompetitorModel
    extra = 0
    fields = ("name", "is_active")


@admin.register(CompetitorBrand)
class CompetitorBrandAdmin(ModelAdmin):
    list_display = ("name", "is_active", "created_at", "updated_at")
    list_filter = ("is_active",)
    search_fields = ("name", "aliases__name")
    readonly_fields = ("normalized_name", "created_at", "updated_at")
    actions = ("archive_selected", "restore_selected")
    inlines = (CompetitorBrandAliasInline, CompetitorModelInline)

    @admin.action(description="Archive selected competitor brands")
    def archive_selected(self, request, queryset):
        queryset.update(is_active=False)

    @admin.action(description="Restore selected competitor brands")
    def restore_selected(self, request, queryset):
        queryset.update(is_active=True)


@admin.register(CompetitorModel)
class CompetitorModelAdmin(ModelAdmin):
    list_display = ("name", "brand", "is_active", "created_at", "updated_at")
    list_filter = ("brand", "is_active")
    search_fields = ("name", "brand__name", "brand__aliases__name")
    readonly_fields = ("normalized_name", "created_at", "updated_at")
    actions = ("archive_selected", "restore_selected")

    @admin.action(description="Archive selected competitor models")
    def archive_selected(self, request, queryset):
        queryset.update(is_active=False)

    @admin.action(description="Restore selected competitor models")
    def restore_selected(self, request, queryset):
        queryset.update(is_active=True)


class PortalSettingForm(forms.ModelForm):
    # Saved as the email switch for this event type, so both places always agree.
    email_dbgi_on_renewal_request = forms.BooleanField(
        label="email DBGI when a partner asks to renew a price",
        required=False,
        widget=UnfoldBooleanSwitchWidget,
        help_text=(
            "On: DBGI gets an email as well as the portal message. Off: only the portal message. "
            "Default: on."
        ),
    )

    class Meta:
        model = PortalSetting
        fields = "__all__"

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        setting = NotificationEventSetting.objects.filter(
            event_type=RegistrationNotification.EventType.RENEWAL_REQUESTED
        ).first()
        self.fields["email_dbgi_on_renewal_request"].initial = (
            setting.email_enabled if setting else True
        )

    def save(self, commit=True):
        NotificationEventSetting.objects.update_or_create(
            event_type=RegistrationNotification.EventType.RENEWAL_REQUESTED,
            defaults={"email_enabled": self.cleaned_data["email_dbgi_on_renewal_request"]},
        )
        return super().save(commit)


@admin.register(PortalSetting)
class PortalSettingAdmin(ModelAdmin):
    """Rules DBGI can change without a new version of the portal, grouped by topic."""

    form = PortalSettingForm
    list_display = (
        "__str__",
        "unconfirmed_limit_days",
        "hold_limit_days",
        "repeat_order_valid_days",
        "updated_at",
    )
    readonly_fields = ("updated_at",)
    fieldsets = (
        (
            "Time limits",
            {
                "description": (
                    "How long a deal can wait for DBGI, and how long a project can stay on hold. "
                    "Partners get a reminder first. Nothing is rejected by itself: DBGI reviews "
                    "the deal. Changes apply from the next daily check."
                ),
                "fields": ("unconfirmed_limit_days", "hold_limit_days", "limit_reminder_days"),
            },
        ),
        (
            "Ranking",
            {
                "description": (
                    "What happens when two companies register at the very same time. Tie orders "
                    "DBGI saved earlier are kept, and apply again whenever this is on."
                ),
                "fields": ("dbgi_orders_ties",),
            },
        ),
        (
            "Repeat orders",
            {
                "description": (
                    "How long a repeat order stays valid after DBGI accepts it. Repeat orders "
                    "accepted before a change keep their end date."
                ),
                "fields": ("repeat_order_valid_days",),
            },
        ),
        (
            "Emails and alerts to DBGI",
            {
                "description": "When DBGI gets an email or an alert, besides the portal message.",
                "fields": ("email_dbgi_on_renewal_request", "alert_dbgi_on_attachment_change"),
            },
        ),
        (
            "Pricing",
            {
                "description": (
                    "Admins can approve a discount up to this limit, measured against the list "
                    "price. A bigger discount goes to the owner (a DBGI admin with Owner switched "
                    "on, in Users). No price can go below a product's landed cost, except by the "
                    "owner after a warning. DBGI admins get a reminder when a price is still "
                    "undecided shortly before bidding."
                ),
                "fields": (
                    "admin_discount_limit_percent",
                    "price_deadline_days",
                    "price_valid_days",
                    "renewal_extension_days",
                    "price_expiry_reminder_days",
                    "dashboard_expiring_days",
                    "owner_weekly_summary",
                ),
            },
        ),
        (
            "Owner overview",
            {
                "description": "What the Overview page and the Monday summary email list.",
                "fields": (
                    "overview_upcoming_days",
                    "overview_stuck_review_days",
                    "overview_stuck_owner_days",
                    "overview_thin_margin_percent",
                    "overview_ending_days",
                ),
            },
        ),
        (
            "Forms",
            {
                "description": "What partners must fill in, and help shown while they do.",
                "fields": (
                    "competitor_items_required",
                    "street_address_required",
                    "unlisted_product_minimum_value",
                    "show_end_user_field_help",
                ),
            },
        ),
        ("Record", {"fields": ("updated_at",)}),
    )

    def has_module_permission(self, request):
        return request.user.is_superuser

    def has_view_permission(self, request, obj=None):
        return request.user.is_superuser

    def has_add_permission(self, request):
        return request.user.is_superuser and not PortalSetting.objects.exists()

    def has_change_permission(self, request, obj=None):
        return request.user.is_superuser

    def has_delete_permission(self, request, obj=None):
        return False


class EndUserAliasInline(TabularInline):
    model = EndUserAlias
    extra = 0


@admin.register(EndUserClassificationOption)
class EndUserClassificationOptionAdmin(ModelAdmin):
    list_display = (
        "name",
        "category",
        "status",
        "proposed_by_company",
        "is_active",
        "updated_at",
    )
    list_filter = ("category", "status", "is_active")
    search_fields = ("name", "normalized_name", "proposed_by_company__name")
    readonly_fields = (
        "normalized_name",
        "proposed_by_company",
        "created_by",
        "reviewed_by",
        "reviewed_at",
        "created_at",
        "updated_at",
    )
    actions = ("approve_selected", "reject_selected", "archive_selected", "restore_selected")

    def save_model(self, request, obj, form, change):
        if not obj.pk and not obj.created_by_id:
            obj.created_by = request.user
        if "status" in form.changed_data:
            obj.reviewed_by = request.user
            obj.reviewed_at = timezone.now()
        super().save_model(request, obj, form, change)

    @admin.action(description="Approve selected classification options")
    def approve_selected(self, request, queryset):
        queryset.update(
            status=EndUserClassificationOption.Status.APPROVED,
            reviewed_by=request.user,
            reviewed_at=timezone.now(),
        )

    @admin.action(description="Reject selected classification options")
    def reject_selected(self, request, queryset):
        queryset.update(
            status=EndUserClassificationOption.Status.REJECTED,
            reviewed_by=request.user,
            reviewed_at=timezone.now(),
        )

    @admin.action(description="Archive selected classification options")
    def archive_selected(self, request, queryset):
        queryset.update(is_active=False)

    @admin.action(description="Restore selected classification options")
    def restore_selected(self, request, queryset):
        queryset.update(is_active=True)


@admin.register(EndUser)
class EndUserAdmin(ModelAdmin):
    list_display = (
        "official_name",
        "acronym",
        "city_municipality",
        "status",
        "proposed_by_company",
        "is_active",
        "updated_at",
    )
    list_filter = ("status", "is_active", "government_branch", "region", "province")
    search_fields = (
        "official_name",
        "acronym",
        "aliases__name",
        "city_municipality",
        "province",
        "philgeps_reference",
    )
    readonly_fields = (
        "normalized_name",
        "normalized_address",
        "proposed_by_company",
        "created_by",
        "verified_by",
        "verified_at",
        "created_at",
        "updated_at",
    )
    fieldsets = (
        ("Identity", {"fields": ("official_name", "acronym", "parent", "status", "is_active")}),
        (
            "Organization classification",
            {"fields": ("government_branch", "organization_type", "sector")},
        ),
        (
            "Address",
            {
                "fields": (
                    "region",
                    "province",
                    "city_municipality",
                    "street_address",
                    "postal_code",
                )
            },
        ),
        ("Source", {"fields": ("philgeps_reference", "source_url")}),
        (
            "Audit",
            {
                "classes": ("collapse",),
                "fields": (
                    "proposed_by_company",
                    "created_by",
                    "verified_by",
                    "verified_at",
                    "normalized_name",
                    "normalized_address",
                    "created_at",
                    "updated_at",
                ),
            },
        ),
    )
    inlines = (EndUserAliasInline,)
    actions = ("verify_selected", "archive_selected", "restore_selected")

    def save_model(self, request, obj, form, change):
        if not obj.pk and not obj.created_by_id:
            obj.created_by = request.user
        if obj.status == EndUser.Status.VERIFIED and not obj.verified_at:
            obj.verified_by = request.user
            obj.verified_at = timezone.now()
        elif obj.status != EndUser.Status.VERIFIED:
            obj.verified_by = None
            obj.verified_at = None
        super().save_model(request, obj, form, change)

    @admin.action(description="Verify selected End-users")
    def verify_selected(self, request, queryset):
        queryset.update(
            status=EndUser.Status.VERIFIED, verified_by=request.user, verified_at=timezone.now()
        )

    @admin.action(description="Archive selected End-users")
    def archive_selected(self, request, queryset):
        queryset.update(is_active=False)

    @admin.action(description="Restore selected End-users")
    def restore_selected(self, request, queryset):
        queryset.update(is_active=True)


class OpportunityScopeInline(TabularInline):
    model = OpportunityScope
    extra = 0


@admin.register(Opportunity)
class OpportunityAdmin(ModelAdmin):
    list_display = ("title", "end_user_name", "project_status", "is_active", "created_at")
    list_filter = ("project_status", "is_active")
    search_fields = ("title", "end_user_name", "end_user_address")
    readonly_fields = ("created_by", "created_at")
    inlines = (OpportunityScopeInline,)

    def save_model(self, request, obj, form, change):
        previous_status = None
        if change:
            previous_status = self.get_queryset(request).get(pk=obj.pk).project_status
        if not obj.pk:
            obj.created_by = request.user
        obj.update_hold_clock(previous_status)
        super().save_model(request, obj, form, change)
        if change and previous_status != obj.project_status:
            for registration in Registration.objects.filter(opportunity_scope__opportunity=obj):
                RegistrationEvent.objects.create(
                    registration=registration,
                    actor=request.user,
                    event_type="Project status changed",
                    details=(
                        f"DBGI changed the project status from {previous_status} to "
                        f"{obj.get_project_status_display()}."
                    ),
                    snapshot=registration_snapshot(registration),
                )


class CompetitorItemInline(TabularInline):
    model = CompetitorItem
    extra = 0


class RegistrationItemInline(TabularInline):
    model = RegistrationItem
    extra = 0


class RegistrationEventInline(TabularInline):
    model = RegistrationEvent
    extra = 0
    can_delete = False
    readonly_fields = (
        "actor",
        "event_type",
        "details",
        "snapshot",
        "resulting_snapshot",
        "created_at",
    )
    classes = ("collapse",)

    def has_add_permission(self, request, obj=None):
        return False


class RegistrationAttachmentInline(TabularInline):
    model = RegistrationAttachment
    extra = 0
    readonly_fields = ("file", "original_name", "description", "uploaded_by", "uploaded_at")
    can_delete = False

    def has_add_permission(self, request, obj=None):
        return False


class RegistrationCategoryApprovalInline(TabularInline):
    model = RegistrationCategoryApproval
    extra = 0
    readonly_fields = (
        "category",
        "status",
        "rationale",
        "reviewed_by",
        "reviewed_at",
        "valid_until",
        "version",
        "created_at",
        "updated_at",
    )
    can_delete = False

    def has_add_permission(self, request, obj=None):
        return False


@admin.register(Registration)
class RegistrationAdmin(ModelAdmin):
    list_display = (
        "reference",
        "project_title",
        "company",
        "status",
        "needs_review",
        "created_at",
    )
    list_filter = ("status", "needs_review", "company")
    search_fields = ("project_title", "end_user_name", "company__name")
    readonly_fields = (
        "company",
        "submitted_by",
        "original_submitted_at",
        "version",
        "created_at",
        "updated_at",
    )
    inlines = (
        CompetitorItemInline,
        RegistrationItemInline,
        RegistrationAttachmentInline,
        RegistrationCategoryApprovalInline,
        RegistrationEventInline,
    )

    def save_model(self, request, obj, form, change):
        if change:
            previous = self.get_queryset(request).get(pk=obj.pk)
            request.registration_prior_snapshot = registration_snapshot(previous)
            request.registration_prior_status = previous.status
            # Admin edits must invalidate any form or API client holding the old
            # version, otherwise a stale company save overwrites the decision.
            obj.version = obj.version + 1
        else:
            request.registration_prior_snapshot = None
        super().save_model(request, obj, form, change)

    def save_related(self, request, form, formsets, change):
        super().save_related(request, form, formsets, change)
        if change:
            changed = changed_labels(
                request.registration_prior_snapshot or {}, registration_snapshot(form.instance)
            )
            RegistrationEvent.objects.create(
                registration=form.instance,
                actor=request.user,
                event_type="Admin update",
                details=(
                    "DBGI admin updated the registration"
                    + (f": {', '.join(changed)}." if changed else " (workflow status only).")
                ),
                snapshot=request.registration_prior_snapshot or {},
                resulting_snapshot=registration_snapshot(form.instance),
            )
            notify_admin_status_change(
                form.instance,
                request.registration_prior_status,
            )
        else:
            RegistrationEvent.objects.create(
                registration=form.instance,
                actor=request.user,
                event_type="Admin created",
                details="Registration created by DBGI admin.",
                resulting_snapshot=registration_snapshot(form.instance),
            )


@admin.register(OpportunityRanking)
class OpportunityRankingAdmin(ModelAdmin):
    list_display = (
        "opportunity_title",
        "scope_name",
        "calculated_rank_display",
        "company",
        "registration_link",
        "original_submitted_at",
    )
    list_display_links = None
    list_filter = ("opportunity_scope__opportunity", "opportunity_scope")
    search_fields = (
        "opportunity_scope__opportunity__title",
        "opportunity_scope__name",
        "company__name",
        "project_title",
    )
    ordering = (
        "opportunity_scope__opportunity__title",
        "opportunity_scope__name",
        "original_submitted_at",
        "id",
    )
    actions = None

    def get_queryset(self, request):
        earliest_company_registration = (
            Registration.objects.filter(
                status=Registration.Status.ELIGIBLE_MATCHED,
                opportunity_scope_id=OuterRef("opportunity_scope_id"),
                company_id=OuterRef("company_id"),
            )
            .order_by("original_submitted_at", "id")
            .values("id")[:1]
        )
        return (
            super()
            .get_queryset(request)
            .filter(
                status=Registration.Status.ELIGIBLE_MATCHED,
                opportunity_scope__isnull=False,
                id=Subquery(earliest_company_registration),
            )
            .select_related("company", "opportunity_scope__opportunity")
            .annotate(
                calculated_rank=Window(
                    expression=Rank(),
                    partition_by=[F("opportunity_scope_id")],
                    order_by=F("original_submitted_at").asc(),
                )
            )
        )

    @admin.display(description="Opportunity", ordering="opportunity_scope__opportunity__title")
    def opportunity_title(self, obj):
        return obj.opportunity_scope.opportunity.title

    @admin.display(description="Ranking scope", ordering="opportunity_scope__name")
    def scope_name(self, obj):
        return obj.opportunity_scope.name

    @admin.display(description="Rank", ordering="calculated_rank")
    def calculated_rank_display(self, obj):
        scope_id = obj.opportunity_scope_id
        rank_order = latest_rank_orders([scope_id]).get(scope_id)
        decisions = latest_tie_decisions([scope_id])
        if not rank_order and not decisions:
            return obj.calculated_rank
        entries = rank_scope(
            scope_id, ranked_registrations([scope_id])[scope_id], decisions, rank_order
        )
        return next(entry.rank for entry in entries if entry.registration.pk == obj.pk)

    @admin.display(description="Registration")
    def registration_link(self, obj):
        url = reverse("admin:registrations_registration_change", args=(obj.pk,))
        return format_html('<a href="{}">{}</a>', url, obj.reference)

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(RankingTieDecision)
class RankingTieDecisionAdmin(ModelAdmin):
    """Tie orders DBGI set. They apply only while Portal settings let DBGI order ties."""

    list_display = ("opportunity_scope", "submitted_at", "decided_by", "decided_at")
    readonly_fields = (
        "opportunity_scope",
        "submitted_at",
        "order",
        "reason",
        "decided_by",
        "decided_at",
    )

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(RegistrationEvent)
class RegistrationEventAdmin(ModelAdmin):
    list_display = ("registration", "event_type", "actor", "created_at")
    list_filter = ("event_type", "created_at")
    search_fields = ("registration__project_title", "details")
    readonly_fields = (
        "registration",
        "actor",
        "event_type",
        "details",
        "snapshot",
        "resulting_snapshot",
        "created_at",
    )

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(RegistrationNotification)
class RegistrationNotificationAdmin(ModelAdmin):
    list_display = (
        "recipient",
        "registration",
        "event_type",
        "email_status",
        "email_attempts",
        "read_at",
        "created_at",
    )
    list_filter = ("event_type", "email_status", "read_at", "created_at")
    search_fields = ("recipient__username", "registration__project_title", "title")
    readonly_fields = (
        "recipient",
        "registration",
        "event_type",
        "event_key",
        "title",
        "message",
        "read_at",
        "email_address",
        "email_subject",
        "email_body",
        "email_status",
        "email_attempts",
        "email_last_attempt_at",
        "email_sent_at",
        "email_error",
        "created_at",
    )
    actions = ("retry_failed_emails",)

    @admin.action(description="Retry selected failed email deliveries")
    def retry_failed_emails(self, request, queryset):
        attempted = 0
        for notification in queryset:
            attempted += int(retry_notification_email(notification))
        self.message_user(request, f"Retried {attempted} email delivery attempt(s).")

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(NotificationEventSetting)
class NotificationEventSettingAdmin(ModelAdmin):
    list_display = ("event_type", "email_enabled", "updated_at")
    list_editable = ("email_enabled",)
    readonly_fields = ("event_type", "email_preview", "updated_at")
    fields = (
        "event_type",
        "email_enabled",
        "email_subject_template",
        "email_body_template",
        "email_preview",
        "updated_at",
    )

    @admin.display(description="Preview")
    def email_preview(self, obj):
        if not obj:
            return "Save the setting to preview it."
        subject, body = obj.render_email(
            {
                "title": "Registration confirmed",
                "message": "DBGI updated registration DBGI-000123.",
                "registration_reference": "DBGI-000123",
                "portal_url": "https://registration.dbgi.ph",
            }
        )
        return format_html(
            '<pre style="white-space: pre-wrap">{}</pre>',
            f"Subject: {subject}\n\n{body}",
        )

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(MatchingSuggestion)
class MatchingSuggestionAdmin(ModelAdmin):
    list_display = ("registration", "outcome", "confidence", "score", "rule_version", "created_at")
    list_filter = ("outcome", "confidence", "rule_version", "is_current")
    readonly_fields = (
        "registration",
        "candidate_scope",
        "outcome",
        "confidence",
        "score",
        "supporting_factors",
        "conflicting_factors",
        "rule_version",
        "is_current",
        "created_at",
    )

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(RegistrationReviewDecision)
class RegistrationReviewDecisionAdmin(ModelAdmin):
    list_display = ("registration", "decision", "actor", "created_at")
    list_filter = ("decision", "created_at")
    readonly_fields = (
        "registration",
        "suggestion",
        "opportunity_scope",
        "decision",
        "rationale",
        "actor",
        "registration_version",
        "created_at",
    )

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


class RegistrationItemApprovalInline(TabularInline):
    model = RegistrationItemApproval
    extra = 0

    def get_formset(self, request, obj=None, **kwargs):
        # formfield_for_foreignkey has no access to the parent approval, so pass it on the request.
        request.category_approval_for_items = obj
        return super().get_formset(request, obj, **kwargs)

    def formfield_for_foreignkey(self, db_field, request, **kwargs):
        if db_field.name != "registration_item":
            return super().formfield_for_foreignkey(db_field, request, **kwargs)
        items = RegistrationItem.objects.select_related("registration", "product")
        approval = getattr(request, "category_approval_for_items", None)
        if approval is not None:
            items = items.filter(registration_id=approval.registration_id)
        kwargs["queryset"] = items
        field = super().formfield_for_foreignkey(db_field, request, **kwargs)
        # Identical products on different registrations would otherwise share one label.
        field.label_from_instance = lambda item: f"{item.registration.reference} - {item}"
        return field


class RegistrationCategoryApprovalForm(forms.ModelForm):
    class Meta:
        model = RegistrationCategoryApproval
        fields = "__all__"

    def clean(self):
        cleaned = super().clean()
        decided = cleaned.get("status") != RegistrationCategoryApproval.Status.PENDING
        # The same rule as the portal's own price decision: the company reads this reason.
        if decided and len((cleaned.get("rationale") or "").strip()) < 5:
            self.add_error(
                "rationale", "Write the reason, at least 5 characters. The company can read it."
            )
        return cleaned


@admin.register(RegistrationCategoryApproval)
class RegistrationCategoryApprovalAdmin(ModelAdmin):
    form = RegistrationCategoryApprovalForm
    list_display = (
        "registration",
        "category",
        "status",
        "valid_until",
        "reviewed_by",
        "reviewed_at",
    )
    list_filter = ("status", "category", "valid_until")
    search_fields = ("registration__project_title", "registration__company__name", "category")
    # save_model records the saving administrator and time, so these are not editable.
    readonly_fields = (
        "reviewed_by",
        "reviewed_at",
        "version",
        "created_at",
        "updated_at",
        "project_rank",
        "project_prices",
    )
    inlines = (RegistrationItemApprovalInline,)

    @admin.display(description="Rank on this project")
    def project_rank(self, obj):
        return rank_text(obj.registration) if obj and obj.pk else "-"

    @admin.display(description="Approved prices on this project")
    def project_prices(self, obj):
        rows = project_price_rows(obj.registration) if obj and obj.pk else []
        if not rows:
            return "None yet"
        return format_html_join(
            "",
            "<div>Rank {}: {} ({}), {}: {}</div>",
            (
                (row["rank"], row["company"], row["reference"], row["product"], row["price"])
                for row in rows
            ),
        )

    # View only since 2026-11-23: prices are decided with Decide price on the deal page, where the
    # landed cost floor, the admin discount limit, and the rank checkbox all apply.
    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False

    def save_model(self, request, obj, form, change):
        request.commercial_prior_snapshot = registration_snapshot(obj.registration)
        if change:
            obj.version += 1
        if (
            obj.status
            in {
                RegistrationCategoryApproval.Status.APPROVED,
                RegistrationCategoryApproval.Status.PARTIALLY_APPROVED,
            }
            and not obj.valid_until
        ):
            # Decision C1: without a date from DBGI, the Portal settings length applies
            obj.valid_until = timezone.localdate() + timedelta(
                days=PortalSetting.current().price_valid_days
            )
        if "valid_until" in form.changed_data or not change:
            obj.expiry_reminder_sent_at = None
        obj.reviewed_by = request.user
        obj.reviewed_at = timezone.now()
        super().save_model(request, obj, form, change)

    def save_related(self, request, form, formsets, change):
        super().save_related(request, form, formsets, change)
        registration = form.instance.registration
        registration.version += 1
        registration.save(update_fields=("version", "updated_at"))
        RegistrationEvent.objects.create(
            registration=registration,
            actor=request.user,
            event_type="Commercial decision",
            details=(
                f"DBGI marked the {form.instance.category} price "
                f"{form.instance.get_status_display()}. {form.instance.rationale}"
            ).strip(),
            snapshot=request.commercial_prior_snapshot,
        )
        notify_price_decision(form.instance)
        for warning in price_warnings(form.instance):
            messages.warning(request, warning)


@admin.register(PriceApprovalRenewal)
class PriceApprovalRenewalAdmin(ModelAdmin):
    list_display = (
        "category_approval",
        "status",
        "requested_by",
        "requested_at",
        "new_valid_until",
        "decided_by",
    )
    list_filter = ("status", "requested_at")
    search_fields = (
        "category_approval__registration__project_title",
        "category_approval__registration__company__name",
    )
    readonly_fields = (
        "category_approval",
        "requested_by",
        "reason",
        "status",
        "previous_valid_until",
        "new_valid_until",
        "decided_by",
        "decision_reason",
        "requested_at",
        "decided_at",
    )

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


admin.site.unregister(Group)


@admin.register(Group)
class GroupAdmin(BaseGroupAdmin, ModelAdmin):
    pass


class ReadOnlyAdmin(ModelAdmin):
    """A permanent record: DBGI can read it here, and the portal's screens create it."""

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(ProjectChange)
class ProjectChangeAdmin(ReadOnlyAdmin):
    list_display = (
        "kind",
        "source_scope",
        "target_scope",
        "price_action",
        "decided_by",
        "decided_at",
    )
    list_filter = ("kind", "price_action")
    search_fields = (
        "reason",
        "source_scope__opportunity__title",
        "target_scope__opportunity__title",
    )


class RepeatOrderLineInline(TabularInline):
    model = RepeatOrderLine
    extra = 0
    can_delete = False

    def has_add_permission(self, request, obj=None):
        return False

    def has_change_permission(self, request, obj=None):
        return False


@admin.register(RepeatOrder)
class RepeatOrderAdmin(ReadOnlyAdmin):
    list_display = ("registration", "status", "requested_by", "requested_at", "decided_by")
    list_filter = ("status",)
    search_fields = ("registration__project_title", "registration__company__name")
    exclude = ("noa_file", "ntp_file")
    inlines = (RepeatOrderLineInline,)


@admin.register(PublicHoliday)
class PublicHolidayAdmin(ModelAdmin):
    list_display = ("date", "name")
    search_fields = ("name",)
