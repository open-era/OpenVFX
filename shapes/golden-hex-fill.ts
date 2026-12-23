import { defineShape } from '../core/define.ts';

// Golden liquid filling a hexagonal basin lying on the ground. The hexagon is pointy-top on the ground plane:
// its six flat sides face 0, 60, 120 degrees, so `hd` is the distance from the centre in apothem units.
// `fill` (0..1) raises the wavy level line across the basin; `clock` rolls the surface caustics and waves.

export const goldenHexPool = defineShape({
  name: 'golden-hex-fill-pool',
  about: 'The body of golden liquid rising inside a hexagonal basin: deep gold swirls, a bright meniscus line at the filling front and a hot inner rim.',
  params: { apothem: 0.84, fill: 0, wave: 0.6, clock: 0, phase: 0, glowR: 0.2 },
  glsl: `vec4 shape(vec2 uv) {
  float a = p_apothem;
  float lvl = clamp(p_fill, 0.0, 1.0);
  if (lvl <= 0.001) return vec4(0.0);
  float ax = abs(uv.x);
  float ay = abs(uv.y);
  float hd = max(ax, 0.5 * ax + 0.8660254 * ay);
  float H = a / 0.8660254;
  float tw = p_clock;
  float soft = smoothstep(0.015, 0.05, max(PIXEL, 0.0));
  float amp = 0.055 * p_wave * lvl;
  float wob = amp * (sin(uv.x * 7.5 - tw * 3.6 + p_phase) * 0.6
                   + sin(uv.x * 13.0 + uv.y * 4.0 + tw * 4.9 + p_phase * 1.7) * 0.4);
  float front = -H - 0.12 + lvl * (2.0 * H + 0.24);
  float edge = front + wob;
  float dHex = hd - a;
  float dFront = uv.y - edge;
  float d = max(dHex, dFront);
  if (d > 0.32) return vec4(0.0);
  float inside = fillw(d, 0.07);
  vec2 drift = vec2(tw * 0.30, -tw * 0.22);
  float n1 = fbm(uv * mix(2.6, 4.0, soft) + drift + vec2(2.3, 4.7));
  float n2 = vnoise(uv * mix(5.0, 8.4, soft) - drift * 1.4 + vec2(1.1, 0.6));
  float swirl = clamp(n1 * 0.62 + n2 * 0.38, 0.0, 1.0);
  float rise = clamp((uv.y + H) / max(edge + H, 0.03), 0.0, 1.0);
  vec3 body = mix(c1, c0, clamp(0.15 + 0.55 * swirl + 0.22 * rise, 0.0, 1.0));
  body = mix(body, c0, 0.35 * smoothstep(0.52, 0.90, swirl));
  float crest = smoothstep(0.58, 0.90, swirl + 0.16 * sin(uv.x * 11.0 + uv.y * 6.0 - tw * 2.8));
  body = mix(body, c2, 0.46 * crest);
  float depthIn = a - hd;
  float wall = smoothstep(0.0, 0.13, depthIn);
  body = mix(body * 0.66, body, wall);
  float lipDist = edge - uv.y;
  float lip = 1.0 - smoothstep(0.0, 0.10, lipDist);
  body = mix(body, c2, clamp(lip * 0.88, 0.0, 1.0));
  float rimLine = 1.0 - smoothstep(0.0, 0.05, abs(hd - (a - 0.055)));
  body = mix(body, c2, 0.42 * rimLine * wall);
  float bfade = 1.0 - smoothstep(0.93, 1.0, max(abs(uv.x), abs(uv.y)));
  float glowA = EDGE * 0.55 * halo(max(d, 0.0), max(p_glowR, 0.04)) * bfade;
  return vec4(inked(body, d), max(inside, glowA));
}`,
});

