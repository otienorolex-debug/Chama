import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { Buffer } from "node:buffer";
import { getApp, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { logger } from "firebase-functions";
import { defineSecret, defineString } from "firebase-functions/params";
import { HttpsError, onCall, onRequest } from "firebase-functions/v2/https";

initializeApp();

const REGION = "us-central1";
const db = getFirestore();
const PAYSTACK_SECRET_KEY = defineSecret("PAYSTACK_SECRET_KEY");

// Keep Daraja credentials in Firebase Secret Manager, not in source or browser code.
const DARAJA_CONSUMER_KEY = defineSecret("DARAJA_CONSUMER_KEY");
const DARAJA_CONSUMER_SECRET = defineSecret("DARAJA_CONSUMER_SECRET");
const DARAJA_CALLBACK_TOKEN = defineSecret("DARAJA_CALLBACK_TOKEN");
const DARAJA_PASSKEY = defineSecret("DARAJA_PASSKEY");
const DARAJA_SHORTCODE = defineString("DARAJA_SHORTCODE");
const DARAJA_ENV = defineString("DARAJA_ENV", { default: "sandbox" });
const DARAJA_ADMIN_UID = defineString("DARAJA_ADMIN_UID");

const apiBaseUrl = () => {
  const environment = DARAJA_ENV.value().toLowerCase();
  if (environment === "sandbox") return "https://sandbox.safaricom.co.ke";
  if (environment === "production") return "https://api.safaricom.co.ke";
  throw new Error("DARAJA_ENV must be sandbox or production.");
};

const normalizeReference = (value) => {
  const reference = String(value ?? "")
    .trim()
    .toUpperCase();
  return /^[A-Z0-9-]{1,20}$/.test(reference) ? reference : null;
};

const isSafeDocumentId = (value) =>
  typeof value === "string" &&
  value.length > 0 &&
  value.length <= 128 &&
  !/[/\\]/.test(value);

const amountMatches = (actual, expected) =>
  Number.isFinite(actual) &&
  Number.isFinite(expected) &&
  Math.round(actual * 100) === Math.round(expected * 100);

const paymentReferenceFor = (chamaId, memberId, cycle) =>
  createHash("sha256")
    .update(`${chamaId}:${memberId}:${cycle}`)
    .digest("hex")
    .slice(0, 12)
    .toUpperCase();

const isAdmin = (request) =>
  request.auth?.uid && request.auth.uid === DARAJA_ADMIN_UID.value();

const getAccessToken = async () => {
  const credentials = Buffer.from(
    `${DARAJA_CONSUMER_KEY.value()}:${DARAJA_CONSUMER_SECRET.value()}`,
  ).toString("base64");
  const response = await fetch(
    `${apiBaseUrl()}/oauth/v1/generate?grant_type=client_credentials`,
    { headers: { Authorization: `Basic ${credentials}` } },
  );
  if (!response.ok) {
    throw new Error(`Daraja OAuth failed with HTTP ${response.status}.`);
  }

  const result = await response.json();
  if (typeof result.access_token !== "string") {
    throw new Error("Daraja OAuth response did not contain an access token.");
  }
  return result.access_token;
};

const callbackUrls = () => {
  const projectId = getApp().options.projectId;
  if (!projectId) throw new Error("Firebase project ID is unavailable.");
  const token = encodeURIComponent(DARAJA_CALLBACK_TOKEN.value());
  const baseUrl = `https://${REGION}-${projectId}.cloudfunctions.net`;
  return {
    validation: `${baseUrl}/c2bValidation?token=${token}`,
    confirmation: `${baseUrl}/c2bConfirmation?token=${token}`,
  };
};

// Daraja callbacks are public URLs, so require a shared secret before processing them.
const hasValidCallbackToken = (request) => {
  const expected = Buffer.from(DARAJA_CALLBACK_TOKEN.value());
  const received = Buffer.from(String(request.query.token ?? ""));
  return (
    expected.length > 0 &&
    expected.length === received.length &&
    timingSafeEqual(expected, received)
  );
};

const validationResponse = (response, accepted, description) =>
  response.status(200).json({
    ResultCode: accepted ? 0 : 1,
    ResultDesc: description,
  });

const stkDarajaTimestamp = () => {
  const now = new Date();
  const pad = (value) => String(value).padStart(2, "0");
  return `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(
    now.getUTCDate(),
  )}${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(
    now.getUTCSeconds(),
  )}`;
};

const authorizeRestRequest = async (request) => {
  const authorization = String(request.headers.authorization ?? "");
  if (!authorization.startsWith("Bearer ")) return null;
  try {
    return await getAuth().verifyIdToken(authorization.slice(7));
  } catch {
    return null;
  }
};

export const registerC2bUrls = onCall(
  {
    region: REGION,
    secrets: [
      DARAJA_CONSUMER_KEY,
      DARAJA_CONSUMER_SECRET,
      DARAJA_CALLBACK_TOKEN,
    ],
  },
  async (request) => {
    if (!isAdmin(request)) {
      throw new HttpsError(
        "permission-denied",
        "Only the configured chama administrator can register Daraja URLs.",
      );
    }

    try {
      const accessToken = await getAccessToken();
      const urls = callbackUrls();
      const response = await fetch(`${apiBaseUrl()}/mpesa/c2b/v1/registerurl`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ShortCode: DARAJA_SHORTCODE.value(),
          ResponseType: "Cancelled",
          ConfirmationURL: urls.confirmation,
          ValidationURL: urls.validation,
        }),
      });

      const result = await response.json();
      if (!response.ok || String(result.ResponseCode) !== "0") {
        throw new Error(
          result.errorMessage || "Daraja rejected callback URL registration.",
        );
      }
      return { registered: true };
    } catch (error) {
      logger.error("Daraja C2B URL registration failed.", error);
      throw new HttpsError(
        "internal",
        "Daraja URL registration failed. Check the function logs and settings.",
      );
    }
  },
);

