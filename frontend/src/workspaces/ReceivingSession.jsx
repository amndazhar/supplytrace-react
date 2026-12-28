import { useEffect, useMemo, useRef, useState } from 'react';
import { findPO, findProduct, findShipment, postGRN } from '@shared/data.js';
import { useApp } from '../state/AppState.jsx';
import { useAuth } from '../state/AuthState.jsx';
import { roleCode } from '../lib/access.js';
import { DetailHead } from '../components/ui.jsx';

/* Receiving workspace — the Warehouse Operator's scan & count screen (App Flow v3 §9.2).
   Scan or type a code → the matching expected line counts up. Count each line, note damage,
   then submit: the system posts an internal GRN for what was physically accepted. */

const n = v => Number(v).toLocaleString('en-MY');
const u = (unit, q) => (unit === 'unit' && q !== 1 ? 'units' : unit);
const DUP_MS = 600; // a scanner that double-fires on one beep shouldn't count twice

// "IN-00600 · Grade 5 Bolts 12mm (ordered)" → { sku, name }
const parseMatch = m => {
  if (!m) return null;
  const [sku, ...rest] = m.split(' · ');
  return rest.length ? { sku, name: rest.join(' · ').replace(/\s*\(ordered\)$/, '') } : { sku: null, name: m.replace(/\s*\(not catalogued\)$/, '') };
};

