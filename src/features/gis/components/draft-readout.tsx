import type { Boundary } from "@/lib/api";

import { approximateHectares, formatDistance, formatHectares, perimeterMetres, vertexCount } from "../geometry";
import type { DrawTool } from "../types";

const MODE: Record<DrawTool, string> = {
  select: "Boundary",
  polygon: "Drawing",
  rectangle: "Drawing",
  edit: "Editing",
  move: "Moving",
  delete: "Deleting",
};

const HINT: Partial<Record<DrawTool, string>> = {
  polygon: "Click to add points · click the first point to finish",
  rectangle: "Click two opposite corners",
  delete: "Click a part to remove it",
};

export function DraftReadout({ tool, geometry }: { tool: DrawTool; geometry: Boundary | null }) {
  const hint = HINT[tool];
  return (
    <div
      aria-live="polite"
      className="pointer-events-auto flex h-[34px] items-center gap-2.5 rounded-lg border border-[#2B3540] bg-[rgba(23,29,35,0.92)] px-2.5 text-xs text-[#E4E9ED]"
    >
      <span className="text-[#8D9AA6]">{MODE[tool]}</span>
      {geometry ? (
        <span className="tabular-nums">
          {vertexCount(geometry)} pts · {formatHectares(approximateHectares(geometry))} ha ·{" "}
          {formatDistance(perimeterMetres(geometry))}
        </span>
      ) : (
        !hint && <span>No boundary · press P to draw</span>
      )}
      {hint && <span className="hidden text-[#B4BEC7] md:inline">{hint}</span>}
    </div>
  );
}
