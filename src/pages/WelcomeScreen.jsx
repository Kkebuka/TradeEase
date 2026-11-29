import { useMemo, useState } from 'react';
import AnimatedNaira from '../components/AnimatedNaira';
import { buildDemoSession } from '../utils/calculator';
import { formatNaira } from '../utils/helpers';
import { getSessions, saveSession, saveUser } from '../utils/storage';

export default function WelcomeScreen({ onDone }) {
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  // Built once so the preview and the saved sample match exactly.
  const demo = useMemo(() => buildDemoSession(), []);

  const submit = (event) => {
    event.preventDefault();
    if (name.trim().length < 2) {
      setError('Name must be at least 2 characters.');
      return;
    }
    const payload = { name: name.trim(), createdAt: new Date().toISOString() };
    // Give brand-new users a sample shipment to open from Home. Never touch existing data.
    if (getSessions().length === 0) saveSession(demo);
    saveUser(payload);
    onDone(payload);
  };

  return (
    <main className="stack page-anim-enter" style={{ paddingTop: 22 }}>
      <section className="card stack stagger" style={{ gap: 18 }}>
        <div>
          <h1 className="brand brand-wordmark">
            Trade<span className="accent">Ease</span>
          </h1>
          <p className="kicker" style={{ marginBottom: 0 }}>
            Know your real cost per piece before you sell. Send receipts. Track who owes you.
          </p>
        </div>

        <div className="demo-preview" aria-label="Example: a sample shipment">
          <div className="row-between">
            <strong style={{ fontSize: 14 }}>Example shipment</strong>
            <small className="muted">$1 = {formatNaira(demo.constants.dollarRate)}</small>
          </div>
          <div className="demo-preview-row demo-preview-head">
            <span>Item</span>
            <span>Landed cost</span>
            <span>Profit/carton</span>
          </div>
          {demo.items.map((item, index) => (
            <div key={item.id} className="demo-preview-row rise" style={{ '--d': index + 3 }}>
              <span>
                {item.itemName} <span className="muted">({item.quantityPerCarton})</span>
              </span>
              <span>{formatNaira(item.result.costPerPiece)}/pc</span>
              <span className="profit"><AnimatedNaira value={item.pricing.profitPerCarton} duration={1100} /></span>
            </div>
          ))}
          <small className="muted">
            Freight and clearing are shared across products by carton size, so you see what each piece really costs you.
          </small>
        </div>

        <form className="stack" onSubmit={submit}>
          <div className="field">
            <label className="field-label" htmlFor="name">What should we call you?</label>
            <input
              id="name"
              className="field-input"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                setError('');
              }}
              placeholder="e.g. Chukwuemeka"
              autoComplete="given-name"
            />
            <small className="muted">Your name goes on your receipts and reports. Everything stays on this phone.</small>
            {error ? <small className="error">{error}</small> : null}
          </div>
          <button className="btn btn-primary" type="submit">Get Started →</button>
          <small className="muted" style={{ textAlign: 'center' }}>
            We'll keep this example in your calculator so you can open it and try it.
          </small>
        </form>
      </section>
    </main>
  );
}
