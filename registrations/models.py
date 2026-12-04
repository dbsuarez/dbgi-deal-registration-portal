import re
from decimal import Decimal
from pathlib import Path
from string import Formatter
from uuid import uuid4

from django.contrib.auth.models import AbstractUser
from django.core.exceptions import ValidationError
from django.core.validators import FileExtensionValidator, MaxValueValidator, MinValueValidator
from django.db import models, transaction
from django.db.models.functions import Coalesce
from django.db.models.signals import post_delete
from django.dispatch import receiver
from django.utils import timezone


def registration_upload_path(instance, filename):
    extension = Path(filename).suffix.lower()
    return f"private/registrations/{uuid4().hex}{extension}"


def validate_attachment_size(upload):
    max_bytes = 10 * 1024 * 1024
    if upload.size > max_bytes:
        raise ValidationError("Attachments must be no larger than 10 MB.")


ATTACHMENT_SIGNATURES = {
    "pdf": (b"%PDF-",),
    "png": (b"\x89PNG\r\n\x1a\n",),
    "jpg": (b"\xff\xd8\xff",),
    "jpeg": (b"\xff\xd8\xff",),
    "docx": (b"PK\x03\x04",),
    "xlsx": (b"PK\x03\x04",),
}


def validate_attachment_content(upload):
    """Reject files whose first bytes do not match the declared extension."""
    extension = Path(getattr(upload, "name", "") or "").suffix.lower().lstrip(".")
    signatures = ATTACHMENT_SIGNATURES.get(extension)
    if not signatures:
        raise ValidationError("Attachments must be a PDF, PNG, JPEG, DOCX, or XLSX file.")
    upload.seek(0)
    header = upload.read(8)
    upload.seek(0)
    if not any(header.startswith(signature) for signature in signatures):
        raise ValidationError(
            "The file content does not match its extension. Upload the original document."
        )


class Company(models.Model):
    name = models.CharField(max_length=200, unique=True)
    partner_code = models.CharField(max_length=40, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]
        verbose_name_plural = "companies"

    def __str__(self):
        return self.name


class User(AbstractUser):
    class Role(models.TextChoices):
        COMPANY = "company", "Company user"
        DBGI_ADMIN = "dbgi_admin", "DBGI admin"

    is_owner = models.BooleanField(
        "owner (approves bigger discounts)",
        default=False,
        help_text=(
            "For a DBGI admin: approves discounts above the admin limit, can change any price, "
            "and can go below landed cost after a clear warning. Gets an email for each one."
        ),
    )
    company = models.ForeignKey(
        Company,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="users",
    )
    role = models.CharField(max_length=20, choices=Role.choices, default=Role.COMPANY)
    designation = models.CharField(max_length=160, blank=True)
    phone_number = models.CharField(max_length=40, blank=True)
    show_end_user_field_help = models.BooleanField(default=True)

    @property
    def is_dbgi_admin(self):
        return self.is_superuser or (self.is_staff and self.role == self.Role.DBGI_ADMIN)

    @property
    def is_price_owner(self):
        """The owner approves discounts above the admin limit, and may price below landed cost."""
        return self.is_owner and self.is_dbgi_admin

    def clean(self):
        super().clean()
        if self.role == self.Role.COMPANY and not self.company_id and not self.is_superuser:
            raise ValidationError({"company": "Company users must belong to a company."})
        if self.role == self.Role.DBGI_ADMIN and self.company_id:
            raise ValidationError({"company": "DBGI admins must not be assigned to a company."})
        if self.role == self.Role.DBGI_ADMIN and not self.is_staff:
            raise ValidationError({"is_staff": "DBGI admins must have staff access."})


class ProductQuerySet(models.QuerySet):
    def with_landed_cost(self, at=None):
        """Annotate each product with landed_cost, the cost in effect `at` (default now).
        None when no landed cost was entered yet: such a product cannot be priced."""
        in_effect = ProductLandedCost.objects.filter(
            product=models.OuterRef("pk"), effective_from__lte=at or timezone.now()
        ).order_by("-effective_from", "-id")
        return self.annotate(landed_cost=models.Subquery(in_effect.values("unit_cost")[:1]))

    def with_list_price(self, at=None):
        """Annotate each product with the price in effect `at` (default now): list_price, and
        list_price_id, the ProductPrice it came from. A product with no price yet shows 0.00."""
        in_effect = ProductPrice.objects.filter(
            product=models.OuterRef("pk"), effective_from__lte=at or timezone.now()
        ).order_by("-effective_from", "-id")
        return self.annotate(
            list_price_id=models.Subquery(in_effect.values("pk")[:1]),
            list_price=Coalesce(
                models.Subquery(in_effect.values("unit_price")[:1]),
                models.Value(Decimal("0.00")),
                output_field=models.DecimalField(max_digits=14, decimal_places=2),
            ),
        )


class Product(models.Model):
    code = models.CharField(max_length=80, unique=True)
    name = models.CharField(max_length=240)
    category = models.CharField(max_length=120)
    currency = models.CharField(max_length=3, default="PHP")
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    objects = ProductQuerySet.as_manager()

    class Meta:
        ordering = ["code", "name"]

    def __str__(self):
        return f"{self.code} - {self.name}"


class ProductPrice(models.Model):
    """A permanent, dated list price. To change a price, add a new record; never edit one."""

    class VatBasis(models.TextChoices):
        INCLUSIVE = "inclusive", "VAT-inclusive"

    product = models.ForeignKey(Product, on_delete=models.PROTECT, related_name="prices")
    unit_price = models.DecimalField(
        max_digits=14, decimal_places=2, validators=[MinValueValidator(0)]
    )
    currency = models.CharField(max_length=3, editable=False)
    vat_basis = models.CharField(
        max_length=20, choices=VatBasis.choices, default=VatBasis.INCLUSIVE, editable=False
    )
    effective_from = models.DateTimeField(default=timezone.now)
    reason = models.TextField()
    created_by = models.ForeignKey(
        User,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        editable=False,
        related_name="product_prices",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-effective_from", "-id"]
        constraints = [
            models.UniqueConstraint(
                fields=["product", "effective_from"], name="unique_product_price_start"
            )
        ]

    def clean(self):
        super().clean()
        if self._state.adding and self.effective_from:
            if timezone.localtime(self.effective_from).date() < timezone.localdate():
                raise ValidationError(
                    {"effective_from": "A price cannot start in the past. Use today or later."}
                )

    def save(self, *args, **kwargs):
        if not self._state.adding:
            raise ValidationError("A saved price cannot change. Add a new price instead.")
        self.currency = self.product.currency
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.product.code}: {self.unit_price} from {self.effective_from:%Y-%m-%d}"


