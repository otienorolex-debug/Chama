import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Container,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import DarkModeOutlinedIcon from "@mui/icons-material/DarkModeOutlined";
import LightModeOutlinedIcon from "@mui/icons-material/LightModeOutlined";
import LogoutOutlinedIcon from "@mui/icons-material/LogoutOutlined";
import { getFunctions, httpsCallable } from "firebase/functions";
import {
  addDoc,
  collection,
  collectionGroup,
  doc,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  where,
} from "firebase/firestore";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../Context/useAuth";
import { db } from "../Firebase";
import ChamaSetup from "./components/ChamaSetup";
import ContributionsPanel from "./components/ContributionsPanel";
import MembersPanel from "./components/MembersPanel";
import PaystackPayment from "./components/PaystackPayment";
import PayoutCard from "./components/PayoutCard";
import SummaryCards from "./components/SummaryCards";
import { getContributionTotals } from "./dashboardMetrics";

const functions = getFunctions(undefined, "us-central1");
const EMPTY_LIST = [];
const localDemoMode = import.meta.env.DEV;
const paystackTestMode =
  !localDemoMode &&
  import.meta.env.VITE_PAYSTACK_PUBLIC_KEY?.startsWith("pk_test_");

export default function Dashboard({ darkMode, onToggleTheme }) {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const normalizedEmail = (user.email ?? "").trim().toLowerCase();
  const [ownedChamas, setOwnedChamas] = useState([]);
  const [memberships, setMemberships] = useState([]);
  const [adminLoaded, setAdminLoaded] = useState(false);
  const [membershipsLoaded, setMembershipsLoaded] = useState(false);
  const [chamaState, setChamaState] = useState({ id: null, data: null });
  const [membersState, setMembersState] = useState({
    chamaId: null,
    members: [],
  });
  const [paymentsState, setPaymentsState] = useState({
    chamaId: null,
    cycle: null,
    payments: [],
  });
  const [notice, setNotice] = useState(null);
  const [payoutLoading, setPayoutLoading] = useState(false);
  const [logoutLoading, setLogoutLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [payingMemberId, setPayingMemberId] = useState("");
  const [demoPayments, setDemoPayments] = useState([]);

  const activeMembership = memberships[0];
  const activeChamaId = ownedChamas[0]?.id ?? activeMembership?.chamaId ?? null;
  const chama = chamaState.id === activeChamaId ? chamaState.data : null;
  const members =
    membersState.chamaId === activeChamaId ? membersState.members : EMPTY_LIST;
  const payingMember =
    members.find((member) => member.id === payingMemberId) ??
    members[0] ??
    null;
  const isAdmin = chama?.adminUid === user.uid;
  const memberId = isAdmin ? null : activeMembership?.memberId;
  const cycle = Number(chama?.currentCycle ?? 1);
  const firestorePayments =
    paymentsState.chamaId === activeChamaId && paymentsState.cycle === cycle
      ? paymentsState.payments
      : EMPTY_LIST;
  const payments = useMemo(() => {
    if (!localDemoMode) return firestorePayments;
    return [
      ...firestorePayments,
      ...demoPayments.filter(
        (payment) =>
          payment.chamaId === activeChamaId && payment.cycle === cycle,
      ),
    ];
  }, [activeChamaId, cycle, demoPayments, firestorePayments]);
  const contributionAmount = Number(chama?.contributionAmount ?? 0);

  useEffect(() => {
    const unsubscribe = onSnapshot(
      query(collection(db, "chamas"), where("adminUid", "==", user.uid)),
      (snapshot) => {
        setOwnedChamas(
          snapshot.docs.map((chamaDoc) => ({
            ...chamaDoc.data(),
            id: chamaDoc.id,
          })),
        );
        setAdminLoaded(true);
      },
      (error) => {
        setNotice({ type: "error", text: error.message });
        setAdminLoaded(true);
      },
    );
    return unsubscribe;
  }, [user.uid]);

  useEffect(() => {
    const unsubscribe = onSnapshot(
      query(
        collectionGroup(db, "members"),
        where("email", "==", normalizedEmail),
      ),
      (snapshot) => {
        setMemberships(
          snapshot.docs.map((memberDoc) => ({
            ...memberDoc.data(),
            memberId: memberDoc.id,
            chamaId: memberDoc.ref.parent.parent.id,
          })),
        );
        setMembershipsLoaded(true);
      },
      (error) => {
        setNotice({ type: "error", text: error.message });
        setMembershipsLoaded(true);
      },
    );
    return unsubscribe;
  }, [normalizedEmail]);

  useEffect(() => {
    if (!activeChamaId) return undefined;
    const unsubscribe = onSnapshot(
      doc(db, "chamas", activeChamaId),
      (snapshot) => {
        setChamaState({
          id: activeChamaId,
          data: snapshot.exists()
            ? { ...snapshot.data(), id: snapshot.id }
            : null,
        });
      },
      (error) => {
        setNotice({ type: "error", text: error.message });
        setChamaState({ id: activeChamaId, data: null });
      },
    );
    return unsubscribe;
  }, [activeChamaId]);

  useEffect(() => {
    if (!chama || !activeChamaId) return undefined;

    const membersCollection = collection(
      db,
      "chamas",
      activeChamaId,
      "members",
    );
    const membersQuery = isAdmin
      ? query(membersCollection, orderBy("createdAt", "asc"))
      : doc(membersCollection, memberId ?? normalizedEmail);

    const unsubscribe = onSnapshot(
      membersQuery,
      (snapshot) => {
        if (isAdmin) {
          setMembersState({
            chamaId: activeChamaId,
            members: snapshot.docs.map((memberDoc) => ({
              ...memberDoc.data(),
              id: memberDoc.id,
            })),
          });
        } else {
          setMembersState({
            chamaId: activeChamaId,
            members: snapshot.exists()
              ? [{ ...snapshot.data(), id: snapshot.id }]
              : [],
          });
        }
      },
      (error) => setNotice({ type: "error", text: error.message }),
    );
    return unsubscribe;
  }, [activeChamaId, chama, isAdmin, memberId, normalizedEmail]);

  useEffect(() => {
    if (!chama || !activeChamaId) return undefined;

    const paymentsCollection = collection(
      db,
      "chamas",
      activeChamaId,
      "payments",
    );
    const paymentsQuery = isAdmin
      ? query(paymentsCollection, where("cycle", "==", cycle))
      : query(
          paymentsCollection,
          where("memberEmail", "==", normalizedEmail),
          where("cycle", "==", cycle),
        );

    const unsubscribe = onSnapshot(
      paymentsQuery,
      (snapshot) =>
        setPaymentsState({
          chamaId: activeChamaId,
          cycle,
          payments: snapshot.docs.map((paymentDoc) => ({
            ...paymentDoc.data(),
            id: paymentDoc.id,
          })),
        }),
      (error) => setNotice({ type: "error", text: error.message }),
    );
    return unsubscribe;
  }, [activeChamaId, chama, cycle, isAdmin, normalizedEmail]);

  const paidByMember = useMemo(
    () => getContributionTotals(payments),
    [payments],
  );
  const totals = useMemo(
    () => ({
      confirmed: payments.reduce(
        (sum, payment) =>
          sum + (payment.status === "confirmed" ? Number(payment.amount) : 0),
        0,
      ),
      owed: members.reduce(
        (sum, member) =>
          sum +
          Math.max(0, contributionAmount - (paidByMember[member.id] ?? 0)),
        0,
      ),
    }),
    [contributionAmount, members, paidByMember, payments],
  );
  const myPaid = memberId ? (paidByMember[memberId] ?? 0) : 0;
  const recipient = members.length
    ? members[Number(chama?.payoutIndex ?? 0) % members.length]
    : null;
  const readyToPayout =
    isAdmin &&
    members.length > 0 &&
    members.every(
      (member) => (paidByMember[member.id] ?? 0) >= contributionAmount,
    );
  const loading =
    !adminLoaded ||
    !membershipsLoaded ||
    (Boolean(activeChamaId) && chamaState.id !== activeChamaId);

  const createChama = async (group) => {
    setCreating(true);
    try {
      await addDoc(collection(db, "chamas"), {
        name: group.name.trim(),
        contributionAmount: group.amount,
        frequency: group.frequency,
        adminUid: user.uid,
        adminEmail: normalizedEmail,
        currentCycle: 1,
        payoutIndex: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      setNotice({ type: "error", text: error.message });
    } finally {
      setCreating(false);
    }
  };

  const addMember = async ({ name, email }) => {
    const memberEmail = email.trim().toLowerCase();
    const memberRef = doc(db, "chamas", activeChamaId, "members", memberEmail);
    try {
      await runTransaction(db, async (transaction) => {
        const existingMember = await transaction.get(memberRef);
        if (existingMember.exists()) {
          throw new Error("A member with this email is already in the chama.");
        }
        transaction.set(memberRef, {
          name: name.trim(),
          email: memberEmail,
          createdAt: serverTimestamp(),
        });
      });
      setNotice({
        type: "success",
        text: `${name.trim()} was added to ${chama.name}.`,
      });
      return true;
    } catch (error) {
      setNotice({ type: "error", text: error.message });
      return false;
    }
  };

  const recordDemoPayment = (payment) => {
    setDemoPayments((currentPayments) => [
      ...currentPayments,
      {
        ...payment,
        id: payment.reference,
        receipt: "Demo",
        chamaId: activeChamaId,
        cycle,
        status: "confirmed",
        source: "demo",
        receivedAt: new Date(),
      },
    ]);
  };

  const markCyclePaidOut = async () => {
    if (!readyToPayout || payoutLoading) return;
    if (localDemoMode) {
      setNotice({
        type: "info",
        text: "Payout processing is disabled in local demo mode.",
      });
      return;
    }
    setPayoutLoading(true);
    try {
      await httpsCallable(
        functions,
        "markCyclePaidOut",
      )({
        chamaId: activeChamaId,
      });
      setNotice({
        type: "success",
        text: `Cycle ${cycle} was paid out. The next cycle is now open.`,
      });
    } catch (error) {
      setNotice({ type: "error", text: error.message });
    } finally {
      setPayoutLoading(false);
    }
  };

  const signOut = async () => {
    setLogoutLoading(true);
    try {
      await logout();
      navigate("/login");
    } catch (error) {
      setNotice({ type: "error", text: error.message });
    } finally {
      setLogoutLoading(false);
    }
  };

  if (loading) {
    return (
      <Box className="grid min-h-screen place-items-center">
        <CircularProgress aria-label="Loading chama dashboard" />
      </Box>
    );
  }

  if (!chama) {
    return (
      <Container maxWidth="md" className="py-10">
        {notice && (
          <Alert severity={notice.type} sx={{ mb: 3 }}>
            {notice.text}
          </Alert>
        )}
        {creating ? (
          <Box className="grid min-h-64 place-items-center">
            <CircularProgress aria-label="Creating chama" />
          </Box>
        ) : (
          <ChamaSetup onCreate={createChama} />
        )}
      </Container>
    );
  }

  return (
    <Box className="min-h-screen" sx={{ bgcolor: "background.default" }}>
      <Container maxWidth="xl" sx={{ maxWidth: "1280px !important", py: 3 }}>
        <Stack spacing={2.25}>
          <Stack
            direction={{ xs: "column", sm: "row" }}
            justifyContent="space-between"
            alignItems={{ xs: "flex-start", sm: "center" }}
            spacing={1.5}
          >
            <Box sx={{ minWidth: 0 }}>
              <Stack direction="row" alignItems="center" spacing={1}>
                <Typography variant="h4" fontWeight={750} noWrap>
                  {chama.name}
                </Typography>
                <Chip
                  label={isAdmin ? "Administrator" : "Member"}
                  color="primary"
                  size="small"
                  sx={{ fontWeight: 700 }}
                />
              </Stack>
              <Typography color="text.secondary" variant="body2">
                {chama.frequency} contributions · Cycle {cycle}
              </Typography>
            </Box>

            <Stack
              direction="row"
              alignItems="center"
              spacing={{ xs: 0.5, sm: 1.5 }}
            >
              {localDemoMode ? (
                <Typography
                  variant="body2"
                  sx={{
                    color: "warning.dark",
                    fontSize: 13,
                    fontWeight: 700,
                    whiteSpace: "nowrap",
                    display: { xs: "none", sm: "block" },
                  }}
                >
                  LOCAL DEMO · NO PAYMENT PROCESSED
                </Typography>
              ) : (
                paystackTestMode && (
                  <Typography
                    variant="body2"
                    sx={{
                      color: "success.main",
                      fontSize: 13,
                      fontWeight: 700,
                      whiteSpace: "nowrap",
                      display: { xs: "none", sm: "block" },
                    }}
                  >
                    <Box component="span" sx={{ mr: 0.75 }}>
                      ●
                    </Box>
                    PAYSTACK TEST MODE
                  </Typography>
                )
              )}
              <Tooltip title={`Switch to ${darkMode ? "light" : "dark"} mode`}>
                <IconButton
                  onClick={onToggleTheme}
                  aria-label={`Switch to ${darkMode ? "light" : "dark"} mode`}
                  size="small"
                  sx={{ border: 1, borderColor: "divider" }}
                >
                  {darkMode ? (
                    <LightModeOutlinedIcon fontSize="small" />
                  ) : (
                    <DarkModeOutlinedIcon fontSize="small" />
                  )}
                </IconButton>
              </Tooltip>
              <Button
                startIcon={<LogoutOutlinedIcon />}
                onClick={signOut}
                disabled={logoutLoading}
                aria-label="Sign out"
                size="small"
                sx={{ whiteSpace: "nowrap" }}
              >
                {logoutLoading ? "Signing out..." : "Sign out"}
              </Button>
            </Stack>
          </Stack>

          {notice && (
            <Alert
              severity={notice.type}
              onClose={() => setNotice(null)}
              role="status"
            >
              {notice.text}
            </Alert>
          )}

          <SummaryCards
            isAdmin={isAdmin}
            memberCount={members.length}
            confirmedTotal={totals.confirmed}
            owedTotal={totals.owed}
            myPaid={myPaid}
            contributionAmount={contributionAmount}
          />

          {isAdmin ? (
            <>
              <PayoutCard
                recipient={recipient}
                ready={readyToPayout}
                loading={payoutLoading}
                demoMode={localDemoMode}
                onPayOut={markCyclePaidOut}
              />
              {payingMember ? (
                <PaystackPayment
                  chamaId={activeChamaId}
                  memberId={payingMember.id}
                  memberName={payingMember.name}
                  memberEmail={payingMember.email}
                  members={members}
                  selectedMemberId={payingMember.id}
                  onSelectedMemberChange={setPayingMemberId}
                  demoMode={localDemoMode}
                  onDemoPayment={recordDemoPayment}
                  cycle={cycle}
                  amount={Math.max(
                    0,
                    contributionAmount - (paidByMember[payingMember.id] ?? 0),
                  )}
                  paid={
                    (paidByMember[payingMember.id] ?? 0) >= contributionAmount
                  }
                />
              ) : (
                <Alert severity="info">
                  Add a member before collecting contributions.
                </Alert>
              )}
              <ContributionsPanel payments={payments} isAdmin />
              <MembersPanel
                members={members}
                contributionAmount={contributionAmount}
                paidByMember={paidByMember}
                onAddMember={addMember}
              />
            </>
          ) : (
            <Stack spacing={2}>
              {memberId && (
                <PaystackPayment
                  chamaId={activeChamaId}
                  memberId={memberId}
                  memberName={members[0]?.name}
                  memberEmail={normalizedEmail}
                  members={EMPTY_LIST}
                  demoMode={localDemoMode}
                  onDemoPayment={recordDemoPayment}
                  cycle={cycle}
                  amount={Math.max(0, contributionAmount - myPaid)}
                  paid={myPaid >= contributionAmount}
                />
              )}
              <ContributionsPanel payments={payments} isAdmin={false} />
            </Stack>
          )}
        </Stack>
      </Container>
    </Box>
  );
}
