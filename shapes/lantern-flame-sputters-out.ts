import { defineShape } from '../core/define.ts';

/**
 * A small upright wick flame for a lantern: a hot foot, a teardrop body that leans and wavers in a draft, and an
 * open tip. Everything stays well inside its own quad, so the quad edge never cuts the flame. `width` narrows the
 * body as the fuel runs low, `sway` widens its waver and `lean` bends it sideways.
 */
export const sputterFlame = defineShape({
  name: 'lantern-flame',
  about: 'A small upright wick flame that wavers, leans and narrows as it gutters out.',
  params: { width: 0.42, sway: 0.55, lean: 0.12 },
  glsl: `vec4 shape(vec2 uv) {
  // Shrink the whole flame inside a box so nothing touches the quad border.
  float box = max(max(abs(uv.x) - 0.92, abs(uv.y) - 0.86), 0.0) + 0.016;
  float t = clamp((uv.y + 0.78) / 1.42, 0.0, 1.0);
  float cycle = 6.2831853 * T;
  float wob = 0.62 * sin(cycle * 1.35 + SEED * 6.2831853 - 6.4 * t)
            + 0.38 * sin(cycle * 2.35 + SEED * 10.7 - 10.6 * t);
  float breath = 1.0 + 0.14 * sin(cycle * 2.1 + SEED * 14.4 - 3.6 * t) * clamp(p_sway * 1.4, 0.0, 1.0);
  float cx = p_lean * t * (0.3 + 0.7 * t) + p_sway * t * t * wob * 0.18;
  float prof = pow(max(t, 0.0), 0.42) * pow(max(0.0, 1.0 - t), 0.82) * 2.35;
  float n = fbm(vec2(uv.x * 2.6 + 13.1 * SEED, t * 2.5 - T * 0.5));
  float body = p_width * prof * breath * (1.0 + 0.26 * (n - 0.47));
  float dx = abs(uv.x - cx);
  float d = dx - body + (n - 0.47) * (0.05 + 0.2 * t);
  d = max(d, max(-(uv.y + 0.76), uv.y - (0.58 + 0.08 * n)));
  d = max(d, box);
  float heat = clamp(1.38 - (dx / max(body, 0.05)) * 0.72 - t * 0.92 + (0.47 - n) * 0.5, 0.0, 1.6);
  vec3 rgb = mix(c2, c1, smoothstep(0.02, 0.52, heat));
  rgb = mix(rgb, c0, smoothstep(0.52, 1.0, heat));
  float a = max(fillw(d, 0.42), EDGE * 0.35 * halo(max(d, 0.0), 0.17));
  float inkD = d * max(1.0, 0.09 / max(p_width, 0.05));
  return vec4(inked(rgb, inkD), a);
}`,
});