export const createPaymentReference = onCall(
  { region: REGION },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError(
        "unauthenticated",
        "Sign in before creating a payment reference.",
      );
    }
    const { chamaId, memberId, cycle } = request.data ?? {};
    if (
      !isSafeDocumentId(chamaId) ||
      !isSafeDocumentId(memberId) ||
      !Number.isSafeInteger(Number(cycle))
    ) {
      throw new HttpsError(
        "invalid-argument",
        "Provide valid chama, member, and cycle values.",
      );
    }

    const chamaRef = db.collection("chamas").doc(chamaId);
    const memberRef = chamaRef.collection("members").doc(memberId);
    const [chamaSnapshot, memberSnapshot] = await Promise.all([
      chamaRef.get(),
      memberRef.get(),
    ]);
    if (!chamaSnapshot.exists || !memberSnapshot.exists) {
      throw new HttpsError("not-found", "Chama member was not found.");
    }

    const chama = chamaSnapshot.data();
    const member = memberSnapshot.data();
    const email = String(request.auth.token.email ?? "")
      .trim()
      .toLowerCase();
    if (chama.adminUid !== request.auth.uid && member.email !== email) {
      throw new HttpsError(
        "permission-denied",
        "You can only create a reference for your own member account.",
      );
    }

    const currentCycle = Number(chama.currentCycle);
    const expectedAmount = Number(chama.contributionAmount);
    if (
      Number(cycle) !== currentCycle ||
      !Number.isFinite(expectedAmount) ||
      expectedAmount <= 0
    ) {
      throw new HttpsError(
        "failed-precondition",
        "The chama cycle or contribution amount is not valid.",
      );
    }

    const reference = paymentReferenceFor(chamaId, memberId, currentCycle);
    const referenceRef = db.collection("paymentReferences").doc(reference);
    await db.runTransaction(async (transaction) => {
      const existing = await transaction.get(referenceRef);
      if (existing.exists) {
        const saved = existing.data();
        if (saved.status === "paid") {
          throw new HttpsError(
            "already-exists",
            "This cycle's contribution has already been paid.",
          );
        }
        if (
          saved.chamaId !== chamaId ||
          saved.memberId !== memberId ||
          saved.cycle !== currentCycle
        ) {
          throw new HttpsError(
            "internal",
            "Could not safely create a unique payment reference.",
          );
        }
        return;
      }

      transaction.create(referenceRef, {
        chamaId,
        memberId,
        memberEmail: member.email,
        memberName: member.name,
        adminUid: chama.adminUid,
        cycle: currentCycle,
        expectedAmount,
        status: "open",
        createdBy: request.auth.uid,
        createdAt: FieldValue.serverTimestamp(),
      });
    });

    return { reference };
  },
);