class ProductLandedCost(models.Model):
    """What one unit costs DBGI once it arrives (DBGI only). No approved price may go below it,
    except by the owner with a clear warning. Add a new record to change it; never edit one."""

    product = models.ForeignKey(Product, on_delete=models.PROTECT, related_name="landed_costs")
    unit_cost = models.DecimalField(
        max_digits=14, decimal_places=2, validators=[MinValueValidator(0)]
    )
    effective_from = models.DateTimeField(default=timezone.now)
    reason = models.TextField()
    created_by = models.ForeignKey(
        User,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        editable=False,
        related_name="product_landed_costs",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-effective_from", "-id"]
        constraints = [
            models.UniqueConstraint(
                fields=["product", "effective_from"], name="unique_product_landed_cost_start"
            )
        ]

    def clean(self):
        super().clean()
        if self._state.adding and self.effective_from:
            if timezone.localtime(self.effective_from).date() < timezone.localdate():
                raise ValidationError(
                    {"effective_from": "A cost cannot start in the past. Use today or later."}
                )

    def save(self, *args, **kwargs):
        if not self._state.adding:
            raise ValidationError("A saved cost cannot change. Add a new cost instead.")
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.product.code}: cost {self.unit_cost} from {self.effective_from:%Y-%m-%d}"


def normalize_end_user_value(value):
    return " ".join(re.sub(r"[^a-z0-9 ]", " ", value.lower()).split())


class GeographicDataset(models.Model):
    version = models.CharField(max_length=40, unique=True)
    source_url = models.URLField()
    is_current = models.BooleanField(default=True)
    imported_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-imported_at"]

    def __str__(self):
        return self.version


class GeographicArea(models.Model):
    class Level(models.TextChoices):
        REGION = "region", "Region"
        PROVINCE = "province", "Province"
        CITY_MUNICIPALITY = "city_municipality", "City or municipality"
        BARANGAY = "barangay", "Barangay"

    code = models.CharField(max_length=10, primary_key=True)
    name = models.CharField(max_length=180)
    level = models.CharField(max_length=24, choices=Level.choices)
    region_code = models.CharField(max_length=10, db_index=True)
    province_code = models.CharField(max_length=10, blank=True, db_index=True)
    city_municipality_code = models.CharField(max_length=10, blank=True, db_index=True)
    area_type = models.CharField(max_length=40, blank=True)
    postal_code = models.CharField(max_length=20, blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["name", "code"]
        indexes = [models.Index(fields=["level", "is_active", "name"])]

    def __str__(self):
        return self.name


class EndUserClassificationOption(models.Model):
    class Category(models.TextChoices):
        ORGANIZATION_TYPE = "organization_type", "Organization type"
        SECTOR = "sector", "Sector"

    class Status(models.TextChoices):
        PENDING = "pending", "Pending review"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"

    category = models.CharField(max_length=32, choices=Category.choices)
    name = models.CharField(max_length=160)
    normalized_name = models.CharField(max_length=160, editable=False)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    is_active = models.BooleanField(default=True)
    proposed_by_company = models.ForeignKey(
        Company,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="proposed_end_user_classifications",
    )
    created_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_end_user_classifications",
    )
    reviewed_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reviewed_end_user_classifications",
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["category", "name", "id"]
        constraints = [
            models.UniqueConstraint(
                fields=["category", "normalized_name"],
                name="unique_end_user_classification_name",
            )
        ]

    def save(self, *args, **kwargs):
        self.normalized_name = normalize_end_user_value(self.name)
        super().save(*args, **kwargs)

    def __str__(self):
        return self.name


class EndUser(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending verification"
        VERIFIED = "verified", "Verified"
        REJECTED = "rejected", "Rejected"

    class GovernmentBranch(models.TextChoices):
        NATIONAL = "National government", "National Government"
        LOCAL = "Local government", "Local Government"
        GOCC = "Government-owned or controlled corporation", "GOCC"
        CONSTITUTIONAL = "Constitutional office", "Constitutional Office"
        OTHER = "Other government entity", "Other Government Entity"

    official_name = models.CharField(max_length=240)
    acronym = models.CharField(max_length=80, blank=True)
    parent = models.ForeignKey(
        "self", on_delete=models.PROTECT, null=True, blank=True, related_name="sub_organizations"
    )
    government_branch = models.CharField(
        max_length=120, choices=GovernmentBranch.choices, blank=True
    )
    organization_type = models.CharField(max_length=160, blank=True)
    sector = models.CharField(max_length=160, blank=True)
    region = models.CharField(max_length=160, blank=True)
    province = models.CharField(max_length=160, blank=True)
    city_municipality = models.CharField(max_length=160)
    street_address = models.TextField(blank=True)
    postal_code = models.CharField(max_length=20, blank=True)
    philgeps_reference = models.CharField(max_length=120, blank=True)
    source_url = models.URLField(blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    is_active = models.BooleanField(default=True)
    proposed_by_company = models.ForeignKey(
        Company, on_delete=models.SET_NULL, null=True, blank=True, related_name="proposed_end_users"
    )
    created_by = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True, related_name="created_end_users"
    )
    verified_by = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True, related_name="verified_end_users"
    )
    verified_at = models.DateTimeField(null=True, blank=True)
    normalized_name = models.CharField(max_length=240, editable=False)
    normalized_address = models.TextField(editable=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["official_name", "id"]
        indexes = [
            models.Index(fields=["status", "is_active"]),
            models.Index(fields=["normalized_name"]),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=["normalized_name", "normalized_address"],
                condition=models.Q(is_active=True),
                name="unique_active_normalized_end_user",
            )
        ]
        verbose_name = "End-user"
        verbose_name_plural = "End-users"

    @property
    def full_address(self):
        return ", ".join(
            part
            for part in (
                self.street_address,
                self.city_municipality,
                self.province,
                self.region,
                self.postal_code,
            )
            if part
        )

    def save(self, *args, **kwargs):
        self.normalized_name = normalize_end_user_value(self.official_name)
        self.normalized_address = normalize_end_user_value(self.full_address)
        super().save(*args, **kwargs)

    def __str__(self):
        return self.official_name


class EndUserAlias(models.Model):
    end_user = models.ForeignKey(EndUser, on_delete=models.CASCADE, related_name="aliases")
    name = models.CharField(max_length=240)

    class Meta:
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(fields=["end_user", "name"], name="unique_end_user_alias")
        ]
        verbose_name = "End-user alias"
        verbose_name_plural = "End-user aliases"

    def __str__(self):
        return self.name


