// Shapes for an icy ground fissure split open by glowing lava with steam boiling up out of it.
// The ice fissure and the molten seam share one jagged centre line driven by PLAY, so the seam always sits
// inside the split it melted and never jumps between loop periods.
import { defineShape } from '../core/define.ts';

const FISSURE_LIB = `
float fjag(float t, float jag, float seed) {
  float pr = fract(seed * 13.7 + 0.217);
  float s1 = t * 5.0;
  float i1 = floor(s1);
  float f1 = s1 - i1;
  float z1 = mix(hash21(vec2(i1 + 1.0, pr * 31.0)), hash21(vec2(i1 + 2.0, pr * 31.0)), f1) * 2.0 - 1.0;
  float s2 = t * 13.0;
  float i2 = floor(s2);
  float f2 = s2 - i2;
  float z2 = mix(hash21(vec2(i2 + 17.0, pr * 47.0)), hash21(vec2(i2 + 18.0, pr * 47.0)), f2) * 2.0 - 1.0;
  float pin = smoothstep(0.0, 0.13, t) * (1.0 - smoothstep(0.87, 1.0, t));
  return (z1 * 0.32 + z2 * 0.10) * jag * pin;
}
float fhalfw(float t, float open, float seed) {
  float pr = fract(seed * 5.3 + 0.619);
  float taper = pow(clamp(min(t, 1.0 - t) / 0.13, 0.0, 1.0), 0.66);
  float seg = t * 9.0;
  float si = floor(seg);
  float w = mix(hash21(vec2(si + 41.0, pr * 37.0)), hash21(vec2(si + 42.0, pr * 37.0)), seg - si);
  float belly = 0.74 + 0.38 * sin(3.14159 * t);
  return 0.21 * open * taper * belly * (0.72 + 0.56 * w);
}
`;

