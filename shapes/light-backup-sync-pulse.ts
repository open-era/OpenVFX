// Custom shapes for light.backup-sync-pulse: a brass checkpoint lantern, star wake flare, segmented sync halo and flagstone ring.
import { defineShape } from '../core/define.ts';

/**
 * A trailside brass checkpoint lantern: peaked brass cap with bail ring, faceted luminous glass chamber with
 * vertical mullions, glowing teardrop wick flame inside and grounded brass plinth.
 * Colour roles: c0 luminous glass/flame, c1 brass frame/cap/plinth, c2 hot wick core.
 */
export const brassLantern = defineShape({
  name: 'brass-lantern',
  about: 'A faceted brass checkpoint lantern with peaked cap, vertical mullions, glowing glass panes (c0), brass body (c1) and hot wick flame (c2).',
  params: { glowAmt: 0.85, flame: 0.9, open: 1, bloom: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float s = max(p_open, 0.001);
  vec2 q = uv / s;

  // Glass chamber: slightly tapered hexagon/rectangle body from y = -0.36 to +0.26.
  float taper = 1.0 - 0.14 * clamp((q.y + 0.36) / 0.62, 0.0, 1.0);
  float glassHalfW = 0.34 * taper;
  vec2 gb = abs(vec2(q.x, q.y + 0.05)) - vec2(glassHalfW, 0.31);
  float dGlass = length(max(gb, 0.0)) + min(max(gb.x, gb.y), 0.0) - 0.03;

  // Brass plinth base below the glass (y = -0.56 to -0.34).
  vec2 bb = abs(vec2(q.x, q.y + 0.45)) - vec2(0.42, 0.105);
  float dBase = length(max(bb, 0.0)) + min(max(bb.x, bb.y), 0.0) - 0.03;

  // Peaked brass cap above the glass (y = +0.24 to +0.58).
  float capT = clamp((q.y - 0.24) / 0.34, 0.0, 1.0);
  float capW = mix(0.44, 0.08, capT);
  float dCap = max(abs(q.x) - capW, max(0.24 - q.y, q.y - 0.58));

  // Top hanging bail ring seated on the peak (y = +0.66).
  float dBail = abs(length(vec2(q.x, q.y - 0.66)) - 0.11) - max(0.035, 0.7 * PIXEL);

  // Brass outer frame + twin vertical mullions + horizontal collar bars over the glass.
  float barW = max(0.034, 0.72 * PIXEL);
  float dOuterFrame = abs(dGlass) - barW;
  float dMullion = max(abs(abs(q.x) - 0.135) - barW * 0.75, abs(q.y + 0.05) - 0.31);
  float dBrass = min(min(dBase, dCap), min(dBail, min(dOuterFrame, dMullion)));

  // Teardrop wick flame centered inside the chamber at (0, -0.06).
  float fy = (q.y + 0.06) / max(0.16 + 0.12 * p_flame, 0.05);
  float fWidth = (0.14 + 0.06 * p_flame) * clamp(1.0 - fy * 0.55, 0.15, 1.25);
  float dFlame = length(vec2(q.x / max(fWidth, 0.02), fy)) - 1.0;
  float dFlameUv = dFlame * 0.16;

  float dBody = min(dGlass, dBrass) * s;
  float glassCov = fillw(dGlass * s, 0.2);
  float brassCov = fillw(dBrass * s, 0.12);
  float solidCov = max(glassCov, brassCov);

  float edgeFade = 1.0 - smoothstep(0.84, 1.0, length(uv));
  float bloomCov = EDGE * (0.28 + 0.42 * p_glowAmt) * p_bloom * halo(max(dGlass * s, 0.0), 0.3) * edgeFade;
  float cover = max(solidCov, bloomCov) * step(1.1 * px, s);

  // Colour mix inside chamber: warm glass (c0) brightened by wick flame (c2), framed by brass (c1).
  float flameMask = fillw(dFlameUv * s, 0.12) * glassCov;
  float centerGlow = clamp(1.0 - length(vec2(q.x, q.y + 0.05)) / 0.45, 0.0, 1.0);
  vec3 chamberRgb = mix(c0, c2, clamp(max(flameMask * (0.65 + 0.35 * p_flame), centerGlow * 0.35 * p_glowAmt), 0.0, 1.0));
  // Subtle highlight bevel on the brass cap and base so the brass silhouette stays crisp on dark and light.
  float brassPick = clamp(brassCov, 0.0, 1.0);
  vec3 brassRgb = mix(c1, c0, 0.22 * clamp(1.0 - abs(q.x) * 2.2, 0.0, 1.0));
  vec3 solidRgb = mix(chamberRgb, brassRgb, brassPick);

  float inkD = dBody * max(1.0, 0.09 / max(barW * s, 1e-4));
  vec3 inkedRgb = inked(solidRgb, inkD);
  vec3 finalRgb = mix(mix(c0, c2, 0.35), inkedRgb, clamp(solidCov / max(cover, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, cover);
}`,
});

/**
 * A crisp checkpoint wake flare: radial light spikes + round warm inner burst centred on the lantern wick.
 * Colour roles: c0 primary burst, c1 hot core centre, c2 accent spike tips.
 */
export const lanternFlare = defineShape({
  name: 'lantern-flare',
  about: 'A radial star-ray checkpoint wake flare with a hot core (c1), primary body (c0) and accent ray tips (c2).',
  params: { radius: 0.85, spikes: 4, inner: 0.28, bloom: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float r = length(uv);
  float sp = max(floor(p_spikes + 0.5), 4.0);
  float ang = atan(uv.y, uv.x);
  // Crisp symmetric diamond-tapered star rays aligned along cardinal axes (plus diagonals for 8).
  float phase = abs(fract((ang / 6.2831853) * sp + 0.5) - 0.5) * 2.0;
  float lobe = pow(clamp(1.0 - phase, 0.0, 1.0), 2.8);
  float starEdge = mix(p_inner, 1.0, lobe) * p_radius;
  float dStar = r - starEdge;
  float dCore = r - p_radius * p_inner * 1.15;

  float solidCov = fillw(dStar, max(p_radius * 0.55, 0.14));
  float edgeFade = 1.0 - smoothstep(0.84, 1.0, r);
  float bloomCov = EDGE * 0.52 * p_bloom * halo(max(dStar, 0.0), 0.26) * edgeFade;
  float cover = max(solidCov, bloomCov) * step(1.1 * px, p_radius);

  float coreMix = fillw(dCore, max(p_radius * 0.4, 0.1));
  float tipMix = smoothstep(p_radius * p_inner * 1.2, p_radius * 0.88, r);
  vec3 rgb = mix(c0, c2, tipMix * 0.85);
  rgb = mix(rgb, c1, coreMix);

  float inkD = dStar * max(1.0, 0.1 / max(p_radius * p_inner, 1e-4));
  vec3 inkedRgb = inked(rgb, inkD);
  vec3 finalRgb = mix(mix(c0, c2, 0.4), inkedRgb, clamp(solidCov / max(cover, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, cover);
}`,
});

/**
 * A segmented backup-sync halo encircling the lantern chamber: evenly spaced crisp ticks that sweep shut as the save locks.
 * Colour roles: c0 active accent segments, c1 secondary track ticks, c2 hot leading glint.
 */
export const syncHalo = defineShape({
  name: 'sync-halo',
  about: 'A segmented circular sync-progress halo with accent ticks (c0), secondary track (c1) and leading glint (c2).',
  params: { radius: 0.78, width: 0.1, segments: 6, progress: 1, spin: 0, bloom: 1 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float r = length(uv);
  float w = max(p_width * 0.5, 0.75 * PIXEL);
  float segs = clamp(floor(p_segments + 0.5), 3.0, 10.0);

  // Angle from top clockwise in 0..1, shifted by spin.
  float rawAng = atan(uv.x, uv.y) / 6.2831853 + 0.5;
  float a = fract(rawAng + p_spin);
  float cellPos = fract(a * segs);
  float arcHalf = (0.31 * 6.2831853 / segs) * p_radius;
  float arcDist = abs(cellPos - 0.5) * (6.2831853 / segs) * max(r, 0.25) - arcHalf;
  float dRing = abs(r - p_radius) - w;
  float dSeg = max(dRing, arcDist);

  float visible = step(1.25 * px, p_width * 0.5) * step(0.02, p_progress);
  float solidCov = fillw(dSeg, max(p_width * 1.8, 0.1)) * visible;
  float edgeFade = 1.0 - smoothstep(0.86, 1.0, r);
  float bloomCov = EDGE * 0.45 * p_bloom * halo(max(dSeg, 0.0), p_width * 1.8 + 0.05) * edgeFade * visible;
  float cover = max(solidCov, bloomCov);

  float lit = step(a, p_progress + 0.001);
  float headDist = abs(a - p_progress);
  float head = (1.0 - smoothstep(0.0, 0.14, min(headDist, 1.0 - headDist)));
  vec3 segRgb = mix(c1, c0, lit);
  segRgb = mix(segRgb, c2, head * 0.75 * lit);

  float inkD = dSeg * max(1.0, 0.1 / max(w, 1e-4));
  vec3 inkedRgb = inked(segRgb, inkD);
  vec3 finalRgb = mix(c0, inkedRgb, clamp(solidCov / max(cover, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, cover);
}`,
});

/**
 * A soft light ring settling on the flagstones around the lantern base: outer ember-settled ring (c0/c2)
 * with subtle radial flagstone masonry arcs (c1) inside so it reads cleanly in both soft and flat themes.
 */
export const flagstoneRing = defineShape({
  name: 'flagstone-ring',
  about: 'A grounded flagstone light ring with a warm outer rim (c0), radial stone seam accents (c1) and settled ember rim (c2).',
  params: { radius: 0.78, width: 0.14, pool: 0.25, bloom: 1 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float r = length(uv);
  float w = max(p_width * 0.5, 0.75 * PIXEL);
  float dOuter = abs(r - p_radius) - w;
  float dInner = abs(r - p_radius * 0.56) - max(w * 0.55, 0.7 * PIXEL);

  // Six subtle flagstone stone-joint dashes along the inner ring.
  float ang = atan(uv.y, uv.x) / 6.2831853 + 0.5;
  float dash = abs(fract(ang * 6.0) - 0.5) * 2.0;
  float dInnerDash = max(dInner, (dash - 0.62) * p_radius * 0.45);

  float dAll = min(dOuter, dInnerDash);
  float visible = step(1.35 * px, p_width * 0.5);
  float outerCov = fillw(dOuter, max(p_width * 1.8, 0.12)) * visible;
  float innerCov = fillw(dInnerDash, max(p_width * 1.5, 0.1)) * visible;
  float solidCov = max(outerCov, innerCov);

  float edgeFade = 1.0 - smoothstep(0.86, 1.0, r);
  float bloomCov = EDGE * 0.45 * p_bloom * halo(max(dOuter, 0.0), p_width * 1.8 + 0.06) * edgeFade * visible;
  float poolCov = EDGE * p_pool * fill(r - p_radius) * (0.35 + 0.65 * smoothstep(0.0, p_radius, r)) * visible;
  float cover = max(solidCov, max(bloomCov, poolCov));

  float outerPick = clamp(outerCov, 0.0, 1.0);
  float rimEdge = smoothstep(-w * 0.2, w * 0.8, r - p_radius);
  vec3 outerRgb = mix(c0, c2, rimEdge * 0.75);
  vec3 solidRgb = mix(c1, outerRgb, outerPick);

  float inkD = dAll * max(1.0, 0.1 / max(w, 1e-4));
  vec3 inkedRgb = inked(solidRgb, inkD);
  vec3 finalRgb = mix(mix(c0, c1, 0.35), inkedRgb, clamp(solidCov / max(cover, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, cover);
}`,
});
