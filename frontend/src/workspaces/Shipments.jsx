import { DELIVERY_ORDERS, EXCEPTIONS, SHIPMENTS, findDO, findGRN, findPO, findShipment, findSupplier, money, poTotals } from '@shared/data.js';
import { useApp } from '../state/AppState.jsx';
import { useAuth } from '../state/AuthState.jsx';
import { canAccess, roleCode } from '../lib/access.js';
import { Chevron, DetailHead, PageHead, TabRow } from '../components/ui.jsx';
import { Card, Fact, Facts, HeadActions, Journey, KeyRows, LinkRow, NextStep } from '../components/DetailKit.jsx';
import { statusToneClass } from '../lib/metrics.js';
import DODetail from './DODetail.jsx';
import DOVerify from './DOVerify.jsx';

function ShipmentsList() {
  const { actions } = useApp();
  return (
    <section className="subpanel">
      {SHIPMENTS.map(s => (
        <div key={s.ref} className="list-row" onClick={() => actions.navigateToShipment(s.ref)}>
          <div><div className="row-title">{s.ref}</div><div className="row-sub">{s.supplier} · {s.po}</div></div>
          <div className="row-sub hide-mobile">{s.date}</div>
          <div className="row-sub" style={{ textAlign: 'right' }}>{s.doRef}</div>
          <span className={`status ${statusToneClass(s.tone)}`}>{s.status}</span>
          <Chevron />
        </div>
      ))}
    </section>
  );
}

function DOList() {
  const { actions } = useApp();
  return (
    <section className="subpanel">
      {DELIVERY_ORDERS.map(d => (
        <div key={d.ref} className="list-row" onClick={() => actions.navigateToDO(d.ref)}>
          <div><div className="row-title">{d.ref}</div><div className="row-sub">{d.supplier} · {d.po}</div></div>
          <div className="row-sub hide-mobile">{d.summary.total} lines</div>
          <div className="row-sub" style={{ textAlign: 'right' }}>{d.extraction}</div>
          <span className={`status ${statusToneClass(d.tone)}`}>{d.verification}</span>
          <Chevron />
        </div>
      ))}
    </section>
  );
}

/* Shipment detail — same shape as the PO / DO pages:
   header (+ the one action that's yours) → progress + next step → key facts → what's on board · linked records · supplier. */

const qty = (n, unit) => (n == null ? '—' : `${Number(n).toLocaleString('en-MY')} ${unit || ''}`.trim());
const delivered = s => ['Delivered', 'Partially Delivered', 'Closed'].includes(s.status);

/** Plain-language check for one line on board (from the delivery order). */
function cargoCheck(l) {
  if (l.status === 'conflict') return { tone: 'bad', text: 'Different item than ordered — check at the dock' };
  if (l.status === 'ambiguous' && !l.decided) return { tone: 'bad', text: 'Not linked to a catalogue item — check at the dock' };
  if (l.status === 'rejected') return { tone: 'bad', text: 'Rejected at receiving' };
  if (l.doQty > l.ordered) return { tone: 'warn', text: `${qty(l.doQty - l.ordered, l.uom)} more than ordered` };
  if (l.doQty < l.ordered) return { tone: 'muted', text: `${qty(l.ordered - l.doQty, l.uom)} still to come` };
  return { tone: 'ok', text: '✓ Matches the PO' };
}

/** Milestones → progress steps. Receiving is "done" once a GRN is posted for this shipment's PO. */
function shipmentSteps(s, grn) {
  const STATE = { done: 'done', current: 'current', pending: 'upcoming' };
  return s.milestones.map(m => {
    if (m.label === 'Receiving' && grn) return { label: 'Received', sub: `${grn.ref} · ${grn.date}`, state: 'done' };
    return { label: m.label === 'In Transit' ? 'In transit' : m.label, sub: m.time, state: STATE[m.state] || 'upcoming' };
  });
}

