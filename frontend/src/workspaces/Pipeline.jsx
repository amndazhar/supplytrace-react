import { useEffect, useRef, useState } from 'react';
import {
  BUDGETS, EXCEPTIONS, POS, PRS, REPLENISHMENT, SHIPMENTS, SUPPLIERS,
  findPR, findProduct, money, pipelineOverview, poTotals, prTotal, receivingQueue, supplierExceptions, supplierPipeline,
} from '@shared/data.js';
import { useApp } from '../state/AppState.jsx';
import { DetailHead, DrawerHead, EmptyState, Metric, PageHead } from '../components/ui.jsx';
import { newPRRef, statusToneClass } from '../lib/metrics.js';
import PipelineScene from './PipelineScene.jsx';

const STAGE_META = {
  budget_request: { label: 'Budget request' },
  budget_approval: { label: 'Budget approval' },
  purchase_order: { label: 'Purchase orders' },
  shipping: { label: 'Shipping' },
  delivery_order: { label: 'Delivery orders' },
  receiving: { label: 'Receiving and GRN' },
  storage: { label: 'Warehouse storage' },
  replenishment: { label: 'Replenishment' },
};

const titleFor = scope => scope === 'all' ? 'End-to-end operational flow' : scope + ' · Supplier pipeline';
const subFor = scope => scope === 'all'
  ? 'Aggregated activity across all suppliers · Select a stage to inspect records'
  : 'Supplier-specific procurement and delivery activity · Select a stage to inspect records';

function currentPipelineData(scope) { return scope === 'all' ? pipelineOverview() : supplierPipeline(scope); }

function PipelineMetrics({ scope }) {
  const d = currentPipelineData(scope);
  if (scope === 'all') {
    const rq = receivingQueue();
    return (
      <>
        <Metric label="Active purchase orders" value={POS.filter(p => p.status !== 'Closed').length} note={`Across ${SUPPLIERS.length} suppliers`} />
        <Metric label="Shipments in transit" value={SHIPMENTS.filter(s => s.status === 'In Transit').length} note={<><span className="dot" />tracked live</>} />
        <Metric label="Expected deliveries" value={SHIPMENTS.filter(s => s.status === 'Expected').length} note="Not yet dispatched" />
        <Metric label="Receiving to complete" value={rq.length} note={`${rq.filter(q => !q.receivable).length} blocked`} />
        <Metric label="Exceptions" value={EXCEPTIONS.filter(e => e.status !== 'Resolved').length} valueClass="orange" note="Require attention" />
      </>
    );
  }
  return (
    <>
      <Metric label="Active purchase orders" value={d.poCount} note={scope} />
      <Metric label="Total PO value" value={money(d.totalValue)} note="All stages" />
      <Metric label="Stages with activity" value={d.stages.filter(s => s.count > 0).length} note="of 8 pipeline stages" />
    </>
  );
}

