import { EXCEPTIONS } from '@shared/data.js';

const FLOW_PATH = 'M150 170 L285 105 L455 170 L625 105 L795 170 L850 295 L680 360 L490 295 L300 360';

function Stage({ k, selected, onSelect, transform, shadow, children, name, count }) {
  return (
    <g className={`stage${selected === k ? ' selected' : ''}`} data-key={k} tabIndex={0} transform={transform}
      onClick={() => onSelect(k)}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(k); } }}>
      {shadow && <ellipse cx="75" cy="105" rx="72" ry="16" fill="#000" opacity=".08" filter="url(#shadow)" />}
      <path className="side" d="M10 76 L75 42 L140 76 L75 111 Z" /><path className="top" d="M10 76 L75 42 L140 76 L75 111 Z" />
      {children}
      <text className="stage-name" x="75" y="137" textAnchor="middle">{name}</text>
      <text className="stage-count" x="75" y="151" textAnchor="middle">{count}</text>
    </g>
  );
}

/* The isometric procurement flow, ported 1:1 from the prototype's pipelineSceneHtml(). */
export default function PipelineScene({ data, selected, onSelect, tooltip }) {
  const byKey = {}; data.stages.forEach(s => { byKey[s.key] = s; });
  const g = k => byKey[k] || { count: 0 };
  const activeConn = (a, b) => (g(a).count > 0 && g(b).count > 0) ? ' active' : '';
  const sp = { selected, onSelect };
  return (
    <>
      <div className="stage-tooltip" id="tooltip"><b>{tooltip.title}</b><span>{tooltip.sub}</span></div>
      <svg className="scene" viewBox="0 0 1000 440" role="img" aria-label="Animated isometric procurement pipeline with budget, purchase order, shipping, receiving and warehouse stages">
        <defs>
          <filter id="shadow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="5" /></filter>
          <linearGradient id="orangeGrad" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#ff8a52" /><stop offset="1" stopColor="#F74B01" /></linearGradient>
        </defs>
        <path className={`connector${activeConn('budget_request', 'budget_approval')}`} d="M150 170 L285 105 L455 170 L625 105 L795 170 L850 295" />
        <path className={`connector${activeConn('receiving', 'storage')}`} d="M850 295 L680 360 L490 295 L300 360" />
        <circle className="flow-dot" r="4"><animateMotion dur="9s" repeatCount="indefinite" path={FLOW_PATH} /></circle>
        <circle className="flow-dot" r="3"><animateMotion dur="9s" begin="-4.5s" repeatCount="indefinite" path={FLOW_PATH} /></circle>
        <text className="scene-label" x="405" y="35">PROCUREMENT · RECEIVING · INVENTORY</text>

        <Stage k="budget_request" {...sp} transform="translate(75 115)" shadow name="BUDGET REQUEST" count={`${g('budget_request').count} requests`}>
          <g className="float"><path className="object" d="M53 25 L89 6 L112 18 L76 38 Z" /><path className="object" d="M53 25 L53 65 L76 79 L76 38 Z" /><path className="object" d="M76 38 L112 18 L112 58 L76 79 Z" /><path d="M65 34 L98 17" stroke="#F74B01" strokeWidth="3" /><path d="M65 43 L91 29" stroke="#9da4a8" strokeWidth="2" /><path d="M65 51 L87 39" stroke="#9da4a8" strokeWidth="2" /></g>
          <circle className="detail" cx="75" cy="91" r="5" />
        </Stage>

        <Stage k="budget_approval" {...sp} transform="translate(215 45)" name="BUDGET APPROVAL" count={`${g('budget_approval').count} pending`}>
          <g className="float delay"><path className="object" d="M52 25 L88 6 L112 19 L76 39 Z" /><path className="object" d="M52 25 L52 61 L76 76 L76 39 Z" /><path className="object" d="M76 39 L112 19 L112 55 L76 76 Z" /><circle cx="82" cy="39" r="13" fill="url(#orangeGrad)" stroke="#303438" strokeWidth="1.4" /><path d="M75 39 l5 5 10 -12" stroke="#fff" strokeWidth="2.4" fill="none" /></g>
        </Stage>

        <Stage k="purchase_order" {...sp} transform="translate(385 115)" shadow name="PURCHASE ORDER" count={`${g('purchase_order').count} active POs`}>
          <g className="float"><path className="object" d="M47 20 L84 1 L116 18 L79 38 Z" /><path className="object" d="M47 20 L47 62 L79 80 L79 38 Z" /><path className="object" d="M79 38 L116 18 L116 60 L79 80 Z" /><path d="M60 30 L96 12 M60 40 L96 22 M60 50 L86 37" stroke="#a4aaad" strokeWidth="2" /><path d="M91 47 l7 -4 0 12 -7 4z" fill="#F74B01" /></g>
          <circle className="detail" cx="75" cy="91" r="5" />
        </Stage>

        <Stage k="shipping" {...sp} transform="translate(555 45)" name="SHIPPING" count={`${g('shipping').count} in transit`}>
          <g className="float delay"><path className="object" d="M39 27 L88 2 L121 19 L72 45 Z" /><path className="object" d="M39 27 L39 57 L72 75 L72 45 Z" /><path className="object" d="M72 45 L121 19 L121 49 L72 75 Z" /><path d="M50 31 L50 55 M61 37 L61 61 M83 39 L83 65 M96 32 L96 59 M109 26 L109 52" stroke="#9ba2a6" strokeWidth="2" /><path d="M43 25 L91 1 L119 15" stroke="#F74B01" strokeWidth="2" fill="none" /></g>
        </Stage>

        <Stage k="delivery_order" {...sp} transform="translate(725 115)" name="DELIVERY ORDER" count={`${g('delivery_order').count} expected`}>
          <g className="float"><path className="object" d="M51 20 L86 2 L111 16 L76 35 Z" /><path className="object" d="M51 20 L51 63 L76 77 L76 35 Z" /><path className="object" d="M76 35 L111 16 L111 59 L76 77 Z" /><path d="M62 31 L96 13 M62 41 L96 23 M62 51 L86 39" stroke="#9ba2a6" strokeWidth="2" /><path d="M89 45 l7 0" stroke="#F74B01" strokeWidth="3" /></g>
        </Stage>

        <Stage k="receiving" {...sp} transform="translate(780 245)" name="RECEIVING + GRN" count={`${g('receiving').count} to verify`}>
          <g className="float delay"><path className="object" d="M43 29 L73 13 L100 27 L70 44 Z" /><path className="object" d="M43 29 L43 58 L70 74 L70 44 Z" /><path className="object" d="M70 44 L100 27 L100 56 L70 74 Z" /><path d="M50 36 L50 55 M59 41 L59 61 M81 39 L81 58" stroke="#9ba2a6" strokeWidth="2" /><g className="scan"><path d="M99 7 L123 -5 L132 1 L108 14 Z" fill="#222" stroke="#444" /><path d="M104 13 L128 1" stroke="#F74B01" strokeWidth="2" /></g></g>
        </Stage>

        <Stage k="storage" {...sp} transform="translate(575 310)" name="WAREHOUSE STORAGE" count={`${g('storage').count} stored`}>
          <g className="float"><path d="M48 20 L48 62 M101 20 L101 62 M48 22 L101 22 M48 42 L101 42 M48 61 L101 61" stroke="#33383b" strokeWidth="4" fill="none" /><path d="M52 25 L73 14 L94 25 L73 36 Z M52 45 L73 34 L94 45 L73 56 Z" fill="#d8dcde" stroke="#45494b" /><path d="M73 36 L73 56" stroke="#F74B01" strokeWidth="2" /><path d="M52 25 L52 39 L73 51 L73 36 Z M73 36 L94 25 L94 39 L73 51 Z" fill="#c7ccce" stroke="#45494b" /></g>
        </Stage>

        <Stage k="replenishment" {...sp} transform="translate(365 245)" name="REPLENISHMENT" count={`${g('replenishment').count} actions`}>
          <g className="float delay"><path className="object" d="M49 29 L77 14 L104 28 L76 43 Z" /><path className="object" d="M49 29 L49 58 L76 74 L76 43 Z" /><path className="object" d="M76 43 L104 28 L104 57 L76 74 Z" /><path d="M60 22 L60 11 L91 11 L91 22" fill="none" stroke="#F74B01" strokeWidth="3" /><path d="M83 5 L91 11 L83 17" fill="none" stroke="#F74B01" strokeWidth="2" /></g>
        </Stage>

        <g transform="translate(90 325)"><path d="M0 0 L170 0" stroke="#d9dddf" strokeDasharray="3 4" /><circle cx="7" cy="18" r="4" fill="#F74B01" /><text x="18" y="21" fontSize="9" fill="#777">{EXCEPTIONS.filter(e => e.status !== 'Resolved').length} exceptions need attention</text></g>
      </svg>
      <div className="scene-caption">Real operational data · Select any stage to inspect its records</div>
    </>
  );
}
