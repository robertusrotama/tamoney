export type GlassSurface = "bar" | "pill" | "segment" | "panel" | "sidebar" | "card";
export type GlassAppearance = "light" | "dark";

const MATERIAL = { bar: "thin", pill: "thin", segment: "thin", card: "regular", panel: "thick", sidebar: "thick" } as const;
// Surfaces whose size animates (panels grow out of their button, the sidebar changes width) keep the map cheap.
const QUALITY = { bar: "medium", pill: "medium", segment: "medium", card: "medium", panel: "low", sidebar: "low" } as const;

/** quick-liquid options for one kind of surface (the corner radius comes from the host, see GlassLens). */
export function glassConfig(surface: GlassSurface, appearance: GlassAppearance) {
  return { material: MATERIAL[surface], quality: QUALITY[surface], appearance, refractionMode: "svg" as const };
}
