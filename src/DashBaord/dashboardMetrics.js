export function getContributionTotals(payments) {
  const totals = new Map();

  for (const payment of payments) {
    const amount = Number(payment.amount);
    if (
      payment.status !== "confirmed" ||
      !payment.memberId ||
      !Number.isFinite(amount) ||
      amount <= 0
    ) {
      continue;
    }

    totals.set(payment.memberId, (totals.get(payment.memberId) ?? 0) + amount);
  }

  return Object.fromEntries(totals);
}
