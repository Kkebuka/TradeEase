import { useMemo, useState } from 'react';
import AnimatedNaira from '../components/AnimatedNaira';
import BackButton from '../components/BackButton';
import { useModal } from '../components/Modal';
import NumericInput from '../components/NumericInput';
import { useToast } from '../components/Toast';
import { formatDate, formatNaira, formatShortDate, generateId, shareSignature } from '../utils/helpers';
import { formatDueDate, getDebtorSummary, todayKey } from '../utils/ledger';
import { celebrate } from '../utils/motion';
import { getBusinessProfile, getDebtors, saveDebtors } from '../utils/storage';

// Optional due-date field used by the "add debt" sheets. Returns an error message or ''.
function validateDueDate(dueDate, debtDate) {
  if (!dueDate) return '';
  if (debtDate && dueDate < debtDate) return "Due date can't be before the debt date";
  return '';
}

function DueDateField({ onChange }) {
  return (
    <div className="field">
      <label className="field-label">Due date (optional)</label>
      <input className="field-input" type="date" onChange={(e) => onChange(e.target.value)} />
      <small className="muted">Turns red in your ledger if it isn't paid by then.</small>
    </div>
  );
}

function getTimestampFromId(id = '') {
  const match = String(id).match(/_(\d{10,})_/);
  return match ? Number(match[1]) : 0;
}

function getEntryOrder(entry) {
  const created = new Date(entry.createdAt || '').getTime();
  if (Number.isFinite(created) && created > 0) return created;
  const fromId = getTimestampFromId(entry.id);
  if (fromId > 0) return fromId;
  const fromDate = new Date(entry.date || '').getTime();
  return Number.isFinite(fromDate) ? fromDate : 0;
}

function timelineForDebtor(debtor, overdueIds = new Set()) {
  const debtEntries = debtor.debts.map((entry) => ({
    id: entry.id,
    date: entry.date,
    createdAt: entry.createdAt,
    amount: entry.amount,
    type: overdueIds.has(entry.id) ? 'debt-overdue' : 'debt',
    text: `${entry.isInitial ? 'Debt added' : 'More goods'} · ${formatShortDate(entry.date)} · +${formatNaira(entry.amount)}${entry.description ? ` — ${entry.description}` : ''}${entry.dueDate ? ` · ${overdueIds.has(entry.id) ? 'was due' : 'due'} ${formatDueDate(entry.dueDate)}` : ''}`
  }));

  const paymentEntries = debtor.payments.map((entry) => ({
    id: entry.id,
    date: entry.date,
    createdAt: entry.createdAt,
    amount: entry.amount,
    type: 'payment',
    text: `Payment received · ${formatShortDate(entry.date)} · ${formatNaira(entry.amount)}${entry.note ? ` — ${entry.note}` : ''}`
  }));

  // Oldest -> newest, with same-day events ordered by creation sequence.
  return [...debtEntries, ...paymentEntries].sort((a, b) => {
    const dateA = new Date(a.date || '').getTime();
    const dateB = new Date(b.date || '').getTime();
    if (dateA !== dateB) return dateA - dateB;
    return getEntryOrder(a) - getEntryOrder(b);
  });
}

