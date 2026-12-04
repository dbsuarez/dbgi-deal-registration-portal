import { Box } from "@mui/material";
import type { ReactNode } from "react";

// A new value in a list of changes: bold with a soft highlight, so the eye lands on what is different.
export function NewValue({ children }: { children: ReactNode }) {
  return (
    <Box
      component="span"
      sx={{
        fontWeight: 700,
        bgcolor: "rgba(255, 193, 7, 0.35)",
        px: 0.5,
        borderRadius: 0.5,
      }}
    >
      {children}
    </Box>
  );
}

// An old value: crossed out and quiet.
export function OldValue({ children }: { children: ReactNode }) {
  return (
    <Box
      component="span"
      sx={{ textDecoration: "line-through", color: "text.secondary" }}
    >
      {children}
    </Box>
  );
}
