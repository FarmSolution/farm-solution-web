"use client";

import "./leaflet-global";
import "@geoman-io/leaflet-geoman-free";
import "@geoman-io/leaflet-geoman-free/dist/leaflet-geoman.css";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";

import type { Boundary } from "@/lib/api";

import { BASEMAPS } from "../basemaps";
import { fromPolygons, polygons, withoutRepeatedPoints } from "../geometry";
import type {
  BasemapId,
  DrawTool,
  FeatureId,
  MapController,
  MapFeature,
  MapLayer,
} from "../types";
import "./gis.css";

const ROMANIA: L.LatLngTuple = [45.95, 24.95];
const FIT_OPTIONS: L.FitBoundsOptions = { padding: [32, 32], maxZoom: 17 };

const DRAFT_STYLE: L.PathOptions = {
  color: "#FFFFFF",
  weight: 2.5,
  fillColor: "#8BAE79",
  fillOpacity: 0.3,
};

function featureStyle(
  layer: MapLayer,
  feature: MapFeature,
  selected: boolean,
): L.PathOptions {
  switch (layer.tone) {
    case "context":
      return {
        color: "#FFFFFF",
        weight: 1,
        opacity: 0.6,
        fillOpacity: 0.06,
        dashArray: "4 4",
      };
    case "proposed":
      return selected
        ? {
            color: "#FFFFFF",
            weight: 3,
            fillColor: "#5799D0",
            fillOpacity: 0.45,
            dashArray: undefined,
          }
        : {
            color: "#5799D0",
            weight: 2,
            fillColor: "#5799D0",
            fillOpacity: 0.22,
            dashArray: "6 4",
          };
    case "route":
      return {
        color: feature.color ?? "#5799D0",
        weight: 2.5,
        opacity: 0.95,
        lineJoin: "round",
        fill: false,
      };
    case "pin":
      return {};
    case "field": {
      const color = feature.color ?? "#E4E9ED";
      return selected
        ? { color: "#FFFFFF", weight: 3, fillColor: color, fillOpacity: 0.42 }
        : { color, weight: 1.5, fillColor: color, fillOpacity: 0.25 };
    }
  }
}

function pinIcon(feature: MapFeature, selected: boolean) {
  const badge = document.createElement("span");
  badge.style.background = feature.color ?? "#8D9AA6";
  badge.textContent = feature.badge ?? "";
  return L.divIcon({
    className: selected ? "gis-pin is-selected" : "gis-pin",
    html: badge.outerHTML,
    iconSize: [24, 24],
  });
}

type Rendered = { layer: MapLayer; feature: MapFeature; path: L.GeoJSON };

type EngineState = {
  map: L.Map;
  tiles: L.TileLayer | null;
  rendered: Map<FeatureId, Rendered>;
  overlays: L.LayerGroup;
  draft: L.FeatureGroup;
  track: (layer: L.Layer) => void;
  lastEmitted: Boundary | null | undefined;
  applyingTool: boolean;
  created: boolean;
  fittedKey: string | number | null | undefined;
};

export type LeafletEngineProps = {
  ariaLabel: string;
  basemap: BasemapId;
  layers: MapLayer[];
  labels: boolean;
  selectedId: FeatureId | null;
  onSelect?: (id: FeatureId) => void;
  draft?: {
    geometry: Boundary | null;
    change: (geometry: Boundary | null) => void;
  };
  tool: DrawTool;
  onToolChange: (tool: DrawTool) => void;
  fitKey?: string | number;
  onReady: (controller: MapController) => void;
};

