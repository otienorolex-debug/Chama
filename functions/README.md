# Daraja C2B functions

These HTTPS functions support Daraja C2B Till payments and simple M-Pesa STK Push.

## Configure and deploy

From the app directory:

```sh
npm install --prefix functions
npx firebase-tools login
npx firebase-tools functions:secrets:set DARAJA_CONSUMER_KEY
npx firebase-tools functions:secrets:set DARAJA_CONSUMER_SECRET
npx firebase-tools functions:secrets:set DARAJA_CALLBACK_TOKEN
npx firebase-tools functions:secrets:set DARAJA_PASSKEY
npx firebase-tools deploy --only firestore:rules
npx firebase-tools deploy --only functions
```

The CLI prompts for secret values. Generate the callback token locally with
`openssl rand -hex 32`; do not commit or share it. During deployment, provide
`DARAJA_SHORTCODE`, `DARAJA_ENV` (`sandbox` or `production`), and
`DARAJA_ADMIN_UID` when prompted. Use the UID of the Firebase Auth administrator.

After deployment, sign in with the configured administrator account and use
**Connect Daraja** in the dashboard. This calls the authenticated
`registerC2bUrls` callable and registers the validation and confirmation URLs.
The validation function only accepts open references with the expected amount.

## Simple STK Push demo

The member dashboard's **Pay with M-Pesa** button calls the
`initiateStkPush` REST HTTPS endpoint. It sends the M-Pesa PIN prompt through
Daraja and polls `getStkPushStatus` until Daraja returns a success or failure.
The callback URL is `stkPushCallback`.

STK requests require `DARAJA_PASSKEY` in addition to the secrets above. The
PayBill/BuyGoods `DARAJA_SHORTCODE` must have STK Push enabled. For sandbox
demos, use Safaricom sandbox credentials and test numbers.

## Creating payment references

The administrator adds members using the email address they use to sign in.
When a member opens the dashboard, it calls the authenticated
`createPaymentReference` callable for that member and the current cycle:

```js
const createReference = httpsCallable(
  getFunctions(undefined, "us-central1"),
  "createPaymentReference",
);
const { data } = await createReference({
  chamaId,
  memberId,
  cycle,
});
```

The dashboard displays the returned reference for the member to enter as the
Till account reference. The Till must forward this value in Daraja's
`BillRefNumber`; without it, the transaction cannot be matched automatically.
The function derives the amount from the chama settings and stores the mapping
in `paymentReferences/{REFERENCE}`. Only the matching member or a chama admin
can request a reference.

On confirmation, the function stores the receipt in
`darajaTransactions/{MPESA_RECEIPT}` and, when matched, creates a confirmed
payment at `chamas/{chamaId}/payments/{MPESA_RECEIPT}`. Unmatched or invalid
amount transactions are retained in `darajaTransactions` for administrator
review. The dashboard reads these Firestore documents in real time; members
see only their own contributions and admins see group payments and transactions.