function StageRecords({ stageKey, scope }) {
  const { actions } = useApp();
  const d = currentPipelineData(scope);
  const stage = d.stages.find(s => s.key === stageKey) || { pos: [] };
  if (stageKey === 'budget_request') {
    const prs = scope === 'all' ? PRS : PRS.filter(p => p.supplier === scope);
    const list = prs.slice(-8).reverse();
    if (!list.length) return <EmptyState>No requisitions yet.</EmptyState>;
    return list.map(p => <div key={p.ref} className="timeline-item" style={{ cursor: 'pointer' }} onClick={() => actions.navigateToPR(p.ref)}><b>{p.ref} · {p.requester}</b><p>{p.dept} · {money(prTotal(p))} · {p.status}</p></div>);
  }
  if (stageKey === 'budget_approval') {
    const prs = (scope === 'all' ? PRS : PRS.filter(p => p.supplier === scope)).filter(p => p.status === 'Pending Approval');
    if (!prs.length) return <EmptyState>Nothing pending approval.</EmptyState>;
    return prs.map(p => <div key={p.ref} className="timeline-item" style={{ cursor: 'pointer' }} onClick={() => actions.navigateToPR(p.ref)}><b>{p.ref} · {p.requester}</b><p>Awaiting approval · {money(prTotal(p))}</p></div>);
  }
  if (stageKey === 'replenishment') {
    if (!REPLENISHMENT.length) return <EmptyState>No replenishment recommendations.</EmptyState>;
    return REPLENISHMENT.map(r => <div key={r.sku} className="timeline-item" style={{ cursor: 'pointer' }} onClick={() => actions.navigateToProduct(r.sku)}><b>{findProduct(r.sku).name}</b><p>{r.projectedStockout} · suggest {r.suggestedQty} {findProduct(r.sku).unit}</p></div>);
  }
  if (!stage.pos || stage.pos.length === 0) return <EmptyState>No purchase orders currently in this stage.</EmptyState>;
  return stage.pos.map(x => <div key={x.po.ref} className="timeline-item" style={{ cursor: 'pointer' }} onClick={() => actions.navigateToPO(x.po.ref)}><b>{x.po.ref} · {x.po.supplier}</b><p>{money(poTotals(x.po).grand)} {x.sub ? '· ' + x.sub : ''}</p></div>);
}

function NewPrDrawer() {
  const { nav, actions } = useApp();
  const descRef = useRef(null), deptRef = useRef(null), costRef = useRef(null);
  const submit = () => {
    const desc = descRef.current.value.trim() || 'New request';
    const dept = deptRef.current.value;
    const cost = parseFloat(costRef.current.value) || 0;
    const ref = newPRRef();
    PRS.push({
      ref, requester: 'Amanda M.', dept, justification: desc, requiredBy: 'TBD', supplier: null,
      items: [{ desc, qty: 1, unit: 'lot', unitCost: cost }], status: 'Pending Approval', submittedAt: 'Just now',
      approvals: [], attachments: [], activity: [{ t: 'Just now', e: `${ref} created by Amanda M.` }],
    });
    actions.closeDrawer();
    actions.showToast(`${ref} submitted for approval`);
    if (nav.workspace === 'pipeline') actions.showWorkspace('pipeline');
  };
  return (
    <>
      <DrawerHead eyebrow="New request" title="Create budget request" sub="Submits a draft purchase requisition" />
      <div className="drawer-body">
        <div className="field-row"><label>Description</label><input ref={descRef} placeholder="e.g. Replacement safety equipment" /></div>
        <div className="field-row"><label>Department</label><select ref={deptRef}>{Object.keys(BUDGETS).map(d => <option key={d}>{d}</option>)}</select></div>
        <div className="field-row"><label>Estimated cost</label><input ref={costRef} type="number" placeholder="0.00" /></div>
        <button className="btn primary" onClick={submit}>Submit for approval</button>
      </div>
    </>
  );
}

