import { useEffect, useState } from 'react';
import { DELIVERY_ORDERS, SHIPMENTS, findDO, findShipment } from '@shared/data.js';
import { useApp } from '../state/AppState.jsx';
import { ActivityList, Chevron, DetailHead, Metric, PageHead, TabRow } from '../components/ui.jsx';
import { doVerifyStatusTone, statusToneClass } from '../lib/metrics.js';
import LorryView from './LorryView.jsx';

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

function ShipmentDetail({ s }) {
  const { actions } = useApp();
  return (
    <>
      <DetailHead backLabel="Back to shipments" eyebrow="Shipment" title={s.ref} sub={`${s.supplier} · ${s.po}`}>
        <span className={`status ${statusToneClass(s.tone)}`}>{s.status}</span>
      </DetailHead>
      <LorryView shipment={s} />
      <div className="lower-grid">
        <section className="pipeline-card">
          <div className="panel-head"><div><div className="panel-title">Milestones</div></div></div>
          <div style={{ padding: '20px 21px' }}>
            {s.milestones.map((m, i) => (
              <div key={i} className="ms-row">
                <div className={`ms-dot ${m.state}`} />
                {i < s.milestones.length - 1 && <div className={`ms-line ${m.state === 'done' ? 'done' : ''}`} />}
                <div className="ms-label"><b>{m.label}</b><span>{m.time}</span></div>
              </div>
            ))}
          </div>
        </section>
        <section className="subpanel">
          <div className="subpanel-head"><b>Related records</b></div>
          <div style={{ padding: '14px 16px' }}>
            <p style={{ fontSize: 11, color: '#555', lineHeight: 1.6, margin: '0 0 12px' }}>{s.note}</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {s.doRef && s.doRef !== '—' && <button className="btn sm" onClick={() => actions.navigateToDO(s.doRef)}>View {s.doRef}</button>}
              <button className="btn sm" onClick={() => actions.navigateToPO(s.po)}>View {s.po}</button>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}

function DODetail({ d }) {
  const { actions } = useApp();
  const needsVerification = d.extraction === 'Completed' && d.verification !== 'Verified';
  return (
    <>
      <DetailHead backLabel="Back to delivery orders" eyebrow="Delivery order" title={d.ref} sub={`${d.supplier} · linked to ${d.po}`}>
        <span className={`status ${statusToneClass(d.tone)}`}>{d.verification}</span>
      </DetailHead>
      <section className="metrics" style={{ gridTemplateColumns: 'repeat(3,1fr)' }}>
        <Metric label="Total lines" value={d.summary.total} />
        <Metric label="Matched" value={d.summary.matched} />
        <Metric label="Needs review" value={d.summary.ambiguous + d.summary.conflict} valueClass="orange" />
      </section>
      <div className="lower-grid">
        <section className="pipeline-card">
          <div className="panel-head"><div><div className="panel-title">Document</div></div></div>
          <div style={{ padding: '18px 21px' }}>
            {d.extraction !== 'Completed' && <div className="status warn" style={{ marginBottom: 12 }}>{d.processingNote || 'Extraction in progress'}</div>}
            <p style={{ fontSize: 11, color: '#888', margin: '0 0 14px' }}>{d.doc.name} · {d.doc.pages} page(s) · {d.doc.confidence}</p>
            {needsVerification && <button className="btn primary sm" onClick={() => actions.navigateToDOVerify(d.ref)}>Open verification workspace</button>}
          </div>
        </section>
        <section className="subpanel">
          <div className="subpanel-head"><b>Activity</b><span>{d.activity.length}</span></div>
          <ActivityList activity={d.activity} />
        </section>
      </div>
    </>
  );
}

function DOVerify({ d }) {
  const { nav, actions, highlightRef } = useApp();
  const lines = nav.doVerifyLines || JSON.parse(JSON.stringify(d.lines));
  const [flashIdx, setFlashIdx] = useState(null);

  useEffect(() => {
    if (!nav.doVerifyLines) actions.update({ doVerifyLines: lines });
    const idx = highlightRef.current;
    highlightRef.current = null;
    if (idx == null) return;
    const raf = requestAnimationFrame(() => {
      const el = document.getElementById('doline-' + idx);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setFlashIdx(idx);
    });
    const t = setTimeout(() => setFlashIdx(null), 1500);
    return () => { cancelAnimationFrame(raf); clearTimeout(t); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const unresolved = lines.filter(l => l.status === 'ambiguous' || l.status === 'conflict').length;
  const confirm = (i) => {
    const next = lines.map((l, j) => j === i ? { ...l, status: 'matched', rationale: 'Confirmed by Amanda M.' } : l);
    actions.rerender({ doVerifyLines: next });
    actions.showToast('Mapping confirmed');
  };

  return (
    <>
      <DetailHead backLabel="Back to delivery orders" eyebrow="Verification" title={`Verify ${d.ref}`} sub={`${d.supplier} · ${d.po}`}>
        <span className={`status ${unresolved > 0 ? 'warn' : 'good'}`}>{unresolved > 0 ? unresolved + ' unresolved' : 'All resolved'}</span>
      </DetailHead>
      <section className="pipeline-card">
        <div className="panel-head"><div><div className="panel-title">Delivery lines</div><div className="panel-sub">{lines.length} line(s)</div></div></div>
        <div style={{ padding: '16px 21px' }}>
          {lines.map((l, i) => (
            <div key={i} id={`doline-${i}`} className={flashIdx === i ? 'line-flash' : undefined} style={{ border: '1px solid var(--line)', borderRadius: 9, padding: '12px 14px', marginBottom: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div><b style={{ fontSize: 12 }}>{l.desc}</b><div style={{ fontSize: 10, color: '#888', marginTop: 2 }}>{l.supplierSku} · ordered {l.ordered} · DO {l.doQty} {l.uom}</div></div>
                <span className={`status ${doVerifyStatusTone(l.status)}`}>{l.status}</span>
              </div>
              <div style={{ fontSize: 10, color: '#888', marginTop: 8 }}>{l.rationale}</div>
              {l.status === 'ambiguous' && <button className="btn sm" style={{ marginTop: 10 }} onClick={() => confirm(i)}>Confirm mapping</button>}
              {l.status === 'conflict' && <button className="btn sm" style={{ marginTop: 10 }} onClick={() => confirm(i)}>Confirm substitution</button>}
            </div>
          ))}
          <div className={`status ${unresolved > 0 ? 'warn' : 'good'}`} style={{ marginTop: 6 }}>{unresolved > 0 ? unresolved + ' line(s) still need a decision' : 'All lines resolved — ready for receiving'}</div>
        </div>
      </section>
    </>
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
