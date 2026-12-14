"use client";

import { useEffect, useId, useRef, useState } from "react";

import { BASEMAP_IDS, BASEMAPS } from "../basemaps";
import type { BasemapId, MapLayer } from "../types";

const SWATCH: Record<MapLayer["tone"], string> = {
  field: "#8BAE79",
  proposed: "#5799D0",
  context: "#B4BEC7",
  route: "#5799D0",
  pin: "#D5A85E",
};

export function LayerManager({
  basemap,
  onBasemap,
  layers,
  hidden,
  onToggleLayer,
  labels,
  onLabels,
}: {
  basemap: BasemapId;
  onBasemap: (basemap: BasemapId) => void;
  layers: MapLayer[];
  hidden: string[];
  onToggleLayer: (id: string) => void;
  labels: boolean;
  onLabels: (labels: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointer);
    window.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [open]);

  return (
    <div ref={root} className="pointer-events-auto relative text-[#E4E9ED]">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={panelId}
        className="flex h-[34px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#2B3540] bg-[rgba(23,29,35,0.92)] px-2.5 text-xs font-medium text-[#B4BEC7] hover:text-[#E4E9ED]"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m12 3 9 5-9 5-9-5zM3 13l9 5 9-5" />
        </svg>
        Layers
      </button>

      {open && (
        <div
          id={panelId}
          className="absolute top-10 right-0 w-[264px] rounded-lg border border-[#3A4754] bg-[#202932] py-1.5 text-[12.5px] shadow-[0_12px_32px_rgba(0,0,0,0.45)]"
        >
          <fieldset>
            <legend className="flex h-[26px] items-center px-3 text-[11px] font-medium text-[#8D9AA6]">Base map</legend>
            <div className="flex gap-1.5 px-3 pb-2">
              {BASEMAP_IDS.map((id) => {
                const checked = id === basemap;
                return (
                  <label
                    key={id}
                    className={`flex h-10 flex-1 cursor-pointer items-end rounded-md px-[5px] py-[3px] text-[11px] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[#5799D0] ${
                      checked ? "border-2 border-[#8BAE79]" : "border border-[#3A4754] text-[#B4BEC7]"
                    }`}
                    style={{ background: BASEMAPS[id].swatch }}
                  >
                    <input type="radio" name={`${panelId}-basemap`} checked={checked} onChange={() => onBasemap(id)} className="sr-only" />
                    {BASEMAPS[id].label}
                  </label>
                );
              })}
            </div>
          </fieldset>

          <fieldset>
            <legend className="flex h-[26px] items-center px-3 text-[11px] font-medium text-[#8D9AA6]">Overlays</legend>
            {layers.map((layer) => (
              <Toggle
                key={layer.id}
                checked={!hidden.includes(layer.id)}
                onChange={() => onToggleLayer(layer.id)}
                swatch={SWATCH[layer.tone]}
                label={layer.label}
                meta={String(layer.features.length)}
              />
            ))}
            <Toggle checked={labels} onChange={() => onLabels(!labels)} swatch="#B4BEC7" label="Labels" />
          </fieldset>
        </div>
      )}
    </div>
  );
}

function Toggle({
  checked,
  onChange,
  swatch,
  label,
  meta,
}: {
  checked: boolean;
  onChange: () => void;
  swatch: string;
  label: string;
  meta?: string;
}) {
  return (
    <label className="flex h-[30px] cursor-pointer items-center gap-2 px-3 hover:bg-[#2C3742] has-[:focus-visible]:bg-[#2C3742]">
      <input type="checkbox" checked={checked} onChange={onChange} className="sr-only" />
      <span
        aria-hidden="true"
        className="size-3.5 rounded-[3px]"
        style={checked ? { background: swatch } : { border: "1.5px solid #3A4754" }}
      />
      <span className={`flex-1 ${checked ? "" : "text-[#B4BEC7]"}`}>{label}</span>
      {meta && <span className="text-[11px] text-[#8D9AA6]">{meta}</span>}
    </label>
  );
}