function PipelineMain() {
  const { nav, actions } = useApp();
  const scope = nav.pipelineScope;
  const openStage = nav.pipelineOpenStage;
  const [selected, setSelected] = useState(openStage || 'purchase_order');
  const [detailOpen, setDetailOpen] = useState(!!openStage);
  const [tooltipFromSelect, setTooltipFromSelect] = useState(!!openStage);
  const [viewMode, setViewMode] = useState('flow');
  const [header, setHeader] = useState({ title: titleFor(scope), sub: subFor(scope) });
  const [supplierHeading, setSupplierHeading] = useState('Supplier activity');
  const lowerGridRef = useRef(null);

  useEffect(() => { if (openStage) actions.update({ pipelineOpenStage: null }); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const data = currentPipelineData(scope);
  const overview = pipelineOverview();
  const stageOf = k => data.stages.find(s => s.key === k) || { count: 0 };
  const sel = stageOf(selected);
  const tooltip = tooltipFromSelect
    ? { title: (STAGE_META[selected] || { label: selected }).label, sub: `${sel.count} record${sel.count === 1 ? '' : 's'}` }
    : { title: 'Purchase orders', sub: `${stageOf('purchase_order').count} active records` };

  const selectStage = (k) => { setSelected(k); setTooltipFromSelect(true); setDetailOpen(true); };
  const setScope = (name) => {
    actions.update({ pipelineScope: name });
    setHeader({ title: titleFor(name), sub: subFor(name) });
    setSelected('purchase_order'); setTooltipFromSelect(false); setDetailOpen(false);
  };
  const setView = (mode) => {
    setViewMode(mode);
    if (mode === 'suppliers') {
      setHeader({ title: 'Supplier activity overview', sub: 'Select a supplier below to focus the pipeline on its orders and deliveries' });
      setSupplierHeading('Select a supplier');
      lowerGridRef.current && lowerGridRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } else {
      setHeader({ title: titleFor(scope), sub: 'Aggregated activity across all suppliers · Select a stage to inspect records' });
      setSupplierHeading('Supplier activity');
    }
  };

  const meta = STAGE_META[selected] || { label: selected };

  return (
    <>
      <PageHead eyebrow="Supply chain control centre" title="Procurement pipeline" sub="Follow every order from budget approval to its final warehouse location.">
        <div className="head-controls">
          <select id="supplierFilter" aria-label="Select supplier" value={scope} onChange={(e) => setScope(e.target.value)}>
            <option value="all">All suppliers</option>
            {SUPPLIERS.map(s => <option key={s.name} value={s.name}>{s.name}</option>)}
          </select>
          <button className="btn" id="resetBtn" onClick={() => setScope('all')}>Reset view</button>
          <button className="btn primary" onClick={() => actions.openDrawer(<NewPrDrawer />)}>＋ New budget request</button>
        </div>
      </PageHead>
      <section className="metrics" id="pipelineMetrics"><PipelineMetrics scope={scope} /></section>
      <section className="pipeline-card">
        <div className="panel-head">
          <div><div className="panel-title" id="pipelineTitle">{header.title}</div><div className="panel-sub" id="pipelineSubtitle">{header.sub}</div></div>
          <div className="view-switch">
            <button className={viewMode === 'flow' ? 'selected' : ''} onClick={() => setView('flow')}>Pipeline</button>
            <button className={viewMode === 'suppliers' ? 'selected' : ''} onClick={() => setView('suppliers')}>Supplier view</button>
          </div>
        </div>
        <div className="scene-wrap" id="sceneView" style={{ display: detailOpen ? 'none' : 'block' }}>
          <PipelineScene data={data} selected={selected} onSelect={selectStage} tooltip={tooltip} />
        </div>
        <div className="detail-view" id="detailView" style={{ display: detailOpen ? 'block' : 'none' }}>
          {detailOpen && (
            <>
              <div className="detail-top">
                <div className="hdr-row">
                  <button className="hdr-back" onClick={() => setDetailOpen(false)} aria-label="Back to pipeline" title="Back to pipeline">‹</button>
                  <div><h3 id="detailTitle">{meta.label}</h3><p id="detailDesc">Records currently in this stage</p></div>
                </div>
                <span className={`status ${sel.count > 0 ? 'warn' : 'good'}`}>{sel.count} record{sel.count === 1 ? '' : 's'}</span>
              </div>
              <div className="record-grid">
                <div className="record-box"><small>Records in this stage</small><b id="detailCount">{sel.count}</b></div>
                <div className="record-box"><small>Scope</small><b>{scope === 'all' ? 'All suppliers' : scope}</b></div>
                <div className="record-box"><small>Updated</small><b>Live data</b></div>
              </div>
              <div style={{ fontSize: 11, fontWeight: 750, marginBottom: 8 }}>Records</div>
              <div className="record-timeline"><StageRecords stageKey={selected} scope={scope} /></div>
            </>
          )}
        </div>
      </section>
      <div className="lower-grid" id="lowerGrid" ref={lowerGridRef} style={{ display: detailOpen ? 'none' : 'grid' }}>
        <section className="subpanel">
          <div className="subpanel-head"><b id="supplierHeading">{supplierHeading}</b><span>Click a supplier to explore its pipeline →</span></div>
          <div className="supplier-list" id="supplierList">
            {SUPPLIERS.map(s => {
              const sp = supplierPipeline(s.name);
              const hasEx = supplierExceptions(s.name).some(e => e.status !== 'Resolved');
              return (
                <div key={s.name} className="supplier-row" onClick={() => setScope(s.name)}>
                  <div><div className="supplier-name">{s.name}</div><div className="supplier-meta">{s.code} · {s.leadTimeDays != null ? s.leadTimeDays + 'd lead time' : 'Lead time n/a'}</div></div>
                  <div className="supplier-stat">{sp.poCount} <small>Active POs</small></div>
                  <div className="supplier-stat hide-mobile">{money(sp.totalValue)} <small>Total value</small></div>
                  <span className={`status ${hasEx ? 'warn' : 'good'}`}>{hasEx ? 'Attention' : 'On track'}</span>
                </div>
              );
            })}
          </div>
        </section>
        <section className="subpanel">
          <div className="subpanel-head"><b>Attention required</b><span>{overview.attention.length} open</span></div>
          <div className="attention">
            {overview.attention.slice(0, 5).map((it, i) => (
              <div key={i} className="issue" onClick={() => actions.openAttentionItem(it)}><div className="issue-icon">!</div><div><b>{it.label}</b><p>{it.sub || ''}</p></div></div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}

function PRDetail({ pr }) {
  const { actions } = useApp();
  return (
    <>
      <DetailHead backLabel="Back to pipeline" eyebrow="Budget request" title={pr.ref} sub={`${pr.requester} · ${pr.dept}`}>
        <span className={`status ${statusToneClass(pr.status === 'Pending Approval' ? 'warn' : 'good')}`}>{pr.status}</span>
      </DetailHead>
      <section className="metrics" style={{ gridTemplateColumns: 'repeat(3,1fr)' }}>
        <Metric label="Required by" value={pr.requiredBy} valueStyle={{ fontSize: 16 }} />
        <Metric label="Estimated total" value={money(prTotal(pr))} />
        <Metric label="Submitted" value={pr.submittedAt || 'Draft'} valueStyle={{ fontSize: 16 }} />
      </section>
      <div className="lower-grid">
        <section className="pipeline-card">
          <div className="panel-head"><div><div className="panel-title">Justification</div></div></div>
          <div style={{ padding: '18px 21px' }}>
            <p style={{ fontSize: 12, color: '#555', lineHeight: 1.6, margin: 0 }}>{pr.justification}</p>
            {pr.convertedToPO && <button className="btn sm" style={{ marginTop: 14 }} onClick={() => actions.navigateToPO(pr.convertedToPO)}>View {pr.convertedToPO}</button>}
          </div>
        </section>
        <section className="subpanel">
          <div className="subpanel-head"><b>Approval history</b><span>{pr.approvals.length}</span></div>
          <div className="attention">
            {pr.approvals.length
              ? pr.approvals.map((a, i) => <div key={i} className="issue" style={{ cursor: 'default' }}><div className="issue-icon">✓</div><div><b>{a.decision} by {a.approver}</b><p>{a.decisionAt} — {a.comments}</p></div></div>)
              : <EmptyState>No decisions recorded yet.</EmptyState>}
          </div>
        </section>
      </div>
    </>
  );
}

export default function Pipeline() {
  const { nav } = useApp();
  const pr = nav.pipelinePRDetailRef ? findPR(nav.pipelinePRDetailRef) : null;
  if (pr) return <PRDetail pr={pr} />;
  return <PipelineMain />;
}
