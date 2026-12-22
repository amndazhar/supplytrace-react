import { Component, type ReactNode } from "react";

/** Shows a calm fallback instead of a blank page when WebGL is unavailable. */
export default class SceneErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error("Warehouse scene failed to render", error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return <div className="scene-fallback" role="alert">
      <strong>The 3D warehouse could not start</strong>
      <span>This browser or device has WebGL disabled. Try a recent desktop version of Chrome, Edge, Safari or Firefox with hardware acceleration turned on.</span>
      <button onClick={() => window.location.reload()}>Reload</button>
    </div>;
  }
}
