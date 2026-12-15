"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";

import { commitImport, type CropSummary } from "@/actions/fields";
import { formatHectares, MapView, type MapLayer } from "@/features/gis";
import type { Crop, Season, ShapefileImport } from "@/lib/api";
import {
  attributeText,
  placeholder,
  renderTemplate,
} from "@/lib/attribute-template";

import { SeasonPicker } from "./season-picker";
import type { WorkspaceField } from "./types";

// The coordinate systems the API can convert from (src/crs.rs in farm-solution-api).
const SUPPORTED_CRS = [
  { code: "EPSG:4326", label: "WGS 84 (GPS)" },
  { code: "EPSG:4258", label: "ETRS89" },
  { code: "EPSG:3857", label: "Web Mercator" },
  { code: "EPSG:32634", label: "UTM zone 34N" },
  { code: "EPSG:32633", label: "UTM zone 33N" },
  { code: "EPSG:23700", label: "HD72 / EOV" },
  { code: "EPSG:31700", label: "Stereo 70 (Romania)" },
];

// Mirrors the API's suggest_name candidates so the default matches what it would pick.
const NAME_HINTS = [
  "name",
  "nev",
  "név",
  "mezo",
  "mező",
  "field",
  "parcel",
  "block",
  "table",
  "id",
  "denumire",
  "nume",
  "tarla",
];
const CODE_HINTS = ["code", "cod", "bloc", "bf", "nr", "parcela", "id"];

type Upload =
  | { state: "idle" }
  | { state: "uploading"; progress: number }
  | { state: "failed"; message: string };

type CropMatch = {
  kind: "existing" | "new" | "unknown";
  name: string;
  code: string;
} | null;

export type ImportResult = { count: number; crops: CropSummary };

export function ImportDialog({
  farmId,
  fields,
  seasons,
  crops,
  onClose,
  onImported,
}: {
  farmId: number;
  fields: WorkspaceField[];
  seasons: Season[];
  crops: Crop[];
  onClose: () => void;
  onImported: (result: ImportResult) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [preview, setPreview] = useState<ShapefileImport | null>(null);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby="import-title"
      className="m-auto flex h-[min(820px,calc(100vh-32px))] w-[min(1180px,calc(100vw-32px))] max-w-none flex-col overflow-hidden rounded-xl border border-line bg-raised p-0 text-[13px] text-ink shadow-[0_24px_64px_rgba(26,32,38,0.28)] backdrop:bg-[rgba(26,32,38,0.45)]"
    >
      <header className="flex h-12 flex-none items-center gap-3 border-b border-line px-4">
        <h2 id="import-title" className="text-[15px] font-semibold">
          Import APIA parcels
        </h2>
        <ol
          className="flex items-center gap-2 text-xs text-ink-subtle"
          aria-label="Steps"
        >
          <Step
            n={1}
            label="Upload"
            active={!preview}
            done={Boolean(preview)}
          />
          <span aria-hidden="true">›</span>
          <Step n={2} label="Review and import" active={Boolean(preview)} />
        </ol>
        <span className="flex-1" />
        <button
          type="button"
          onClick={() => dialog.current?.close()}
          aria-label="Close"
          className="flex size-8 cursor-pointer items-center justify-center rounded-md text-ink-subtle hover:bg-neutral-soft hover:text-ink"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      </header>

      {preview ? (
        <ReviewStep
          farmId={farmId}
          preview={preview}
          fields={fields}
          seasons={seasons}
          crops={crops}
          onBack={() => setPreview(null)}
          onImported={(result) => {
            onImported(result);
            dialog.current?.close();
          }}
        />
      ) : (
        <UploadStep farmId={farmId} onPreview={setPreview} />
      )}
    </dialog>
  );
}

