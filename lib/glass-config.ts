export type GlassSurface = "bar" | "pill" | "segment" | "panel" | "sidebar" | "card";
export type GlassAppearance = "light" | "dark";

const MATERIAL = { bar: "thin", pill: "thin", segment: "thin", card: "regular", panel: "thick", sidebar: "thick" } as const;
// Surfaces whose size animates (panels grow out of their button, the sidebar changes width) keep the map cheap.
const QUALITY = { bar: "medium", pill: "medium", segment: "medium", card: "medium", panel: "low", sidebar: "low" } as const;
// Big, text-heavy surfaces keep the body of the old `.glass-thick` (same colours as --c-glass-thick), a little thinner
// so the refraction still shows: a dialog sits on a dimmed scrim, and without a body tint it reads as dark grey.
const BODY = { light: "250, 250, 252", dark: "36, 36, 38" } as const;
const BODY_OPACITY = 0.8;

/** quick-liquid options for one kind of surface (the corner radius comes from the host, see GlassLens). */
export function glassConfig(surface: GlassSurface, appearance: GlassAppearance) {
  const base = { material: MATERIAL[surface], quality: QUALITY[surface], appearance, refractionMode: "svg" as const };
  if (surface === "panel" || surface === "sidebar") return { ...base, tint: BODY[appearance], tintOpacity: BODY_OPACITY };
  if (surface === "segment") return { ...base, elevation: 0 }; // tab bars sit flat: no drop shadow under them
  return base;
}
