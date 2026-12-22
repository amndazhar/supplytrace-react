/* SupplyTrace adaptation of warehouse-journey-3d's WarehouseExperience.tsx (MIT, (c) 2026 HioBuy).
   Changes from upstream:
   - embedded in a panel (not full screen); keyboard shortcuts only while the view is hovered/focused
   - SupplyTrace branding; stations relabelled to SupplyTrace's order flow
   - the package is a real SupplyTrace purchase order: pick one, and it travels to the stage its
     records say it has reached, then stops; the card shows its PO / GRN / bin / exception details
   - zone and facility figures come from SupplyTrace data instead of upstream's fictional numbers */
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight, Box, Check, ChevronLeft, ChevronRight, Compass, Eye, EyeOff, Forklift, Keyboard, Layers, MapPin,
  Maximize2, Minimize2, Navigation, Orbit, Package, Pause, Play, RotateCcw, Route, Truck, Warehouse, X,
} from "lucide-react";
import { journey, objectById, packages, warehouse, zones, type ViewMode } from "@/data/warehouse";
import { getVehicleActivity, type VehicleActivity } from "@/data/vehicleActivity";
import { operationCycle } from "@/data/operations";
import { trackedStore } from "@/data/tracked";
import { BRAND_INITIAL, BRAND_NAME } from "@/config/demo";
import DemoPlaybackControls from "./components/DemoPlaybackControls";
import SceneErrorBoundary from "./components/SceneErrorBoundary";
import type { JourneySeek, Quality } from "./components/WarehouseScene";
import { allOrderJourneys, facilityMetrics, zoneInsightsFromData } from "../../lib/orderJourney.js";
import "./journey3d.css";

const WarehouseScene = lazy(() => import("./components/WarehouseScene"));
const packageObject = packages[0];
const SPEEDS = [1, 2, 4, 8];
const JOURNEY_SPAN = operationCycle * 5;

export interface JourneyActions {
  openPO: (ref: string) => void;
  openGRN: (ref: string) => void;
  openException: (ref: string) => void;
}

function initialQuality(): Quality {
  const requested = new URLSearchParams(window.location.search).get("quality");
  if (requested === "high" || requested === "balanced") return requested;
  const cores = navigator.hardwareConcurrency ?? 8;
  return window.innerWidth < 760 || cores <= 4 ? "balanced" : "high";
}

