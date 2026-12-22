import { useEffect, useRef, useState } from 'react';
import { findDO } from '@shared/data.js';
import { useApp } from '../state/AppState.jsx';
import { doVerifyStatusTone, statusToneClass } from '../lib/metrics.js';

/* Shipment detail: small real-time 3D lorry (Three.js, lazy-loaded on first use).
   Renders on demand only (drag, resize, door tween) — no continuous animation loop.
   Falls back to a flat chip grid when WebGL is unavailable. Ported from the prototype. */

const lorryAngles = { theta: -0.55, phi: 1.12 }; // camera orbit, shared across shipments this session
const lorryDoorOverride = {};                     // ref -> bool, remembers a manual open/close
let threePromise = null;
function loadThree() { if (!threePromise) threePromise = import('three'); return threePromise; }

const LORRY_TONE_HEX = { good: 0x27866b, warn: 0xb87916, bad: 0xc34b3f };

function lorryStatusMeta(s) {
  const byLabel = {}; s.milestones.forEach(m => { byLabel[m.label] = m; });
  const delivered = byLabel['Delivered'], transit = byLabel['In Transit'], dispatched = byLabel['Dispatched'];
  if (delivered && delivered.state === 'done') return { label: 'Delivered — ready for receiving', tone: 'good' };
  if (delivered && delivered.state === 'delayed') return { label: 'Delayed in transit', tone: 'bad' };
  if (transit && transit.state === 'current') return { label: 'In transit', tone: 'info' };
  if (dispatched && dispatched.state === 'pending') return { label: 'Awaiting dispatch', tone: 'neutral' };
  return { label: s.status, tone: s.tone };
}
function lorryDoorDefaultOpen(s) {
  const delivered = s.milestones.find(m => m.label === 'Delivered');
  return !!(delivered && delivered.state === 'done');
}
function lorryDoorIsOpen(s) { return (s.ref in lorryDoorOverride) ? lorryDoorOverride[s.ref] : lorryDoorDefaultOpen(s); }
function webglSupported() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (e) { return false; }
}

