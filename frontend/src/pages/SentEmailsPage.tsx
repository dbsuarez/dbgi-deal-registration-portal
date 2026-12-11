import {
  Alert,
  Breadcrumbs,
  Chip,
  Container,
  Dialog,
  DialogContent,
  DialogTitle,
  Link,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import { useEffect, useState } from "react";

import { getSentEmails, type SentEmail, type SentEmailPage } from "../api";
import { TableSkeleton } from "../components/LoadingSkeletons";

function formatTimestamp(value: string) {
  return new Date(value).toLocaleString("sv-SE", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// What the email's delivery looks like to a reader: made-up addresses never reach a real inbox.
function statusChip(email: SentEmail) {
  if (email.status === "failed")
    return <Chip size="small" color="error" label="Failed" />;
  if (email.status === "skipped")
    return <Chip size="small" label="Not sent: no address" />;
  if (!email.is_real_address)
    return <Chip size="small" variant="outlined" label="Shown here only" />;
  return (
    <Chip
      size="small"
      color={email.status === "sent" ? "success" : "default"}
      label={email.status_label}
    />
  );
}

export default function SentEmailsPage() {
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");
  const [data, setData] = useState<SentEmailPage | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState<SentEmail | null>(null);

  // Wait for a pause in typing before asking the server.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (searchText.trim() === search) return;
      setLoading(true);
      setPage(0);
      setSearch(searchText.trim());
    }, 350);
    return () => window.clearTimeout(timer);
  }, [searchText, search]);

  useEffect(() => {
    const controller = new AbortController();
    getSentEmails(page, pageSize, search, controller.signal)
      .then((result) => {
        setData(result);
        setError("");
      })
      .catch((reason: Error) => {
        if (reason.name !== "AbortError") setError(reason.message);
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [page, pageSize, search]);

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Breadcrumbs aria-label="Breadcrumb" sx={{ mb: 2 }}>
        <Link href="/">Registrations</Link>
        <Typography color="text.primary">Sent emails</Typography>
      </Breadcrumbs>
      <Typography variant="h1" gutterBottom>
        Sent emails
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>
        Every email the portal prepared for anyone, with the text the person
        receives. An email to a made-up address (for example @example.com) is
        shown here only and never reaches a real inbox.
      </Typography>
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      <Stack direction="row" sx={{ mb: 2 }}>
        <TextField
          size="small"
          label="Search"
          placeholder="Company, account, address, subject or deal number"
          value={searchText}
          onChange={(event) => setSearchText(event.target.value)}
          sx={{ width: { xs: "100%", sm: 460 } }}
        />
      </Stack>
      <Paper>
        {loading ? (
          <TableSkeleton columns={5} label="Loading sent emails" />
        ) : (
          <TableContainer sx={{ minHeight: 320 }}>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Date and time</TableCell>
                  <TableCell>To</TableCell>
                  <TableCell>Subject</TableCell>
                  <TableCell>Deal</TableCell>
                  <TableCell>Status</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(data?.items ?? []).map((email) => (
                  <TableRow
                    key={email.id}
                    hover
                    tabIndex={0}
                    onClick={() => setOpen(email)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") setOpen(email);
                    }}
                    sx={{ cursor: "pointer" }}
                  >
                    <TableCell sx={{ whiteSpace: "nowrap" }}>
                      {formatTimestamp(email.created_at)}
                    </TableCell>
                    <TableCell>
                      <Typography>{email.recipient_name}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        {email.company_name}
                        {email.email_address ? `, ${email.email_address}` : ""}
                      </Typography>
                    </TableCell>
                    <TableCell>{email.subject}</TableCell>
                    <TableCell>{email.registration_reference}</TableCell>
                    <TableCell>{statusChip(email)}</TableCell>
                  </TableRow>
                ))}
                {!data?.items.length && (
                  <TableRow>
                    <TableCell colSpan={5} align="center" sx={{ height: 240 }}>
                      No emails found.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        )}
        <TablePagination
          component="div"
          count={data?.total ?? 0}
          page={page}
          rowsPerPage={pageSize}
          onPageChange={(_, nextPage) => {
            setLoading(true);
            setPage(nextPage);
          }}
          onRowsPerPageChange={(event) => {
            setLoading(true);
            setPageSize(Number(event.target.value));
            setPage(0);
          }}
          rowsPerPageOptions={[10, 25, 50]}
        />
      </Paper>
      <Dialog
        open={open !== null}
        onClose={() => setOpen(null)}
        fullWidth
        maxWidth="md"
      >
        <DialogTitle>{open?.subject}</DialogTitle>
        <DialogContent>
          {open && (
            <Stack spacing={1.5}>
              <Typography variant="body2" color="text.secondary">
                To: {open.recipient_name} ({open.company_name})
                {open.email_address ? `, ${open.email_address}` : ""}
                <br />
                Sent: {formatTimestamp(open.created_at)}, deal{" "}
                <Link href={`/registrations/${open.registration_id}/`}>
                  {open.registration_reference}
                </Link>
              </Typography>
              {open.error && <Alert severity="error">{open.error}</Alert>}
              <Typography
                component="pre"
                sx={{ whiteSpace: "pre-wrap", fontFamily: "inherit", m: 0 }}
              >
                {open.body}
              </Typography>
            </Stack>
          )}
        </DialogContent>
      </Dialog>
    </Container>
  );
}
