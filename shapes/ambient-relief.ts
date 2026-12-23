// Cast shadow patterns in raking light: shadow body, lit rim edge and a sweeping band of light.
// Three modes share one coordinate frame and live light motion, so shadow, edge and light always line up.
import { defineShape } from '../core/define.ts';

export const reliefRake = defineShape({
  name: 'relief-rake',
  about:
    'Cast shadows in raking light across four shapes (0 parallel bands/bars, 1 puppet silhouette, 2 carved panel ' +
    'relief, 3 passing cloud blobs). mode 0: cast shadow (c0); mode 1: lit edge (c0); mode 2: sweeping light band (c0).',
  params: {
    /** Packed mode: shape * 4 + layerMode (shape: 0 band, 1 silhouette, 2 edge/relief, 3 cloud blob; layerMode: 0 shadow, 1 lit edge, 2 light wash). */
    mode: 8,
    cols: 3,
    rows: 3,
    /** Groove or gap width, as a share of a cell. */
    gap: 0.25,
    /** Base direction the shadows fall, in radians (the light is the other way). */
    ang: -0.7,
    /** Continuous angular speed of the virtual light, in radians per second. */
    angSpd: 0,
    /** Pendulum sway amplitude, 0..1. */
    sway: 0,
    /** Pattern drift speed across the surface, -1..1. */
    drift: 0,
    /** Unsteady light flicker depth, 0..1. */
    flicker: 0,
    /** Penumbra softness, 0..1 (0.25 matches default fill softness). */
    soft: 0.25,
    /** Elapsed time offset in seconds so phase transitions keep continuous motion. */
    tOff: 0,
    /** Shadow length / reach, 0..1. */
    len: 0.8,
    /** Lit edge width (layerMode 1) or light band half-width (layerMode 2). */
    edge: 0.7,
    /** Centre of the light band along the light's direction, -1..1 across the quad. */
    sweep: 0,
    /** Everything above scaled together, 0..1: a flat style thins a fading layer by this. */
    grow: 1,
  },
  thin: 'grow',
  glsl: `
float reliefBox(vec2 p, vec2 hs) {
  vec2 d = abs(p) - hs;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
float sdCap(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float shadowFill(float d, float soft) {
  if (EDGE < 0.2) {
    return fill(d - max(soft - 0.25, 0.0) * 0.055);
  }
  if (soft <= 0.25) {
    float s = mix(0.05, 1.0, clamp(soft / 0.25, 0.0, 1.0));
    return fillw(d, s);
  }
  float t = (soft - 0.25) / 0.75;
  float wIn = EDGE * 0.12 * mix(2.0, 1.35, t) + t * 0.10;
  float wOut = t * 0.20;
  return 1.0 - smoothstep(-wIn, wOut, d);
}
float puppetSdf(vec2 p, float wave) {
  // Dramatic cast shadow silhouette: flared cloak base, broad shoulders, hooded head, bent gesturing arms.
  float ty = clamp((p.y + 0.56) / 0.70, 0.0, 1.0);
  float torsoR = mix(0.23, 0.11, ty) + 0.05 * smoothstep(0.65, 1.0, ty);
  float torso = sdCap(p, vec2(0.0, -0.56), vec2(0.0, 0.14), torsoR);
  float shoulders = sdCap(p, vec2(-0.17, 0.11), vec2(0.17, 0.11), 0.075);
  float head = length(p - vec2(0.025 * wave, 0.34)) - 0.13;
  // Bent left arm raised in gesture (upper arm + angled forearm + hand).
  vec2 elbL = vec2(-0.27, 0.17 + 0.06 * wave);
  vec2 handL = vec2(-0.36, 0.38 + 0.12 * wave);
  float armL = smin(sdCap(p, vec2(-0.15, 0.11), elbL, 0.055), sdCap(p, elbL, handL, 0.042), 0.03);
  // Bent right arm reaching out with cloak sleeve.
  vec2 elbR = vec2(0.28, 0.06 - 0.05 * wave);
  vec2 handR = vec2(0.41, 0.22 - 0.11 * wave);
  float armR = smin(sdCap(p, vec2(0.15, 0.10), elbR, 0.055), sdCap(p, elbR, handR, 0.042), 0.03);
  float d = smin(torso, shoulders, 0.05);
  d = smin(d, head, 0.045);
  d = smin(d, armL, 0.04);
  d = smin(d, armR, 0.04);
  return d;
}
float cloudCluster(vec2 uv, vec2 dir, vec2 perp, float cols, float liveLen, float driftShift) {
  float d = 10.0;
  float n = clamp(floor(cols + 0.5), 1.0, 6.0);
  float stretch = 0.65 + 0.55 * liveLen;
  float baseR = mix(0.32, 0.18, (n - 1.0) / 5.0);
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float on = step(fi, n - 0.5);
    float s1 = fract(sin(fi * 12.9898 + PLAY * 37.719) * 43758.5453);
    float s2 = fract(sin(fi * 78.233 + PLAY * 19.317) * 43758.5453);
    float s3 = fract(sin(fi * 45.164 + PLAY * 91.113) * 43758.5453);
    float cAlong = mod((s1 * 2.0 - 1.0) * 0.68 + driftShift + 1.15, 2.3) - 1.15;
    float cAcross = (n < 1.5) ? 0.0 : mix(-0.50, 0.50, fi / max(n - 1.0, 1.0)) + (s2 - 0.5) * 0.24;
    vec2 center = dir * cAlong + perp * cAcross;
    vec2 rel = uv - center;
    vec2 lp = vec2(dot(rel, dir) / stretch, dot(rel, perp));
    float r = baseR * (0.85 + 0.30 * s2);
    // Four asymmetric billowy cloud lobes merged smoothly.
    float c0d = length(lp) - r;
    float c1d = length(lp - vec2(r * 0.72, r * 0.22)) - r * 0.68;
    float c2d = length(lp - vec2(-r * 0.66, r * 0.12)) - r * 0.64;
    float c3d = length(lp - vec2(r * (s3 - 0.5) * 0.6, -r * 0.48)) - r * 0.56;
    float puff = smin(smin(c0d, c1d, r * 0.32), smin(c2d, c3d, r * 0.32), r * 0.35);
    d = mix(d, smin(d, puff, 0.10), on);
  }
  // Gentle organic cloud-edge billow without noisy grain.
  float wisp = (vnoise(uv * 2.8 + vec2(driftShift * 1.4, PLAY * 5.0)) - 0.5) * 0.09;
  return d + wisp;
}
vec4 shape(vec2 uv) {
  float mCode = floor(p_mode + 0.5);
  float layerMode = mod(mCode, 4.0);
  float shapeId = floor(mCode / 4.0);
  float tNow = T + p_tOff;
  float swayOsc = sin(tNow * 2.5 + PLAY * 6.28318);
  float swayCos = cos(tNow * 2.5 + PLAY * 6.28318);
  float liveAng = p_ang + p_angSpd * tNow + p_sway * 0.62 * swayOsc;
  vec2 dir = vec2(cos(liveAng), sin(liveAng));
  vec2 perp = vec2(-dir.y, dir.x);
  // Multi-harmonic flicker kept safely below 3 Hz.
  float flkWave = 0.5 + 0.5 * sin(tNow * 11.5 + PLAY * 6.28318) * cos(tNow * 5.3 + PLAY * 3.14159);
  float flk = mix(1.0, 0.35 + 0.65 * flkWave, p_flicker);
  float lenScale = (1.0 + 0.20 * p_sway * swayCos) * mix(1.0, 0.72 + 0.42 * flkWave, p_flicker);
  float liveLen = clamp(p_len * p_grow * lenScale, 0.0, 1.35);
  float liveEdge = p_edge * p_grow * mix(1.0, 0.55 + 0.65 * flkWave, p_flicker);
  float liveWide = p_edge * p_grow * mix(1.0, 0.80 + 0.35 * flkWave, p_flicker);
  float m = max(abs(uv.x), abs(uv.y));
  float rad = length(uv);
  float inside = step(m, 0.999);
  float isPanel = step(1.5, shapeId) * step(shapeId, 2.5);
  float washSq = mix(step(m, 0.96), 1.0 - smoothstep(0.78, 0.98, m), step(0.2, EDGE));
  float washRnd = mix(step(rad, 0.94), 1.0 - smoothstep(0.62, 0.96, rad), step(0.2, EDGE));
  float washFade = mix(washRnd, washSq, isPanel);
  float frameFade = mix(step(rad, 0.92), 1.0 - smoothstep(0.64, 0.94, rad), step(0.2, EDGE));

  // Mode 2: sweeping band of light across the surface (shared across all four shadow shapes).
  if (layerMode > 1.5) {
    vec2 sun = -dir;
    float along = dot(uv, sun);
    float across = dot(uv, vec2(-sun.y, sun.x)) - p_drift * tNow * 0.6;
    float sweepPos = p_sweep + p_sway * 0.30 * swayOsc + 0.18 * sin(p_drift * tNow * 1.8) * step(0.001, abs(p_drift));
    float band = abs(along - sweepPos) / max(liveWide, 0.02);
    float soft = exp(-band * band * 2.2) * 0.38 * flk;
    float stripe = step(band, 1.0) * step(fract(across * 2.2 + 0.25), 0.2);
    float a = mix(stripe, soft, step(0.2, EDGE)) * washFade;
    return vec4(c0, a);
  }

  // Shape 0: parallel cast shadow bands / bars (blinds, grates, flickering fence bars).
  if (shapeId < 0.5) {
    float cols = clamp(floor(p_cols + 0.5), 1.0, 6.0);
    float pitch = 1.65 / cols;
    float uBar = dot(uv, perp) - p_drift * tNow * 0.68 - p_sway * 0.22 * swayOsc;
    float cell = mod(uBar + 0.5 * pitch, pitch) - 0.5 * pitch;
    float barW = pitch * clamp(0.14 + 0.32 * liveLen * (1.0 - 0.42 * p_gap), 0.03, 0.46);
    float discD = rad - 0.88;
    if (layerMode < 0.5) {
      float barD = max(abs(cell) - barW, discD);
      float a = shadowFill(barD, p_soft) * frameFade * smoothstep(0.0, 0.04, liveLen) * flk;
      return vec4(c0, a);
    }
    float edgeW = max(pitch * 0.075 * liveEdge, 1.5 * PIXEL * step(0.0001, liveEdge));
    float edgeD = max(abs(cell + barW) - edgeW, discD);
    float lit = fillw(edgeD, 0.35) * frameFade * smoothstep(0.0, 0.04, liveEdge) * flk;
    return vec4(c0, lit);
  }

  // Shape 1: cast silhouette puppet(s) projected and stretched along the light direction.
  if (shapeId < 1.5) {
    float cols = clamp(floor(p_cols + 0.5), 1.0, 6.0);
    float stretch = 0.58 + 0.68 * liveLen;
    float wave = swayOsc * (0.35 + 0.65 * p_sway) + 0.25 * p_flicker * (flkWave - 0.5);
    // Orient the puppet upright along -dir so its head and gesturing arms rise away from the light.
    vec2 upAxis = -dir;
    vec2 rightAxis = vec2(upAxis.y, -upAxis.x);
    float uAcross = dot(uv, rightAxis) - p_drift * tNow * 0.62;
    float uAlong = dot(uv, upAxis);
    vec2 q;
    if (cols < 1.5) {
      float wrapped = abs(p_drift) > 0.001 ? (mod(uAcross + 1.0, 2.0) - 1.0) : uAcross;
      q = vec2(wrapped, uAlong / stretch);
    } else {
      float span = 1.68 / cols;
      float cx = mod(uAcross + 0.5 * span, span) - 0.5 * span;
      float sc = max(0.32, 1.0 / (0.65 + 0.35 * cols));
      q = vec2(cx / sc, uAlong / (stretch * sc));
    }
    q.x -= (q.y + 0.45) * 0.22 * p_sway * swayOsc;
    float dSil = puppetSdf(q, wave);
    if (layerMode < 0.5) {
      float a = shadowFill(dSil, p_soft) * frameFade * smoothstep(0.0, 0.04, liveLen) * flk;
      return vec4(c0, a);
    }
    float rimW = max(0.045 * liveEdge, 1.5 * PIXEL * step(0.0001, liveEdge));
    float dShift = puppetSdf(q - vec2(rimW * 0.7, rimW * 0.7), wave);
    float lit = fillw(dSil, 0.32) * (1.0 - fillw(dShift, 0.32)) * frameFade * smoothstep(0.0, 0.04, liveEdge) * flk * 0.85;
    return vec4(c0, lit);
  }

  // Shape 3: passing cloud shadow blobs drifting across the ground.
  if (shapeId > 2.5) {
    float driftShift = p_drift * tNow * 0.65 + p_sway * 0.18 * swayOsc;
    float dCloud = cloudCluster(uv, dir, perp, p_cols, liveLen, driftShift);
    if (layerMode < 0.5) {
      float a = shadowFill(dCloud, p_soft) * frameFade * smoothstep(0.0, 0.04, liveLen) * flk;
      return vec4(c0, a);
    }
    float rimW = max(0.055 * liveEdge, 1.5 * PIXEL * step(0.0001, liveEdge));
    float dShift = cloudCluster(uv - dir * rimW, dir, perp, p_cols, liveLen, driftShift);
    float rimSoft = 0.45 + p_soft * 1.1;
    float lit = fillw(dCloud, rimSoft) * (1.0 - fillw(dShift, rimSoft)) * frameFade * smoothstep(0.0, 0.04, liveEdge) * flk * 0.6;
    return vec4(c0, lit);
  }

  // Shape 2 (default): carved panel field in raking light.
  vec2 cells = vec2(max(p_cols, 1.0), max(p_rows, 1.0));
  vec2 cs = 2.0 / cells;
  vec2 q = (uv * 0.5 + 0.5) * cells - dir * (p_drift * tNow * 0.72);
  vec2 f = (fract(q) - 0.5) * cs;
  float gap = p_gap * 0.5 * min(cs.x, cs.y);
  vec2 hs = cs * 0.5 - vec2(gap);
  float dp = reliefBox(f, hs);
  if (layerMode < 0.5) {
    float ds = reliefBox(f - dir * gap * liveLen, hs);
    float panelCut = 1.0 - fillw(dp, mix(0.06, 1.0, clamp(p_soft / 0.25, 0.0, 1.0)));
    float a = shadowFill(ds, p_soft) * panelCut * inside * smoothstep(0.0, 0.04, liveLen) * flk;
    return vec4(c0, a);
  }
  float w = max(gap * liveEdge, 1.5 * PIXEL * step(0.0001, liveEdge));
  float lit = fill(dp) * (1.0 - fill(reliefBox(f - dir * w, hs))) * inside * smoothstep(0.0, 0.04, liveEdge) * flk;
  return vec4(c0, lit);
}`,
});
