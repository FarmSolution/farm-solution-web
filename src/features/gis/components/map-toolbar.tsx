"use client";

import type { DraftBinding, DrawTool } from "../types";

const TOOLS: { tool: DrawTool; label: string; key: string; icon: string; needsGeometry?: boolean }[] = [
  { tool: "select", label: "Select", key: "V", icon: "m4 4 7 17 2.5-7.4L21 11z" },
  { tool: "polygon", label: "Draw polygon", key: "P", icon: "M4 8 12 3l8 5-3 11H7z" },
  { tool: "rectangle", label: "Draw rectangle", key: "R", icon: "M4 6h16v12H4z" },
  { tool: "edit", label: "Edit vertices", key: "E", icon: "M4 5h4v4H4zM16 15h4v4h-4zM8 7l8 10", needsGeometry: true },
  { tool: "move", label: "Move shape", key: "M", icon: "M12 3v18M3 12h18M8 7l4-4 4 4M8 17l4 4 4-4M7 8l-4 4 4 4M17 8l4 4-4 4", needsGeometry: true },
  { tool: "delete", label: "Delete a part", key: "D", icon: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3", needsGeometry: true },
];

export const TOOL_KEYS: Record<string, DrawTool> = Object.fromEntries(TOOLS.map(({ key, tool }) => [key.toLowerCase(), tool]));

const button =
  "flex h-7 w-[30px] cursor-pointer items-center justify-center rounded-md transition-colors duration-120 disabled:cursor-not-allowed disabled:opacity-40";

export function MapToolbar({
  tool,
  onTool,
  draft,
  hasGeometry,
}: {
  tool: DrawTool;
  onTool: (tool: DrawTool) => void;
  draft: DraftBinding;
  hasGeometry: boolean;
}) {
  return (
    <div
      role="toolbar"
      aria-label="Drawing tools"
      className="pointer-events-auto flex items-center gap-0.5 rounded-lg border border-[#2B3540] bg-[rgba(23,29,35,0.92)] p-[3px] text-[#B4BEC7]"
    >
      {TOOLS.map((item) => {
        const active = item.tool === tool;
        return (
          <button
            key={item.tool}
            type="button"
            onClick={() => onTool(active && item.tool !== "select" ? "select" : item.tool)}
            disabled={item.needsGeometry && !hasGeometry}
            aria-pressed={active}
            aria-label={item.label}
            aria-keyshortcuts={item.key}
            title={`${item.label} (${item.key})`}
            className={`${button} ${active ? "bg-[#8BAE79] text-[#12180F]" : "hover:bg-[#2C3742] hover:text-[#E4E9ED]"}`}
          >
            <Icon path={item.icon} />
          </button>
        );
      })}
      <span className="mx-1 h-[18px] w-px bg-[#3A4754]" />
      <button
        type="button"
        onClick={draft.undo}
        disabled={!draft.canUndo}
        aria-label="Undo"
        aria-keyshortcuts="Control+Z"
        title="Undo (Ctrl Z)"
        className={`${button} hover:bg-[#2C3742] hover:text-[#E4E9ED]`}
      >
        <Icon path="M3 7v6h6M21 17a9 9 0 0 0-15-6.7L3 13" />
      </button>
      <button
        type="button"
        onClick={draft.redo}
        disabled={!draft.canRedo}
        aria-label="Redo"
        aria-keyshortcuts="Control+Shift+Z"
        title="Redo (Ctrl Shift Z)"
        className={`${button} hover:bg-[#2C3742] hover:text-[#E4E9ED]`}
      >
        <Icon path="M21 7v6h-6M3 17a9 9 0 0 1 15-6.7L21 13" />
      </button>
    </div>
  );
}

function Icon({ path }: { path: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}