export const createPaystackPaymentIntent = onCall(
  { region: REGION },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError(
        "unauthenticated",
        "Sign in before starting a payment.",
      );
    }

    const { chamaId, memberId, cycle, phone } = request.data ?? {};
    const phoneNumber = String(phone ?? "").replace(/\D/g, "");
    if (
      !isSafeDocumentId(chamaId) ||
      !isSafeDocumentId(memberId) ||
      !Number.isSafeInteger(Number(cycle)) ||
      Number(cycle) < 1 ||
      !/^254[17]\d{8}$/.test(phoneNumber)
    ) {
      throw new HttpsError(
        "invalid-argument",
        "Provide valid chama, member, cycle, and Kenyan phone values.",
      );
    }

    const chamaRef = db.collection("chamas").doc(chamaId);
    const memberRef = chamaRef.collection("members").doc(memberId);
    const [chamaSnapshot, memberSnapshot] = await Promise.all([
      chamaRef.get(),
      memberRef.get(),
    ]);
    if (!chamaSnapshot.exists || !memberSnapshot.exists) {
      throw new HttpsError("not-found", "Chama member was not found.");
    }

    const chama = chamaSnapshot.data();
    const member = memberSnapshot.data();
    const signedInEmail = String(request.auth.token.email ?? "")
      .trim()
      .toLowerCase();
    if (
      chama.adminUid !== request.auth.uid &&
      String(member.email ?? "")
        .trim()
        .toLowerCase() !== signedInEmail
    ) {
      throw new HttpsError(
        "permission-denied",
        "You can only pay for your own member account.",
      );
    }

    const currentCycle = Number(chama.currentCycle);
    const contributionAmount = Number(chama.contributionAmount);
    if (
      Number(cycle) !== currentCycle ||
      !Number.isFinite(contributionAmount) ||
      contributionAmount <= 0 ||
      !Number.isSafeInteger(Math.round(contributionAmount * 100))
    ) {
      throw new HttpsError(
        "failed-precondition",
        "The chama cycle or contribution amount is not valid.",
      );
    }

    const priorPayments = await chamaRef
      .collection("payments")
      .where("memberId", "==", memberId)
      .get();
    const paidThisCycle = priorPayments.docs.reduce((total, paymentDoc) => {
      const payment = paymentDoc.data();
      return payment.status === "confirmed" &&
        Number(payment.cycle) === currentCycle
        ? total + Number(payment.amount)
        : total;
    }, 0);
    const expectedAmount = Math.max(0, contributionAmount - paidThisCycle);
    if (expectedAmount <= 0) {
      throw new HttpsError(
        "already-exists",
        "This cycle's contribution has already been paid.",
      );
    }

    const reference = `CHAMA-${randomUUID().toUpperCase()}`;
    await db
      .collection("paymentReferences")
      .doc(reference)
      .create({
        provider: "paystack",
        chamaId,
        memberId,
        memberEmail: String(member.email).trim().toLowerCase(),
        memberName: member.name,
        phoneNumber,
        adminUid: chama.adminUid,
        cycle: currentCycle,
        expectedAmount,
        status: "pending",
        createdBy: request.auth.uid,
        createdAt: FieldValue.serverTimestamp(),
      });

    return { reference, amount: expectedAmount };
  },
);

