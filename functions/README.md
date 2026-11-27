# Paystack payment verification

The dashboard starts Paystack checkout with the public key from
`VITE_PAYSTACK_PUBLIC_KEY`. The browser never confirms a payment itself:

1. `createPaystackPaymentIntent` checks the signed-in user, chama, member, and
   cycle, then stores a server-created reference and expected amount.
2. Paystack's inline checkout collects payment details.
3. `verifyPaystackPayment` verifies the reference with Paystack using
   `PAYSTACK_SECRET_KEY`, checks the status, currency, amount, and customer
   email, then records a confirmed Firestore payment transactionally.

## Configure and deploy

Set the secret without putting it in source control:

```sh
npx firebase-tools functions:secrets:set PAYSTACK_SECRET_KEY
npx firebase-tools deploy --only functions:createPaystackPaymentIntent,functions:verifyPaystackPayment,functions:markCyclePaidOut
```

Set `VITE_PAYSTACK_PUBLIC_KEY` in the frontend's `.env.local` file. Use the
Paystack public test key for testing and keep the secret key only in Firebase
Secret Manager. Deploy the Firestore rules before using the dashboard:

```sh
npx firebase-tools deploy --only firestore:rules
```

The source still contains legacy Daraja handlers, but the current dashboard
does not call them.
