// Custom shapes for water.rising-stream-dome: a translucent water dome swelling as a rising stream feeds it,
// and the water body climbing inside with a wavy surface, current bands and glints.
// Geometry: the dome sits inside its quad with a 10% margin on every side. nx = uv.x / 0.9 and
// ny = (uv.y + 0.9) / 1.8 are the dome's unit hemisphere coordinates (r = length(vec2(nx, ny)) <= 1, ny >= 0 above
// the ground). The margin keeps the drawn dome off the quad's own border, so nothing is clipped at its edge.
import { defineShape } from '../core/define.ts';

const RSD_HELPERS = `
float rsdSurf(float nx, float level, float sh, float t) {
  float lv = clamp(level, 0.0, 1.0);
  float amp = 0.022 * sin(6.0 * nx + sh + t * 2.6) * (0.35 + 0.65 * lv)
            + 0.012 * sin(11.0 * nx - t * 4.0 + 1.3);
  amp *= smoothstep(0.02, 0.25, lv);
  return clamp(lv + amp, 0.0, 1.02);
}
`;

/** The clear dome shell: curving sheen, flowing bands, a rim line and a crown that brightens as water fills it. */
export const waterDomeShell = defineShape({
  name: 'water-rising-dome-shell',
  about:
    'A water dome shell with curving sheen highlights, flowing bands and a bright rim: c0 body, c1 upper water and rim, c2 glints and crown.',
  params: {
    /** 1 in flat styles (solid body, cut above the water surface), 0 in soft styles (translucent body with a halo). */
    flat: 0,
    /** Fill level 0..1; lights the crown and cuts the flat body above the rising surface. */
    fill: 0.8,
    /** Size and strength of the curved highlight arcs and glints. */
    sheen: 1,
    /** Per-play phase offset 0..1 so the bands and highlights fall differently on each play. */
    shift: 0,
  },
  glsl: `${RSD_HELPERS}
vec4 shape(vec2 uv) {
  float nx = uv.x / 0.9;
  float ny = (uv.y + 0.9) / 1.8;
  float above = step(0.0, ny);
  float r = length(vec2(nx, ny));
  float d = (r - 1.0) * 0.75;
  float S = clamp(p_flat, 0.0, 1.0);
  float sh = p_shift * 6.2831853;
  float lv = clamp(p_fill, 0.0, 1.0);
  float shn = clamp(p_sheen, 0.25, 2.0);
  float surf = rsdSurf(nx, lv, sh, T);

  float cover = fillw(d, 0.42) * above;
  // In flat styles the shell shows only above the water surface; the water layer fills below it.
  float mask = mix(1.0, step(surf + 0.002, ny), S);
  float body = cover * mask;

  float flow = 0.5 + 0.5 * sin(6.0 * ny - 4.5 * nx + 2.2 * sin(3.2 * nx + T * 1.5 + sh) + sh);
  float band = smoothstep(0.56, 0.94, flow);
  float rim = pow(clamp(r, 0.0, 1.0), 6.0);
  float rimBand = fillw(abs(r - 0.90) - 0.052, 0.28);
  float crown = smoothstep(0.55, 1.0, lv) * smoothstep(0.42, 0.95, ny);

  float ha = atan(ny, nx + 0.00001);
  float h1 = length(vec2((ha - 2.10) * 0.17, r - 0.72)) - 0.052 * shn;
  float h2 = length(vec2((ha - 2.30) * 0.16, r - 0.84)) - 0.020 * shn;
  float h3 = length(vec2((ha - 0.60) * 0.22, r - 0.68)) - 0.030 * shn;
  float gleam = fillw(min(min(h1, h2), h3), 0.10);
  float rimLine = stroke(d + 0.075, max(0.011, 0.55 * PIXEL));

  vec3 bodyCol = mix(c0, c1, smoothstep(0.0, 1.0, ny * 0.75 + r * 0.30));
  bodyCol = mix(bodyCol, c1, band * (0.30 + 0.24 * S));
  bodyCol = mix(bodyCol, c2, clamp(gleam * 0.95 + crown * 0.34 + band * 0.20 * S, 0.0, 1.0));
  bodyCol = mix(bodyCol, mix(c1, c2, 0.4), rim * 0.45);
  bodyCol = mix(bodyCol, c1, rimBand * (0.38 + 0.34 * S));
  bodyCol = mix(bodyCol, mix(c1, c2, 0.55), rimLine * 0.6);

  float softA = 0.12 + 0.26 * rim + 0.06 * band + 0.40 * gleam + 0.14 * crown + 0.22 * rimBand;
  float extra = max(max(rimBand * S, rimLine * 0.62), gleam * 0.85);
  float alpha = max(mix(softA, 1.0, S) * body, extra * cover);
  return vec4(inked(bodyCol, d), clamp(alpha, 0.0, 1.0));
}`,
});

