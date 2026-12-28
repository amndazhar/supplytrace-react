import { PRODUCTS, cancelPO, confirmImportedPO, decidePO, findSupplier, lineTotal, money, poSource, poStage, poTotals, prTotal, runPending } from '@shared/data.js';
import { useApp } from '../state/AppState.jsx';
import { useAuth } from '../state/AuthState.jsx';
import { DetailHead } from '../components/ui.jsx';
import { ActionPanel, Card, DecisionForm, Fact, Facts, Journey, KeyRows, NextStep } from '../components/DetailKit.jsx';
import { MANAGER, actorLabel, isMyTurn, nextActor } from '../lib/workflow.js';
import { orderJourney } from '../lib/orderJourney.js';

/* Purchase order detail — each fact appears once:
   header (ref, supplier, status, main action) → progress → next step → key facts
   → paired cards: items ↔ source & approval, delivery & receiving ↔ supplier, activity ↔ reconciliation */

const CATEGORY = Object.fromEntries(PRODUCTS.map(p => [p.name, p.category]));
const STAGE_INDEX = { purchase_order: 0, shipping: 1, delivery_order: 2, receiving: 3, storage: 4 };

function statusTone(status) {
  if (status === 'Closed') return 'good';
  if (status === 'Rejected') return 'bad';
  if (status === 'Cancelled') return '';
  if (/Pending/.test(status)) return 'warn';
  return 'info';
}

function poSteps(po, j) {
  const src = poSource(po);
  const closed = po.status === 'Closed';
  const issued = !/Pending|Rejected|Cancelled/.test(po.status);
  const idx = STAGE_INDEX[poStage(po).key];
  const { shipment: shp, deliveryOrder: d, grn: g } = j;
  const held = (g && g.totals.unresolved > 0) || j.openExceptions.length > 0;

  const source = {
    approved_pr: { label: 'Budget approved', sub: src.label, state: 'done' },
    import: { label: 'Document imported', sub: src.detail || 'Supplier document', state: 'done' },
    direct: { label: 'Emergency direct PO', sub: 'Exception approved', state: 'done' },
  }[src.kind] || { label: 'Source missing', sub: src.detail, state: 'blocked' };

  const approval = issued ? { label: 'PO issued', sub: po.orderDate, state: 'done' }
    : po.status === 'Rejected' ? { label: 'PO rejected', sub: po.approval?.approver || 'Manager', state: 'blocked' }
    : po.status === 'Cancelled' ? { label: 'Cancelled', sub: 'Not sent', state: 'blocked' }
    : po.status === 'Pending Review' ? { label: 'Review import', sub: 'Confirm extracted data', state: 'current' }
    : { label: 'PO approval', sub: 'Awaiting Manager (over RM15,000)', state: 'current' };

  const shipped = closed || idx >= 2 ? { label: 'Shipped', sub: shp ? shp.ref : '—', state: 'done' }
    : idx === 1 ? { label: shp?.tone === 'bad' ? 'Shipment delayed' : 'In transit', sub: shp ? `${shp.status} · ${shp.date}` : '—', state: shp?.tone === 'bad' ? 'blocked' : 'current' }
    : { label: 'Dispatch', sub: issued ? 'Awaiting supplier' : 'After issue', state: issued ? 'current' : 'upcoming' };

  const doStep = closed || idx >= 3 ? { label: 'DO verified', sub: d ? d.ref : '—', state: 'done' }
    : idx === 2 ? { label: 'DO check', sub: d ? d.verification : '—', state: d?.tone === 'bad' ? 'returned' : 'current' }
    : { label: 'Delivery order', sub: 'Arrives with goods', state: 'upcoming' };

  const received = closed || idx === 4 ? { label: 'Received', sub: g ? g.ref : 'GRN posted', state: 'done' }
    : idx === 3 ? (held
      ? { label: 'Received with issues', sub: `${Math.max(j.openExceptions.length, g ? g.totals.unresolved : 0)} held for review`, state: 'returned' }
      : { label: g ? 'Received' : 'Receiving', sub: g ? g.ref : 'Awaiting session', state: g ? 'done' : 'current' })
    : { label: 'Receiving + GRN', sub: 'After DO check', state: 'upcoming' };

  const stored = idx === 4 || closed
    ? { label: 'Put away', sub: j.bins.join(', ') || 'In storage', state: 'done' }
    : idx === 3 && g ? { label: 'Put away', sub: 'To a warehouse bin', state: held ? 'upcoming' : 'current' }
    : { label: 'Put away', sub: '—', state: 'upcoming' };

  return [source, approval, shipped, doStep, received, stored, invoiceStep(po, j.run, idx)];
}

