import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import FileDownloadOutlinedIcon from "@mui/icons-material/FileDownloadOutlined";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import RefreshIcon from "@mui/icons-material/Refresh";
import SearchIcon from "@mui/icons-material/Search";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  InputAdornment,
  List,
  ListItem,
  ListItemText,
  Menu,
  MenuItem,
  Stack,
  TablePagination,
  TextField,
  Typography,
} from "@mui/material";
import { useCallback, useEffect, useRef, useState } from "react";

import {
  decideRankingTie,
  getOpportunityRankings,
  type OpportunityRanking,
  type RankingEntry,
} from "../api";
import { TextSizeSelector } from "../components/GridSettingsToolbar";
import RankingBlock from "../components/RankingBlock";
import { formatRankingTime, rankLabel } from "../rankingFormat";
import { TextSizeContext, useGridSettings } from "../gridSettings";
import { useSession } from "../session";
import { example } from "./exampleText";
import MergeProjectDialog from "./MergeProjectDialog";

type RankingRow = RankingEntry & {
  id: string;
  scope_id: number;
  opportunity_title: string;
  scope_name: string;
  participant_count: number;
};

function flattenRankings(rankings: OpportunityRanking[]): RankingRow[] {
  return rankings.flatMap((ranking) =>
    ranking.entries.map((entry) => ({
      ...entry,
      id: `${ranking.scope_id}-${entry.registration_id}`,
      scope_id: ranking.scope_id,
      opportunity_title: ranking.opportunity_title,
      scope_name: ranking.scope_name,
      participant_count: ranking.participant_count,
    })),
  );
}