/** The adapter between the declarative map props and Leaflet + Geoman. Nothing else imports Leaflet. */
export default function LeafletEngine(props: LeafletEngineProps) {
  const element = useRef<HTMLDivElement>(null);
  const latest = useRef(props);
  const state = useRef<EngineState | null>(null);

  useEffect(() => {
    latest.current = props;
  });

  useEffect(() => {
    const map = L.map(element.current!, {
      center: ROMANIA,
      zoom: 7,
      zoomControl: false,
    });
    L.control.zoom({ position: "bottomright" }).addTo(map);
    L.control.scale({ imperial: false, position: "bottomleft" }).addTo(map);
    const overlays = L.layerGroup().addTo(map);
    const draft = L.featureGroup().addTo(map);
    const s: EngineState = {
      map,
      tiles: null,
      rendered: new Map(),
      overlays,
      draft,
      track: () => {},
      lastEmitted: undefined,
      applyingTool: false,
      created: false,
      fittedKey: null,
    };
    state.current = s;

    const emit = () => {
      const parts = draft
        .getLayers()
        .filter(
          (layer): layer is L.Polygon =>
            layer instanceof L.Polygon && map.hasLayer(layer),
        )
        // Full precision: toGeoJSON() rounds to 6 decimals (~10 cm), which merges close APIA vertices.
        .flatMap((layer) =>
          polygons(layer.toGeoJSON(false).geometry as Boundary),
        );
      const geometry = fromPolygons(parts);
      s.lastEmitted = geometry;
      latest.current.draft?.change(geometry);
    };
    const track = (s.track = (layer: L.Layer) =>
      layer.on("pm:edit pm:dragend", emit));

    map.pm.setGlobalOptions({
      layerGroup: draft,
      pathOptions: DRAFT_STYLE,
      snappable: true,
      allowSelfIntersection: false,
    });
    map.on("pm:create", ({ layer }) => {
      s.created = true;
      track(layer);
      emit();
    });
    map.on("pm:drawend", () => {
      if (s.applyingTool) return;
      latest.current.onToolChange(s.created ? "edit" : "select");
      s.created = false;
    });
    map.on("pm:remove", ({ layer }) => {
      draft.removeLayer(layer);
      emit();
    });

    const bounds = (ids?: FeatureId[]) => {
      const result = L.latLngBounds([]);
      if (!ids && draft.getLayers().length > 0)
        result.extend(draft.getBounds());
      for (const { layer, path, feature } of s.rendered.values()) {
        if (ids ? ids.includes(feature.id) : layer.fit !== false)
          result.extend(path.getBounds());
      }
      return result;
    };
    latest.current.onReady({
      fitAll: () => {
        const b = bounds();
        if (b.isValid()) map.fitBounds(b, FIT_OPTIONS);
      },
      fitSelection: () => {
        const id = latest.current.selectedId;
        const b = id === null ? bounds() : bounds([id]);
        if (b.isValid()) map.fitBounds(b, FIT_OPTIONS);
      },
    });

    // Panels around the map open and close; Leaflet only measures its box on window resizes.
    const resize = new ResizeObserver(() => map.invalidateSize({ pan: false }));
    resize.observe(element.current!);

    return () => {
      resize.disconnect();
      map.remove();
      state.current = null;
    };
  }, []);

  const { basemap, layers, labels, selectedId, draft, tool, fitKey } = props;

  useEffect(() => {
    const s = state.current!;
    const base = BASEMAPS[basemap];
    s.tiles?.remove();
    s.tiles = L.tileLayer(base.url, {
      attribution: base.attribution,
      maxZoom: base.maxZoom,
    }).addTo(s.map);
    s.tiles.bringToBack();
  }, [basemap]);

  useEffect(() => {
    const s = state.current!;
    s.overlays.clearLayers();
    s.rendered.clear();
    for (const layer of layers) {
      for (const feature of layer.features) {
        const interactive =
          layer.tone !== "context" && Boolean(layer.interactive);
        const path = L.geoJSON(feature.geometry as GeoJSON.Geometry, {
          style: featureStyle(layer, feature, false),
          interactive: interactive || Boolean(feature.label),
          pmIgnore: true,
          pointToLayer: (_point: unknown, latlng: L.LatLng) =>
            L.marker(latlng, {
              icon: pinIcon(feature, false),
              interactive: interactive || Boolean(feature.label),
              keyboard: false,
              pmIgnore: true,
            } as L.MarkerOptions),
        } as L.GeoJSONOptions);
        if (layer.tone === "pin" || layer.tone === "route") {
          if (feature.label)
            path.bindTooltip(feature.label, {
              sticky: layer.tone === "route",
              direction: "top",
              offset: layer.tone === "pin" ? [0, -12] : [0, 0],
              className: "gis-hover",
            });
        } else if (feature.label && layer.tone !== "context") {
          path.bindTooltip(
            feature.label,
            labels
              ? { permanent: true, direction: "center", className: "gis-label" }
              : { sticky: true, className: "gis-hover" },
          );
        }
        if (interactive)
          path.on("click", () => latest.current.onSelect?.(feature.id));
        path.addTo(s.overlays);
        s.rendered.set(feature.id, { layer, feature, path });
      }
    }
  }, [layers, labels]);

  useEffect(() => {
    const s = state.current!;
    for (const { layer, feature, path } of s.rendered.values()) {
      const selected = feature.id === selectedId;
      if (layer.tone === "pin")
        path.eachLayer((marker) =>
          (marker as L.Marker).setIcon(pinIcon(feature, selected)),
        );
      else path.setStyle(featureStyle(layer, feature, selected));
      if (selected && layer.tone !== "pin") path.bringToFront();
    }
    const selected =
      selectedId === null ? undefined : s.rendered.get(selectedId);
    if (selected && !s.map.getBounds().contains(selected.path.getBounds())) {
      s.map.flyToBounds(selected.path.getBounds(), {
        ...FIT_OPTIONS,
        duration: 0.4,
      });
    }
  }, [layers, labels, selectedId]);

  const draftGeometry = draft?.geometry;
  useEffect(() => {
    const s = state.current!;
    if (draftGeometry === undefined || draftGeometry === s.lastEmitted) return;
    s.draft.clearLayers();
    for (const rings of draftGeometry ? polygons(draftGeometry) : []) {
      const polygon = L.polygon(
        L.GeoJSON.coordsToLatLngs(
          rings.map(withoutRepeatedPoints),
          1,
        ) as L.LatLng[][],
        DRAFT_STYLE,
      );
      s.draft.addLayer(polygon);
      s.track(polygon);
    }
    s.lastEmitted = draftGeometry;
    applyTool(s.map, latest.current.tool, s);
  }, [draftGeometry]);

  useEffect(() => {
    applyTool(state.current!.map, tool, state.current!);
  }, [tool]);

  const hasDraftGeometry = Boolean(draftGeometry);
  useEffect(() => {
    // Fit once when content first arrives, and again whenever the caller changes fitKey.
    const s = state.current!;
    if (s.fittedKey !== null && s.fittedKey === fitKey) return;
    const b = L.latLngBounds([]);
    if (s.draft.getLayers().length > 0) b.extend(s.draft.getBounds());
    else
      for (const { layer, path } of s.rendered.values())
        if (layer.fit !== false) b.extend(path.getBounds());
    if (!b.isValid()) return;
    s.map.fitBounds(b, FIT_OPTIONS);
    s.fittedKey = fitKey;
  }, [fitKey, layers, hasDraftGeometry]);

  return (
    <div
      ref={element}
      tabIndex={0}
      role="application"
      aria-label={props.ariaLabel}
      className="gis-map size-full"
    />
  );
}

function applyTool(map: L.Map, tool: DrawTool, s: EngineState) {
  s.applyingTool = true;
  map.pm.disableDraw();
  map.pm.disableGlobalEditMode();
  map.pm.disableGlobalDragMode();
  map.pm.disableGlobalRemovalMode();
  s.created = false;
  switch (tool) {
    case "polygon":
      map.pm.enableDraw("Polygon");
      break;
    case "rectangle":
      map.pm.enableDraw("Rectangle");
      break;
    case "edit":
      map.pm.enableGlobalEditMode();
      break;
    case "move":
      map.pm.enableGlobalDragMode();
      break;
    case "delete":
      map.pm.enableGlobalRemovalMode();
      break;
  }
  s.applyingTool = false;
}