export const verifyPaystackPayment = onCall(
  { region: REGION, secrets: [PAYSTACK_SECRET_KEY] },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError(
        "unauthenticated",
        "Sign in before verifying a payment.",
      );
    }

    const reference = String(request.data?.reference ?? "");
    if (!/^CHAMA-[0-9A-F-]{36}$/.test(reference)) {
      throw new HttpsError(
        "invalid-argument",
        "A valid payment reference is required.",
      );
    }

    const intentRef = db.collection("paymentReferences").doc(reference);
    const intentSnapshot = await intentRef.get();
    if (!intentSnapshot.exists) {
      throw new HttpsError("not-found", "Payment reference was not found.");
    }
    const intent = intentSnapshot.data();
    if (intent.provider !== "paystack") {
      throw new HttpsError(
        "failed-precondition",
        "This reference is not a Paystack payment.",
      );
    }
    const memberName = String(intent.memberName ?? "");
    const phoneNumber = String(intent.phoneNumber ?? "");
    if (
      request.auth.uid !== intent.createdBy &&
      request.auth.uid !== intent.adminUid
    ) {
      throw new HttpsError(
        "permission-denied",
        "You cannot verify this payment.",
      );
    }
    if (intent.status === "paid") {
      return {
        verified: true,
        alreadyVerified: true,
        memberName,
        phoneNumber,
        reference,
      };
    }
    if (intent.status !== "pending") {
      throw new HttpsError(
        "failed-precondition",
        "This payment is no longer pending.",
      );
    }

    let response;
    try {
      response = await fetch(
        `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
        {
          headers: {
            Authorization: `Bearer ${PAYSTACK_SECRET_KEY.value()}`,
          },
        },
      );
    } catch (error) {
      logger.error("Paystack payment verification request failed.", error);
      throw new HttpsError(
        "unavailable",
        "Could not contact Paystack to verify this payment.",
      );
    }

    let result;
    try {
      result = await response.json();
    } catch (error) {
      logger.error(
        "Paystack returned an invalid verification response.",
        error,
      );
      throw new HttpsError(
        "unavailable",
        "Paystack returned an invalid verification response.",
      );
    }

    const transaction = result?.data;
    const expectedKobo = Math.round(Number(intent.expectedAmount) * 100);
    const customerEmail = String(transaction?.customer?.email ?? "")
      .trim()
      .toLowerCase();
    if (
      !response.ok ||
      result?.status !== true ||
      transaction?.status !== "success" ||
      transaction?.reference !== reference ||
      transaction?.currency !== "KES" ||
      Number(transaction?.amount) !== expectedKobo ||
      customerEmail !== intent.memberEmail
    ) {
      throw new HttpsError(
        "failed-precondition",
        "Paystack has not confirmed the expected payment.",
      );
    }

    const paymentRef = db
      .collection("chamas")
      .doc(intent.chamaId)
      .collection("payments")
      .doc(reference);
    let alreadyVerified = false;
    await db.runTransaction(async (firestoreTransaction) => {
      const [latestIntent, existingPayment] = await Promise.all([
        firestoreTransaction.get(intentRef),
        firestoreTransaction.get(paymentRef),
      ]);
      if (!latestIntent.exists) {
        throw new HttpsError("not-found", "Payment reference was not found.");
      }

      const latestIntentData = latestIntent.data();
      if (latestIntentData.status === "paid") {
        alreadyVerified = true;
        return;
      }
      if (latestIntentData.status !== "pending") {
        throw new HttpsError(
          "failed-precondition",
          "This payment is no longer pending.",
        );
      }
      if (existingPayment.exists) {
        throw new HttpsError(
          "already-exists",
          "A payment with this reference has already been recorded.",
        );
      }

      firestoreTransaction.create(paymentRef, {
        receipt: String(transaction.id),
        reference,
        amount: Number(intent.expectedAmount),
        memberId: intent.memberId,
        memberEmail: intent.memberEmail,
        memberName,
        phoneNumber,
        cycle: Number(intent.cycle),
        status: "confirmed",
        source: "paystack",
        receivedAt: FieldValue.serverTimestamp(),
      });
      firestoreTransaction.update(intentRef, {
        status: "paid",
        receipt: String(transaction.id),
        paidAt: FieldValue.serverTimestamp(),
      });
    });

    return {
      verified: true,
      alreadyVerified,
      memberName,
      phoneNumber,
      reference,
    };
  },
);

export const c2bValidation = onRequest(
  { region: REGION, secrets: [DARAJA_CALLBACK_TOKEN] },
  async (request, response) => {
    if (request.method !== "POST") {
      response.status(405).send("Method not allowed.");
      return;
    }
    if (!hasValidCallbackToken(request)) {
      response.status(403).send("Forbidden.");
      return;
    }

    const body = request.body ?? {};
    const reference = normalizeReference(body.BillRefNumber);
    const amount = Number(body.TransAmount);
    const shortcodeMatches =
      String(body.BusinessShortCode) === DARAJA_SHORTCODE.value();
    if (!reference || !shortcodeMatches || !Number.isFinite(amount)) {
      validationResponse(response, false, "Invalid payment details.");
      return;
    }

    try {
      const snapshot = await db
        .collection("paymentReferences")
        .doc(reference)
        .get();
      const payment = snapshot.data();
      const accepted =
        snapshot.exists &&
        payment.status === "open" &&
        amountMatches(amount, Number(payment.expectedAmount));
      validationResponse(
        response,
        accepted,
        accepted ? "Accepted." : "Reference or amount is not valid.",
      );
    } catch (error) {
      logger.error("Could not validate a Daraja C2B payment.", error);
      response.status(503).json({
        ResultCode: 1,
        ResultDesc: "Payment validation is temporarily unavailable.",
      });
    }
  },
);

export const c2bConfirmation = onRequest(
  { region: REGION, secrets: [DARAJA_CALLBACK_TOKEN] },
  async (request, response) => {
    if (request.method !== "POST") {
      response.status(405).send("Method not allowed.");
      return;
    }
    if (!hasValidCallbackToken(request)) {
      response.status(403).send("Forbidden.");
      return;
    }

    const body = request.body ?? {};
    const receipt = String(body.TransID ?? "")
      .trim()
      .toUpperCase();
    const amount = Number(body.TransAmount);
    if (
      !/^[A-Z0-9]{1,32}$/.test(receipt) ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      String(body.BusinessShortCode) !== DARAJA_SHORTCODE.value()
    ) {
      response
        .status(400)
        .json({ ResultCode: 1, ResultDesc: "Invalid payment." });
      return;
    }

    const reference = normalizeReference(body.BillRefNumber);
    const transactionRef = db.collection("darajaTransactions").doc(receipt);
    const referenceRef = reference
      ? db.collection("paymentReferences").doc(reference)
      : null;
    const phone = String(body.MSISDN ?? "").replace(/\D/g, "");
    const baseRecord = {
      receipt,
      amount,
      reference: reference ?? String(body.BillRefNumber ?? "").slice(0, 40),
      transTime: String(body.TransTime ?? ""),
      phoneLast4: phone.slice(-4),
      adminUid: DARAJA_ADMIN_UID.value(),
      receivedAt: FieldValue.serverTimestamp(),
    };

    try {
      // Receipt IDs make repeated Daraja confirmation callbacks safe to retry.
      await db.runTransaction(async (transaction) => {
        const existing = await transaction.get(transactionRef);
        if (existing.exists) return;

        const referenceSnapshot = referenceRef
          ? await transaction.get(referenceRef)
          : null;
        const payment = referenceSnapshot?.data();
        const mapped =
          referenceSnapshot?.exists &&
          payment.status === "open" &&
          isSafeDocumentId(payment.chamaId) &&
          isSafeDocumentId(payment.memberId) &&
          Number.isSafeInteger(Number(payment.cycle)) &&
          amountMatches(amount, Number(payment.expectedAmount));

        let status = "unmatched";
        if (referenceSnapshot?.exists && payment.status === "paid") {
          status = "reference_already_used";
        } else if (
          referenceSnapshot?.exists &&
          payment.status === "open" &&
          !amountMatches(amount, Number(payment.expectedAmount))
        ) {
          status = "amount_mismatch";
        } else if (mapped) {
          status = "confirmed";
        }

        transaction.set(transactionRef, {
          ...baseRecord,
          status,
          ...(payment
            ? {
                adminUid: payment.adminUid,
                chamaId: payment.chamaId,
                memberId: payment.memberId,
                memberEmail: payment.memberEmail,
                memberName: payment.memberName,
              }
            : {}),
        });
        if (status !== "confirmed") return;

        const paymentRef = db
          .collection("chamas")
          .doc(payment.chamaId)
          .collection("payments")
          .doc(receipt);
        transaction.set(paymentRef, {
          receipt,
          reference,
          amount,
          memberId: payment.memberId,
          memberEmail: payment.memberEmail,
          memberName: payment.memberName,
          cycle: Number(payment.cycle),
          status: "confirmed",
          source: "daraja_c2b",
          transTime: baseRecord.transTime,
          receivedAt: FieldValue.serverTimestamp(),
        });
        transaction.update(referenceRef, {
          status: "paid",
          receipt,
          paidAt: FieldValue.serverTimestamp(),
        });
      });

      response.status(200).json({ ResultCode: 0, ResultDesc: "Accepted." });
    } catch (error) {
      logger.error("Could not save a Daraja C2B confirmation.", error);
      response.status(503).json({
        ResultCode: 1,
        ResultDesc: "Payment confirmation could not be saved.",
      });
    }
  },
);

export const initiateStkPush = onRequest(
  {
    region: REGION,
    secrets: [
      DARAJA_CONSUMER_KEY,
      DARAJA_CONSUMER_SECRET,
      DARAJA_CALLBACK_TOKEN,
      DARAJA_PASSKEY,
    ],
  },
  async (request, response) => {
    response.set("Access-Control-Allow-Origin", "*");
    response.set("Access-Control-Allow-Headers", "Authorization, Content-Type");
    if (request.method === "OPTIONS") {
      response.status(204).send("");
      return;
    }
    if (request.method !== "POST") {
      response.status(405).json({ error: "Method not allowed." });
      return;
    }

    const auth = await authorizeRestRequest(request);
    if (!auth) {
      response.status(401).json({ error: "Sign in first." });
      return;
    }

    const { chamaId, memberId, cycle, phone } = request.body ?? {};
    if (
      !isSafeDocumentId(chamaId) ||
      !isSafeDocumentId(memberId) ||
      !Number.isSafeInteger(Number(cycle))
    ) {
      response.status(400).json({ error: "Invalid payment details." });
      return;
    }

    const digits = String(phone ?? "").replace(/\D/g, "");
    const formattedPhone = digits.startsWith("0")
      ? `254${digits.slice(1)}`
      : digits.startsWith("254")
        ? digits
        : /^[17]/.test(digits)
          ? `254${digits}`
          : "";
    if (!/^254\d{9}$/.test(formattedPhone)) {
      response
        .status(400)
        .json({ error: "Enter a valid Kenyan phone number." });
      return;
    }

    const chamaRef = db.collection("chamas").doc(chamaId);
    const memberRef = chamaRef.collection("members").doc(memberId);
    const [chamaSnapshot, memberSnapshot] = await Promise.all([
      chamaRef.get(),
      memberRef.get(),
    ]);
    if (!chamaSnapshot.exists || !memberSnapshot.exists) {
      response.status(404).json({ error: "Chama member was not found." });
      return;
    }

    const chama = chamaSnapshot.data();
    const member = memberSnapshot.data();
    const email = String(auth.email ?? "")
      .trim()
      .toLowerCase();
    if (
      chama.adminUid !== auth.uid &&
      String(member.email ?? "")
        .trim()
        .toLowerCase() !== email
    ) {
      response.status(403).json({ error: "Payment access denied." });
      return;
    }
    if (
      Number(cycle) !== Number(chama.currentCycle) ||
      !Number.isFinite(Number(chama.contributionAmount))
    ) {
      response
        .status(400)
        .json({ error: "This contribution cycle is invalid." });
      return;
    }

    const reference = paymentReferenceFor(
      chamaId,
      memberId,
      Number(chama.currentCycle),
    );
    const amount = Number(chama.contributionAmount);
    const timestamp = stkDarajaTimestamp();
    const password = Buffer.from(
      `${DARAJA_SHORTCODE.value()}${DARAJA_PASSKEY.value()}${timestamp}`,
    ).toString("base64");

    try {
      const accessToken = await getAccessToken();
      const projectId = getApp().options.projectId;
      const token = encodeURIComponent(DARAJA_CALLBACK_TOKEN.value());
      const callbackUrl = `https://${REGION}-${projectId}.cloudfunctions.net/stkPushCallback?token=${token}`;
      const darajaResponse = await fetch(
        `${apiBaseUrl()}/mpesa/stkpush/v1/processrequest`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            BusinessShortCode: DARAJA_SHORTCODE.value(),
            Password: password,
            Timestamp: timestamp,
            TransactionType: "CustomerPayBillOnline",
            Amount: amount,
            PartyA: formattedPhone,
            PartyB: DARAJA_SHORTCODE.value(),
            PhoneNumber: formattedPhone,
            CallBackURL: callbackUrl,
            AccountReference: reference,
            TransactionDesc: `${chama.name ?? "Chama"} contribution`,
          }),
        },
      );
      const result = await darajaResponse.json();
      if (!darajaResponse.ok || String(result.ResponseCode) !== "0") {
        logger.error("Daraja STK Push request failed.", result);
        response.status(502).json({
          error: result.errorMessage || "Daraja could not start the payment.",
        });
        return;
      }

      await db
        .collection("stkPushRequests")
        .doc(result.CheckoutRequestID)
        .set({
          checkoutRequestId: result.CheckoutRequestID,
          merchantRequestId: result.MerchantRequestID,
          chamaId,
          memberId,
          memberEmail: member.email,
          memberName: member.name,
          adminUid: chama.adminUid,
          cycle: Number(chama.currentCycle),
          reference,
          expectedAmount: amount,
          phoneLast4: formattedPhone.slice(-4),
          status: "pending",
          createdBy: auth.uid,
          createdAt: FieldValue.serverTimestamp(),
        });

      response.status(200).json({
        checkoutRequestId: result.CheckoutRequestID,
        merchantRequestId: result.MerchantRequestID,
        status: "pending",
      });
    } catch (error) {
      logger.error("Could not initiate Daraja STK Push.", error);
      response.status(502).json({ error: "Could not contact Daraja." });
    }
  },
);