class Opportunity(models.Model):
    class ProjectStatus(models.TextChoices):
        UPCOMING = "upcoming", "Upcoming"
        ACTIVE = "active", "Active"
        WON = "won", "Won"
        LOST = "lost", "Lost"
        CANCELLED = "cancelled", "Cancelled"
        ON_HOLD = "on_hold", "On hold"

    end_user = models.ForeignKey(
        EndUser, on_delete=models.PROTECT, null=True, blank=True, related_name="opportunities"
    )
    title = models.CharField(max_length=240)
    end_user_name = models.CharField(max_length=240)
    end_user_address = models.TextField()
    project_status = models.CharField(
        max_length=20, choices=ProjectStatus.choices, default=ProjectStatus.UPCOMING
    )
    is_active = models.BooleanField(default=True)
    # Decision B7: linked registrations keep their place for 60 days while the project is on hold.
    on_hold_since = models.DateTimeField(null=True, blank=True, editable=False)
    hold_reminder_sent_at = models.DateTimeField(null=True, blank=True, editable=False)
    hold_limit_reached_at = models.DateTimeField(null=True, blank=True, editable=False)
    # Set when DBGI confirms a company's Won report; cleared by any other status change.
    won_by_company = models.ForeignKey(
        "Company",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        editable=False,
        related_name="+",
    )
    created_by = models.ForeignKey(User, on_delete=models.PROTECT, related_name="opportunities")
    created_at = models.DateTimeField(auto_now_add=True)

    def update_hold_clock(self, previous_status):
        """Decision B7: a new hold starts a new 60-day period; leaving the hold ends it."""
        if self.project_status != self.ProjectStatus.ON_HOLD:
            self.on_hold_since = None
        elif previous_status != self.ProjectStatus.ON_HOLD:
            self.on_hold_since = timezone.now()
            self.hold_reminder_sent_at = None
            self.hold_limit_reached_at = None

    class Meta:
        ordering = ["title", "id"]
        indexes = [models.Index(fields=["is_active", "end_user_name"])]
        verbose_name_plural = "opportunities"

    def __str__(self):
        return self.title


class OpportunityScope(models.Model):
    class ScopeType(models.TextChoices):
        WHOLE = "whole", "Whole opportunity"
        LOT = "lot", "Specific lot"

    opportunity = models.ForeignKey(Opportunity, on_delete=models.PROTECT, related_name="scopes")
    name = models.CharField(max_length=200)
    scope_type = models.CharField(max_length=10, choices=ScopeType.choices)
    description = models.TextField(blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["opportunity__title", "name"]
        constraints = [
            models.UniqueConstraint(
                fields=["opportunity", "name"], name="unique_scope_name_per_opportunity"
            )
        ]

    def __str__(self):
        return f"{self.opportunity.title} | {self.name}"


class Registration(models.Model):
    class Status(models.TextChoices):
        SUBMITTED = "submitted", "Submitted"
        UNDER_REVIEW = "under_review", "Under review"
        CHANGES_REQUESTED = "changes_requested", "Returned for changes"
        RESUBMITTED = "resubmitted", "Resubmitted"
        ELIGIBLE_MATCHED = "eligible_matched", "Registered"
        REVIEW_REQUIRED = "review_required", "Review required after edit"
        REJECTED = "rejected", "Rejected"
        CLOSED = "closed", "Cancelled"

    class CloseReason(models.TextChoices):
        ANOTHER_COMPANY_WON = "another_company_won", "Another company won"
        PROJECT_CANCELLED = "project_cancelled", "The project was cancelled"
        STOPPED_PURSUING = "stopped_pursuing", "The company stopped pursuing it"
        DISQUALIFIED = "disqualified", "The company was disqualified"
        OTHER = "other", "Other"
        # Deals withdrawn before Close deal replaced Withdraw (2026-11-19).
        WITHDRAWN = "withdrawn", "Withdrawn by the company"

    company = models.ForeignKey(Company, on_delete=models.PROTECT, related_name="registrations")
    submitted_by = models.ForeignKey(User, on_delete=models.PROTECT, related_name="registrations")
    end_user = models.ForeignKey(
        EndUser, on_delete=models.PROTECT, null=True, blank=True, related_name="registrations"
    )
    end_user_name = models.CharField(max_length=240)
    end_user_address = models.TextField()
    project_title = models.CharField(max_length=240)
    bid_date = models.DateField()
    delivery_date = models.DateField()
    contact_person = models.CharField(max_length=200)
    contact_designation = models.CharField(max_length=160)
    contact_email = models.EmailField()
    contact_number = models.CharField(max_length=40)
    evidence_description = models.TextField(default="")
    evidence_url = models.URLField(blank=True)
    evidence_sharing_confirmed = models.BooleanField(default=False)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.SUBMITTED)
    needs_review = models.BooleanField(default=False)
    opportunity_scope = models.ForeignKey(
        OpportunityScope,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="registrations",
    )
    original_submitted_at = models.DateTimeField(default=timezone.now, editable=False)
    # Close deal: the company or DBGI ends the deal; DBGI can reopen it to its earlier status.
    closed_at = models.DateTimeField(null=True, blank=True, editable=False)
    closed_by = models.ForeignKey(
        User, on_delete=models.PROTECT, null=True, blank=True, editable=False, related_name="+"
    )
    close_reason = models.CharField(
        max_length=30, choices=CloseReason.choices, blank=True, editable=False
    )
    status_before_close = models.CharField(max_length=20, blank=True, editable=False)
    # Decision B6: an unconfirmed registration gets a reminder on day 53 and DBGI review on day 60.
    limit_reminder_sent_at = models.DateTimeField(null=True, blank=True, editable=False)
    limit_reached_at = models.DateTimeField(null=True, blank=True, editable=False)
    version = models.PositiveIntegerField(default=1)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["company", "-created_at"], name="reg_company_created_idx"),
            models.Index(
                fields=["status", "opportunity_scope", "original_submitted_at", "id"],
                name="reg_rank_lookup_idx",
            ),
        ]

    # Evidence is frozen once a reviewer has it or a decision exists, so an
    # upload or delete can never change what a decision was based on.
    EVIDENCE_LOCKED_STATUSES = frozenset({Status.UNDER_REVIEW, Status.REJECTED, Status.CLOSED})
    # The company or DBGI can close a deal at any point before it is rejected or closed.
    CLOSABLE_STATUSES = frozenset(set(Status) - {Status.REJECTED, Status.CLOSED})

    @property
    def reference(self):
        return f"DBGI-{self.pk:06d}" if self.pk else "New registration"

    def clean(self):
        super().clean()
        if not self.evidence_description.strip():
            raise ValidationError(
                {"evidence_description": "Describe the attachment for this opportunity."}
            )
        if not self.evidence_sharing_confirmed:
            raise ValidationError(
                {
                    "evidence_sharing_confirmed": (
                        "Confirm that you are authorized to share this attachment."
                    )
                }
            )

    def __str__(self):
        return f"{self.reference} - {self.project_title}"

    @property
    def project_status(self):
        if not self.opportunity_scope_id:
            return None
        return self.opportunity_scope.opportunity.project_status

    @property
    def project_status_label(self):
        if not self.opportunity_scope_id:
            return "Not linked"
        return self.opportunity_scope.opportunity.get_project_status_display()

    PARTNER_WON_VIEWS = {
        "won_by_you": "Won by your company",
        "awarded_to_other": "Awarded to another company",
        "awarded": "Awarded",
    }

    def project_status_view(self, user):
        """The project status as this viewer should read it.

        A plain "Won" on every linked deal could make a losing company think it won, so partners see
        whether their own company won ("won_by_you"), another company did ("awarded_to_other"), or
        DBGI set Won without saying who ("awarded"). DBGI sees the plain status.
        """
        if not self.opportunity_scope_id:
            return None
        opportunity = self.opportunity_scope.opportunity
        if (
            opportunity.project_status != Opportunity.ProjectStatus.WON
            or user is None
            or user.is_dbgi_admin
        ):
            return opportunity.project_status
        if not opportunity.won_by_company_id:
            return "awarded"
        return (
            "won_by_you" if opportunity.won_by_company_id == self.company_id else "awarded_to_other"
        )

    def project_status_label_for(self, user):
        view = self.project_status_view(user)
        return self.PARTNER_WON_VIEWS.get(view) or self.project_status_label

    @property
    def price_status(self):
        approvals = list(self.category_approvals.all())
        if not approvals:
            return "not_requested"
        # A price waiting for the owner is still pending for everyone outside DBGI.
        statuses = {
            RegistrationCategoryApproval.Status.PENDING
            if approval.effective_status == RegistrationCategoryApproval.Status.OWNER_REVIEW
            else approval.effective_status
            for approval in approvals
        }
        if statuses == {RegistrationCategoryApproval.Status.APPROVED}:
            return "approved"
        if statuses == {RegistrationCategoryApproval.Status.EXPIRED}:
            return "expired"
        if RegistrationCategoryApproval.Status.CHANGES_REQUESTED in statuses:
            return "changes_requested"
        if statuses == {RegistrationCategoryApproval.Status.REJECTED}:
            return "rejected"
        if statuses == {RegistrationCategoryApproval.Status.PENDING}:
            return "pending"
        return "partially_approved"

    @property
    def price_status_label(self):
        labels = {
            "not_requested": "Not requested",
            "pending": "Pending",
            "changes_requested": "Needs a new price",
            "partially_approved": "Partially approved",
            "approved": "Approved",
            "rejected": "Rejected",
            "expired": "Expired",
        }
        return labels[self.price_status]