/** Where the shipment stands and what happens next — and whose move it is. */
function shipmentTurn(s, d, grn, user, actions) {
  const isWH = roleCode(user) === 'WH';
  const toCheck = d ? d.summary.ambiguous + d.summary.conflict : 0;
  if (grn) {
    const n = grn.totals.unresolved;
    return {
      tone: n ? 'warn' : 'good', label: 'Received',
      body: <>Posted to <button className="link-btn" onClick={() => actions.navigateToGRN(grn.ref)}>{grn.ref}</button> by {grn.operator}{n ? ` · ${n} line${n === 1 ? '' : 's'} held for exception review` : ' · nothing outstanding'}.</>,
      buttons: [],
    };
  }
  if (!delivered(s)) {
    return { tone: 'info', label: s.status === 'Expected' ? 'Not dispatched yet' : 'On the way', body: <>{s.note} Nothing to do until it arrives at the dock.</>, buttons: [] };
  }
  if (!d) return { tone: 'warn', label: 'Waiting on the supplier', body: 'Arrived without a delivery order — receiving starts once the DO is uploaded.', buttons: [] };
  if (d.extraction !== 'Completed') return { tone: 'warn', label: 'Reading the DO', body: 'The delivery order is still being read — lines appear once it finishes.', buttons: [] };
  if (toCheck) {
    return {
      tone: 'warn', label: isWH ? 'Your action' : 'Next step · Warehouse',
      body: `${toCheck} of ${d.summary.total} delivery-order lines need checking at the dock before the goods can be received.`,
      buttons: [{ label: `Check ${toCheck} line${toCheck === 1 ? '' : 's'}`, primary: isWH, onClick: () => actions.navigateToDOVerify(d.ref) }],
    };
  }
  return {
    tone: 'warn', label: isWH ? 'Your action' : 'Next step · Warehouse',
    body: 'At the dock with a verified delivery order — scan & count the goods to post the GRN.',
    buttons: [{ label: isWH ? 'Start receiving' : 'View receiving', primary: isWH, onClick: () => actions.navigateToReceivingSession(d.ref) }],
  };
}

