import type { WorkspaceField } from "../fields/types";

/** A field with the crop it grows in the active season. */
export type MapField = WorkspaceField & { crop_id: number | null };