export const goldenHexSheen = defineShape({
  name: 'golden-hex-fill-sheen',
  about: 'Caustic light ridges and small twinkling sparkles drifting over the surface of the golden hexagon liquid.',
  params: { apothem: 0.84, fill: 0, wave: 0.6, clock: 0, phase: 0, glowR: 0.2 },
  glsl: `vec4 shape(vec2 uv) {
  float a = p_apothem;
  float lvl = clamp(p_fill, 0.0, 1.0);
  if (lvl <= 0.001) return vec4(0.0);
  float ax = abs(uv.x);
  float ay = abs(uv.y);
  float hd = max(ax, 0.5 * ax + 0.8660254 * ay);
  float H = a / 0.8660254;
  float tw = p_clock;
  float soft = smoothstep(0.015, 0.05, max(PIXEL, 0.0));
  float amp = 0.055 * p_wave * lvl;
  float wob = amp * (sin(uv.x * 7.5 - tw * 3.6 + p_phase) * 0.6
                   + sin(uv.x * 13.0 + uv.y * 4.0 + tw * 4.9 + p_phase * 1.7) * 0.4);
  float front = -H - 0.12 + lvl * (2.0 * H + 0.24);
  float edge = front + wob;
  float d = max(hd - (a - 0.03), uv.y - edge + 0.015);
  if (d > 0.24) return vec4(0.0);
  float inside = fillw(d, 0.07);
  float n = fbm(uv * mix(2.2, 3.2, soft) + vec2(tw * 0.36, -tw * 0.28) + vec2(p_phase, 1.3));
  float ridge = pow(clamp(1.0 - abs(2.0 * n - 1.0), 0.0, 1.0), 5.0);
  float band = smoothstep(0.58, 0.94, 0.5 + 0.5 * sin(hd * 22.0 - tw * 4.6 + n * 8.0));
  float streak = clamp(ridge * 0.82 + band * 0.42 * (0.55 + 0.45 * sin(tw * 2.0 + uv.x * 3.2)), 0.0, 1.0);
  float gs = mix(6.0, 9.0, soft);
  vec2 g = uv * gs + vec2(3.1, 7.4);
  vec2 gid = floor(g);
  vec2 gf = fract(g) - 0.5;
  float rnd = hash21(gid);
  float twk = 0.5 + 0.5 * sin(tw * 3.2 + rnd * 6.2831853);
  float spark = step(0.82, rnd) * step(0.42, twk) * (1.0 - smoothstep(0.05, 0.30, length(gf)));
  float m = clamp(streak * 0.82 + spark, 0.0, 1.0);
  vec3 col = mix(c0, c1, smoothstep(0.15, 0.90, ridge + spark * 0.6));
  col = mix(col, c2, 0.30 * band);
  float bfade = 1.0 - smoothstep(0.93, 1.0, max(abs(uv.x), abs(uv.y)));
  return vec4(col, inside * m * bfade);
}`,
});

export const goldenHexRim = defineShape({
  name: 'golden-hex-fill-rim',
  about: 'Flat silhouette of the raised hexagonal rim: a golden band with a bright outer lip, used where the solid rim mesh is not drawn.',
  params: { apothem: 0.84, thickness: 0.06 },
  glsl: `vec4 shape(vec2 uv) {
  float a = p_apothem;
  float ax = abs(uv.x);
  float ay = abs(uv.y);
  float hd = max(ax, 0.5 * ax + 0.8660254 * ay);
  float d = abs(hd - a) - p_thickness * 0.5;
  if (d > 0.22) return vec4(0.0);
  float t = clamp((hd - (a - p_thickness * 0.5)) / max(p_thickness, 0.001), 0.0, 1.0);
  vec3 body = mix(c1, c0, t);
  body = mix(body, c2, smoothstep(0.68, 1.0, t) * 0.58);
  float cover = fillw(d, 0.05);
  float bfade = 1.0 - smoothstep(0.86, 1.0, max(abs(uv.x), abs(uv.y)));
  float glowA = EDGE * 0.42 * halo(max(d, 0.0), 0.12) * bfade;
  return vec4(inked(body, d), max(cover, glowA));
}`,
});

export const goldenHexPuddle = defineShape({
  name: 'golden-hex-fill-puddle',
  about: 'A spreading puddle of golden liquid on the ground with an irregular wavy edge, concentric ripples and a bright wet rim.',
  params: { radius: 0.78, wobble: 0.14, clock: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float ang = atan(uv.y, uv.x);
  float r = length(uv);
  float tw = p_clock;
  float wob = sin(ang * 3.0 + p_phase + tw * 0.7) * 0.55
            + sin(ang * 5.0 - p_phase * 1.7 - tw * 0.4) * 0.30
            + sin(ang * 2.0 + 1.1) * 0.25;
  float edgeR = p_radius * (1.0 + p_wobble * wob);
  float d = r - edgeR;
  if (d > 0.32) return vec4(0.0);
  float n = fbm(uv * 3.0 + vec2(tw * 0.22, -tw * 0.16) + vec2(0.3, 2.1));
  float rip = 0.5 + 0.5 * sin(r * 20.0 - tw * 5.0 + p_phase + n * 3.0);
  float rim = smoothstep(edgeR - 0.11, edgeR - 0.02, r);
  vec3 body = mix(c1, c0, clamp(0.15 + 0.55 * n + 0.25 * rim, 0.0, 1.0));
  body = mix(body, c2, 0.32 * rip * smoothstep(0.2, 0.85, r));
  body = mix(body, c2, clamp(rim * 0.68, 0.0, 1.0));
  float cover = fillw(d, 0.07);
  float bfade = 1.0 - smoothstep(0.92, 1.0, max(abs(uv.x), abs(uv.y)));
  float glowA = EDGE * 0.5 * halo(max(d, 0.0), 0.14) * bfade;
  return vec4(inked(body, d), max(cover, glowA));
}`,
});
