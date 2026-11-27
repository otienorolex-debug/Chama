import { useState } from "react";
import PaystackPop from "@paystack/inline-js";
import { getFunctions, httpsCallable } from "firebase/functions";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { auth } from "../../Firebase";
import { formatAmount } from "../formatAmount";
import { normalizeKenyanPhone } from "../paystackUtils";

const PAYSTACK_PUBLIC_KEY = import.meta.env.VITE_PAYSTACK_PUBLIC_KEY ?? "";
const functions = getFunctions(auth.app, "us-central1");
const formatPaymentError = (error) =>
  error?.code
    ? `${error.code}: ${error.message || "Unexpected error."}`
    : error?.message || "Unexpected error.";

export default function PaystackPayment({
  chamaId,
  memberId,
  memberName,
  memberEmail,
  members = [],
  selectedMemberId,
  onSelectedMemberChange,
  demoMode = false,
  onDemoPayment,
  cycle,
  amount,
  paid,
}) {
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [paymentDetails, setPaymentDetails] = useState(null);

  const startPayment = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");
    setPaymentDetails(null);

    if (!demoMode && !PAYSTACK_PUBLIC_KEY) {
      setError("Set VITE_PAYSTACK_PUBLIC_KEY before starting a payment.");
      return;
    }

    const formattedPhone = normalizeKenyanPhone(phone);
    if (!formattedPhone) {
      setError("Enter a valid Kenyan mobile number.");
      return;
    }
    if (!demoMode && !memberEmail) {
      setError("Your account needs an email address before you can pay.");
      return;
    }

    setBusy(true);
    if (demoMode) {
      if (!onDemoPayment) {
        setError("Local demo payment handler is unavailable.");
        setBusy(false);
        return;
      }

      const reference = `DEMO-${Date.now().toString(36).toUpperCase()}-${Math.random()
        .toString(36)
        .slice(2, 8)
        .toUpperCase()}`;
      const demoPayment = {
        memberId,
        memberName: memberName || "Chama member",
        memberEmail,
        phoneNumber: formattedPhone,
        reference,
        amount,
        cycle,
      };
      onDemoPayment(demoPayment);
      setPaymentDetails({
        name: demoPayment.memberName,
        phone: formattedPhone,
        reference,
      });
      setMessage(
        "DEMO ONLY: simulated in this browser session. No payment was sent to Paystack or saved to Firebase.",
      );
      setBusy(false);
      return;
    }

    let intent;
    try {
      const createIntent = httpsCallable(
        functions,
        "createPaystackPaymentIntent",
      );
      const { data } = await createIntent({
        chamaId,
        memberId,
        cycle,
        phone: formattedPhone,
      });
      intent = data;
    } catch (paymentError) {
      setError(
        `Could not create payment intent: ${formatPaymentError(paymentError)}`,
      );
      setBusy(false);
      return;
    }

    const [firstName, ...lastNameParts] = (memberName || "Chama member")
      .trim()
      .split(/\s+/);

    try {
      new PaystackPop().newTransaction({
        key: PAYSTACK_PUBLIC_KEY,
        reference: intent.reference,
        email: memberEmail,
        amount: Math.round(Number(intent.amount) * 100),
        currency: "KES",
        channels: ["mobile_money"],
        phone: formattedPhone,
        firstName,
        lastName: lastNameParts.join(" "),
        onSuccess: async () => {
          setMessage("Verifying your payment with Paystack...");
          try {
            const verifyPayment = httpsCallable(
              functions,
              "verifyPaystackPayment",
            );
            const { data: verification } = await verifyPayment({
              reference: intent.reference,
            });
            setPaymentDetails({
              name: verification.memberName || memberName,
              phone: verification.phoneNumber || formattedPhone,
              reference: verification.reference || intent.reference,
            });
            setMessage(
              "Payment confirmed. Your contribution has been recorded.",
            );
          } catch (verificationError) {
            setError(
              `Payment succeeded, but verification failed: ${formatPaymentError(verificationError)}`,
            );
            setMessage("");
          } finally {
            setBusy(false);
          }
        },
        onCancel: () => {
          setMessage("Payment was cancelled.");
          setBusy(false);
        },
        onError: (paymentError) => {
          setError(
            `Paystack checkout failed: ${formatPaymentError(paymentError)}`,
          );
          setBusy(false);
        },
      });
    } catch (paymentError) {
      setError(
        `Could not open Paystack checkout: ${formatPaymentError(paymentError)}`,
      );
      setBusy(false);
    }
  };

  return (
    <Paper
      component="form"
      onSubmit={startPayment}
      variant="outlined"
      sx={{ p: 2.5, borderColor: "divider", borderRadius: "6px" }}
    >
      <Stack spacing={1.5}>
        <Box>
          <Typography sx={{ fontSize: 18, fontWeight: 700 }}>
            {demoMode
              ? "Demo contribution (M-Pesa)"
              : "Contribute via M-Pesa (Paystack)"}
          </Typography>
          <Typography color="text.secondary" variant="body2" sx={{ mt: 0.4 }}>
            {paid
              ? "This contribution is confirmed."
              : `${formatAmount(amount)} KES remaining this cycle.`}
          </Typography>
        </Box>

        {demoMode && (
          <Alert severity="warning">
            Demo only: this simulates a contribution locally and never charges
            money.
          </Alert>
        )}
        {error && <Alert severity="error">{error}</Alert>}
        {message && (
          <Alert
            severity={
              demoMode
                ? "warning"
                : message.startsWith("Payment confirmed")
                  ? "success"
                  : "info"
            }
          >
            <Stack spacing={0.5}>
              <Typography>{message}</Typography>
              {paymentDetails && (
                <Typography variant="body2">
                  <strong>Name:</strong> {paymentDetails.name} ·{" "}
                  <strong>Phone:</strong> {paymentDetails.phone} ·{" "}
                  <strong>Reference:</strong> {paymentDetails.reference}
                </Typography>
              )}
            </Stack>
          </Alert>
        )}

        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1}
          alignItems={{ xs: "stretch", sm: "center" }}
        >
          {members.length > 0 && onSelectedMemberChange && (
            <TextField
              select
              label="Member"
              size="small"
              value={selectedMemberId ?? ""}
              onChange={(event) => {
                onSelectedMemberChange(event.target.value);
                setError("");
                setMessage("");
                setPaymentDetails(null);
              }}
              sx={{ minWidth: { sm: 150 } }}
            >
              {members.map((member) => (
                <MenuItem key={member.id} value={member.id}>
                  {member.name}
                </MenuItem>
              ))}
            </TextField>
          )}
          {!paid && (
            <>
              <TextField
                label="M-Pesa phone number"
                type="tel"
                size="small"
                placeholder="0712345678"
                autoComplete="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                required
                fullWidth
              />
              <TextField
                label="Amount (KES)"
                type="number"
                size="small"
                value={amount}
                slotProps={{ htmlInput: { readOnly: true, min: 0 } }}
                sx={{ minWidth: { sm: 130 } }}
              />
              <Button
                type="submit"
                variant="contained"
                color="success"
                disabled={busy || !phone.trim()}
                sx={{
                  minWidth: { sm: 140 },
                  minHeight: 40,
                  whiteSpace: "nowrap",
                }}
              >
                {busy ? (
                  <CircularProgress size={18} color="inherit" />
                ) : (
                  `${demoMode ? "Simulate" : "Pay"} KES ${formatAmount(amount)}`
                )}
              </Button>
            </>
          )}
        </Stack>
      </Stack>
    </Paper>
  );
}