export default function Ledger({ onNavigate }) {
  const [debtors, setDebtors] = useState(getDebtors());
  const [sortBy, setSortBy] = useState('highest');
  const [activeDebtorId, setActiveDebtorId] = useState(null);
  const [timelineExpanded, setTimelineExpanded] = useState(false);
  const { showToast } = useToast();
  const { openModal } = useModal();

  const activeDebtor = debtors.find((debtor) => debtor.id === activeDebtorId) || null;

  const sortedDebtors = useMemo(() => {
    const copy = [...debtors];
    if (sortBy === 'recent') {
      return copy.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }
    if (sortBy === 'name') {
      return copy.sort((a, b) => a.name.localeCompare(b.name));
    }
    return copy.sort((a, b) => getDebtorSummary(b).outstanding - getDebtorSummary(a).outstanding);
  }, [debtors, sortBy]);

  const { totalOutstanding, totalOverdue, overdueCount, owingCount } = debtors.reduce((acc, debtor) => {
    const summary = getDebtorSummary(debtor);
    acc.totalOutstanding += summary.outstanding;
    if (summary.outstanding > 0) acc.owingCount += 1;
    acc.totalOverdue += summary.overdueAmount;
    if (summary.isOverdue) acc.overdueCount += 1;
    return acc;
  }, { totalOutstanding: 0, totalOverdue: 0, overdueCount: 0, owingCount: 0 });

  const persist = (nextDebtors) => {
    setDebtors(nextDebtors);
    saveDebtors(nextDebtors);
  };

  const addDebtor = () => {
    openModal(({ closeModal }) => {
      let payload = {
        name: '',
        amount: '',
        description: '',
        date: todayKey(),
        dueDate: ''
      };

      return (
        <div className="stack">
          <h3>Add Debtor</h3>
          <div className="field"><label className="field-label">Name</label><input className="field-input" onChange={(e) => { payload.name = e.target.value; }} /></div>
          <div className="field"><label className="field-label">Original Amount Owed (₦)</label><NumericInput value={payload.amount} onValueChange={(value) => { payload.amount = value; }} /></div>
          <div className="field"><label className="field-label">What is this debt for?</label><input className="field-input" onChange={(e) => { payload.description = e.target.value; }} /></div>
          <div className="field"><label className="field-label">Date debt started</label><input className="field-input" type="date" defaultValue={payload.date} onChange={(e) => { payload.date = e.target.value; }} /></div>
          <DueDateField onChange={(value) => { payload.dueDate = value; }} />
          <button
            className="btn btn-primary"
            onClick={() => {
              if (!payload.name.trim() || Number(payload.amount) <= 0) {
                showToast('Fill required debtor fields', 'error');
                return;
              }
              const dueError = validateDueDate(payload.dueDate, payload.date);
              if (dueError) {
                showToast(dueError, 'error');
                return;
              }
              const next = {
                id: generateId('debt'),
                name: payload.name.trim(),
                createdAt: new Date().toISOString(),
                isPaid: false,
                debts: [{ id: generateId('dbt'), amount: Number(payload.amount), description: payload.description, date: new Date(payload.date).toISOString(), dueDate: payload.dueDate || null, isInitial: true, createdAt: new Date().toISOString() }],
                payments: []
              };
              const nextDebtors = [next, ...debtors];
              persist(nextDebtors);
              showToast(`${next.name} added to ledger ✓`);
              closeModal();
            }}
          >
            Add to Ledger
          </button>
          <button className="btn btn-secondary" onClick={closeModal}>Cancel</button>
        </div>
      );
    });
  };

  const recordPayment = (debtor) => {
    openModal(({ closeModal }) => {
      const summary = getDebtorSummary(debtor);
      let payload = { amount: '', date: new Date().toISOString().slice(0, 10), note: '' };

      return (
        <div className="stack">
          <h3>Record Payment</h3>
          <div className="field"><label className="field-label">Amount Paid (₦)</label><NumericInput value={payload.amount} onValueChange={(value) => { payload.amount = value; }} /></div>
          <div className="field"><label className="field-label">Date</label><input className="field-input" type="date" defaultValue={payload.date} onChange={(e) => { payload.date = e.target.value; }} /></div>
          <div className="field"><label className="field-label">Note</label><input className="field-input" onChange={(e) => { payload.note = e.target.value; }} /></div>
          <button
            className="btn btn-primary"
            onClick={() => {
              const amount = Number(payload.amount);
              if (amount <= 0) {
                showToast('Enter a valid payment amount', 'error');
                return;
              }
              if (amount > summary.outstanding) {
                showToast(`Payment exceeds outstanding balance of ${formatNaira(summary.outstanding)}`, 'error');
                return;
              }
              const nextDebtors = debtors.map((row) => {
                if (row.id !== debtor.id) return row;
                const nextRow = {
                  ...row,
                  payments: [...row.payments, { id: generateId('pay'), amount, date: new Date(payload.date).toISOString(), note: payload.note, createdAt: new Date().toISOString() }]
                };
                return { ...nextRow, isPaid: getDebtorSummary(nextRow).outstanding <= 0 };
              });
              persist(nextDebtors);
              if (amount >= summary.outstanding) {
                celebrate();
                showToast(`🎉 ${debtor.name} has paid in full`);
              } else {
                showToast('Payment recorded ✓');
              }
              closeModal();
            }}
          >
            Save Payment
          </button>
          <button className="btn btn-secondary" onClick={closeModal}>Cancel</button>
        </div>
      );
    });
  };

  const addMoreDebt = (debtor) => {
    openModal(({ closeModal }) => {
      let payload = { amount: '', description: '', date: todayKey(), dueDate: '' };
      return (
        <div className="stack">
          <h3>Add More Debt</h3>
          <div className="field"><label className="field-label">New Amount to Add (₦)</label><NumericInput value={payload.amount} onValueChange={(value) => { payload.amount = value; }} /></div>
          <div className="field"><label className="field-label">What is this for?</label><input className="field-input" onChange={(e) => { payload.description = e.target.value; }} /></div>
          <div className="field"><label className="field-label">Date</label><input className="field-input" type="date" defaultValue={payload.date} onChange={(e) => { payload.date = e.target.value; }} /></div>
          <DueDateField onChange={(value) => { payload.dueDate = value; }} />
          <button
            className="btn btn-primary"
            onClick={() => {
              const amount = Number(payload.amount);
              if (amount <= 0) {
                showToast('Enter a valid debt amount', 'error');
                return;
              }
              const dueError = validateDueDate(payload.dueDate, payload.date);
              if (dueError) {
                showToast(dueError, 'error');
                return;
              }
              const nextDebtors = debtors.map((row) => row.id === debtor.id ? {
                ...row,
                debts: [...row.debts, { id: generateId('dbt'), amount, description: payload.description, date: new Date(payload.date).toISOString(), dueDate: payload.dueDate || null, isInitial: false, createdAt: new Date().toISOString() }],
                isPaid: false
              } : row);
              persist(nextDebtors);
              showToast(`${formatNaira(amount)} added to ${debtor.name}'s balance ✓`);
              closeModal();
            }}
          >
            Add to Debt
          </button>
          <button className="btn btn-secondary" onClick={closeModal}>Cancel</button>
        </div>
      );
    });
  };

  const sendWhatsAppStatement = (debtor) => {
    const summary = getDebtorSummary(debtor);
    const businessName = getBusinessProfile()?.name || 'Our Store';
    const today = formatDate(new Date().toISOString());
    const debtLines = debtor.debts
      .map((d) => `  • ${formatDate(d.date)}: +${formatNaira(d.amount)}${d.description ? ` (${d.description})` : ''}${d.dueDate ? ` — due ${formatDueDate(d.dueDate)}` : ''}`)
      .join('\n');
    const paymentLines = debtor.payments.length
      ? debtor.payments.map((p) => `  • ${formatDate(p.date)}: -${formatNaira(p.amount)}${p.note ? ` (${p.note})` : ''}`).join('\n')
      : '  • No payments recorded yet';

    const message = `━━━━━━━━━━━━━━━━━━━━━━━━\n🏪 *${businessName.toUpperCase()}*\n📋 *ACCOUNT STATEMENT*\n📅 Date: ${today}\n━━━━━━━━━━━━━━━━━━━━━━━━\n\nDear _${debtor.name}_,\n\nPlease find your account summary below:\n\n_GOODS RECEIVED:_\n${debtLines}\n\n_PAYMENTS MADE:_\n${paymentLines}\n\n━━━━━━━━━━━━━━━━━━━━━━━━\nTotal Goods: _${formatNaira(summary.totalDebt)}_\nTotal Paid: _${formatNaira(summary.totalPaid)}_\n_BALANCE DUE: ${formatNaira(summary.outstanding)}_\n━━━━━━━━━━━━━━━━━━━━━━━━\n\nKindly settle your outstanding balance at your earliest convenience.\n\nThank you for your business! 🙏\n\n${shareSignature()}`;

    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank');
  };

  const markPaid = (debtor) => {
    openModal(({ closeModal }) => (
      <div className="stack">
        <h3>Mark {debtor.name} as fully paid?</h3>
        <button
          className="btn btn-primary"
          onClick={() => {
            const summary = getDebtorSummary(debtor);
            if (summary.outstanding <= 0) {
              showToast('This debtor is already fully paid', 'warning');
              closeModal();
              return;
            }
            const nextDebtors = debtors.map((row) => row.id === debtor.id ? {
              ...row,
              payments: [...row.payments, { id: generateId('pay'), amount: summary.outstanding, date: new Date().toISOString(), note: 'Marked as fully paid', createdAt: new Date().toISOString() }],
              isPaid: true
            } : row);
            persist(nextDebtors);
            celebrate();
            showToast(`🎉 ${debtor.name} marked as paid`);
            closeModal();
          }}
        >
          Confirm
        </button>
        <button className="btn btn-secondary" onClick={closeModal}>Cancel</button>
      </div>
    ));
  };

  const deleteDebtor = (debtorId) => {
    openModal(({ closeModal }) => (
      <div className="stack">
        <h3>Delete debtor permanently?</h3>
        <button
          className="btn btn-danger"
          onClick={() => {
            const nextDebtors = debtors.filter((row) => row.id !== debtorId);
            persist(nextDebtors);
            setActiveDebtorId(null);
            showToast('Debtor removed', 'warning');
            closeModal();
          }}
        >
          Delete Debtor
        </button>
        <button className="btn btn-secondary" onClick={closeModal}>Cancel</button>
      </div>
    ));
  };

  if (!activeDebtor) {
    return (
      <main className="stack page-anim-enter">
        <header className="page-header">
          <div className="row"><BackButton onClick={() => onNavigate('home')} /><h2 className="page-title">Oni Gbese</h2></div>
        </header>

        <section className="card" style={{ borderColor: `rgba(var(--${totalOverdue ? 'red' : totalOutstanding ? 'amber' : 'green'}-rgb), 0.35)` }}>
          <h3 style={{ color: totalOutstanding ? 'var(--accent-amber)' : 'var(--accent-green)', fontSize: '1.9rem' }}><AnimatedNaira value={totalOutstanding} duration={900} /></h3>
          <small className="muted">{totalOutstanding ? `Owed to you across ${owingCount} ${owingCount === 1 ? 'person' : 'people'}` : "You're all clear! No outstanding debts."}</small>
          {totalOverdue > 0 ? (
            <small style={{ display: 'block', marginTop: 4, color: 'var(--accent-red)', fontWeight: 600 }}>
              {formatNaira(totalOverdue)} overdue from {overdueCount} {overdueCount === 1 ? 'person' : 'people'}
            </small>
          ) : null}
        </section>

        <section className="row" style={{ overflowX: 'auto' }}>
          <button className="btn btn-secondary" style={{ width: 'auto', minHeight: 40, padding: '8px 12px' }} onClick={() => setSortBy('highest')}>Highest Debt</button>
          <button className="btn btn-secondary" style={{ width: 'auto', minHeight: 40, padding: '8px 12px' }} onClick={() => setSortBy('recent')}>Most Recent</button>
          <button className="btn btn-secondary" style={{ width: 'auto', minHeight: 40, padding: '8px 12px' }} onClick={() => setSortBy('name')}>Name A-Z</button>
        </section>

        {sortedDebtors.length ? sortedDebtors.map((debtor, index) => {
          const summary = getDebtorSummary(debtor);
          return (
            <button key={debtor.id} className="card rise" style={{ textAlign: 'left', '--d': index }} onClick={() => setActiveDebtorId(debtor.id)}>
              <div className="row-between"><strong>{debtor.name}</strong>{debtor.isPaid ? <span className="badge live">PAID</span> : <strong style={{ color: summary.isOverdue ? 'var(--accent-red)' : 'var(--accent-amber)' }}>{formatNaira(summary.outstanding)}</strong>}</div>
              <div className="row-between">
                <small className="muted">{debtor.payments.length ? `Paid ${formatNaira(debtor.payments[debtor.payments.length - 1].amount)} · ${formatShortDate(debtor.payments[debtor.payments.length - 1].date)}` : 'No payment yet'}</small>
                {summary.isOverdue
                  ? <span className="badge overdue small">OVERDUE</span>
                  : summary.nextDueDate ? <small className="muted">Due {formatDueDate(summary.nextDueDate)}</small> : null}
              </div>
              <div className="progress" style={{ marginTop: 8 }}><span style={{ width: `${summary.percentPaid}%` }} /></div>
            </button>
          );
        }) : (
          <section className="card stack">
            <h3>No debtors recorded.</h3>
            <small className="muted">Add someone who owes you.</small>
            <button className="btn btn-primary" onClick={addDebtor}>Add Debtor</button>
          </section>
        )}

        <button className="fab" onClick={addDebtor}>+</button>
      </main>
    );
  }

  const summary = getDebtorSummary(activeDebtor);
  const timeline = timelineForDebtor(activeDebtor, summary.overdueIds);
  const displayedTimeline = timelineExpanded ? timeline : timeline.slice(-5);

  return (
    <main className="stack page-anim-enter">
      <header className="page-header">
        <div className="row"><BackButton onClick={() => setActiveDebtorId(null)} /><h2 className="page-title">{activeDebtor.name}</h2></div>
        <button className="btn btn-danger" style={{ width: 'auto', minHeight: 40, padding: '8px 12px' }} onClick={() => deleteDebtor(activeDebtor.id)}>Delete</button>
      </header>

      <section className="card stack">
        <div className="row-between"><span>Total Debt</span><strong>{formatNaira(summary.totalDebt)}</strong></div>
        <div className="row-between"><span>Total Paid</span><strong>{formatNaira(summary.totalPaid)}</strong></div>
        <div className="row-between"><span>Outstanding</span><strong style={{ color: summary.outstanding > 0 ? 'var(--accent-amber)' : 'var(--accent-green)' }}><AnimatedNaira value={summary.outstanding} /></strong></div>
        {summary.isOverdue ? (
          <div className="row-between">
            <span style={{ color: 'var(--accent-red)' }}>Overdue · was due {formatDueDate(summary.overdueSince)}</span>
            <strong style={{ color: 'var(--accent-red)' }}>{formatNaira(summary.overdueAmount)}</strong>
          </div>
        ) : summary.nextDueDate ? (
          <small className="muted">Next payment due {formatDueDate(summary.nextDueDate)}</small>
        ) : null}
        <div className="progress"><span style={{ width: `${summary.percentPaid}%` }} /></div>
        <small className="muted">{summary.percentPaid}% paid</small>
      </section>

      <section className="card stack">
        <div className="row-between">
          <h3>Timeline</h3>
          {timeline.length > 5 ? (
            <button
              className="btn btn-secondary"
              style={{ width: 'auto', minHeight: 36, padding: '6px 10px' }}
              onClick={() => setTimelineExpanded((prev) => !prev)}
            >
              {timelineExpanded ? 'Show Last 5' : `Show All (${timeline.length})`}
            </button>
          ) : null}
        </div>
        {displayedTimeline.map((item) => (
          <div key={item.id} className={`timeline-item ${item.type === 'payment' ? 'green' : item.type === 'debt-overdue' ? 'red' : 'amber'}`}>
            <small>{item.text}</small>
          </div>
        ))}
      </section>

      <button className="btn btn-primary" onClick={() => recordPayment(activeDebtor)}>Record Payment</button>
      <button className="btn btn-secondary" onClick={() => addMoreDebt(activeDebtor)}>Add More Debt</button>
      <button className="btn btn-whatsapp" onClick={() => sendWhatsAppStatement(activeDebtor)}>Send WhatsApp Statement</button>
      {!activeDebtor.isPaid ? <button className="btn btn-secondary" onClick={() => markPaid(activeDebtor)}>Mark as Fully Paid</button> : null}
    </main>
  );
}

