export const API_URL = process.env.API_URL ?? "http://localhost:8000/api";

export type User = {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  email_verified_at: string | null;
  current_farm_id: number | null;
  created_at: string;
  updated_at: string;
};

export type Farm = {
  id: number;
  name: string;
  timezone: string;
  description: string | null;
  /** Hay moisture thresholds, in percent. */
  rake_moisture: number;
  hay_bale_moisture: number;
  haylage_min_moisture: number;
  haylage_max_moisture: number;
};

/** A farm the account may open on the website, with the role it has there. */
export type FarmChoice = {
  id: number;
  farm_id: number;
  role: FarmRole;
  farm: Farm;
  fields_count: number;
};

export type Season = {
  id: number;
  name: string;
  starts_on: string;
  ends_on: string;
  status: SeasonStatus;
  notes: string | null;
};

export const SEASON_STATUSES = ["planned", "active", "closed"] as const;
export type SeasonStatus = (typeof SEASON_STATUSES)[number];

export type SeasonUsage = {
  season_id: number;
  fields: number;
  hectares: string;
  crops: number;
};

export const CROP_CATEGORIES = [
  "cereal",
  "oilseed",
  "legume",
  "forage",
  "pasture",
  "root",
  "vegetable",
  "industrial",
  "fallow",
  "other",
] as const;
export type CropCategory = (typeof CROP_CATEGORIES)[number];

export const GROWING_SEASONS = ["winter", "spring", "perennial"] as const;
export type GrowingSeason = (typeof GROWING_SEASONS)[number];

export const YIELD_UNITS = ["t", "kg", "bale", "m3"] as const;
export type YieldUnit = (typeof YIELD_UNITS)[number];

export type Crop = {
  id: number;
  name: string;
  local_name: string | null;
  code: string | null;
  category: CropCategory;
  growing_season: GrowingSeason | null;
  color: string | null;
  varieties: string[];
  /** Decimals arrive as strings. */
  seeding_rate: string | null;
  seeding_rate_unit: string | null;
  expected_yield: string | null;
  default_yield_unit: YieldUnit;
  sowing_window: string | null;
  harvest_window: string | null;
  archived: boolean;
  updated_at: string;
};

export type CropUsage = {
  crop_id: number;
  fields: number;
  hectares: string;
  seasons: number;
};
export type CropUsages = {
  season: { id: number; name: string } | null;
  crops: CropUsage[];
};

export type Boundary =
  | { type: "Polygon"; coordinates: number[][][] }
  | { type: "MultiPolygon"; coordinates: number[][][][] };

export const FIELD_STATUSES = ["active", "fallow", "retired"] as const;
export type FieldStatus = (typeof FIELD_STATUSES)[number];

export type Field = {
  id: number;
  farm_id: number;
  name: string;
  code: string | null;
  notes: string | null;
  status: FieldStatus;
  boundary: Boundary;
  area_hectares: string;
  centroid_latitude: number;
  centroid_longitude: number;
  color: string | null;
  metadata: Metadata;
  created_at: string;
  updated_at: string;
};

export type Metadata = Record<string, unknown>;

export const EVENT_TYPES = [
  "soil_preparation",
  "sowing",
  "fertilizing",
  "spraying",
  "irrigation",
  "cutting",
  "tedding",
  "raking",
  "baling",
  "wrapping",
  "hauling",
  "harvest",
  "grazing",
  "observation",
  "other",
] as const;
export type EventType = (typeof EVENT_TYPES)[number];
export type EventStatus = "planned" | "done";

export type FieldEvent = {
  id: number;
  field_id: number;
  season_id: number | null;
  field_season_id: number | null;
  event_type: EventType;
  status: EventStatus;
  /** RFC 3339; the web stores day-precision operations at midnight UTC. */
  occurred_at: string;
  ends_at: string | null;
  title: string | null;
  notes: string | null;
  quantity: string | null;
  unit: string | null;
  product: string | null;
  cut_number: number | null;
  operator: string | null;
  machine: string | null;
  machine_id: number | null;
  implement_id: number | null;
  /** The hay cut this work is a stage of. */
  hay_cut_id: number | null;
};

/** What one activity produced; recorded through `/events/{event}/yield`. */
export type YieldRecord = {
  id: number;
  field_id: number;
  field_season_id: number;
  season_id: number;
  field_event_id: number | null;
  recorded_on: string;
  quantity: string;
  unit: YieldUnit;
  moisture_percent: string | null;
  area_hectares: string;
  notes: string | null;
};

/** A field's crop in one season. */
export type FieldSeasonRow = {
  id: number;
  field_id: number;
  season_id: number;
  crop_id: number | null;
  variety: string | null;
  sequence: number;
};

export type YieldTotal = {
  unit: YieldUnit;
  quantity: string;
  quantity_per_hectare: string | null;
};

/** A field's yield totals in one season, from `/seasons/{season}/yields`. */
export type FieldYields = { field_id: number; yields: YieldTotal[] };

