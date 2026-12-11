import {
  Avatar,
  Divider,
  IconButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Tooltip,
  Typography,
} from "@mui/material";
import AdminPanelSettingsOutlinedIcon from "@mui/icons-material/AdminPanelSettingsOutlined";
import HelpOutlineIcon from "@mui/icons-material/HelpOutline";
import MarkEmailReadOutlinedIcon from "@mui/icons-material/MarkEmailReadOutlined";
import LogoutIcon from "@mui/icons-material/Logout";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import { useState } from "react";

import type { Session } from "../api";

function initials(session: Session) {
  const words = (session.display_name || session.username)
    .split(/\s+/)
    .filter(Boolean);
  const letters =
    words.length > 1
      ? `${words[0][0]}${words[words.length - 1][0]}`
      : (words[0] ?? "?").slice(0, 2);
  return letters.toUpperCase();
}

function roleLabel(session: Session) {
  if (session.is_owner && session.is_superuser) return "Owner and superadmin";
  if (session.is_owner) return "Owner";
  if (session.is_superuser) return "Superadmin";
  if (session.is_dbgi_admin) return "DBGI admin";
  return "Partner";
}

type Props = {
  session: Session;
  isLoggingOut: boolean;
  onLogout: () => void;
};

// The person's avatar in the top bar. Everything about the account lives in its menu: who they are,
// Help, Administration (DBGI admins other than the owner) and Log out.
export default function AccountMenu({
  session,
  isLoggingOut,
  onLogout,
}: Props) {
  const [anchor, setAnchor] = useState<null | HTMLElement>(null);
  const close = () => setAnchor(null);

  const openHelpWindow = () => {
    close();
    window.open(
      "/help/?standalone=1",
      "dbgi-help-guide",
      "popup=yes,width=900,height=900,resizable=yes,scrollbars=yes",
    );
  };

  return (
    <>
      <Tooltip title={session.display_name}>
        <IconButton
          color="inherit"
          aria-label="Account menu"
          aria-controls={anchor ? "account-menu" : undefined}
          aria-expanded={anchor ? "true" : undefined}
          aria-haspopup="menu"
          onClick={(event) => setAnchor(event.currentTarget)}
          sx={{ ml: 0.5 }}
        >
          <Avatar
            sx={{
              width: 34,
              height: 34,
              fontSize: 14,
              fontWeight: 700,
              bgcolor: "common.white",
              color: "primary.main",
            }}
          >
            {initials(session)}
          </Avatar>
        </IconButton>
      </Tooltip>
      <Menu
        id="account-menu"
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={close}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        MenuListProps={{ "aria-label": "Account" }}
      >
        <li role="presentation" style={{ padding: "8px 16px", maxWidth: 300 }}>
          <Typography fontWeight={700}>{session.display_name}</Typography>
          <Typography variant="body2" color="text.secondary">
            {roleLabel(session)}
          </Typography>
          {session.email && (
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ overflowWrap: "anywhere" }}
            >
              {session.email}
            </Typography>
          )}
        </li>
        <Divider component="li" />
        <MenuItem component="a" href="/help/" onClick={close}>
          <ListItemIcon>
            <HelpOutlineIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Open Help here</ListItemText>
        </MenuItem>
        <MenuItem
          component="a"
          href="/help/"
          target="_blank"
          rel="noopener noreferrer"
          onClick={close}
        >
          <ListItemIcon>
            <OpenInNewIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Open Help in a new tab</ListItemText>
        </MenuItem>
        <MenuItem onClick={openHelpWindow}>
          <ListItemIcon>
            <OpenInNewIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Open Help in a new window</ListItemText>
        </MenuItem>
        {session.is_dbgi_admin && (
          <MenuItem component="a" href="/sent-emails/" onClick={close}>
            <ListItemIcon>
              <MarkEmailReadOutlinedIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>Sent emails</ListItemText>
          </MenuItem>
        )}
        {/* The owner only approves prices in the portal; Django Admin is not for them. */}
        {session.is_dbgi_admin && !session.is_owner && (
          <MenuItem component="a" href="/admin/" onClick={close}>
            <ListItemIcon>
              <AdminPanelSettingsOutlinedIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>Administration</ListItemText>
          </MenuItem>
        )}
        <Divider component="li" />
        <MenuItem
          disabled={isLoggingOut}
          onClick={() => {
            close();
            onLogout();
          }}
        >
          <ListItemIcon>
            <LogoutIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>
            {isLoggingOut ? "Logging out..." : "Log out"}
          </ListItemText>
        </MenuItem>
      </Menu>
    </>
  );
}
