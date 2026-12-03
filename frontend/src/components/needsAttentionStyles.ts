import { keyframes } from "@mui/system";

const flash = keyframes`
  0% { background-color: rgba(211, 47, 47, 0.28); }
  100% { background-color: rgba(211, 47, 47, 0.08); }
`;

// Style for a table row that needs action: a light red tint, flashing once when the page opens.
export const needsActionRowSx = {
  bgcolor: "rgba(211, 47, 47, 0.08)",
  animation: `${flash} 1.6s ease-out 2`,
  "@media (prefers-reduced-motion: reduce)": { animation: "none" },
  scrollMarginTop: 96,
};