export const getStkPushStatus = onRequest(
  { region: REGION },
  async (request, response) => {
    response.set("Access-Control-Allow-Origin", "*");
    response.set("Access-Control-Allow-Headers", "Authorization");
    if (request.method === "OPTIONS") {
      response.status(204).send("");
      return;
    }
    if (request.method !== "GET") {
      response.status(405).json({ error: "Method not allowed." });
      return;
    }

    const auth = await authorizeRestRequest(request);
    if (!auth) {
      response.status(401).json({ error: "Sign in first." });
      return;
    }
    const checkoutRequestId = String(request.query.checkoutRequestId ?? "");
    if (!/^[_A-Za-z0-9-]{1,128}$/.test(checkoutRequestId)) {
      response.status(400).json({ error: "Invalid checkout request." });
      return;
    }

    const snapshot = await db
      .collection("stkPushRequests")
      .doc(checkoutRequestId)
      .get();
    if (!snapshot.exists) {
      response.status(404).json({ error: "Payment not found." });
      return;
    }
    const payment = snapshot.data();
    if (payment.createdBy !== auth.uid) {
      response.status(403).json({ error: "Payment access denied." });
      return;
    }
    response.status(200).json({
      status: payment.status,
      receipt: payment.receipt ?? null,
      message: payment.message ?? null,
    });
  },
);

