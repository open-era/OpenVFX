// Shapes for a doorway whose glowing slit opens and ripples with musical pitch: the framed double doorway (an
// object), the luminous slit itself, sound-wave bands spreading sideways from it, and the pool of light on the floor.
// Everything is in real effect units, with origin at the middle of the doorway quad: the doorway base at -(height/2).
import { defineShape } from '../core/define.ts';

/** A framed double doorway. `open` is half the gap between the leaves, in units. c0 leaves, c1 frame, c2 panels and lit edges. */
export const doorwayFrame = defineShape({
  name: 'doorway-frame',
  about:
    'A framed double doorway standing upright. open is half the gap between the two leaves, hw half the doorway width, hh half the doorway height, frame the frame thickness. '
    + 'c0 is the leaves, c1 the frame, c2 the inset panel lines and the lit inner edge of each leaf.',
  params: { open: 0.15, hw: 0.85, hh: 1.35, frame: 0.11 },
  thin: 'open',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float k = 1.0 / max(SIZE.y, 1e-4);
  float fw = p_frame;
  // Frame: a band around the opening, flush with the floor at the bottom and capped above the opening.
  float dOuter = max(abs(q.x) - (p_hw + fw), abs(q.y - fw * 0.5) - (p_hh + fw * 0.5));
  float dOpen = max(abs(q.x) - p_hw, abs(q.y) - p_hh);
  float dFrame = max(dOuter, -dOpen);
  // Two leaves sliding apart to leave the gap.
  float leafHalf = max((p_hw - p_open) * 0.5, 0.001);
  float leafCx = (p_hw + p_open) * 0.5;
  float dLeaf = max(abs(abs(q.x) - leafCx) - leafHalf, abs(q.y) - p_hh);
  // An inset panel outline on each leaf.
  float panelHalf = max(leafHalf - 0.1, 0.02);
  float dPanel = max(abs(abs(q.x) - leafCx) - panelHalf, abs(q.y) - max(p_hh - 0.18, 0.05));
  float dLine = abs(dPanel) - 0.028;
  // The lit inner edge of each leaf, facing the slit.
  float dTrim = max(abs(abs(q.x) - p_open) - 0.03, abs(q.y) - p_hh);
  float aLeaf = fill(dLeaf * k);
  float aFrame = fill(dFrame * k);
  float aLine = stroke(dLine * k, 0.015 * k) * (1.0 - aFrame);
  float aTrim = fillw(dTrim * k, 0.05) * (1.0 - aFrame);
  vec3 leafCol = inked(c0, dLeaf * k);
  vec3 frameCol = inked(c1, dFrame * k);
  vec3 col = mix(leafCol, frameCol, aFrame);
  col = mix(col, c2, max(aLine, aTrim));
  float a = max(max(aLeaf, aFrame), max(aLine, aTrim));
  a *= step(0.003, p_hw) * step(0.003, p_hh);
  return vec4(col, a);
}`,
});

/** The glowing slit: hot core, rippling light climbing the gap, and a halo that breathes with the note. */
export const slitGlow = defineShape({
  name: 'doorway-slit',
  about:
    'The luminous vertical slit between the leaves. open is half its width, hh half the door height, halo the reach of its glow, pitch 0..1 the note, shimmer 0..2 the ripple strength, bright the overall strength. '
    + 'c0 is the white-hot core, c1 the body and halo, c2 the ripple crests.',
  params: { open: 0.17, hh: 1.35, halo: 0.5, pitch: 0.5, shimmer: 1, bright: 1 },
  thin: 'open',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float k = 1.0 / max(SIZE.y, 1e-4);
  float x = abs(q.x);
  float dBody = max(x - p_open, abs(q.y) - p_hh);
  float aBody = fill(dBody * k);
  float p01 = clamp(p_pitch, 0.0, 1.0);
  // Ripples climbing the gap: tighter and faster as the note rises.
  float freq = mix(1.5, 6.0, p01);
  float rate = mix(0.35, 2.4, p01);
  float arg = (q.y / max(2.0 * p_hh, 1e-3)) * freq - rate * T;
  float crest = 0.5 + 0.5 * sin(6.2831853 * arg);
  float amt = clamp(p_shimmer, 0.0, 2.0) * 0.5;
  float hot = clamp(crest * amt, 0.0, 1.0);
  // Body: hot core colour down the middle, main colour toward the edges, accent on the ripple crests.
  float across = clamp(x / max(p_open, 1e-3), 0.0, 1.0);
  vec3 body = mix(c0, c1, smoothstep(0.0, 1.0, across));
  body = mix(body, c2, hot * 0.62);
  body = mix(body, body * 0.68, (1.0 - crest) * clamp(amt, 0.0, 1.0) * 0.55);
  // A thin white-hot core line down the middle.
  float coreW = max(p_open * 0.34, 0.02);
  float aCore = fill(max(x - coreW, abs(q.y) - p_hh) * k);
  body = mix(body, c0, aCore);
  // Halo outside the slit, thickest at the crests; flat themes get a solid rim instead of a soft falloff.
  float dHalo = max(dBody, 0.0);
  float hw = max(p_halo, 0.001) * mix(0.75, 1.15, clamp(crest * amt, 0.0, 1.0));
  float br = clamp(p_bright, 0.0, 2.0);
  float soft = min(1.0, EDGE * 0.85 * br * halo(dHalo * k, hw * k));
  float flatRim = (1.0 - step(0.2, EDGE)) * fill((dHalo - hw * 0.32) * k);
  float outer = max(soft, flatRim);
  vec3 col = mix(mix(c1, c2, 0.15), body, aBody);
  float a = max(aBody, outer);
  a *= step(0.003, p_open) * step(0.003, p_hh) * step(0.002, p_bright);
  return vec4(col, a);
}`,
});

