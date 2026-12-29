import { EXCEPTIONS } from '@shared/data.js';
import { stageOwners } from '../lib/access.js';

/* Isometric procurement flow. Layout and interaction come from the prototype's pipelineSceneHtml();
   each stage has an illustration that matches its label. The flow follows the business rule:
   request → approval (rejected/returned requests loop back to be resubmitted; only approved ones
   continue) → purchase order → shipping → delivery order → receiving + GRN → either warehouse
   storage or replenishment. */

/* ---------- isometric helpers ---------- */
const C = 0.866, S = 0.5;
const add = (...v) => v.reduce((s, q) => [s[0] + q[0], s[1] + q[1]], [0, 0]);
const mul = (v, k) => [v[0] * k, v[1] * k];
const P = (p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;

/* A box whose base diamond is centred on (cx, cy). w runs up-right (A), d runs down-right (B). */
function iso(cx, cy, w, d, h) {
  const A = [w * C, -w * S], B = [d * C, d * S], H = [0, h];
  const P0 = [cx - (A[0] + B[0]) / 2, cy - h - (A[1] + B[1]) / 2];
  return {
    top: (u, v) => add(P0, mul(A, u), mul(B, v)),         // top face
    right: (u, v) => add(P0, B, mul(A, u), mul(H, v)),    // long front face (w × h)
    left: (u, v) => add(P0, mul(B, u), mul(H, v)),        // short front face (d × h)
  };
}
const quad = (f, a = [0, 0], b = [1, 1]) => `M${P(f(a[0], a[1]))} L${P(f(b[0], a[1]))} L${P(f(b[0], b[1]))} L${P(f(a[0], b[1]))} Z`;
const seg = (f, u1, v1, u2, v2) => `M${P(f(u1, v1))} L${P(f(u2, v2))}`;

function Box({ b, cls = 'object', style }) {
  return (
    <>
      <path className={cls} style={style} d={quad(b.top)} />
      <path className={cls} style={style} d={quad(b.left)} />
      <path className={cls} style={style} d={quad(b.right)} />
    </>
  );
}

/* Text laid flat on a face: x follows the face's horizontal edge, y follows its vertical edge. */
const onRight = (p) => `matrix(${C} ${-S} 0 1 ${p[0].toFixed(1)} ${p[1].toFixed(1)})`;
const onLeft = (p) => `matrix(${C} ${S} 0 1 ${p[0].toFixed(1)} ${p[1].toFixed(1)})`;
const onTop = (p) => `matrix(${C} ${-S} ${C} ${S} ${p[0].toFixed(1)} ${p[1].toFixed(1)})`;

function Coin({ x, y, top }) {
  return (
    <>
      <path d={`M${x - 10} ${y} L${x - 10} ${y + 4} A10 5 0 0 0 ${x + 10} ${y + 4} L${x + 10} ${y} Z`} fill="#c9ced1" stroke="#34383b" strokeWidth="1.2" />
      <ellipse cx={x} cy={y} rx="10" ry="5" fill={top ? 'url(#orangeGrad)' : '#e6e9ea'} stroke="#34383b" strokeWidth="1.2" />
    </>
  );
}

function arrowHead(tip, dir, size = 5) {
  const len = Math.hypot(dir[0], dir[1]) || 1;
  const d = [dir[0] / len, dir[1] / len];
  const n = [-d[1], d[0]];
  const back = add(tip, mul(d, -size));
  return `M${P(add(back, mul(n, size * 0.7)))} L${P(tip)} L${P(add(back, mul(n, -size * 0.7)))}`;
}

/* ---------- stage illustrations (drawn in the stage's own 150 × 150 frame) ---------- */

function DocLines({ b, header = true }) {
  return (
    <>
      {header && <path d={seg(b.right, 0.12, 0.16, 0.55, 0.16)} stroke="#F74B01" strokeWidth="3" />}
      {[0.34, 0.48, 0.62].map(v => <path key={v} d={seg(b.right, 0.12, v, v === 0.62 ? 0.6 : 0.86, v)} stroke="#a4aaad" strokeWidth="2" />)}
    </>
  );
}

function BudgetRequestArt() {
  const form = iso(84, 84, 46, 5, 56);
  return (
    <g className="float">
      <Box b={form} cls="paper" />
      <DocLines b={form} />
      <Coin x={46} y={86} /><Coin x={46} y={80} /><Coin x={46} y={74} top />
      <text transform="matrix(1 0 0 0.5 46 75.6)" textAnchor="middle" fontSize="8" fontWeight="800" fill="#fff">RM</text>
    </g>
  );
}

/* Two outcomes side by side: a rejected request (red ✕, behind) and an approved one (green ✓, front). */
function BudgetApprovalArt() {
  const rejected = iso(96, 76, 38, 5, 46);
  const approved = iso(68, 90, 38, 5, 46);
  const r = rejected.right(0.66, 0.68);
  const a = approved.right(0.66, 0.68);
  return (
    <g className="float delay">
      <Box b={rejected} cls="paper" />
      <DocLines b={rejected} header={false} />
      <circle cx={r[0]} cy={r[1]} r="10" fill="#c34b3f" stroke="#303438" strokeWidth="1.3" />
      <path d={`M${r[0] - 4} ${r[1] - 4} l8 8 M${r[0] + 4} ${r[1] - 4} l-8 8`} stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
      <Box b={approved} cls="paper" />
      <DocLines b={approved} header={false} />
      <circle cx={a[0]} cy={a[1]} r="11" fill="#27866b" stroke="#303438" strokeWidth="1.3" />
      <path d={`M${a[0] - 5} ${a[1]} l3.6 3.8 l6.6 -7.6`} stroke="#fff" strokeWidth="2.3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}

function PurchaseOrderArt() {
  const sheets = [0, 1, 2].map(i => iso(76 - i * 1.5, 86 - i * 5, 52, 38, 4));
  const t = sheets[2];
  return (
    <g className="float">
      {sheets.map((b, i) => <Box key={i} b={b} cls="paper" />)}
      <path d={seg(t.top, 0.1, 0.18, 0.5, 0.18)} stroke="#F74B01" strokeWidth="3.2" />
      {[0.38, 0.54, 0.7].map(v => <path key={v} d={seg(t.top, 0.1, v, v === 0.7 ? 0.45 : 0.62, v)} stroke="#a4aaad" strokeWidth="2" />)}
      <text transform={onTop(t.top(0.66, 0.78))} fontSize="11" fontWeight="850" fill="#F74B01">PO</text>
    </g>
  );
}

// Lorry carrying the goods, with the supplier's delivery order (DO) travelling on the container.
function ShippingDeliveryArt() {
  const box = iso(84, 82, 52, 24, 32);           // container
  const cab = iso(84 - 34 * C, 82 + 34 * S, 16, 24, 24); // cab in front (towards the viewer)
  const wheels = [[box, 0.2], [box, 0.75], [cab, 0.5]];
  const note = box.right;
  return (
    <g className="float delay">
      <Box b={box} />
      {[0.12, 0.24].map(u => <path key={u} d={seg(note, u, 0.14, u, 0.86)} stroke="#9ba2a6" strokeWidth="2" />)}
      <path d={seg(box.top, 0, 0, 1, 0)} stroke="#F74B01" strokeWidth="2.2" />
      {/* DO slip on the container side */}
      <path d={quad(note, [0.36, 0.14], [0.92, 0.82])} fill="#fff" stroke="#34383b" strokeWidth="1.2" />
      <text transform={onRight(note(0.44, 0.42))} fontSize="9" fontWeight="850" fill="#F74B01">DO</text>
      <path d={seg(note, 0.44, 0.55, 0.86, 0.55)} stroke="#a4aaad" strokeWidth="1.6" />
      <path d={seg(note, 0.44, 0.68, 0.78, 0.68)} stroke="#a4aaad" strokeWidth="1.6" />
      <Box b={cab} />
      <path d={quad(cab.left, [0.15, 0.12], [0.85, 0.5])} fill="#9fc3e8" stroke="#34383b" strokeWidth="1.2" />
      <path d={seg(cab.right, 0.1, 0.62, 0.9, 0.62)} stroke="#F74B01" strokeWidth="2" />
      {wheels.map(([b, u], i) => { const p = b.right(u, 1); return <g key={i}><circle cx={p[0]} cy={p[1] + 1} r="5" fill="#34383b" /><circle cx={p[0]} cy={p[1] + 1} r="2" fill="#c9ced1" /></g>; })}
    </g>
  );
}

function ReceivingArt() {
  const pallet = iso(74, 90, 54, 36, 6);
  const box = iso(74, 84, 40, 28, 30);
  const tag = box.right(0.55, 0.45);
  return (
    <g className="float delay">
      <Box b={pallet} cls="pallet" />
      {[0.18, 0.5, 0.82].map(u => <path key={u} d={seg(pallet.right, u - 0.07, 0.35, u + 0.07, 0.35)} stroke="#6f6152" strokeWidth="3.4" />)}
      <Box b={box} cls="carton" />
      <path d={seg(box.top, 0.5, 0, 0.5, 1)} stroke="#c9a978" strokeWidth="3" />
      <text transform={onRight(box.right(0.22, 0.55))} fontSize="8" fontWeight="850" fill="#34383b">GRN</text>
      <circle cx={tag[0] + 14} cy={tag[1] - 2} r="7" fill="url(#orangeGrad)" stroke="#303438" strokeWidth="1.1" />
      <path d={`M${tag[0] + 10.5} ${tag[1] - 2} l2.6 2.6 l4.6 -5.2`} stroke="#fff" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      <g className="scan">
        <path d="M104 4 L126 -8 L134 -2 L112 10 Z" fill="#222" stroke="#444" />
        <path d="M110 9 L104 24" stroke="#444" strokeWidth="5" strokeLinecap="round" />
        <path d="M107 11 L84 40" stroke="#F74B01" strokeWidth="1.6" strokeDasharray="3 3" />
      </g>
    </g>
  );
}

function StorageArt() {
  // A three-level shelving rack with stock on each shelf.
  const W = 62, D = 24, GAP = 24, BASE = [75, 90];
  const shelf = k => iso(BASE[0], BASE[1] - k * GAP, W, D, 3);
  const s0 = shelf(0);
  const postTop = 3 * GAP - 2;
  const post = (corner) => { const p = s0.top(corner[0], corner[1]); return `M${P(p)} L${P([p[0], p[1] - postTop])}`; };
  const A = [C, -S];
  const items = [
    [0, -15, '#e9dcc6'], [0, 15, '#e9dcc6'],
    [1, -15, '#e6e9ea'], [1, 13, '#e9dcc6'],
    [2, 0, '#e9dcc6'],
  ];
  return (
    <g className="float">
      <path d={post([1, 0]) + post([0, 0]) + post([1, 1])} stroke="#33383b" strokeWidth="3" />
      {[0, 1, 2].map(k => {
        const sb = shelf(k);
        const top = [BASE[0], BASE[1] - k * GAP - 3];
        const onShelf = items.filter(i => i[0] === k).sort((a, b) => b[1] - a[1]); // far (up-right) first
        return (
          <g key={k}>
            <Box b={sb} cls="shelf" />
            {onShelf.map(([, off, fill], i) => {
              const c = add(top, mul(A, off));
              const b = iso(c[0], c[1], 20, 16, 15);
              return <g key={i}><Box b={b} cls="object" style={{ fill }} />{k === 1 && off > 0 && <path d={seg(b.top, 0.5, 0, 0.5, 1)} stroke="#F74B01" strokeWidth="2" />}</g>;
            })}
          </g>
        );
      })}
      <path d={post([0, 1])} stroke="#33383b" strokeWidth="3" />
    </g>
  );
}

function ReplenishmentArt() {
  const box = iso(76, 82, 34, 30, 30);
  const cx = 76, cy = 50, rx = 40, ry = 17;
  const at = (deg) => { const t = deg * Math.PI / 180; return [cx + rx * Math.cos(t), cy + ry * Math.sin(t)]; };
  const tan = (deg) => { const t = deg * Math.PI / 180; return [-rx * Math.sin(t), ry * Math.cos(t)]; };
  const arc = (a, b) => `M${P(at(a))} A${rx} ${ry} 0 0 1 ${P(at(b))}`;
  return (
    <g className="float delay">
      <path d={arc(195, 345)} fill="none" stroke="#F74B01" strokeWidth="3" strokeLinecap="round" />
      <path d={arrowHead(at(345), tan(345))} fill="none" stroke="#F74B01" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <Box b={box} />
      <path d={seg(box.top, 0.5, 0, 0.5, 1)} stroke="#9ba2a6" strokeWidth="2" />
      <path d={arc(15, 165)} fill="none" stroke="#F74B01" strokeWidth="3" strokeLinecap="round" />
      <path d={arrowHead(at(165), tan(165))} fill="none" stroke="#F74B01" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}

/* ---------- layout ---------- */

// Tile centres are (x + 75, y + 55) of each stage's translate().
const POS = {
  budget_request: [75, 115], budget_approval: [215, 45], purchase_order: [385, 115], shipping: [620, 60],
  receiving: [780, 280], storage: [560, 335], replenishment: [330, 290],
};
const centre = k => [POS[k][0] + 75, POS[k][1] + 55];
// Main line: only an approved request becomes a purchase order. Shipping & delivery is one stage — the DO travels with the goods.
const MAIN = ['budget_request', 'budget_approval', 'purchase_order', 'shipping', 'receiving'];
// Extra bends on the way into a stage, so a line doesn't cut through a label or illustration.
const VIA = { receiving: [[885, 205]], replenishment: [[700, 300]] };
const pathThrough = keys => 'M' + keys.map((k, i) => [...(i > 0 && VIA[k] ? VIA[k].map(P) : []), P(centre(k))].join(' L')).join(' L');
const TO_STORAGE = pathThrough([...MAIN, 'storage']);
const TO_REPLEN = pathThrough([...MAIN, 'replenishment']);

function Stage({ k, selected, onSelect, shadow, children, name, count, count2, locked, yours, mine }) {
  const lockedHere = locked?.has(k);
  const mineHere = !lockedHere ? (mine?.[k] || 0) : 0;
  const yoursHere = !lockedHere && yours?.has(k);
  const cls = `stage${selected === k ? ' selected' : ''}${lockedHere ? ' locked' : ''}${yoursHere ? ' yours' : ''}${mineHere ? ' has-mine' : ''}`;
  return (
    <g className={cls} data-key={k} tabIndex={0} transform={`translate(${POS[k][0]} ${POS[k][1]})`}
      role="button" aria-label={`${name.toLowerCase()}${lockedHere ? ` — handled by ${stageOwners(k)}, not available to you` : yoursHere ? ' — your step' : ''}${mineHere ? ` — ${mineHere} action${mineHere === 1 ? '' : 's'} for you` : ''}`}
      onClick={() => onSelect(k)}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(k); } }}>
      {lockedHere && <title>Handled by {stageOwners(k)}</title>}
      {shadow && <ellipse cx="75" cy="105" rx="72" ry="16" fill="#000" opacity=".08" filter="url(#shadow)" />}
      <path className="side" d="M10 76 L75 42 L140 76 L75 111 Z" /><path className="top" d="M10 76 L75 42 L140 76 L75 111 Z" />
      {children}
      {yoursHere && (
        <g className="stage-yours-tag" transform="translate(75 22)">
          <rect x="-29" y="-9" width="58" height="15" rx="7.5" /><text y="2" textAnchor="middle">YOUR STEP</text>
        </g>
      )}
      {mineHere > 0 && (
        <g className="stage-mine" transform="translate(128 38)">
          <title>{mineHere} action{mineHere === 1 ? '' : 's'} waiting on you</title>
          <circle r="12" /><text y="4" textAnchor="middle">{mineHere}</text>
        </g>
      )}
      {lockedHere && (
        <g className="stage-lock" transform="translate(126 36)" aria-hidden="true">
          <circle r="10" /><rect x="-4.5" y="-1.5" width="9" height="7" rx="1.5" /><path d="M-2.8 -1.5 v-2.2 a2.8 2.8 0 0 1 5.6 0 v2.2" />
        </g>
      )}
      <text className="stage-name" x="75" y="137" textAnchor="middle">{name}</text>
      <text className="stage-count" x="75" y="151" textAnchor="middle">{count}</text>
      {count2 && <text className="stage-count" x="75" y="164" textAnchor="middle">{count2}</text>}
    </g>
  );
}

export default function PipelineScene({ data, selected, onSelect, tooltip, locked, yours, mine }) {
  const byKey = {}; data.stages.forEach(s => { byKey[s.key] = s; });
  const g = k => byKey[k] || { count: 0 };
  const activeConn = (a, b) => (g(a).count > 0 && g(b).count > 0) ? ' active' : '';
  const sp = { selected, onSelect, locked, yours, mine };
  const appr = g('budget_approval');
  const sentBack = (appr.rejected || 0) + (appr.returned || 0);
  const src = data.sources || {}; // open POs by origin: fromPR / imported / direct / untraced

  // Rejected / returned: arc from Budget Approval back to Budget Request.
  const rejStart = [262, 84], rejEnd = [168, 132], rejCtl = [205, 20];
  const rejPath = `M${P(rejStart)} Q${P(rejCtl)} ${P(rejEnd)}`;
  // Approved: label on the Approval → Purchase Order line.
  const a = centre('budget_approval'), po = centre('purchase_order');
  const mid = [(a[0] + po[0]) / 2, (a[1] + po[1]) / 2];
  const rc = centre('receiving');

  return (
    <>
      <div className="stage-tooltip" id="tooltip"><b>{tooltip.title}</b><span>{tooltip.sub}</span></div>
      <svg className="scene" viewBox="0 0 1000 505" role="img" aria-label="Isometric procurement pipeline: budget request goes to budget approval; rejected requests return to be resubmitted, approved requests become a purchase order, then shipping and delivery (the supplier's delivery order arrives with the goods), receiving and GRN, and finally either warehouse storage or replenishment">
        <defs>
          <filter id="shadow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="5" /></filter>
          <linearGradient id="orangeGrad" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#ff8a52" /><stop offset="1" stopColor="#F74B01" /></linearGradient>
        </defs>

        <path className={`connector${activeConn('budget_request', 'budget_approval')}`} d={pathThrough(MAIN)} />
        <path className={`connector${activeConn('receiving', 'storage')}`} d={pathThrough(['receiving', 'storage'])} />
        <path className={`connector${activeConn('receiving', 'replenishment')}`} d={pathThrough(['receiving', 'replenishment'])} />

        {/* Approval outcomes */}
        <path className="connector reject" d={rejPath} />
        <path className="reject-head" d={arrowHead(rejEnd, [rejEnd[0] - rejCtl[0], rejEnd[1] - rejCtl[1]], 6)} />
        <g className="route-tag reject" transform="translate(118 44)">
          <circle cx="6" cy="-3" r="6" /><path d="M3.5 -5.5 l5 5 M8.5 -5.5 l-5 5" />
          <text x="16" y="0">Rejected → resubmit request</text>
        </g>
        <g className="route-tag approve" transform={`translate(${mid[0] + 14} ${mid[1] - 14})`}>
          <circle cx="6" cy="-3" r="6" /><path d="M3 -3 l2.2 2.3 l4 -4.6" />
          <text x="16" y="0">Approved → PO{src.fromPR != null ? ` · ${src.fromPR}` : ''}</text>
        </g>

        {/* Second, legitimate way into Purchase Order: a supplier PO document imported (no budget request). */}
        {src.imported > 0 && (
          <g className="import-entry">
            {/* drops in right of the "Approved → PO" tag so the two routes don't cross */}
            <path className="connector import" d={`M${po[0] + 45} 74 L${po[0] + 45} 136`} />
            <path className="import-head" d={arrowHead([po[0] + 45, 140], [0, 1], 5)} />
            <g transform={`translate(${po[0] + 38} 50)`}>
              <path className="import-doc" d="M0 0 h10 l4 4 v14 h-14 Z M10 0 v4 h4" />
              <text className="import-text" x="20" y="8">Supplier document import</text>
              <text className="import-sub" x="20" y="19">{src.imported} PO · no budget request needed</text>
            </g>
          </g>
        )}

        {/* Receiving splits two ways */}
        <text className="route-label" x="470" y="316">Restock low items</text>
        <text className="route-label" x={rc[0] - 120} y={rc[1] + 46}>Put away to bins</text>

        <circle className="flow-dot" r="4"><animateMotion dur="10s" repeatCount="indefinite" path={TO_STORAGE} /></circle>
        <circle className="flow-dot" r="3"><animateMotion dur="10s" begin="-5s" repeatCount="indefinite" path={TO_REPLEN} /></circle>
        <text className="scene-label" x="500" y="30" textAnchor="middle">PROCUREMENT · RECEIVING · INVENTORY</text>

        <Stage k="budget_request" {...sp} shadow name="BUDGET REQUEST" count={`${g('budget_request').count} requests`}><BudgetRequestArt /></Stage>
        <Stage k="budget_approval" {...sp} name="BUDGET APPROVAL" count={`${appr.count} pending`}
          count2={<><tspan className="ok">✓ {appr.approved || 0} approved</tspan>{'  '}<tspan className="no">✕ {sentBack} sent back</tspan></>}><BudgetApprovalArt /></Stage>
        <Stage k="purchase_order" {...sp} shadow name="PURCHASE ORDER" count={`${g('purchase_order').count} awaiting dispatch`}
          count2={(src.direct > 0 || src.untraced > 0) ? <>
            {src.direct > 0 && <tspan className="warn">! {src.direct} emergency direct PO</tspan>}
            {src.direct > 0 && src.untraced > 0 && '  '}
            {src.untraced > 0 && <tspan className="no">✕ {src.untraced} untraced</tspan>}
          </> : null}><PurchaseOrderArt /></Stage>
        <Stage k="shipping" {...sp} name="SHIPPING & DELIVERY" count={`${g('shipping').onTheWay || 0} on the way`}
          count2={g('shipping').atDock > 0 ? <tspan className="warn">{g('shipping').atDock} at dock · DO to check</tspan> : null}><ShippingDeliveryArt /></Stage>
        <Stage k="receiving" {...sp} name="RECEIVING + GRN" count={`${g('receiving').count} to count & receive`}><ReceivingArt /></Stage>
        <Stage k="storage" {...sp} name="WAREHOUSE STORAGE" count={`${g('storage').count} stored`}><StorageArt /></Stage>
        <Stage k="replenishment" {...sp} name="REPLENISHMENT" count={`${g('replenishment').count} to reorder`}><ReplenishmentArt /></Stage>

        <g transform="translate(40 470)"><circle cx="7" cy="0" r="4" fill="#F74B01" /><text x="18" y="3" fontSize="9" fill="#777">{EXCEPTIONS.filter(e => e.status !== 'Resolved').length} exceptions need attention</text></g>
      </svg>
      <div className="scene-caption">Real operational data · Select any stage to inspect its records</div>
    </>
  );
}