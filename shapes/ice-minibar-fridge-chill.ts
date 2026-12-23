// Shapes for ice.minibar-fridge-chill: a minibar cabinet door pulling open from its rubber seal to spill
// a widening wedge of cold white light and frosty mist across the hotel carpet, then swinging shut.
//
// All curves are pure functions of U (0..1) and reach 0 smoothly before the end for zero pop or ghost.
import { defineShape } from '../core/define.ts';

/** Shared world-to-uv stage and door-swing geometry inputs read by all three shapes. */
const DOOR = {
  /** Quad half-width in world units. */
  hx: 2.15,
  /** Quad half-height in world units. */
  hy: 1.85,
  /** How far the light wedge reaches across the carpet, in world units. */
  len: 2.25,
  /** Height of the minibar cabinet door and vertical seal sliver, in world units. */
  doorH: 1.15,
  /** Peak angular/vertical half-spread of the light wedge, in world units. */
  sliver: 0.72,
  /** Glow intensity multiplier along the rubber seal and light beam. */
  glow: 1.0,
  /** Close speed multiplier (0.65..1.55): higher values narrow the wedge and shut the door sooner. */
  fadeSpd: 1.0,
  /** Vertical skew of the light wedge across the carpet (-0.35..0.35). */
  skew: 0.16,
  /** 1 for flat themes (fx.look.solid > 0); 0 for soft-light themes. */
  solid: 0,
  /** 1 in calm reduced-motion mode; 0 for full motion. */
  calm: 0,
  /** Per-play random seed offset in 0..1. */
  phase: 0,
};

// Shared SDF helpers and door-opening curve (0 shut -> 1 widest open -> 0 latched shut cleanly before U = 0.94).
const DOOR_GLSL = `
float sdRBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - max(b - vec2(r), vec2(0.01));
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
// Door opening factor in 0..1: pulls open briskly, pauses briefly as the sleepy guest peers in, then swings shut.
// fadeSpd shifts when the door begins narrowing back to shut (always 0 by U = 0.93).
float doorOpen(float u) {
  float peakAt = clamp(0.42 / pow(max(p_fadeSpd, 0.5), 0.45), 0.24, 0.50);
  float shutAt = clamp(0.92 / pow(max(p_fadeSpd, 0.5), 0.35), 0.62, 0.93);
  float openPhase = smoothstep(0.02, peakAt, u);
  float closePhase = 1.0 - smoothstep(peakAt + 0.06, shutAt, u);
  float v = openPhase * closePhase;
  return p_calm > 0.5 ? v * 0.85 : v;
}
// Overall cabinet presence envelope: appears cleanly at start and fades/shrinks cleanly to 0 before U = 0.95.
float sceneEnv(float u) {
  float shutAt = clamp(0.95 / pow(max(p_fadeSpd, 0.5), 0.22), 0.72, 0.95);
  return smoothstep(0.0, 0.10, u) * (1.0 - smoothstep(shutAt - 0.16, shutAt, u));
}
// World x of the vertical rubber seal seam.
float sealX() {
  return -0.34 * p_len;
}`;