/** One season of a field's record, from `/fields/{field}/performance`. */
export type SeasonPerformance = {
  season_id: number;
  season_name: string;
  starts_on: string;
  ends_on: string;
  crops: string[];
  cuts: { cut_number: number | null; occurred_at: string }[];
  baling_count: number;
  harvest_count: number;
  yields: {
    unit: YieldUnit;
    quantity: string;
    quantity_per_hectare: string | null;
  }[];
  changes_versus_previous: { unit: YieldUnit; percent: string }[];
};

export type FieldPerformance = {
  field_id: number;
  seasons: SeasonPerformance[];
};

export type FieldMap = {
  features: {
    id: number;
    properties: { crop: string | null; crop_id: number | null };
  }[];
};

export type ImportFeature = {
  suggested_name: string;
  attributes: Record<string, unknown>;
  boundary: Boundary;
  area_hectares: string;
};

export type ShapefileImport = {
  id: number;
  farm_id: number;
  original_filename: string;
  status: "previewed" | "imported" | "failed";
  source_crs: string;
  target_crs: string;
  feature_count: number;
  warnings: string[];
  features: ImportFeature[];
};

export const HAY_PRODUCTS = ["hay", "haylage"] as const;
export type HayProduct = (typeof HAY_PRODUCTS)[number];
export type CutStatus = "planned" | "in_progress" | "done";

/** A moisture check of the swath or windrow. */
export type MoistureReading = {
  id: number;
  hay_cut_id: number;
  /** Decimals arrive as strings. */
  percent: string;
  taken_at: string;
  note: string | null;
  recorded_by: number | null;
};

/** One cut of a field, from mowing until its bales are stored, with what it made. */
export type HayCut = {
  id: number;
  farm_id: number;
  field_id: number;
  season_id: number | null;
  field_season_id: number | null;
  cut_number: number;
  product: HayProduct;
  starts_on: string;
  flexible_days: number;
  bale_store_id: number | null;
  bale_weight_kg: number | null;
  notes: string | null;
  field_name: string;
  area_hectares: string;
  crop_name: string | null;
  status: CutStatus;
  /** Its stage events, in the order the work is done. */
  stages: FieldEvent[];
  bales: number;
  tonnes: number | null;
  tonnes_per_hectare: number | null;
  baled_moisture: string | null;
  latest_reading: MoistureReading | null;
};

export type HayField = {
  id: number;
  name: string;
  area_hectares: string;
  color: string | null;
  crop_name: string | null;
  crop_category: CropCategory | null;
  crop_color: string | null;
};

export type HayOverview = { cuts: HayCut[]; fields: HayField[] };

export type BaleMovementKind = "stored" | "fed" | "counted";

export type BaleMovement = {
  id: number;
  bale_store_id: number;
  hay_cut_id: number | null;
  kind: BaleMovementKind;
  /** For a count, how far it was off what the records said. */
  bales: number;
  moved_on: string;
  notes: string | null;
};

export type HayCutDetail = HayCut & {
  readings: MoistureReading[];
  movements: BaleMovement[];
};

/** One stage of a cut being planned, with who and what would do it. */
export type StagePlan = {
  event_type: EventType;
  day: string;
  machine_id: number | null;
  implement_id: number | null;
  machine: string | null;
  operator_id: number | null;
  operator: string | null;
  clash: string | null;
  warning: string | null;
};

export type PlanPreview = {
  field_id: number;
  product: HayProduct;
  cut_number: number;
  starts_on: string;
  suggestion: { starts_on: string; reason: string } | null;
  stages: StagePlan[];
  area_hectares: string;
  expected_tonnes: number | null;
  expected_bales: number | null;
  bale_store_id: number | null;
  /** The first day a cut can start: after the work of the season's latest cut. */
  earliest_starts_on: string | null;
};

export type BaleStore = { id: number; name: string; notes: string | null };

/** One cut's bales in one store. */
export type BaleLot = {
  bale_store_id: number;
  store_name: string;
  hay_cut_id: number | null;
  field_id: number | null;
  field_name: string | null;
  crop_name: string | null;
  product: HayProduct | null;
  cut_number: number | null;
  cut_on: string | null;
  bales: number;
  bale_weight_kg: number | null;
  tonnes: number | null;
  baled_moisture: string | null;
  last_count: {
    counted_on: string;
    counted_by: string | null;
    notes: string | null;
  } | null;
};

export type BaleStock = {
  stores: (BaleStore & { bales: number; tonnes: number | null })[];
  lots: BaleLot[];
};

export const FARM_ROLES = ["owner", "manager", "operator", "viewer"] as const;
export type FarmRole = (typeof FARM_ROLES)[number];

export type TokenClient = "web" | "app";

/** A browser or phone a member is signed in on: one of their access tokens. */
export type Device = {
  id: number;
  name: string;
  client: TokenClient;
  last_used_at: string | null;
  created_at: string;
};

export type Member = {
  id: number;
  farm_id: number;
  user_id: number;
  role: FarmRole;
  web_access: boolean;
  app_access: boolean;
  deactivated_at: string | null;
  created_at: string;
  user: { id: number; name: string; email: string; phone: string | null };
  last_active_at: string | null;
  devices: Device[];
};