class RankingTieDecision(models.Model):
    """DBGI's permanent order for registrations with the same submission time. Changing it adds a
    new record; the latest one applies. The reason is DBGI-only, as it may name other companies."""

    opportunity_scope = models.ForeignKey(
        OpportunityScope, on_delete=models.PROTECT, related_name="tie_decisions"
    )
    submitted_at = models.DateTimeField()
    order = models.JSONField()
    reason = models.TextField()
    decided_by = models.ForeignKey(
        User, on_delete=models.PROTECT, related_name="ranking_tie_decisions"
    )
    decided_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-decided_at", "-id"]

    def save(self, *args, **kwargs):
        if not self._state.adding:
            raise ValidationError("A saved tie decision cannot change. Add a new one instead.")
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.opportunity_scope}: tie at {self.submitted_at:%Y-%m-%d %H:%M}"


class OpportunityRanking(Registration):
    class Meta:
        proxy = True
        verbose_name = "opportunity ranking"
        verbose_name_plural = "opportunity rankings"


class MatchingSuggestion(models.Model):
    class Outcome(models.TextChoices):
        SAME_SCOPE = "same_scope", "Same opportunity and scope"
        NEW_SCOPE = "new_scope", "Same opportunity with a new scope"
        DIFFERENT = "different", "Different opportunity"
        CLARIFY = "clarify", "Request clarification"

    class Confidence(models.TextChoices):
        HIGH = "high", "High"
        MEDIUM = "medium", "Medium"
        LOW = "low", "Low"

    registration = models.ForeignKey(
        Registration, on_delete=models.CASCADE, related_name="matching_suggestions"
    )
    candidate_scope = models.ForeignKey(
        OpportunityScope,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="matching_suggestions",
    )
    outcome = models.CharField(max_length=20, choices=Outcome.choices)
    confidence = models.CharField(max_length=10, choices=Confidence.choices)
    score = models.PositiveSmallIntegerField()
    supporting_factors = models.JSONField(default=list)
    conflicting_factors = models.JSONField(default=list)
    rule_version = models.CharField(max_length=40, default="matching-v1")
    is_current = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        constraints = [
            models.UniqueConstraint(
                fields=["registration"],
                condition=models.Q(is_current=True),
                name="one_current_matching_suggestion",
            )
        ]


class RegistrationReviewDecision(models.Model):
    class Decision(models.TextChoices):
        START_REVIEW = "start_review", "Start review"
        REQUEST_CHANGES = "request_changes", "Return for changes"
        CONFIRM_MATCH = "confirm_match", "Confirm eligible match"
        REJECT = "reject", "Reject"

    registration = models.ForeignKey(
        Registration, on_delete=models.PROTECT, related_name="review_decisions"
    )
    suggestion = models.ForeignKey(
        MatchingSuggestion,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="decisions",
    )
    opportunity_scope = models.ForeignKey(
        OpportunityScope,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="review_decisions",
    )
    decision = models.CharField(max_length=30, choices=Decision.choices)
    rationale = models.TextField("reason")
    actor = models.ForeignKey(User, on_delete=models.PROTECT, related_name="review_decisions")
    registration_version = models.PositiveIntegerField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]


class CompetitorItem(models.Model):
    registration = models.ForeignKey(
        Registration, on_delete=models.CASCADE, related_name="competitor_items"
    )
    brand = models.CharField(max_length=160)
    item_name = models.CharField(max_length=200)
    bid_price = models.DecimalField(
        max_digits=14, decimal_places=2, validators=[MinValueValidator(0)]
    )
    remarks = models.TextField(blank=True)

    def __str__(self):
        return f"{self.brand} - {self.item_name}"


class CompetitorBrand(models.Model):
    name = models.CharField(max_length=160)
    normalized_name = models.CharField(max_length=160, unique=True, editable=False)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name", "id"]

    def clean(self):
        super().clean()
        self.name = " ".join(self.name.split())
        if not self.name:
            raise ValidationError({"name": "Enter a competitor brand name."})
        self.normalized_name = self.name.casefold()
        if CompetitorBrandAlias.objects.filter(normalized_name=self.normalized_name).exists():
            raise ValidationError(
                {"name": "This name is already assigned as a competitor brand alias."}
            )

    def save(self, *args, **kwargs):
        self.full_clean()
        return super().save(*args, **kwargs)

    def __str__(self):
        return self.name