export default function SupplyTraceJourney({ trackedRef, onTrack, actions }: {
  trackedRef: string | null;
  onTrack: (ref: string) => void;
  actions: JourneyActions;
}) {
  const orders = useMemo(() => allOrderJourneys(), []);
  const inWarehouse = orders.filter((o) => o.inWarehouse);
  const order = inWarehouse.find((o) => o.ref === trackedRef) ?? inWarehouse[0] ?? null;
  const stopAt = order ? order.stage : 0;
  const label = order ? order.ref : "No order";
  const insights = useMemo(() => zoneInsightsFromData(), []);
  const facility = useMemo(() => facilityMetrics(), []);

  const [mode, setMode] = useState<ViewMode>("interior");
  const [selectedId, setSelectedId] = useState(packageObject.id);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [focusKey, setFocusKey] = useState(0);
  const [following, setFollowing] = useState(false);
  const [journeyRunning, setJourneyRunning] = useState(false);
  const [journeyRunId, setJourneyRunId] = useState(0);
  const [journeyStage, setJourneyStage] = useState(0);
  const [journeyDone, setJourneyDone] = useState(false);
  const [journeySeek, setJourneySeek] = useState<JourneySeek | null>(null);
  const [panelOpen, setPanelOpen] = useState(true);
  const [vehicleActivity, setVehicleActivity] = useState<VehicleActivity | null>(null);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [playbackPaused, setPlaybackPaused] = useState(false);
  const [quality, setQuality] = useState<Quality>(() => initialQuality());
  const [showcase, setShowcase] = useState(false);
  const [uiHidden, setUiHidden] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [interacted, setInteracted] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const hoverInside = useRef(false);
  const journeyClock = useRef(0);
  const progressBar = useRef<HTMLDivElement>(null);
  const stageBar = useRef<HTMLDivElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const pointer = useRef({ x: 0, y: 0 });
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Tell the scene which order the package is, and where its journey stops.
  useLayoutEffect(() => {
    const current = trackedStore.get();
    if (current.label !== label || current.stopAt !== stopAt) trackedStore.set({ label, stopAt });
  }, [label, stopAt]);

  // Picking an order (re)plays its journey from Receiving to the stage its records say it reached.
  // On first load the package starts moving straight away; the camera follows only on request.
  const previousOrder = useRef<string | null>(null);
  useEffect(() => {
    if (!order || previousOrder.current === order.ref) return;
    const first = previousOrder.current === null;
    previousOrder.current = order.ref;
    setJourneyStage(0);
    setJourneyDone(false);
    setJourneyRunId((v) => v + 1);
    setJourneySeek(null);
    setSelectedId(packageObject.id);
    setPanelOpen(true);
    setJourneyRunning(true);
    if (!first) { modeRef.current = "interior"; setMode("interior"); setFollowing(true); }
  }, [order?.ref]); // eslint-disable-line react-hooks/exhaustive-deps

  const selectedZone = selectedId.startsWith("zone:") ? zones.find((zone) => `zone:${zone.id}` === selectedId) : undefined;
  const selected = objectById[selectedId] ?? warehouse;
  const packageSelected = mode === "interior" && selectedId === packageObject.id;
  const vehicleSelected = mode === "exterior" && ["truck", "tricycle", "forklift"].includes(selected.type);
  const dockSelected = mode === "exterior" && selected.type === "dock";
  const activity = vehicleSelected ? vehicleActivity?.id === selectedId ? vehicleActivity : getVehicleActivity(selectedId, 0) : null;

  function describeHover(id: string): { title: string; meta: string } | null {
    if (id.startsWith("zone:")) {
      const zone = zones.find((item) => `zone:${item.id}` === id);
      return zone ? { title: `${zone.number} · ${zone.name}`, meta: zone.description } : null;
    }
    const object = objectById[id];
    if (!object) return null;
    if (object.type === "warehouse") return { title: object.label, meta: "Click to inspect the facility" };
    if (object.type === "package") return { title: label, meta: order ? `${zones[journeyStage].name} · ${order.supplier}` : "" };
    const live = getVehicleActivity(id, 0);
    return { title: object.label, meta: live?.route ?? object.status };
  }
  const hover = hoveredId && hoveredId !== selectedId ? describeHover(hoveredId) : null;

  const notify = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 1900);
  }, []);

  const modeRef = useRef(mode);
  modeRef.current = mode;
  const chooseMode = useCallback((next: ViewMode) => {
    if (modeRef.current === next) return;
    modeRef.current = next;
    setMode(next);
    setFollowing(false);
    setPanelOpen(true);
    setSelectedId(next === "interior" ? packageObject.id : warehouse.id);
    setFocusKey((value) => value + 1);
  }, []);

  const select = useCallback((id: string) => {
    if (mode === "interior" && id !== packageObject.id && !id.startsWith("zone:") && id !== warehouse.id) return;
    if (id.startsWith("zone:")) setFollowing(false);
    setSelectedId(id);
    setFocusKey((value) => value + 1);
    setPanelOpen(true);
  }, [mode]);

  const followPackage = useCallback(() => {
    if (!order) return;
    if (mode !== "interior") chooseMode("interior");
    setSelectedId(packageObject.id);
    if (journeyDone) {
      setJourneyStage(0);
      setJourneyDone(false);
      setJourneyRunId((value) => value + 1);
    }
    setJourneyRunning(true);
    setFollowing(true);
    setPanelOpen(true);
  }, [order, mode, journeyDone, chooseMode]);

  const toggleFollow = useCallback(() => {
    if (following) setFollowing(false);
    else followPackage();
  }, [following, followPackage]);

  const seekStage = useCallback((stage: number) => {
    if (!order) return;
    const target = Math.max(0, Math.min(stopAt, stage));
    if (mode !== "interior") chooseMode("interior");
    setJourneySeek((current) => ({ stage: target, key: (current?.key ?? 0) + 1 }));
    setJourneyStage(target);
    setJourneyDone(false);
    setJourneyRunning(true);
    setSelectedId(packageObject.id);
    setFollowing(true);
    setPanelOpen(true);
  }, [order, stopAt, mode, chooseMode]);

  const resetView = useCallback(() => {
    setFollowing(false);
    setShowcase(false);
    setSelectedId(mode === "interior" ? packageObject.id : warehouse.id);
    setPanelOpen(true);
    setFocusKey((value) => value + 1);
  }, [mode]);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) rootRef.current?.requestFullscreen?.().catch(() => undefined);
    else document.exitFullscreen?.().catch(() => undefined);
  }, []);

  useEffect(() => {
    const change = () => setFullscreen(document.fullscreenElement === rootRef.current);
    document.addEventListener("fullscreenchange", change);
    return () => document.removeEventListener("fullscreenchange", change);
  }, []);

  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

  // Keyboard shortcuts — only while the pointer is over the 3D view or focus is inside it,
  // so they never hijack keys elsewhere in SupplyTrace.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const root = rootRef.current;
      if (!root || (!hoverInside.current && !root.contains(document.activeElement) && document.fullscreenElement !== root)) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))) return;
      const key = event.key.toLowerCase();
      if (key === " " && target?.tagName === "BUTTON") return;
      let handled = true;
      if (key === "1") chooseMode("exterior");
      else if (key === "2") chooseMode("interior");
      else if (key === "f") toggleFollow();
      else if (key === " ") { setPlaybackPaused(!playbackPaused); notify(playbackPaused ? "Playing" : "Paused"); }
      else if (key === "r") resetView();
      else if (key === "o") { setShowcase(!showcase); notify(showcase ? "Auto orbit off" : "Auto orbit on"); }
      else if (key === "h") setUiHidden((value) => !value);
      else if (key === "?" || (key === "/" && event.shiftKey)) setHelpOpen((value) => !value);
      else if (key === "=" || key === "+" || key === "-" || key === "_") {
        const step = key === "=" || key === "+" ? 1 : -1;
        const next = SPEEDS[Math.max(0, Math.min(SPEEDS.length - 1, SPEEDS.indexOf(playbackSpeed) + step))];
        setPlaybackSpeed(next);
        notify(`Speed ${next}×`);
      }
      else if (key === "arrowright" && mode === "interior") seekStage(journeyStage + 1);
      else if (key === "arrowleft" && mode === "interior") seekStage(journeyStage - 1);
      else if (key === "escape") {
        if (helpOpen) setHelpOpen(false);
        else if (uiHidden) setUiHidden(false);
        else if (following) setFollowing(false);
        else setPanelOpen(false);
      } else handled = false;
      if (handled) { event.preventDefault(); setInteracted(true); }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [chooseMode, toggleFollow, resetView, seekStage, notify, mode, journeyStage, helpOpen, uiHidden, following, playbackPaused, playbackSpeed, showcase]);

  // Journey progress and the hover tooltip update outside React renders.
  useEffect(() => {
    let frame = 0;
    const tick = () => {
      const elapsed = journeyClock.current;
      if (progressBar.current) progressBar.current.style.transform = `scaleX(${Math.min(1, elapsed / JOURNEY_SPAN)})`;
      if (stageBar.current) {
        const local = journeyDone ? 1 : Math.min(1, (elapsed - journeyStage * operationCycle) / (journeyStage === stopAt ? operationCycle / 2 : operationCycle));
        stageBar.current.style.transform = `scaleX(${Math.max(0, local)})`;
      }
      if (tip.current) tip.current.style.transform = `translate3d(${pointer.current.x + 16}px, ${pointer.current.y + 18}px, 0)`;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [journeyStage, journeyDone, stopAt]);

  const atRealStage = journeyDone || journeyStage === stopAt;
  const insight = selectedZone ? insights[selectedZone.id] : null;
  const zoneIndex = selectedZone ? zones.indexOf(selectedZone) : -1;
  const eyebrow = mode === "exterior" ? "01 / Campus overview" : "02 / Inside the warehouse";
  const hint = useMemo(() => mode === "exterior"
    ? ["Drag to pan", "Scroll to zoom", "Right-drag to rotate", "Click vehicles to inspect"]
    : ["Drag to pan", "Scroll to zoom", "Click a zone to explore", "← → to step the journey"], [mode]);

  const orderPicker = (
    <select className="wj-order-select" aria-label="Order to follow" value={order?.ref ?? ""} onChange={(e) => onTrack(e.target.value)}>
      {inWarehouse.length === 0 && <option value="">No orders in the warehouse</option>}
      <optgroup label="In the warehouse">
        {inWarehouse.map((o) => <option key={o.ref} value={o.ref}>{o.ref} · {zones[o.stage].name}</option>)}
      </optgroup>
      <optgroup label="Not in the warehouse yet">
        {orders.filter((o) => !o.inWarehouse).map((o) => <option key={o.ref} value={o.ref} disabled>{o.ref} · {o.status}</option>)}
      </optgroup>
    </select>
  );

  return (
    <div className="wj3d" ref={rootRef}
      onMouseEnter={() => { hoverInside.current = true; }}
      onMouseLeave={() => { hoverInside.current = false; }}>
      <main
        className={`experience ${mode}-mode ${uiHidden ? "ui-hidden" : ""} ${ready ? "is-ready" : ""}`}
        onPointerMove={(event) => { pointer.current = { x: event.clientX, y: event.clientY }; }}
        onPointerDown={() => setInteracted(true)}
        onWheel={() => setInteracted(true)}
      >
        <div className="scene-layer">
          <SceneErrorBoundary>
            <Suspense fallback={null}>
              <WarehouseScene
                mode={mode}
                selectedId={selectedId}
                hoveredId={hoveredId}
                focusKey={focusKey}
                animate={!following}
                following={following}
                showcase={showcase}
                quality={quality}
                journeyRunning={journeyRunning}
                journeyStage={journeyStage}
                journeyRunId={journeyRunId}
                journeySeek={journeySeek}
                journeyClock={journeyClock}
                playbackSpeed={playbackSpeed}
                playbackPaused={playbackPaused}
                onReady={() => setReady(true)}
                onJourneyStage={setJourneyStage}
                onJourneyFinish={() => { setJourneyRunning(false); setFollowing(false); setJourneyDone(true); }}
                onManualCamera={() => setFollowing(false)}
                onVehicleActivity={setVehicleActivity}
                onSelect={select}
                onHover={setHoveredId}
              />
            </Suspense>
          </SceneErrorBoundary>
        </div>

        <div className={`loader ${ready ? "done" : ""}`} aria-hidden={ready}>
          <div className="loader-card">
            <span className="wj-brand-mark large">{BRAND_INITIAL}</span>
            <strong>{BRAND_NAME} warehouse</strong>
            <small>Building Warehouse 1…</small>
            <span className="loader-track"><i /></span>
          </div>
        </div>

        <div className="chrome">
          <header className="wj-topbar">
            <div className="facility"><MapPin size={14} /><span>WH-01</span><strong>Warehouse 1</strong></div>
            <nav className="mode-switch" aria-label="Warehouse view mode" data-mode={mode}>
              <span className="mode-thumb" aria-hidden="true" />
              <button className={mode === "exterior" ? "active" : ""} onClick={() => chooseMode("exterior")} aria-pressed={mode === "exterior"}><Compass size={15} /> Exterior</button>
              <button className={mode === "interior" ? "active" : ""} onClick={() => chooseMode("interior")} aria-pressed={mode === "interior"}><Warehouse size={15} /> Interior</button>
            </nav>
            <span className="prototype-badge"><span /> Order stages from SupplyTrace records</span>
          </header>

          <div className={`scene-title ${following || selectedZone || vehicleSelected || dockSelected ? "quiet" : ""}`} key={mode}>
            <span className="wj-eyebrow"><i /> {eyebrow}</span>
            <h1>{mode === "exterior" ? <>See orders <em>arrive.</em></> : <>Follow the <em>order.</em></>}</h1>
            <p>{mode === "exterior" ? "Warehouse 1, from the yard to the dock." : "From the receiving dock to its final issue, one order at a time."}</p>
            {mode === "exterior" && <button className="hero-cta" onClick={() => chooseMode("interior")}>
              <span className="hero-cta-icon"><Warehouse size={18} /></span>
              <span><strong>Open the warehouse</strong><small>Six stations · {inWarehouse.length} order{inWarehouse.length === 1 ? "" : "s"} inside</small></span>
              <ArrowRight size={17} />
            </button>}
          </div>

          {panelOpen ? (
            <aside className="card context-card" key={`${mode}/${selectedId}`}>
              <div className="card-topline">
                <span>{packageSelected ? "Order in focus" : vehicleSelected ? "Vehicle in focus" : dockSelected ? "Dock bay" : selectedZone ? `Station ${selectedZone.number} of 06` : mode === "exterior" ? "Facility overview" : "Interior overview"}</span>
                <button onClick={() => setPanelOpen(false)} aria-label="Close information panel" title="Close (Esc)"><X size={15} /></button>
              </div>

              {packageSelected && order ? (
                <>
                  <div className="card-heading"><span className="card-icon"><Package size={20} /></span><div><small>Purchase order · {order.supplier}</small><h2>{order.ref}</h2></div></div>
                  <div className="status-row"><span className={`status-dot ${journeyRunning ? "live" : ""}`} /> {atRealStage ? order.status : zones[journeyStage].name}<small>Stage {journeyStage + 1} of 6</small></div>
                  <div className="stage-meter" aria-hidden="true"><div ref={stageBar} /></div>
                  <dl className="fields">
                    <div><dt>Current stage</dt><dd>{zones[stopAt].name}</dd></div>
                    <div><dt>Order value</dt><dd>{order.value}</dd></div>
                    <div><dt>GRN</dt><dd>{order.grn ? order.grn.ref : "Not posted yet"}</dd></div>
                    <div><dt>Bin</dt><dd>{order.bins.length ? order.bins.join(", ") : "Not put away"}</dd></div>
                    <div><dt>Exceptions</dt><dd>{order.openExceptions.length ? `${order.openExceptions.length} open` : order.exceptions.length ? "All resolved" : "None"}</dd></div>
                    <div><dt>Reconciliation</dt><dd>{order.run ? order.run.status : "No run yet"}</dd></div>
                    <div><dt>Next step</dt><dd>{order.next}</dd></div>
                  </dl>
                  <button className="primary-button" onClick={toggleFollow}>
                    {following ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}
                    <span>{following ? "Stop following" : journeyDone ? "Replay order journey" : "Follow order"}</span>
                    <kbd>F</kbd>
                  </button>
                  <div className="wj-links">
                    <button onClick={() => actions.openPO(order.ref)}>Open PO</button>
                    {order.grn && <button onClick={() => actions.openGRN(order.grn.ref)}>Open {order.grn.ref}</button>}
                    {order.openExceptions[0] && <button onClick={() => actions.openException(order.openExceptions[0].ref)}>Open {order.openExceptions[0].ref}</button>}
                  </div>
                  <p className="footnote">Stage from SupplyTrace records · scene animation is illustrative</p>
                </>
              ) : selectedZone && insight ? (
                <>
                  <div className="card-heading"><span className="card-icon zone-number">{selectedZone.number}</span><div><small>Warehouse station</small><h2>{selectedZone.name}</h2></div></div>
                  <p className="card-lede">{insight.headline}</p>
                  <p className="card-description">{insight.detail}</p>
                  <div className="metric-grid">
                    {insight.metrics.map((metric) => <div key={metric.label}><strong>{metric.value}</strong><span>{metric.label}</span></div>)}
                  </div>
                  <button className="primary-button" onClick={() => seekStage(zoneIndex)} disabled={!order || zoneIndex > stopAt}>
                    <Play size={15} fill="currentColor" /><span>{!order ? "No order selected" : zoneIndex > stopAt ? `${label} hasn't reached this yet` : `Show ${label} here`}</span><ArrowRight size={16} />
                  </button>
                  <div className="zone-stepper">
                    <button onClick={() => select(`zone:${zones[(zoneIndex + 5) % 6].id}`)} aria-label="Previous station"><ChevronLeft size={15} /> {zones[(zoneIndex + 5) % 6].name}</button>
                    <button onClick={() => select(`zone:${zones[(zoneIndex + 1) % 6].id}`)} aria-label="Next station">{zones[(zoneIndex + 1) % 6].name} <ChevronRight size={15} /></button>
                  </div>
                </>
              ) : vehicleSelected && activity ? (
                <>
                  <div className="card-heading"><span className="card-icon">{selected.type === "forklift" ? <Forklift size={20} /> : <Truck size={20} />}</span><div><small>{selected.type === "forklift" ? "Warehouse equipment" : selected.type === "tricycle" ? "Courier vehicle" : "Transport vehicle"}</small><h2>{selected.id}</h2></div></div>
                  <div className="status-row vehicle"><span className="status-dot live" /> {activity.status}<small>{activity.visible ? "On campus" : "Returns next cycle"}</small></div>
                  <p className="card-description">{activity.description}</p>
                  <div className="route-card"><Route size={16} /><div><span>Current lane</span><strong>{activity.route}</strong></div></div>
                  <dl className="fields">
                    <div><dt>Next stop</dt><dd>{activity.nextStop}</dd></div>
                    {selected.metadata.destination && <div><dt>Destination</dt><dd>{selected.metadata.destination}</dd></div>}
                    {selected.metadata.packages && <div><dt>Packages</dt><dd>{selected.metadata.packages}</dd></div>}
                    {selected.metadata.battery && <div><dt>Battery</dt><dd>{selected.metadata.battery}</dd></div>}
                  </dl>
                  {activity.movingRoute && <div className="route-legend"><i /> Direction of travel</div>}
                  <button className="primary-button" onClick={() => select(selected.id)} disabled={!activity.visible}><Navigation size={14} /><span>Locate vehicle</span><ArrowRight size={16} /></button>
                  <p className="footnote">Illustrative yard traffic · not live vehicle data</p>
                </>
              ) : dockSelected ? (
                <>
                  <div className="card-heading"><span className="card-icon"><Warehouse size={20} /></span><div><small>{selected.id}</small><h2>{selected.label}</h2></div></div>
                  <div className="status-row vehicle"><span className={`status-dot ${selected.status === "Standby" ? "" : "live"}`} /> {selected.status}<small>{selected.metadata.bay}</small></div>
                  <dl className="fields">
                    <div><dt>Activity</dt><dd>{selected.metadata.activity}</dd></div>
                    <div><dt>Assigned</dt><dd>{selected.metadata.assignedTruck}</dd></div>
                  </dl>
                  <button className="primary-button" onClick={() => chooseMode("interior")}><span>Look inside</span><ArrowRight size={16} /></button>
                  <p className="footnote">Illustrative yard traffic · not live vehicle data</p>
                </>
              ) : mode === "exterior" ? (
                <>
                  <div className="card-heading"><span className="card-icon"><Warehouse size={20} /></span><div><small>{selected.id}</small><h2>{selected.label}</h2></div></div>
                  <p className="card-description">Deliveries arrive at the receiving dock and issued stock leaves through dispatch. Step inside to follow an order.</p>
                  <div className="metric-grid four">
                    <div><strong>{facility.inTransit}</strong><span>Shipments in transit</span></div>
                    <div><strong>{facility.expected}</strong><span>Expected deliveries</span></div>
                    <div><strong>{facility.receiving}</strong><span>Receiving queue</span></div>
                    <div><strong>{facility.occupancy.toFixed(0)}%</strong><span>Occupancy</span><i className="meter"><b style={{ width: `${Math.min(100, facility.occupancy)}%` }} /></i></div>
                  </div>
                  <button className="primary-button" onClick={() => chooseMode("interior")}><span>Enter warehouse</span><kbd>2</kbd></button>
                  <p className="footnote">Figures from SupplyTrace · yard traffic is illustrative</p>
                </>
              ) : (
                <>
                  <div className="card-heading"><span className="card-icon"><Layers size={20} /></span><div><small>WH-01 · Interior</small><h2>Six stations. One order.</h2></div></div>
                  <p className="card-description zone-intro">Pick a station to see its live figures, or follow {label} to where it is now.</p>
                  <ol className="zone-list">
                    {zones.map((zone, index) => (
                      <li key={zone.id}>
                        <button className={index === journeyStage && journeyRunning ? "current" : ""} onClick={() => select(`zone:${zone.id}`)} onMouseEnter={() => setHoveredId(`zone:${zone.id}`)} onMouseLeave={() => setHoveredId(null)}>
                          <span>{zone.number}</span>{zone.name}<ChevronRight size={14} />
                        </button>
                      </li>
                    ))}
                  </ol>
                  <button className="primary-button" onClick={followPackage} disabled={!order}><Play size={15} fill="currentColor" /><span>Follow {label}</span><kbd>F</kbd></button>
                </>
              )}
            </aside>
          ) : <button className="card show-context" onClick={() => setPanelOpen(true)}><Package size={16} /> Details <ChevronRight size={14} /></button>}

          {mode === "interior" && <section className="card journey-panel" aria-label="Order journey">
            <div className="journey-header">
              <div><span>Order journey</span><strong>{orderPicker} {order && <><i>→</i> {zones[stopAt].name}</>}</strong></div>
              <div className="journey-actions">
                <button onClick={() => seekStage(journeyStage - 1)} disabled={!order || journeyStage === 0} aria-label="Previous stage" title="Previous stage (←)"><ChevronLeft size={15} /></button>
                <button onClick={() => seekStage(journeyStage + 1)} disabled={!order || journeyStage >= stopAt} aria-label="Next stage" title="Next stage (→)"><ChevronRight size={15} /></button>
                <button className="journey-follow" onClick={toggleFollow} disabled={!order}>{following ? <Pause size={13} /> : <Play size={13} />} {following ? "Stop following" : journeyDone ? "Replay" : "Follow order"}</button>
              </div>
            </div>
            <div className="journey-steps">
              <div className="journey-rail" aria-hidden="true"><div ref={progressBar} /></div>
              {journey.map((stage, index) => {
                const upcoming = !order || index > stopAt;
                const passed = !upcoming && (index < journeyStage || (journeyDone && index === stopAt));
                return (
                  <button
                    className={`journey-step ${upcoming ? "upcoming" : passed ? "passed" : index === journeyStage ? "current" : ""}`}
                    key={stage.id}
                    onClick={() => seekStage(index)}
                    disabled={upcoming}
                    title={upcoming ? `${label} hasn't reached ${stage.label} yet` : `Jump to ${stage.label}`}
                  >
                    <span className="journey-node">{passed ? <Check size={13} strokeWidth={3} /> : String(index + 1).padStart(2, "0")}</span>
                    <span className="journey-label">{stage.label}</span>
                  </button>
                );
              })}
            </div>
          </section>}

          <div className={`map-hint ${interacted ? "quiet" : ""}`}>
            {hint.map((item, index) => <span key={item}>{index > 0 && <i>·</i>}{item}</span>)}
          </div>

          <DemoPlaybackControls
            speed={playbackSpeed}
            paused={playbackPaused}
            mode={mode}
            quality={quality}
            onSpeedChange={setPlaybackSpeed}
            onPausedChange={setPlaybackPaused}
            onQualityChange={setQuality}
          />

          <div className="toolbar" role="toolbar" aria-label="Camera">
            <button onClick={resetView} title="Reset view (R)"><RotateCcw size={16} /><span>Reset view</span></button>
            <button className={showcase ? "on" : ""} onClick={() => setShowcase((value) => !value)} aria-pressed={showcase} aria-label="Auto orbit" title="Auto orbit (O)"><Orbit size={16} /></button>
            <button onClick={() => setUiHidden(true)} aria-label="Hide interface" title="Hide interface for recording (H)"><EyeOff size={16} /></button>
            <button onClick={toggleFullscreen} aria-label={fullscreen ? "Exit fullscreen" : "Fullscreen"} title="Fullscreen">{fullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}</button>
            <button onClick={() => setHelpOpen(true)} aria-label="Keyboard shortcuts" title="Keyboard shortcuts (?)"><Keyboard size={16} /></button>
          </div>

          <button className="mobile-details" onClick={() => setPanelOpen(!panelOpen)} aria-label="Toggle details"><Box size={16} /></button>
        </div>

        {hover && !uiHidden && <div className="hover-tip" ref={tip} role="tooltip"><strong>{hover.title}</strong><span>{hover.meta}</span></div>}

        {uiHidden && <button className="restore-ui" onClick={() => setUiHidden(false)}><Eye size={14} /> Show interface <kbd>H</kbd></button>}

        {toast && <div className="wj-toast" role="status">{toast}</div>}

        {helpOpen && <div className="dialog-backdrop" onClick={() => setHelpOpen(false)}>
          <div className="card dialog" role="dialog" aria-modal="true" aria-label="Keyboard shortcuts" onClick={(event) => event.stopPropagation()}>
            <div className="card-topline"><span>Keyboard shortcuts</span><button onClick={() => setHelpOpen(false)} aria-label="Close"><X size={15} /></button></div>
            <dl className="shortcuts">
              {[
                ["1 / 2", "Exterior / Interior"], ["F", "Follow order"], ["← →", "Previous / next stage"],
                ["Space", "Pause / resume"], ["− / +", "Playback speed"], ["R", "Reset camera"],
                ["O", "Auto orbit"], ["H", "Hide interface (recording)"], ["Esc", "Close / stop following"],
              ].map(([keys, text]) => <div key={keys}><dt>{keys.split(" ").map((part) => part === "/" ? <i key={part}>/</i> : <kbd key={part}>{part}</kbd>)}</dt><dd>{text}</dd></div>)}
            </dl>
          </div>
        </div>}
      </main>
    </div>
  );
}
