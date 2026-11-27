# ChamaTrack

ChamaTrack is a responsive chama contribution tracker built with React, Vite,
Material UI, and Tailwind CSS. Its dashboard reads chama, member, and payment
data from Firestore in real time. Firebase Authentication supports email and
password accounts and Google sign-in.

## Features

- Protected dashboard with Firebase authentication.
- Firestore-backed chama setup and member management.
- Live contribution summaries and payout readiness.
- Paystack checkout with server-side transaction verification.
- Transaction-protected cycle payouts.
- Responsive layouts, dark mode, loading states, and error feedback.

The Figma prototype is available
[here](https://www.figma.com/proto/O3a0oW269dtNRNA4SgeUcQ/ChamaTrack?node-id=3-2&p=f&t=dPWLpNA90cTK35f8-1&scaling=min-zoom&content-scaling=fixed&page-id=0%3A1).

## Run locally

```sh
npm ci
npm run dev
```

Set `VITE_PAYSTACK_PUBLIC_KEY` in `.env.local` using the public key from your
Paystack dashboard. A starter file is available at `.env.example`. The browser
key must be a public/test key; never put a Paystack secret key in frontend code.
Local Vite development uses a clearly labeled, in-memory demo payment instead:
it does not call Paystack or write payment data to Firebase. Production builds
use the real Paystack flow and require deployed Firebase Functions.

Configure Firebase Authentication (Email/Password and Google), Firestore, and
deploy the Firestore security rules for the Firebase project configured in
`src/Firebase.js`. The Firebase web-app configuration is public client
configuration; never put service-account credentials or private keys in
browser code.

Store `PAYSTACK_SECRET_KEY` in Firebase Functions Secret Manager and deploy the
payment callables as described in [functions/README.md](./functions/README.md).

## Quality checks

```sh
npm test
npm run lint
npm run build
```

GitHub Actions runs these checks for pushes to `main` and pull requests.

## Deployment

The repository includes Vercel SPA routing configuration in `vercel.json` and
Firebase deployment configuration in `firebase.json`. Deploy the frontend to
Vercel (or another static host) and deploy Firestore rules and Firebase
Functions using the Firebase CLI. Keep payment-provider secrets in Firebase
Secret Manager; do not commit local environment files or production secrets.
# Chama