export default function OpportunityRankingsPage() {
  const session = useSession();
  const settings = useGridSettings(`dbgi-rankings-grid:${session.username}`);
  const [rows, setRows] = useState<RankingRow[]>([]);
  const [rankings, setRankings] = useState<OpportunityRanking[]>([]);
  // Every project starts open; the person can fold away the ones they are not working on.
  const [collapsed, setCollapsed] = useState<Set<number>>(new Set());
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  // Portal settings decide whether DBGI may order tied companies (off by default).
  const [tiesOrdered, setTiesOrdered] = useState(false);
  const [explanationOpen, setExplanationOpen] = useState(false);
  const [mergeSource, setMergeSource] = useState<{
    scope_id: number;
    label: string;
  } | null>(null);
  const explanationCloseRef = useRef<HTMLButtonElement>(null);
  const [paginationModel, setPaginationModel] = useState({
    page: 0,
    pageSize: 25,
  });

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPaginationModel((current) => ({ ...current, page: 0 }));
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [search]);

  useEffect(() => {
    const controller = new AbortController();
    // oxlint-disable-next-line react/set-state-in-effect
    setLoading(true);
    setError("");
    getOpportunityRankings(
      paginationModel.page,
      paginationModel.pageSize,
      debouncedSearch,
      controller.signal,
    )
      .then((result) => {
        setRows(flattenRankings(result.items));
        setRankings(result.items);
        setTotal(result.total);
        setTiesOrdered(Boolean(result.dbgi_orders_ties));
      })
      .catch((reason: unknown) => {
        if (reason instanceof DOMException && reason.name === "AbortError")
          return;
        setError(
          reason instanceof Error
            ? reason.message
            : "Rankings could not be loaded.",
        );
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [debouncedSearch, paginationModel, refreshKey]);

  const [tieRows, setTieRows] = useState<RankingRow[] | null>(null);
  const [tieReason, setTieReason] = useState("");
  const [decidingTie, setDecidingTie] = useState(false);
  const [tieError, setTieError] = useState("");

  const openTie = useCallback(
    (row: RankingRow) => {
      setTieRows(
        rows
          .filter(
            (other) =>
              other.scope_id === row.scope_id &&
              other.original_submitted_at === row.original_submitted_at,
          )
          .sort((a, b) => a.rank - b.rank),
      );
      setTieReason(row.tie_reason ?? "");
      setTieError("");
    },
    [rows],
  );

  const moveTieRow = (index: number, change: number) => {
    setTieRows((current) => {
      if (!current) return current;
      const next = [...current];
      [next[index], next[index + change]] = [next[index + change], next[index]];
      return next;
    });
  };

  const saveTie = async () => {
    if (!tieRows) return;
    setDecidingTie(true);
    setTieError("");
    try {
      await decideRankingTie(
        tieRows[0].scope_id,
        {
          order: tieRows.map((row) => row.registration_id),
          reason: tieReason.trim(),
        },
        session.csrf_token,
      );
      setTieRows(null);
      setRefreshKey((value) => value + 1);
    } catch (reason) {
      setTieError(
        reason instanceof Error ? reason.message : "The decision failed.",
      );
    } finally {
      setDecidingTie(false);
    }
  };

  const toggleProject = (scopeId: number) =>
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(scopeId)) next.delete(scopeId);
      else next.add(scopeId);
      return next;
    });

  const [densityAnchor, setDensityAnchor] = useState<null | HTMLElement>(null);

  // The rankings on this page as a spreadsheet-ready file.
  const exportCsv = () => {
    const quote = (value: string | number) =>
      `"${String(value).replace(/"/g, '""')}"`;
    const header = [
      "Opportunity",
      "Scope",
      "Rank",
      ...(session.is_dbgi_admin ? ["Company"] : []),
      "Registration",
      "Eligible since",
    ];
    const lines = rankings.flatMap((ranking) =>
      ranking.entries.map((entry) =>
        [
          ranking.opportunity_title,
          ranking.scope_name,
          rankLabel(entry),
          ...(session.is_dbgi_admin ? [entry.company_name] : []),
          entry.reference,
          formatRankingTime(entry.original_submitted_at),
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
    link.download = "opportunity-rankings.csv";
    link.click();
    URL.revokeObjectURL(link.href);
  };

  return (
    <Container maxWidth="xl" sx={{ py: 4 }}>
      <Stack direction="row" spacing={1} alignItems="center">
        <Box sx={{ flexGrow: 1 }}>
          <Typography variant="overline" color="text.secondary">
            Confirmed opportunity scopes
          </Typography>
          <Typography variant="h1">Opportunity rankings</Typography>
          <Typography color="text.secondary">
            {session.is_dbgi_admin
              ? "Compare company priority within each confirmed opportunity or lot."
              : "View your company’s confirmed position without exposing other companies."}
          </Typography>
        </Box>
        <IconButton
          aria-label="Explain opportunity rankings"
          onClick={() => setExplanationOpen(true)}
        >
          <InfoOutlinedIcon />
        </IconButton>
      </Stack>

      {!session.is_dbgi_admin && (
        <Alert severity="info" sx={{ mt: 3 }}>
          Only your company’s confirmed rank is shown. Other participating
          companies and their registrations remain private.
        </Alert>
      )}

      <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ my: 3 }}>
        <TextField
          label="Search opportunities"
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
        <Button
          variant="outlined"
          startIcon={loading ? <CircularProgress size={16} /> : <RefreshIcon />}
          disabled={loading}
          onClick={() => setRefreshKey((value) => value + 1)}
        >
          Refresh
        </Button>
      </Stack>

      {error && <Alert severity="error">{error}</Alert>}
      <TextSizeContext.Provider value={settings.textSizeContext}>
        <Stack
          direction="row"
          spacing={1}
          useFlexGap
          flexWrap="wrap"
          alignItems="center"
          sx={{ mb: 2 }}
        >
          <Button
            size="small"
            onClick={() => setCollapsed(new Set())}
            disabled={collapsed.size === 0}
          >
            Expand all
          </Button>
          <Button
            size="small"
            onClick={() =>
              setCollapsed(new Set(rankings.map((ranking) => ranking.scope_id)))
            }
            disabled={
              rankings.length === 0 || collapsed.size === rankings.length
            }
          >
            Collapse all
          </Button>
          <Button
            size="small"
            aria-haspopup="menu"
            onClick={(event) => setDensityAnchor(event.currentTarget)}
          >
            Density
          </Button>
          <Menu
            anchorEl={densityAnchor}
            open={Boolean(densityAnchor)}
            onClose={() => setDensityAnchor(null)}
            MenuListProps={{ "aria-label": "Density of the tables" }}
          >
            {(
              [
                ["compact", "Compact"],
                ["standard", "Standard"],
                ["comfortable", "Comfortable"],
              ] as const
            ).map(([value, label]) => (
              <MenuItem
                key={value}
                selected={settings.gridProps.density === value}
                onClick={() => {
                  settings.gridProps.onDensityChange(value);
                  setDensityAnchor(null);
                }}
              >
                {label}
              </MenuItem>
            ))}
          </Menu>
          <TextSizeSelector />
          <Button
            size="small"
            startIcon={<FileDownloadOutlinedIcon />}
            disabled={rankings.length === 0}
            onClick={exportCsv}
          >
            Export
          </Button>
        </Stack>
        {rankings.length === 0 && !loading && !error && (
          <Alert severity="info">No confirmed rankings are available.</Alert>
        )}
        {rankings.map((ranking) => (
          <RankingBlock
            key={ranking.scope_id}
            ranking={ranking}
            isAdmin={Boolean(session.is_dbgi_admin)}
            tiesOrdered={tiesOrdered}
            expanded={!collapsed.has(ranking.scope_id)}
            fontSize={settings.spec.font}
            density={settings.gridProps.density}
            onToggle={() => toggleProject(ranking.scope_id)}
            onMerge={() =>
              setMergeSource({
                scope_id: ranking.scope_id,
                label: `${ranking.opportunity_title} | ${ranking.scope_name}`,
              })
            }
            onDecideTie={(entry) => {
              const row = rows.find(
                (other) =>
                  other.scope_id === ranking.scope_id &&
                  other.registration_id === entry.registration_id,
              );
              if (row) openTie(row);
            }}
          />
        ))}
        <TablePagination
          component="div"
          count={total}
          page={paginationModel.page}
          rowsPerPage={paginationModel.pageSize}
          rowsPerPageOptions={[10, 25, 50, 100]}
          labelRowsPerPage="Opportunities per page"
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

      <Dialog
        open={tieRows !== null}
        onClose={() => !decidingTie && setTieRows(null)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>Decide the tied ranking</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
            These registrations have the same submission time. Put them in rank
            order, first place at the top. Companies see only their own rank,
            not your reason.
          </Typography>
          {tieError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {tieError}
            </Alert>
          )}
          <List dense sx={{ mb: 1 }}>
            {(tieRows ?? []).map((row, index) => (
              <ListItem
                key={row.id}
                divider
                secondaryAction={
                  <>
                    <IconButton
                      aria-label={`Move ${row.company_name} up`}
                      disabled={index === 0}
                      onClick={() => moveTieRow(index, -1)}
                    >
                      <ArrowUpwardIcon />
                    </IconButton>
                    <IconButton
                      aria-label={`Move ${row.company_name} down`}
                      disabled={index === (tieRows ?? []).length - 1}
                      onClick={() => moveTieRow(index, 1)}
                    >
                      <ArrowDownwardIcon />
                    </IconButton>
                  </>
                }
              >
                <ListItemText
                  primary={`${index + 1}. ${row.company_name}`}
                  secondary={row.reference}
                />
              </ListItem>
            ))}
          </List>
          <TextField
            required
            fullWidth
            multiline
            minRows={3}
            label="Reason for this order"
            helperText="At least 5 characters. Only DBGI sees this."
            {...example("This company sent its complete papers first.", {
              debug: session.is_debug,
              onFill: setTieReason,
              more: [
                "This company sent its complete papers first.",
                "This company confirmed the project with the office first.",
                "DBGI checked both and chose this order.",
              ],
            })}
            value={tieReason}
            onChange={(event) => setTieReason(event.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setTieRows(null)} disabled={decidingTie}>
            Cancel
          </Button>
          <Button
            variant="contained"
            disabled={decidingTie || tieReason.trim().length < 5}
            onClick={saveTie}
          >
            Save order
          </Button>
        </DialogActions>
      </Dialog>

      <MergeProjectDialog
        source={mergeSource}
        csrfToken={session.csrf_token}
        onClose={() => setMergeSource(null)}
        onMerged={() => {
          setMergeSource(null);
          setRefreshKey((value) => value + 1);
        }}
      />

      <Dialog
        open={explanationOpen}
        onClose={() => setExplanationOpen(false)}
        slotProps={{
          transition: {
            onEntered: () => explanationCloseRef.current?.focus(),
          },
        }}
      >
        <DialogTitle>How ranking works</DialogTitle>
        <DialogContent>
          <Typography paragraph>
            Rankings are calculated separately for each confirmed opportunity or
            lot. Each company appears once using its earliest eligible
            registration time.
          </Typography>
          <Typography paragraph>
            Earlier original eligible timestamps receive the higher position.
            Review time, later edits, and user-entered project dates do not
            replace that timestamp.
          </Typography>
          <Typography>
            Registrations with the exact same timestamp share a rank and are
            marked as tied. Tied companies at rank 1 all get the best price, and
            the next company skips a place: after a tie for 1st comes 3rd.
            {tiesOrdered &&
              " Portal settings currently let DBGI put tied companies in order with Decide tie."}{" "}
            A DBGI superuser can change this in Administration, Portal settings.
            If DBGI merges two projects, it can also set the order for that
            case.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button
            ref={explanationCloseRef}
            onClick={() => setExplanationOpen(false)}
          >
            Close
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
}
