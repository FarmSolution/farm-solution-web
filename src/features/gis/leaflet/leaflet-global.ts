import L from "leaflet";

// Geoman reads Leaflet from `window.L`, which the bundled ESM build of Leaflet doesn't set.
// Import this module before "@geoman-io/leaflet-geoman-free".
(window as typeof window & { L: typeof L }).L = L;