function ShipmentDetail({ s }) {
  const { actions } = useApp();
  const { user } = useAuth();
  const po = findPO(s.po);
  const d = s.doRef && s.doRef !== '—' ? findDO(s.doRef) : null;
  // A GRN belongs to this shipment when the PO's receipt is linked to it.
  const grn = po?.linked?.shipment === s.ref && po.linked.grn ? findGRN(po.linked.grn) : null;
  const exceptions = EXCEPTIONS.filter(e => e.po === s.po && e.status !== 'Resolved');
  const supplier = findSupplier(s.supplier);
  const turn = shipmentTurn(s, d, grn, user, actions);
  const lines = d && d.extraction === 'Completed' ? d.lines : [];
  const units = lines.reduce((t, l) => t + (l.doQty || 0), 0);
  const checks = lines.map(cargoCheck);
  const issues = checks.filter(c => c.tone === 'bad').length;
  const differ = checks.filter(c => c.tone === 'warn' || c.tone === 'muted').length;
  const hidden = d && lines.length ? d.hiddenMatched || 0 : 0;
  const totalLines = lines.length + hidden;
  const [when, late] = s.date.split(' — ');
  const tone = s.tone === 'good' ? 'good' : s.tone === 'bad' ? 'bad' : s.tone === 'info' ? 'info' : 'warn';
  const link = (ws, el) => (canAccess(user, ws) ? el : null);

  return (
    <div className="prd">
      <DetailHead backLabel="Back to shipments" eyebrow="Shipment" title={s.ref}
        sub={<>{s.supplier} · for {po && canAccess(user, 'po')
          ? <button className="link-btn" onClick={() => actions.navigateToPO(po.ref)}>{po.ref}</button> : s.po}</>}>
        <HeadActions status={s.status} tone={tone} buttons={turn.buttons} />
      </DetailHead>

      <section className="prd-card prd-journey-card">
        <Journey steps={shipmentSteps(s, grn)} label="Shipment progress" />
        <NextStep tone={turn.tone} label={turn.label}>{turn.body}</NextStep>
      </section>

      <Facts>
        <Fact label={delivered(s) ? 'Arrival' : 'Expected arrival'} strong>{when}{late && <small className="shp-late">{late}</small>}</Fact>
        <Fact label="Tracking number"><span className="shp-mono">{s.tracking || '—'}</span></Fact>
        <Fact label="On board">{lines.length ? (hidden ? `${totalLines} lines` : `${totalLines} line${totalLines === 1 ? '' : 's'} · ${units.toLocaleString('en-MY')} units`) : po ? `${po.items.length} PO line${po.items.length === 1 ? '' : 's'}` : '—'}</Fact>
        <Fact label="Order value">{po ? money(poTotals(po).grand) : '—'}</Fact>
      </Facts>

      <div className="prd-grid">
        <Card title="What's on board"
          aside={lines.length ? (issues ? <span className="status bad">{issues} to check</span> : differ ? <span className="status warn">{differ} differ from the PO</span> : <span className="status good">All lines match</span>) : d ? 'From the delivery order' : 'From the PO'}>
          {lines.length > 0 ? (
            <div className="table-scroll prd-items">
              <table className="data-table grn-table shp-cargo">
                <thead><tr><th>Item</th><th className="num">Ordered</th><th className="num">On this delivery</th><th>Check</th></tr></thead>
                <tbody>
                  {lines.map((l, i) => {
                    const c = checks[i];
                    return (
                      <tr key={i}>
                        <td><b>{l.desc}</b><small className="grn-sku">Supplier SKU {l.supplierSku}</small></td>
                        <td className="num" data-label="Ordered">{qty(l.ordered, l.uom)}</td>
                        <td className="num" data-label="On this delivery"><b>{qty(l.doQty, l.uom)}</b></td>
                        <td className={`grn-issue ${c.tone}`}>{c.text}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {hidden > 0 && <p className="prd-foot">+ {hidden} more line{hidden === 1 ? '' : 's'} matched the PO automatically (not listed).</p>}
            </div>
          ) : po ? (
            <>
              <div className="table-scroll prd-items">
                <table className="data-table grn-table">
                  <thead><tr><th>Item</th><th className="num">Ordered</th></tr></thead>
                  <tbody>{po.items.map((it, i) => <tr key={i}><td><b>{it.desc}</b></td><td className="num">{qty(it.qty, it.unit)}</td></tr>)}</tbody>
                </table>
              </div>
              <p className="prd-foot">{d ? 'The delivery order is still being read — shipped quantities appear once it finishes.' : 'Shipped quantities come from the delivery order, which arrives with the goods.'}</p>
            </>
          ) : <p className="prd-empty">No order lines on file.</p>}
        </Card>

        <div className="shp-side">
          <Card title="Linked records">
            <div className="prd-links">
              <LinkRow label="Purchase order" rec={po && link('po', po)} refText={po?.ref} status={po?.status} tone="info"
                meta={po ? `${money(poTotals(po).grand)} · ordered ${po.orderDate}` : ''} onOpen={() => actions.navigateToPO(po.ref)}
                empty={po ? `${po.ref} · Purchasing only` : 'Not linked'} />
              <LinkRow label="Delivery order" rec={d} refText={d?.ref} status={d?.verification} tone={d?.verification === 'Verified' ? 'good' : d?.tone === 'bad' ? 'bad' : 'warn'}
                meta={d ? `${d.date} · ${d.summary.matched}/${d.summary.total} lines matched` : ''} onOpen={() => actions.navigateToDO(d.ref)} empty="Arrives with the goods" />
              <LinkRow label="Goods received" rec={grn} refText={grn?.ref} status={grn?.totals.unresolved ? `${grn.totals.unresolved} unresolved` : grn?.status} tone={grn?.totals.unresolved ? 'bad' : 'good'}
                meta={grn ? `${grn.date} · ${grn.operator}` : ''} onOpen={() => actions.navigateToGRN(grn.ref)} empty="Not received yet" />
            </div>
            {exceptions.length > 0 && (
              <div className="prd-exceptions">
                <b>{exceptions.length} open exception{exceptions.length === 1 ? '' : 's'} on this order</b>
                {exceptions.map(e => <button key={e.ref} className="link-btn" onClick={() => actions.navigateToException(e.ref)}>{e.ref} — {e.category}</button>)}
              </div>
            )}
          </Card>

          {supplier && (
            <Card title="Supplier">
              <KeyRows rows={[
                ['Name', supplier.name],
                supplier.contact?.name && supplier.contact.name !== '—' && ['Contact', <span className="prd-contact">{supplier.contact.name}{supplier.contact.phone && supplier.contact.phone !== '—' && <small>{supplier.contact.phone}</small>}</span>],
                supplier.leadTimeDays != null && ['Lead time', `${supplier.leadTimeDays} days`],
                supplier.metrics && ['On-time delivery', `${supplier.metrics.onTime}%`],
              ]} />
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

export default function Shipments() {
  const { nav, actions } = useApp();
  const verifyDO = nav.doVerifyRef ? findDO(nav.doVerifyRef) : null;
  if (verifyDO) return <DOVerify d={verifyDO} />;
  const ship = nav.shipDetailRef ? findShipment(nav.shipDetailRef) : null;
  if (ship) return <ShipmentDetail s={ship} />;
  const dobj = nav.doDetailRef ? findDO(nav.doDetailRef) : null;
  if (dobj) return <DODetail d={dobj} />;
  return (
    <>
      <PageHead eyebrow="Delivery" title="Shipments & deliveries" sub="Track expected and actual shipment milestones, and verify delivery orders against approved POs." />
      <TabRow tabs={[{ key: 'shipments', label: 'Shipments' }, { key: 'dos', label: 'Delivery Orders' }]} active={nav.shipTab} onSelect={k => actions.rerender({ shipTab: k })} />
      <div id="shipTabBody">{nav.shipTab === 'shipments' ? <ShipmentsList /> : <DOList />}</div>
    </>
  );
}
