// Shapes for a lighthouse beam sweeping beneath a storm-cloud deck:
// cloudBank is the ordinary-shape fallback for the ray-marched cloud volumes (lit from below by the beacon),
// beamFan is the sweeping light cone, beamSpot is the pool it throws on the cloud underside, seaShimmer is the
// ground-plane reflection on the water and lighthouse is the tower prop.
import { defineShape } from '../core/define.ts';

export const cloudBank = defineShape({
  name: 'lh-cloud-bank',
  about: 'A rolling cloud bank with a flat base and a bright underside facing a light: c0 lit crests, c1 body, c2 shadowed folds.',
  params: { light: 2.2, lit: 0.45, age: 0.1, relief: 1 },
  glsl: `
float lhcPuff(vec2 q, vec2 c, float r) { return length(q - c) - r; }
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float n = 0.62 * fbm(q * vec2(2.4, 3.0) + vec2(SEED * 13.0, 3.7 + p_age * 0.9)) + 0.38 * vnoise(q * vec2(4.6, 5.2) + vec2(SEED * 7.0, 1.3 - p_age * 1.1));
  float n2 = 0.6 * fbm(q * vec2(3.8, 4.4) + vec2(SEED * 9.0 + 11.0, -2.3 + p_age * 1.3)) + 0.4 * vnoise(q * vec2(3.8, 4.4) + 7.4);
  float d = lhcPuff(q, vec2(0.0, -0.08), 0.64);
  d = min(d, lhcPuff(q, vec2(-0.52, -0.16), 0.44));
  d = min(d, lhcPuff(q, vec2(0.54, -0.14), 0.46));
  d = min(d, lhcPuff(q, vec2(-0.26, 0.26), 0.4));
  d = min(d, lhcPuff(q, vec2(0.3, 0.24), 0.42));
  d = min(d, lhcPuff(q, vec2(0.02, 0.44), 0.34));
  d += (n - 0.5) * 0.24 * p_relief;
  d = max(d, -(q.y + 0.66));
  d = max(d, abs(q.x) - 0.94);
  d = max(d, q.y - 0.94);
  d = max(d, 0.02 - max(SIZE.x, SIZE.y));
  vec2 l = vec2(cos(p_light), sin(p_light));
  vec2 toQ = vec2(q.x, q.y + 0.24);
  float facing = clamp(dot(toQ, l) / max(length(toQ), 0.1) * 0.5 + 0.5, 0.0, 1.0);
  float low = clamp((q.y + 0.68) * 0.85, 0.0, 1.0);
  float crest = clamp(0.54 - 0.34 * low + (n2 - 0.5) * 0.95, 0.0, 1.0);
  float underLit = clamp(p_lit * 1.3 * (0.5 + 0.5 * facing) * (1.0 - 0.55 * low) * (0.65 + 0.7 * n2), 0.0, 1.0);
  vec3 col = mix(c0, c1, smoothstep(0.16, 0.78, crest));
  col = mix(col, c2, clamp(underLit * 1.25, 0.0, 1.0));
  float soft = step(0.2, EDGE);
  float aFlat = fillw(d, 0.92);
  float aSoft = 1.0 - smoothstep(-0.35 * EDGE, 0.0, d);
  return vec4(col, mix(aFlat, aSoft, soft));
}`,
});