/** Last step: the supplier's invoice is matched against PO + GRN (3-way match) before payment. */
function invoiceStep(po, run, idx) {
  const closed = po.status === 'Closed';
  if (runPending(run)) return { label: 'Invoice match', sub: 'After GRN', state: 'upcoming' };
  if (run.status === 'Clear') return closed
    ? { label: 'Invoice matched · Paid', sub: run.ref, state: 'done' }
    : { label: 'Invoice matched', sub: 'OK to pay', state: 'done' };
  const n = run.exceptions.length;
  // An invoice can arrive before the goods (early invoice) — then it waits rather than blocks.
  const goodsIn = closed || idx >= 3;
  return { label: 'Invoice on hold', sub: n ? `${n} exception${n === 1 ? '' : 's'} · ${run.ref}` : `Price mismatch · ${run.ref}`, state: goodsIn ? 'blocked' : 'returned' };
}

function nextStep(po, j) {
  // Approval-stage states are explained by the action panel above the progress bar.
  if (/Pending|Rejected|Cancelled/.test(po.status)) return null;
  if (po.status === 'Closed') {
    const r = j.run;
    if (r && !runPending(r) && r.status !== 'Clear') {
      const n = r.exceptions.length;
      return { tone: 'bad', text: `Resolve invoice discrepancies before payment${n ? ` (${n} exception${n === 1 ? '' : 's'})` : ''} — see the reconciliation below.` };
    }
    return null;
  }
  if (j.next && j.next !== 'Complete') return { tone: j.openExceptions.length ? 'bad' : 'info', text: `${j.next}. ${j.status}.` };
  const idx = STAGE_INDEX[poStage(po).key];
  if (idx === 0) return { tone: 'info', text: `Waiting for ${po.supplier} to dispatch — expected ${po.expectedDelivery}.` };
  if (idx === 1 && j.shipment) return { tone: j.shipment.tone === 'bad' ? 'bad' : 'info', text: j.shipment.note || `Shipment ${j.shipment.status.toLowerCase()} — ${j.shipment.date}.` };
  if (idx === 2 && j.deliveryOrder) return { tone: 'warn', text: `Verify delivery order ${j.deliveryOrder.ref} against this PO (${j.deliveryOrder.verification}).` };
  return null;
}

/** Approval-stage actions: Manager approves POs over RM15,000; Procurement confirms imports and handles rejections. */
function POActions({ po }) {
  const { actions } = useApp();
  const { user } = useAuth();
  if (!/Pending|Rejected|Cancelled/.test(po.status)) return null;
  const actor = nextActor('po', po);
  const mine = isMyTurn(user, 'po', po);
  const done = r => { if (r.ok) { actions.showToast(r.next); actions.rerender(); } return r; };
  const a = po.approval;

  if (po.status === 'Cancelled') return <ActionPanel done="Cancelled — this PO was never sent to the supplier" bad />;
  if (po.status === 'Pending Approval') {
    if (user.role === MANAGER && po.createdBy === user.name) return <ActionPanel waitingOn="another Manager / Supervisor" verb="approve it" note="You raised this PO, so you can't approve it yourself." />;
    return (
      <ActionPanel mine={mine} verb={mine ? 'approve or reject this purchase order' : actor.verb} waitingOn={actorLabel(actor)}
        note={mine ? `${money(poTotals(po).grand)} is over the RM15,000 self-approval limit (rule AR-04). Approving issues it to ${po.supplier}.` : `Over RM15,000, so a Manager / Supervisor approves it before it is sent to ${po.supplier}.`}>
        {mine && <DecisionForm
          options={[{ key: 'Approved', label: 'Approve & issue', primary: true }, { key: 'Rejected', label: 'Reject', danger: true, ask: 'Reason for Procurement', confirm: 'Reject PO' }]}
          onSubmit={(decision, comment) => done(decidePO(po, user, { decision, comment }))} />}
      </ActionPanel>
    );
  }
  if (po.status === 'Rejected') {
    return (
      <ActionPanel mine={mine} verb={mine ? 'cancel it and raise a corrected PO' : actor.verb} waitingOn={actorLabel(actor)}
        quote={a?.comments} quoteBy={a ? `${a.approver}, rejected ${a.decisionAt}` : null}
        note={po.sourcePR ? `Cancelling frees ${po.sourcePR} so a corrected PO can be raised from the same approved budget.` : null}>
        {mine && <DecisionForm options={[{ key: 'cancel', label: 'Cancel this PO', danger: true, ask: 'Note (what will change on the new PO)', confirm: 'Cancel PO' }]}
          onSubmit={(_, note) => {
            const r = done(cancelPO(po, user, note));
            if (r.ok && po.sourcePR) actions.navigateToPR(po.sourcePR);
            return r;
          }} />}
      </ActionPanel>
    );
  }
  // Pending Review — imported supplier PO
  return (
    <ActionPanel mine={mine} verb={mine ? 'confirm the imported details' : actor.verb} waitingOn={actorLabel(actor)}
      note={mine ? `Check what was read from ${po.sourceDocument || 'the uploaded document'} against the line items below.` : 'Procurement checks the details read from the supplier document before the PO is tracked.'}>
      {mine && (
        <DecisionForm options={[{ key: 'ok', label: 'Confirm — details are correct', primary: true }]} onSubmit={() => done(confirmImportedPO(po, user))}>
          <ul className="act-checklist">
            <li>Supplier: <b>{po.supplier}</b></li>
            <li>Order date {po.orderDate} · expected {po.expectedDelivery}</li>
            <li>{po.items.length} line{po.items.length === 1 ? '' : 's'}: {po.items.map(it => `${it.qty} × ${it.desc}`).join(', ')}</li>
            <li>Total <b>{money(poTotals(po).grand)}</b></li>
          </ul>
        </DecisionForm>
      )}
    </ActionPanel>
  );
}

