import { useState } from "react";
import { Alert, Button, Container, Paper, Typography } from "@mui/material";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../Context/useAuth";

export default function AuthenticatedPage() {
  const { user, logout } = useAuth();
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  const handleLogout = async () => {
    setError("");
    setSubmitting(true);
    try {
      await logout();
      navigate("/login");
    } catch (logoutError) {
      setError(logoutError.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Container maxWidth="xs">
      <Paper elevation={3} sx={{ p: 4, mt: 8, textAlign: "center" }}>
        <Typography variant="h5" component="h1" gutterBottom>
          Welcome Back To ChamaTrack!
        </Typography>
        <Typography color="text.secondary" sx={{ mb: 3 }}>
          Signed in as {user?.displayName || user?.email}
        </Typography>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}
        <Button variant="outlined" onClick={handleLogout} disabled={submitting}>
          {submitting ? "Signing out..." : "Sign out"}
        </Button>
      </Paper>
    </Container>
  );
}
