import RefreshIcon from "@mui/icons-material/Refresh";
import SearchIcon from "@mui/icons-material/Search";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Container,
  InputAdornment,
  MenuItem,
  Stack,
  TablePagination,
  TextField,
  Typography,
} from "@mui/material";
import { useEffect, useState } from "react";

import { getRegistrations, type RegistrationGroup } from "../api";
import BlockViewToolbar from "../components/BlockViewToolbar";
import DealProjectBlock from "../components/DealProjectBlock";
import NeedsActionLegend from "../components/NeedsActionLegend";
import { AttentionDot } from "../components/NeedsAttention";
import { TextSizeContext, useGridSettings } from "../gridSettings";
import { useSession } from "../session";

const groupKey = (group: RegistrationGroup) =>
  `project-${group.opportunity_id ?? "none"}`;

// The deal list for DBGI admins: every project is a block with its own table of deals, so the deals of one
// project are always together and what waits for an admin shows at a glance.
export default function AdminDealsPage() {
  const session = useSession();
  const settings = useGridSettings(
    `dbgi-registration-grid:${session.username}`,
  );
  const [groups, setGroups] = useState<RegistrationGroup[]>([]);
  const [total, setTotal] = useState(0);
  const [grandTotal, setGrandTotal] = useState("0.00");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [projectStatus, setProjectStatus] = useState("");
  const [registrationStatus, setRegistrationStatus] = useState("");
  const [needsActionOnly, setNeedsActionOnly] = useState(false);
  const [needsActionTotal, setNeedsActionTotal] = useState(0);
  const [paginationModel, setPaginationModel] = useState({
    page: 0,
    pageSize: 25,
  });
  const [refreshKey, setRefreshKey] = useState(0);
  // Every project starts open; the person can fold away the ones they are not working on.
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPaginationModel((current) => ({ ...current, page: 0 }));
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [search]);

  useEffect(() => {
    const controller = new AbortController();
    // This effect starts a new server request whenever its query state changes.
    // oxlint-disable-next-line react/set-state-in-effect
    setLoading(true);
    setError("");
    getRegistrations(
      paginationModel.page,
      paginationModel.pageSize,
      debouncedSearch,
      "-created_at",
      projectStatus,
      registrationStatus,
      needsActionOnly,
      true,
      controller.signal,
    )
      .then((result) => {
        const loaded = result.groups ?? [];
        setGroups(loaded);
        setTotal(result.total);
        setGrandTotal(result.grand_total ?? "0.00");
        setNeedsActionTotal(result.needs_action_total ?? 0);
      })
      .catch((reason: unknown) => {
        if (reason instanceof DOMException && reason.name === "AbortError")
          return;
        setError(
          reason instanceof Error
            ? reason.message
            : "Registrations could not be loaded.",
        );
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [
    debouncedSearch,
    needsActionOnly,
    paginationModel,
    projectStatus,
    refreshKey,
    registrationStatus,
  ]);

  const toggleProject = (key: string) =>
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  // The deals on this page as a spreadsheet-ready file.
  const exportCsv = () => {
    const quote = (value: string | number | null | undefined) =>
      `"${String(value ?? "").replace(/"/g, '""')}"`;
    const header = [
      "Project",
      "Reference",
      "Company",
      "Deal",
      "End-user",
      "Registration status",
      "Price status",
      "Bid total",
      "Bid date",
      "Age (days)",
      "Needs action",
    ];
    const lines = groups.flatMap((group) =>
      group.items.map((deal) =>
        [
          group.project_name ?? "Not linked",
          deal.reference,
          deal.company_name,
          deal.project_title,
          deal.end_user_name,
          deal.status_label,
          deal.price_status_label,
          deal.total_requested_value,
          deal.bid_date,
          deal.age_days,
          (deal.needs_action ?? []).join("; "),
        ]
          .map(quote)
          .join(","),
      ),
    );
    const lineBreak = String.fromCharCode(13, 10);
    const text = [header.map(quote).join(","), ...lines].join(lineBreak);
    // The leading mark lets Excel read the file as UTF-8.
    const blob = new Blob([String.fromCharCode(0xfeff) + text], {
      type: "text/csv;charset=utf-8",
    });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "deal-registrations.csv";
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const resetPage = () =>
    setPaginationModel((current) => ({ ...current, page: 0 }));

  return (
    <Container maxWidth="xl" sx={{ py: 4 }}>
      <Box>
        <Typography variant="overline" color="text.secondary">
          Project pipeline
        </Typography>
        <Typography variant="h1">Deal registrations</Typography>
        {session.is_owner && Boolean(session.owner_waiting_count) && (
          <Alert
            severity="warning"
            sx={{ mt: 1 }}
            action={
              <Button color="inherit" size="small" href="/owner-approvals/">
                Open Owner approvals
              </Button>
            }
          >
            {session.owner_waiting_count === 1
              ? "1 price is waiting for your approval."
              : `${session.owner_waiting_count} prices are waiting for your approval.`}
          </Alert>
        )}
        <Typography color="text.secondary">
          Deals are grouped by project. Review registrations and what is waiting
          for you.
        </Typography>
      </Box>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={2}
        useFlexGap
        flexWrap="wrap"
        sx={{ my: 3 }}
      >
        <TextField
          label="Search registrations"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          sx={{ width: { xs: "100%", sm: 360 } }}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon />
                </InputAdornment>
              ),
            },
          }}
        />
        <TextField
          select
          label="Project status"
          value={projectStatus}
          onChange={(event) => {
            setProjectStatus(event.target.value);
            resetPage();
          }}
          slotProps={{
            inputLabel: { shrink: true },
            select: { displayEmpty: true },
          }}
          sx={{ minWidth: { xs: "100%", sm: 210 } }}
        >
          <MenuItem value="">All Project Statuses</MenuItem>
          <MenuItem value="not_linked">Not linked</MenuItem>
          <MenuItem value="upcoming">Upcoming</MenuItem>
          <MenuItem value="active">Active</MenuItem>
          <MenuItem value="won">Won</MenuItem>
          <MenuItem value="lost">Lost</MenuItem>
          <MenuItem value="cancelled">Cancelled</MenuItem>
          <MenuItem value="on_hold">On hold</MenuItem>
        </TextField>
        <TextField
          select
          label="Registration status"
          value={registrationStatus}
          onChange={(event) => {
            setRegistrationStatus(event.target.value);
            resetPage();
          }}
          slotProps={{
            inputLabel: { shrink: true },
            select: { displayEmpty: true },
          }}
          sx={{ minWidth: { xs: "100%", sm: 230 } }}
        >
          <MenuItem value="">All Registration Statuses</MenuItem>
          <MenuItem value="submitted">Submitted</MenuItem>
          <MenuItem value="under_review">Under review</MenuItem>
          <MenuItem value="changes_requested">Returned for changes</MenuItem>
          <MenuItem value="resubmitted">Resubmitted</MenuItem>
          <MenuItem value="eligible_matched">Registered</MenuItem>
          <MenuItem value="review_required">
            Review required after edit
          </MenuItem>
          <MenuItem value="rejected">Rejected</MenuItem>
          <MenuItem value="closed">Cancelled</MenuItem>
        </TextField>
        <Button
          variant={needsActionOnly ? "contained" : "outlined"}
          color="error"
          aria-pressed={needsActionOnly}
          startIcon={needsActionOnly ? undefined : <AttentionDot />}
          onClick={() => {
            setNeedsActionOnly((value) => !value);
            resetPage();
          }}
        >
          {`Needs action (${needsActionTotal})`}
        </Button>
        <Button
          variant="text"
          disabled={
            !search && !needsActionOnly && !projectStatus && !registrationStatus
          }
          onClick={() => {
            setSearch("");
            setDebouncedSearch("");
            setProjectStatus("");
            setRegistrationStatus("");
            setNeedsActionOnly(false);
            resetPage();
          }}
        >
          Clear all filters
        </Button>
        <Button
          variant="outlined"
          startIcon={loading ? <CircularProgress size={16} /> : <RefreshIcon />}
          onClick={() => setRefreshKey((value) => value + 1)}
          disabled={loading}
        >
          Refresh
        </Button>
      </Stack>
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      <NeedsActionLegend />
      <TextSizeContext.Provider value={settings.textSizeContext}>
        <BlockViewToolbar
          density={settings.gridProps.density}
          onDensityChange={settings.gridProps.onDensityChange}
          onExpandAll={() => setCollapsed(new Set())}
          onCollapseAll={() => setCollapsed(new Set(groups.map(groupKey)))}
          canExpand={collapsed.size > 0}
          canCollapse={groups.length > 0 && collapsed.size < groups.length}
          onExport={exportCsv}
          exportDisabled={groups.length === 0}
        />
        {groups.length === 0 && !loading && !error && (
          <Alert severity="info">No registrations match these filters.</Alert>
        )}
        {groups.map((group) => (
          <DealProjectBlock
            key={groupKey(group)}
            group={group}
            expanded={!collapsed.has(groupKey(group))}
            fontSize={settings.spec.font}
            density={settings.gridProps.density}
            onToggle={() => toggleProject(groupKey(group))}
          />
        ))}
        <Typography
          sx={{ mt: 1, textAlign: "right", fontWeight: 700 }}
          aria-label="Grand total"
        >
          Bid total of all matching deals:{" "}
          {Number(grandTotal).toLocaleString("en-PH", {
            minimumFractionDigits: 2,
          })}
        </Typography>
        <TablePagination
          component="div"
          count={total}
          page={paginationModel.page}
          rowsPerPage={paginationModel.pageSize}
          rowsPerPageOptions={[10, 25, 50, 100]}
          labelRowsPerPage="Projects per page"
          onPageChange={(_, page) =>
            setPaginationModel((current) => ({ ...current, page }))
          }
          onRowsPerPageChange={(event) =>
            setPaginationModel({
              page: 0,
              pageSize: Number(event.target.value),
            })
          }
        />
      </TextSizeContext.Provider>
    </Container>
  );
}