export const stkPushCallback = onRequest(
  { region: REGION, secrets: [DARAJA_CALLBACK_TOKEN] },
  async (request, response) => {
    if (request.method !== "POST") {
      response.status(405).send("Method not allowed.");
      return;
    }
    if (!hasValidCallbackToken(request)) {
      response.status(403).send("Forbidden.");
      return;
    }

    const callback = request.body?.Body?.stkCallback;
    const checkoutRequestId = String(callback?.CheckoutRequestID ?? "");
    if (!/^[_A-Za-z0-9-]{1,128}$/.test(checkoutRequestId)) {
      response
        .status(400)
        .json({ ResultCode: 1, ResultDesc: "Invalid callback." });
      return;
    }

    try {
      // Ignore duplicate callbacks and only finalize requests still pending.
      await db.runTransaction(async (transaction) => {
        const requestRef = db
          .collection("stkPushRequests")
          .doc(checkoutRequestId);
        const requestSnapshot = await transaction.get(requestRef);
        if (!requestSnapshot.exists) return;
        const paymentRequest = requestSnapshot.data();
        if (paymentRequest.status !== "pending") return;

        if (Number(callback.ResultCode) !== 0) {
          transaction.update(requestRef, {
            status: "failed",
            message: String(callback.ResultDesc ?? "Payment failed."),
            completedAt: FieldValue.serverTimestamp(),
          });
          return;
        }

        const metadata = callback.CallbackMetadata?.Item ?? [];
        const values = Object.fromEntries(
          metadata
            .filter((item) => typeof item.Name === "string")
            .map((item) => [item.Name, item.Value]),
        );
        const receipt = String(values.MpesaReceiptNumber ?? "")
          .trim()
          .toUpperCase();
        const amount = Number(values.Amount);
        if (
          !/^[A-Z0-9]{1,32}$/.test(receipt) ||
          !amountMatches(amount, Number(paymentRequest.expectedAmount))
        ) {
          transaction.update(requestRef, {
            status: "failed",
            message: "Daraja returned an invalid receipt or amount.",
            completedAt: FieldValue.serverTimestamp(),
          });
          return;
        }

        const paymentRef = db
          .collection("chamas")
          .doc(paymentRequest.chamaId)
          .collection("payments")
          .doc(receipt);
        const referenceRef = db
          .collection("paymentReferences")
          .doc(paymentRequest.reference);
        transaction.set(paymentRef, {
          receipt,
          reference: paymentRequest.reference,
          amount,
          memberId: paymentRequest.memberId,
          memberEmail: paymentRequest.memberEmail,
          memberName: paymentRequest.memberName,
          cycle: Number(paymentRequest.cycle),
          status: "confirmed",
          source: "daraja_stk",
          receivedAt: FieldValue.serverTimestamp(),
        });
        transaction.update(requestRef, {
          status: "success",
          receipt,
          amount,
          message: "Payment confirmed.",
          completedAt: FieldValue.serverTimestamp(),
        });
        transaction.set(
          referenceRef,
          {
            chamaId: paymentRequest.chamaId,
            memberId: paymentRequest.memberId,
            memberEmail: paymentRequest.memberEmail,
            memberName: paymentRequest.memberName,
            adminUid: paymentRequest.adminUid,
            cycle: paymentRequest.cycle,
            expectedAmount: paymentRequest.expectedAmount,
            status: "paid",
            receipt,
            paidAt: FieldValue.serverTimestamp(),
            createdBy: paymentRequest.createdBy,
            createdAt: FieldValue.serverTimestamp(),
          },
          { merge: true },
        );
      });
      response.status(200).json({ ResultCode: 0, ResultDesc: "Accepted." });
    } catch (error) {
      logger.error("Could not process an STK Push callback.", error);
      response.status(503).json({
        ResultCode: 1,
        ResultDesc: "Could not save the payment result.",
      });
    }
  },
);

