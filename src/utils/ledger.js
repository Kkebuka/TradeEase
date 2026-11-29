// Debt maths shared by Home and Ledger.
//
// A debt entry may carry an optional `dueDate` stored as a plain 'YYYY-MM-DD'
// string (no timezone shifting). A debt is overdue the day AFTER its due date.
// Payments are applied to the earliest-due overdue debts first, so a debtor is
// only "overdue" if what they've paid doesn't cover everything already past due.

export function todayKey(now = new Date()) {
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${m}-${d}`;
}

export function formatDueDate(dueDate) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate || '')) return '';
  const [y, m, d] = dueDate.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' });
}

export function getDebtorSummary(debtor, now = new Date()) {
  const totalDebt = debtor.debts.reduce((sum, d) => sum + Number(d.amount), 0);
  const totalPaid = debtor.payments.reduce((sum, p) => sum + Number(p.amount), 0);
  const outstanding = totalDebt - totalPaid;
  const percentPaid = totalDebt > 0 ? Math.round((totalPaid / totalDebt) * 100) : 0;

  const today = todayKey(now);
  const pastDue = debtor.debts
    .filter((d) => d.dueDate && d.dueDate < today)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  let paidLeft = totalPaid;
  const overdueIds = new Set();
  let overdueAmount = 0;
  let overdueSince = null;
  for (const debt of pastDue) {
    const amount = Number(debt.amount);
    const covered = Math.min(paidLeft, amount);
    paidLeft -= covered;
    if (amount - covered > 0) {
      overdueIds.add(debt.id);
      overdueAmount += amount - covered;
      overdueSince = overdueSince || debt.dueDate;
    }
  }
  overdueAmount = Math.max(0, Math.min(overdueAmount, outstanding));

  const nextDueDate = outstanding > 0
    ? debtor.debts
      .map((d) => d.dueDate)
      .filter((due) => due && due >= today)
      .sort()[0] || null
    : null;

  return {
    totalDebt,
    totalPaid,
    outstanding,
    percentPaid,
    overdueAmount,
    isOverdue: overdueAmount > 0,
    overdueSince,
    overdueIds,
    nextDueDate,
  };
}
