import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import EditIcon from "@mui/icons-material/Edit";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import {
  Alert,
  Box,
  Breadcrumbs,
  Button,
  Chip,
  Container,
  Divider,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  FormLabel,
  Grid,
  IconButton,
  Link,
  List,
  ListItem,
  ListItemText,
  MenuItem,
  Paper,
  Radio,
  RadioGroup,
  Snackbar,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import {
  getOpportunityScopes,
  getRegistration,
  refreshMatchingSuggestion,
  addItemToCatalog,
  decideOutcomeReport,
  decidePriceRenewal,
  getProducts,
  repriceRegistration,
  reportProjectOutcome,
  requestPriceRenewal,
  reviewRegistration,
  markCannotSupply,
  markCertificatesIssued,
  type OpportunityScope,
  type CategoryApproval,
  type OutcomeReport,
  type ProductOption,
  type RegistrationDetail,
} from "../api";
import { useSession } from "../session";
import { NewValue, OldValue } from "../components/ChangeDisplay";
import MatchFactor from "../components/MatchFactor";
import { AttentionDot } from "../components/NeedsAttention";
import { needsActionRowSx } from "../components/needsAttentionStyles";
import { getStatusColor, getStatusExplanation } from "../status";
import { example } from "./exampleText";
import CloseDealDialog, { type CloseTarget } from "./CloseDealDialog";
import { companyNextStep } from "./registrationReview";
import PreviewLink from "./PreviewLink";
import PriceDecisionDialog from "./PriceDecisionDialog";
import ProjectStatusDialog from "./ProjectStatusDialog";
import ReopenDealDialog from "./ReopenDealDialog";
import RepeatOrdersSection from "./RepeatOrdersSection";
import SplitDealDialog from "./SplitDealDialog";
import { DetailSkeleton } from "../components/LoadingSkeletons";

const moneyCell = {
  textAlign: "right" as const,
  fontVariantNumeric: "tabular-nums",
};

function formatEventTimestamp(value: string) {
  return new Date(value).toLocaleString("sv-SE", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function Detail({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <Box>
      <Typography variant="caption" color="text.secondary">
        {label}
      </Typography>
      <Typography>{children || "Not provided"}</Typography>
    </Box>
  );
}

export default function RegistrationDetailPage() {
  const session = useSession();
  const { id } = useParams();
  const navigate = useNavigate();
  const [registration, setRegistration] = useState<RegistrationDetail | null>(
    null,
  );
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [scopes, setScopes] = useState<OpportunityScope[]>([]);
  const [scopeId, setScopeId] = useState("");
  const [finalDecision, setFinalDecision] = useState<
    "link_existing" | "create_new" | "request_changes" | "reject"
  >("link_existing");
  const [rationale, setRationale] = useState("");
  const [reviewing, setReviewing] = useState(false);
  // A problem with the review form shows inside the review box, so the deal page stays on screen.
  const [reviewError, setReviewError] = useState("");
  const [refreshingSuggestion, setRefreshingSuggestion] = useState(false);
  const [suggestionError, setSuggestionError] = useState("");
  const [explanationOpen, setExplanationOpen] = useState(false);
  const [matchingGuideOpen, setMatchingGuideOpen] = useState(false);
  // The deal being closed: this one, or (for DBGI) another company's deal on a Won project.
  const [closeTarget, setCloseTarget] = useState<CloseTarget | null>(null);
  const [reopenOpen, setReopenOpen] = useState(false);
  const [certificatesSaving, setCertificatesSaving] = useState(false);
  const [certificatesError, setCertificatesError] = useState("");
  const [outcomeFile, setOutcomeFile] = useState<File | null>(null);
  // A typed-in product DBGI's supplier cannot provide.
  const [noSupplyItem, setNoSupplyItem] = useState<
    RegistrationDetail["items"][number] | null
  >(null);
  const [noSupplyReason, setNoSupplyReason] = useState("");
  const [noSupplySaving, setNoSupplySaving] = useState(false);
  const [noSupplyError, setNoSupplyError] = useState("");
  const [catalogItem, setCatalogItem] = useState<
    RegistrationDetail["items"][number] | null
  >(null);
  const [catalogMode, setCatalogMode] = useState<"new" | "existing">("new");
  const [catalogProducts, setCatalogProducts] = useState<ProductOption[]>([]);
  const [catalogProductId, setCatalogProductId] = useState("");
  const [catalogCode, setCatalogCode] = useState("");
  const [catalogName, setCatalogName] = useState("");
  const [catalogCategory, setCatalogCategory] = useState("");
  const [catalogPrice, setCatalogPrice] = useState("");
  const [catalogCost, setCatalogCost] = useState("");
  const [catalogReason, setCatalogReason] = useState("");
  const [cataloging, setCataloging] = useState(false);
  const [catalogError, setCatalogError] = useState("");
  const [renewal, setRenewal] = useState<{
    approval: CategoryApproval;
    action: "request" | "approve" | "decline";
  } | null>(null);
  const [renewalReason, setRenewalReason] = useState("");
  const [renewing, setRenewing] = useState(false);
  const [renewalError, setRenewalError] = useState("");
  const [splitOpen, setSplitOpen] = useState(false);
  const [priceDecision, setPriceDecision] = useState<CategoryApproval | null>(
    null,
  );
  const [projectStatusOpen, setProjectStatusOpen] = useState(false);
  const [repriceOpen, setRepriceOpen] = useState(false);
  const [repriceReason, setRepriceReason] = useState("");
  const [repricing, setRepricing] = useState(false);
  const [repriceError, setRepriceError] = useState("");
  const [outcomeOpen, setOutcomeOpen] = useState(false);
  const [outcomeChoice, setOutcomeChoice] =
    useState<OutcomeReport["outcome"]>("won");
  const [outcomeNote, setOutcomeNote] = useState("");
  const [outcomeSaving, setOutcomeSaving] = useState(false);
  const [outcomeError, setOutcomeError] = useState("");
  const [decision, setDecision] = useState<{
    report: OutcomeReport;
    confirm: boolean;
  } | null>(null);
  const [decisionNote, setDecisionNote] = useState("");
  const [deciding, setDeciding] = useState(false);
  const [decisionError, setDecisionError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    getRegistration(Number(id), controller.signal)
      .then((result) => {
        setRegistration(result);
        if (result.matching_suggestion?.candidate_scope_id)
          setScopeId(String(result.matching_suggestion.candidate_scope_id));
      })
      .catch((reason: Error) => {
        if (reason.name !== "AbortError") setError(reason.message);
      });
    return () => controller.abort();
  }, [id]);

  useEffect(() => {
    if (!session.is_dbgi_admin || registration?.status !== "under_review")
      return;
    const controller = new AbortController();
    getOpportunityScopes(controller.signal)
      .then(setScopes)
      .catch(() => undefined);
    return () => controller.abort();
  }, [registration?.status, session.is_dbgi_admin]);

  // Another company won this project: nothing else on this deal needs a decision, it only needs closing.
  const lostToWinner = session.is_dbgi_admin && !!registration?.lost_to_winner;
  // A renewal request waits for DBGI. Only a DBGI admin can act on it, so only they are shown the marker.
  const renewalsWaiting =
    session.is_dbgi_admin && !lostToWinner
      ? (registration?.category_approvals ?? []).filter(
          (approval) => approval.pending_renewal_id,
        )
      : [];
  // A price waits for a decision: DBGI admins decide a pending price; the owner decides one sent up.
  const pricesWaiting =
    session.is_dbgi_admin && !lostToWinner
      ? (registration?.category_approvals ?? []).filter(
          (approval) =>
            approval.can_decide &&
            (approval.status === "pending" ||
              (approval.status === "owner_review" && session.is_owner)),
        )
      : [];
  const priceWaitingIds = new Set(pricesWaiting.map((approval) => approval.id));
  const reportsWaiting =
    session.is_dbgi_admin && !lostToWinner
      ? (registration?.outcome_reports ?? []).filter(
          (report) => report.status === "pending",
        )
      : [];
  const repeatOrdersWaiting = lostToWinner
    ? []
    : (registration?.repeat_orders ?? []).filter((order) => order.can_decide);
  const certificatesWaiting =
    session.is_dbgi_admin && !!registration?.certificates_due_report_id;
  // A typed-in product that DBGI has not yet added to the catalog or declined to supply.
  const catalogWaiting =
    session.is_dbgi_admin &&
    !lostToWinner &&
    !["closed", "rejected"].includes(registration?.status ?? "")
      ? (registration?.items ?? []).filter(
          (item) => !item.product_id && !item.supply_declined,
        )
      : [];
  // The first thing that waits, in the order it appears most urgent. Used to scroll to it.
  // A registration waiting for review comes first: prices and the rest depend on it being accepted.
  const reviewWaiting =
    session.is_dbgi_admin &&
    !lostToWinner &&
    ["submitted", "resubmitted", "review_required", "under_review"].includes(
      registration?.status ?? "",
    );
  const firstWaitingId = lostToWinner
    ? "lost-deal"
    : reviewWaiting
      ? "registration-review"
      : certificatesWaiting
        ? "certificates-due"
        : reportsWaiting[0]
          ? `outcome-report-${reportsWaiting[0].id}`
          : catalogWaiting[0]
            ? `item-row-${catalogWaiting[0].id}`
            : pricesWaiting[0]
              ? `approval-row-${pricesWaiting[0].id}`
              : renewalsWaiting[0]
                ? `approval-row-${renewalsWaiting[0].id}`
                : repeatOrdersWaiting[0]
                  ? `repeat-order-${repeatOrdersWaiting[0].id}`
                  : undefined;
  const scrolledFor = useRef<string | null>(null);

  // Bring the item that needs a decision into view once per deal, so a person arriving from a
  // notification does not have to hunt for it on a long page.
  useEffect(() => {
    if (!firstWaitingId || scrolledFor.current === `${id}`) return;
    scrolledFor.current = `${id}`;
    const row = document.getElementById(firstWaitingId);
    const calm = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    row?.scrollIntoView?.({
      block: "center",
      behavior: calm ? "auto" : "smooth",
    });
  }, [firstWaitingId, id]);

  const submitReview = async (
    decision: "start_review" | "request_changes" | "confirm_match" | "reject",
  ) => {
    if (!registration || rationale.trim().length < 5) {
      setReviewError("Enter a review reason of at least five characters.");
      return;
    }
    setReviewing(true);
    setReviewError("");
    try {
      const updated = await reviewRegistration(
        registration.id,
        {
          version: registration.version,
          decision,
          rationale: rationale.trim(),
          opportunity_scope_id: scopeId ? Number(scopeId) : null,
          create_new_opportunity: finalDecision === "create_new",
        },
        session.csrf_token,
      );
      setRegistration(updated);
      setRationale("");
    } catch (reason) {
      setReviewError(
        reason instanceof Error ? reason.message : "The review action failed.",
      );
    } finally {
      setReviewing(false);
    }
  };

  const openDecision = (report: OutcomeReport, confirm: boolean) => {
    setDecision({ report, confirm });
    setDecisionNote("");
    setDecisionError("");
  };

  const handleReportOutcome = async () => {
    if (!registration) return;
    setOutcomeSaving(true);
    setOutcomeError("");
    try {
      const updated = await reportProjectOutcome(
        registration.id,
        {
          outcome: outcomeChoice,
          note: outcomeNote.trim(),
          awardNotice: outcomeFile,
        },
        session.csrf_token,
      );
      setRegistration(updated);
      setOutcomeOpen(false);
    } catch (reason) {
      setOutcomeError(
        reason instanceof Error ? reason.message : "The report failed.",
      );
    } finally {
      setOutcomeSaving(false);
    }
  };

  const handleDecideOutcome = async () => {
    if (!decision) return;
    setDeciding(true);
    setDecisionError("");
    try {
      const updated = await decideOutcomeReport(
        decision.report.id,
        { confirm: decision.confirm, note: decisionNote.trim() },
        session.csrf_token,
      );
      setRegistration(updated);
      setDecision(null);
    } catch (reason) {
      setDecisionError(
        reason instanceof Error ? reason.message : "The decision failed.",
      );
    } finally {
      setDeciding(false);
    }
  };

  const openCatalog = (item: RegistrationDetail["items"][number]) => {
    setCatalogItem(item);
    setCatalogMode("new");
    setCatalogProductId("");
    setCatalogCode("");
    setCatalogName(item.non_catalog_name);
    setCatalogCategory("");
    setCatalogPrice("");
    setCatalogCost("");
    setCatalogReason("");
    setCatalogError("");
    getProducts()
      .then(setCatalogProducts)
      .catch(() => setCatalogProducts([]));
  };

  const handleAddToCatalog = async () => {
    if (!registration || !catalogItem?.id) return;
    setCataloging(true);
    setCatalogError("");
    try {
      const updated = await addItemToCatalog(
        catalogItem.id,
        {
          version: registration.version,
          reason: catalogReason.trim(),
          ...(catalogMode === "existing"
            ? { product_id: Number(catalogProductId) }
            : {
                new_product: {
                  code: catalogCode.trim(),
                  name: catalogName.trim(),
                  category: catalogCategory.trim(),
                  list_price: catalogPrice,
                  landed_cost: catalogCost,
                },
              }),
        },
        session.csrf_token,
      );
      setRegistration(updated);
      setCatalogItem(null);
    } catch (reason) {
      setCatalogError(
        reason instanceof Error ? reason.message : "The catalog update failed.",
      );
    } finally {
      setCataloging(false);
    }
  };

  const openRenewal = (
    approval: CategoryApproval,
    action: "request" | "approve" | "decline",
  ) => {
    setRenewal({ approval, action });
    setRenewalReason("");
    setRenewalError("");
  };

  const handleRenewal = async () => {
    if (!registration || !renewal) return;
    setRenewing(true);
    setRenewalError("");
    try {
      const reason = renewalReason.trim();
      if (renewal.action === "request") {
        await requestPriceRenewal(
          renewal.approval.id,
          reason,
          session.csrf_token,
        );
      } else {
        await decidePriceRenewal(
          renewal.approval.pending_renewal_id as number,
          { approve: renewal.action === "approve", reason },
          session.csrf_token,
        );
      }
      setRegistration(await getRegistration(registration.id));
      setRenewal(null);
    } catch (reason) {
      setRenewalError(
        reason instanceof Error ? reason.message : "The renewal failed.",
      );
    } finally {
      setRenewing(false);
    }
  };

  const handleReprice = async () => {
    if (!registration) return;
    setRepricing(true);
    setRepriceError("");
    try {
      const updated = await repriceRegistration(
        registration.id,
        { version: registration.version, reason: repriceReason.trim() },
        session.csrf_token,
      );
      setRegistration(updated);
      setRepriceOpen(false);
    } catch (reason) {
      setRepriceError(
        reason instanceof Error ? reason.message : "Repricing failed.",
      );
    } finally {
      setRepricing(false);
    }
  };

  const handleClosed = async (updated: RegistrationDetail) => {
    setCloseTarget(null);
    // Closing another company's deal from this page: reload this deal's list of open deals.
    setRegistration(
      registration && updated.id !== registration.id
        ? await getRegistration(registration.id)
        : updated,
    );
  };

  const handleCannotSupply = async () => {
    if (!registration || !noSupplyItem?.id) return;
    setNoSupplySaving(true);
    setNoSupplyError("");
    try {
      setRegistration(
        await markCannotSupply(
          noSupplyItem.id,
          { version: registration.version, reason: noSupplyReason.trim() },
          session.csrf_token,
        ),
      );
      setNoSupplyItem(null);
    } catch (reason) {
      setNoSupplyError(
        reason instanceof Error ? reason.message : "That could not be saved.",
      );
    } finally {
      setNoSupplySaving(false);
    }
  };

  const handleCertificatesIssued = async () => {
    if (!registration?.certificates_due_report_id) return;
    setCertificatesSaving(true);
    setCertificatesError("");
    try {
      setRegistration(
        await markCertificatesIssued(
          registration.certificates_due_report_id,
          session.csrf_token,
        ),
      );
    } catch (reason) {
      setCertificatesError(
        reason instanceof Error ? reason.message : "That could not be saved.",
      );
    } finally {
      setCertificatesSaving(false);
    }
  };

  if (error)
    return (
      <Container sx={{ py: 4 }}>
        <Alert severity="error">{error}</Alert>
      </Container>
    );

  if (!registration) return <DetailSkeleton label="Loading registration" />;

  const isPendingReview = [
    "submitted",
    "resubmitted",
    "review_required",
  ].includes(registration.status);
  const isUnderReview = registration.status === "under_review";
  // What DBGI wrote when it returned or rejected the registration, shown right where the company looks first
  // (the full history stays under Activity). Events are newest first.
  const dbgiMessageEvent = !session.is_dbgi_admin
    ? registration.events.find(
        (event) =>
          (registration.status === "changes_requested" &&
            event.event_type === "Return for changes") ||
          (registration.status === "rejected" && event.event_type === "Reject"),
      )
    : undefined;
  const dbgiMessage = dbgiMessageEvent?.details?.trim() ?? "";
  // For a DBGI admin: why this deal is back for review, and exactly what the company changed.
  const editEvent =
    session.is_dbgi_admin &&
    ["review_required", "resubmitted"].includes(registration.status)
      ? registration.events.find((event) => event.event_type === "Company edit")
      : undefined;
  const editChanges = (editEvent?.changes ?? []).filter(
    (change) =>
      !["Registration status", "Commercial status", "Project status"].includes(
        change.label,
      ),
  );
  const returnedInstructions =
    registration.status === "resubmitted"
      ? registration.events
          .find((event) => event.event_type === "Return for changes")
          ?.details?.trim()
      : "";
  // Events are newest first; the latest match decision says who matched it.
  const latestMatchEvent = registration.events.find((event) =>
    ["Automatically matched", "Confirm eligible match"].includes(
      event.event_type,
    ),
  );
  const isAutomaticallyMatched =
    registration.status === "eligible_matched" &&
    latestMatchEvent?.event_type === "Automatically matched";
  const finalDecisionAction = {
    link_existing: "Link existing opportunity",
    create_new: "Create and link new opportunity",
    request_changes: "Return for changes",
    reject: "Reject registration",
  }[finalDecision];

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Breadcrumbs aria-label="Breadcrumb" sx={{ mb: 2 }}>
        <Link href="/">Registrations</Link>
        <Typography color="text.primary">{registration.reference}</Typography>
      </Breadcrumbs>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={2}
        alignItems="flex-start"
        sx={{ mb: 3 }}
      >
        <Box sx={{ flexGrow: 1 }}>
          <Stack direction="row" spacing={1} alignItems="center">
            <Typography variant="overline">{registration.reference}</Typography>
            <IconButton
              size="small"
              aria-label="Copy registration reference"
              onClick={() =>
                navigator.clipboard
                  .writeText(registration.reference)
                  .then(() => setCopied(true))
              }
            >
              <ContentCopyIcon fontSize="inherit" />
            </IconButton>
            <Tooltip
              arrow
              enterDelay={300}
              title={getStatusExplanation("registration", registration.status)}
            >
              <Chip
                tabIndex={0}
                size="small"
                label={registration.status_label}
                variant="filled"
                color={getStatusColor("registration", registration.status)}
              />
            </Tooltip>
            <Tooltip
              arrow
              enterDelay={300}
              title={getStatusExplanation(
                "project",
                registration.project_status_view ?? registration.project_status,
              )}
            >
              <Chip
                tabIndex={0}
                size="small"
                label={`Project: ${registration.project_status_label}`}
                variant="filled"
                color={getStatusColor(
                  "project",
                  registration.project_status_view ??
                    registration.project_status,
                )}
              />
            </Tooltip>
            <Tooltip
              arrow
              enterDelay={300}
              title={getStatusExplanation("price", registration.price_status)}
            >
              <Chip
                tabIndex={0}
                size="small"
                label={`Pricing: ${registration.price_status_label}`}
                variant="filled"
                color={getStatusColor("price", registration.price_status)}
              />
            </Tooltip>
            {registration.needs_review && (
              <Tooltip
                arrow
                enterDelay={300}
                title="The system could not safely finish matching, or important information changed. A DBGI administrator must review this registration."
              >
                <Chip
                  tabIndex={0}
                  size="small"
                  label="Review required"
                  color="warning"
                />
              </Tooltip>
            )}
          </Stack>
          <Typography variant="h1">{registration.project_title}</Typography>
        </Box>
        <Stack direction="row" spacing={1}>
          {registration.can_reprice && (
            <Button
              variant="outlined"
              onClick={() => {
                setRepriceReason("");
                setRepriceError("");
                setRepriceOpen(true);
              }}
            >
              Apply current list prices
            </Button>
          )}
          {registration.can_change_project_status && (
            <Button
              variant="outlined"
              onClick={() => setProjectStatusOpen(true)}
            >
              Change project status
            </Button>
          )}
          {registration.can_split && (
            <Button variant="outlined" onClick={() => setSplitOpen(true)}>
              Split deal
            </Button>
          )}
          {registration.can_report_outcome && (
            <Button
              variant="outlined"
              onClick={() => {
                setOutcomeChoice("won");
                setOutcomeNote("");
                setOutcomeFile(null);
                setOutcomeError("");
                setOutcomeOpen(true);
              }}
            >
              Report project outcome
            </Button>
          )}
          {registration.can_close && (
            <Button
              variant="outlined"
              color="error"
              onClick={() =>
                setCloseTarget({
                  id: registration.id,
                  version: registration.version,
                  reference: registration.reference,
                })
              }
            >
              Cancel deal
            </Button>
          )}
          {registration.can_reopen && (
            <Button variant="outlined" onClick={() => setReopenOpen(true)}>
              Reopen deal
            </Button>
          )}
          {registration.can_edit && (
            <Button
              variant="contained"
              startIcon={<EditIcon />}
              onClick={() => navigate("edit/")}
            >
              Edit registration
            </Button>
          )}
        </Stack>
      </Stack>

      {!session.is_dbgi_admin && (
        <Paper sx={{ mb: 3, p: 2 }}>
          <Typography variant="h2" sx={{ mb: 0.5 }}>
            What happens next?
          </Typography>
          <Typography>{companyNextStep(registration.status)}</Typography>
          {dbgiMessage && (
            <Alert
              severity={
                registration.status === "rejected" ? "error" : "warning"
              }
              sx={{ mt: 1.5, whiteSpace: "pre-wrap" }}
              action={
                registration.can_edit ? (
                  <Button
                    color="inherit"
                    size="small"
                    startIcon={<EditIcon />}
                    onClick={() => navigate("edit/")}
                  >
                    Edit registration
                  </Button>
                ) : undefined
              }
            >
              <strong>
                {registration.status === "rejected"
                  ? "DBGI's explanation:"
                  : "What DBGI asked you to change:"}
              </strong>{" "}
              {dbgiMessage}
            </Alert>
          )}
          {registration.status === "eligible_matched" &&
            registration.opportunity_scope_label && (
              <Typography sx={{ mt: 1 }}>
                Confirmed opportunity: {registration.opportunity_scope_label}
              </Typography>
            )}
        </Paper>
      )}

      {lostToWinner && (
        <Alert
          id="lost-deal"
          severity="warning"
          icon={<AttentionDot size={12} />}
          sx={{ mb: 3, scrollMarginTop: 96 }}
          action={
            registration.can_close ? (
              <Button
                color="inherit"
                size="small"
                onClick={() =>
                  setCloseTarget({
                    id: registration.id,
                    version: registration.version,
                    reference: registration.reference,
                  })
                }
              >
                Cancel deal
              </Button>
            ) : undefined
          }
        >
          Another company won this project, so nothing on this deal needs a
          decision any more. Call {registration.company_name}, then cancel the
          deal with a note from the call.
        </Alert>
      )}

      {session.is_dbgi_admin && (
        <Paper
          id="registration-review"
          sx={{
            mb: 3,
            p: 3,
            scrollMarginTop: 96,
            ...(reviewWaiting ? needsActionRowSx : {}),
          }}
        >
          {isAutomaticallyMatched && (
            <Alert severity="success" sx={{ mb: 2 }}>
              Automatically matched. The system found one exact normalized
              end-user and address match with complete product overlap and no
              conflicts. No administrator action is required.
            </Alert>
          )}
          <Stack
            direction={{ xs: "column", md: "row" }}
            spacing={2}
            justifyContent="space-between"
          >
            <Box>
              <Stack direction="row" spacing={1} alignItems="center">
                <Typography variant="h2">DBGI review</Typography>
                {reviewWaiting && (
                  <Stack
                    direction="row"
                    spacing={0.75}
                    alignItems="center"
                    role="status"
                  >
                    <AttentionDot />
                    <Typography variant="body2" color="error" fontWeight={700}>
                      Registration needs your review
                    </Typography>
                  </Stack>
                )}
                <IconButton
                  aria-label="Explain matching suggestion"
                  onClick={() => setExplanationOpen(true)}
                >
                  <InfoOutlinedIcon />
                </IconButton>
              </Stack>
              <Typography variant="subtitle2" sx={{ mt: 1 }}>
                System recommendation
              </Typography>
              {registration.matching_suggestion ? (
                <>
                  <Typography>
                    {registration.matching_suggestion.outcome_label}
                  </Typography>
                  <Chip
                    size="small"
                    label={`Match score: ${registration.matching_suggestion.score}%${
                      registration.matching_suggestion.candidate_scope_label
                        ? ` with ${registration.matching_suggestion.candidate_scope_label}`
                        : ""
                    }`}
                    color={
                      registration.matching_suggestion.confidence === "high"
                        ? "success"
                        : "default"
                    }
                    sx={{ mt: 1 }}
                  />
                  {registration.matching_suggestion.score === 0 && (
                    <Typography variant="body2" sx={{ mt: 1 }}>
                      No likely existing opportunity was found.
                    </Typography>
                  )}
                  {registration.matching_suggestion.candidate_scope_label && (
                    <Typography variant="body2" sx={{ mt: 1 }}>
                      Compared with the existing project:{" "}
                      <strong>
                        {registration.matching_suggestion.candidate_scope_label}
                      </strong>
                    </Typography>
                  )}
                  {!registration.matching_suggestion.candidate_scope_label &&
                    registration.matching_suggestion.conflicting_factors
                      .length > 0 && (
                      <Box sx={{ mt: 1 }}>
                        <Typography variant="body2" fontWeight={600}>
                          No single project to compare with:
                        </Typography>
                        <Box component="ul" sx={{ m: 0, pl: 3 }}>
                          {registration.matching_suggestion.conflicting_factors.map(
                            (factor) => (
                              <li key={factor}>
                                <MatchFactor factor={factor} />
                              </li>
                            ),
                          )}
                        </Box>
                      </Box>
                    )}
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    display="block"
                    sx={{ mt: 0.5 }}
                  >
                    The score asks: is this the same project as one already in
                    the portal? It adds up the end-user name (up to 45), the
                    address (up to 30), and a product already registered on that
                    project (25).
                  </Typography>
                </>
              ) : (
                <Typography color="text.secondary">
                  No matching suggestion is available.
                </Typography>
              )}
            </Box>
            <Stack spacing={1} alignItems={{ xs: "stretch", md: "flex-end" }}>
              <Button
                variant="outlined"
                onClick={() => setMatchingGuideOpen(true)}
              >
                How matching review works
              </Button>
              <Button
                variant="text"
                disabled={reviewing || refreshingSuggestion}
                onClick={async () => {
                  if (!registration || refreshingSuggestion) return;
                  setRefreshingSuggestion(true);
                  setSuggestionError("");
                  try {
                    const suggestion = await refreshMatchingSuggestion(
                      registration.id,
                      session.csrf_token,
                    );
                    const updated = await getRegistration(registration.id);
                    setRegistration(updated);
                    if (suggestion.candidate_scope_id)
                      setScopeId(String(suggestion.candidate_scope_id));
                  } catch (reason) {
                    setSuggestionError(
                      reason instanceof Error
                        ? reason.message
                        : "The suggestion could not be refreshed.",
                    );
                  } finally {
                    setRefreshingSuggestion(false);
                  }
                }}
              >
                {refreshingSuggestion ? "Refreshing..." : "Refresh suggestion"}
              </Button>
            </Stack>
          </Stack>

          {suggestionError && (
            <Alert severity="error" sx={{ mt: 1 }}>
              {suggestionError}
            </Alert>
          )}

          {registration.status === "review_required" &&
            registration.opportunity_scope_label && (
              <Typography variant="body2" sx={{ mt: 1 }}>
                Currently linked to:{" "}
                <strong>{registration.opportunity_scope_label}</strong>. To keep
                it there, choose Link to an existing opportunity and pick the
                same project.
              </Typography>
            )}
          {editEvent && (
            <Alert severity="warning" sx={{ mt: 2 }}>
              <Typography fontWeight={700}>
                Why this needs another review
              </Typography>
              <Typography variant="body2" sx={{ mb: 1 }}>
                {registration.status === "review_required"
                  ? `${registration.company_name} changed this deal after DBGI confirmed it (${formatEventTimestamp(editEvent.created_at)}). Changes like these can affect the match, the place in line or the prices, so it needs a new check before they count.`
                  : `${registration.company_name} sent the corrections DBGI asked for (${formatEventTimestamp(editEvent.created_at)}).`}
              </Typography>
              {returnedInstructions && (
                <Typography variant="body2" sx={{ mb: 1 }}>
                  <strong>You asked:</strong> {returnedInstructions}
                </Typography>
              )}
              {editChanges.length > 0 ? (
                <>
                  <Typography variant="body2" fontWeight={600}>
                    What changed:
                  </Typography>
                  <Box component="ul" sx={{ m: 0, pl: 3 }}>
                    {editChanges.map((change) => (
                      <li key={change.label}>
                        <Typography variant="body2">
                          {change.label}:{" "}
                          {change.previous === "Not there before" ? (
                            <>
                              added <NewValue>{change.current}</NewValue>
                            </>
                          ) : change.current === "Removed" ? (
                            <>
                              removed (was{" "}
                              <OldValue>{change.previous}</OldValue>)
                            </>
                          ) : change.previous ? (
                            <>
                              <OldValue>{change.previous}</OldValue> to{" "}
                              <NewValue>{change.current}</NewValue>
                            </>
                          ) : (
                            <NewValue>{change.current}</NewValue>
                          )}
                        </Typography>
                      </li>
                    ))}
                  </Box>
                </>
              ) : (
                <Typography variant="body2">
                  Only small details changed. Open Activity for the full record.
                </Typography>
              )}
            </Alert>
          )}

          {isPendingReview && (
            <Box sx={{ mt: 2 }}>
              <Typography fontWeight={600}>What should I do?</Typography>
              <Typography color="text.secondary" sx={{ mb: 2 }}>
                Review the system guidance and registration attachments, enter
                why you are starting review, then select Start review. This step
                does not link or create an opportunity.
              </Typography>
              <TextField
                fullWidth
                multiline
                required
                minRows={2}
                {...example("Checking the end-user and the attachment.", {
                  debug: session.is_debug,
                  onFill: setRationale,
                  more: [
                    "Checking the request for quotation from the Mayor's Office.",
                    "Corrections came back. Checking the name of the sender they added.",
                    "The partner says this is the same project as last week's deal. Checking if it matches.",
                  ],
                })}
                label="Review reason"
                value={rationale}
                onChange={(event) => setRationale(event.target.value)}
                helperText="Required for the audit history."
              />
              {reviewError && (
                <Alert severity="error" sx={{ mt: 2 }}>
                  {reviewError}
                </Alert>
              )}
              <Button
                variant="contained"
                disabled={reviewing}
                sx={{ mt: 2 }}
                onClick={() => submitReview("start_review")}
              >
                Start review
              </Button>
            </Box>
          )}

          {isUnderReview && (
            <Box sx={{ mt: 2 }}>
              <Typography fontWeight={600}>What should I do?</Typography>
              <Typography color="text.secondary" sx={{ mb: 2 }}>
                Make the final administrator decision. Select one option, then
                complete only the information required for that outcome.
              </Typography>
              <FormControl fullWidth>
                <FormLabel>Administrator decision</FormLabel>
                <RadioGroup
                  value={finalDecision}
                  onChange={(event) =>
                    setFinalDecision(event.target.value as typeof finalDecision)
                  }
                  sx={{ display: "grid", gap: 1, mt: 1 }}
                >
                  {[
                    [
                      "link_existing",
                      "Link to an existing opportunity",
                      "Choose the existing opportunity scope that this registration belongs to.",
                    ],
                    [
                      "create_new",
                      "Create a new whole opportunity",
                      "Create and link a new Whole opportunity scope from this registration.",
                    ],
                    [
                      "request_changes",
                      "Return for changes",
                      "Send exact correction instructions to the company.",
                    ],
                    [
                      "reject",
                      "Reject registration",
                      "Reject this registration with a clear explanation.",
                    ],
                  ].map(([value, label, description]) => (
                    <FormControlLabel
                      key={value}
                      value={value}
                      control={<Radio />}
                      label={
                        <Box>
                          <Typography fontWeight={600}>{label}</Typography>
                          <Typography variant="body2" color="text.secondary">
                            {description}
                          </Typography>
                        </Box>
                      }
                      sx={{
                        alignItems: "flex-start",
                        border: 1,
                        borderColor:
                          finalDecision === value ? "primary.main" : "divider",
                        borderRadius: 1,
                        m: 0,
                        p: 1,
                      }}
                    />
                  ))}
                </RadioGroup>
              </FormControl>

              {finalDecision === "link_existing" && (
                <TextField
                  select
                  required
                  fullWidth
                  label="Opportunity scope"
                  value={scopeId}
                  onChange={(event) => setScopeId(event.target.value)}
                  sx={{ mt: 2 }}
                >
                  <MenuItem value="">Choose a scope</MenuItem>
                  {scopes.map((scope) => (
                    <MenuItem key={scope.id} value={scope.id}>
                      {scope.label}
                    </MenuItem>
                  ))}
                </TextField>
              )}

              <TextField
                fullWidth
                multiline
                required
                minRows={2}
                label={
                  finalDecision === "request_changes"
                    ? "Instructions for company"
                    : finalDecision === "reject"
                      ? "Rejection explanation"
                      : "Decision reason"
                }
                value={rationale}
                onChange={(event) => setRationale(event.target.value)}
                helperText="Required for the audit history."
                {...example(
                  finalDecision === "link_existing"
                    ? "Same office and same products as the existing project."
                    : finalDecision === "request_changes"
                      ? "Please add the name of the person who sent you the request for quotation."
                      : finalDecision === "reject"
                        ? "The office confirmed it has no plan to buy this year."
                        : "First registration for this project.",
                  {
                    debug: session.is_debug,
                    onFill: setRationale,
                    more:
                      finalDecision === "link_existing"
                        ? [
                            "Same office, same address, and same printers as the existing project.",
                            "The partner confirmed it is the same tender as the existing project.",
                            "Same end-user and the same bid date as the existing project.",
                          ]
                        : finalDecision === "request_changes"
                          ? [
                              "Please attach the request for quotation from the office.",
                              "Please correct the bid date. The office says it is on 2026-12-15.",
                              "Please add the quantity for each printer.",
                            ]
                          : finalDecision === "reject"
                            ? [
                                "The office said it has no plan to buy this year.",
                                "The attachment is for a different office.",
                                "This deal repeats another deal from the same company.",
                              ]
                            : [
                                "First registration for this project.",
                                "No existing project matches this office and these products.",
                                "New tender from the office, separate from last year's purchase.",
                              ],
                  },
                )}
                sx={{ mt: 2 }}
              />
              {reviewError && (
                <Alert severity="error" sx={{ mt: 2 }}>
                  {reviewError}
                </Alert>
              )}
              <Button
                variant="contained"
                color={finalDecision === "reject" ? "error" : "primary"}
                disabled={
                  reviewing ||
                  (finalDecision === "link_existing" && scopeId === "")
                }
                sx={{ mt: 2 }}
                onClick={() =>
                  submitReview(
                    finalDecision === "request_changes"
                      ? "request_changes"
                      : finalDecision === "reject"
                        ? "reject"
                        : "confirm_match",
                  )
                }
              >
                {finalDecisionAction}
              </Button>
            </Box>
          )}
        </Paper>
      )}

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 7 }}>
          <Paper sx={{ p: 3, height: "100%" }}>
            <Typography variant="h2" gutterBottom>
              Opportunity and contact
            </Typography>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Detail label="Partner">{registration.company_name}</Detail>
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Detail label="End-user">{registration.end_user_name}</Detail>
              </Grid>
              <Grid size={12}>
                <Detail label="Address">{registration.end_user_address}</Detail>
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Detail label="Bid date">{registration.bid_date}</Detail>
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Detail label="Delivery date">
                  {registration.delivery_date}
                </Detail>
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Detail label="Contact">{registration.contact_person}</Detail>
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Detail label="Designation">
                  {registration.contact_designation}
                </Detail>
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Detail label="Email">{registration.contact_email}</Detail>
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Detail label="Phone">{registration.contact_number}</Detail>
              </Grid>
            </Grid>
          </Paper>
        </Grid>
        <Grid size={{ xs: 12, md: 5 }}>
          <Paper sx={{ p: 3, height: "100%" }}>
            <Typography variant="h2" gutterBottom>
              Attachment
            </Typography>
            <Typography sx={{ whiteSpace: "pre-wrap" }}>
              {registration.evidence_description}
            </Typography>
            {registration.evidence_url && (
              <Link
                href={registration.evidence_url}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open attachment link
              </Link>
            )}
            <Divider sx={{ my: 2 }} />
            <List disablePadding>
              {registration.attachments.map((attachment) => (
                <ListItem key={attachment.id} disableGutters>
                  <ListItemText
                    primary={
                      <PreviewLink
                        url={attachment.download_url}
                        name={attachment.original_name}
                      >
                        {attachment.original_name}
                      </PreviewLink>
                    }
                    secondary={attachment.description || "No description"}
                  />
                </ListItem>
              ))}
              {!registration.attachments.length && (
                <Typography color="text.secondary">
                  No files attached.
                </Typography>
              )}
            </List>
          </Paper>
        </Grid>
      </Grid>

      <Paper sx={{ mt: 3, p: 3 }}>
        <Typography variant="h2" gutterBottom>
          Competitor items
        </Typography>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Brand</TableCell>
                <TableCell>Item / model</TableCell>
                <TableCell sx={moneyCell}>Bid price</TableCell>
                <TableCell>Remarks</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {registration.competitor_items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>{item.brand}</TableCell>
                  <TableCell>{item.item_name}</TableCell>
                  <TableCell sx={moneyCell}>
                    {Number(item.bid_price).toLocaleString("en-PH", {
                      minimumFractionDigits: 2,
                    })}
                  </TableCell>
                  <TableCell>{item.remarks || "Not provided"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <Paper sx={{ mt: 3, p: 3 }}>
        <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 1 }}>
          <Typography variant="h2">Commercial approvals</Typography>
          {pricesWaiting.length > 0 && (
            <Stack
              direction="row"
              spacing={0.75}
              alignItems="center"
              role="status"
            >
              <AttentionDot />
              <Typography variant="body2" color="error" fontWeight={700}>
                {pricesWaiting.length === 1
                  ? "1 price needs your decision"
                  : `${pricesWaiting.length} prices need your decision`}
              </Typography>
            </Stack>
          )}
          {renewalsWaiting.length > 0 && (
            <Stack
              direction="row"
              spacing={0.75}
              alignItems="center"
              role="status"
            >
              <AttentionDot />
              <Typography variant="body2" color="error" fontWeight={700}>
                {renewalsWaiting.length === 1
                  ? "1 renewal needs your decision"
                  : `${renewalsWaiting.length} renewals need your decision`}
              </Typography>
            </Stack>
          )}
        </Stack>
        {!session.is_dbgi_admin &&
          (registration.category_approvals ?? []).some(
            (approval) => approval.status === "changes_requested",
          ) && (
            <Alert severity="warning" sx={{ mb: 2 }}>
              DBGI needs a new price for{" "}
              {(registration.category_approvals ?? [])
                .filter((approval) => approval.status === "changes_requested")
                .map((approval) => approval.category)
                .join(", ")}
              . Read DBGI&apos;s reason below, click{" "}
              <strong>Edit registration</strong>, change the price, and save.
              Your place in line does not change.
            </Alert>
          )}
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Product category</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Valid until</TableCell>
                <TableCell>Reviewer</TableCell>
                <TableCell>Reason</TableCell>
                <TableCell>Renewal</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {(registration.category_approvals ?? []).map((approval) => (
                <TableRow
                  key={approval.id}
                  id={`approval-row-${approval.id}`}
                  sx={
                    (session.is_dbgi_admin && approval.pending_renewal_id) ||
                    priceWaitingIds.has(approval.id)
                      ? needsActionRowSx
                      : undefined
                  }
                >
                  <TableCell>{approval.category}</TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      label={approval.status_label}
                      variant="filled"
                      color={getStatusColor("price", approval.status)}
                    />
                    {approval.can_decide && (
                      <Box>
                        {priceWaitingIds.has(approval.id) && (
                          <Stack
                            direction="row"
                            spacing={0.75}
                            alignItems="center"
                            sx={{ mt: 0.5 }}
                          >
                            <AttentionDot />
                            <Typography
                              variant="body2"
                              color="error"
                              fontWeight={700}
                            >
                              Price waiting
                            </Typography>
                          </Stack>
                        )}
                        <Button
                          size="small"
                          onClick={() => setPriceDecision(approval)}
                        >
                          Decide price
                        </Button>
                      </Box>
                    )}
                  </TableCell>
                  <TableCell>{approval.valid_until ?? "Not set"}</TableCell>
                  <TableCell>
                    {approval.reviewed_by ?? "Not reviewed"}
                  </TableCell>
                  <TableCell>{approval.rationale || "Not provided"}</TableCell>
                  <TableCell>
                    {approval.pending_renewal_id ? (
                      session.is_dbgi_admin ? (
                        <>
                          <Stack
                            direction="row"
                            spacing={0.75}
                            alignItems="center"
                          >
                            <AttentionDot />
                            <Typography
                              variant="body2"
                              color="error"
                              fontWeight={700}
                            >
                              Renewal requested
                            </Typography>
                          </Stack>
                          <Typography variant="body2">
                            {approval.pending_renewal_reason}
                          </Typography>
                          <Button
                            size="small"
                            onClick={() => openRenewal(approval, "approve")}
                          >
                            Approve
                          </Button>
                          <Button
                            size="small"
                            color="error"
                            onClick={() => openRenewal(approval, "decline")}
                          >
                            Decline
                          </Button>
                        </>
                      ) : (
                        "Waiting for DBGI"
                      )
                    ) : approval.can_request_renewal &&
                      !session.is_dbgi_admin ? (
                      <Button
                        size="small"
                        onClick={() => openRenewal(approval, "request")}
                      >
                        Request renewal
                      </Button>
                    ) : null}
                    {approval.last_renewal && (
                      <Typography variant="body2" color="text.secondary">
                        {approval.last_renewal}
                      </Typography>
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {!(registration.category_approvals ?? []).length && (
                <TableRow>
                  <TableCell colSpan={6}>
                    No catalog category requires pricing review.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <Paper sx={{ mt: 3, p: 3 }}>
        <Typography variant="h2" gutterBottom>
          Requested products
        </Typography>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Product</TableCell>
                <TableCell sx={moneyCell}>Quantity</TableCell>
                <TableCell sx={moneyCell}>List unit price</TableCell>
                <TableCell sx={moneyCell}>Requested unit price</TableCell>
                <TableCell sx={moneyCell}>Requested discount</TableCell>
                <TableCell sx={moneyCell}>Requested total</TableCell>
                <TableCell sx={moneyCell}>Approved unit price</TableCell>
                <TableCell>Justification</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {registration.items.map((item) => (
                <TableRow
                  key={item.id}
                  id={`item-row-${item.id}`}
                  sx={
                    catalogWaiting.some((waiting) => waiting.id === item.id)
                      ? needsActionRowSx
                      : undefined
                  }
                >
                  <TableCell>
                    {item.display_name}
                    {catalogWaiting.some(
                      (waiting) => waiting.id === item.id,
                    ) && (
                      <Stack
                        direction="row"
                        spacing={0.75}
                        alignItems="center"
                      >
                        <AttentionDot />
                        <Typography
                          variant="body2"
                          color="error"
                          fontWeight={700}
                        >
                          Add this product to the catalog
                        </Typography>
                      </Stack>
                    )}
                    {!item.product_id && item.supply_declined && (
                      <Typography
                        variant="caption"
                        display="block"
                        color="error"
                      >
                        Not available: DBGI cannot supply this product.{" "}
                        {item.supply_decline_reason}
                      </Typography>
                    )}
                    {!item.product_id && !item.supply_declined && (
                      <Typography
                        variant="caption"
                        display="block"
                        color="text.secondary"
                      >
                        Not in the catalog yet. Its price is reviewed after DBGI
                        adds it.
                      </Typography>
                    )}
                    {!item.product_id &&
                      !item.supply_declined &&
                      session.is_dbgi_admin &&
                      registration.status !== "closed" &&
                      registration.status !== "rejected" && (
                        <Button
                          size="small"
                          color="error"
                          onClick={() => {
                            setNoSupplyItem(item);
                            setNoSupplyReason("");
                            setNoSupplyError("");
                          }}
                          sx={{ display: "block", px: 0 }}
                        >
                          Can&apos;t supply
                        </Button>
                      )}
                    {!item.product_id &&
                      !item.supply_declined &&
                      session.is_dbgi_admin &&
                      registration.status !== "closed" &&
                      registration.status !== "rejected" && (
                        <Button
                          size="small"
                          onClick={() => openCatalog(item)}
                          sx={{ display: "block", px: 0 }}
                        >
                          Add to catalog
                        </Button>
                      )}
                  </TableCell>
                  <TableCell sx={moneyCell}>
                    {item.quantity.toLocaleString("en-PH")}
                  </TableCell>
                  <TableCell sx={moneyCell}>
                    {Number(item.list_unit_price ?? 0).toLocaleString("en-PH", {
                      minimumFractionDigits: 2,
                    })}
                    {item.price_basis_label && item.price_captured_at && (
                      <Typography
                        variant="caption"
                        display="block"
                        color="text.secondary"
                      >
                        {item.price_basis_label},{" "}
                        {formatEventTimestamp(item.price_captured_at).slice(
                          0,
                          10,
                        )}
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell sx={moneyCell}>
                    {Number(item.requested_unit_price).toLocaleString("en-PH", {
                      minimumFractionDigits: 2,
                    })}
                  </TableCell>
                  <TableCell sx={moneyCell}>
                    {item.requested_discount_percent == null
                      ? "Not available"
                      : `${Number(item.requested_discount_percent).toLocaleString("en-PH", { minimumFractionDigits: 2 })}%`}
                  </TableCell>
                  <TableCell sx={moneyCell}>
                    {Number(item.requested_total ?? 0).toLocaleString("en-PH", {
                      minimumFractionDigits: 2,
                    })}
                  </TableCell>
                  <TableCell sx={moneyCell}>
                    {item.approved_unit_price == null
                      ? "Pending"
                      : Number(item.approved_unit_price).toLocaleString(
                          "en-PH",
                          {
                            minimumFractionDigits: 2,
                          },
                        )}
                  </TableCell>
                  <TableCell>{item.justification || "Not provided"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          All prices include VAT. Requested prices are proposals, not approved
          prices.
        </Typography>
      </Paper>

      <RepeatOrdersSection
        registration={registration}
        isDbgiAdmin={session.is_dbgi_admin}
        csrfToken={session.csrf_token}
        oneWorkingDayEnds={session.one_working_day_ends}
        onChange={setRegistration}
      />

      {registration.status === "closed" && (
        <Alert severity="info" sx={{ mt: 3 }}>
          This deal is cancelled
          {registration.close_reason_label
            ? `: ${registration.close_reason_label}`
            : ""}
          {registration.closed_at
            ? `, ${formatEventTimestamp(registration.closed_at)}`
            : ""}
          . The note is under Activity.
          {session.is_dbgi_admin && " DBGI can reopen it."}
        </Alert>
      )}

      {certificatesWaiting && (
        <Alert
          id="certificates-due"
          severity="warning"
          icon={<AttentionDot size={12} />}
          sx={{ mt: 3, scrollMarginTop: 96 }}
          action={
            <Button
              color="inherit"
              size="small"
              disabled={certificatesSaving}
              onClick={handleCertificatesIssued}
            >
              Mark certificates issued
            </Button>
          }
        >
          {registration.company_name} won this project. Issue the manufacturer
          certificate and the dealer certificate, then mark them issued. The
          company does not see this step.
          {certificatesError && ` ${certificatesError}`}
        </Alert>
      )}

      {session.is_dbgi_admin &&
        (registration.other_open_deals ?? []).length > 0 && (
          <Paper sx={{ mt: 3, p: 2 }}>
            <Typography variant="h2" gutterBottom>
              Other companies' open deals on this project
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              The project is won. Call each company, then cancel its deal with a
              note from the call.
            </Typography>
            <List disablePadding>
              {(registration.other_open_deals ?? []).map((deal) => (
                <ListItem
                  key={deal.id}
                  divider
                  sx={{ px: 0 }}
                  secondaryAction={
                    <Button
                      size="small"
                      color="error"
                      onClick={() =>
                        setCloseTarget({
                          id: deal.id,
                          version: deal.version,
                          reference: deal.reference,
                          companyName: deal.company_name,
                        })
                      }
                    >
                      Cancel deal
                    </Button>
                  }
                >
                  <ListItemText
                    primary={
                      <Link href={`/registrations/${deal.id}/`}>
                        {deal.reference}
                      </Link>
                    }
                    secondary={`${deal.company_name} | ${deal.status_label}`}
                  />
                </ListItem>
              ))}
            </List>
          </Paper>
        )}

      {(registration.outcome_reports ?? []).length > 0 && (
        <Paper sx={{ mt: 3, p: 2 }}>
          <Typography variant="h2" gutterBottom>
            Project outcome reports
          </Typography>
          <List disablePadding>
            {(registration.outcome_reports ?? []).map((report) => (
              <ListItem
                key={report.id}
                id={`outcome-report-${report.id}`}
                divider
                sx={{
                  px: 0,
                  py: 1,
                  display: "block",
                  ...(session.is_dbgi_admin && report.status === "pending"
                    ? needsActionRowSx
                    : {}),
                }}
              >
                {session.is_dbgi_admin && report.status === "pending" && (
                  <Stack
                    direction="row"
                    spacing={0.75}
                    alignItems="center"
                    sx={{ mb: 0.5 }}
                  >
                    <AttentionDot />
                    <Typography variant="body2" color="error" fontWeight={700}>
                      Outcome report needs your decision
                    </Typography>
                  </Stack>
                )}
                <Stack
                  direction="row"
                  spacing={1}
                  alignItems="center"
                  flexWrap="wrap"
                  useFlexGap
                  sx={{ mb: 0.5 }}
                >
                  <Chip
                    size="small"
                    label={`Reported ${report.outcome_label}`}
                  />
                  <Chip
                    size="small"
                    color={
                      report.status === "confirmed"
                        ? "success"
                        : report.status === "rejected"
                          ? "error"
                          : "warning"
                    }
                    label={report.status_label}
                  />
                  <Typography variant="body2" color="text.secondary">
                    {report.reported_by_name},{" "}
                    {formatEventTimestamp(report.created_at)}
                  </Typography>
                </Stack>
                <Typography variant="body2">{report.note}</Typography>
                {report.award_notice_url && (
                  <Box sx={{ mt: 0.5 }}>
                    <PreviewLink
                      url={report.award_notice_url}
                      name={report.award_notice_name ?? "Notice of Award"}
                    >
                      Notice of Award: {report.award_notice_name}
                    </PreviewLink>
                  </Box>
                )}
                {report.decision_note && (
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ mt: 0.5 }}
                  >
                    DBGI ({report.decided_by_name}
                    {report.decided_at
                      ? `, ${formatEventTimestamp(report.decided_at)}`
                      : ""}
                    ): {report.decision_note}
                  </Typography>
                )}
                {session.is_dbgi_admin && report.status === "pending" && (
                  <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
                    <Button
                      size="small"
                      variant="contained"
                      onClick={() => openDecision(report, true)}
                    >
                      Confirm {report.outcome_label}
                    </Button>
                    <Button
                      size="small"
                      variant="outlined"
                      color="error"
                      onClick={() => openDecision(report, false)}
                    >
                      Do not accept
                    </Button>
                  </Stack>
                )}
              </ListItem>
            ))}
          </List>
        </Paper>
      )}

      <Paper sx={{ mt: 3, p: 2 }}>
        <Typography variant="h2" gutterBottom>
          Activity
        </Typography>
        <List disablePadding>
          {registration.events.map((event) => (
            <ListItem key={event.id} divider sx={{ px: 0, py: 1 }}>
              <Box sx={{ width: "100%" }}>
                <Stack
                  direction={{ xs: "column", sm: "row" }}
                  spacing={{ xs: 0, sm: 1 }}
                  alignItems={{ xs: "flex-start", sm: "baseline" }}
                >
                  <Typography variant="body1" fontWeight={700}>
                    {event.event_type}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {event.actor_name} |{" "}
                    {formatEventTimestamp(event.created_at)}
                  </Typography>
                </Stack>
                {!!event.details && (
                  <Typography variant="body2" color="text.secondary">
                    {event.details}
                  </Typography>
                )}
                {!!event.changes.length && (
                  <Box
                    component="details"
                    sx={{
                      mt: 0.25,
                      "&[open] > summary": { mb: 0.75 },
                    }}
                  >
                    <Typography
                      component="summary"
                      variant="caption"
                      color="primary"
                      sx={{ cursor: "pointer", width: "fit-content" }}
                    >
                      View {event.changes.length}{" "}
                      {event.changes.length === 1 ? "change" : "changes"}
                    </Typography>
                    <Box
                      sx={{
                        bgcolor: "action.hover",
                        borderRadius: 1,
                        display: "grid",
                        gap: 0.5,
                        gridTemplateColumns: {
                          xs: "1fr",
                          md: "minmax(130px, 0.6fr) 1fr auto 1fr",
                        },
                        p: 1,
                      }}
                    >
                      {event.changes.map((change) => (
                        <Box key={change.label} sx={{ display: "contents" }}>
                          <Typography variant="caption" fontWeight={700}>
                            {change.label}
                          </Typography>
                          {change.previous ? (
                            <>
                              <Typography
                                variant="caption"
                                color="text.secondary"
                                sx={{ textDecoration: "line-through" }}
                              >
                                {change.previous}
                              </Typography>
                              <Typography
                                variant="caption"
                                aria-hidden="true"
                                color="text.secondary"
                                sx={{ display: { xs: "none", md: "block" } }}
                              >
                                to
                              </Typography>
                              <Typography variant="caption">
                                <NewValue>{change.current}</NewValue>
                              </Typography>
                            </>
                          ) : (
                            <Typography
                              variant="caption"
                              sx={{ gridColumn: { md: "2 / 5" } }}
                            >
                              {change.current}
                            </Typography>
                          )}
                        </Box>
                      ))}
                    </Box>
                  </Box>
                )}
              </Box>
            </ListItem>
          ))}
        </List>
      </Paper>
      <Snackbar
        open={copied}
        autoHideDuration={2000}
        onClose={() => setCopied(false)}
        message="Reference copied"
      />
      <Dialog
        open={catalogItem !== null}
        onClose={() => !cataloging && setCatalogItem(null)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>Add to the catalog</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            The company asked for: {catalogItem?.non_catalog_name}. After this,
            the line captures the list price and its price review opens.
          </Typography>
          {catalogError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {catalogError}
            </Alert>
          )}
          <FormControl sx={{ mb: 2 }}>
            <RadioGroup
              row
              aria-label="Catalog product"
              value={catalogMode}
              onChange={(event) =>
                setCatalogMode(event.target.value as "new" | "existing")
              }
            >
              <FormControlLabel
                value="new"
                control={<Radio />}
                label="New product"
              />
              <FormControlLabel
                value="existing"
                control={<Radio />}
                label="Existing product"
              />
            </RadioGroup>
          </FormControl>
          {catalogMode === "existing" ? (
            <TextField
              select
              fullWidth
              required
              label="Product"
              value={catalogProductId}
              onChange={(event) => setCatalogProductId(event.target.value)}
              sx={{ mb: 2 }}
            >
              {catalogProducts.map((product) => (
                <MenuItem key={product.id} value={String(product.id)}>
                  {product.code} - {product.name}
                </MenuItem>
              ))}
            </TextField>
          ) : (
            <Stack spacing={2} sx={{ mb: 2 }}>
              <TextField
                required
                label="Product code"
                value={catalogCode}
                onChange={(event) => setCatalogCode(event.target.value)}
              />
              <TextField
                required
                label="Product name"
                value={catalogName}
                onChange={(event) => setCatalogName(event.target.value)}
              />
              <TextField
                required
                label="Category"
                value={catalogCategory}
                onChange={(event) => setCatalogCategory(event.target.value)}
              />
              <TextField
                required
                label="List price (VAT-inclusive)"
                type="number"
                value={catalogPrice}
                onChange={(event) => setCatalogPrice(event.target.value)}
                slotProps={{
                  htmlInput: {
                    min: 0,
                    step: "0.01",
                    style: { textAlign: "right" },
                  },
                }}
              />
              <TextField
                required
                label="Landed cost (DBGI only)"
                helperText="What one unit costs DBGI. No price can go below it."
                type="number"
                value={catalogCost}
                onChange={(event) => setCatalogCost(event.target.value)}
                slotProps={{
                  htmlInput: {
                    min: 0,
                    step: "0.01",
                    style: { textAlign: "right" },
                  },
                }}
              />
            </Stack>
          )}
          <TextField
            required
            fullWidth
            multiline
            minRows={2}
            label="Reason"
            helperText="At least 5 characters."
            {...example("This product is now part of our product line.", {
              debug: session.is_debug,
              onFill: setCatalogReason,
              more: [
                "The supplier added this product to our line this month.",
                "Several partners asked for this product.",
                "Needed so DBGI can review the price on this deal.",
              ],
            })}
            value={catalogReason}
            onChange={(event) => setCatalogReason(event.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCatalogItem(null)} disabled={cataloging}>
            Cancel
          </Button>
          <Button
            variant="contained"
            disabled={
              cataloging ||
              catalogReason.trim().length < 5 ||
              (catalogMode === "existing"
                ? !catalogProductId
                : !catalogCode.trim() ||
                  !catalogName.trim() ||
                  !catalogCategory.trim() ||
                  !catalogPrice ||
                  !catalogCost)
            }
            onClick={handleAddToCatalog}
          >
            Add to catalog
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={renewal !== null}
        onClose={() => !renewing && setRenewal(null)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>
          {renewal?.action === "request"
            ? "Request a price renewal"
            : renewal?.action === "approve"
              ? "Approve this renewal?"
              : "Decline this renewal?"}
        </DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {renewal?.action === "decline"
              ? "The current end date stays the same."
              : `An approved renewal adds ${renewal?.approval.renewal_extension_days} days to the price.`}
            {renewal?.action === "request" &&
              ` Please allow at least one working day for DBGI to review your request${session.one_working_day_ends ? `, up to ${session.one_working_day_ends}` : ""}.`}
          </Typography>
          {renewalError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {renewalError}
            </Alert>
          )}
          <TextField
            required
            fullWidth
            multiline
            minRows={3}
            label="Reason"
            helperText="At least 5 characters."
            {...example(
              renewal?.action === "request"
                ? "The office moved the bid date to next month."
                : renewal?.action === "approve"
                  ? "The new bid date is confirmed."
                  : "The bid date has not changed, so the current end date is enough.",
              {
                debug: session.is_debug,
                onFill: setRenewalReason,
                more:
                  renewal?.action === "request"
                    ? [
                        "The office moved the bid opening to 2027-01-10.",
                        "The office needs two more weeks to finish its review.",
                        "The bid was posted again with a new date.",
                      ]
                    : renewal?.action === "approve"
                      ? [
                          "The new bid date is confirmed by the office.",
                          "The office posted the new schedule on PhilGEPS.",
                          "The partner sent the office's letter about the delay.",
                        ]
                      : [
                          "The bid date has not changed.",
                          "The price still has enough time left.",
                          "Please send proof of the new bid date first.",
                        ],
              },
            )}
            value={renewalReason}
            onChange={(event) => setRenewalReason(event.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRenewal(null)} disabled={renewing}>
            Cancel
          </Button>
          <Button
            variant="contained"
            disabled={renewing || renewalReason.trim().length < 5}
            onClick={handleRenewal}
          >
            {renewal?.action === "request"
              ? "Send request"
              : renewal?.action === "approve"
                ? "Approve renewal"
                : "Decline renewal"}
          </Button>
        </DialogActions>
      </Dialog>
      <PriceDecisionDialog
        key={priceDecision?.id ?? "closed"}
        approval={priceDecision}
        registration={registration}
        csrfToken={session.csrf_token}
        onClose={() => setPriceDecision(null)}
        onSaved={setRegistration}
      />
      <ProjectStatusDialog
        open={projectStatusOpen}
        registration={registration}
        csrfToken={session.csrf_token}
        onClose={() => setProjectStatusOpen(false)}
        onSaved={setRegistration}
      />
      <SplitDealDialog
        open={splitOpen}
        registration={registration}
        csrfToken={session.csrf_token}
        onClose={() => setSplitOpen(false)}
      />
      <Dialog
        open={repriceOpen}
        onClose={() => !repricing && setRepriceOpen(false)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>Apply the current list prices?</DialogTitle>
        <DialogContent>
          <Alert severity="info" sx={{ mb: 2 }}>
            Every catalog product on this registration moves to today's list
            price. The company is notified and sees your reason.
          </Alert>
          {repriceError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {repriceError}
            </Alert>
          )}
          <TextField
            label="Reason for repricing"
            {...example("The list price changed before the review started.", {
              debug: session.is_debug,
              onFill: setRepriceReason,
              more: [
                "The list price changed before the review started.",
                "The supplier's new prices apply from this month.",
                "The deal was saved with last year's price.",
              ],
            })}
            value={repriceReason}
            onChange={(event) => setRepriceReason(event.target.value)}
            helperText="At least 5 characters."
            multiline
            minRows={3}
            fullWidth
            required
            autoFocus
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRepriceOpen(false)} disabled={repricing}>
            Cancel
          </Button>
          <Button
            variant="contained"
            disabled={repricing || repriceReason.trim().length < 5}
            onClick={handleReprice}
          >
            Apply prices
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={outcomeOpen}
        onClose={() => !outcomeSaving && setOutcomeOpen(false)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>Report the project outcome</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            DBGI checks your report before the project status changes.
          </Typography>
          {outcomeError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {outcomeError}
            </Alert>
          )}
          <FormControl sx={{ mb: 2 }}>
            <FormLabel id="outcome-choice-label">Outcome</FormLabel>
            <RadioGroup
              row
              aria-labelledby="outcome-choice-label"
              value={outcomeChoice}
              onChange={(event) =>
                setOutcomeChoice(event.target.value as OutcomeReport["outcome"])
              }
            >
              <FormControlLabel value="won" control={<Radio />} label="Won" />
              <FormControlLabel value="lost" control={<Radio />} label="Lost" />
              <FormControlLabel
                value="cancelled"
                control={<Radio />}
                label="Cancelled"
              />
            </RadioGroup>
          </FormControl>
          <TextField
            label="What happened"
            {...example(
              outcomeChoice === "won"
                ? "The office awarded the project to us. We got the notice of award today."
                : outcomeChoice === "lost"
                  ? "The office awarded the project to another bidder."
                  : "The office cancelled the bidding.",
              {
                debug: session.is_debug,
                onFill: setOutcomeNote,
                more:
                  outcomeChoice === "won"
                    ? [
                        "The office awarded the project to us. We got the notice of award today.",
                        "We received the notice of award dated 2026-12-20.",
                        "The office confirmed the award by letter.",
                      ]
                    : outcomeChoice === "lost"
                      ? [
                          "The office awarded the project to another bidder.",
                          "Our bid was the second lowest.",
                          "We were disqualified at post-qualification.",
                        ]
                      : [
                          "The office cancelled the bidding.",
                          "The office moved the budget to another project.",
                          "The bid failed and will not be posted again.",
                        ],
              },
            )}
            value={outcomeNote}
            onChange={(event) => setOutcomeNote(event.target.value)}
            helperText="At least 5 characters."
            multiline
            minRows={3}
            fullWidth
            required
          />
          <Box sx={{ mt: 2 }}>
            <Typography variant="body2" fontWeight={600}>
              Notice of Award (NOA)
              {outcomeChoice === "won" ? " (required)" : " (optional)"}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              {outcomeChoice === "won"
                ? "A project is won when you receive the Notice of Award. DBGI checks it before confirming."
                : "Attach it if you have one."}
            </Typography>
            <input
              type="file"
              aria-label="Notice of Award file"
              accept=".pdf,.png,.jpg,.jpeg,.docx,.xlsx"
              onChange={(event) =>
                setOutcomeFile(event.target.files?.[0] ?? null)
              }
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => setOutcomeOpen(false)}
            disabled={outcomeSaving}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            disabled={
              outcomeSaving ||
              outcomeNote.trim().length < 5 ||
              (outcomeChoice === "won" && !outcomeFile)
            }
            onClick={handleReportOutcome}
          >
            Send report
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={decision !== null}
        onClose={() => !deciding && setDecision(null)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>
          {decision?.confirm
            ? `Confirm the project as ${decision.report.outcome_label}?`
            : "Do not accept this outcome report?"}
        </DialogTitle>
        <DialogContent>
          {decision?.confirm && (
            <Alert severity="info" sx={{ mb: 2 }}>
              The project status changes for every registration linked to this
              project.
            </Alert>
          )}
          {decisionError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {decisionError}
            </Alert>
          )}
          <TextField
            label="Note for the company"
            {...example(
              decision?.confirm
                ? "We checked the notice of award."
                : "Please send the notice of award so we can confirm it.",
              {
                debug: session.is_debug,
                onFill: setDecisionNote,
                more: decision?.confirm
                  ? [
                      "We checked the notice of award.",
                      "The notice of award matches the office and the project.",
                      "Confirmed with the office by phone.",
                    ]
                  : [
                      "Please send the notice of award so we can confirm it.",
                      "The notice of award is for a different office.",
                      "The file cannot be opened. Please upload it again.",
                    ],
              },
            )}
            value={decisionNote}
            onChange={(event) => setDecisionNote(event.target.value)}
            helperText="At least 5 characters."
            multiline
            minRows={3}
            fullWidth
            required
            autoFocus
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDecision(null)} disabled={deciding}>
            Cancel
          </Button>
          <Button
            variant="contained"
            color={decision?.confirm ? "primary" : "error"}
            disabled={deciding || decisionNote.trim().length < 5}
            onClick={handleDecideOutcome}
          >
            {decision?.confirm ? "Confirm outcome" : "Do not accept"}
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={noSupplyItem !== null}
        onClose={() => !noSupplySaving && setNoSupplyItem(null)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>We can&apos;t supply this product</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {noSupplyItem?.display_name} is marked Not available and left out of
            pricing. The rest of the deal goes on. The company is told and can
            read your reason.
          </Typography>
          {noSupplyError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {noSupplyError}
            </Alert>
          )}
          <TextField
            required
            fullWidth
            multiline
            minRows={3}
            autoFocus
            label="Reason"
            helperText="At least 5 characters. The company can read it."
            {...example("Our supplier does not carry this product.", {
              debug: session.is_debug,
              onFill: setNoSupplyReason,
              more: [
                "Our supplier does not carry this product.",
                "The supplier cannot deliver before the bid date.",
                "The supplier stopped making this model.",
              ],
            })}
            value={noSupplyReason}
            onChange={(event) => setNoSupplyReason(event.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => setNoSupplyItem(null)}
            disabled={noSupplySaving}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            color="error"
            disabled={noSupplySaving || noSupplyReason.trim().length < 5}
            onClick={handleCannotSupply}
          >
            Mark not available
          </Button>
        </DialogActions>
      </Dialog>
      <CloseDealDialog
        key={closeTarget ? `close-${closeTarget.id}` : "close-shut"}
        target={closeTarget}
        isDbgi={session.is_dbgi_admin}
        csrfToken={session.csrf_token}
        onClose={() => setCloseTarget(null)}
        onClosed={handleClosed}
      />
      <ReopenDealDialog
        key={reopenOpen ? "reopen-open" : "reopen-shut"}
        open={reopenOpen}
        registration={registration}
        csrfToken={session.csrf_token}
        onClose={() => setReopenOpen(false)}
        onSaved={(updated) => {
          setReopenOpen(false);
          setRegistration(updated);
        }}
      />
      <Dialog
        open={matchingGuideOpen}
        onClose={() => setMatchingGuideOpen(false)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>How matching review works</DialogTitle>
        <DialogContent>
          <Typography fontWeight={600}>
            Start review -&gt; Decide opportunity match -&gt; Continue to
            pricing review
          </Typography>
          <List dense>
            <ListItem>
              Start review records that examination began. It does not link or
              create an opportunity.
            </ListItem>
            <ListItem>
              Decide opportunity match by linking an existing scope, creating a
              new whole opportunity, requesting changes, or rejecting the
              registration.
            </ListItem>
            <ListItem>
              Pricing review remains separate and begins only after the
              registration decision allows it.
            </ListItem>
          </List>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setMatchingGuideOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={explanationOpen}
        onClose={() => setExplanationOpen(false)}
        fullWidth
        maxWidth="sm"
        scroll="paper"
      >
        <DialogTitle>Why this match was suggested</DialogTitle>
        <DialogContent sx={{ overflowWrap: "anywhere" }}>
          <Typography paragraph>
            The application compares end-user names, addresses, and catalog
            product overlap. It provides guidance only. A DBGI administrator
            must confirm every matching decision.
          </Typography>
          <Typography component="h3" variant="subtitle1" fontWeight={600}>
            Supporting factors
          </Typography>
          {(registration.matching_suggestion?.supporting_factors ?? [])
            .length ? (
            <List dense>
              {registration.matching_suggestion?.supporting_factors.map(
                (factor) => (
                  <ListItem key={factor}>
                    <MatchFactor factor={factor} />
                  </ListItem>
                ),
              )}
            </List>
          ) : (
            <Typography color="text.secondary" sx={{ my: 1 }}>
              No supporting factors identified.
            </Typography>
          )}
          <Typography
            component="h3"
            variant="subtitle1"
            fontWeight={600}
            sx={{ mt: 2 }}
          >
            Conflicting factors
          </Typography>
          <List dense>
            {(registration.matching_suggestion?.conflicting_factors ?? []).map(
              (factor) => (
                <ListItem key={factor}>{factor}</ListItem>
              ),
            )}
          </List>
          <Typography variant="caption" color="text.secondary">
            Rule version:{" "}
            {registration.matching_suggestion?.rule_version ?? "Not available"}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setExplanationOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
}
