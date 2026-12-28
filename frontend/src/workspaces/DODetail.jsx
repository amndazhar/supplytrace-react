import { useState } from 'react';
import { findGRN, findPO, findShipment } from '@shared/data.js';
import { useApp } from '../state/AppState.jsx';
import { useAuth } from '../state/AuthState.jsx';
import { roleCode } from '../lib/access.js';
import { DetailHead } from '../components/ui.jsx';
import { Card, KeyRows } from '../components/DetailKit.jsx';

/* Delivery order — same simple shape as the GRN page:
   one verdict line → one table (what the supplier says it sent vs what we ordered) → document + history. */

const qty = (n, unit) => (n == null ? '—' : `${Number(n).toLocaleString('en-MY')} ${unit}`.trim());
// "IN-00600 · Grade 5 Bolts 12mm (ordered)" → { sku: 'IN-00600', name: 'Grade 5 Bolts 12mm' }
const parseMatch = m => {
  if (!m) return null;
  const [sku, ...rest] = m.split(' · ');
  return rest.length ? { sku, name: rest.join(' · ').replace(/\s*\(ordered\)$/, '') } : { sku: null, name: m.replace(/\s*\(not catalogued\)$/, ''), uncatalogued: /not catalogued/.test(m) };
};

/** Plain-language check for one DO line. kind: fix (blocks receiving) | info (fine, but worth knowing) | ok */
function checkLine(l) {
  const m = parseMatch(l.match);
  if (l.status === 'rejected') return { kind: 'rejected', text: `✕ Rejected by ${l.by} — refused at receiving` };
  if (l.decided === 'accepted') return { kind: 'ok', text: `✓ ${l.orig === 'conflict' ? 'Substitute accepted' : 'Confirmed as the ordered item'} by ${l.by}` };
  if (l.status === 'conflict') return { kind: 'fix', text: `Different item than ordered — the PO asked for ${m?.name || 'another item'}` };
  if (l.status === 'ambiguous') {
    const pct = (l.rationale.match(/(\d+)% confidence/) || [])[1];
    return { kind: 'fix', text: `Not linked to a catalogue item${pct ? ` — best guess only ${pct}% sure` : ''}` };
  }
  // Over-shipment doesn't block verification — receiving accepts the ordered qty and raises the excess.
  if (l.doQty > l.ordered) return { kind: 'over', text: `${qty(l.doQty - l.ordered, l.uom)} more than ordered — excess handled at receiving` };
  if (l.doQty < l.ordered) return { kind: 'info', text: `${qty(l.ordered - l.doQty, l.uom)} still to come` };
  return { kind: 'ok', text: '✓ Matches the PO' };
}

