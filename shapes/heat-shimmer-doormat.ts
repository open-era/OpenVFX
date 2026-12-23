// Shapes for weather.heat-shimmer-doormat-glide: a woven doormat prop that warms up as a gliding sheet
// of heat shimmer slides along the floor onto it, with a wavy scene warp and a warm arrival bloom.
import { defineShape } from '../core/define.ts';

/** Foreshortened woven doormat: rounded body, braided hem, pinstripes, front thickness lip and a heat sweep. */
export const glideDoormat = defineShape({
  name: 'glide-doormat',
  about: 'Foreshortened woven doormat with a braided hem, raised pinstripes and a front lip that warms as heat slides over it.',
  params: { ribs: 9, heat: 0, phase: 0, solid: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // Keystone perspective so the mat lies flat on the floor.
  vec2 q = vec2(uv.x / (0.94 - 0.09 * uv.y), uv.y);
  vec2 b = abs(q) - vec2(0.78, 0.60);
  float body = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - 0.13;
  // Raised front thickness lip below the near edge.
  float lip = max(body - 0.07, max(q.y + 0.48, abs(q.x) - 0.94));
  float edge = min(body, lip);
  // Woven rows and cross threads.
  float rows = max(2.0, floor(p_ribs + 0.5) * (1.0 - 0.5 * p_solid));
  float rowT = (q.y + 0.52) * rows * 0.72;
  float rowIdx = floor(rowT);
  float ridge = abs(fract(rowT) - 0.5) * 2.0;
  float thread = sin(6.283 * (q.x * 6.5 + rowIdx * 0.5));
  float ridgeStep = smoothstep(0.40, 0.60, ridge);
  vec3 weave = mix(c1, c0, ridgeStep);
  weave *= 1.0 - 0.10 * (1.0 - 0.75 * p_solid) * (thread * 0.5 + 0.5);
  // Braided hem around the edge.
  float braid = sin(6.283 * (q.x * 6.5 + q.y * 4.0) * (1.0 - 0.45 * p_solid));
  float braidStep = smoothstep(0.32, 0.68, braid * 0.5 + 0.5);
  vec3 hemCol = mix(c2 * 0.62, c2, braidStep);
  float hem = smoothstep(-0.30, -0.24, body);
  vec3 col = mix(weave, hemCol, hem);
  // Thin pinstripes inside the hem.
  float pinstripe = stroke(body + 0.38, 0.055) + stroke(body + 0.46, 0.032);
  col = mix(col, c2, clamp(pinstripe, 0.0, 1.0) * 0.72 * (1.0 - hem));
  // Warm light sweeping across the weave once the shimmer arrives.
  float sweep = sin(6.283 * (q.x * 1.25 + q.y * 0.55 - p_phase));
  float lit = p_heat * smoothstep(0.35, 0.95, sweep) * (0.35 + 0.65 * smoothstep(0.15, 0.5, ridge));
  col = mix(col, c2, clamp(lit, 0.0, 1.0) * 0.6 * (1.0 - hem * 0.5));
  col *= 0.84 + 0.16 * (1.0 - smoothstep(-0.6, 0.7, uv.y));
  // Front lip is a darker, thicker edge.
  float lipMask = smoothstep(-0.004, 0.008, body) * (1.0 - smoothstep(0.048, 0.072, body));
  vec3 lipCol = mix(c1 * 0.5, c2 * 0.75, p_heat * 0.35 * (1.0 - 0.5 * p_solid));
  col = mix(col, lipCol, lipMask);
  return vec4(inked(col, edge), fillw(edge, 0.22));
}`,
});

/** Gliding heat-shimmer sheet: wavy refraction bands trailing a bright leading crest, sliding along the floor. */
export const glideShimmer = defineShape({
  name: 'glide-shimmer',
  about: 'Wavy horizontal heat-shimmer bands with a bright leading crest, sliding along the floor onto a mat.',
  params: { waves: 4, curl: 1, thick: 0.115, strength: 1, phase: 0, solid: 0 },
  thin: 'thick',
  glsl: `vec4 shape(vec2 uv) {
  float tau = 6.2831853;
  float isHard = step(0.5, p_solid);
  float k = max(2.0, floor(p_waves + 0.5));
  float ex = 1.0 - smoothstep(0.60, 0.96, abs(uv.x));
  float ey = 1.0 - smoothstep(0.58, 0.95, abs(uv.y));
  float env = ex * ey;
  float seedA = PLAY * tau;
  float seedB = PLAY * 5.7;
  float ph = p_phase;
  // Wavy bend of the horizontal heat sheets.
  float sway = sin(uv.x * 3.1 * p_curl - ph + seedA) * 0.58
             + sin(uv.x * 5.4 * p_curl + uv.y * 2.2 + ph * 1.8 + seedB) * 0.42;
  float bend = 0.085 * p_strength * ex * sway;
  float yb = uv.y + bend;
  float bandCoord = (yb * 0.5 + 0.5) * k;
  float idx = floor(bandCoord + 0.5);
  float dist = abs(bandCoord - idx) * (2.0 / k);
  // Break the bands into shimmering pockets so they read as drifting hot air.
  float pocketRaw = sin(uv.x * 2.7 * p_curl + idx * 2.1 - ph + seedB) * 0.6
                  + cos(uv.x * 4.4 * p_curl + idx * 1.6 + ph * 1.5 + seedA) * 0.4;
  float pocket = 0.24 + 0.76 * smoothstep(-0.55, 0.62, pocketRaw);
  float slot = mod(idx + 300.0, 3.0);
  vec3 bandCol = slot < 0.5 ? c0 : (slot < 1.5 ? c1 : c2);
  // Leading wavy crest at the front of the gliding sheet.
  float crestX = 0.58
    + 0.13 * sin(uv.y * 3.0 * p_curl + ph * 1.2 + seedA)
    + 0.055 * sin(uv.y * 6.2 - ph * 0.8 + seedB);
  float crestDist = abs(uv.x - crestX);
  float crestMask = ex * ey * (1.0 - smoothstep(0.76, 0.99, abs(yb)));
  float crestW = p_thick * (0.74 + 0.13 * sin(uv.y * 5.0 + ph + seedB));
  // Soft glowing lines.
  float hw = p_thick * pocket;
  float softCore = stroke(dist, hw * 0.64) * env;
  float softHalo = EDGE * 0.82 * halo(dist, hw * 3.1 + 0.025) * env * pocket;
  float softVeil = EDGE * 0.18 * env * (0.45 + 0.55 * pocket) * (1.0 - smoothstep(0.45, 0.95, abs(yb)));
  float softA = clamp(softCore * 0.9 + softHalo + softVeil, 0.0, 1.0);
  float crestCore = stroke(crestDist, crestW) * crestMask;
  float crestHalo = EDGE * 0.85 * halo(crestDist, crestW * 2.6 + 0.035) * crestMask;
  float crestA = clamp(crestCore + crestHalo, 0.0, 1.0);
  float softAlpha = max(softA, crestA * 0.95);
  float crestSel = smoothstep(0.30, 0.62, crestA / max(softAlpha, 0.001));
  vec3 softCol = mix(bandCol, c2, crestSel);
  // Flat-theme crisp solid bands and crest.
  float flatW = p_thick * (0.60 + 0.40 * pocket) * env;
  float hardHw = max(flatW * 0.66, 0.55 * PIXEL);
  float hardA = stroke(dist, hardHw) * step(0.02, flatW * 0.66);
  float flatCrestW = p_thick * 0.86 * crestMask;
  float hardCrestHw = max(flatCrestW * 0.62, 0.55 * PIXEL);
  float hardCrest = stroke(crestDist, hardCrestHw) * step(0.02, flatCrestW * 0.62) * step(0.35, crestMask);
  float hardAlpha = max(hardA, hardCrest);
  float hardCrestSel = smoothstep(0.25, 0.75, hardCrest - hardA * 0.4);
  vec3 hardCol = mix(bandCol, c2, hardCrestSel);
  float hardInkW = min(hardHw, hardCrestHw);
  float dInk = min(dist - hardHw, crestDist - hardCrestHw) * max(1.0, 0.14 / max(hardInkW, 0.0001));
  vec3 hardInk = inked(hardCol, dInk);
  return vec4(mix(softCol, hardInk, isHard), mix(softAlpha, hardAlpha, isHard));
}`,
});

/** Scene warp that follows the gliding shimmer sheet along the floor and bends the picture behind it. */
export const glideWarp = defineShape({
  name: 'heat-glide-warp',
  about: 'A gliding sheet of hot air bends the picture behind it in wavy horizontal ripples as it slides along the floor.',
  params: { x: 0, y: 0, spanX: 1, spanY: 0.5, waves: 4, curl: 1, strength: 0.16, phase: 0 },
  warp: true,
  glsl: `vec2 warp(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0) / max(UNIT, 0.00001);
  vec2 r = q - vec2(p_x, p_y);
  float nx = r.x / max(p_spanX, 0.01);
  float ny = r.y / max(p_spanY, 0.01);
  float mask = (1.0 - smoothstep(0.62, 1.0, abs(nx))) * (1.0 - smoothstep(0.58, 1.0, abs(ny)));
  if (mask <= 0.0005) return vec2(0.0);
  float tau = 6.2831853;
  float k = max(2.0, floor(p_waves + 0.5));
  float ph = p_phase;
  float seedA = PLAY * tau;
  float w1 = sin(ny * k * 3.2 - ph * 1.6 + sin(nx * 2.4 * p_curl + seedA) * 1.3);
  float w2 = sin(ny * k * 5.4 + ph * 2.2 - nx * 3.0 * p_curl + seedA * 1.7);
  float wx = sin(nx * 2.6 * p_curl + ny * 3.0 - ph + seedA) * 0.4;
  float dx = w1 * 0.66 + w2 * 0.28 + wx * 0.16;
  float dy = w2 * 0.22 + sin(nx * 2.2 * p_curl + ph + ny * 2.4 + PLAY * 7.0) * 0.18;
  return vec2(dx, dy) * mask * p_strength * UNIT * 0.5;
}`,
});

/** Warm arrival bloom hugging the doormat once the shimmer settles over it. */
export const heatWarmth = defineShape({
  name: 'heat-warmth',
  about: 'A warm wavy halo and rippling edge spilling around the doormat once the shimmer settles over it.',
  params: { curl: 1, thick: 1.3, strength: 1, phase: 0, solid: 0 },
  thin: 'thick',
  glsl: `vec4 shape(vec2 uv) {
  float isHard = step(0.5, p_solid);
  float tau = 6.2831853;
  float ph = p_phase;
  float ex = 1.0 - smoothstep(0.80, 0.985, abs(uv.x));
  float ey = 1.0 - smoothstep(0.80, 0.985, abs(uv.y));
  float env = ex * ey;
  float wob = sin(uv.x * 3.2 * p_curl + ph + PLAY * tau) * 0.045
            + cos(uv.y * 4.0 * p_curl - ph * 0.7 + PLAY * 5.0) * 0.035;
  float r = length(uv * vec2(0.92, 1.0)) + wob * p_strength;
  float rH = length(uv * vec2(0.92, 1.0))
    + 0.075 * p_strength * sin(uv.x * 4.2 * p_curl + ph * 1.3 + PLAY * tau);
  float pool = pow(clamp(1.0 - r, 0.0, 1.0), 2.6);
  float ringD = abs(r - 0.78);
  float ringW = p_thick * 0.032;
  float softRing = stroke(ringD, ringW) * 0.5;
  float softA = clamp(pool * 0.55 + softRing, 0.0, 1.0) * env;
  vec3 softCol = mix(c0, c1, smoothstep(0.05, 0.85, r));
  softCol = mix(softCol, c2, clamp(softRing * 2.2, 0.0, 1.0) * 0.85);
  float hr = max(p_thick * 0.054, 0.001);
  float segRaw = sin(uv.x * 5.0 * p_curl + ph) * 0.55 + cos(uv.y * 4.2 * p_curl - ph * 1.2) * 0.45;
  float seg = step(0.08, segRaw);
  float hardRing = stroke(abs(rH - 0.78), hr) * env * seg;
  float hardInner = stroke(abs(rH - 0.36), hr * 0.72) * env;
  float hardA = max(hardRing, hardInner);
  vec3 hardCol = mix(c1, c2, step(0.5, hardRing - hardInner));
  float dInk = min(abs(rH - 0.78) - hr, abs(rH - 0.36) - hr * 0.72);
  dInk *= max(1.0, 0.14 / max(hr * 0.72, 0.0001));
  return vec4(mix(softCol, inked(hardCol, dInk), isHard), mix(softA, hardA, isHard));
}`,
});
