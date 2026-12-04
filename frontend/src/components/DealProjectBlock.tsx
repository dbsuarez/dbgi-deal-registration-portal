import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import {
  Box,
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
  Tooltip,
  Typography,
} from "@mui/material";
import type { GridDensity } from "@mui/x-data-grid";

import type { RegistrationGroup } from "../api";
import { getStatusColor } from "../status";
import { AttentionDot } from "./NeedsAttention";
import { NEEDS_ACTION_REASONS } from "./needsActionReasons";
import { needsActionRowSx } from "./needsAttentionStyles";

const CELL_PADDING: Record<GridDensity, number> = {
  compact: 0.25,
  standard: 0.75,
  comfortable: 1.5,
};

const moneyCell = {
  textAlign: "right" as const,
  fontVariantNumeric: "tabular-nums",
};

type Props = {
  group: RegistrationGroup;
  expanded: boolean;
  fontSize: string;
  density: GridDensity;
  onToggle: () => void;
};

// One project and every deal registered under it, in its own small table. Deals that are not linked
// to a project yet are shown together in one block.
export default function DealProjectBlock({
  group,
  expanded,
  fontSize,
  density,
  onToggle,
}: Props) {
  const title = group.project_name ?? "Not linked to a project yet";
  const padding = CELL_PADDING[density];
  const total = group.items.reduce(
    (sum, item) => sum + Number(item.total_requested_value),
    0,
  );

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
          borderColor: group.opportunity_id ? "primary.main" : "grey.500",
        }}
      >
        <IconButton
          size="small"
          aria-expanded={expanded}
          aria-label={`${expanded ? "Collapse" : "Expand"} ${title}`}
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
            {[
              group.end_user_name,
              `${group.items.length} ${group.items.length === 1 ? "deal" : "deals"}`,
              `Bid total ${total.toLocaleString("en-PH", { minimumFractionDigits: 2 })}`,
            ]
              .filter(Boolean)
              .join(" | ")}
          </Typography>
        </Box>
        <Stack
          direction="row"
          spacing={1}
          alignItems="center"
          flexWrap="wrap"
          useFlexGap
        >
          {group.project_status_label && (
            <Chip
              size="small"
              label={group.project_status_label}
              color={getStatusColor("project", group.project_status)}
            />
          )}
          {group.won_by_company_name && (
            <Chip
              size="small"
              variant="outlined"
              label={`Won by ${group.won_by_company_name}`}
            />
          )}
          {group.needs_action_count > 0 && (
            <Stack
              direction="row"
              spacing={0.75}
              alignItems="center"
              role="status"
            >
              <AttentionDot />
              <Typography variant="body2" color="error" fontWeight={700}>
                {group.needs_action_count} need action
              </Typography>
            </Stack>
          )}
        </Stack>
      </Stack>
      <Collapse in={expanded} unmountOnExit>
        {/* On a narrow window the table scrolls sideways instead of squeezing the text columns. */}
        <Box sx={{ overflowX: "auto" }}>
          <Table
            size="small"
            aria-label={`Deals for ${title}`}
            sx={{
              // One fixed layout, so the columns line up from one project to the next.
              tableLayout: "fixed",
              minWidth: 1100,
              "& .MuiTableCell-root": { fontSize: "inherit", py: padding },
            }}
          >
            <TableHead>
              <TableRow>
                <TableCell sx={{ width: 130 }}>Needs action</TableCell>
                <TableCell sx={{ width: 120 }}>Reference</TableCell>
                <TableCell sx={{ width: "15%" }}>Company</TableCell>
                <TableCell sx={{ width: "24%" }}>Deal</TableCell>
                <TableCell sx={{ width: 130 }}>Registration</TableCell>
                <TableCell sx={{ width: 120 }}>Price</TableCell>
                <TableCell sx={{ ...moneyCell, width: 125 }}>
                  Bid total
                </TableCell>
                <TableCell sx={{ width: 105 }}>Bid date</TableCell>
                <TableCell sx={{ ...moneyCell, width: 60 }}>Age</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {group.items.map((deal) => (
                <TableRow
                  key={deal.id}
                  sx={deal.needs_action?.length ? needsActionRowSx : undefined}
                >
                  <TableCell>
                    <Stack
                      direction="row"
                      flexWrap="wrap"
                      useFlexGap
                      spacing={0.5}
                      alignItems="center"
                    >
                      {NEEDS_ACTION_REASONS.filter(({ label }) =>
                        deal.needs_action?.includes(label),
                      ).map(({ label, Icon, meaning }) => (
                        <Tooltip key={label} title={`${label}: ${meaning}`}>
                          <Icon
                            fontSize="small"
                            color="error"
                            titleAccess={label}
                          />
                        </Tooltip>
                      ))}
                    </Stack>
                  </TableCell>
                  <TableCell>
                    <Link href={`/registrations/${deal.id}/`}>
                      {deal.reference}
                    </Link>
                  </TableCell>
                  <TableCell sx={{ overflowWrap: "break-word" }}>
                    {deal.company_name}
                  </TableCell>
                  <TableCell sx={{ overflowWrap: "break-word" }}>
                    {deal.project_title}
                    {!group.opportunity_id && (
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        display="block"
                      >
                        {deal.end_user_name}
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      label={deal.status_label}
                      color={getStatusColor("registration", deal.status)}
                      sx={{ fontSize: "inherit" }}
                    />
                  </TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      label={deal.price_status_label}
                      color={getStatusColor("price", deal.price_status)}
                      sx={{ fontSize: "inherit" }}
                    />
                  </TableCell>
                  <TableCell sx={moneyCell}>
                    {Number(deal.total_requested_value).toLocaleString(
                      "en-PH",
                      {
                        minimumFractionDigits: 2,
                      },
                    )}
                  </TableCell>
                  <TableCell>{deal.bid_date}</TableCell>
                  <TableCell sx={moneyCell}>{deal.age_days}d</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      </Collapse>
    </Paper>
  );
}
