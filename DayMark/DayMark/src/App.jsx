import { useState, useEffect } from 'react';
import {
  AppBar,
  Box,
  Button,
  CircularProgress,
  Container,
  Paper,
  Toolbar,
  Typography,
} from '@mui/material';
import { auth } from './Firebase';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import Auth from './Components/Auth';
import ToggleButton from './Utilis/ToggleButton';

export default function App({ darkmode, setDarkMode }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);
  if (loading) {
    return (
      <Box
        sx={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 2,
        }}
      >
        <CircularProgress size={24} />
        <Typography color="text.secondary">Loading DayMark…</Typography>
      </Box>
    );
  }

  if (!user) {
    return <Auth />;
  }

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
      <AppBar position="static" color="inherit" elevation={0}>
        <Toolbar sx={{ justifyContent: 'space-between', borderBottom: 1, borderColor: 'divider' }}>
          <Typography variant="h6" fontWeight={800} color="primary">
            DayMark
          </Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <ToggleButton darkmode={darkmode} setDarkMode={setDarkMode} />
            <Typography variant="body2" color="text.secondary">
              {user.displayName || user.email}
            </Typography>
            <Button color="error" onClick={() => signOut(auth)}>
              Log out
            </Button>
          </Box>
        </Toolbar>
      </AppBar>
      <Container maxWidth="md" sx={{ py: { xs: 4, sm: 8 } }}>
        <Paper sx={{ p: { xs: 3, sm: 5 }, textAlign: 'center' }}>
          <Typography variant="h4" fontWeight={700} gutterBottom>
            Welcome to DayMark
          </Typography>
          <Typography color="text.secondary">You are signed in.</Typography>
        </Paper>
      </Container>
    </Box>
  );
}
