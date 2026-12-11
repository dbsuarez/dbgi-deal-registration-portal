import {
  Alert,
  AppBar,
  Box,
  Badge,
  Button,
  IconButton,
  Stack,
  Toolbar,
  Tooltip,
  Typography,
} from "@mui/material";
import FactCheckOutlinedIcon from "@mui/icons-material/FactCheckOutlined";
import LeaderboardOutlinedIcon from "@mui/icons-material/LeaderboardOutlined";
import { lazy, Suspense, useEffect, useState } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";

import { getSession, logoutSession, type Session } from "./api";
import { SessionContext } from "./session";
import { PageSkeleton } from "./components/LoadingSkeletons";
import AccountMenu from "./components/AccountMenu";
import NotificationBell from "./components/NotificationBell";

const RegistrationListPage = lazy(() => import("./pages/RegistrationListPage"));
const RegistrationDetailPage = lazy(
  () => import("./pages/RegistrationDetailPage"),
);
const RegistrationFormPage = lazy(() => import("./pages/RegistrationFormPage"));
const OpportunityRankingsPage = lazy(
  () => import("./pages/OpportunityRankingsPage"),
);
const NotFoundPage = lazy(() => import("./pages/NotFoundPage"));
const NotificationsPage = lazy(() => import("./pages/NotificationsPage"));
const HelpPage = lazy(() => import("./pages/HelpPage"));
const OwnerApprovalsPage = lazy(() => import("./pages/OwnerApprovalsPage"));
const OwnerOverviewPage = lazy(() => import("./pages/OwnerOverviewPage"));
const SentEmailsPage = lazy(() => import("./pages/SentEmailsPage"));

function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [sessionError, setSessionError] = useState("");
  const [sessionAttempt, setSessionAttempt] = useState(0);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const isStandaloneHelp =
    window.location.pathname === "/help/" &&
    new URLSearchParams(window.location.search).get("standalone") === "1";

  useEffect(() => {
    const controller = new AbortController();
    getSession(controller.signal)
      .then(setSession)
      .catch((reason: Error) => {
        if (reason.name === "AbortError") return;
        setSessionError(
          reason.message || "The portal could not reach the server.",
        );
      });
    return () => controller.abort();
  }, [sessionAttempt]);

  if (sessionError && !session) {
    return (
      <Box sx={{ display: "grid", minHeight: "100vh", placeItems: "center" }}>
        <Stack spacing={2} alignItems="center" sx={{ maxWidth: 480, px: 3 }}>
          <Alert severity="error">{sessionError}</Alert>
          <Button
            variant="contained"
            onClick={() => {
              setSessionError("");
              setSessionAttempt((attempt) => attempt + 1);
            }}
          >
            Try again
          </Button>
        </Stack>
      </Box>
    );
  }

  if (!session) {
    return <PageSkeleton label="Loading portal" />;
  }

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logoutSession(session.csrf_token);
      window.location.assign("/accounts/login/");
    } catch {
      setIsLoggingOut(false);
    }
  };

  const ownerApprovalsLabel =
    session.is_owner && session.owner_waiting_count
      ? `Owner approvals (${session.owner_waiting_count})`
      : "Owner approvals";

  return (
    <SessionContext.Provider value={session}>
      <BrowserRouter>
        <Box
          sx={{ display: "flex", minHeight: "100vh", flexDirection: "column" }}
        >
          {!isStandaloneHelp && (
            <AppBar position="static">
              <Toolbar>
                <Typography
                  variant="h6"
                  component="a"
                  href="/"
                  color="inherit"
                  sx={{ flexGrow: 1 }}
                >
                  DBGI Project Registration
                </Typography>
                {session.is_owner && (
                  <Button color="inherit" href="/">
                    Overview
                  </Button>
                )}
                <Tooltip title="Rankings">
                  <IconButton
                    color="inherit"
                    component="a"
                    href="/rankings/"
                    aria-label="Rankings"
                  >
                    <LeaderboardOutlinedIcon />
                  </IconButton>
                </Tooltip>
                {(session.is_owner || session.is_superuser) && (
                  <Tooltip title={ownerApprovalsLabel}>
                    <IconButton
                      color="inherit"
                      component="a"
                      href="/owner-approvals/"
                      aria-label={ownerApprovalsLabel}
                    >
                      <Badge
                        badgeContent={
                          session.is_owner ? session.owner_waiting_count : 0
                        }
                        color="error"
                        max={99}
                      >
                        <FactCheckOutlinedIcon />
                      </Badge>
                    </IconButton>
                  </Tooltip>
                )}
                <NotificationBell />
                <AccountMenu
                  session={session}
                  isLoggingOut={isLoggingOut}
                  onLogout={handleLogout}
                />
              </Toolbar>
            </AppBar>
          )}
          <Box component="main" sx={{ flexGrow: 1 }}>
            <Suspense fallback={<PageSkeleton label="Loading page" />}>
              <Routes>
                {/* The owner's home is his Overview; the full deal list is always at /deals/. */}
                <Route
                  path="/"
                  element={
                    session.is_owner ? (
                      <OwnerOverviewPage />
                    ) : (
                      <RegistrationListPage />
                    )
                  }
                />
                <Route path="/deals/" element={<RegistrationListPage />} />
                <Route
                  path="/registrations/new/"
                  element={<RegistrationFormPage />}
                />
                <Route
                  path="/registrations/:id/"
                  element={<RegistrationDetailPage />}
                />
                <Route
                  path="/registrations/:id/edit/"
                  element={<RegistrationFormPage />}
                />
                <Route
                  path="/rankings/"
                  element={<OpportunityRankingsPage />}
                />
                <Route path="/notifications/" element={<NotificationsPage />} />
                <Route path="/help/" element={<HelpPage />} />
                <Route
                  path="/owner-approvals/"
                  element={<OwnerApprovalsPage />}
                />
                <Route path="/sent-emails/" element={<SentEmailsPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </Suspense>
          </Box>
          {!isStandaloneHelp && (
            <Box
              component="footer"
              sx={{ px: 3, py: 1.5, textAlign: "center" }}
            >
              <Typography variant="caption" color="text.secondary">
                Build: {__BUILD_TIME__}
              </Typography>
            </Box>
          )}
        </Box>
      </BrowserRouter>
    </SessionContext.Provider>
  );
}

export default App;
