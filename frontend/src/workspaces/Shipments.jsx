import { DELIVERY_ORDERS, SHIPMENTS, findDO, findShipment } from '@shared/data.js';
import { useApp } from '../state/AppState.jsx';
import { Chevron, DetailHead, PageHead, TabRow } from '../components/ui.jsx';
import { statusToneClass } from '../lib/metrics.js';
import LorryView from './LorryView.jsx';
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
