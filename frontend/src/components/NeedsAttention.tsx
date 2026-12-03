import { Box } from "@mui/material";

// A red dot that marks something waiting for the person to act on. It always comes with words next to
// it (colour alone is not enough), so the dot itself is hidden from screen readers.
export function AttentionDot({ size = 10 }: { size?: number }) {
  return (
    <Box
      component="span"
      aria-hidden="true"
      sx={{
        display: "inline-block",
        width: size,
        height: size,
        borderRadius: "50%",
        bgcolor: "error.main",
        flexShrink: 0,
      }}
    />
  );
}
