/* Notes & history as a scannable timeline: grouped by day, newest first, each entry tagged with what
   kind of event it was (note, assignment, proposal, resolution, supplier reply, system). */
import { Bot, CheckCircle2, Mail, MessageSquare, Send, Undo2, UserCheck } from 'lucide-react';
import { USERS } from '@shared/data.js';
import AnimatedList from './AnimatedList.jsx';
import { initials } from '../lib/access.js';

const KINDS = {
  system: { label: 'System', icon: Bot },
  note: { label: 'Note', icon: MessageSquare },
  assigned: { label: 'Assigned', icon: UserCheck },
  proposed: { label: 'Proposed', icon: Send },
  resolved: { label: 'Resolved', icon: CheckCircle2 },
  sentback: { label: 'Sent back', icon: Undo2 },
  supplier: { label: 'Supplier reply', icon: Mail },
};

function kindOf(n) {
  if (n.supplier) return 'supplier';
  if (n.author === 'System') return 'system';
  if (/^(Assigned to|Took ownership)/.test(n.text)) return 'assigned';
  if (/^Proposed resolution/.test(n.text)) return 'proposed';
  if (/^(Resolved|Authorized resolution)/.test(n.text)) return 'resolved';
  if (/^Sent back/.test(n.text)) return 'sentback';
  return 'note';
}

const parse = t => { const d = new Date(t); if (isNaN(d)) return null; if (d.getFullYear() < 2020) d.setFullYear(2026); return d; };
const dayLabel = d => {
  if (!d) return 'Earlier';
  const today = new Date(); const y = new Date(); y.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === y.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
};
const clock = d => (d ? d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : '');

/** entries: [{ author, time, text, supplier? }] */
export default function RecordTimeline({ entries, maxHeight }) {
  const rows = entries.map((n, i) => ({ ...n, i, d: parse(n.time), kind: kindOf(n) }))
    .sort((a, b) => (b.d?.getTime() || 0) - (a.d?.getTime() || 0) || b.i - a.i);
  // Insert a day header before the first entry of each day.
  const items = [];
  rows.forEach((r, i) => {
    const label = dayLabel(r.d);
    if (i === 0 || label !== dayLabel(rows[i - 1].d)) items.push({ day: label });
    items.push(r);
  });
  if (!rows.length) return <p className="tl-empty">No notes yet.</p>;
  return (
    <AnimatedList items={items} maxHeight={maxHeight} className="tl" renderItem={it => {
      if (it.day) return <div className="tl-day">{it.day}</div>;
      const K = KINDS[it.kind];
      const role = USERS.find(u => u.name === it.author)?.role;
      return (
        <article className={`tl-item ${it.kind}`}>
          <span className="tl-node" aria-hidden="true"><K.icon size={13} strokeWidth={2.2} /></span>
          <div className="tl-card">
            <header>
              {it.author === 'System' || it.supplier
                ? <span className="tl-av sys" aria-hidden="true">{it.supplier ? '✉' : '⚙'}</span>
                : <span className="tl-av" aria-hidden="true">{initials(it.author)}</span>}
              <b>{it.author}</b>
              {role && <small>{role}</small>}
              <span className={`tl-kind ${it.kind}`}>{K.label}</span>
              <time>{clock(it.d) || it.time}</time>
            </header>
            <p>{it.text}</p>
          </div>
        </article>
      );
    }} />
  );
}
