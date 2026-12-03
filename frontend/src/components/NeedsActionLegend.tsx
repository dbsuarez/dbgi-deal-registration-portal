import { Box, Paper, Stack, Typography } from "@mui/material";

import { AttentionDot } from "./NeedsAttention";
import { NEEDS_ACTION_REASONS } from "./needsActionReasons";

// Explains the icons in the Needs action column. It sits above the deal table for DBGI admins.
export default function NeedsActionLegend() {
  return (
    <Paper
      variant="outlined"
      component="section"
      aria-label="Needs action legend"
      sx={{ px: 2, py: 1, mb: 1.5 }}
    >
      <Stack
        direction="row"
        useFlexGap
        flexWrap="wrap"
        alignItems="center"
        sx={{ columnGap: 2.5, rowGap: 0.75 }}
      >
        <Stack direction="row" spacing={0.75} alignItems="center">
          <AttentionDot />
          <Typography variant="body2" fontWeight={700}>
            Needs action
          </Typography>
        </Stack>
        {NEEDS_ACTION_REASONS.map(({ label, Icon, meaning }) => (
          <Stack
            key={label}
            direction="row"
            spacing={0.5}
            alignItems="center"
            title={meaning}
          >
            <Icon fontSize="small" color="error" aria-hidden="true" />
            <Typography variant="body2">{label}</Typography>
          </Stack>
        ))}
        <Box sx={{ flexBasis: "100%" }}>
          <Typography variant="caption" color="text.secondary">
            Rows with a red tint have something waiting. Hover an icon in the
            table for what it means, or open the deal to act on it.
          </Typography>
        </Box>
      </Stack>
    </Paper>
  );
}
