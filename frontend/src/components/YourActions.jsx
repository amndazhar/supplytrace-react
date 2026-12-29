/* "Your actions" rail beside the flow: what's waiting on you (To do) and what you're waiting on (Waiting).
   When a stage is selected in the flow, To do narrows to that stage. */
import { useState } from 'react';
import { useApp } from '../state/AppState.jsx';
import { useAuth } from '../state/AuthState.jsx';
import { Chevron } from './ui.jsx';
import { actionsFor, ageText, waitingOnOthers } from '../lib/workflow.js';

const LIMIT = 6;
const shortRole = r => r.replace(' / Supervisor', '').replace(' Staff', '');

export default function YourActions({ stage, stageLabel, onClearStage }) {
  const { actions } = useApp();
  const { user } = useAuth();
  const [tab, setTab] = useState('todo');
  const [all, setAll] = useState(false);
  const todo = actionsFor(user);
  const waiting = waitingOnOthers(user);
  const filtered = tab === 'todo' && stage ? todo.filter(a => a.stage === stage) : null;
  const list = tab === 'todo' ? (filtered || todo) : waiting;
  const shown = all ? list : list.slice(0, LIMIT);
  const open = it => it.open(actions);
  const key = (e, it) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(it); } };

  return (
    <section className="subpanel ya-rail your-actions" aria-label="Your actions">
      <div className="ya-rail-head">
        <b>Your actions</b>
        <div className="ya-tabs" role="tablist">
          <button role="tab" aria-selected={tab === 'todo'} className={tab === 'todo' ? 'on' : ''} onClick={() => { setTab('todo'); setAll(false); }}>
            To do <span className={todo.length ? 'n hot' : 'n'}>{todo.length}</span>
          </button>
          <button role="tab" aria-selected={tab === 'waiting'} className={tab === 'waiting' ? 'on' : ''} onClick={() => { setTab('waiting'); setAll(false); }}>
            Waiting <span className="n">{waiting.length}</span>
          </button>
        </div>
      </div>

      {filtered && (
        <div className="ya-filter">
          {filtered.length} of {todo.length} in <b>{stageLabel}</b>
          <button type="button" className="link-btn" onClick={onClearStage}>Show all</button>
        </div>
      )}

      {list.length === 0 ? (
        <div className="ya-empty">
          {tab === 'todo'
            ? (filtered ? `Nothing for you in ${stageLabel}.` : '✓ You’re all caught up.')
            : 'Nothing of yours is waiting on someone else.'}
        </div>
      ) : (
        <div className="ya-list" role="list">
          {shown.map(it => tab === 'todo' ? (
            <div key={it.key} role="listitem" tabIndex={0} className={`ya-item ${it.tone}`} onClick={() => open(it)} onKeyDown={e => key(e, it)}>
              <span className={`status ${it.tone === 'bad' ? 'bad' : it.tone === 'info' ? 'info' : 'warn'}`}>{it.verb}</span>
              <div className="ya-main"><b>{it.ref}</b><small>{it.title}</small>{it.sub && <small className="ya-sub">{it.sub}</small>}</div>
              <span className="ya-age">{it.age != null ? ageText(it.age) : ''}</span>
              <Chevron />
            </div>
          ) : (
            <div key={it.key} role="listitem" tabIndex={0} className="ya-item w" onClick={() => open(it)} onKeyDown={e => key(e, it)}>
              <span className="status">{shortRole(it.waitingOn)}</span>
              <div className="ya-main"><b>{it.ref}</b><small>{it.title} · to {it.verb}</small></div>
              <span className="ya-age">{ageText(it.age)}</span>
              <Chevron />
            </div>
          ))}
          {list.length > LIMIT && (
            <button type="button" className="ya-more" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${list.length}`}</button>
          )}
        </div>
      )}
    </section>
  );
}