/** Jagged ice shelf split open around a glowing seam. c0 ice face, c1 deep ice shade, c2 lava-lit inner lip. */
export const iceLavaFissure = defineShape({
  name: 'ice-lava-fissure',
  about: 'A jagged split across the ground with thick cracked ice lips warming to lava light inside the chasm.',
  params: { open: 1, jag: 1, heat: 1, rim: 1 },
  glsl: `${FISSURE_LIB}
vec4 shape(vec2 uv) {
  float show = step(0.012, p_open);
  if (show < 0.5) return vec4(c0, 0.0);
  vec2 gp = vec2(uv.x * ASPECT, uv.y);
  float seed = PLAY;
  float t = clamp((uv.x + 0.94) / 1.88, 0.0, 1.0);
  float cy = fjag(t, p_jag, seed);
  float hw = fhalfw(t, p_open, seed);
  float dx = max(abs(uv.x) - 0.94, 0.0) * ASPECT;
  float dy = abs(gp.y - cy) - hw;
  float dChasm = dx > 0.0 ? length(vec2(dx, max(dy, 0.0))) : dy;

  // Irregular chipped ice shelves flanking the crack.
  float segR = t * 7.0;
  float ri = floor(segR);
  float rp = fract(seed * 7.9 + 0.13) * 29.0;
  float sideSel = uv.y > cy ? 1.0 : 0.0;
  float plate = hash21(vec2(ri + 61.0 + sideSel * 37.0, rp));
  float taperR = pow(clamp(min(t, 1.0 - t) / 0.10, 0.0, 1.0), 0.55);
  float rimW = 0.40 * p_rim * p_open * taperR * (0.35 + 1.15 * plate * plate);
  float dOuter = max(dChasm - rimW, max(abs(gp.y) - 0.955, abs(uv.x) - 0.985));

  vec2 cell = floor(gp * vec2(3.4, 5.4) + vec2(seed * 11.0, seed * 3.0));
  float plateN = hash21(cell + 7.3);
  float facet = vnoise(gp * vec2(4.6, 7.4) + vec2(seed * 21.0, seed * 9.0));
  float grain = vnoise(gp * vec2(11.0, 15.0) + vec2(seed * 5.0, 2.3));

  // Hairline ice fractures branching out from the lips.
  float dSpur = 9.0;
  for (int k = 0; k < 4; k++) {
    float fk = float(k);
    float kt = 0.16 + fk * 0.22 + (hash21(vec2(fk + 5.0, fract(seed * 11.3) * 23.0)) - 0.5) * 0.09;
    float side = mod(fk + floor(seed * 7.0), 2.0) < 0.5 ? 1.0 : -1.0;
    float kx = (kt * 1.88 - 0.94) * ASPECT;
    float ky = fjag(kt, p_jag, seed) + side * fhalfw(kt, p_open, seed) * 0.35;
    vec2 a = vec2(kx, ky);
    vec2 dir = normalize(vec2(0.42 + 0.55 * hash21(vec2(fk + 9.0, fract(seed * 3.1) * 17.0)), side * (0.85 + 0.42 * p_jag)));
    float len = (0.42 + 0.34 * hash21(vec2(fk + 13.0, fract(seed * 6.3) * 19.0))) * p_open;
    vec2 b = a + dir * len;
    vec2 pa = gp - a;
    vec2 ba = b - a;
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
    float sd = length(pa - ba * h);
    float sw = mix(0.040, 0.012, h) * p_open;
    dSpur = min(dSpur, sd - sw);
  }

  // Icy top face: angular crystal plates in pale frost, bright crystalline crown along the outer lip.
  float iceTone = clamp(0.16 + 0.48 * plateN + 0.30 * facet + 0.14 * (grain - 0.5), 0.0, 1.0);
  vec3 iceRgb = mix(c1, c0, iceTone);
  float crown = smoothstep(-0.050, -0.004, dOuter);
  iceRgb = mix(iceRgb, c0 * 1.22 + c1 * 0.18, crown * 0.55);

  // Warm light from the lava spilling over the inner ice lip only.
  float nearSeam = 1.0 - smoothstep(0.0, 0.055, max(dChasm, 0.0));
  float warm = nearSeam * clamp(p_heat, 0.0, 1.6) * (0.72 + 0.28 * facet);
  iceRgb = mix(iceRgb, c2, clamp(warm * 0.85, 0.0, 0.82));

  // Dark fracture grooves cut into the ice, faintly lit near the seam.
  float cut = fillw(dSpur, 0.35) * fillw(dOuter, 0.45) * show;
  vec3 cutRgb = mix(c1 * 0.38, c2, clamp(warm * 0.8, 0.0, 0.7));
  iceRgb = mix(iceRgb, cutRgb, cut * 0.92);

  // Deep dark crevice framing the molten channel, with the inner wall catching lava light.
  vec3 crev = c1 * 0.28;
  crev = mix(crev, c2, clamp(p_heat, 0.0, 1.0) * 0.65 * (1.0 - smoothstep(0.0, 0.075, -dChasm)));
  float inChasm = fillw(dChasm, 0.5);
  vec3 rgb = mix(iceRgb, crev, inChasm);

  // Soft themes spill a warm halo from the seam onto the surrounding ice.
  float edgeFade = 1.0 - smoothstep(0.80, 0.98, max(abs(uv.x), abs(uv.y)));
  float haloA = EDGE * clamp(p_heat, 0.0, 1.5) * 0.38 * halo(max(dChasm, 0.0), 0.24) * edgeFade * show;
  float outerFill = fillw(dOuter, 0.45) * show;
  float alpha = max(outerFill, haloA);
  vec3 glowCol = mix(c2, c1, 0.35);
  vec3 outRgb = mix(glowCol, rgb, clamp(outerFill / max(alpha, 1e-4), 0.0, 1.0));
  return vec4(inked(outRgb, dOuter), alpha);
}`,
});

