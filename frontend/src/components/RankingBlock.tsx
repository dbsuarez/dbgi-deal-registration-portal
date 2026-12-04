import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import {
  Box,
  Button,
  Chip,
  Collapse,
  IconButton,
  Link,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import type { GridDensity } from "@mui/x-data-grid";

import type { OpportunityRanking, RankingEntry } from "../api";
import { rankLabel, formatRankingTime } from "../rankingFormat";

const CELL_PADDING: Record<GridDensity, number> = {
  compact: 0.25,
  standard: 0.75,
  comfortable: 1.5,
};

type Props = {
  ranking: OpportunityRanking;
  isAdmin: boolean;
  tiesOrdered: boolean;
  expanded: boolean;
  fontSize: string;
  density: GridDensity;
  onToggle: () => void;
  onMerge: () => void;
  onDecideTie: (entry: RankingEntry) => void;
};

// One project (an opportunity and its scope) with its own small table of ranked companies.
export default function RankingBlock({
  ranking,
  isAdmin,
  tiesOrdered,
  expanded,
  fontSize,
  density,
  onToggle,
  onMerge,
  onDecideTie,
}: Props) {
  const title = ranking.opportunity_title;
  const first = ranking.entries.filter((entry) => entry.rank === 1);
  const hasTie = ranking.entries.some((entry) => entry.is_tied);
  const own = !isAdmin ? ranking.entries[0] : undefined;
  const padding = CELL_PADDING[density];

  return (
    <Paper variant="outlined" component="section" sx={{ mb: 2, fontSize }}>
      <Stack
        direction="row"
        spacing={1}
        alignItems="center"
        sx={{
          px: 1,
          py: 1,
          bgcolor: "action.hover",
          borderLeft: 4,
          borderColor: "primary.main",
        }}
      >
        <IconButton
          size="small"
          aria-expanded={expanded}
          aria-label={`${expanded ? "Collapse" : "Expand"} ${title}, ${ranking.scope_name}`}
          onClick={onToggle}
        >
          {expanded ? <ExpandLessIcon /> : <ExpandMoreIcon />}
        </IconButton>
        <Box sx={{ flexGrow: 1, minWidth: 0 }}>
          <Typography
            component="h2"
            fontWeight={700}
            sx={{ fontSize: "1.1em", overflowWrap: "anywhere" }}
          >
            {title}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {ranking.scope_name} | {ranking.end_user_name} |{" "}
            {ranking.participant_count}{" "}
            {ranking.participant_count === 1 ? "company" : "companies"}
          </Typography>
        </Box>
        <Stack
          direction="row"
          spacing={1}
          alignItems="center"
          flexWrap="wrap"
          useFlexGap
        >
          {isAdmin && first.length > 0 && (
            <Chip
              size="small"
              variant="outlined"
              label={`${first.length > 1 ? "Tied leaders" : "Leader"}: ${first
                .map((entry) => entry.company_name)
                .join(", ")}`}
            />
          )}
          {isAdmin && tiesOrdered && hasTie && (
            <Chip size="small" color="warning" label="Tie to decide" />
          )}
          {own && (
            <Chip
              size="small"
              color="primary"
              label={`Your rank: ${rankLabel(own)} of ${ranking.participant_count}`}
            />
          )}
          {isAdmin && (
            <Button size="small" onClick={onMerge}>
              Merge
            </Button>
          )}
        </Stack>
      </Stack>
      <Collapse in={expanded} unmountOnExit>
        <Box sx={{ overflowX: "auto" }}>
          <Table
            size="small"
            aria-label={`Ranking for ${title}, ${ranking.scope_name}`}
            sx={{
              // One fixed layout, so the columns line up from one project to the next.
              tableLayout: "fixed",
              minWidth: 640,
              "& .MuiTableCell-root": { fontSize: "inherit", py: padding },
            }}
          >
            <TableHead>
              <TableRow>
                <TableCell align="right" sx={{ width: 150 }}>
                  Rank
                </TableCell>
                {isAdmin && (
                  <TableCell sx={{ width: "34%" }}>Company</TableCell>
                )}
                <TableCell sx={{ width: isAdmin ? "22%" : "40%" }}>
                  Registration
                </TableCell>
                <TableCell>Eligible since</TableCell>
                {isAdmin && tiesOrdered && (
                  <TableCell sx={{ width: 150 }}>Tie</TableCell>
                )}
              </TableRow>
            </TableHead>
            <TableBody>
              {ranking.entries.map((entry) => (
                <TableRow key={entry.registration_id}>
                  <TableCell align="right">{rankLabel(entry)}</TableCell>
                  {isAdmin && <TableCell>{entry.company_name}</TableCell>}
                  <TableCell>
                    <Link href={`/registrations/${entry.registration_id}/`}>
                      {entry.reference}
                    </Link>
                  </TableCell>
                  <TableCell>
                    {formatRankingTime(entry.original_submitted_at)}
                  </TableCell>
                  {isAdmin && tiesOrdered && (
                    <TableCell>
                      {entry.is_tied || entry.tie_decided ? (
                        <Button size="small" onClick={() => onDecideTie(entry)}>
                          {entry.is_tied ? "Decide tie" : "Change"}
                        </Button>
                      ) : null}
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      </Collapse>
    </Paper>
  );
}