export const minibarLightWedge = defineShape({
  name: 'minibar-light-wedge',
  about:
    'The widening and narrowing wedge of cold fridge light spilling past the rubber seal across the hotel carpet: ' +
    'c0 bright white seal core, c1 icy carpet light wedge, c2 frosty outer fringe and floor shafts.',
  params: {
    ...DOOR,
    /** Thinning handle for flat themes. */
    width: 0.1,
  },
  thin: 'width',
  glsl: `${DOOR_GLSL}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  vec2 w = uv * vec2(p_hx, p_hy);

  float openK = doorOpen(U);
  float g = clamp(p_glow, 0.25, 2.0);
  float sx = sealX();
  float dx = w.x - sx;

  // Wedge stretches from the seal (dx = 0) across the carpet with a gently curved far spill edge.
  float reachBase = max(p_len * (0.18 + 0.82 * openK), 0.08);
  float tRaw = clamp(dx / reachBase, 0.0, 1.25);

  // Wedge fans outward vertically from the door seal height as it crosses the carpet, narrowing back to a sliver on close!
  float halfStart = p_doorH * (0.36 + 0.11 * openK);
  float fanGrow = p_sliver * (0.05 + 0.95 * openK) * pow(clamp(tRaw, 0.0, 1.0), 0.88);
  float halfY = halfStart * (0.35 + 0.65 * openK) + fanGrow;
  float centerY = p_skew * dx * 0.44;
  float rayAng = clamp((w.y - centerY) / max(halfY, 0.08), -1.4, 1.4);

  // Slightly rounded far carpet edge so the wedge reads like real doorway light spilling onto a floor, not a flat cut box.
  float reachX = reachBase * (1.0 - 0.16 * clamp(rayAng * rayAng, 0.0, 1.0));
  float t = clamp(dx / max(reachX, 0.08), 0.0, 1.25);

  // Smooth signed distance to the curved-end light wedge, in world units.
  float dY = abs(w.y - centerY) - halfY;
  float dX = max(-dx, dx - reachX);
  float dWedge = (dY > 0.0 || dX > 0.0) ? length(vec2(max(dX, 0.0), max(dY, 0.0))) : max(dY, dX);
  float dUv = dWedge / max(p_hy, 0.1);

  float alongFade = 1.0 - smoothstep(0.16, 1.0, t);
  float rays = 0.68 + 0.32 * sin(rayAng * 8.5 + p_phase * TURN) * (1.0 - 0.45 * t);

  // Soft themes: radiant wedge brightest at the seal threshold and softening gently across the dim carpet.
  float bodySoft = fillw(dUv, 0.45) * (0.20 + 0.80 * alongFade) * rays * clamp(0.55 + 0.45 * g, 0.3, 1.45);
  float haloSoft = (1.0 - S) * EDGE * 0.54 * min(g, 1.4) * halo(max(dUv, 0.0), 0.14 * (0.4 + 0.6 * openK)) * (1.0 - smoothstep(0.52, 1.05, t));

  // Hot bright threshold sliver right where the wedge slips past the rubber door seal!
  float dSliver = sdSeg(w, vec2(sx + 0.03, -halfStart * 0.94), vec2(sx + 0.03, halfStart * 0.94)) / max(p_hy, 0.1);
  float sliverW = max((0.024 + 0.068 * openK * clamp(g * 0.65, 0.25, 1.35)) / max(p_hy, 0.1), 0.85 * PIXEL * S);
  float sliverA = max(fillw(dSliver - sliverW, 0.28), (1.0 - S) * EDGE * 0.92 * halo(max(dSliver - sliverW * 0.4, 0.0), sliverW * 3.2)) * smoothstep(0.02, 0.14, openK);

  // Flat themes (toon/pixel): crisp solid cel-shaded wedge that widens and narrows cleanly to zero!
  float flatOn = step(0.10, openK);
  float bodySolid = fillw(dUv, 0.24) * flatOn;

  float edgeGuard = (1.0 - smoothstep(0.82, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.82, 0.98, abs(uv.y)));
  float aSoft = clamp(max(max(bodySoft, haloSoft), sliverA) * smoothstep(0.01, 0.12, openK), 0.0, 1.0) * edgeGuard;
  float aSolid = clamp(max(bodySolid, sliverA * flatOn), 0.0, 1.0) * edgeGuard;
  float a = mix(aSoft, aSolid, S);

  // Colour progression: c0 hot white doorway sliver -> c1 icy light wedge -> c2 frosty outer carpet fringe + diagonal rays.
  float rayStripe = S * step(0.62, sin(rayAng * 5.0)) * step(0.22, t);
  float fringe = smoothstep(0.50, 0.96, abs(rayAng)) * 0.72 + smoothstep(0.45, 0.96, t) * 0.68;
  float fringeS = mix(fringe, clamp(step(0.58, fringe) * 0.9 + rayStripe * 0.55, 0.0, 1.0), S * 0.85);
  vec3 col = mix(c1, c2, clamp(fringeS, 0.0, 1.0));
  float hot = clamp((1.0 - smoothstep(0.0, 0.34, t)) * (0.65 + 0.35 * min(g, 1.4)) + sliverA * 0.85, 0.0, 1.0);
  col = mix(col, c0, mix(hot, step(0.54, hot) * 0.92, S * 0.82));

  float on = step(mix(1e-4, 0.5 * px, S), p_width);
  return vec4(col, a * on);
}`,
});