/** What the operator should expect on the pallet: DO lines (minus lines refused at the DO check), plus PO lines the DO summarised. */
function expectedLines(d, po) {
  const lines = [];
  const refused = [];
  d.lines.forEach((l, i) => {
    const m = parseMatch(l.match);
    const name = l.decided === 'accepted' && l.orig !== 'conflict' ? l.desc : (m?.name || l.desc);
    const line = {
      key: `do-${i}`, name, sku: m?.sku || null, unit: l.uom, expected: l.doQty, poQty: l.ordered, supplierSku: l.supplierSku,
      received: l.desc, substitute: l.decided === 'accepted' && l.orig === 'conflict' ? l.desc : null,
    };
    (l.status === 'rejected' ? refused : lines).push(line);
  });
  // Lines the DO rolled up (e.g. "9 more lines") still arrive — take them from the PO.
  const norm = s => (s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const covered = new Set(lines.concat(refused).flatMap(l => [norm(l.name), norm(l.received)]));
  (po?.items || []).forEach((it, i) => {
    if (!covered.has(norm(it.desc))) lines.push({ key: `po-${i}`, name: it.desc, sku: null, unit: it.unit, expected: it.qty, poQty: it.qty, supplierSku: null });
  });
  lines.forEach(l => {
    // Use the PO's wording so the GRN lines up with what was ordered (catalogue names can differ by punctuation).
    const poItem = (po?.items || []).find(it => norm(it.desc) === norm(l.name));
    if (poItem) l.name = poItem.desc;
    const p = l.sku ? findProduct(l.sku) : null;
    l.codes = [p?.barcode, l.supplierSku, l.sku].filter(Boolean).map(c => c.toLowerCase());
  });
  return { lines, refused };
}

function lineVerdict(l, c) {
  if (c.counted == null) return { tone: 'open', text: 'Not counted yet' };
  const parts = [];
  if (c.counted < l.expected) parts.push(`${n(l.expected - c.counted)} ${u(l.unit, l.expected - c.counted)} short`);
  if (c.counted > l.expected) parts.push(`${n(c.counted - l.expected)} ${u(l.unit, c.counted - l.expected)} over`);
  if (c.damaged > 0) parts.push(`${n(c.damaged)} damaged — to quarantine`);
  return parts.length ? { tone: 'diff', text: parts.join(' · ') } : { tone: 'ok', text: '✓ Matches the delivery order' };
}

export default function ReceivingSession({ d }) {
  const { nav, actions } = useApp();
  const { user } = useAuth();
  const po = findPO(d.po);
  const shp = d.shipment ? findShipment(d.shipment) : null;
  const canSubmit = roleCode(user) === 'WH';
  const { lines, refused } = useMemo(() => expectedLines(d, po), [d, po]);

  // Counts persist in nav so a refresh keeps the operator's progress (a draft).
  const saved = nav.recvSessionLines || {};
  const counts = saved.counts || {};
  const unknown = saved.unknown || [];
  const c = key => ({ counted: null, damaged: 0, note: '', ...(counts[key] || {}) });
  const save = (nextCounts, nextUnknown = unknown) => actions.update({ recvSessionLines: { counts: nextCounts, unknown: nextUnknown } });
  const setLine = (key, patch) => save({ ...counts, [key]: { ...c(key), ...patch } });

  const [code, setCode] = useState('');
  const [last, setLast] = useState(null); // { ok, text }
  const [flash, setFlash] = useState(null);
  const lastScan = useRef({ code: '', at: 0 });
  const inputRef = useRef(null);
  useEffect(() => { inputRef.current?.focus(); }, []);

  const counted = lines.filter(l => c(l.key).counted != null);
  const diffs = lines.filter(l => lineVerdict(l, c(l.key)).tone === 'diff');
  const short = lines.reduce((s, l) => s + Math.max(0, l.expected - (c(l.key).counted ?? l.expected)), 0);
  const damaged = lines.reduce((s, l) => s + (c(l.key).damaged || 0), 0);
  const pct = lines.length ? (counted.length / lines.length) * 100 : 0;

  // Already received (e.g. Back after submitting) — don't allow a second GRN for the same delivery.
  if (po?.linked?.grn) {
    return (
      <div className="prd grn-simple">
        <DetailHead backLabel="Back" eyebrow="Receiving" title={`Receive ${d.ref}`} sub={`${d.supplier} · ${d.po}`} />
        <div className="grn-verdict good"><b>This delivery has already been received.</b><span>See <button className="link-btn" onClick={() => actions.navigateToGRN(po.linked.grn)}>{po.linked.grn}</button></span></div>
      </div>
    );
  }

  const scan = raw => {
    const q = raw.trim().toLowerCase();
    if (!q) return;
    const now = Date.now();
    if (q === lastScan.current.code && now - lastScan.current.at < DUP_MS) return; // duplicate beep
    lastScan.current = { code: q, at: now };
    const hit = lines.find(l => l.codes.includes(q)) || lines.find(l => l.name.toLowerCase().includes(q));
    if (hit) {
      const cur = c(hit.key);
      setLine(hit.key, { counted: (cur.counted || 0) + 1 });
      setLast({ ok: true, text: `${hit.name} +1 → ${n((cur.counted || 0) + 1)} of ${n(hit.expected)} ${u(hit.unit, hit.expected)}` });
      setFlash(hit.key);
      requestAnimationFrame(() => document.getElementById(`rcv-${hit.key}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
      setTimeout(() => setFlash(f => (f === hit.key ? null : f)), 900);
    } else {
      const i = unknown.findIndex(x => x.code.toLowerCase() === q);
      const next = i >= 0 ? unknown.map((x, j) => (j === i ? { ...x, qty: x.qty + 1 } : x)) : [...unknown, { code: raw.trim(), qty: 1 }];
      save(counts, next);
      setLast({ ok: false, text: `"${raw.trim()}" isn't on this delivery — set it aside; it will be flagged as not on the PO.` });
    }
  };
  const onKey = e => { if (e.key === 'Enter') { e.preventDefault(); scan(code); setCode(''); } };

  const submit = () => {
    const missing = lines.filter(l => c(l.key).counted == null);
    if (missing.length && !window.confirm(`${missing.length} line${missing.length === 1 ? '' : 's'} not counted will be recorded as missing (0 received). Submit anyway?`)) return;
    const g = postGRN({
      doRef: d.ref, operator: user.name,
      lines: [
        ...lines.map(l => {
          const x = c(l.key);
          const note = [l.substitute ? `Substitute accepted at DO check: ${l.substitute} received.` : '', x.note].filter(Boolean).join(' ');
          return { name: l.name, sku: l.sku, unit: l.unit, expected: l.expected, counted: x.counted ?? 0, damaged: x.damaged || 0, note };
        }),
        ...unknown.map(u => ({ name: `Unrecognised item (${u.code})`, sku: null, unit: 'unit', expected: 0, counted: u.qty, damaged: 0, notOnPO: true, note: 'Scanned at receiving — not on this PO or DO.' })),
      ],
    });
    actions.showToast(`${g.ref} posted${g.totals.unresolved ? ` — ${g.totals.unresolved} exception${g.totals.unresolved === 1 ? '' : 's'} raised` : ''}`);
    actions.update({ recvSessionRef: null, recvSessionLines: null });
    actions.navigateToGRN(g.ref);
  };

  return (
    <div className="prd grn-simple rcv">
      <DetailHead
        backLabel="Back" eyebrow="Receiving · scan & count" title={`Receive ${d.ref}`}
        sub={<>
          {d.supplier} · for <button className="link-btn" onClick={() => actions.navigateToPO(d.po)}>{d.po}</button>
          {' '}· <button className="link-btn" onClick={() => actions.navigateToDO(d.ref)}>delivery order</button>
          {shp ? ` · ${shp.date}` : ''}
        </>}>
        <span className={`status prd-status ${counted.length === lines.length ? (diffs.length ? 'warn' : 'good') : 'info'}`}>{counted.length} of {lines.length} counted</span>
      </DetailHead>

      {!canSubmit && <div className="grn-verdict warn"><b>View only.</b><span>Only Warehouse Operators scan, count and submit receiving.</span></div>}

      {/* Scan bar — stays in view while working down the list */}
      <section className="dov-progress rcv-scan">
        <label className="rcv-input">
          <span aria-hidden="true">⌁</span>
          <input ref={inputRef} value={code} onChange={e => setCode(e.target.value)} onKeyDown={onKey} disabled={!canSubmit}
            placeholder="Scan barcode or type SKU / name, then Enter" aria-label="Scan barcode or type SKU or product name" />
        </label>
        <div className="rcv-scan-side">
          <div className="dov-bar" role="progressbar" aria-valuemin={0} aria-valuemax={lines.length} aria-valuenow={counted.length}><span style={{ width: `${pct}%` }} /></div>
          <small>{counted.length} of {lines.length} lines counted{diffs.length ? ` · ${diffs.length} with a difference` : ''}</small>
        </div>
        {last && <p className={`rcv-last ${last.ok ? 'ok' : 'bad'}`} role="status">{last.text}</p>}
      </section>

      <section className="prd-card">
        <header><b>Expected on this delivery</b><span>{lines.length} lines · from {d.ref}</span></header>
        <ol className="dov-list">
          {lines.map(l => {
            const x = c(l.key);
            const v = lineVerdict(l, x);
            return (
              <li key={l.key} id={`rcv-${l.key}`} className={`rcv-item ${v.tone}${flash === l.key ? ' line-flash' : ''}`}>
                <span className="dov-tick" aria-hidden="true">{v.tone === 'ok' ? '✓' : v.tone === 'diff' ? '!' : ''}</span>
                <div className="rcv-body">
                  <b>{l.name}</b>
                  <small>{[l.supplierSku, l.sku].filter(Boolean).join(' → ') || 'No barcode — search by name'}{l.substitute ? ` · substitute: ${l.substitute}` : ''}</small>
                  <span className={`rcv-verdict ${v.tone}`}>{v.text}</span>
                  {x.counted != null && (
                    <details className="rcv-more" open={!!x.damaged || !!x.note}>
                      <summary>Damaged / note</summary>
                      <div className="rcv-extra">
                        <label>Damaged
                          <span className="rcv-step sm">
                            <button onClick={() => setLine(l.key, { damaged: Math.max(0, (x.damaged || 0) - 1) })} disabled={!canSubmit} aria-label={`Fewer damaged ${l.name}`}>−</button>
                            <input type="number" min="0" value={x.damaged || 0} disabled={!canSubmit} onChange={e => setLine(l.key, { damaged: Math.max(0, Math.min(x.counted, +e.target.value || 0)) })} aria-label={`Damaged ${l.name}`} />
                            <button onClick={() => setLine(l.key, { damaged: Math.min(x.counted, (x.damaged || 0) + 1) })} disabled={!canSubmit} aria-label={`More damaged ${l.name}`}>+</button>
                          </span>
                        </label>
                        <input className="rcv-note" placeholder="Note (e.g. crushed box corner)" value={x.note} disabled={!canSubmit} onChange={e => setLine(l.key, { note: e.target.value })} aria-label={`Note for ${l.name}`} />
                      </div>
                    </details>
                  )}
                </div>
                <div className="rcv-count">
                  <small>Expected <b>{n(l.expected)} {u(l.unit, l.expected)}</b>{l.poQty !== l.expected ? ` · PO ${n(l.poQty)}` : ''}</small>
                  <span className="rcv-step">
                    <button onClick={() => setLine(l.key, { counted: Math.max(0, (x.counted || 0) - 1) })} disabled={!canSubmit} aria-label={`One fewer ${l.name}`}>−</button>
                    <input type="number" min="0" placeholder="—" value={x.counted ?? ''} disabled={!canSubmit}
                      onChange={e => setLine(l.key, { counted: e.target.value === '' ? null : Math.max(0, +e.target.value) })} aria-label={`Counted ${l.name}`} />
                    <button onClick={() => setLine(l.key, { counted: (x.counted || 0) + 1 })} disabled={!canSubmit} aria-label={`One more ${l.name}`}>+</button>
                  </span>
                  {x.counted !== l.expected && canSubmit && <button className="link-btn" onClick={() => setLine(l.key, { counted: l.expected })}>All {n(l.expected)} arrived</button>}
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      {(unknown.length > 0 || refused.length > 0) && (
        <section className="prd-card">
          <header><b>Set aside</b><span>not received into stock</span></header>
          <ul className="grn-list rcv-aside">
            {unknown.map(u => (
              <li key={u.code} className="grn-move">
                <span><b>Unrecognised: {u.code}</b><small>Scanned {u.qty}× — not on this PO or DO. Will be flagged for review.</small></span>
                {canSubmit && <button className="link-btn" onClick={() => save(counts, unknown.filter(x => x.code !== u.code))}>Remove</button>}
              </li>
            ))}
            {refused.map(l => (
              <li key={l.key} className="grn-move">
                <span><b>{l.received}</b><small>Rejected at the DO check — refuse at the dock, don't receive.</small></span>
                <span className="grn-bin held">{n(l.expected)} {l.unit}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="rcv-submit">
        <div className="rcv-sum">
          <span><b>{counted.length}/{lines.length}</b> counted</span>
          <span className={short ? 'bad' : ''}><b>{n(short)}</b> short</span>
          <span className={damaged ? 'bad' : ''}><b>{n(damaged)}</b> damaged</span>
          <span className={unknown.length ? 'bad' : ''}><b>{unknown.length}</b> unrecognised</span>
        </div>
        {canSubmit && <>
          {(counted.length > 0 || unknown.length > 0) && <button className="link-btn" onClick={() => { save({}, []); setLast(null); }}>Clear counts</button>}
          <button className="btn primary" onClick={submit} disabled={!counted.length && !unknown.length}>Submit receiving → post GRN</button>
        </>}
      </section>
    </div>
  );
}