/** The water body rising inside the dome with a wavy surface, deep floor, current bands and bright meniscus. */
export const waterDomeFill = defineShape({
  name: 'water-rising-dome-fill',
  about:
    'Water climbing inside a dome: c0 shallow body, c1 deep body, c2 surface meniscus and glints, with a wavy surface at level 0..1.',
  params: {
    /** Water surface height as a fraction of the dome height, 0..1. */
    level: 0,
    /** 1 in flat styles (solid body), 0 in soft styles (slightly translucent). */
    flat: 0,
    /** Size and strength of the surface glints. */
    sheen: 1,
    /** Per-play phase offset 0..1 so the currents and glints fall differently on each play. */
    shift: 0,
  },
  glsl: `${RSD_HELPERS}
vec4 shape(vec2 uv) {
  float nx = uv.x / 0.9;
  float ny = (uv.y + 0.9) / 1.8;
  float above = step(0.0, ny);
  float r = length(vec2(nx, ny));
  float S = clamp(p_flat, 0.0, 1.0);
  float sh = p_shift * 6.2831853;
  float lv = clamp(p_level, 0.0, 1.0);
  float shn = clamp(p_sheen, 0.25, 2.0);
  float surf = rsdSurf(nx, lv, sh, T);

  float dC = (r - 1.0) * 0.75;
  float dS = (ny - surf) * 1.6;
  float d = max(dC, dS);
  float on = step(0.004, lv);
  float inside = fillw(d, 0.42) * on * above;

  float depth = clamp(1.0 - ny / max(surf, 0.06), 0.0, 1.0);
  float cur = 0.5 + 0.5 * sin(8.0 * nx + 6.5 * ny - T * 2.3 + sh + 2.0 * sin(3.0 * ny + T * 1.4 + sh));
  float band = smoothstep(0.64, 0.95, cur);
  float below = (1.0 - smoothstep(0.0, 0.16, surf - ny));

  vec3 col = mix(c0, c1, smoothstep(0.0, 1.0, depth * 0.9 + 0.08));
  col = mix(col, mix(c0, c2, 0.55), band * (0.24 + 0.26 * S));
  col = mix(col, mix(c0, c2, 0.5), below * 0.35);
  float men = stroke(dS, max(0.017, 0.6 * PIXEL)) * on;
  col = mix(col, c2, clamp(men * 0.92, 0.0, 1.0));

  float glintMask = smoothstep(0.35, 0.75, 0.5 + 0.5 * sin(7.0 * nx + T * 2.2 + sh)) * smoothstep(0.3, 0.8, shn);
  float glint = stroke(dS + 0.075, max(0.008, 0.012 * shn)) * glintMask;
  col = mix(col, c2, clamp(glint * 0.7, 0.0, 1.0));

  float softA = 0.70 + 0.16 * depth + 0.14 * men + 0.08 * band;
  float alpha = mix(clamp(softA, 0.0, 1.0), 1.0, S) * inside;
  return vec4(inked(col, d), clamp(alpha, 0.0, 1.0));
}`,
});