export default function DODetail({ d }) {
  const { actions } = useApp();
  const { user } = useAuth();
  const po = findPO(d.po);
  const shp = d.shipment ? findShipment(d.shipment) : null;
  const grn = po?.linked?.grn ? findGRN(po.linked.grn) : null;
  const processing = d.extraction !== 'Completed';
  const rows = d.lines.map((l, i) => ({ l, i, check: checkLine(l), m: parseMatch(l.match) }));
  const toFix = rows.filter(r => r.check.kind === 'fix');
  const [onlyIssues, setOnlyIssues] = useState(toFix.length > 0);
  const shown = onlyIssues ? toFix : rows;
  const total = d.summary.total;
  const unresolved = d.summary.ambiguous + d.summary.conflict;
  const tone = processing ? 'warn' : unresolved ? 'bad' : 'good';
  const uploaded = d.activity.find(a => /uploaded/i.test(a.e));
  const over = rows.filter(r => r.check.kind === 'over').length;
  const rejected = rows.filter(r => r.check.kind === 'rejected').length;
  const extras = [rejected && `${rejected} rejected`, over && `${over} over-shipped`].filter(Boolean).join(' · ');
  const matchText = extras ? `All ${total} lines checked against ${d.po} · ${extras}` : `All ${total} lines match ${d.po}`;

  // Verified, physically at the dock, and not yet received → the Warehouse Operator can scan & count it.
  const readyToReceive = !processing && !unresolved && !grn && shp?.status === 'Delivered';
  const isWH = roleCode(user) === 'WH';
  const pill = processing ? 'Reading document' : unresolved ? `${unresolved} to check` : grn ? 'Received' : 'Verified';
  const breakdown = [d.summary.conflict && `${d.summary.conflict} possible substitution${d.summary.conflict === 1 ? '' : 's'}`, d.summary.ambiguous && `${d.summary.ambiguous} not linked to a catalogue item`].filter(Boolean).join(' · ');

  return (
    <div className="prd grn-simple">
      <DetailHead
        backLabel="Back" eyebrow="Delivery order" title={d.ref}
        sub={<>
          {d.supplier} · dated {d.date} · for{' '}
          {po ? <button className="link-btn" onClick={() => actions.navigateToPO(po.ref)}>{po.ref}</button> : d.po}
          {shp && <> · shipment <button className="link-btn" onClick={() => actions.navigateToShipment(shp.ref)}>{shp.ref}</button></>}
        </>}>
        <span className={`status prd-status ${tone}`}>{pill}</span>
      </DetailHead>

      {/* One-line verdict + the one action that matters */}
      <div className={`grn-verdict do-verdict ${tone}`}>
        <span className="do-verdict-text">
          {processing
            ? <><b>Still reading the document.</b><span>{d.processingNote || 'Lines appear here once extraction finishes.'}</span></>
            : unresolved
              ? <><b>{unresolved} of {total} lines need a decision before receiving can start.</b><span>{breakdown}</span></>
              : grn
                ? <><b>{matchText}.</b><span>Received on <button className="link-btn" onClick={() => actions.navigateToGRN(grn.ref)}>{grn.ref}</button>{d.reviewer !== '—' ? ` · verified by ${d.reviewer}` : ''}</span></>
                : <><b>{matchText} — ready for receiving.</b>{d.reviewer !== '—' && <span>Verified by {d.reviewer}</span>}</>}
        </span>
        {!processing && unresolved > 0 && <button className="btn primary sm" onClick={() => actions.navigateToDOVerify(d.ref)}>Resolve {unresolved} line{unresolved === 1 ? '' : 's'}</button>}
        {readyToReceive && <button className={`btn sm${isWH ? ' primary' : ''}`} onClick={() => actions.navigateToReceivingSession(d.ref)}>{isWH ? 'Start receiving' : 'View receiving'}</button>}
      </div>

      <div className="prd-grid">
        <Card wide title="Delivered vs ordered"
          aside={toFix.length > 0 && (
            <span className="grn-toggle" role="group" aria-label="Show lines">
              <button className={onlyIssues ? 'on' : ''} onClick={() => setOnlyIssues(true)}>To check ({toFix.length})</button>
              <button className={!onlyIssues ? 'on' : ''} onClick={() => setOnlyIssues(false)}>All ({rows.length})</button>
            </span>
          )}>
          {processing || !rows.length
            ? <p className="prd-empty">{processing ? `${total} line${total === 1 ? '' : 's'} detected — they will be listed once the document has been read.` : 'No lines on this delivery order.'}</p>
            : <div className="table-scroll prd-items">
                <table className="data-table grn-table">
                  <thead>
                    <tr><th>Item on the DO</th><th className="num">Ordered <small>PO</small></th><th className="num">Shipped <small>DO</small></th><th>Matched to</th><th>Check</th></tr>
                  </thead>
                  <tbody>
                    {shown.map(({ l, i, check, m }) => (
                      <tr key={i}>
                        <td><b>{l.desc}</b><small className="grn-sku">Supplier SKU {l.supplierSku}</small></td>
                        <td className="num">{qty(l.ordered, l.uom)}</td>
                        <td className={`num${l.doQty > l.ordered ? ' do-over' : ''}`}>{qty(l.doQty, l.uom)}</td>
                        <td className={(l.status === 'conflict' || (!m && !l.decided)) ? 'grn-wrong do-match' : 'do-match'}>
                          {m ? <>{m.name}<small className="grn-sku">{m.sku || 'Not catalogued'}</small></>
                            : l.decided === 'accepted' ? <>{l.desc}<small className="grn-sku">New mapping · {l.supplierSku}</small></>
                            : l.decided === 'rejected' ? <span className="muted">—</span> : 'Not linked'}
                        </td>
                        <td className={`grn-issue ${check.kind === 'fix' || check.kind === 'rejected' ? 'bad' : check.kind === 'over' ? 'warn' : check.kind === 'info' ? 'muted' : 'ok'}`}>
                          {check.text}
                          {check.kind === 'fix' && (l.status === 'conflict' || l.status === 'ambiguous') && <> · <button className="link-btn" onClick={() => actions.navigateToDOVerifyLine(d.ref, i)}>Resolve</button></>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>}
          {!processing && d.hiddenMatched > 0 && !onlyIssues && <p className="prd-foot">+ {d.hiddenMatched} more line{d.hiddenMatched === 1 ? '' : 's'} matched automatically (not listed).</p>}
        </Card>

        <Card title="Document">
          <KeyRows rows={[
            ['File', d.doc.name],
            ['Pages', d.doc.pages],
            ['Reading confidence', d.doc.confidence],
            uploaded && ['Uploaded', `${uploaded.t} · ${uploaded.e.replace(/^Document uploaded by /i, '')}`],
            d.reviewer !== '—' && ['Verified by', d.reviewer],
          ]} />
        </Card>

        <Card title="History" aside={`${d.activity.length} events`}>
          <ol className="prd-activity">
            {d.activity.slice().reverse().map((a, i) => <li key={i}><b>{a.e}</b><small>{a.t}</small></li>)}
          </ol>
        </Card>
      </div>
    </div>
  );
}