function Step({
  n,
  label,
  active,
  done,
}: {
  n: number;
  label: string;
  active: boolean;
  done?: boolean;
}) {
  return (
    <li
      aria-current={active ? "step" : undefined}
      className={`flex items-center gap-1.5 ${active ? "font-medium text-ink" : ""}`}
    >
      <span
        className={`flex size-5 items-center justify-center rounded-full text-[11px] font-semibold ${
          active
            ? "bg-accent text-on-accent"
            : done
              ? "bg-accent-soft text-accent-soft-ink"
              : "border border-line-strong"
        }`}
      >
        {done ? "✓" : n}
      </span>
      {label}
    </li>
  );
}

function UploadStep({
  farmId,
  onPreview,
}: {
  farmId: number;
  onPreview: (preview: ShapefileImport) => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [crs, setCrs] = useState("");
  const [dragging, setDragging] = useState(false);
  const [upload, setUpload] = useState<Upload>({ state: "idle" });
  const input = useRef<HTMLInputElement>(null);

  const pick = (picked: File | undefined) => {
    if (!picked) return;
    setFile(picked);
    setUpload(
      picked.name.toLowerCase().endsWith(".zip")
        ? { state: "idle" }
        : {
            state: "failed",
            message:
              "Choose a .zip containing the .shp, .shx, .dbf and .prj files.",
          },
    );
  };

  const submit = () => {
    if (!file) return;
    const body = new FormData();
    body.append("archive", file);
    if (crs) body.append("source_epsg", crs);

    // XMLHttpRequest rather than fetch, for upload progress on large archives.
    const request = new XMLHttpRequest();
    request.open("POST", `/api/farms/${farmId}/shapefile-imports`);
    request.responseType = "json";
    request.upload.onprogress = (event) =>
      event.lengthComputable &&
      setUpload({ state: "uploading", progress: event.loaded / event.total });
    request.onload = () => {
      const data = request.response;
      if (request.status === 201) return onPreview(data as ShapefileImport);
      const message =
        (data?.errors &&
          Object.values(data.errors as Record<string, string[]>)[0]?.[0]) ??
        data?.message ??
        "The file couldn't be read. Try again.";
      setUpload({ state: "failed", message });
    };
    request.onerror = () =>
      setUpload({
        state: "failed",
        message:
          "The upload was interrupted. Check your connection and try again.",
      });
    setUpload({ state: "uploading", progress: 0 });
    request.send(body);
  };

  const uploading = upload.state === "uploading";

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      className="flex min-h-0 flex-1 flex-col"
    >
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-5 overflow-y-auto p-6">
        <div className="w-full max-w-[560px]">
          <p className="text-ink-muted">
            Upload the parcels shapefile exported from APIA or your GIS, zipped
            with its .shp, .shx, .dbf and .prj files. You review every parcel on
            the map before anything is saved.
          </p>
        </div>

        <label
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            pick(event.dataTransfer.files[0]);
          }}
          className={`flex w-full max-w-[560px] cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors has-[:focus-visible]:border-focus ${
            dragging
              ? "border-accent bg-accent-soft"
              : "border-line-strong bg-head hover:bg-hover"
          }`}
        >
          <svg
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="text-ink-subtle"
            aria-hidden="true"
          >
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" />
          </svg>
          {file ? (
            <>
              <span className="font-medium">{file.name}</span>
              <span className="text-xs text-ink-subtle">
                {(file.size / 1024 / 1024).toFixed(2)} MB · click or drop to
                replace
              </span>
            </>
          ) : (
            <>
              <span className="font-medium">
                Drop a zipped shapefile here, or click to choose
              </span>
              <span className="text-xs text-ink-subtle">.zip up to 50 MB</span>
            </>
          )}
          <input
            ref={input}
            type="file"
            accept=".zip,application/zip"
            onChange={(event) => pick(event.target.files?.[0])}
            className="sr-only"
          />
        </label>

        <label className="flex w-full max-w-[560px] flex-col gap-1.5">
          <span className="text-[12.5px] font-medium text-ink-muted">
            Coordinate system
          </span>
          <select
            value={crs}
            onChange={(event) => setCrs(event.target.value)}
            className="h-9 rounded-md border border-line bg-raised px-2.5 focus:border-focus focus:outline-none"
          >
            <option value="">Read from the .prj file (recommended)</option>
            {SUPPORTED_CRS.map(({ code, label }) => (
              <option key={code} value={code}>
                {code} · {label}
              </option>
            ))}
          </select>
          <span className="text-xs text-ink-subtle">
            Only needed when the zip has no .prj file, or it isn&apos;t
            recognised.
          </span>
        </label>

        {upload.state === "failed" && (
          <p
            role="alert"
            className="flex w-full max-w-[560px] gap-2 rounded-md border border-danger-line bg-danger-bg px-3 py-2.5 text-[12.5px] text-danger-ink"
          >
            <WarningIcon />
            <span className="min-w-0 break-words">{upload.message}</span>
          </p>
        )}
        {uploading && (
          <div className="w-full max-w-[560px]" role="status">
            <div className="h-1.5 overflow-hidden rounded-full bg-track">
              <div
                className="h-full bg-accent transition-[width]"
                style={{ width: `${Math.round(upload.progress * 100)}%` }}
              />
            </div>
            <p className="mt-1.5 text-xs text-ink-subtle">
              {upload.progress < 1
                ? `Uploading… ${Math.round(upload.progress * 100)}%`
                : "Reading parcels…"}
            </p>
          </div>
        )}
      </div>

      <footer className="flex flex-none items-center justify-end gap-2 border-t border-line px-4 py-3">
        <button
          type="submit"
          disabled={
            !file || uploading || !file.name.toLowerCase().endsWith(".zip")
          }
          className="h-8 cursor-pointer rounded-md bg-accent px-3 text-[12.5px] font-semibold text-on-accent hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          {uploading ? "Uploading…" : "Upload and preview"}
        </button>
      </footer>
    </form>
  );
}

