import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import PaystackPop from "@paystack/inline-js";
import { useAuth } from "../Context/useAuth";

const PAYSTACK_PUBLIC_KEY = import.meta.env.VITE_PAYSTACK_PUBLIC_KEY ?? "";

export default function Dashboard() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  // UI & Chama State
  const [darkMode, setDarkMode] = useState(false);
  const [banner, setBanner] = useState(null);
  const [chamaName] = useState("UMOJA");
  const [cycle, setCycle] = useState(1);
  const contributionTarget = 50;
  const [paying, setPaying] = useState(false);
  const referenceCounter = useRef(0);

  const [members, setMembers] = useState([
    {
      id: "1",
      name: user?.displayName || "Chama Member",
      email: user?.email || "member@chamatrack.co.ke",
      paid: 0,
    },
  ]);

  const [contributions, setContributions] = useState([]);

  // Payment Form State
  const [selectedMemberId, setSelectedMemberId] = useState("1");
  const [phone, setPhone] = useState("");
  const [amount, setAmount] = useState("50");

  const selectedMember =
    members.find((m) => m.id === selectedMemberId) || members[0];

  // Derived Totals
  const totalConfirmed = members.reduce(
    (sum, member) => sum + Number(member.paid || 0),
    0,
  );
  const totalOwed = members.reduce(
    (sum, member) =>
      sum + Math.max(0, contributionTarget - Number(member.paid || 0)),
    0,
  );
  const selectedOutstanding = Math.max(
    0,
    contributionTarget - Number(selectedMember?.paid || 0),
  );
  const canPayOut = members.length > 0 && totalOwed === 0;

  const handlePaystackMpesa = (event) => {
    event.preventDefault();

    if (!PAYSTACK_PUBLIC_KEY) {
      setBanner({
        type: "error",
        text: "Set VITE_PAYSTACK_PUBLIC_KEY in .env.local before starting a payment.",
      });
      return;
    }

    if (!selectedMember) {
      setBanner({ type: "error", text: "Select a member before paying." });
      return;
    }

    const digits = phone.replace(/\D/g, "");
    const formattedPhone = digits.startsWith("0")
      ? `254${digits.slice(1)}`
      : digits.startsWith("254")
        ? digits
        : /^[17]/.test(digits)
          ? `254${digits}`
          : "";
    const numericAmount = Number(amount);

    if (!/^254\d{9}$/.test(formattedPhone)) {
      setBanner({ type: "error", text: "Enter a valid Kenyan mobile number." });
      return;
    }
    if (
      !Number.isFinite(numericAmount) ||
      numericAmount <= 0 ||
      numericAmount > selectedOutstanding
    ) {
      setBanner({
        type: "error",
        text: `Enter an amount between KES 1 and KES ${selectedOutstanding}.`,
      });
      return;
    }
    if (paying) return;

    const reference = `CHAMA_${cycle}_${Date.now()}_${++referenceCounter.current}`;
    const [firstName, ...lastNameParts] = selectedMember.name.split(" ");
    setPaying(true);

    try {
      new PaystackPop().newTransaction({
        key: PAYSTACK_PUBLIC_KEY,
        reference,
        email: selectedMember.email,
        amount: numericAmount * 100,
        currency: "KES",
        channels: ["mobile_money"],
        phone: formattedPhone,
        firstName,
        lastName: lastNameParts.join(" "),
        onSuccess: (response) => {
          setPaying(false);

          // Demo totals stay in browser memory; production needs server-side verification.
          setMembers((prev) =>
            prev.map((member) =>
              member.id === selectedMember.id
                ? { ...member, paid: Number(member.paid || 0) + numericAmount }
                : member,
            ),
          );

          setContributions((prev) => [
            {
              id: String(response.reference || reference),
              memberName: selectedMember.name,
              amount: numericAmount,
              reference: response.reference || reference,
              cycle,
              time: new Date().toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              }),
            },
            ...prev,
          ]);

          setBanner({
            type: "success",
            text: `Paystack reports KES ${numericAmount} as successful. Demo totals updated locally. Ref: ${response.reference || reference}`,
          });
        },
        onCancel: () => {
          setPaying(false);
          setBanner({
            type: "info",
            text: "Payment popup closed before completion.",
          });
        },
        onError: (error) => {
          setPaying(false);
          setBanner({
            type: "error",
            text: error.message || "Could not start the Paystack payment.",
          });
        },
      });
    } catch (error) {
      setPaying(false);
      setBanner({
        type: "error",
        text: error.message || "Could not open the Paystack payment window.",
      });
    }
  };

  const handleMarkCyclePaidOut = () => {
    if (members.length === 0 || totalOwed > 0) return;
    setCycle((c) => c + 1);
    setMembers((prev) => prev.map((m) => ({ ...m, paid: 0 })));
    setBanner({
      type: "success",
      text: `Cycle ${cycle} paid out! Started Cycle ${cycle + 1}.`,
    });
  };

  const handleSignOut = async () => {
    try {
      await logout();
      navigate("/login");
    } catch {
      setBanner({
        type: "error",
        text: "Could not sign out. Please try again.",
      });
    }
  };

  const theme = {
    bg: darkMode ? "#121212" : "#f8f9fa",
    card: darkMode ? "#1e1e1e" : "#ffffff",
    text: darkMode ? "#f1f1f1" : "#1a1a1a",
    muted: darkMode ? "#a0a0a0" : "#666666",
    border: darkMode ? "#333333" : "#e0e0e0",
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        backgroundColor: theme.bg,
        color: theme.text,
        padding: "24px 48px",
        fontFamily: "sans-serif",
      }}
    >
      {/* Top Bar */}
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          marginBottom: "12px",
        }}
      >
        <button
          onClick={() => setDarkMode(!darkMode)}
          style={{
            padding: "6px 12px",
            borderRadius: "6px",
            border: `1px solid ${theme.border}`,
            background: theme.card,
            color: theme.text,
            cursor: "pointer",
          }}
        >
          {darkMode ? "☀️ LIGHT MODE" : "🌙 DARK MODE"}
        </button>
      </div>

      {/* Header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "16px",
          flexWrap: "wrap",
          marginBottom: "20px",
        }}
      >
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <h1 style={{ margin: 0, fontSize: "28px" }}>{chamaName}</h1>
            <span
              style={{
                backgroundColor: "#1976d2",
                color: "#fff",
                padding: "4px 12px",
                borderRadius: "16px",
                fontSize: "12px",
                fontWeight: "bold",
              }}
            >
              Administrator
            </span>
          </div>
          <p
            style={{ margin: "4px 0 0", color: theme.muted, fontSize: "14px" }}
          >
            Weekly contributions · Cycle {cycle}
          </p>
        </div>

        <span
          style={{
            marginLeft: "16px",
            color: "#2e7d32",
            fontWeight: "bold",
            fontSize: "14px",
          }}
        >
          {PAYSTACK_PUBLIC_KEY
            ? "● PAYSTACK TEST MODE"
            : "● DEMO · PAYSTACK KEY NOT SET"}
        </span>

        <button
          onClick={handleSignOut}
          style={{
            background: "none",
            border: "none",
            color: "#1976d2",
            fontWeight: "bold",
            cursor: "pointer",
          }}
        >
          SIGN OUT
        </button>
      </div>

      {/* Status Banner */}
      {banner && (
        <div
          style={{
            padding: "12px 16px",
            borderRadius: "6px",
            marginBottom: "20px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            backgroundColor:
              banner.type === "error"
                ? "#fdecea"
                : banner.type === "success"
                  ? "#edf7ed"
                  : "#e8f4fd",
            color:
              banner.type === "error"
                ? "#611a15"
                : banner.type === "success"
                  ? "#1e4620"
                  : "#0d3c61",
          }}
        >
          <span>{banner.text}</span>
          <button
            onClick={() => setBanner(null)}
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              fontWeight: "bold",
            }}
          >
            ✕
          </button>
        </div>
      )}

      {/* Top 3 Stat Cards */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: "16px",
          marginBottom: "20px",
        }}
      >
        <div
          style={{
            background: theme.card,
            border: `1px solid ${theme.border}`,
            borderRadius: "8px",
            padding: "20px",
          }}
        >
          <div style={{ color: theme.muted, fontSize: "14px" }}>Members 👥</div>
          <div
            style={{ fontSize: "32px", fontWeight: "bold", marginTop: "8px" }}
          >
            {members.length}
          </div>
        </div>

        <div
          style={{
            background: theme.card,
            border: `1px solid ${theme.border}`,
            borderRadius: "8px",
            padding: "20px",
          }}
        >
          <div style={{ color: theme.muted, fontSize: "14px" }}>
            Confirmed contributions 💰
          </div>
          <div
            style={{
              fontSize: "32px",
              fontWeight: "bold",
              marginTop: "8px",
              color: "#2e7d32",
            }}
          >
            {totalConfirmed}
          </div>
        </div>

        <div
          style={{
            background: theme.card,
            border: `1px solid ${theme.border}`,
            borderRadius: "8px",
            padding: "20px",
          }}
        >
          <div style={{ color: theme.muted, fontSize: "14px" }}>
            Still owed 📋
          </div>
          <div
            style={{ fontSize: "32px", fontWeight: "bold", marginTop: "8px" }}
          >
            {totalOwed}
          </div>
        </div>
      </div>

      {/* Next Payout Banner */}
      <div
        style={{
          background: theme.card,
          border: `1px solid ${theme.border}`,
          borderRadius: "8px",
          padding: "20px",
          marginBottom: "20px",
          display: "flex",
          alignItems: "center",
          gap: "24px",
        }}
      >
        <div>
          <div style={{ fontWeight: "bold", fontSize: "16px" }}>
            Next payout
          </div>
          <div
            style={{ color: theme.muted, fontSize: "14px", marginTop: "4px" }}
          >
            {members[0]?.name} is next
          </div>
        </div>
        <button
          onClick={handleMarkCyclePaidOut}
          disabled={!canPayOut}
          style={{
            padding: "10px 16px",
            borderRadius: "6px",
            border: "none",
            backgroundColor: canPayOut ? "#1976d2" : "#e0e0e0",
            color: canPayOut ? "#fff" : "#888",
            fontWeight: "bold",
            cursor: canPayOut ? "pointer" : "not-allowed",
          }}
        >
          MARK CYCLE PAID OUT
        </button>
      </div>

      {/* Paystack M-Pesa Contribution Box */}
      <div
        style={{
          background: theme.card,
          border: `1px solid ${theme.border}`,
          borderRadius: "8px",
          padding: "20px",
          marginBottom: "20px",
        }}
      >
        <h3 style={{ margin: "0 0 12px" }}>Contribute via M-Pesa (Paystack)</h3>
        <form
          onSubmit={handlePaystackMpesa}
          style={{
            display: "flex",
            gap: "12px",
            flexWrap: "wrap",
            alignItems: "center",
          }}
        >
          <select
            value={selectedMemberId}
            onChange={(e) => setSelectedMemberId(e.target.value)}
            style={{
              padding: "10px",
              borderRadius: "6px",
              border: `1px solid ${theme.border}`,
            }}
          >
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>

          <input
            type="tel"
            placeholder="M-Pesa Phone (e.g. 0712345678)"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            autoComplete="tel"
            aria-label="M-Pesa phone number"
            required
            style={{
              padding: "10px",
              borderRadius: "6px",
              border: `1px solid ${theme.border}`,
              minWidth: "220px",
            }}
          />

          <input
            type="number"
            placeholder="Amount (KES)"
            min="1"
            max={selectedOutstanding}
            step="1"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
            style={{
              padding: "10px",
              borderRadius: "6px",
              border: `1px solid ${theme.border}`,
              width: "150px",
            }}
          />

          <button
            type="submit"
            style={{
              padding: "10px 20px",
              borderRadius: "6px",
              border: "none",
              backgroundColor: "#2e7d32",
              color: "#fff",
              fontWeight: "bold",
              cursor:
                paying || selectedOutstanding === 0 ? "not-allowed" : "pointer",
            }}
            disabled={paying || selectedOutstanding === 0}
          >
            {paying
              ? "WAITING FOR PAYMENT..."
              : `PAY KES ${Number(amount || 0).toLocaleString()}`}
          </button>
          <span style={{ color: theme.muted, fontSize: "13px" }}>
            KES {selectedOutstanding.toLocaleString()} remaining this cycle
          </span>
        </form>

        <p style={{ color: theme.muted, fontSize: "12px", marginBottom: 0 }}>
          Demo contributions are stored only in this browser session.
        </p>
      </div>

      <div
        style={{
          background: theme.card,
          border: `1px solid ${theme.border}`,
          borderRadius: "8px",
          padding: "20px",
        }}
      >
        <h3 style={{ margin: "0 0 12px" }}>Recent contributions</h3>
        {contributions.length === 0 ? (
          <p style={{ color: theme.muted, margin: 0 }}>
            No contributions recorded yet.
          </p>
        ) : (
          contributions.map((contribution) => (
            <div
              key={contribution.id}
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: "16px",
                padding: "12px 0",
                borderBottom: `1px solid ${theme.border}`,
              }}
            >
              <div>
                <strong>{contribution.memberName}</strong>
                <div
                  style={{
                    color: theme.muted,
                    fontSize: "12px",
                    marginTop: "4px",
                  }}
                >
                  Cycle {contribution.cycle} · Ref {contribution.reference} ·{" "}
                  {contribution.time}
                </div>
              </div>
              <strong>KES {contribution.amount.toLocaleString()}</strong>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