/** Someone emailed a link to join the farm, until they accept it. */
export type Invitation = {
  id: number;
  farm_id: number;
  name: string;
  email: string;
  phone: string | null;
  role: FarmRole;
  web_access: boolean;
  app_access: boolean;
  expires_at: string;
  created_at: string;
  updated_at: string;
};

export const MACHINE_TYPES = [
  "tractor",
  "combine",
  "mower",
  "tedder",
  "rake",
  "baler",
  "wrapper",
  "sprayer",
  "seed_drill",
  "spreader",
  "tillage",
  "trailer",
  "loader",
  "vehicle",
] as const;
export type MachineType = (typeof MACHINE_TYPES)[number];
export type MachineStatus =
  | "available"
  | "in_use"
  | "service_due"
  | "out_of_service";

export type Machine = {
  id: number;
  farm_id: number;
  name: string;
  machine_type: MachineType;
  make: string | null;
  model: string | null;
  year: number | null;
  registration: string | null;
  serial_number: string | null;
  meter_reading: number | null;
  power_hp: number | null;
  /** Decimals arrive as strings. */
  working_width_m: string | null;
  capacity_l: number | null;
  service_interval: number | null;
  last_service_reading: number | null;
  last_serviced_on: string | null;
  inspection_expires_on: string | null;
  insurance_expires_on: string | null;
  out_of_service_at: string | null;
  out_of_service_note: string | null;
  in_app: boolean;
  notes: string | null;
  updated_at: string;
};

/** A machine with what the farm's records say about it right now. */
export type MachineSummary = Machine & {
  meter_unit: "h" | "km" | null;
  status: MachineStatus;
  service_left: number | null;
  in_use: {
    field_event_id: number;
    field_id: number;
    field_name: string;
    operator: string | null;
    since: string;
  } | null;
  partner_ids: number[];
  operator_ids: number[];
  season: {
    season_id: number | null;
    hours: string;
    operations: number;
    hectares: string;
  };
};

/** A machine a member drives in the app, from the moment they pick it until they hand it back. */
export type MachineShift = {
  id: number;
  farm_id: number;
  user_id: number;
  machine_id: number;
  implement_id: number | null;
  started_at: string;
  ended_at: string | null;
};

export type VisitState = "open" | "logged" | "ignored";

/** A stretch of the day on one machine, as the operator's phone recorded it. */
export type DayShift = {
  started_at: string;
  ended_at: string | null;
  machine_id: number | null;
  implement_id: number | null;
  label: string;
};

/** Time on one field, from first entry to last exit, detected by the operator's phone. */
export type DayVisit = {
  field_id: number;
  started_at: string;
  ended_at: string;
  /** Short exits to turn the machine, merged into the visit. */
  exits: number;
  outside_seconds: number;
  passed_through: boolean;
  state: VisitState;
  logged_as: string | null;
  event_id: number | null;
  planned: string | null;
};

export type RoutePoint = { lat: number; lng: number; at: string };

/** One operator's tracked day on a farm; `updated_at` is when the phone last synced it. */
export type OperatorDay = {
  id: number;
  farm_id: number;
  user_id: number;
  day: string;
  shifts: DayShift[];
  visits: DayVisit[];
  route: RoutePoint[];
  created_at: string;
  updated_at: string;
};

export type DayOverview = {
  day: string;
  operators: {
    user: { id: number; name: string };
    role: FarmRole;
    /** Shifts the server knows of, so a day still on the phone shows. */
    shifts: MachineShift[];
    day: OperatorDay | null;
  }[];
};

export type MachineService = {
  id: number;
  machine_id: number;
  performed_on: string;
  reading: number | null;
  notes: string | null;
  created_at: string;
};

export type InvitationSummary = {
  farm_name: string;
  name: string;
  email: string;
  role: FarmRole;
  web_access: boolean;
  app_access: boolean;
  expires_at: string;
  has_account: boolean;
};

type Page<T> = { data: T[]; last_page: number };

export type IssuedToken = {
  token: string;
  user: User;
};

export type FieldErrors = Record<string, string[]>;

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public errors: FieldErrors = {},
  ) {
    super(message);
  }

  firstError(): string {
    return Object.values(this.errors)[0]?.[0] ?? this.message;
  }
}

type Options = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  token?: string;
};

export async function api<T>(
  path: string,
  { method = "GET", body, token }: Options = {},
): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    throw new ApiError(
      0,
      "We couldn't reach FarmSolution. Check your connection and try again.",
    );
  }

  if (response.status === 204) return undefined as T;

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(
      response.status,
      data?.message ?? "Something went wrong. Try again in a moment.",
      data?.errors ?? {},
    );
  }

  return data as T;
}

export async function apiAll<T>(path: string, token: string): Promise<T[]> {
  const items: T[] = [];
  for (let page = 1; ; page++) {
    const result = await api<Page<T>>(`${path}?page=${page}`, { token });
    items.push(...result.data);
    if (page >= result.last_page) return items;
  }
}
