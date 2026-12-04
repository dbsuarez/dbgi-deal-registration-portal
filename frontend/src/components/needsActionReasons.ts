import AutorenewOutlinedIcon from "@mui/icons-material/AutorenewOutlined";
import BlockOutlinedIcon from "@mui/icons-material/BlockOutlined";
import EditNoteOutlinedIcon from "@mui/icons-material/EditNoteOutlined";
import EmojiEventsOutlinedIcon from "@mui/icons-material/EmojiEventsOutlined";
import PlaylistAddOutlinedIcon from "@mui/icons-material/PlaylistAddOutlined";
import RateReviewOutlinedIcon from "@mui/icons-material/RateReviewOutlined";
import ReplayOutlinedIcon from "@mui/icons-material/ReplayOutlined";
import SellOutlinedIcon from "@mui/icons-material/SellOutlined";
import WorkspacePremiumOutlinedIcon from "@mui/icons-material/WorkspacePremiumOutlined";

// What can wait for a DBGI admin on a deal, most urgent first. The labels match the server's
// (`_attention_rules` in registrations/api.py); `meaning` is the plain explanation in the legend.
export const NEEDS_ACTION_REASONS = [
  {
    label: "Review registration",
    Icon: RateReviewOutlinedIcon,
    meaning: "The registration is waiting for review",
  },
  {
    label: "Review after edit",
    Icon: EditNoteOutlinedIcon,
    meaning: "The company changed a confirmed deal, check it again",
  },
  {
    label: "Add product to catalog",
    Icon: PlaylistAddOutlinedIcon,
    meaning: "A product is not in the catalog yet, add it or say you cannot supply it",
  },
  {
    label: "Close this deal",
    Icon: BlockOutlinedIcon,
    meaning: "Another company won the project, so cancel this deal",
  },
  {
    label: "Issue certificates",
    Icon: WorkspacePremiumOutlinedIcon,
    meaning: "The win is confirmed, issue the certificates",
  },
  {
    label: "Decide outcome report",
    Icon: EmojiEventsOutlinedIcon,
    meaning: "A company reported Won, Lost or Cancelled",
  },
  {
    label: "Decide price",
    Icon: SellOutlinedIcon,
    meaning: "A price is waiting for a decision",
  },
  {
    label: "Decide renewal",
    Icon: AutorenewOutlinedIcon,
    meaning: "A company asked to renew an approved price",
  },
  {
    label: "Decide repeat order",
    Icon: ReplayOutlinedIcon,
    meaning: "A company asked to use its price again",
  },
] as const;
