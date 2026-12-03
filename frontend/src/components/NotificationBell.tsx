import { Badge, Button, IconButton, Snackbar, Tooltip } from "@mui/material";
import NotificationsOutlinedIcon from "@mui/icons-material/NotificationsOutlined";
import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";

import { getNotifications } from "../api";

const CHECK_EVERY_MS = 60_000;

// The Notifications button in the top bar. It shows how many notifications are unread, checks for new
// ones every minute and whenever the person comes back to the tab, shows a message when a new one
// arrives, and puts the count in the browser tab title.
export default function NotificationBell() {
  const location = useLocation();
  const [unread, setUnread] = useState(0);
  const [toast, setToast] = useState("");
  const known = useRef<number | null>(null);
  const baseTitle = useRef(document.title);

  const check = useCallback((signal?: AbortSignal) => {
    getNotifications(0, 1, signal)
      .then((page) => {
        const count = page.unread_count;
        const before = known.current;
        known.current = count;
        setUnread(count);
        // Say so only when the count goes up while the person is using the portal, not on first load.
        if (before !== null && count > before) {
          const added = count - before;
          setToast(
            added === 1
              ? "You have a new notification."
              : `You have ${added} new notifications.`,
          );
        }
      })
      .catch(() => {
        // A missed check is not worth interrupting anyone; the next one will catch up.
      });
  }, []);

  // Check after every page change (reading a notification changes the count), and then every minute.
  useEffect(() => {
    const controller = new AbortController();
    check(controller.signal);
    return () => controller.abort();
  }, [check, location.pathname]);

  useEffect(() => {
    const checkIfVisible = () => {
      if (document.visibilityState === "visible") check();
    };
    const timer = window.setInterval(checkIfVisible, CHECK_EVERY_MS);
    document.addEventListener("visibilitychange", checkIfVisible);
    window.addEventListener("focus", checkIfVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", checkIfVisible);
      window.removeEventListener("focus", checkIfVisible);
    };
  }, [check]);

  useEffect(() => {
    const base = baseTitle.current;
    document.title = unread > 0 ? `(${unread}) ${base}` : base;
    return () => {
      document.title = base;
    };
  }, [unread]);

  return (
    <>
      <Tooltip
        title={
          unread > 0 ? `Notifications (${unread} unread)` : "Notifications"
        }
      >
        <IconButton
          color="inherit"
          component="a"
          href="/notifications/"
          aria-label={
            unread > 0 ? `Notifications, ${unread} unread` : "Notifications"
          }
        >
          <Badge badgeContent={unread} color="error" max={99}>
            <NotificationsOutlinedIcon />
          </Badge>
        </IconButton>
      </Tooltip>
      <Snackbar
        open={toast !== ""}
        autoHideDuration={8000}
        onClose={(_event, reason) => {
          if (reason !== "clickaway") setToast("");
        }}
        message={toast}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        action={
          <Button
            color="inherit"
            size="small"
            href="/notifications/"
            onClick={() => setToast("")}
          >
            View
          </Button>
        }
      />
    </>
  );
}
