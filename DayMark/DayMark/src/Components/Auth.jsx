import { useState } from 'react';
import { Alert, Box, Button, Card, CardContent, Divider, Stack, TextField, Typography } from '@mui/material';
import { auth, googleProvider } from '../Firebase';
import {
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
} from 'firebase/auth';

export default function Auth() {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleGoogleSignIn = async () => {
    setError('');
    setIsSubmitting(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setError(err instanceof Error ? err.message.replace(/^Firebase:\s*/, '') : String(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEmailAuth = async (event) => {
    event.preventDefault();
    setError('');
    setIsSubmitting(true);
    try {
      if (isSignUp) {
        await createUserWithEmailAndPassword(auth, email, password);
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message.replace(/^Firebase:\s*/, '') : String(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        px: 2,
        py: 5,
      }}
    >
      <Card sx={{ width: '100%', maxWidth: 440, boxShadow: 5 }}>
        <CardContent sx={{ p: { xs: 3, sm: 5 }, '&:last-child': { pb: { xs: 3, sm: 5 } } }}>
          <Stack spacing={3}>
            <Box textAlign="center">
              <Typography variant="h4" fontWeight={800} color="text.primary">
                Day<Typography component="span" variant="inherit" color="primary">Mark</Typography>
              </Typography>
              <Typography color="text.secondary" sx={{ mt: 1 }}>
                {isSignUp ? 'Create your account' : 'Sign in to view your reminders'}
              </Typography>
            </Box>

            {error && <Alert severity="error">{error}</Alert>}

            <Box component="form" onSubmit={handleEmailAuth}>
              <Stack spacing={2}>
                <TextField
                  label="Email address"
                  type="email"
                  autoComplete="email"
                  required
                  fullWidth
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
                <TextField
                  label="Password"
                  type="password"
                  autoComplete={isSignUp ? 'new-password' : 'current-password'}
                  helperText={isSignUp ? 'Use at least 6 characters' : undefined}
                  slotProps={{ htmlInput: { minLength: 6 } }}
                  required
                  fullWidth
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
                <Button
                  type="submit"
                  variant="contained"
                  size="large"
                  fullWidth
                  disabled={isSubmitting}
                >
                  {isSubmitting ? 'Please wait…' : isSignUp ? 'Create account' : 'Sign in'}
                </Button>
              </Stack>
            </Box>

            <Divider>or</Divider>

            <Button
              fullWidth
              variant="outlined"
              size="large"
              onClick={handleGoogleSignIn}
              disabled={isSubmitting}
            >
              Continue with Google
            </Button>

            <Typography variant="body2" textAlign="center" color="text.secondary">
              {isSignUp ? 'Already have an account?' : "Don't have an account?"}{' '}
              <Button
                size="small"
                onClick={() => {
                  setError('');
                  setIsSignUp((current) => !current);
                }}
                disabled={isSubmitting}
              >
                {isSignUp ? 'Sign in' : 'Sign up'}
              </Button>
            </Typography>
          </Stack>
        </CardContent>
      </Card>
    </Box>
  );
}
