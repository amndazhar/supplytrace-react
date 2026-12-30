/* Settings › Warehouse setup — bin capacities and the "nearly full" threshold (Admin edits, Warehouse views).
   Plus Settings › Change history (Admin). */
import { useRef, useState } from 'react';
import { CONFIG } from '@shared/settings.js';
import { useApp } from '../../state/AppState.jsx';
import { useAuth } from '../../state/AuthState.jsx';
import { WH_ZONES, WH_ZONE_LABELS, whBinStats, whZoneBin } from '../../lib/warehouse.js';
import { auditLog, saveSection } from '../../lib/settingsStore.js';
import { SECTIONS } from '@shared/settings.js';
import { ActionDrawer } from '../../components/DetailKit.jsx';
import { DetailBlock, DetailRow, SaveBar, SectionHead, SettingRow, SettingsDetail, historyFor, useCanEdit, useSectionForm } from './kit.jsx';

const summarise = (b, a) => [
  ...Object.keys(a.capacity).filter(k => b.capacity[k] !== a.capacity[k]).map(k => `${k} capacity ${b.capacity[k]} → ${a.capacity[k]}`),
  b.warnPct !== a.warnPct && `Nearly-full warning ${b.warnPct}% → ${a.warnPct}%`,
].filter(Boolean).join(' · ') || 'Updated';

function EditCapacity({ loc }) {
  const { actions } = useApp();
  const { user } = useAuth();
  const val = useRef(CONFIG.warehouse.capacity[loc]);
  const [v, setV] = useState(val.current);
  const back = () => actions.openModal(<BinDetail zone={WH_ZONES.find(z => z.bins.includes(loc)).id} />);
  const used = whBinStats(whZoneBin(WH_ZONES.find(z => z.bins.includes(loc)).id)).used;
  return (
    <ActionDrawer eyebrow="Edit bin capacity" title={loc} confirm="Save capacity" onDone={back} onCancel={back} cancelLabel="Back"
      sub={`${used} units stored now`}
      onConfirm={() => { const next = { ...CONFIG.warehouse, capacity: { ...CONFIG.warehouse.capacity, [loc]: val.current } }; return saveSection(user, 'warehouse', next, summarise(CONFIG.warehouse, next)); }}>
      <div className="field-row"><label>Capacity (units) *</label><input type="number" min="1" step="1" value={Number.isFinite(v) ? v : ''} onChange={e => { const n = e.target.value === '' ? NaN : Number(e.target.value); val.current = n; setV(n); }} /></div>
      {Number.isFinite(v) && v < used && <p className="act-check warn">Less than what’s stored now ({used}) — the bin will show as over capacity.</p>}
    </ActionDrawer>
  );
}

function BinDetail({ zone }) {
  const { actions } = useApp();
  const canEdit = useCanEdit('warehouse');
  const bin = whZoneBin(zone);
  const st = whBinStats(bin);
  return (
    <SettingsDetail eyebrow={`Zone ${zone} · ${WH_ZONE_LABELS[zone]}`} title={bin.loc} sub={`${st.pct.toFixed(0)}% full`}
      history={historyFor('warehouse').filter(h => h.summary.includes(bin.loc) || h.summary.includes('warning'))}
      buttons={canEdit ? [{ label: 'Edit capacity', primary: true, onClick: () => actions.openModal(<EditCapacity loc={bin.loc} />) }] : []}
      rows={[
        ['Capacity', `${st.capacity} units`], ['Stored', `${st.used} units`],
        ['Occupancy', <span className={`status ${st.tone}`}>{st.pct.toFixed(0)}%{st.quarantine ? ' · quarantine' : st.tone === 'warn' ? ' · nearly full' : ''}</span>],
        ['Nearly-full warning', `Above ${CONFIG.warehouse.warnPct}%`],
      ]}>
      <DetailBlock title={`Items stored (${bin.items.length})`} empty="Empty.">
        {bin.items.length > 0 && <ul className="set-list">{bin.items.map((it, i) => <li key={i}><b>{it.name || it.product}</b> · {it.qty} {it.unit || ''}</li>)}</ul>}
      </DetailBlock>
    </SettingsDetail>
  );
}

