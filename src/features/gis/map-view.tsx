"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { DraftReadout } from "./components/draft-readout";
import { LayerManager } from "./components/layer-manager";
import { MapToolbar, TOOL_KEYS } from "./components/map-toolbar";
import { usePersistentState } from "./use-persistent-state";
import type { BasemapId, DraftBinding, DrawTool, FeatureId, MapController, MapLayer } from "./types";

const LeafletEngine = dynamic(() => import("./leaflet/leaflet-engine"), {
  ssr: false,
  loading: () => <div className="size-full animate-pulse bg-[#2E2D24]" />,
});

export type MapViewProps = {
  ariaLabel: string;
  layers: MapLayer[];
  selectedId?: FeatureId | null;
  onSelect?: (id: FeatureId) => void;
  /** Pass a draft from `useDraftGeometry` to draw and edit one boundary. */
  draft?: DraftBinding;
  /** Change to zoom the map to its content again, e.g. when a new import is previewed. */
  fitKey?: string | number;
  className?: string;
};

export function MapView({ ariaLabel, layers, selectedId = null, onSelect, draft, fitKey, className = "" }: MapViewProps) {
  const [basemap, setBasemap] = usePersistentState<BasemapId>("gis.basemap", "satellite");
  const [labels, setLabels] = usePersistentState("gis.labels", true);
  const [hidden, setHidden] = useState<string[]>([]);
  const [tool, setTool] = useState<DrawTool>(() => (draft && !draft.geometry ? "polygon" : "select"));
  const controller = useRef<MapController | null>(null);

  const visibleLayers = useMemo(() => layers.filter((layer) => !hidden.includes(layer.id)), [layers, hidden]);
  const toggleLayer = useCallback(
    (id: string) => setHidden((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id])),
    [],
  );
  const onReady = useCallback((c: MapController) => (controller.current = c), []);

  useEffect(() => {
    if (!draft) return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (target.closest("input, textarea, select, [contenteditable=true]")) return;
      const key = event.key.toLowerCase();
      if ((event.ctrlKey || event.metaKey) && key === "z") {
        event.preventDefault();
        if (event.shiftKey) draft.redo();
        else draft.undo();
      } else if ((event.ctrlKey || event.metaKey) && key === "y") {
        event.preventDefault();
        draft.redo();
      } else if (event.key === "Escape" && tool !== "select") {
        event.stopPropagation();
        setTool("select");
      } else if (!event.ctrlKey && !event.metaKey && !event.altKey && TOOL_KEYS[key]) {
        setTool(TOOL_KEYS[key]);
      }
    };
    // Capture phase, so Escape cancels a tool before an enclosing panel treats it as "close".
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [draft, tool]);

  return (
    <div className={`relative isolate size-full overflow-hidden ${className}`}>
      <LeafletEngine
        ariaLabel={ariaLabel}
        basemap={basemap}
        layers={visibleLayers}
        labels={labels}
        selectedId={selectedId}
        onSelect={onSelect}
        draft={draft}
        tool={tool}
        onToolChange={setTool}
        fitKey={fitKey}
        onReady={onReady}
      />

      <div className="pointer-events-none absolute inset-x-2 top-2 z-[1000] flex flex-wrap items-start gap-2">
        {draft && (
          <>
            <MapToolbar tool={tool} onTool={setTool} draft={draft} hasGeometry={Boolean(draft.geometry)} />
            <DraftReadout tool={tool} geometry={draft.geometry} />
          </>
        )}
        <span className="flex-1" />
        <button
          type="button"
          onClick={() => controller.current?.fitSelection()}
          title="Zoom to fit"
          aria-label={selectedId === null ? "Zoom to all" : "Zoom to selection"}
          className="pointer-events-auto flex size-[34px] cursor-pointer items-center justify-center rounded-lg border border-[#2B3540] bg-[rgba(23,29,35,0.92)] text-[#B4BEC7] hover:text-[#E4E9ED]"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
          </svg>
        </button>
        <LayerManager
          basemap={basemap}
          onBasemap={setBasemap}
          layers={layers}
          hidden={hidden}
          onToggleLayer={toggleLayer}
          labels={labels}
          onLabels={setLabels}
        />
      </div>
    </div>
  );
}