/** Sound-wave bands spreading sideways from the slit: packed tighter and faster as pitch rises. */
export const pitchWaves = defineShape({
  name: 'pitch-waves',
  about:
    'Vertical wave bands travelling out from the slit on both sides. open is half the gap, reach how far they run, hh half the door height, pitch 0..1 the note, shimmer 0..2 how bold the bands are. '
    + 'c0 near the slit, c1 farther out.',
  params: { open: 0.17, reach: 1.5, hh: 1.35, pitch: 0.5, shimmer: 1 },
  thin: 'reach',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float k = 1.0 / max(SIZE.y, 1e-4);
  float d = max(abs(q.x) - p_open, 0.0);
  float p01 = clamp(p_pitch, 0.0, 1.0);
  float bands = mix(2.2, 5.2, p01);
  float waveLen = max(p_reach, 0.001) / bands;
  float rate = mix(0.35, 2.1, p01);
  float fade = clamp(1.0 - d / max(p_reach, 0.001), 0.0, 1.0);
  float r = abs(fract(d / waveLen - rate * T) - 0.5) * waveLen;
  // The bands taper toward the top and bottom, like the lobes of a sound wave.
  float vy = abs(q.y) / max(p_hh + 0.24, 0.05);
  float vt = sqrt(max(1.0 - vy * vy, 0.0));
  float base = waveLen * (0.14 * clamp(p_shimmer, 0.0, 2.0) * 0.5 + 0.075) * fade * (0.35 + 0.65 * vt);
  float thin = min(0.03, waveLen * 0.3) * min(1.0, fade * 3.0) * (0.3 + 0.7 * vt);
  float halfW = min(max(base, thin), waveLen * 0.45);
  float dBand = max(max(r - halfW, abs(q.y) - (p_hh + 0.24)), -d - 0.04);
  float a = fillw(dBand * k, 0.1);
  float soft = EDGE * 0.32 * fade * halo(max(dBand, 0.0) * k, min(waveLen * 0.5, 0.12) * k);
  float af = mix(1.0, clamp(fade * 1.25, 0.0, 1.0), step(0.2, EDGE));
  vec3 col = mix(c0, c1, smoothstep(0.0, p_reach, d));
  float gate = step(0.01, p_reach);
  return vec4(col, max(a * af, soft) * gate);
}`,
});

/** The pool of light on the floor in front of the threshold, widening with pitch, with ripples running out of it. */
export const floorSpill = defineShape({
  name: 'pitch-floor-spill',
  about:
    'A trapezoid pool of light on the floor below the threshold, hot at the door and cooler toward the viewer. open is half the gap, wMax the widest half-width at the far edge, depth how far it reaches toward the viewer, pitch 0..1 the note, shimmer 0..2 the floor ripples. '
    + 'c0 is the outer pool, c1 the hot threshold, c2 the ripples.',
  params: { open: 0.17, wMax: 1.2, depth: 1.1, pitch: 0.5, shimmer: 1 },
  thin: 'depth',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float k = 1.0 / max(SIZE.y, 1e-4);
  // The threshold sits at local y = 0.7059 * SIZE.y, with room above and below it inside the quad.
  float t = 0.7059 * SIZE.y - q.y;
  float p01 = clamp(p_pitch, 0.0, 1.0);
  float topW = p_open * 1.6 + p_wMax * 0.12;
  float botW = p_wMax * mix(0.55, 1.0, p01);
  float w = mix(topW, botW, clamp(t / max(p_depth, 1e-3), 0.0, 1.0));
  float slope = (botW - topW) / max(p_depth, 1e-3);
  float dSide = (abs(q.x) - w) / sqrt(1.0 + slope * slope);
  float dFar = t - p_depth;
  float d = max(max(dSide, dFar), -t);
  float a = fillw(d * k, 0.25);
  float soft = min(1.0, EDGE * 0.75 * halo(max(d, 0.0) * k, max(p_depth * 0.34, 0.001) * k));
  float freq = mix(1.2, 4.5, p01);
  float rate = mix(0.3, 2.0, p01);
  float crest = 0.5 + 0.5 * sin(6.2831853 * (t / max(p_depth, 1e-3) * freq - rate * T));
  float g = clamp(t / max(p_depth, 1e-3), 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.0, 1.0, g));
  col = mix(col, c2, crest * 0.4 * clamp(p_shimmer, 0.0, 2.0) * 0.5);
  float gate = step(0.004, p_depth);
  return vec4(col, max(a, soft) * gate);
}`,
});
