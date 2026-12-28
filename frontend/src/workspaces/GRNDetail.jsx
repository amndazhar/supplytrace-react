import { useState } from 'react';
import { DELIVERY_ORDERS, EXCEPTIONS, findDO, findPO, findRunByPO, money } from '@shared/data.js';
import { useApp } from '../state/AppState.jsx';
import { DetailHead } from '../components/ui.jsx';
import { Card } from '../components/DetailKit.jsx';

/* Goods received note — kept deliberately simple:
   one summary line → one table (ordered / shipped / received / issue) → exceptions + where stock went
   → history tucked away. Only the cell that is wrong gets highlighted. */

// Ignore case and punctuation: the catalogue says "Washers, Zinc 10mm" where the PO says "Washers Zinc 10mm".
const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
// DO lines carry the matched catalogue item as "IN-00231 · M8 Hex Bolts (100-pack)".
const doName = l => (l.match ? l.match.split(' · ').slice(1).join(' · ').replace(/\s*\(ordered\)$/, '') : '') || l.desc;
const qty = (n, unit) => (n == null ? '—' : `${Number(n).toLocaleString('en-MY')} ${unit}`.trim());

/** One row per item across PO, DO and GRN, with a plain-language issue. */
function compareLines(g, po, d, run) {
  const rows = new Map();
  const row = name => {
    const k = norm(name);
    if (!rows.has(k)) rows.set(k, { name, po: null, do: null, grn: null, run: null });
    return rows.get(k);
  };
  (po?.items || []).forEach(it => { row(it.desc).po = it; });
  (d?.lines || []).forEach(l => { row(doName(l)).do = l; });
  g.lines.forEach(l => { const r = row(l.name); r.grn = l; r.name = l.name; });
  (run?.lines || []).forEach(l => { if (rows.has(norm(l.desc))) rows.get(norm(l.desc)).run = l; });

  return [...rows.values()].map(r => {
    const unit = r.grn?.unit || r.po?.unit || r.do?.uom || '';
    const P = r.po ? r.po.qty : null;
    const D = r.do ? r.do.doQty : null;
    const damaged = r.grn ? (r.grn.damaged || 0) + (r.grn.rejected || 0) : 0;
    const G = r.grn ? r.grn.accepted + damaged : null;
    const problems = [];
    let followUp = null;

    if (!r.po && r.grn) problems.push('Not on the PO');
    else if (!r.grn) followUp = 'Coming in a later delivery';
    else {
      const expected = D ?? r.grn.expected;
      if (G < expected) problems.push(`${qty(expected - G, unit)} short`);
      if (P != null && G > P) problems.push(`${qty(G - P, unit)} more than ordered`);
      if (damaged > 0) problems.push(`${qty(damaged, unit)} damaged — quarantined`);
      const fullyReceived = r.run && /fully received/i.test(r.run.result);
      if (!problems.length && D != null && P != null && D < P && !fullyReceived) followUp = `${qty(P - D, unit)} still to come`;
    }
    const exRef = (r.run?.result.match(/EXC-\d{4}-\d{4}/) || [])[0] || null;
    return { name: r.name, sku: r.grn?.sku, unit, P, D, G, problems, followUp, exRef, note: r.grn?.note };
  });
}

function IssueCell({ r }) {
  const { actions } = useApp();
  if (r.problems.length) {
    return (
      <td className="grn-issue bad">
        {r.problems.join(' · ')}
        {r.exRef && <> · <button className="link-btn" onClick={() => actions.navigateToException(r.exRef)}>{r.exRef}</button></>}
      </td>
    );
  }
  if (r.followUp) return <td className="grn-issue muted">{r.followUp}</td>;
  return <td className="grn-issue ok">✓ OK</td>;
}

