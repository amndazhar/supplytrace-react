import { useEffect, useState } from 'react';
import { findPO } from '@shared/data.js';
import { useApp } from '../state/AppState.jsx';
import { useAuth } from '../state/AuthState.jsx';
import { DetailHead } from '../components/ui.jsx';

/* Verify a delivery order as a checklist:
   progress → lines that need a decision (DO says vs PO says, one decision each, undoable) → auto-matched lines tucked away.
   Every decision is saved on the DO so its detail page, lists and pipeline stay in step. */

const qty = (n, unit) => `${Number(n).toLocaleString('en-MY')} ${unit}`;
const parseMatch = m => {
  if (!m) return null;
  const [sku, ...rest] = m.split(' · ');
  return rest.length ? { sku, name: rest.join(' · ').replace(/\s*\(ordered\)$/, '') } : { sku: null, name: m.replace(/\s*\(not catalogued\)$/, '') };
};
const needsDecision = l => l.status === 'ambiguous' || l.status === 'conflict' || !!l.decided;

/** What the reviewer is being asked, in plain language. */
function question(l) {
  const m = parseMatch(l.match);
  const kind = l.orig || l.status;
  if (kind === 'conflict') return { tag: 'Possible substitution', ask: `The supplier sent ${l.desc}, but the PO ordered ${m?.name || 'a different item'}. Accept it as a substitute?`, accept: 'Accept substitute' };
  const pct = (l.rationale.match(/(\d+)% confidence/) || [])[1];
  return { tag: 'Unknown supplier SKU', ask: `${l.supplierSku} isn't linked to a catalogue item yet${pct ? ` (best guess ${pct}% sure)` : ''}. Is it the ${l.desc} you ordered?`, accept: 'Yes, same item' };
}

/** Save the reviewed lines onto the DO record and recompute its status. */
function saveToDO(d, next, event, who) {
  const count = s => next.filter(l => l.status === s).length;
  const wasVerified = d.verification === 'Verified';
  d.lines = next;
  d.summary = { ...d.summary, ambiguous: count('ambiguous'), conflict: count('conflict'), rejected: count('rejected'), matched: d.summary.total - count('ambiguous') - count('conflict') - count('rejected') };
  d.activity = [...d.activity, { t: 'Just now', e: event }];
  const done = !d.summary.ambiguous && !d.summary.conflict;
  if (done && !wasVerified) {
    Object.assign(d, { verification: 'Verified', tone: 'good', reviewer: who });
    d.activity.push({ t: 'Just now', e: `All lines checked against ${d.po} — verified by ${who}` });
  } else if (!done && wasVerified) {
    Object.assign(d, { verification: 'Review Required', tone: 'bad', reviewer: '—' });
  }
}

function CheckItem({ l, i, n, flash, onDecide, onUndo }) {
  const m = parseMatch(l.match);
  const q = question(l);
  const state = l.decided || 'open';
  return (
    <li id={`doline-${i}`} className={`dov-item ${state}${flash ? ' line-flash' : ''}`}>
      <span className="dov-tick" aria-hidden="true">{state === 'accepted' ? '✓' : state === 'rejected' ? '✕' : n}</span>
      <div className="dov-body">
        <div className="dov-tag">{q.tag}</div>
        <div className="dov-compare">
          <div>
            <small>Delivery order says</small>
            <b>{l.desc}</b>
            <span>{l.supplierSku} · {qty(l.doQty, l.uom)}</span>
          </div>
          <i aria-hidden="true">→</i>
          <div className={(l.orig || l.status) === 'conflict' ? 'diff' : !m ? 'missing' : ''}>
            <small>Purchase order says</small>
            <b>{m ? m.name : 'No catalogue item linked'}</b>
            <span>{m?.sku ? `${m.sku} · ` : ''}{qty(l.ordered, l.uom)} ordered{l.doQty !== l.ordered ? ` · ${l.doQty > l.ordered ? '+' : '−'}${Math.abs(l.doQty - l.ordered)} vs DO` : ''}</span>
          </div>
        </div>
        <p className="dov-ask">{state === 'open' ? q.ask : state === 'accepted' ? `Accepted by ${l.by} — it will be received against ${m?.sku || 'this PO line'}.` : `Rejected by ${l.by} — this line will be refused at receiving.`}</p>
      </div>
      <div className="dov-actions">
        {state === 'open'
          ? <>
              <button className="btn primary sm" onClick={() => onDecide(i, 'accepted')}>{q.accept}</button>
              <button className="btn sm" onClick={() => onDecide(i, 'rejected')}>Reject line</button>
            </>
          : <button className="link-btn" onClick={() => onUndo(i)}>Undo</button>}
      </div>
    </li>
  );
}