class CompetitorBrandAlias(models.Model):
    brand = models.ForeignKey(CompetitorBrand, on_delete=models.CASCADE, related_name="aliases")
    name = models.CharField(max_length=160)
    normalized_name = models.CharField(max_length=160, unique=True, editable=False)

    class Meta:
        ordering = ["name", "id"]
        verbose_name_plural = "competitor brand aliases"

    def clean(self):
        super().clean()
        self.name = " ".join(self.name.split())
        if not self.name:
            raise ValidationError({"name": "Enter a competitor brand alias."})
        self.normalized_name = self.name.casefold()
        if CompetitorBrand.objects.filter(normalized_name=self.normalized_name).exists():
            raise ValidationError({"name": "This name is already assigned to a competitor brand."})

    def save(self, *args, **kwargs):
        self.full_clean()
        return super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.name} -> {self.brand.name}"


class CompetitorModel(models.Model):
    brand = models.ForeignKey(CompetitorBrand, on_delete=models.CASCADE, related_name="models")
    name = models.CharField(max_length=200)
    normalized_name = models.CharField(max_length=200, editable=False)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["brand__name", "name", "id"]
        constraints = [
            models.UniqueConstraint(
                fields=["brand", "normalized_name"],
                name="unique_competitor_model_per_brand",
            )
        ]

    def clean(self):
        super().clean()
        self.name = " ".join(self.name.split())
        if not self.name:
            raise ValidationError({"name": "Enter a competitor item or model."})
        self.normalized_name = self.name.casefold()

    def save(self, *args, **kwargs):
        self.full_clean()
        return super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.brand.name} - {self.name}"


class RegistrationItem(models.Model):
    class PriceBasis(models.TextChoices):
        ORIGINAL = "original", "Original registration price basis"
        PRODUCT_CHANGED = "product_changed", "Repriced: product changed"
        COMPANY_REQUEST = "company_request", "Repriced: requested by the company"
        DBGI_DECISION = "dbgi_decision", "Repriced: DBGI decision"

    registration = models.ForeignKey(Registration, on_delete=models.CASCADE, related_name="items")
    product = models.ForeignKey(
        Product, on_delete=models.PROTECT, null=True, blank=True, related_name="registration_items"
    )
    non_catalog_name = models.CharField(max_length=240, blank=True)
    quantity = models.PositiveIntegerField(default=1, validators=[MinValueValidator(1)])
    requested_unit_price = models.DecimalField(
        max_digits=14, decimal_places=2, validators=[MinValueValidator(0)]
    )
    currency = models.CharField(max_length=3, default="PHP")
    list_unit_price_snapshot = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=Decimal("0.00"),
        validators=[MinValueValidator(0)],
    )
    price_version = models.ForeignKey(
        ProductPrice,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        editable=False,
        related_name="registration_items",
    )
    price_basis = models.CharField(
        max_length=20, choices=PriceBasis.choices, default=PriceBasis.ORIGINAL, editable=False
    )
    price_captured_at = models.DateTimeField(default=timezone.now, editable=False)
    justification = models.TextField(blank=True)
    # A typed-in product DBGI's supplier cannot provide: left out of pricing, with the reason.
    supply_declined_at = models.DateTimeField(null=True, blank=True, editable=False)
    supply_decline_reason = models.TextField(blank=True, editable=False)
    supply_declined_by = models.ForeignKey(
        User, on_delete=models.PROTECT, null=True, blank=True, editable=False, related_name="+"
    )

    def clean(self):
        super().clean()
        if not self.product_id and not self.non_catalog_name.strip():
            raise ValidationError(
                {"non_catalog_name": "Choose a catalog product or enter a product description."}
            )

    @property
    def display_name(self):
        return str(self.product) if self.product_id else self.non_catalog_name

    @property
    def requested_discount_percent(self):
        if self.list_unit_price_snapshot <= 0:
            return None
        return (
            (self.list_unit_price_snapshot - self.requested_unit_price)
            / self.list_unit_price_snapshot
            * Decimal("100")
        ).quantize(Decimal("0.01"))

    @property
    def requested_total(self):
        return (self.requested_unit_price * self.quantity).quantize(Decimal("0.01"))

    def __str__(self):
        return self.display_name


