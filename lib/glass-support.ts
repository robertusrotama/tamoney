export type GlassEnv = {
  cssSupports: (property: string, value: string) => boolean;
  /** A Chromium engine. Safari can parse url() in backdrop-filter without rendering it, so parsing alone isn't proof. */
  chromium: boolean;
  reducedTransparency: boolean;
};

/** Real refraction (SVG backdrop-filter) only where it renders, and never against the user's reduced-transparency setting. */
export function supportsRefraction(env: GlassEnv): boolean {
  return env.chromium && !env.reducedTransparency && env.cssSupports("backdrop-filter", "url(#a)");
}