function buildScene(THREE, container, s, d, onCrate) {
  const CAB = { w: 1.7, h: 1.55, d: 1.3 };
  const TRAILER = { w: 2.6, h: 1.9, d: 4.2 };
  const WHEEL = { r: 0.34, w: 0.24 };
  const CRATE = { w: 0.5, h: 0.42, d: 0.5 };
  const OPEN_ANGLE = 100 * Math.PI / 180;
  const wheelY = WHEEL.r;
  const trailerY = wheelY + WHEEL.r * 0.03 + TRAILER.h / 2 + 0.3;
  const cabY = wheelY + WHEEL.r * 0.03 + CAB.h / 2 + 0.3;
  const cabZ = TRAILER.d / 2 + CAB.d / 2 + 0.05;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
  const target = new THREE.Vector3(0, 1.1, 0);

  scene.add(new THREE.HemisphereLight(0xffffff, 0xcfd3d6, 0.95));
  const sun = new THREE.DirectionalLight(0xffffff, 1.15);
  sun.position.set(4, 6, 5);
  scene.add(sun);

  const faceMat = hex => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.65, metalness: 0.04, flatShading: true });

  const truck = new THREE.Group();
  scene.add(truck);

  const cab = new THREE.Mesh(new THREE.BoxGeometry(CAB.w, CAB.h, CAB.d), faceMat(0xF74B01));
  cab.position.set(0, cabY, cabZ);
  truck.add(cab);
  const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(CAB.w * 0.96, 0.05, CAB.d * 0.9), faceMat(0xf0f0f0));
  cabRoof.position.set(0, cabY + CAB.h / 2 + 0.02, cabZ);
  truck.add(cabRoof);

  const trailerGroup = new THREE.Group();
  trailerGroup.position.set(0, trailerY, 0);
  truck.add(trailerGroup);
  trailerGroup.add(new THREE.Mesh(new THREE.BoxGeometry(TRAILER.w, TRAILER.h, TRAILER.d), faceMat(0xeef0f1)));
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(TRAILER.w + 0.01, TRAILER.h * 0.16, TRAILER.d), faceMat(0xF74B01));
  stripe.position.set(0, TRAILER.h * 0.1, 0);
  trailerGroup.add(stripe);

  // Hinged back door — pivots about the trailer's back-left vertical edge.
  const doorPivot = new THREE.Group();
  doorPivot.position.set(-TRAILER.w / 2, 0, -TRAILER.d / 2);
  trailerGroup.add(doorPivot);
  const door = new THREE.Mesh(new THREE.BoxGeometry(TRAILER.w, TRAILER.h, 0.06), faceMat(0xd7dbdd));
  door.position.set(TRAILER.w / 2, 0, 0);
  doorPivot.add(door);
  doorPivot.rotation.y = lorryDoorIsOpen(s) ? OPEN_ANGLE : 0;

  // Cargo — one crate per real DO line, colour-coded by its match status.
  const crateMeshes = [];
  if (d) {
    d.lines.forEach((l, i) => {
      const hex = LORRY_TONE_HEX[doVerifyStatusTone(l.status)] || LORRY_TONE_HEX.good;
      const crate = new THREE.Mesh(new THREE.BoxGeometry(CRATE.w, CRATE.h, CRATE.d), faceMat(hex));
      const gridCol = i % 4, row = Math.floor(i / 4);
      crate.position.set(-0.87 + gridCol * 0.58, -TRAILER.h / 2 + CRATE.h / 2 + 0.02, (TRAILER.d / 2 - 0.6) - row * 0.58);
      crate.userData.lineIndex = i;
      trailerGroup.add(crate);
      crateMeshes.push(crate);
    });
  }

  const wheelGeo = new THREE.CylinderGeometry(WHEEL.r, WHEEL.r, WHEEL.w, 14);
  const wheelMat = faceMat(0x222225);
  const addWheel = (x, z) => {
    const wheel = new THREE.Mesh(wheelGeo, wheelMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(x, wheelY, z);
    truck.add(wheel);
  };
  addWheel(0.8, cabZ); addWheel(-0.8, cabZ);
  addWheel(1.15, -TRAILER.d / 2 + 0.5); addWheel(-1.15, -TRAILER.d / 2 + 0.5);

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(2.1, 28),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.16, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.002;
  scene.add(shadow);

  function updateCamera() {
    const R = 6.5;
    camera.position.set(
      target.x + R * Math.sin(lorryAngles.phi) * Math.sin(lorryAngles.theta),
      target.y + R * Math.cos(lorryAngles.phi),
      target.z + R * Math.sin(lorryAngles.phi) * Math.cos(lorryAngles.theta)
    );
    camera.lookAt(target);
  }
  function sizeToContainer() {
    const w = container.clientWidth || 1, h = container.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  const render = () => renderer.render(scene, camera);
  sizeToContainer(); updateCamera(); render();

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let drag = null;
  const pointerPos = e => { const p = e.changedTouches ? e.changedTouches[0] : e.touches ? e.touches[0] : e; return { x: p.clientX, y: p.clientY }; };
  function onPointerDown(e) {
    const p = pointerPos(e);
    drag = { x: p.x, y: p.y, theta: lorryAngles.theta, phi: lorryAngles.phi, moved: false };
    container.classList.add('grabbing');
    window.addEventListener('mousemove', onPointerMove);
    window.addEventListener('mouseup', onPointerUp);
    window.addEventListener('touchmove', onPointerMove, { passive: false });
    window.addEventListener('touchend', onPointerUp);
  }
  function onPointerMove(e) {
    if (!drag) return;
    const p = pointerPos(e);
    const dx = p.x - drag.x, dy = p.y - drag.y;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) drag.moved = true;
    lorryAngles.theta = drag.theta + dx * 0.012;
    lorryAngles.phi = Math.max(0.55, Math.min(1.45, drag.phi - dy * 0.009));
    updateCamera(); render();
    if (e.cancelable) e.preventDefault();
  }
  function onPointerUp(e) {
    const wasDrag = !!(drag && drag.moved);
    drag = null;
    container.classList.remove('grabbing');
    window.removeEventListener('mousemove', onPointerMove);
    window.removeEventListener('mouseup', onPointerUp);
    window.removeEventListener('touchmove', onPointerMove);
    window.removeEventListener('touchend', onPointerUp);
    if (wasDrag) return;
    const p = pointerPos(e);
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((p.x - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((p.y - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(crateMeshes, false)[0];
    if (hit) { onCrate(hit.object.userData.lineIndex); return; }
    toggleDoor();
  }
  let doorRaf = null;
  function toggleDoor() {
    const open = !lorryDoorIsOpen(s);
    lorryDoorOverride[s.ref] = open;
    if (doorRaf) cancelAnimationFrame(doorRaf);
    const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const from = doorPivot.rotation.y, to = open ? OPEN_ANGLE : 0;
    if (reduceMotion) { doorPivot.rotation.y = to; render(); return; }
    const duration = 420, start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      doorPivot.rotation.y = from + (to - from) * (1 - Math.pow(1 - t, 3));
      render();
      doorRaf = t < 1 ? requestAnimationFrame(tick) : null;
    };
    doorRaf = requestAnimationFrame(tick);
  }
  renderer.domElement.addEventListener('mousedown', onPointerDown);
  renderer.domElement.addEventListener('touchstart', onPointerDown, { passive: true });

  const resizeObserver = new ResizeObserver(() => { sizeToContainer(); render(); });
  resizeObserver.observe(container);

  return () => {
    if (doorRaf) cancelAnimationFrame(doorRaf);
    resizeObserver.disconnect();
    renderer.domElement.removeEventListener('mousedown', onPointerDown);
    renderer.domElement.removeEventListener('touchstart', onPointerDown);
    window.removeEventListener('mousemove', onPointerMove);
    window.removeEventListener('mouseup', onPointerUp);
    window.removeEventListener('touchmove', onPointerMove);
    window.removeEventListener('touchend', onPointerUp);
    scene.traverse(obj => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) obj.material.dispose();
    });
    renderer.dispose();
    if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
  };
}

export default function LorryView({ shipment: s }) {
  const { actions } = useApp();
  const wrapRef = useRef(null);
  const [mode, setMode] = useState('loading'); // loading | 3d | fallback
  const meta = lorryStatusMeta(s);
  const hasDO = s.doRef && s.doRef !== '—';
  const d = hasDO ? findDO(s.doRef) : null;

  useEffect(() => {
    let dispose = null, cancelled = false;
    if (!webglSupported()) { setMode('fallback'); return; }
    loadThree().then(THREE => {
      if (cancelled || !wrapRef.current) return;
      setMode('3d');
      dispose = buildScene(THREE, wrapRef.current, s, d, idx => actions.navigateToDOVerifyLine(d.ref, idx));
    }).catch(() => { if (!cancelled) setMode('fallback'); });
    return () => { cancelled = true; if (dispose) dispose(); };
  }, [s.ref]); // eslint-disable-line react-hooks/exhaustive-deps

  const lines = d ? d.lines : [];
  return (
    <section className="pipeline-card lorry-panel">
      <div className="panel-head">
        <div><div className="panel-title">Cargo</div><div className="panel-sub">Drag to rotate · click the lorry to open the trailer{hasDO ? ' · click a crate to jump to that line' : ''}</div></div>
        <span className={`status ${statusToneClass(meta.tone)}`}>{meta.label}</span>
      </div>
      <div className="lorry-stage-wrap" ref={wrapRef} data-ship={s.ref}>
        {mode === 'loading' && <div className="lorry-loading">Loading 3D view…</div>}
        {mode === 'fallback' && (
          <div className="lorry-fallback">
            <div>3D view unavailable in this browser — showing cargo status instead.</div>
            {lines.length ? (
              <>
                <div className="lorry-fallback-crates">
                  {lines.map((l, i) => {
                    const hex = LORRY_TONE_HEX[doVerifyStatusTone(l.status)] || LORRY_TONE_HEX.good;
                    return <div key={i} className="lorry-fallback-crate" style={{ background: '#' + hex.toString(16).padStart(6, '0') }} title={l.desc} onClick={() => actions.navigateToDOVerifyLine(d.ref, i)} />;
                  })}
                </div>
                <div>Click a square to open that delivery-order line.</div>
              </>
            ) : <div>No delivery order linked yet.</div>}
          </div>
        )}
      </div>
      {!hasDO && <div className="empty-note">Awaiting a delivery order — nothing to show inside the trailer yet.</div>}
    </section>
  );
}