class RegistrationCategoryApproval(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        # DBGI asks the company for a new price; the company can then change that category.
        CHANGES_REQUESTED = "changes_requested", "Needs a new price"
        # An admin approved a discount above their limit; the owner decides it.
        OWNER_REVIEW = "owner_review", "Waiting for owner approval"
        PARTIALLY_APPROVED = "partially_approved", "Partially approved"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"
        EXPIRED = "expired", "Expired"

    registration = models.ForeignKey(
        Registration, on_delete=models.PROTECT, related_name="category_approvals"
    )
    category = models.CharField(max_length=120)
    status = models.CharField(max_length=30, choices=Status.choices, default=Status.PENDING)
    rationale = models.TextField("reason", blank=True)
    reviewed_by = models.ForeignKey(
        User, on_delete=models.PROTECT, null=True, blank=True, related_name="category_approvals"
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)
    valid_until = models.DateField(null=True, blank=True)
    # Decision C1: the 14-day expiry reminder; cleared whenever valid_until changes
    expiry_reminder_sent_at = models.DateTimeField(null=True, blank=True, editable=False)
    # While waiting for the owner: what the admin proposed, and who.
    proposed_status = models.CharField(max_length=30, blank=True)
    proposed_by = models.ForeignKey(
        User, on_delete=models.PROTECT, null=True, blank=True, related_name="+"
    )
    version = models.PositiveIntegerField(default=1)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["category", "id"]
        constraints = [
            models.UniqueConstraint(
                fields=["registration", "category"], name="unique_category_approval"
            )
        ]

    @property
    def effective_status(self):
        if (
            self.status in {self.Status.APPROVED, self.Status.PARTIALLY_APPROVED}
            and self.valid_until
            and self.valid_until < timezone.localdate()
        ):
            return self.Status.EXPIRED
        return self.status

    def __str__(self):
        return f"{self.registration.reference} - {self.category}"


class RegistrationItemApproval(models.Model):
    category_approval = models.ForeignKey(
        RegistrationCategoryApproval, on_delete=models.CASCADE, related_name="item_approvals"
    )
    registration_item = models.OneToOneField(
        RegistrationItem, on_delete=models.PROTECT, related_name="price_approval"
    )
    approved_unit_price = models.DecimalField(
        max_digits=14, decimal_places=2, null=True, blank=True, validators=[MinValueValidator(0)]
    )
    remarks = models.TextField(blank=True)

    def clean(self):
        super().clean()
        if self.registration_item.registration_id != self.category_approval.registration_id:
            raise ValidationError("The approved item must belong to the same registration.")


class PriceApprovalRenewal(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"

    category_approval = models.ForeignKey(
        RegistrationCategoryApproval, on_delete=models.PROTECT, related_name="renewals"
    )
    requested_by = models.ForeignKey(
        User, on_delete=models.PROTECT, related_name="price_renewal_requests"
    )
    reason = models.TextField()
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    previous_valid_until = models.DateField(null=True, blank=True)
    new_valid_until = models.DateField(null=True, blank=True)
    decided_by = models.ForeignKey(
        User,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="price_renewal_decisions",
    )
    decision_reason = models.TextField(blank=True)
    requested_at = models.DateTimeField(auto_now_add=True)
    decided_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-requested_at", "-id"]


class ProjectOutcomeReport(models.Model):
    """A partner's report that a linked project was won, lost, or cancelled, for DBGI to confirm."""

    class Outcome(models.TextChoices):
        WON = "won", "Won"
        LOST = "lost", "Lost"
        CANCELLED = "cancelled", "Cancelled"

    class Status(models.TextChoices):
        PENDING = "pending", "Waiting for DBGI"
        CONFIRMED = "confirmed", "Confirmed"
        REJECTED = "rejected", "Not accepted"

    registration = models.ForeignKey(
        Registration, on_delete=models.PROTECT, related_name="outcome_reports"
    )
    opportunity = models.ForeignKey(
        Opportunity, on_delete=models.PROTECT, related_name="outcome_reports"
    )
    outcome = models.CharField(max_length=20, choices=Outcome.choices)
    note = models.TextField()
    reported_by = models.ForeignKey(User, on_delete=models.PROTECT, related_name="outcome_reports")
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    decided_by = models.ForeignKey(
        User,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="decided_outcome_reports",
    )
    decided_at = models.DateTimeField(null=True, blank=True)
    decision_note = models.TextField(blank=True)
    # A Won report needs the Notice of Award, the moment the project is won.
    award_notice = models.FileField(
        "Notice of Award",
        upload_to=registration_upload_path,
        blank=True,
        validators=[
            FileExtensionValidator(
                allowed_extensions=("pdf", "png", "jpg", "jpeg", "docx", "xlsx")
            ),
            validate_attachment_size,
            validate_attachment_content,
        ],
    )
    award_notice_name = models.CharField(max_length=255, blank=True)
    # After DBGI confirms a Won report, DBGI issues the manufacturer and dealer certificates
    # outside the portal; this records that a DBGI admin marked them issued.
    certificates_done_at = models.DateTimeField(null=True, blank=True)
    certificates_done_by = models.ForeignKey(
        User,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="+",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        constraints = [
            models.UniqueConstraint(
                fields=["registration"],
                condition=models.Q(status="pending"),
                name="one_pending_outcome_report_per_registration",
            )
        ]

    def __str__(self):
        outcome, status = self.get_outcome_display(), self.get_status_display()
        return f"{self.registration.reference}: {outcome} ({status})"


class RegistrationEvent(models.Model):
    registration = models.ForeignKey(Registration, on_delete=models.CASCADE, related_name="events")
    actor = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, related_name="registration_events"
    )
    event_type = models.CharField(max_length=80)
    details = models.TextField(blank=True)
    snapshot = models.JSONField(default=dict, blank=True)
    resulting_snapshot = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.registration.reference}: {self.event_type}"


class RegistrationNotification(models.Model):
    class EventType(models.TextChoices):
        SUBMISSION_CONFIRMED = "submission_confirmed", "Submission confirmed"
        REGISTRATION_DECISION = "registration_decision", "Registration decision"
        PRICE_DECISION = "price_decision", "Price decision"
        REGISTRATION_CLOSED = "registration_closed", "Registration closed"
        OUTCOME_REPORTED = "outcome_reported", "Project outcome reported"
        DEADLINE_REMINDER = "deadline_reminder", "60-day deadline reminder"
        DEADLINE_REACHED = "deadline_reached", "60-day deadline reached"
        REVIEW_NEEDED = "review_needed", "Registration needs review"
        RENEWAL_REQUESTED = "renewal_requested", "Price renewal requested"
        REPEAT_ORDER_REQUESTED = "repeat_order_requested", "Repeat order requested"
        OWNER_APPROVAL_NEEDED = "owner_approval_needed", "Discount needs owner approval"
        PRICE_DEADLINE = "price_deadline", "Price due before bidding"
        CERTIFICATES_DUE = "certificates_due", "Certificates to issue"

    class EmailStatus(models.TextChoices):
        NOT_REQUESTED = "not_requested", "Not requested"
        PENDING = "pending", "Pending"
        SENT = "sent", "Sent"
        FAILED = "failed", "Failed"
        SKIPPED = "skipped", "Skipped"

    recipient = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name="registration_notifications"
    )
    registration = models.ForeignKey(
        Registration, on_delete=models.CASCADE, related_name="notifications"
    )
    event_type = models.CharField(max_length=40, choices=EventType.choices)
    event_key = models.CharField(max_length=120)
    title = models.CharField(max_length=200)
    message = models.TextField()
    read_at = models.DateTimeField(null=True, blank=True)
    email_address = models.EmailField(blank=True)
    email_subject = models.CharField(max_length=250, blank=True)
    email_body = models.TextField(blank=True)
    email_status = models.CharField(
        max_length=20,
        choices=EmailStatus.choices,
        default=EmailStatus.NOT_REQUESTED,
    )
    email_attempts = models.PositiveIntegerField(default=0)
    email_last_attempt_at = models.DateTimeField(null=True, blank=True)
    email_sent_at = models.DateTimeField(null=True, blank=True)
    email_error = models.CharField(max_length=500, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        constraints = [
            models.UniqueConstraint(
                fields=["recipient", "event_key"], name="unique_recipient_notification_event"
            )
        ]
        indexes = [
            models.Index(
                fields=["recipient", "read_at", "-created_at"],
                name="reg_notice_inbox_idx",
            )
        ]

    def __str__(self):
        return f"{self.recipient}: {self.title}"


class PortalSetting(models.Model):
    key = models.CharField(max_length=40, unique=True, default="portal", editable=False)
    show_end_user_field_help = models.BooleanField(
        default=True,
        help_text="Show example popovers beside fields in the Add missing End-user dialog.",
    )
    alert_dbgi_on_attachment_change = models.BooleanField(
        "alert DBGI when attachment files change on a registered deal",
        default=True,
        help_text=(
            "On: changing files on a registration DBGI already confirmed flags it for review and "
            "notifies DBGI. Off: the change is only recorded in the registration's Activity."
        ),
    )
    unconfirmed_limit_days = models.PositiveSmallIntegerField(
        "days a deal can wait for DBGI",
        default=60,
        validators=[MinValueValidator(7), MaxValueValidator(365)],
        help_text=(
            "A deal DBGI has not confirmed goes back to DBGI's review list after this many days, "
            "counted from when the partner sent it. It is never rejected by itself. Default: 60."
        ),
    )
    hold_limit_days = models.PositiveSmallIntegerField(
        "days a project can stay on hold",
        default=60,
        validators=[MinValueValidator(7), MaxValueValidator(365)],
        help_text=(
            "Partners keep their place this long while a project is on hold. Then DBGI reviews "
            "the deals again. Default: 60."
        ),
    )
    limit_reminder_days = models.PositiveSmallIntegerField(
        "reminder, days before a limit",
        default=7,
        validators=[MinValueValidator(1), MaxValueValidator(60)],
        help_text=(
            "Partners get a reminder this many days before either limit above. Must be shorter "
            "than both limits. Default: 7."
        ),
    )
    dbgi_orders_ties = models.BooleanField(
        "let DBGI set the order of tied companies",
        default=False,
        help_text=(
            "Off: companies that registered at the very same time keep the same rank, and rank 1 "
            "includes all of them. On: DBGI can put them in order on the Rankings page with "
            "Decide tie. Default: off (the head's answer of 2026-11-11)."
        ),
    )
    street_address_required = models.BooleanField(
        "street address is required for a new end-user",
        default=False,
        help_text="On: partners must type a street address in Add missing End-user. Default: off.",
    )
    competitor_items_required = models.BooleanField(
        "competitor items are required",
        default=False,
        help_text="On: a registration needs at least one competitor item. Default: off.",
    )
    unlisted_product_minimum_value = models.DecimalField(
        "minimum order value for a product we do not list",
        max_digits=14,
        decimal_places=2,
        default=Decimal("1000000.00"),
        validators=[MinValueValidator(0)],
        help_text=(
            "A typed-in product (Not in catalog) needs quantity times requested price of at "
            "least this much, or the registration is refused. 0 turns the rule off. "
            "Default: 1,000,000."
        ),
    )
    admin_discount_limit_percent = models.DecimalField(
        "biggest discount an admin can approve (%)",
        max_digits=5,
        decimal_places=2,
        default=Decimal("5.00"),
        validators=[MinValueValidator(0), MaxValueValidator(100)],
        help_text=(
            "Measured against the list price. A bigger discount goes to the owner for approval. "
            "Default: 5."
        ),
    )
    owner_weekly_summary = models.BooleanField(
        "send the owner a Monday summary email",
        default=True,
        help_text=(
            "Every Monday morning, the owner gets the same few numbers as his Overview page: "
            "prices waiting for him, this month so far, bids coming up, and what is stuck. "
            "Default: on."
        ),
    )
    price_deadline_days = models.PositiveSmallIntegerField(
        "days before bidding that prices must be decided",
        default=7,
        validators=[MinValueValidator(1), MaxValueValidator(60)],
        help_text=(
            "DBGI admins get a reminder when a deal's price is still undecided this many days "
            "before its bid date. Default: 7."
        ),
    )
    repeat_order_valid_days = models.PositiveSmallIntegerField(
        "days an accepted repeat order stays valid",
        default=365,
        validators=[MinValueValidator(1), MaxValueValidator(1825)],
        help_text=(
            "Counted from the day DBGI accepts it. Applies to repeat orders accepted after a "
            "change. Default: 365 (1 year)."
        ),
    )
    price_valid_days = models.PositiveSmallIntegerField(
        "days an approved price stays valid",
        default=90,
        validators=[MinValueValidator(1), MaxValueValidator(730)],
        help_text="Used when DBGI leaves the validity date empty. Default: 90.",
    )
    renewal_extension_days = models.PositiveSmallIntegerField(
        "days a price renewal adds",
        default=30,
        validators=[MinValueValidator(1), MaxValueValidator(365)],
        help_text=(
            "Counted from the current end date, or from today if the price has ended. Default: 30."
        ),
    )
    price_expiry_reminder_days = models.PositiveSmallIntegerField(
        "reminder, days before a price ends",
        default=14,
        validators=[MinValueValidator(1), MaxValueValidator(60)],
        help_text=(
            "Partners get a reminder this many days before an approved price ends. Default: 14."
        ),
    )
    dashboard_expiring_days = models.PositiveSmallIntegerField(
        "admin dashboard: days ahead for expiring approvals",
        default=30,
        validators=[MinValueValidator(1), MaxValueValidator(180)],
        help_text=(
            "The Django Admin dashboard lists approved prices ending within this many days. "
            "Default: 30."
        ),
    )
    overview_upcoming_days = models.PositiveSmallIntegerField(
        "overview: days ahead for upcoming bids",
        default=14,
        validators=[MinValueValidator(1), MaxValueValidator(90)],
        help_text=(
            "The owner's overview and Monday email list bids within this many days. Default: 14."
        ),
    )
    overview_stuck_review_days = models.PositiveSmallIntegerField(
        "overview: days before a review counts as stuck",
        default=7,
        validators=[MinValueValidator(1), MaxValueValidator(60)],
        help_text="A deal waiting for DBGI review longer than this is listed as stuck. Default: 7.",
    )
    overview_stuck_owner_days = models.PositiveSmallIntegerField(
        "overview: days before an owner approval counts as stuck",
        default=2,
        validators=[MinValueValidator(1), MaxValueValidator(30)],
        help_text="A price waiting for the owner longer than this is listed as stuck. Default: 2.",
    )
    overview_thin_margin_percent = models.DecimalField(
        "overview: thin margin limit (%)",
        max_digits=5,
        decimal_places=2,
        default=Decimal("5.00"),
        validators=[MinValueValidator(0), MaxValueValidator(100)],
        help_text=(
            "Approved prices less than this far above the landed cost are listed as thin "
            "margins. Default: 5."
        ),
    )
    overview_ending_days = models.PositiveSmallIntegerField(
        "overview: days ahead for prices ending soon",
        default=14,
        validators=[MinValueValidator(1), MaxValueValidator(90)],
        help_text=(
            "Approved prices ending within this many days, on deals still bidding, are listed. "
            "Default: 14."
        ),
    )
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "portal setting"
        verbose_name_plural = "portal settings"

    def __str__(self):
        return "Portal settings"

    @classmethod
    def current(cls):
        """The saved settings, or the defaults when nobody has saved any yet."""
        return cls.objects.filter(key="portal").first() or cls()

    def clean(self):
        super().clean()
        if self.limit_reminder_days >= min(self.unconfirmed_limit_days, self.hold_limit_days):
            raise ValidationError(
                {"limit_reminder_days": "The reminder must come before both limits."}
            )


class NotificationEventSetting(models.Model):
    AVAILABLE_PLACEHOLDERS = frozenset({"title", "message", "registration_reference", "portal_url"})
    DEFAULT_EMAIL_SUBJECT = "DBGI Project Registration: {title}"
    DEFAULT_EMAIL_BODY = (
        "{message}\n\n"
        "Open the portal: {portal_url}/notifications/\n\n"
        "This email contains a summary only. The portal notification is the "
        "authoritative record."
    )

    event_type = models.CharField(
        max_length=40,
        choices=RegistrationNotification.EventType.choices,
        unique=True,
    )
    email_enabled = models.BooleanField(default=True)
    email_subject_template = models.CharField(
        max_length=250,
        default=DEFAULT_EMAIL_SUBJECT,
        help_text=(
            "Available placeholders: {title}, {message}, {registration_reference}, "
            "and {portal_url}."
        ),
    )
    email_body_template = models.TextField(
        default=DEFAULT_EMAIL_BODY,
        help_text=(
            "Available placeholders: {title}, {message}, {registration_reference}, "
            "and {portal_url}."
        ),
    )
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["event_type"]

    def __str__(self):
        return self.get_event_type_display()

    def clean(self):
        super().clean()
        errors = {}
        for field_name in ("email_subject_template", "email_body_template"):
            template = getattr(self, field_name)
            try:
                placeholders = {
                    name for _, name, _, _ in Formatter().parse(template) if name is not None
                }
            except ValueError as exc:
                errors[field_name] = f"Template syntax is invalid: {exc}"
                continue
            unknown = placeholders - self.AVAILABLE_PLACEHOLDERS
            if unknown:
                errors[field_name] = f"Unknown placeholder(s): {', '.join(sorted(unknown))}."
        if errors:
            raise ValidationError(errors)

    def render_email(self, context):
        return (
            self.email_subject_template.format_map(context),
            self.email_body_template.format_map(context),
        )


class RegistrationAttachment(models.Model):
    registration = models.ForeignKey(
        Registration, on_delete=models.CASCADE, related_name="attachments"
    )
    file = models.FileField(
        upload_to=registration_upload_path,
        validators=[
            FileExtensionValidator(
                allowed_extensions=("pdf", "png", "jpg", "jpeg", "docx", "xlsx")
            ),
            validate_attachment_size,
            validate_attachment_content,
        ],
    )
    original_name = models.CharField(max_length=255)
    description = models.CharField(max_length=240, blank=True)
    uploaded_by = models.ForeignKey(
        User, on_delete=models.PROTECT, related_name="registration_attachments"
    )
    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["uploaded_at"]

    def __str__(self):
        return self.original_name


@receiver(post_delete, sender=RegistrationAttachment)
def delete_registration_attachment_file(sender, instance, **kwargs):
    if instance.file:
        storage = instance.file.storage
        file_name = instance.file.name
        transaction.on_commit(lambda: storage.delete(file_name))


class ProjectChange(models.Model):
    """DBGI's merge or split, kept permanently. The reason is DBGI-only (decision B3)."""

    class Kind(models.TextChoices):
        MERGE = "merge", "Projects merged"
        SPLIT = "split", "Deal split"

    class PriceAction(models.TextChoices):
        KEEP = "keep", "Keep decided prices"
        REVIEW = "review", "Send decided prices back for review"

    kind = models.CharField(max_length=10, choices=Kind.choices)
    source_scope = models.ForeignKey(
        OpportunityScope, on_delete=models.PROTECT, related_name="changes_from"
    )
    target_scope = models.ForeignKey(
        OpportunityScope, on_delete=models.PROTECT, related_name="changes_to"
    )
    source_registration = models.ForeignKey(
        Registration,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="split_changes",
    )
    new_registration = models.ForeignKey(
        Registration,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="created_by_split",
    )
    reason = models.TextField()
    price_action = models.CharField(max_length=10, choices=PriceAction.choices)
    # Set only when DBGI changed the merged order; empty means submission times decide it.
    rank_order = models.JSONField(default=list, blank=True)
    previous_ranks = models.JSONField(default=list, blank=True)
    decided_by = models.ForeignKey(User, on_delete=models.PROTECT, related_name="project_changes")
    decided_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-decided_at", "-id"]

    def save(self, *args, **kwargs):
        if not self._state.adding:
            raise ValidationError("A saved project change cannot change.")
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.get_kind_display()}: {self.source_scope} to {self.target_scope}"