export const minibarChillMist = defineShape({
  name: 'minibar-chill-mist',
  about:
    'Billowing low clouds of cold fridge mist pouring out along the lower carpet edge of the light wedge: ' +
    'c0 frosty mist crest, c1 icy vapour puffs, c2 deeper cold floor shadow.',
  params: {
    ...DOOR,
    /** Volume and reach of the rolling cold mist (0.2..1.8). */
    mist: 1.0,
    /** Thinning handle for flat themes. */
    width: 0.08,
  },
  thin: 'width',
  glsl: `${DOOR_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  vec2 w = uv * vec2(p_hx, p_hy);

  // Mist pours out just after the door cracks open and shrinks/curls back cleanly before U = 0.92.
  float openK = doorOpen(clamp(U - 0.04, 0.0, 1.0));
  float mStr = clamp(p_mist, 0.15, 2.0);
  float sx = sealX();
  float reach = max(p_len * (0.18 + 0.68 * openK) * (0.65 + 0.28 * mStr), 0.12);
  float baseY = -p_doorH * 0.44;
  float puffR = (0.15 + 0.18 * mStr) * (0.35 + 0.65 * openK);
  float drift = p_calm > 0.5 ? 0.0 : U * 0.38;

  // 4 overlapping billowing cold-vapour lobes rolling outward along the lower edge of the light wedge!
  float dMist = 1e4;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float frac = (fi + 0.35) / 4.0;
    float cx = sx + 0.12 + reach * frac + drift * (0.15 + 0.25 * frac);
    float cy = baseY + p_skew * (cx - sx) * 0.44 + 0.06 * sin(fi * 2.1 + p_phase * 6.2831853) - 0.05 * frac * p_sliver * openK;
    float r = puffR * (1.12 - 0.42 * frac);
    vec2 lp = (w - vec2(cx, cy)) / vec2(1.42, 0.78);
    float dLobe = (length(lp) - r) * 0.85;
    dMist = smin(dMist, dLobe, 0.14);
  }

  float dUv = dMist / max(p_hy, 0.1);
  float edgeGuard = (1.0 - smoothstep(0.80, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.80, 0.98, abs(uv.y)));
  float env = smoothstep(0.05, 0.24, openK);
  float n = fbm(vec2((w.x - sx) * 2.6 - drift * 2.0 + p_phase * 7.1, (w.y - baseY) * 3.4));

  float aSoft = fillw(dUv, 0.68) * env * clamp(0.35 + 0.42 * mStr, 0.2, 0.92) * (0.62 + 0.38 * n) * edgeGuard;
  float aSolid = fillw(dUv, 0.22) * step(0.18, openK) * edgeGuard;
  float a = mix(aSoft, aSolid, S);

  float crest = clamp(smoothstep(-puffR * 0.5, puffR * 0.5, w.y - baseY) * 0.75 + 0.25 * n, 0.0, 1.0);
  vec3 col = mix(c2, c1, mix(crest, step(0.38, crest), S * 0.75));
  col = mix(col, c0, mix(smoothstep(0.55, 0.95, crest), step(0.68, crest), S * 0.75) * 0.85);

  float on = step(mix(1e-4, 0.5 * px, S), p_width);
  return vec4(inked(col, S > 0.5 ? dUv * 1.15 : -1.0), a * on);
}`,
});