function SourceCard({ po }) {
  const { actions } = useApp();
  const s = poSource(po);
  const grand = poTotals(po).grand;
  if (s.kind === 'approved_pr') {
    const pr = s.pr;
    const d = pr.approvals[pr.approvals.length - 1];
    const variance = grand - prTotal(pr);
    return (
      <Card title="Source & approval" aside={<span className="status good">Approved budget</span>}>
        <button className="prd-po" onClick={() => actions.navigateToPR(pr.ref)}>
          <span className="prd-po-ref">{pr.ref}</span>
          <span className="prd-po-meta">{pr.requester} · {pr.dept}</span>
          <span className="prd-po-row"><span>Approved by</span><b>{d ? d.approver : '—'}</b></span>
          <span className="prd-po-row"><span>Decision</span><b>{d ? d.decisionAt : '—'}</b></span>
          <span className="prd-po-row"><span>Budget requested</span><b>{money(prTotal(pr))}</b></span>
          <span className="prd-po-row"><span>Variance vs PO</span><b className={variance > 0 ? 'over' : ''}>{variance === 0 ? 'None' : (variance > 0 ? '+' : '−') + money(Math.abs(variance))}</b></span>
          <span className="prd-po-go">Open budget request ›</span>
        </button>
        {pr.justification && <><small className="prd-label">Why it was requested</small><blockquote className="prd-quote">“{pr.justification}”</blockquote></>}
      </Card>
    );
  }
  if (s.kind === 'import') {
    return (
      <Card title="Source & approval" aside={<span className="status info">Imported</span>}>
        <KeyRows rows={[
          ['Source document', <span className="prd-filename"><span className="prd-file" aria-hidden="true">PDF</span>{po.sourceDocument || '—'}</span>],
          ['Budget request', 'Not required for imported POs'],
          ['Review', po.status === 'Pending Review' ? <span className="status warn">Awaiting review</span> : 'Confirmed'],
        ]} />
        <p className="prd-foot">Imported supplier POs follow the same receiving and reconciliation checks as internal ones.</p>
      </Card>
    );
  }
  if (s.kind === 'direct') {
    const ex = po.exceptionApproval;
    return (
      <Card title="Source & approval" aside={<span className="status warn">Direct PO</span>}>
        <KeyRows rows={[
          ['Type', `${po.directPurchase || 'Exception'} purchase — no budget request`],
          ex && ['Exception approved by', `${ex.approver} (${ex.role})`],
          ex && ['Approved at', ex.decisionAt],
        ]} />
        <blockquote className="prd-quote">“{po.directPurchaseReason}”</blockquote>
      </Card>
    );
  }
  return (
    <Card title="Source & approval" aside={<span className="status bad">Untraced</span>}>
      <p className="prd-empty">{s.detail}. Every PO needs an approved budget request, an imported source document, or an approved emergency exception.</p>
    </Card>
  );
}

function LinkRow({ label, rec, refText, status, tone, meta, onOpen, empty }) {
  if (!rec) return <div className="prd-link empty"><span className="prd-link-label">{label}</span><span className="muted">{empty}</span></div>;
  return (
    <button className="prd-link" onClick={onOpen}>
      <span className="prd-link-label">{label}</span>
      <span className="prd-link-main"><b>{refText}</b><small>{meta}</small></span>
      <span className={`status ${tone}`}>{status}</span>
      <span className="prd-link-go" aria-hidden="true">›</span>
    </button>
  );
}

