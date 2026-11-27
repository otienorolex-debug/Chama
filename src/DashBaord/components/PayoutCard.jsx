import { Button, Paper, Stack, Typography } from "@mui/material";

export default function PayoutCard({
  recipient,
  ready,
  loading,
  demoMode = false,
  onPayOut,
}) {
  return (
    <Paper
      variant="outlined"
      sx={{
        p: { xs: 2, sm: 2.5 },
        borderColor: "divider",
        borderRadius: "6px",
      }}
    >
      <Stack
        alignItems={{ xs: "flex-start", sm: "center" }}
        direction={{ xs: "column", sm: "row" }}
        spacing={2.5}
      >
        <Stack spacing={0.5} sx={{ flex: 1 }}>
          <Typography
            sx={{ fontSize: 16, fontWeight: 700, color: "text.primary" }}
          >
            Next payout
          </Typography>
          <Typography color="text.secondary" variant="body2">
            {recipient
              ? `${recipient.name} is next`
              : "Add members to set the payout order"}
          </Typography>
          {demoMode && (
            <Typography color="text.secondary" variant="caption">
              Payout processing is disabled in local demo mode.
            </Typography>
          )}
        </Stack>
        <Button
          variant="contained"
          disabled={!ready || loading || demoMode}
          onClick={onPayOut}
          sx={{ px: 2, minHeight: 40, whiteSpace: "nowrap" }}
        >
          {demoMode
            ? "Demo only"
            : loading
              ? "Processing..."
              : "Mark cycle paid out"}
        </Button>
      </Stack>
    </Paper>
  );
}
