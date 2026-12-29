/* Manager's "Budget used" KPI opens this: each cost centre's committed + actual spend against its allocation. */
import { BUDGETS, budgetAvailable, money } from '@shared/data.js';
import { DrawerHead, RankBar } from './ui.jsx';

function BudgetByDepartment() {
  const rows = Object.keys(BUDGETS).map(d => {
    const b = budgetAvailable(d);
    const used = b.committed + b.actualSpend;
    return { dept: d, b, pct: b.allocated > 0 ? used / b.allocated * 100 : 0 };
  }).sort((a, c) => c.pct - a.pct);
  return (
    <div style={{ padding: '14px 16px' }}>
      {rows.map(r => (
        <RankBar key={r.dept} label={r.dept} value={Math.min(r.pct, 100)} max={100} wide
          color={r.b.available < 0 ? 'var(--red)' : r.pct > 85 ? 'var(--amber)' : 'var(--green)'}
          display={`${r.pct.toFixed(0)}% · ${r.b.available < 0 ? 'over by ' + money(-r.b.available) : money(r.b.available) + ' left'}`} />
      ))}
      <p style={{ fontSize: 10, color: '#888', margin: '10px 0 0' }}>Committed + actual spend against each cost centre's allocation.</p>
    </div>
  );
}


export default function BudgetDrawer() {
  const rows = Object.keys(BUDGETS).map(budgetAvailable);
  const allocated = rows.reduce((t, b) => t + b.allocated, 0);
  const used = rows.reduce((t, b) => t + b.committed + b.actualSpend, 0);
  return (
    <>
      <DrawerHead eyebrow="Budget" title="Budget by cost centre" sub={`${money(used)} of ${money(allocated)} committed or spent`} />
      <BudgetByDepartment />
    </>
  );
}
