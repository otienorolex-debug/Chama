import { Box, Button, Paper, Stack, Typography } from "@mui/material";

export default function PayoutCard({
  recipient,
  ready,
  loading,
  cycle,
  amount,
  onPayOut,
}) {
  return (
    <Paper
      variant="outlined"
      sx={{
        mt: 2.5,
        p: { xs: 2.5, md: 3.5 },
        minHeight: 190,
        overflow: "hidden",
        position: "relative",
        border: 0,
        borderRadius: "12px",
        color: "#fff",
        background:
          "linear-gradient(112deg, #176b65 0%, #216f67 56%, #1d625d 100%)",
        "&::after": {
          content: '""',
          position: "absolute",
          width: 290,
          height: 290,
          borderRadius: "50%",
          right: "15%",
          top: -110,
          border: "1px solid rgba(255,255,255,0.08)",
          boxShadow:
            "0 0 0 28px rgba(255,255,255,0.025), 0 0 0 58px rgba(255,255,255,0.02)",
          pointerEvents: "none",
        },
      }}
    >
      <Stack
        alignItems={{ xs: "flex-start", sm: "center" }}
        direction={{ xs: "column", sm: "row" }}
        justifyContent="space-between"
        spacing={2}
        sx={{ position: "relative", zIndex: 1, minHeight: 125 }}
      >
        <div>
          <Typography
            sx={{
              fontSize: 9,
              fontWeight: 800,
              letterSpacing: "1.8px",
              color: "rgba(255,255,255,0.68)",
            }}
          >
            CYCLE {cycle} · NEXT IN LINE
          </Typography>
          <Typography
            sx={{
              mt: 1.2,
              fontSize: 23,
              fontWeight: 730,
              letterSpacing: "-0.5px",
            }}
          >
            {recipient
              ? `${recipient.name} is up next`
              : "Add members to set the payout order"}
          </Typography>
          <Typography
            sx={{ mt: 0.6, fontSize: 12, color: "rgba(255,255,255,0.68)" }}
          >
            {ready
              ? "All contributions are confirmed for this cycle."
              : "Payout unlocks when all members have contributed."}
          </Typography>
        </div>
        <Stack alignItems={{ xs: "flex-start", sm: "flex-end" }} spacing={1.5}>
          <Box>
            <Typography
              sx={{
                fontSize: 9,
                letterSpacing: "1.4px",
                color: "rgba(255,255,255,0.62)",
              }}
            >
              THIS CYCLE&apos;S POT
            </Typography>
            <Typography sx={{ mt: 0.2, fontSize: 25, fontWeight: 760 }}>
              KES {Number(amount || 0).toLocaleString()}
            </Typography>
          </Box>
          <Button
            variant="contained"
            disabled={!ready || loading}
            onClick={onPayOut}
            sx={{
              bgcolor: "#fff",
              color: "#1d6862",
              px: 2,
              fontSize: 12,
              fontWeight: 700,
              "&:hover": { bgcolor: "#eef6f3" },
            }}
          >
            {loading ? "Processing..." : "Mark cycle paid out"}
          </Button>
        </Stack>
      </Stack>
    </Paper>
  );
}
