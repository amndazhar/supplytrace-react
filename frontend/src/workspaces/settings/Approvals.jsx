/* Settings › Approval rules — PO self-approval limit (AR-03/04) and the second approval for large
   Procurement requests (AR-02). Administrators edit; Managers can see the rules they work under. */
import { APPROVAL_RULES, POS, PRS, poTotals, prRules, prTotal, money } from '@shared/data.js';
import { useApp } from '../../state/AppState.jsx';
import { DetailBlock, DetailRow, MoneyInput, SaveBar, SectionHead, SettingRow, SettingsDetail, Toggle, historyFor, rm, useCanEdit, useSectionForm } from './kit.jsx';

const summarise = (b, a) => [
  b.poSelfApproveLimit !== a.poSelfApproveLimit && `PO self-approval limit ${rm(b.poSelfApproveLimit)} → ${rm(a.poSelfApproveLimit)}`,
  b.procurementSelfApprove !== a.procurementSelfApprove && `Procurement self-approval ${a.procurementSelfApprove ? 'on' : 'off'}`,
  b.secondApprovalActive !== a.secondApprovalActive && `Second approval (AR-02) ${a.secondApprovalActive ? 'on' : 'off'}`,
  b.secondApprovalOver !== a.secondApprovalOver && `Second approval over ${rm(b.secondApprovalOver)} → ${rm(a.secondApprovalOver)}`,
].filter(Boolean).join(' · ') || 'Updated';

/** Records a rule applies to right now. */
function appliesTo(rule) {
  if (rule.id === 'AR-01') return PRS.filter(p => p.status === 'Pending Approval').map(p => [p.ref, `${money(prTotal(p))} · ${p.dept}`]);
  if (rule.id === 'AR-02') return PRS.filter(p => p.status === 'Pending Approval' && prRules(p).some(r => r.id === 'AR-02')).map(p => [p.ref, money(prTotal(p))]);
  if (rule.id === 'AR-04') return POS.filter(p => p.status === 'Pending Approval').map(p => [p.ref, `${money(poTotals(p).grand)} · ${p.supplier}`]);
  if (rule.id === 'AR-03') return POS.filter(p => p.approval?.rule === 'AR-03').map(p => [p.ref, `${money(poTotals(p).grand)} · self-approved by ${p.approval.approver}`]);
  return [];
}
const LOCKED = { 'AR-01': 'Every budget request needs a Manager’s approval', 'AR-05': 'Direct purchases always need a written reason' };

function RuleDetail({ id }) {
  const { actions } = useApp();
  const canEdit = useCanEdit('approvals');
  const r = APPROVAL_RULES.find(x => x.id === id);
  const recs = appliesTo(r);
  return (
    <SettingsDetail eyebrow={`Approval rule · ${r.id}`} title={`${r.workflow} · ${r.amountRange}`} sub={r.scope}
      history={['AR-02', 'AR-03', 'AR-04'].includes(id) ? historyFor('approvals') : []}
      buttons={canEdit && !LOCKED[id] ? [{ label: 'Edit in Approval rules', primary: true, onClick: actions.closeDrawer }] : []}
      rows={[
        ['Rule', r.id], ['Workflow', r.workflow], ['Applies to', r.scope], ['Amount', r.amountRange],
        ['Approver', r.approverRole], ['Step', r.sequence === 2 ? 'Second approval' : 'First approval'],
        ['Status', <span className={`status ${r.active ? 'good' : ''}`}>{r.active ? 'Active' : 'Inactive'}</span>],
        LOCKED[id] && ['Policy', `${LOCKED[id]} — can’t be switched off`],
        ['No self-approval', 'Always on — nobody approves their own request or PO'],
      ]}>
      <DetailBlock title={`Applies to now (${recs.length})`} empty="No open records match this rule right now.">
        {recs.length > 0 && <ul className="set-list">{recs.map(([ref, t]) => <li key={ref}><b>{ref}</b> · {t}</li>)}</ul>}
      </DetailBlock>
    </SettingsDetail>
  );
}

export default function ApprovalsSection() {
  const { actions } = useApp();
  const canEdit = useCanEdit('approvals');
  const form = useSectionForm('approvals', summarise);
  const d = form.draft, e = form.errors, ro = !canEdit;
  const pendingPOs = POS.filter(p => p.status === 'Pending Approval').length;
  return (
    <>
      <SectionHead section="approvals" resettable title="Approval rules" desc="Who must approve budget requests and purchase orders, and above which amounts. Changes apply to the next decision — records already approved keep their approval." />
      <section className="set-card">
        <h3>Purchase orders</h3>
        <SettingRow label="Procurement may self-approve small POs (AR-03)" help={d.procurementSelfApprove ? 'POs up to the limit are issued straight away by Procurement.' : 'Off — every purchase order waits for a Manager.'}>
          <Toggle checked={d.procurementSelfApprove} disabled={ro} onChange={v => form.set({ procurementSelfApprove: v })} label="Procurement may self-approve" />
        </SettingRow>
        <SettingRow label="Self-approval limit" error={e.poSelfApproveLimit}
          help={`POs above this go to a Manager (AR-04). ${pendingPOs} PO${pendingPOs === 1 ? '' : 's'} waiting on a Manager now.`}>
          <MoneyInput label="Self-approval limit" value={d.poSelfApproveLimit} disabled={ro || !d.procurementSelfApprove} onChange={v => form.set({ poSelfApproveLimit: v })} />
        </SettingRow>
      </section>
      <section className="set-card">
        <h3>Budget requests</h3>
        <SettingRow label="Manager approval for every request (AR-01)" locked={LOCKED['AR-01']} help="Every request is approved by a Manager / Supervisor who didn’t raise it.">
          <Toggle checked disabled label="Manager approval for every request" onChange={() => {}} />
        </SettingRow>
        <SettingRow label="Second Manager for large Procurement requests (AR-02)" help="A second, different Manager must also approve.">
          <Toggle checked={d.secondApprovalActive} disabled={ro} onChange={v => form.set({ secondApprovalActive: v })} label="Second Manager approval" />
        </SettingRow>
        <SettingRow label="Second approval above" error={e.secondApprovalOver} help="Procurement-department requests over this amount need two approvals.">
          <MoneyInput label="Second approval above" value={d.secondApprovalOver} disabled={ro || !d.secondApprovalActive} onChange={v => form.set({ secondApprovalOver: v })} />
        </SettingRow>
      </section>
      <section className="set-card flush">
        <h3 className="pad">Rules in effect <small>{APPROVAL_RULES.filter(r => r.active).length} active</small></h3>
        {APPROVAL_RULES.map(r => (
          <DetailRow key={r.id} label={`${r.id} details`} onOpen={() => actions.openModal(<RuleDetail id={r.id} />)}>
            <code className="set-code">{r.id}</code>
            <span className="set-item-main"><b>{r.workflow} · {r.amountRange}</b><small>{r.scope} → {r.approverRole}</small></span>
            <span className="set-item-col">{appliesTo(r).length}<small>open records</small></span>
            <span className={`status ${r.active ? 'good' : ''}`}>{r.active ? 'Active' : 'Inactive'}</span>
          </DetailRow>
        ))}
      </section>
      <SaveBar form={form} canEdit={canEdit} />
    </>
  );
}
