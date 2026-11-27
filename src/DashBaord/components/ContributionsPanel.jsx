import {
  Alert,
  Box,
  Chip,
  Divider,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import { formatAmount } from "../formatAmount";

const formatDate = (timestamp, transTime) => {
  if (timestamp?.toDate) return timestamp.toDate().toLocaleString();
  if (timestamp instanceof Date) return timestamp.toLocaleString();
  if (/^\d{14}$/.test(transTime ?? "")) {
    const [year, month, day, hour, minute, second] = [
      transTime.slice(0, 4),
      transTime.slice(4, 6),
      transTime.slice(6, 8),
      transTime.slice(8, 10),
      transTime.slice(10, 12),
      transTime.slice(12, 14),
    ].map(Number);
    return new Date(
      year,
      month - 1,
      day,
      hour,
      minute,
      second,
    ).toLocaleString();
  }
  if (transTime) return transTime;
  return "Date unavailable";
};

function PaymentRow({ payment, showMember }) {
  const memberName =
    payment.memberName || (showMember ? "Unmatched member" : "Your payment");

  return (
    <Stack
      alignItems={{ xs: "flex-start", sm: "center" }}
      direction={{ xs: "column", sm: "row" }}
      justifyContent="space-between"
      spacing={1}
      sx={{ py: 1.5, gap: 1 }}
    >
      <Stack spacing={0.25}>
        <Typography fontWeight={600}>{memberName}</Typography>
        <Typography variant="body2" color="text.secondary">
          Phone {payment.phoneNumber || "Not provided"} · Ref{" "}
          {payment.reference || "Not provided"}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Receipt {payment.receipt || payment.id} ·{" "}
          {formatDate(payment.receivedAt, payment.transTime)}
        </Typography>
      </Stack>
      <Stack direction="row" alignItems="center" spacing={1}>
        <Typography fontWeight={700}>{formatAmount(payment.amount)}</Typography>
        <Chip
          label={payment.status}
          size="small"
          color={
            payment.status === "confirmed"
              ? "success"
              : payment.status === "unmatched"
                ? "warning"
                : "error"
          }
        />
      </Stack>
    </Stack>
  );
}

export default function ContributionsPanel({
  payments,
  unmatchedPayments = [],
  isAdmin,
}) {
  return (
    <Stack spacing={2}>
      <Paper
        variant="outlined"
        sx={{ p: 2.5, borderColor: "divider", borderRadius: "6px" }}
      >
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          sx={{ mb: 1.3 }}
        >
          <Box>
            <Typography sx={{ fontSize: 16, fontWeight: 750 }}>
              {isAdmin ? "Recent contributions" : "Your contributions"}
            </Typography>
            <Typography sx={{ mt: 0.3, fontSize: 11, color: "text.secondary" }}>
              Latest activity in this cycle
            </Typography>
          </Box>
          <Chip
            label={payments.length}
            size="small"
            color="primary"
            variant="outlined"
            sx={{ fontSize: 10 }}
          />
        </Stack>
        {payments.length ? (
          <Stack divider={<Divider flexItem />}>
            {payments.map((payment) => (
              <PaymentRow
                key={payment.id}
                payment={payment}
                showMember={isAdmin}
              />
            ))}
          </Stack>
        ) : (
          <Typography color="text.secondary" sx={{ py: 2 }}>
            No confirmed payments yet.
          </Typography>
        )}
      </Paper>

      {isAdmin && unmatchedPayments.length > 0 && (
        <Alert severity="warning">
          <Typography fontWeight={700} sx={{ mb: 1 }}>
            Payments needing review
          </Typography>
          <Stack divider={<Divider flexItem />}>
            {unmatchedPayments.map((payment) => (
              <PaymentRow key={payment.id} payment={payment} showMember />
            ))}
          </Stack>
        </Alert>
      )}
    </Stack>
  );
}
