import type { Boundary } from "@/lib/api";

export type FeatureId = string | number;

export type MapFeature = {
  id: FeatureId;
  geometry: Boundary;
  label?: string;
  color?: string | null;
};

/**
 * - `field`: the farm's own fields, coloured by their map colour.
 * - `proposed`: shapes not saved yet, such as an import preview.
 * - `context`: faint dashed outlines for orientation; never clickable.
 */
export type LayerTone = "field" | "proposed" | "context";

export type MapLayer = {
  id: string;
  label: string;
  tone: LayerTone;
  features: MapFeature[];
  /** Clicking a feature selects it. Ignored for `context` layers. */
  interactive?: boolean;
  /** Include in "zoom to fit"; defaults to true. */
  fit?: boolean;
};

export type DrawTool = "select" | "polygon" | "rectangle" | "edit" | "move" | "delete";

export type BasemapId = "satellite" | "terrain" | "streets";

export type DraftBinding = {
  geometry: Boundary | null;
  change: (geometry: Boundary | null) => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
};

/** Imperative commands the map engine offers to the UI around it. */
export type MapController = {
  fitAll: () => void;
  fitSelection: () => void;
};