export default function DOVerify({ d }) {
  const { nav, actions, highlightRef } = useApp();
  const { user } = useAuth();
  const who = user?.name || 'Unknown';
  const lines = nav.doVerifyLines || JSON.parse(JSON.stringify(d.lines));
  const [flashIdx, setFlashIdx] = useState(null);
  const [showMatched, setShowMatched] = useState(false);
  const po = findPO(d.po);

  const items = lines.map((l, i) => ({ l, i })).filter(x => needsDecision(x.l));
  const matched = lines.map((l, i) => ({ l, i })).filter(x => !needsDecision(x.l));
  const open = items.filter(x => !x.l.decided);
  const decidedCount = items.length - open.length;
  const allDone = items.length > 0 && open.length === 0;

  useEffect(() => {
    if (!nav.doVerifyLines) actions.update({ doVerifyLines: lines });
    const idx = highlightRef.current;
    highlightRef.current = null;
    if (idx == null) return;
    if (lines[idx] && !needsDecision(lines[idx])) setShowMatched(true);
    const raf = requestAnimationFrame(() => requestAnimationFrame(() => {
      const el = document.getElementById('doline-' + idx);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setFlashIdx(idx);
    }));
    const t = setTimeout(() => setFlashIdx(null), 1600);
    return () => { cancelAnimationFrame(raf); clearTimeout(t); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const decide = (i, decision) => {
    const l = lines[i];
    const next = lines.map((x, j) => j !== i ? x : { ...x, orig: x.status, decided: decision, by: who, status: decision === 'accepted' ? 'matched' : 'rejected' });
    const what = l.status === 'conflict' ? 'substitute' : 'item mapping';
    saveToDO(d, next, `${l.desc}: ${what} ${decision} by ${who}`, who);
    actions.rerender({ doVerifyLines: next });
    const left = next.filter(x => x.status === 'ambiguous' || x.status === 'conflict').length;
    actions.showToast(left ? `${decision === 'accepted' ? 'Accepted' : 'Rejected'} — ${left} left to check` : `All lines checked — ${d.ref} verified`);
  };
  const undo = i => {
    const l = lines[i];
    const next = lines.map((x, j) => {
      if (j !== i) return x;
      const { orig, decided, by, ...rest } = x; // eslint-disable-line no-unused-vars
      return { ...rest, status: orig };
    });
    saveToDO(d, next, `${l.desc}: decision undone by ${who}`, who);
    actions.rerender({ doVerifyLines: next });
  };

  return (
    <div className="prd grn-simple">
      <DetailHead
        backLabel="Back" eyebrow="Verify delivery order" title={d.ref}
        sub={<>
          {d.supplier} · DO arrived with the goods — check it against{' '}
          {po ? <button className="link-btn" onClick={() => actions.navigateToPO(po.ref)}>{po.ref}</button> : d.po}
          {' '}before receiving · <button className="link-btn" onClick={() => actions.navigateToDO(d.ref)}>DO details</button>
        </>}>
        <span className={`status prd-status ${allDone || !items.length ? 'good' : 'bad'}`}>{items.length ? `${decidedCount} of ${items.length} checked` : 'Nothing to check'}</span>
      </DetailHead>

      {/* Progress — stays in view while working down the list */}
      <section className={`dov-progress ${allDone || !items.length ? 'done' : ''}`}>
        <div className="dov-progress-text">
          <b>{!items.length ? `All ${d.summary.total} lines matched automatically.` : allDone ? 'All lines checked — ready for receiving.' : `${open.length} line${open.length === 1 ? '' : 's'} left to check`}</b>
          <span>{d.summary.total} lines on the DO · {d.summary.total - items.length} matched automatically{items.length ? ` · ${items.length} need a person` : ''}</span>
        </div>
        {items.length > 0 && <div className="dov-bar" role="progressbar" aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={decidedCount}><span style={{ width: `${(decidedCount / items.length) * 100}%` }} /></div>}
        {(allDone || !items.length) && <button className="btn primary sm" onClick={() => actions.navigateToDO(d.ref)}>Done — view DO</button>}
      </section>

      {items.length > 0 && (
        <section className="prd-card">
          <header><b>Needs your decision</b><span>{open.length ? `${open.length} open` : 'all decided'}</span></header>
          <ol className="dov-list">
            {items.map(({ l, i }, k) => <CheckItem key={i} l={l} i={i} n={k + 1} flash={flashIdx === i} onDecide={decide} onUndo={undo} />)}
          </ol>
        </section>
      )}

      <section className="prd-card">
        <button className="dov-matched-head" onClick={() => setShowMatched(v => !v)} aria-expanded={showMatched}>
          <b>✓ Matched automatically</b>
          <small>{matched.length + (d.hiddenMatched || 0)} lines · exact SKU or barcode matches, no action needed</small>
          <span className="dov-chev">{showMatched ? 'Hide' : 'Show'}</span>
        </button>
        {showMatched && (
          <div className="table-scroll prd-items dov-matched">
            <table className="data-table grn-table">
              <thead><tr><th>Item</th><th className="num">Ordered <small>PO</small></th><th className="num">Shipped <small>DO</small></th><th>Matched by</th></tr></thead>
              <tbody>
                {matched.map(({ l, i }) => (
                  <tr key={i} id={`doline-${i}`} className={flashIdx === i ? 'line-flash' : undefined}>
                    <td><b>{l.desc}</b><small className="grn-sku">{l.supplierSku} → {parseMatch(l.match)?.sku || 'not catalogued'}</small></td>
                    <td className="num">{qty(l.ordered, l.uom)}</td>
                    <td className={`num${l.doQty > l.ordered ? ' do-over' : ''}`}>{qty(l.doQty, l.uom)}</td>
                    <td className="grn-issue muted">{l.rationale.replace(/\s*Quantity exceeds.*$/, '').replace(/\.$/, '')}{l.doQty !== l.ordered && <span className="dov-qty-note"> · {l.doQty > l.ordered ? `${l.doQty - l.ordered} over — handled at receiving` : `${l.ordered - l.doQty} still to come`}</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {d.hiddenMatched > 0 && <p className="prd-foot">+ {d.hiddenMatched} more matched line{d.hiddenMatched === 1 ? '' : 's'} not listed.</p>}
          </div>
        )}
      </section>
    </div>
  );
}
