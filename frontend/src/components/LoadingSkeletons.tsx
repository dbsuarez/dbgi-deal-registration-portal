import {
  Box,
  Container,
  Paper,
  Skeleton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
} from "@mui/material";

// Grey placeholders that copy the shape of the page while its data loads. Each one is announced to
// screen readers as "Loading" and hides its decorative blocks.

function LoadingRegion({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <Box role="status" aria-busy="true" aria-label={label}>
      {children}
    </Box>
  );
}

// A table with a header row and placeholder rows. Used in place of a spinner inside a table card.
export function TableSkeleton({
  columns = 5,
  rows = 6,
  label = "Loading",
}: {
  columns?: number;
  rows?: number;
  label?: string;
}) {
  return (
    <LoadingRegion label={label}>
      <TableContainer sx={{ minHeight: 320 }}>
        <Table>
          <TableHead>
            <TableRow>
              {Array.from({ length: columns }, (_, column) => (
                <TableCell key={column}>
                  <Skeleton variant="text" width="60%" />
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {Array.from({ length: rows }, (_, row) => (
              <TableRow key={row}>
                {Array.from({ length: columns }, (_, column) => (
                  <TableCell key={column}>
                    <Skeleton
                      variant="text"
                      width={column === 0 ? "40%" : "85%"}
                    />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </LoadingRegion>
  );
}

// A page title, a few summary tiles and a table card: the shape of most list and overview pages.
export function PageSkeleton({ label = "Loading" }: { label?: string }) {
  return (
    <Container sx={{ py: 4 }}>
      <LoadingRegion label={label}>
        <Skeleton variant="text" width={280} height={44} />
        <Skeleton variant="text" width={420} />
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={2}
          sx={{ my: 3 }}
        >
          {[0, 1, 2].map((tile) => (
            <Skeleton
              key={tile}
              variant="rounded"
              height={88}
              sx={{ flex: 1 }}
            />
          ))}
        </Stack>
        <Paper sx={{ p: 2 }}>
          <Stack spacing={1.5}>
            {Array.from({ length: 6 }, (_, row) => (
              <Skeleton key={row} variant="text" height={28} />
            ))}
          </Stack>
        </Paper>
      </LoadingRegion>
    </Container>
  );
}

// A detail page: title bar, then a two-column area of text blocks.
export function DetailSkeleton({ label = "Loading" }: { label?: string }) {
  return (
    <Container sx={{ py: 4 }}>
      <LoadingRegion label={label}>
        <Skeleton variant="text" width={200} />
        <Skeleton variant="text" width={360} height={44} />
        <Stack direction="row" spacing={1} sx={{ my: 2 }}>
          <Skeleton variant="rounded" width={90} height={28} />
          <Skeleton variant="rounded" width={110} height={28} />
        </Stack>
        <Stack direction={{ xs: "column", md: "row" }} spacing={3}>
          <Paper sx={{ p: 3, flex: 2 }}>
            <Stack spacing={1.5}>
              {Array.from({ length: 8 }, (_, row) => (
                <Skeleton
                  key={row}
                  variant="text"
                  width={row % 3 === 2 ? "60%" : "100%"}
                />
              ))}
            </Stack>
          </Paper>
          <Paper sx={{ p: 3, flex: 1 }}>
            <Stack spacing={1.5}>
              {Array.from({ length: 5 }, (_, row) => (
                <Skeleton key={row} variant="text" />
              ))}
            </Stack>
          </Paper>
        </Stack>
      </LoadingRegion>
    </Container>
  );
}