export const beamFan = defineShape({
  name: 'lh-beam-fan',
  about: 'A light cone with its apex at uv.x = -1: a bright axis core fading to a soft rim, with radiating shafts.',
  params: { rays: 0.75, fade: 0.9, core: 1, motion: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float t = clamp((uv.x + 1.0) * 0.5, 0.0, 1.0);
  float hw = 0.035 + 0.965 * t;
  float ay = abs(uv.y);
  float across = clamp(1.0 - ay / max(hw, 0.001), 0.0, 1.0);
  float d = ay - hw;
  float ang = atan(uv.y, max(uv.x + 1.0, 0.015));
  float tt = T * p_motion;
  float rayA = vnoise(vec2(ang * 9.0 + SEED * 5.0, t * 2.2 - tt * 0.9));
  float rayB = vnoise(vec2(ang * 23.0 + SEED * 11.0, t * 4.5 - tt * 1.6));
  float rays = (0.62 + 0.38 * rayA) * (0.86 + 0.14 * rayB);
  float shafts = mix(1.0, rays, clamp(p_rays, 0.0, 1.0));
  float along = mix(1.0, max(0.0, 1.0 - t), clamp(p_fade, 0.0, 1.0)) * (1.0 - smoothstep(0.84, 1.0, t));
  float beam = pow(across, 0.72) * along * shafts;
  vec3 col = mix(c2, c1, smoothstep(0.05, 0.62, across));
  col = mix(col, c0, smoothstep(0.42, 1.0, across) * clamp(p_core, 0.0, 1.0) * clamp(0.55 + 0.45 * shafts, 0.0, 1.0));
  float soft = step(0.2, EDGE);
  float inset = max(0.02 - t, t - 0.985);
  float dd = max(max(d, inset), 0.02 - max(SIZE.x, SIZE.y));
  float aSoft = clamp(beam * 1.45, 0.0, 1.0) * fillw(dd, 0.72);
  float aFlat = fillw(dd, 0.95);
  return vec4(col, mix(aFlat, aSoft, soft));
}`,
});

export const beamSpot = defineShape({
  name: 'lh-beam-spot',
  about: 'The irregular bright pool a sweeping beam throws on a cloud underside: c0 hot centre, c1 glow, c2 outer spill.',
  params: { rays: 0.55, motion: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(0.86, 1.1);
  float r = length(q);
  float ang = atan(uv.y, uv.x);
  float tt = T * p_motion;
  float n = 0.6 * vnoise(vec2(ang * 3.0 + SEED * 7.0, r * 1.4 - tt * 0.5)) + 0.4 * vnoise(vec2(ang * 7.0 - SEED * 3.0, r * 2.6 + tt * 0.7));
  float rays = 1.0 - p_rays * 0.5 * (1.0 - n);
  float edgeR = 0.67 + 0.16 * (n - 0.5) * 2.0;
  float d = max(r / max(rays, 0.35) - edgeR, 0.02 - max(SIZE.x, SIZE.y));
  float soft = step(0.2, EDGE);
  float aSoft = pow(clamp(1.0 - r / max(edgeR, 0.1), 0.0, 1.0), 1.7);
  float aFlat = fillw(d, 0.95);
  float core = clamp(1.0 - r / max(edgeR, 0.1), 0.0, 1.0);
  vec3 col = mix(c1, c0, clamp(core * 1.25, 0.0, 1.0));
  col = mix(c2, col, smoothstep(0.0, 0.42, core));
  return vec4(col, mix(aFlat, aSoft, soft));
}`,
});

