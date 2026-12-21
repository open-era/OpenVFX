import { defineShape } from '../core/define.ts';

/** A torn snow-crust crater ring: ragged outer rim, broken inner bank and radial cracks. */
export const snowCrater = defineShape({
  name: 'snow-crust-crater',
  about: 'A ragged ring of snow crust thrown outward from an impact, with radial cracks and frost flecks.',
  params: { radius: 0.86, width: 0.16, cracks: 10, jag: 0.12, progress: 1, frost: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float turn = atan(uv.y, uv.x) / 6.2831853 + 0.5;
  float cell = fract(turn * p_cracks);
  float seg = floor(turn * p_cracks);
  float h = hash21(vec2(seg, floor(SEED * 71.0)));
  float h2 = hash21(vec2(seg + 17.0, floor(SEED * 43.0)));
  float prog = clamp(p_progress, 0.0, 1.0);
  float reach = p_radius * mix(0.38, 1.0, prog);
  float grain = vnoise(uv * 7.0 + vec2(SEED * 9.0, SEED * 4.0));
  float outer = reach + ((h - 0.5) * p_jag + (grain - 0.5) * 0.06) * prog;
  float width = p_width * mix(0.55, 1.0, prog) * (0.38 + 0.95 * h2);
  float rim = max(r - outer, (outer - width) - r);
  rim = max(rim, (0.24 - h) * 0.6);
  float edge = abs(cell - 0.5) * 6.2831853 / max(p_cracks, 1.0);
  float crackW = max(0.024 * prog * (0.55 + 0.8 * h2), PIXEL * 0.75);
  float innerR = reach * 0.22;
  float crackOuter = mix(innerR + 0.1, outer + 0.04, 0.45 + 0.55 * h2);
  float crack = max(edge * r - crackW, max(innerR - r, r - crackOuter));
  float innerOuter = reach * 0.48;
  float innerW = width * 0.62 * (0.6 + 0.8 * h2);
  float inner = max(r - innerOuter, (innerOuter - innerW) - r);
  inner = max(inner, (0.56 - h) * 0.5);
  float rimA = fillw(rim, width);
  float crackA = fillw(crack, max(crackW * 2.0, 0.04));
  float innerA = fillw(inner, innerW);
  float t = clamp((r - (outer - width)) / max(width, 1e-4), 0.0, 1.0);
  vec3 band = mix(c2, c1, smoothstep(0.38, 0.62, t));
  band = mix(band, c0, smoothstep(0.62, 0.96, t));
  float fleck = smoothstep(0.62, 0.9, vnoise(uv * 27.0 + vec2(SEED * 13.0, SEED * 6.0)));
  band = mix(band, c2, clamp(fleck * p_frost, 0.0, 1.0));
  float it = clamp((r - (innerOuter - innerW)) / max(innerW, 1e-4), 0.0, 1.0);
  vec3 bank = mix(c2, c1, 0.12 + 0.3 * smoothstep(0.1, 0.9, it));
  vec3 col = inked(bank, inner * 1.25);
  float a = innerA;
  col = mix(col, inked(band, rim * 1.25), rimA);
  a = max(a, rimA);
  col = mix(col, c2, crackA);
  a = max(a, crackA);
  return vec4(col, a);
}`,
});
