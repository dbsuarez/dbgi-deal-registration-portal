import { Box, Chip, Stack, Typography } from "@mui/material";

import { getStatusColor } from "../status";

// The project status labels as the server writes them, mapped to the status keys the chips use.
const PROJECT_STATUS_KEYS: Record<string, string> = {
  upcoming: "upcoming",
  active: "active",
  "on hold": "on_hold",
  won: "won",
  lost: "lost",
  cancelled: "cancelled",
};

// A tie message names the projects that scored the same. Newer messages put one project on each line;
// messages made a little earlier joined them with semicolons. Both come out as a list.
function parseTie(factor: string): { lead: string; projects: string[] } | null {
  const lines = factor.split("\n");
  if (lines.length > 1) {
    return { lead: lines[0], projects: lines.slice(1) };
  }
  const joined = /^(.+scored identically.+automatically:)\s+(.+)$/.exec(factor);
  if (!joined) return null;
  const projects = joined[2]
    .replace(/\.$/, "")
    .split("; ")
    .filter((project) => project.trim() !== "");
  return { lead: joined[1], projects };
}

function ProjectLine({ line }: { line: string }) {
  const match = /^(.*) \(([^()]+)\)\.?$/.exec(line);
  if (!match) {
    return <Typography variant="body2">{line}</Typography>;
  }
  const [, name, status] = match;
  const key = PROJECT_STATUS_KEYS[status.toLowerCase()] ?? status;
  return (
    <Stack
      direction="row"
      spacing={1}
      alignItems="center"
      flexWrap="wrap"
      useFlexGap
    >
      <Typography variant="body2" fontWeight={600}>
        {name}
      </Typography>
      <Chip
        size="small"
        label={status}
        color={getStatusColor("project", key)}
      />
    </Stack>
  );
}

// One line of "why", for the matching suggestion. A tie shows each project on its own line with its status.
export default function MatchFactor({ factor }: { factor: string }) {
  const tie = parseTie(factor);
  if (!tie) return <Typography variant="body2">{factor}</Typography>;
  return (
    <Box>
      <Typography variant="body2">{tie.lead}</Typography>
      <Box component="ul" sx={{ m: 0, mt: 0.5, pl: 3 }}>
        {tie.projects.map((project) => (
          <li key={project}>
            <ProjectLine line={project} />
          </li>
        ))}
      </Box>
    </Box>
  );
}