export const seaShimmer = defineShape({
  name: 'lh-sea-shimmer',
  about: 'A ground-plane patch of water with ripple bands and a reflection pool that slides sideways with the beam.',
  params: { glide: 0, phase: 0, ripples: 8, lift: 1, motion: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float r = length(q * vec2(0.82, 0.94));
  float tt = T * p_motion;
  float waveA = vnoise(vec2(q.x * 2.6 + p_phase * 2.0 + SEED * 5.0, q.y * p_ripples + tt * 0.5));
  float waveB = vnoise(vec2(q.x * 5.4 - p_phase * 1.4, q.y * p_ripples * 2.0 - tt * 0.75));
  float crest = clamp(waveA * 0.68 + waveB * 0.5, 0.0, 1.0);
  float cx = p_glide * 0.62;
  float pool = clamp(1.0 - length(vec2((q.x - cx) / 0.36, (q.y - 0.1) / 0.82)), 0.0, 1.0);
  float lit = clamp(pow(pool, 1.5) * 1.4 * p_lift, 0.0, 1.0);
  float glint = lit * smoothstep(0.38, 0.82, crest);
  float bands = smoothstep(0.34, 0.78, crest);
  vec3 col = mix(c2, c1, 0.18 + 0.42 * bands);
  col = mix(col, c0, clamp(lit * 0.6 + glint * 1.1, 0.0, 1.0));
  float soft = step(0.2, EDGE);
  float aSoft = clamp(1.0 - r / 0.8, 0.0, 1.0) * (0.3 + 0.7 * clamp(0.35 + lit * 0.8 + glint * 0.6, 0.0, 1.0)) * step(0.02, max(SIZE.x, SIZE.y));
  float aFlat = fillw(max(r - 0.78, 0.02 - max(SIZE.x, SIZE.y)), 0.95);
  return vec4(col, mix(aFlat, aSoft, soft));
}`,
});

export const lighthouse = defineShape({
  name: 'lh-tower',
  about: 'A banded lighthouse on a rock crag with a gallery, glass lantern room and peaked roof, lit from one side.',
  params: { side: 0, lit: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float px = PLAY * 17.0;
  // rock crag base
  float rockTop = -0.70 + 0.09 * vnoise(vec2(x * 5.0 + px, 2.3)) - 0.22 * x * x;
  float dRock = max(max(y - rockTop, abs(x) - 0.93), -0.96 - y);
  // tapered tower body
  float botY = -0.70;
  float topY = 0.30;
  float ty = clamp((y - botY) / (topY - botY), 0.0, 1.0);
  float hw = mix(0.43, 0.24, ty);
  float dBody = max(max(abs(x) - hw, botY - y), y - topY);
  // gallery deck
  float dGallery = max(max(abs(x) - 0.31, 0.30 - y), y - 0.365);
  // lantern room
  float dLant = max(max(abs(x) - 0.18, 0.365 - y), y - 0.66);
  // peaked roof
  float roofT = clamp((y - 0.66) / 0.24, 0.0, 1.0);
  float roofW = mix(0.21, 0.0, roofT);
  float dRoof = max(max(abs(x) - roofW, 0.66 - y), y - 0.90);
  // finial
  float dfin = max(abs(x) - 0.022, max(0.88 - y, y - 0.955));
  float d = min(min(dRock, dBody), min(min(dGallery, dLant), min(dRoof, dfin)));
  d = max(d, 0.02 - max(SIZE.x, SIZE.y));
  float litSide = clamp(0.5 + 0.9 * x * p_side, 0.0, 1.0);
  float wheel = clamp(p_lit, 0.0, 1.0);
  float rn = vnoise(vec2(x * 6.0 + px, y * 5.0 + 1.7));
  vec3 rockCol = mix(c1, c0, clamp(0.15 + 0.45 * litSide * wheel + 0.22 * rn, 0.0, 1.0));
  float band = step(0.5, fract((y - botY) * 3.4));
  vec3 stone = mix(c1, c0, clamp(0.18 + 0.6 * litSide * (0.4 + 0.6 * wheel), 0.0, 1.0));
  vec3 stripe = mix(c2, c0, 0.25 * litSide * wheel);
  vec3 bodyCol = mix(stone, stripe, band * 0.9);
  vec3 deckCol = mix(c1, c0, clamp(0.25 + 0.55 * litSide, 0.0, 1.0));
  vec3 roofCol = mix(c1, c0, clamp(0.15 + 0.55 * litSide * wheel, 0.0, 1.0));
  float bar = 1.0 - smoothstep(0.010, 0.022, abs(x));
  float sideFrame = smoothstep(0.135, 0.165, abs(x));
  float rail = max(1.0 - smoothstep(0.41, 0.44, y), smoothstep(0.62, 0.65, y));
  float frame = clamp(max(bar, sideFrame) + rail, 0.0, 1.0);
  vec3 glass = mix(c2, c0, clamp(0.35 + 0.5 * wheel, 0.0, 1.0));
  vec3 lantCol = mix(glass, c1, frame);
  vec3 col = rockCol;
  col = mix(col, bodyCol, fillw(dBody, 0.9));
  col = mix(col, deckCol, fillw(dGallery, 0.9));
  col = mix(col, lantCol, fillw(dLant, 0.9));
  col = mix(col, roofCol, fillw(dRoof, 0.9));
  col = mix(col, deckCol, fillw(dfin, 0.9));
  return vec4(inked(col, d), fillw(d, 0.9));
}`,
});