/** Molten lava channel inside the same split. c0 white-hot heart, c1 molten lava, c2 dark cooled crust. */
export const lavaFissureSeam = defineShape({
  name: 'lava-fissure-seam',
  about: 'Flowing molten lava inside a jagged split, with drifting dark crust islands and a white-hot heart line.',
  params: { open: 1, jag: 1, heat: 1, flow: 1 },
  glsl: `${FISSURE_LIB}
vec4 shape(vec2 uv) {
  float show = step(0.012, p_open);
  if (show < 0.5) return vec4(c0, 0.0);
  vec2 gp = vec2(uv.x * ASPECT, uv.y);
  float seed = PLAY;
  float t = clamp((uv.x + 0.94) / 1.88, 0.0, 1.0);
  float cy = fjag(t, p_jag, seed);
  float hw = fhalfw(t, p_open, seed);
  float dx = max(abs(uv.x) - 0.94, 0.0) * ASPECT;
  float hwL = hw * 0.52;
  float dyL = abs(gp.y - cy) - hwL;
  float dLava = dx > 0.0 ? length(vec2(dx, max(dyL, 0.0))) : dyL;

  float rel = gp.y - cy;
  float rr = abs(rel) / max(hwL, 0.03);
  float tt = T * p_flow;
  float n1 = fbm(vec2(gp.x * 2.4 - tt * 0.62 + seed * 37.0, gp.y * 4.2 + tt * 0.18 + seed * 13.0));
  float n2 = fbm(vec2(gp.x * 4.8 - tt * 0.95 + seed * 11.0 + n1, gp.y * 8.4 - tt * 0.28) + 3.7);
  float coreLine = 1.0 - smoothstep(0.0, 0.40, rr);
  float heart = 1.0 - smoothstep(0.0, 0.74, rr);
  float crust = smoothstep(0.55, 0.72, n2 + 0.10 * rr) * (1.0 - 0.7 * coreLine);
  float vein = 1.0 - smoothstep(0.32, 0.56, n2);
  float hot = clamp((coreLine * 0.95 + heart * 0.55 + vein * 0.35 - crust * 0.4) * clamp(p_heat, 0.0, 1.5), 0.0, 1.0);
  vec3 molten = mix(c2, c1, clamp(0.45 + 0.85 * (1.0 - rr) + (n1 - 0.47) * 0.7, 0.0, 1.0));
  molten = mix(molten, c0, hot);
  molten = mix(molten, c2, crust * 0.42);
  molten = mix(c2 * 0.8, molten, smoothstep(0.05, 0.5, p_heat));
  float lip = smoothstep(0.84, 0.99, rr) * clamp(p_heat, 0.0, 1.5);
  molten = mix(molten, c2, lip * 0.4);

  float edgeFade = 1.0 - smoothstep(0.80, 0.98, max(abs(uv.x), abs(uv.y)));
  float spill = EDGE * clamp(p_heat, 0.0, 1.5) * 0.44 * halo(max(dLava, 0.0), 0.20) * edgeFade * show;
  float lavaFill = fillw(dLava, 0.45) * show;
  float alpha = max(lavaFill, spill);
  vec3 outRgb = mix(c1, inked(molten, dLava), clamp(lavaFill / max(alpha, 1e-4), 0.0, 1.0));
  return vec4(outRgb, alpha);
}`,
});

/** A billowing plume of steam boiling up from the fissure, scrolling continuously with T across loop periods. */
export const lavaFissureSteam = defineShape({
  name: 'lava-fissure-steam',
  about: 'A billowing steam plume that rises and curls, swelling as it climbs and tearing apart at the top.',
  params: { phase: 0, amount: 1, sway: 1, curl: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x * 1.22;
  float h = clamp((uv.y + 1.0) * 0.5, 0.0, 1.0);
  float ph = p_phase;
  float cx = p_sway * (0.17 * sin(h * 4.4 - T * 1.05 + ph) + 0.08 * sin(h * 8.6 - T * 1.9 + ph * 1.7 + 0.8)) * smoothstep(0.0, 0.3, h);
  float swell = sin(clamp(h * 1.05 + 0.15, 0.0, 1.0) * 3.14159);
  float prof = (0.52 + 0.68 * pow(swell, 0.8)) * (1.0 - 0.2 * h);
  float w = 0.34 * p_amount * prof * (0.74 + 0.26 * p_curl);
  vec2 q = vec2((x - cx) * 1.85 + ph * 3.7 + PLAY * 21.0, h * 2.8 - T * 0.52);
  float n1 = fbm(q * vec2(1.0, 1.35));
  float n2 = fbm(q * vec2(2.3, 2.2) + vec2(5.3, -T * 0.4));
  float billow = n1 * 0.56 + n2 * 0.44;
  float edge = w + (billow - 0.47) * (0.46 + 0.86 * h) * p_curl;
  float body = edge - abs(x - cx);
  float tear = smoothstep(0.48, 0.98, h);
  body = min(body, (1.0 - tear) * 0.95 - 0.02);
  body -= tear * smoothstep(0.40, 0.60, n2) * 0.42;
  body = min(body, (h - 0.095) * 5.5);
  float d = -body;
  d = max(d, abs(x) - 1.12);
  d = max(d, uv.y - 0.94);
  float lit = clamp(0.42 + 1.05 * (billow - 0.42) + 0.22 * (x - cx) + 0.16 * p_curl, 0.0, 1.0);
  vec3 rgb = mix(c2, c1, smoothstep(0.12, 0.55, lit));
  rgb = mix(rgb, c0, smoothstep(0.5, 0.88, lit));
  float softAmt = mix(0.42, 0.82, smoothstep(0.3, 0.85, lit)) * (1.0 - 0.45 * smoothstep(0.55, 1.0, h));
  float flatness = 1.0 - smoothstep(0.10, 0.30, EDGE);
  float a = fillw(d, 0.88) * mix(softAmt, 1.0, flatness);
  return vec4(inked(rgb, d), a);
}`,
});