function DeliveryCard({ po, j }) {
  const { actions } = useApp();
  const { shipment: shp, deliveryOrder: d, grn: g } = j;
  return (
    <Card title="Delivery & receiving" aside={j.inWarehouse ? <button className="btn sm primary" onClick={() => actions.navigateToWarehouseJourney(po.ref)}>View in 3D warehouse</button> : null}>
      <div className="prd-links">
        <LinkRow label="Shipment" rec={shp} refText={shp?.ref} status={shp?.status} tone={shp?.tone === 'bad' ? 'bad' : shp?.tone === 'good' ? 'good' : 'warn'}
          meta={shp ? [shp.date, shp.tracking && `Tracking ${shp.tracking}`].filter(Boolean).join(' · ') : ''} onOpen={() => actions.navigateToShipment(shp.ref)} empty="Not dispatched yet" />
        <LinkRow label="Delivery order" rec={d} refText={d?.ref} status={d?.verification} tone={d?.verification === 'Verified' ? 'good' : d?.tone === 'bad' ? 'bad' : 'warn'}
          meta={d ? `${d.date} · ${d.summary ? `${d.summary.matched}/${d.summary.total} lines matched` : d.extraction}` : ''} onOpen={() => actions.navigateToDO(d.ref)} empty="Arrives with the delivery" />
        <LinkRow label="Goods received" rec={g} refText={g?.ref} status={g?.totals.unresolved ? `${g.totals.unresolved} unresolved` : g?.status} tone={g?.totals.unresolved ? 'bad' : 'good'}
          meta={g ? `${g.date} · ${g.operator}` : ''} onOpen={() => actions.navigateToGRN(g.ref)} empty="Not received yet" />
      </div>
      {j.openExceptions.length > 0 && (
        <div className="prd-exceptions">
          <b>{j.openExceptions.length} open exception{j.openExceptions.length === 1 ? '' : 's'}</b>
          {j.openExceptions.map(e => <button key={e.ref} className="link-btn" onClick={() => actions.navigateToException(e.ref)}>{e.ref} — {e.category}</button>)}
        </div>
      )}
      {j.bins.length > 0 && <p className="prd-foot">Stored in <b>{j.bins.join(', ')}</b></p>}
    </Card>
  );
}

function SupplierCard({ po }) {
  const { actions } = useApp();
  const s = findSupplier(po.supplier);
  if (!s) return <Card title="Supplier"><p className="prd-empty">{po.supplier} is not in the supplier register.</p></Card>;
  const m = s.metrics;
  const has = v => v && v !== '—';
  const contactBits = s.contact ? [s.contact.email, s.contact.phone].filter(has) : [];
  const onFile = has(s.contact?.name) || has(s.deliveryTerms) || s.leadTimeDays != null;
  return (
    <Card title="Supplier" aside={<button className="link-btn" onClick={() => actions.navigateToSupplierPO(s.name)}>All orders ›</button>}>
      <KeyRows rows={[
        ['Code', s.code],
        has(s.contact?.name) && ['Contact', <span className="prd-contact">{s.contact.name}{contactBits.length > 0 && <small>{contactBits.join(' · ')}</small>}</span>],
        has(s.deliveryTerms) && ['Terms', s.deliveryTerms],
        s.leadTimeDays != null && ['Lead time', `${s.leadTimeDays} days`],
        has(s.address) && s.address !== 'Not yet on file' && ['Address', s.address],
      ]} />
      {!onFile && <p className="prd-empty" style={{ marginTop: 12 }}>Contact, terms and lead time are not on file yet — this supplier came in through a document import.</p>}
      {m && (
        <div className="prd-kpis">
          <div><b>{m.onTime}%</b><small>On time</small></div>
          <div><b>{m.fulfillment}%</b><small>Fulfilment</small></div>
          <div><b>{m.qtyAcc}%</b><small>Qty accuracy</small></div>
        </div>
      )}
    </Card>
  );
}