export const markCyclePaidOut = onCall({ region: REGION }, async (request) => {
  if (!request.auth) {
    throw new HttpsError(
      "unauthenticated",
      "Sign in before paying out a cycle.",
    );
  }
  const { chamaId } = request.data ?? {};
  if (!isSafeDocumentId(chamaId)) {
    throw new HttpsError("invalid-argument", "A valid chama ID is required.");
  }

  const chamaRef = db.collection("chamas").doc(chamaId);
  try {
    // One transaction prevents duplicate payouts or advancing the cycle twice.
    await db.runTransaction(async (transaction) => {
      const chamaSnapshot = await transaction.get(chamaRef);
      if (!chamaSnapshot.exists) {
        throw new HttpsError("not-found", "Chama was not found.");
      }

      const chama = chamaSnapshot.data();
      if (chama.adminUid !== request.auth.uid) {
        throw new HttpsError(
          "permission-denied",
          "Only this chama's administrator can pay out a cycle.",
        );
      }

      const cycle = Number(chama.currentCycle);
      const memberQuery = chamaRef
        .collection("members")
        .orderBy("createdAt", "asc");
      const paymentQuery = chamaRef
        .collection("payments")
        .where("cycle", "==", cycle);
      const payoutRef = chamaRef.collection("payouts").doc(String(cycle));
      const [membersSnapshot, paymentsSnapshot, payoutSnapshot] =
        await Promise.all([
          transaction.get(memberQuery),
          transaction.get(paymentQuery),
          transaction.get(payoutRef),
        ]);

      if (payoutSnapshot.exists) {
        throw new HttpsError(
          "already-exists",
          "This cycle has already been paid out.",
        );
      }
      if (membersSnapshot.empty) {
        throw new HttpsError(
          "failed-precondition",
          "Add members before paying out a cycle.",
        );
      }

      const totals = new Map();
      let totalPaid = 0;
      for (const payment of paymentsSnapshot.docs) {
        const data = payment.data();
        if (data.status !== "confirmed") continue;
        totals.set(
          data.memberId,
          (totals.get(data.memberId) ?? 0) + Number(data.amount),
        );
        totalPaid += Number(data.amount);
      }

      const contributionAmount = Number(chama.contributionAmount);
      const allContributed = membersSnapshot.docs.every(
        (member) => (totals.get(member.id) ?? 0) >= contributionAmount,
      );
      if (!allContributed) {
        throw new HttpsError(
          "failed-precondition",
          "Every member must have a confirmed contribution before payout.",
        );
      }

      const payoutIndex = Number(chama.payoutIndex ?? 0);
      const recipient =
        membersSnapshot.docs[payoutIndex % membersSnapshot.size];
      transaction.create(payoutRef, {
        cycle,
        memberId: recipient.id,
        memberName: recipient.data().name,
        amount: totalPaid,
        paidOutBy: request.auth.uid,
        paidAt: FieldValue.serverTimestamp(),
      });
      transaction.update(chamaRef, {
        currentCycle: cycle + 1,
        payoutIndex: (payoutIndex + 1) % membersSnapshot.size,
        updatedAt: FieldValue.serverTimestamp(),
      });
    });

    return { paidOut: true };
  } catch (error) {
    if (error instanceof HttpsError) throw error;
    logger.error("Could not mark the chama cycle as paid out.", error);
    throw new HttpsError("internal", "Could not pay out this cycle.");
  }
});
