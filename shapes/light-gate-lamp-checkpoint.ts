// Shapes for light.gate-lamp-checkpoint (Ordun wicket lamp kindling):
// 1. checkpointLampHalo: warm checkpoint lantern aura with soft radial beams (neon) or crisp geometric lantern rays (toon/pixel).
// 2. tinWicketLantern: handcrafted hooded tin wicket lamp with domed cap, side mullions, brass oil bowl, and upright wick.
// 3. kindledWickFlame: warm standing teardrop wick flame seated cleanly inside the lantern chamber.
//
// All shapes stay safely inside [-1, 1] with soft border guards so halos never clip against quad edges.
import { defineShape } from '../core/define.ts';

/**
 * Radiating checkpoint lamp aura with fanning lantern light rays behind the wicket lamp.
 * c0 = warm primary halo core, c1 = bright sunlit ray highlights (accent), c2 = deeper outer dusk rim (secondary).
 */
export const checkpointLampHalo = defineShape({
  name: 'checkpoint-lamp-halo',
  about:
    'A warm radiating lantern checkpoint halo with fanning light rays that blooms when the wicket lamp is kindled.',
  params: {
    /** Opening/bloom envelope 0..1. */
    open: 1,
    /** Warmth & ray brightness multiplier. */
    glow: 1,
    /** Number of fanning checkpoint light rays (4..10). */
    rays: 6,
    /** 1 for flat/opaque styles (fx.look.solid > 0), 0 for soft styles. */
    solid: 0,
  },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  float open = clamp(p_open, 0.0, 1.0);
  if (open <= 0.02) return vec4(0.0);

  float S = clamp(p_solid, 0.0, 1.0);
  float gMul = clamp(p_glow, 0.2, 2.0);
  float nRays = clamp(floor(p_rays + 0.5), 4.0, 10.0);

  float r = length(uv);
  float maxR = 0.88 * open;
  if (r > 0.98) return vec4(0.0);

  float ang = atan(uv.y, uv.x);
  float rayWave = 0.5 + 0.5 * cos(ang * nRays - U * 0.85);
  float rayPeak = pow(rayWave, 2.4);

  // ---- Soft atmospheric halo (neon & soft generated styles)
  float edgeGuard = 1.0 - smoothstep(0.68, 0.95, r);
  float normR = clamp(r / max(maxR, 0.04), 0.0, 1.0);
  float coreGlow = pow(1.0 - normR, 1.75);
  float rayGlow = pow(1.0 - normR, 1.30) * rayPeak * 0.60;

  vec3 softRgb = mix(c2, c0, clamp(1.0 - normR * 0.85, 0.0, 1.0));
  softRgb = mix(softRgb, c1, clamp(coreGlow * 0.58 + rayPeak * 0.44 * (1.0 - normR), 0.0, 0.94));
  float softAlpha = (coreGlow * 0.64 + rayGlow * 0.50) * clamp(0.55 + 0.40 * gMul, 0.25, 1.0) * edgeGuard * smoothstep(0.02, 0.16, open);

  // ---- Flat / cel-shaded lantern aura (toon, pixel & flat generated styles):
  // Clean warm circular lantern glow disc surrounded by crisp, separated comic/pixel sunburst light rays!
  float discR = maxR * 0.56;
  float dDisc = r - discR;

  // Polar distance to nRays evenly spaced short radial light bars outside the glow disc.
  float sector = 6.2831853 / nRays;
  float localA = mod(ang + 3.14159265 + sector * 0.5, sector) - sector * 0.5;
  vec2 rp = vec2(r * cos(localA), abs(r * sin(localA)));
  float rayStart = maxR * 0.66;
  float rayEnd = maxR * (0.86 + 0.08 * clamp(gMul - 0.5, 0.0, 1.0));
  float rayMid = (rayStart + rayEnd) * 0.5;
  float rayHL = max(0.02, (rayEnd - rayStart) * 0.5);
  float rayHW = (0.042 + 0.018 * gMul) * open;
  vec2 rayBox = abs(vec2(rp.x - rayMid, rp.y)) - vec2(rayHL, rayHW);
  float dRays = length(max(rayBox, 0.0)) + min(max(rayBox.x, rayBox.y), 0.0);

  float dFlat = min(dDisc, dRays);
  float flatMask = fillw(dFlat, 0.16) * smoothstep(0.02, 0.12, open);

  float inDisc = fillw(dDisc, 0.14);
  float innerCore = fillw(r - discR * 0.64, 0.16);
  // Disc in primary (c0) with bright accent (c1) inner core; outer sunburst light rays in bright accent (c1)!
  vec3 flatRgb = mix(c1, mix(c0, c1, innerCore * 0.72), inDisc);
  flatRgb = inked(flatRgb, dFlat * 1.25);

  vec3 finalRgb = mix(softRgb, flatRgb, S);
  float finalAlpha = mix(softAlpha, flatMask, S);
  return vec4(finalRgb, clamp(finalAlpha, 0.0, 1.0));
}
`,
});

/**
 * Handcrafted hooded tin wicket lantern beside the Ordun gate with domed cap, side mullions, oil bowl, and upright wick.
 * c0 = weathered tin lantern housing (secondary), c1 = warm reflected lantern firelight inside hood & bowl (primary), c2 = highlighted rim, top ring & glowing wick tip (accent).
 */
export const tinWicketLantern = defineShape({
  name: 'tin-wicket-lantern',
  about:
    'A hooded tin wicket lamp with a domed chimney cap, hanging ring, open glass chamber, brass oil bowl, and upright braided wick.',
  params: {
    /** Opening/closing scale envelope 0..1. */
    open: 1,
    /** Firelight warmth reflecting inside the tin hood & oil bowl (0 unlit .. 1 kindled). */
    lit: 0,
    /** 1 for flat/opaque styles (fx.look.solid > 0), 0 for soft styles. */
    solid: 0,
  },
  thin: '',
  glsl: `
float wlBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float wlTrap(vec2 p, float botW, float topW, float h) {
  float t = clamp((p.y + h) / max(2.0 * h, 1e-4), 0.0, 1.0);
  float w = mix(botW, topW, t);
  vec2 d = vec2(abs(p.x) - w, abs(p.y) - h);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

vec4 shape(vec2 uv) {
  float open = clamp(p_open, 0.0, 1.0);
  if (open <= 0.025) return vec4(0.0);

  float S = clamp(p_solid, 0.0, 1.0);
  float lit = clamp(p_lit, 0.0, 1.0);

  vec2 q = uv / max(open, 0.05);

  // 1. Hanging finial ring at top (q.y = +0.69).
  float dRing = abs(length(vec2(q.x, q.y - 0.69)) - 0.085) - 0.028;
  // 2. Domed conical tin chimney hood (q.y = +0.36..+0.62) + flared eaves lip.
  float dHood = wlTrap(vec2(q.x, q.y - 0.49), 0.45, 0.14, 0.13);
  float dEaves = wlBox(vec2(q.x, q.y - 0.36), vec2(0.49, 0.038), 0.016);
  // 3. Slender left & right vertical cage mullions framing the open flame chamber (q.y = -0.34..+0.36).
  float dMullions = wlBox(vec2(abs(q.x) - 0.35, q.y - 0.01), vec2(0.046, 0.36), 0.014);
  // 4. Sloped tin/brass oil-bowl reservoir & footed pedestal at base (q.y = -0.68..-0.32).
  float dBowl = wlTrap(vec2(q.x, q.y + 0.46), 0.33, 0.44, 0.13);
  float dFoot = wlBox(vec2(q.x, q.y + 0.62), vec2(0.40, 0.048), 0.018);
  // 5. Upright wick burner collar & braided wick rising cleanly to q.y = -0.16!
  float dCollar = wlBox(vec2(q.x, q.y + 0.30), vec2(0.115, 0.048), 0.014);
  float dWick = wlBox(vec2(q.x, q.y + 0.21), vec2(0.034, 0.062), 0.010);

  float dLamp = min(min(min(dRing, dHood), min(dEaves, dMullions)), min(min(dBowl, dFoot), min(dCollar, dWick)));
  float dUv = dLamp * open;
  if (dUv > 0.22) return vec4(0.0);

  // Subtle warm inner glass chamber glow behind the mullions once lit!
  float dPane = wlBox(vec2(q.x, q.y - 0.01), vec2(0.32, 0.33), 0.02) * open;
  float paneFill = fillw(dPane, 0.16) * lit * smoothstep(0.025, 0.15, open);

  float body = fillw(dUv, 0.15) * smoothstep(0.025, 0.14, open);

  float innerGlow = exp(-length(vec2(q.x * 0.9, q.y - 0.02)) * 2.5) * lit;
  float bowlMask = fillw(dBowl * open, 0.14);
  float ringMask = fillw(dRing * open, 0.14);
  float wickTip = (1.0 - smoothstep(0.0, 0.09, length(vec2(q.x, q.y + 0.15)))) * lit;
  float rimSheen = (1.0 - smoothstep(0.0, 0.06, abs(q.y - 0.36))) * step(abs(q.x), 0.46);

  vec3 lampCol = c0;
  lampCol = mix(lampCol, c1, clamp(bowlMask * 0.52 + innerGlow * 0.72, 0.0, 0.88));
  lampCol = mix(lampCol, c2, clamp(ringMask * 0.55 + rimSheen * (0.35 + 0.45 * lit) + wickTip * 0.95, 0.0, 0.96));
  lampCol = inked(lampCol, dUv * 1.25);

  vec3 paneCol = mix(c1, c2, 0.45);
  float paneA = paneFill * (S > 0.5 ? 0.85 : 0.30);
  float outA = body + paneA * (1.0 - body);
  vec3 outRgb = (lampCol * body + paneCol * paneA * (1.0 - body)) / max(outA, 1e-4);

  return vec4(outRgb, clamp(outA, 0.0, 1.0));
}
`,
});

/**
 * Standing teardrop wick flame seated snugly inside the lantern chamber on the wick tip.
 * c0 = warm outer yellow-gold teardrop (primary), c1 = white-hot inner teardrop core (core / accent), c2 = bright outer flame aura & tip lick (accent).
 */
export const kindledWickFlame = defineShape({
  name: 'kindled-wick-flame',
  about:
    'A warm standing teardrop wick flame anchored on the lamp wick that flares on kindling, sways gently, and settles into a steady glow.',
  params: {
    /** Flame height scale inside uv space (0.28..0.72). */
    height: 0.48,
    /** Flame width scale inside uv space (0.18..0.42). */
    width: 0.28,
    /** Gentle sideways sway offset at the tip. */
    sway: 0,
    /** Opening/settling/snuffing envelope 0..1. */
    open: 1,
    /** Halo warmth multiplier. */
    glow: 1,
    /** 1 for flat/opaque styles (fx.look.solid > 0), 0 for soft styles. */
    solid: 0,
  },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  float open = clamp(p_open, 0.0, 1.0);
  if (open <= 0.02) return vec4(0.0);

  float S = clamp(p_solid, 0.0, 1.0);
  float h = max(0.09, p_height * open);
  float w = max(0.06, p_width * (0.45 + 0.55 * open));
  float gMul = clamp(p_glow, 0.2, 2.0);

  // Anchor bottom of the teardrop cleanly at uv.y = -0.35 (matches wick tip directly in TS!).
  float baseY = -0.35;
  float fy = (uv.y - baseY) / max(2.0 * h, 0.05);
  float swayOffset = p_sway * fy * fy * open;
  float fx = (uv.x - swayOffset) / max(w, 0.04);

  float t = clamp(fy, 0.0, 1.0);
  float profile = sin(pow(t, 0.72) * 3.1415926) * (1.0 - 0.18 * t);
  float dSide = abs(fx) - profile;
  float dVert = max(-fy, fy - 1.0);
  float dTear = (fy >= 0.0 && fy <= 1.0)
    ? dSide * w
    : length(vec2(max(abs(fx) - 0.08, 0.0) * w, dVert * 2.0 * h));

  if (dTear > 0.35) return vec4(0.0);

  float body = fillw(dTear, 0.16) * smoothstep(0.02, 0.14, open);

  float innerT = clamp((fy - 0.08) / 0.62, 0.0, 1.0);
  float innerProf = sin(pow(innerT, 0.78) * 3.1415926) * 0.54;
  float dInner = (fy >= 0.08 && fy <= 0.70) ? (abs(fx) - innerProf) * w : 1.0;
  float innerFill = fillw(dInner, 0.14);

  vec3 col = mix(c0, c2, clamp(smoothstep(0.45, 0.95, fy) * 0.68, 0.0, 0.78));
  col = mix(col, c1, clamp(innerFill * 0.94, 0.0, 0.98));

  float edgeGuard = (1.0 - smoothstep(0.68, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.70, 0.96, abs(uv.y)));
  float softHalo = (1.0 - S) * EDGE * clamp(0.55 + 0.40 * gMul, 0.25, 1.0) * halo(max(dTear, 0.0), 0.22) * edgeGuard * open;

  vec3 flatCol = inked(col, dTear * 1.4);
  vec3 finalRgb = mix(mix(c2, col, clamp(body * 1.12, 0.0, 1.0)), flatCol, S);
  float finalAlpha = mix(max(body, softHalo), body, S);

  return vec4(finalRgb, clamp(finalAlpha, 0.0, 1.0));
}
`,
});