function ReconciliationCard({ run }) {
  return (
    <Card wide title="Reconciliation · PO vs delivery order vs GRN" aside={<span className={`status ${run.status === 'Clear' ? 'good' : runPending(run) ? 'warn' : 'bad'}`}>{run.status}</span>}>
      {run.lines.length === 0 ? <p className="prd-empty">{run.totalsNote || 'Runs once the goods are received.'}</p> : <>
      <div className="table-scroll prd-items">
        <table className="data-table">
          <thead><tr><th>Item</th><th style={{ textAlign: 'right' }}>PO</th><th style={{ textAlign: 'right' }}>DO</th><th style={{ textAlign: 'right' }}>GRN</th><th>Result</th></tr></thead>
          <tbody>
            {run.lines.map((l, i) => (
              <tr key={i}>
                <td><span className={`prd-tone ${l.tone}`} aria-hidden="true" /><b>{l.desc}</b></td>
                <td style={{ textAlign: 'right' }}>{l.poQty ?? '—'}</td><td style={{ textAlign: 'right' }}>{l.doQty ?? '—'}</td><td style={{ textAlign: 'right' }}>{l.grnQty ?? '—'}</td>
                <td className={`prd-result ${l.tone}`}>{l.result}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {run.totalsNote && <p className="prd-foot">{run.totalsNote}</p>}
      </>}
      <p className="prd-foot">{run.ref}{run.date ? ` · ${run.date}` : ' · not run yet'}</p>
    </Card>
  );
}

export default function PODetail({ po }) {
  const t = poTotals(po);
  const j = orderJourney(po);
  const step = nextStep(po, j);
  // Units differ per line (packs, metres, rolls), so count categories rather than summing quantities.
  const categories = new Set(po.items.map(it => CATEGORY[it.desc]).filter(Boolean)).size;
  const subtotal = po.items.reduce((s, it) => s + lineTotal(it), 0);

  return (
    <div className="prd">
      <DetailHead backLabel="Back" eyebrow="Purchase order" title={po.ref} sub={po.supplier}>
        <div className="prd-head-actions"><span className={`status prd-status ${statusTone(po.status)}`}>{po.status}</span></div>
      </DetailHead>

      <POActions po={po} />

      <section className="prd-card prd-journey-card">
        <Journey steps={poSteps(po, j)} label="Order progress" />
        {step && <NextStep tone={step.tone}>{step.text}</NextStep>}
      </section>

      <Facts>
        <Fact label="Grand total" strong>{money(t.grand)}</Fact>
        <Fact label="Line items">{po.items.length} line{po.items.length === 1 ? '' : 's'}{categories > 1 ? ` · ${categories} categories` : ''}</Fact>
        <Fact label="Order date">{po.orderDate}</Fact>
        <Fact label="Expected delivery">{po.expectedDelivery}</Fact>
      </Facts>

      <div className="prd-grid">
        <Card title="Line items" aside="Amounts in RM">
          <div className="table-scroll prd-items">
            <table className="data-table">
              <thead><tr><th>Description</th><th>Category</th><th style={{ textAlign: 'right' }}>Qty</th><th style={{ textAlign: 'right' }}>Unit price</th><th style={{ textAlign: 'right' }}>Amount</th></tr></thead>
              <tbody>
                {po.items.map((it, i) => (
                  <tr key={i}>
                    <td><b>{it.desc}</b></td>
                    <td>{CATEGORY[it.desc] || <span className="muted">—</span>}</td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{it.qty.toLocaleString('en-MY')} {it.unit}</td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{money(it.unitCost)}</td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}><b>{money(lineTotal(it))}</b></td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                {(po.shipping > 0 || t.tax > 0) && <tr className="sub"><td colSpan={4}>Subtotal</td><td style={{ textAlign: 'right' }}>{money(subtotal)}</td></tr>}
                {po.shipping > 0 && <tr className="sub"><td colSpan={4}>Shipping</td><td style={{ textAlign: 'right' }}>{money(po.shipping)}</td></tr>}
                {t.tax > 0 && <tr className="sub"><td colSpan={4}>Tax ({+(po.taxRate * 100).toFixed(2)}%)</td><td style={{ textAlign: 'right' }}>{money(t.tax)}</td></tr>}
                <tr><td colSpan={4}><b>Grand total</b>{!(po.taxRate > 0) && <span className="muted"> (no tax)</span>}</td><td style={{ textAlign: 'right' }}><b>{money(t.grand)}</b></td></tr>
              </tfoot>
            </table>
          </div>
        </Card>
        <SourceCard po={po} />

        <DeliveryCard po={po} j={j} />
        <SupplierCard po={po} />

        {/* Full-width rows: the reconciliation table reads best wide, and two uneven cards side by side look lopsided. */}
        {j.run && <ReconciliationCard run={j.run} />}
        <Card title="Activity" aside={`${po.activity.length} event${po.activity.length === 1 ? '' : 's'}`} wide>
          <ol className="prd-activity">
            {po.activity.slice().reverse().map((a, i) => <li key={i}><b>{a.e}</b><small>{a.t}</small></li>)}
          </ol>
        </Card>
      </div>
    </div>
  );
}