export default function GRNDetail({ g }) {
  const { actions } = useApp();
  const po = findPO(g.po);
  const d = po?.linked?.do ? findDO(po.linked.do) : DELIVERY_ORDERS.find(x => x.po === g.po) || null;
  const rows = compareLines(g, po, d, findRunByPO(g.po));
  const needAction = rows.filter(r => r.problems.length);
  const exceptions = EXCEPTIONS.filter(e => e.grn === g.ref || e.ref === g.exceptionRef || rows.some(r => r.exRef === e.ref));
  const open = exceptions.filter(e => e.status !== 'Resolved');
  const atStake = open.reduce((s, e) => s + (e.financialImpact || 0), 0);
  const [onlyIssues, setOnlyIssues] = useState(needAction.length > 0);
  const shown = onlyIssues ? needAction : rows;
  // Lines can all match while a billing exception is still open — that is not "all good".
  const verdictTone = needAction.length ? 'bad' : open.length ? 'warn' : 'good';

  return (
    <div className="prd grn-simple">
      <DetailHead
        backLabel="Back" eyebrow="Goods received note" title={g.ref}
        sub={<>
          {g.supplier} · received {g.date} by {g.operator} · against{' '}
          {po ? <button className="link-btn" onClick={() => actions.navigateToPO(po.ref)}>{po.ref}</button> : g.po}
          {d && <> and <button className="link-btn" onClick={() => actions.navigateToDO(d.ref)}>{d.ref}</button></>}
        </>}>
        <span className={`status prd-status ${verdictTone}`}>{needAction.length ? `${needAction.length} to fix` : open.length ? `${open.length} exception${open.length === 1 ? '' : 's'} open` : 'All matched'}</span>
      </DetailHead>

      {/* One-line verdict */}
      <div className={`grn-verdict ${verdictTone}`}>
        <b>{needAction.length
          ? `${needAction.length} of ${rows.length} lines don't match what was ordered or shipped.`
          : `All ${rows.length} line${rows.length === 1 ? '' : 's'} match the purchase order and delivery order.`}</b>
        {open.length > 0 && <span>Resolve {open.map((e, i) => <span key={e.ref}>{i > 0 && ', '}<button className="link-btn" onClick={() => actions.navigateToException(e.ref)}>{e.ref}</button></span>)}{atStake ? ` (${money(atStake)} at stake)` : ''} before this can be paid.</span>}
      </div>

      <div className="prd-grid">
        <Card wide title="Ordered vs shipped vs received"
          aside={needAction.length > 0 && (
            <span className="grn-toggle" role="group" aria-label="Show lines">
              <button className={onlyIssues ? 'on' : ''} onClick={() => setOnlyIssues(true)}>To fix ({needAction.length})</button>
              <button className={!onlyIssues ? 'on' : ''} onClick={() => setOnlyIssues(false)}>All ({rows.length})</button>
            </span>
          )}>
          <div className="table-scroll prd-items">
            <table className="data-table grn-table">
              <thead>
                <tr><th>Item</th><th className="num">Ordered <small>PO</small></th><th className="num">Shipped <small>DO</small></th><th className="num">Received</th><th>Issue</th></tr>
              </thead>
              <tbody>
                {shown.map(r => (
                  <tr key={r.name} title={r.note || undefined}>
                    <td><b>{r.name}</b>{r.sku && <small className="grn-sku">{r.sku}</small>}</td>
                    <td className="num">{r.P == null ? <span className="muted">Not ordered</span> : qty(r.P, r.unit)}</td>
                    <td className="num">{qty(r.D, r.unit)}</td>
                    <td className={`num${r.problems.length ? ' grn-wrong' : ''}`}>{r.G == null ? <span className="muted">—</span> : qty(r.G, r.unit)}</td>
                    <IssueCell r={r} />
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Exceptions are linked from the table rows and totalled in the verdict, so no separate card. */}
        <Card wide title="Where the stock went">
          {g.movements.length === 0
            ? <p className="prd-empty">Not put away yet.</p>
            : <ul className="grn-list grn-cols">
                {g.movements.map((m, i) => (
                  <li key={i} className="grn-move">
                    <span><b>{m.product}</b><small>{m.qty}</small></span>
                    <span className={m.type === 'Putaway' ? 'grn-bin' : 'grn-bin held'}>{m.type === 'Putaway' ? m.to : `${m.type}: ${m.to}`}</span>
                  </li>
                ))}
              </ul>}
        </Card>

        <details className="prd-card wide grn-more">
          <summary>History & evidence <small>{g.activity.length} events{g.evidence.length ? ` · ${g.evidence.length} evidence notes` : ''}</small></summary>
          <div className="prd-card-body">
            {g.evidence.length > 0 && <ul className="grn-evidence">{g.evidence.map((e, i) => <li key={i}>{e.caption}</li>)}</ul>}
            <ol className="prd-activity">
              {g.activity.slice().reverse().map((a, i) => <li key={i}><b>{a.e}</b><small>{a.t}</small></li>)}
            </ol>
          </div>
        </details>
      </div>
    </div>
  );
}