export function WarehouseSection() {
  const { actions } = useApp();
  const canEdit = useCanEdit('warehouse');
  const form = useSectionForm('warehouse', summarise);
  const d = form.draft;
  return (
    <>
      <SectionHead section="warehouse" resettable title="Warehouse setup" desc="How much each bin holds and when it counts as nearly full. Drives occupancy on the Warehouse page, the overview KPIs and putaway." />
      <section className="set-card">
        <SettingRow label="Nearly-full warning" error={form.errors.warnPct} help="Bins above this show amber on the Warehouse page and in putaway.">
          <span className="set-num"><input type="number" min="50" max="100" value={Number.isFinite(d.warnPct) ? d.warnPct : ''} disabled={!canEdit} aria-label="Nearly-full warning percent"
            onChange={e => form.set({ warnPct: e.target.value === '' ? NaN : Number(e.target.value) })} /><em>%</em></span>
        </SettingRow>
      </section>
      <section className="set-card flush">
        <h3 className="pad">Bins <small>Warehouse 1 · {WH_ZONES.length} zones</small></h3>
        {WH_ZONES.map(z => {
          const bin = whZoneBin(z.id);
          const cap = d.capacity[bin.loc];
          const used = whBinStats(bin).used;
          const pct = cap > 0 ? used / cap * 100 : 0;
          const tone = z.id === 'QUAR' ? 'bad' : pct > d.warnPct ? 'warn' : 'good';
          return (
            <div key={z.id} className={`set-bin${form.errors['cap:' + bin.loc] ? ' has-error' : ''}`}>
              <DetailRow label={`${bin.loc} details`} onOpen={() => actions.openModal(<BinDetail zone={z.id} />)}>
                <span className="set-item-main"><b>{bin.loc}</b><small>Zone {z.id} · {WH_ZONE_LABELS[z.id]} · {bin.items.length} item line{bin.items.length === 1 ? '' : 's'}</small></span>
                <span className="set-item-col">{used}<small>stored</small></span>
                <span className={`status ${tone}`}>{Number.isFinite(pct) ? pct.toFixed(0) : '—'}%</span>
              </DetailRow>
              <span className="set-num"><input type="number" min="1" step="1" value={Number.isFinite(cap) ? cap : ''} disabled={!canEdit} aria-label={`${bin.loc} capacity`}
                onChange={e => form.set(x => ({ capacity: { ...x.capacity, [bin.loc]: e.target.value === '' ? NaN : Number(e.target.value) } }))} /><em>units</em></span>
              {form.errors['cap:' + bin.loc] && <p className="set-error">{form.errors['cap:' + bin.loc]}</p>}
            </div>
          );
        })}
      </section>
      <SaveBar form={form} canEdit={canEdit} />
    </>
  );
}

/* ---------- Change history (Admin) ---------- */

function AuditDetail({ entry }) {
  const fmt = v => (v == null ? '—' : <pre className="set-json">{JSON.stringify(v, null, 2)}</pre>);
  return (
    <SettingsDetail eyebrow={`${SECTIONS[entry.section]?.label || entry.section} · change`} title={entry.summary} sub={`${entry.by} · ${entry.role} · ${entry.at}`}
      rows={[['Changed by', `${entry.by} (${entry.role})`], ['When', entry.at], ['Section', SECTIONS[entry.section]?.label || entry.section], entry.target && ['Record', entry.target]]}>
      <div className="set-grid2">
        <DetailBlock title="Before">{fmt(entry.before)}</DetailBlock>
        <DetailBlock title="After">{fmt(entry.after)}</DetailBlock>
      </div>
    </SettingsDetail>
  );
}

export function HistorySection() {
  const { actions } = useApp();
  const [section, setSection] = useState('');
  const list = auditLog(section ? { section } : {});
  return (
    <>
      <header className="set-head"><div><h2>Change history</h2><p>Every settings change: who made it, when, and what it was before.</p></div>
        <div className="set-head-actions">
          <select value={section} onChange={e => setSection(e.target.value)} aria-label="Filter by section">
            <option value="">All sections</option>
            {Object.entries(SECTIONS).filter(([k, s]) => s.group === 'Organisation' && k !== 'history').map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
          </select>
        </div>
      </header>
      <section className="set-card flush">
        {list.length === 0 && <p className="set-empty pad">No changes yet — every section is on its defaults.</p>}
        {list.map((a, i) => (
          <DetailRow key={i} label="Change details" onOpen={() => actions.openModal(<AuditDetail entry={a} />)}>
            <span className="set-item-main"><b>{a.summary}</b><small>{SECTIONS[a.section]?.label || a.section}</small></span>
            <span className="set-item-col">{a.by}<small>{a.at}</small></span>
          </DetailRow>
        ))}
      </section>
    </>
  );
}