class RepeatOrder(models.Model):
    """A request to use an approved special price again. It needs the same end-user, and the
    agency's NOA and NTP stating that it is a repeat order (decision D1)."""

    class Status(models.TextChoices):
        PENDING = "pending", "Waiting for DBGI"
        ACCEPTED = "accepted", "Accepted"
        DECLINED = "declined", "Declined"

    registration = models.ForeignKey(
        Registration, on_delete=models.PROTECT, related_name="repeat_orders"
    )
    requested_by = models.ForeignKey(User, on_delete=models.PROTECT, related_name="repeat_orders")
    noa_file = models.FileField(
        "Notice of Award",
        upload_to=registration_upload_path,
        validators=[
            FileExtensionValidator(
                allowed_extensions=("pdf", "png", "jpg", "jpeg", "docx", "xlsx")
            ),
            validate_attachment_size,
            validate_attachment_content,
        ],
    )
    noa_name = models.CharField(max_length=255)
    ntp_file = models.FileField(
        "Notice to Proceed",
        upload_to=registration_upload_path,
        validators=[
            FileExtensionValidator(
                allowed_extensions=("pdf", "png", "jpg", "jpeg", "docx", "xlsx")
            ),
            validate_attachment_size,
            validate_attachment_content,
        ],
    )
    ntp_name = models.CharField(max_length=255)
    note = models.TextField(blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    # Set when DBGI accepts it, from the portal setting on that day.
    valid_until = models.DateField(null=True, blank=True)
    decided_by = models.ForeignKey(
        User,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="repeat_order_decisions",
    )
    decision_reason = models.TextField(blank=True)
    requested_at = models.DateTimeField(auto_now_add=True)
    decided_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-requested_at", "-id"]

    def __str__(self):
        return f"{self.registration.reference}: repeat order {self.pk}"


class RepeatOrderLine(models.Model):
    repeat_order = models.ForeignKey(RepeatOrder, on_delete=models.CASCADE, related_name="lines")
    registration_item = models.ForeignKey(
        RegistrationItem, on_delete=models.PROTECT, related_name="repeat_order_lines"
    )
    quantity = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    # The price when the partner asked. A later price decision does not change it.
    approved_unit_price = models.DecimalField(max_digits=14, decimal_places=2)

    class Meta:
        ordering = ["id"]

    def __str__(self):
        return f"{self.registration_item} x {self.quantity}"


class PublicHoliday(models.Model):
    """Philippine public holidays, skipped when counting working days (decision D4)."""

    date = models.DateField(unique=True)
    name = models.CharField(max_length=120)

    class Meta:
        ordering = ["date"]

    def __str__(self):
        return f"{self.date:%Y-%m-%d} {self.name}"
