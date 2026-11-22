import { useEffect, useState } from "react";
import {
  Alert,
  Button,
  CircularProgress,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { getFunctions, httpsCallable } from "firebase/functions";
import { formatAmount } from "../formatAmount";
import { auth } from "../../Firebase";

export default function MemberPaymentReference({
  chamaId,
  memberId,
  cycle,
  amount,
  paid,
}) {
  const [reference, setReference] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [phone, setPhone] = useState("");
  const [paying, setPaying] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState("");

  useEffect(() => {
    let active = true;
    if (!memberId || paid) {
      return () => {
        active = false;
      };
    }

    const createReference = async () => {
      try {
        const create = httpsCallable(
          getFunctions(undefined, "us-central1"),
          "createPaymentReference",
        );
        const result = await create({ chamaId, memberId, cycle });
        if (active) setReference(result.data.reference);
      } catch (referenceError) {
        if (active) setError(referenceError.message);
      } finally {
        if (active) setLoading(false);
      }
    };

    createReference();
    return () => {
      active = false;
    };
  }, [chamaId, cycle, memberId, paid]);

  const copyReference = async () => {
    try {
      await navigator.clipboard.writeText(reference);
    } catch (copyError) {
      setError(copyError.message);
    }
  };

  const payWithMpesa = async () => {
    setError("");
    setPaymentStatus("");
    setPaying(true);
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) throw new Error("Sign in again before paying.");
      const result = await fetch(
        "https://us-central1-chamatrack-7caa9.cloudfunctions.net/initiateStkPush",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ chamaId, memberId, cycle, phone }),
        },
      );
      const data = await result.json();
      if (!result.ok) throw new Error(data.error || "Could not start payment.");

      setPaymentStatus("Check your phone and enter your M-Pesa PIN.");
      const interval = setInterval(async () => {
        try {
          const statusToken = await auth.currentUser?.getIdToken();
          const statusResult = await fetch(
            `https://us-central1-chamatrack-7caa9.cloudfunctions.net/getStkPushStatus?checkoutRequestId=${encodeURIComponent(data.checkoutRequestId)}`,
            { headers: { Authorization: `Bearer ${statusToken}` } },
          );
          const statusData = await statusResult.json();
          if (statusData.status === "success") {
            clearInterval(interval);
            setPaying(false);
            setPaymentStatus("Payment confirmed.");
          } else if (statusData.status === "failed") {
            clearInterval(interval);
            setPaying(false);
            setPaymentStatus(statusData.message || "Payment failed.");
          }
        } catch {
          // Keep polling; a short network interruption should not cancel checkout.
        }
      }, 3000);
    } catch (payError) {
      setError(payError.message);
      setPaying(false);
    }
  };

  return (
    <Paper variant="outlined" sx={{ p: 2.5 }}>
      <Typography variant="h6">Your Till payment reference</Typography>
      {paid ? (
        <Alert severity="success" sx={{ mt: 2 }}>
          Your contribution for this cycle is confirmed.
        </Alert>
      ) : (
        <>
          <Typography color="text.secondary" sx={{ mt: 1 }}>
            Pay {formatAmount(amount)} and enter this code in the Till account
            reference field.
          </Typography>
          {loading && <CircularProgress size={24} sx={{ mt: 2 }} />}
          {error && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {error}
            </Alert>
          )}
          {reference && (
            <Stack
              alignItems="center"
              direction="row"
              justifyContent="space-between"
              sx={{ mt: 2 }}
            >
              <Typography
                component="code"
                variant="h5"
                fontWeight={700}
                letterSpacing={2}
              >
                {reference}
              </Typography>
              <Button onClick={copyReference} size="small">
                Copy
              </Button>
            </Stack>
          )}
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={1}
            sx={{ mt: 2 }}
          >
            <TextField
              label="M-Pesa phone"
              placeholder="0712345678"
              size="small"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              fullWidth
            />
            <Button
              variant="contained"
              disabled={paying || !phone.trim()}
              onClick={payWithMpesa}
            >
              {paying ? "Waiting for PIN..." : "Pay with M-Pesa"}
            </Button>
          </Stack>
          {paymentStatus && (
            <Alert severity="info" sx={{ mt: 2 }}>
              {paymentStatus}
            </Alert>
          )}
        </>
      )}
    </Paper>
  );
}