function ReviewStep({
  farmId,
  preview,
  fields,
  seasons,
  crops,
  onBack,
  onImported,
}: {
  farmId: number;
  preview: ShapefileImport;
  fields: WorkspaceField[];
  seasons: Season[];
  crops: Crop[];
  onBack: () => void;
  onImported: (result: ImportResult) => void;
}) {
  const attributes = useMemo(() => attributeNames(preview), [preview]);
  const [cropCodeAttribute, setCropCodeAttribute] = useState(
    () => guess(attributes, ["crop_code"]) ?? "",
  );
  const [cropNameAttribute, setCropNameAttribute] = useState(
    () => guess(attributes, ["crop_name"]) ?? "",
  );
  const [createMissingCrops, setCreateMissingCrops] = useState(false);
  const [seasonId, setSeasonId] = useState<number | null>(
    () =>
      (seasons.find((season) => season.status === "active") ?? latest(seasons))
        ?.id ?? null,
  );
  const cropsByCode = useMemo(
    () =>
      new Map(
        crops
          .filter((crop) => crop.code?.trim())
          .map((crop) => [crop.code!.trim().toLowerCase(), crop]),
      ),
    [crops],
  );
  const parcelTemplate = useMemo(
    () => defaultParcelTemplate(attributes),
    [attributes],
  );
  const [nameTemplate, setNameTemplate] = useState(() => {
    if (parcelTemplate) return parcelTemplate;
    const attribute = guess(attributes, NAME_HINTS) ?? attributes[0];
    return attribute ? placeholder(attribute) : "";
  });
  const [codeTemplate, setCodeTemplate] = useState(() => {
    if (parcelTemplate) return parcelTemplate;
    const attribute = guess(
      attributes.filter((a) => placeholder(a) !== nameTemplate),
      CODE_HINTS,
    );
    return attribute ? placeholder(attribute) : "";
  });
  const [selected, setSelected] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const existingNames = useMemo(
    () => new Set(fields.map((field) => field.name.toLowerCase())),
    [fields],
  );
  const rows = useMemo(
    () =>
      preview.features.map((feature, index) => {
        const name =
          renderTemplate(feature.attributes, nameTemplate) ??
          feature.suggested_name;
        const cropCode = cropCodeAttribute
          ? attributeText(feature.attributes, cropCodeAttribute)
          : null;
        let crop: CropMatch = null;
        if (cropCode) {
          const existing = cropsByCode.get(cropCode.toLowerCase());
          if (existing)
            crop = { kind: "existing", name: existing.name, code: cropCode };
          else if (createMissingCrops)
            crop = {
              kind: "new",
              name:
                (cropNameAttribute &&
                  attributeText(feature.attributes, cropNameAttribute)) ||
                cropCode,
              code: cropCode,
            };
          else crop = { kind: "unknown", name: cropCode, code: cropCode };
        }
        return {
          index,
          name,
          code: renderTemplate(feature.attributes, codeTemplate),
          crop,
          area: Number(feature.area_hectares),
          duplicate: existingNames.has(name.toLowerCase()),
        };
      }),
    [
      preview,
      nameTemplate,
      codeTemplate,
      existingNames,
      cropCodeAttribute,
      cropNameAttribute,
      createMissingCrops,
      cropsByCode,
    ],
  );
  const totalArea = rows.reduce((sum, row) => sum + row.area, 0);
  const duplicates = rows.filter((row) => row.duplicate).length;
  const withCrop = rows.filter((row) => row.crop);
  const matchingCrops = withCrop.length > 0;
  const matched = withCrop.filter(
    (row) => row.crop?.kind === "existing",
  ).length;
  const newCrops = new Set(
    withCrop
      .filter((row) => row.crop?.kind === "new")
      .map((row) => row.crop!.code.toLowerCase()),
  );
  const unknownCodes = [
    ...new Set(
      withCrop
        .filter((row) => row.crop?.kind === "unknown")
        .map((row) => row.crop!.code),
    ),
  ];
  const assignsCrops = matchingCrops && seasonId !== null;

  const layers: MapLayer[] = useMemo(
    () => [
      {
        id: "existing",
        label: "Existing fields",
        tone: "context",
        fit: false,
        features: fields.map((field) => ({
          id: `field-${field.id}`,
          geometry: field.boundary,
          label: field.name,
        })),
      },
      {
        id: "import",
        label: "Parcels to import",
        tone: "proposed",
        interactive: true,
        features: rows.map((row) => ({
          id: row.index,
          geometry: preview.features[row.index].boundary,
          label: row.name,
        })),
      },
    ],
    [fields, rows, preview],
  );

  const confirm = () =>
    startTransition(async () => {
      setMessage(null);
      const result = await commitImport(farmId, preview.id, {
        nameTemplate: nameTemplate.trim() || null,
        codeTemplate: codeTemplate.trim() || null,
        // Without a season there is nothing to plant the crops in, so the fields import without them.
        cropCodeAttribute: assignsCrops ? cropCodeAttribute : null,
        cropNameAttribute: cropNameAttribute || null,
        createMissingCrops,
        seasonId: assignsCrops ? seasonId : null,
      });
      if (result.ok) onImported({ count: result.count, crops: result.crops });
      else setMessage(result.message);
    });

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        {/* One scroll area for settings and parcels, so opening Advanced settings can't push the list out of reach. */}
        <section
          aria-label="Parcels"
          className="flex min-h-0 flex-col overflow-y-auto border-line max-md:max-h-[55%] md:w-[440px] md:flex-none md:border-r"
        >
          <div className="flex flex-none flex-col gap-3 border-b border-line p-4">
            <p className="text-ink-muted">
              <span className="font-medium text-ink">
                {preview.original_filename}
              </span>{" "}
              · {preview.feature_count}{" "}
              {preview.feature_count === 1 ? "parcel" : "parcels"} ·{" "}
              {formatHectares(totalArea)} ha ·{" "}
              <span className="font-mono text-[11.5px]">
                {preview.source_crs} → {preview.target_crs}
              </span>
            </p>

            {attributes.length > 0 && (
              <>
                <TemplateInput
                  label="Field name"
                  value={nameTemplate}
                  onChange={setNameTemplate}
                  attributes={attributes}
                />
                <TemplateInput
                  label="Code"
                  value={codeTemplate}
                  onChange={setCodeTemplate}
                  attributes={attributes}
                  optional
                />
                <p className="text-xs text-ink-subtle">
                  Combine properties with any text, e.g.{" "}
                  <span className="font-mono">{"{BLOC} · {PARCELA}"}</span>. All{" "}
                  {attributes.length} properties are also saved on each field as
                  metadata.
                </p>

                <details className="group rounded-md border border-line">
                  <summary className="flex h-8 cursor-pointer list-none items-center gap-1.5 px-2.5 text-[12.5px] font-medium text-ink-muted hover:text-ink [&::-webkit-details-marker]:hidden">
                    <svg
                      width="12"
                      height="12"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                      className="transition-transform group-open:rotate-90"
                    >
                      <path d="m9 6 6 6-6 6" />
                    </svg>
                    Advanced settings
                    <span className="ml-auto truncate font-normal text-ink-subtle">
                      {!matchingCrops
                        ? "Crops not matched"
                        : !assignsCrops
                          ? "Crops skipped: no season"
                          : `Crops: ${matched} matched${newCrops.size ? `, ${newCrops.size} new` : ""}${unknownCodes.length ? `, ${unknownCodes.length} unknown` : ""}`}
                    </span>
                  </summary>
                  <div className="flex flex-col gap-3 border-t border-line p-3">
                    <AttributeSelect
                      label="Crop code property"
                      hint="Matched against the code of your farm's crops, ignoring case."
                      value={cropCodeAttribute}
                      onChange={setCropCodeAttribute}
                      attributes={attributes}
                      none="Don't match crops"
                    />
                    {cropCodeAttribute && (
                      <>
                        <SeasonPicker
                          farmId={farmId}
                          seasons={seasons}
                          value={seasonId}
                          onChange={setSeasonId}
                        />
                        <label className="flex items-start gap-2 text-[12.5px]">
                          <input
                            type="checkbox"
                            checked={createMissingCrops}
                            onChange={(event) =>
                              setCreateMissingCrops(event.target.checked)
                            }
                            className="mt-0.5 accent-[var(--color-accent)]"
                          />
                          <span>
                            Create crops for unknown codes
                            <span className="block text-xs text-ink-subtle">
                              Added as category &quot;other&quot; measured in
                              tonnes; you can change both later.
                            </span>
                          </span>
                        </label>
                        {createMissingCrops && (
                          <AttributeSelect
                            label="Crop name property"
                            hint="Names the new crops. Without one, the code is used as the name."
                            value={cropNameAttribute}
                            onChange={setCropNameAttribute}
                            attributes={attributes}
                            none="Use the code as the name"
                          />
                        )}
                      </>
                    )}
                  </div>
                </details>
              </>
            )}

            {(preview.warnings.length > 0 || duplicates > 0) && (
              <ul className="flex flex-col gap-1.5 rounded-md border border-warning-line bg-warning-soft px-3 py-2 text-[12.5px] text-warning-ink">
                {duplicates > 0 && (
                  <li className="flex gap-2">
                    <WarningIcon />
                    <span>
                      <strong className="font-semibold">Check names:</strong>{" "}
                      {duplicates}{" "}
                      {duplicates === 1
                        ? "parcel has the same name as"
                        : "parcels have the same names as"}{" "}
                      existing fields. They are added as new fields, not merged.
                    </span>
                  </li>
                )}
                {preview.warnings.map((warning) => (
                  <li key={warning} className="flex gap-2">
                    <WarningIcon />
                    <span>
                      <strong className="font-semibold">Warning:</strong>{" "}
                      {warning}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {assignsCrops && unknownCodes.length > 0 && (
              <p className="flex gap-2 rounded-md border border-line bg-head px-3 py-2 text-[12.5px] text-ink-muted">
                <WarningIcon />
                <span>
                  No crop has the {unknownCodes.length === 1 ? "code" : "codes"}{" "}
                  <span className="font-mono text-[11.5px]">
                    {unknownCodes.slice(0, 6).join(", ")}
                  </span>
                  {unknownCodes.length > 6 &&
                    ` and ${unknownCodes.length - 6} more`}
                  . Those fields are imported without a crop, or turn on
                  creating crops in Advanced settings.
                </span>
              </p>
            )}
          </div>

          <div className="flex-none">
            <table className="w-full border-separate border-spacing-0 text-[12.5px]">
              <thead className="sticky top-0 z-10">
                <tr className="[&>th]:h-8 [&>th]:border-b [&>th]:border-line [&>th]:bg-head [&>th]:px-2.5 [&>th]:text-left [&>th]:text-[11.5px] [&>th]:font-medium [&>th]:text-ink-subtle">
                  <th scope="col">Name</th>
                  <th scope="col">Code</th>
                  {assignsCrops && <th scope="col">Crop</th>}
                  <th scope="col" className="!text-right">
                    Area (ha)
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const active = row.index === selected;
                  const cell = `h-[34px] border-b border-line-soft px-2.5 ${active ? "bg-selected" : ""}`;
                  return (
                    <tr
                      key={row.index}
                      onClick={() => setSelected(row.index)}
                      className="cursor-pointer hover:[&>td]:bg-hover"
                    >
                      <td className={cell}>
                        <button
                          type="button"
                          aria-current={active || undefined}
                          onClick={(event) => {
                            event.stopPropagation();
                            setSelected(row.index);
                          }}
                          className="flex cursor-pointer items-center gap-1.5 text-left font-medium"
                        >
                          {row.name}
                          {row.duplicate && (
                            <span className="inline-flex h-[18px] items-center gap-1 rounded bg-warning-soft px-1.5 text-[11px] font-medium text-warning-ink">
                              <WarningIcon size={10} />
                              Name in use
                            </span>
                          )}
                        </button>
                      </td>
                      <td
                        className={`${cell} font-mono text-[11.5px] text-ink-muted`}
                      >
                        {row.code ?? "—"}
                      </td>
                      {assignsCrops && (
                        <td className={cell}>
                          <CropCell crop={row.crop} />
                        </td>
                      )}
                      <td className={`${cell} text-right tabular-nums`}>
                        {formatHectares(row.area)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <div className="min-h-[320px] flex-1">
          <MapView
            ariaLabel="Import preview map"
            layers={layers}
            selectedId={selected}
            onSelect={(id) => setSelected(Number(id))}
            fitKey={preview.id}
          />
        </div>
      </div>

      <footer className="flex flex-none items-center gap-2 border-t border-line px-4 py-3">
        <button
          type="button"
          onClick={onBack}
          disabled={pending}
          className="h-8 cursor-pointer rounded-md border border-line-strong bg-raised px-3 text-[12.5px] font-medium hover:bg-hover"
        >
          Choose another file
        </button>
        <span
          className="min-w-0 flex-1 text-right text-[12.5px] text-danger-ink"
          role="alert"
        >
          {message}
        </span>
        <button
          type="button"
          onClick={confirm}
          disabled={pending || rows.length === 0}
          className="h-8 cursor-pointer rounded-md bg-accent px-3 text-[12.5px] font-semibold text-on-accent hover:bg-accent-hover disabled:opacity-50"
        >
          {pending
            ? "Importing…"
            : `Import ${rows.length} ${rows.length === 1 ? "field" : "fields"}`}
        </button>
      </footer>
    </div>
  );
}

function TemplateInput({
  label,
  value,
  onChange,
  attributes,
  optional,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  attributes: string[];
  optional?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const id = useId();

  const insert = (attribute: string) => {
    const element = input.current!;
    const start = element.selectionStart ?? value.length;
    const end = element.selectionEnd ?? value.length;
    const before = value.slice(0, start);
    // Separate from a placeholder that sits right before the cursor, so "{A}{B}" doesn't run together.
    const token = (before.endsWith("}") ? " " : "") + placeholder(attribute);
    onChange(before + token + value.slice(end));
    requestAnimationFrame(() => {
      element.focus();
      element.setSelectionRange(start + token.length, start + token.length);
    });
  };

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[12.5px] font-medium text-ink-muted">
        {label}
        {optional && (
          <span className="font-normal text-ink-subtle"> · optional</span>
        )}
      </label>
      <div className="flex gap-1.5">
        <input
          ref={input}
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={
            optional
              ? "Leave empty for no code"
              : "Empty: use each parcel's suggested name"
          }
          spellCheck={false}
          className="h-8 min-w-0 flex-1 rounded-md border border-line bg-raised px-2 font-mono text-[12px] focus:border-focus focus:outline-none"
        />
        {value && (
          <button
            type="button"
            onClick={() => onChange("")}
            aria-label={`Clear ${label.toLowerCase()}`}
            className="h-8 cursor-pointer rounded-md px-2 text-xs text-ink-subtle hover:bg-neutral-soft hover:text-ink"
          >
            Clear
          </button>
        )}
      </div>
      <div
        role="group"
        aria-label={`Insert a property into ${label.toLowerCase()}`}
        className="flex max-h-[52px] flex-wrap gap-1 overflow-y-auto"
      >
        {attributes.map((attribute) => (
          <button
            key={attribute}
            type="button"
            onClick={() => insert(attribute)}
            className="h-[22px] cursor-pointer rounded border border-line bg-head px-1.5 font-mono text-[11px] text-ink-muted hover:border-line-strong hover:text-ink"
          >
            + {attribute}
          </button>
        ))}
      </div>
    </div>
  );
}

function AttributeSelect({
  label,
  hint,
  value,
  onChange,
  attributes,
  none,
}: {
  label: string;
  hint: string;
  value: string;
  onChange: (value: string) => void;
  attributes: string[];
  none: string;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[12.5px] font-medium text-ink-muted">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-8 rounded-md border border-line bg-raised px-2 font-mono text-[12px] focus:border-focus focus:outline-none"
      >
        <option value="">{none}</option>
        {attributes.map((attribute) => (
          <option key={attribute} value={attribute}>
            {attribute}
          </option>
        ))}
      </select>
      <span className="text-xs text-ink-subtle">{hint}</span>
    </label>
  );
}

function CropCell({ crop }: { crop: CropMatch }) {
  if (!crop) return <span className="text-ink-subtle">—</span>;
  if (crop.kind === "existing") return <span>{crop.name}</span>;
  if (crop.kind === "new")
    return (
      <span className="flex items-center gap-1.5">
        <span className="inline-flex h-[18px] items-center rounded bg-accent-soft px-1.5 text-[11px] font-medium text-accent-soft-ink">
          New
        </span>
        {crop.name}
      </span>
    );
  return (
    <span
      className="flex items-center gap-1.5 text-ink-subtle"
      title="No crop on this farm has this code"
    >
      <span className="font-mono text-[11.5px]">{crop.code}</span>
      <span className="inline-flex h-[18px] items-center rounded bg-neutral-soft px-1.5 text-[11px] font-medium text-neutral-ink">
        Unknown
      </span>
    </span>
  );
}

function latest(seasons: Season[]) {
  return seasons.toSorted((a, b) => b.starts_on.localeCompare(a.starts_on))[0];
}

function WarningIcon({ size = 14 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="mt-px flex-none"
    >
      <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01" />
    </svg>
  );
}

function attributeNames(preview: ShapefileImport) {
  const names = new Set<string>();
  for (const feature of preview.features)
    for (const key of Object.keys(feature.attributes ?? {})) names.add(key);
  return [...names];
}

// APIA exports identify a parcel by PARCEL_NR and CROP_NR together.
const PARCEL_TEMPLATE = ["parcel_nr", "crop_nr"];

function defaultParcelTemplate(attributes: string[]) {
  return PARCEL_TEMPLATE.map((hint) => guess(attributes, [hint]))
    .filter((attribute) => attribute !== undefined)
    .map(placeholder)
    .join("");
}

function guess(attributes: string[], hints: string[]) {
  for (const hint of hints) {
    const match = attributes.find(
      (attribute) => attribute.toLowerCase() === hint,
    );
    if (match) return match;
  }
  return undefined;
}