export const minibarDoorSeal = defineShape({
  name: 'minibar-door-seal',
  about:
    'The chilled minibar cabinet housing, magnetic rubber gasket seal, and top-hinged swinging door leaf with metallic handle: ' +
    'c0 deep chilled cabinet housing, c1 icy interior jamb glow, c2 frosted gasket trim & door handle.',
  params: {
    ...DOOR,
    /** Frame width for flat-theme thinning. */
    width: 0.1,
  },
  thin: 'width',
  glsl: `${DOOR_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  vec2 w = uv * vec2(p_hx, p_hy);

  float env = sceneEnv(U);
  float openK = doorOpen(U);
  float sx = sealX();
  float halfH = p_doorH * 0.52 * (0.45 + 0.55 * env);
  float cabW = 0.28 * (0.45 + 0.55 * env);

  // 1. Stationary chilled minibar cabinet box on the left of the seal seam.
  vec2 cabP = w - vec2(sx - cabW - 0.03, 0.0);
  float dCab = sdRBox(cabP, vec2(cabW, halfH), 0.055);

  // 2. Vertical magnetic rubber gasket seal along the cabinet opening edge.
  vec2 sealP = w - vec2(sx - 0.015, 0.0);
  float dSeal = sdRBox(sealP, vec2(0.048, halfH * 0.97), 0.02);

  // 3. Connected swinging minibar door hinged at the upper-right cabinet corner (sx, +halfH)!
  // Closed (-PI/2) flush against the rubber seal; swings wide open along the upper rim of the light wedge so it frames the spill cleanly.
  vec2 hinge = vec2(sx + 0.01, halfH * 0.96);
  float openAng = 0.18 + 0.26 * clamp(p_sliver, 0.25, 1.3) + p_skew * 0.35;
  float swingAng = mix(-1.5707963, openAng, pow(openK, 0.72));
  float doorLen = halfH * (1.92 - 0.35 * openK);
  vec2 doorDir = vec2(cos(swingAng), sin(swingAng));
  vec2 doorTip = hinge + doorDir * doorLen;
  float dDoorLeaf = sdSeg(w, hinge, doorTip) - 0.062;
  // Crisp metallic pull-handle near the outer end of the swinging door leaf.
  vec2 perp = vec2(-doorDir.y, doorDir.x);
  vec2 hA = hinge + doorDir * (doorLen * 0.70) + perp * 0.065;
  vec2 hB = hinge + doorDir * (doorLen * 0.88) + perp * 0.065;
  float dHandle = sdSeg(w, hA, hB) - 0.022;

  float dAll = min(min(dCab, dSeal), min(dDoorLeaf, dHandle));
  float dAllUv = dAll / max(p_hy, 0.1);

  float allA = fillw(dAllUv, 0.34);
  float sealA = fillw(dSeal / max(p_hy, 0.1), 0.24);
  float leafA = fillw(dDoorLeaf / max(p_hy, 0.1), 0.24);
  float handleA = fillw(dHandle / max(p_hy, 0.1), 0.20);

  // Interior cold light catching the cabinet jamb bevel and inner face of the swinging door!
  float innerSheen = smoothstep(-cabW, cabW, cabP.x);
  vec3 cabCol = mix(c0 * 0.74, c0, 0.38 + 0.62 * innerSheen);
  vec3 col = mix(cabCol, c1, innerSheen * 0.52 * (0.35 + 0.65 * openK));
  col = mix(col, mix(c0, c2, 0.68), sealA * 0.88);
  // Inner face of the door leaf (side facing the light wedge) catches cool c1/c2 light.
  float innerSide = dot(w - hinge, -perp);
  vec3 leafCol = mix(c0, c1, smoothstep(-0.04, 0.05, innerSide) * (0.48 + 0.52 * openK));
  col = mix(col, leafCol, leafA * 0.94);
  col = mix(col, c2, handleA * 0.96);

  float vis = mix(env, step(0.14, env), S);
  float on = step(mix(1e-4, 0.5 * px, S), p_width);
  return vec4(inked(col, dAllUv), allA * vis * on);
}`,
});
