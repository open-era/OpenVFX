import { defineShape } from '../core/index.ts';

/**
 * A head-on turbine stage: a hub socket, curved radial blades in a flow annulus, a shroud band and a
 * vaned casing filling the rest of the frame. `stage` (0 old, 1 new) shifts the blade sweep, chord and a
 * back stator ring so the two matched stages read apart while their blades stay in the same places.
 */
export const turbineStage = defineShape({
  name: 'turbine-stage',
  about: 'Head-on turbine blade stage with matched blades, hub socket, shroud and vaned casing filling the frame.',
  params: {
    blades: 11, sweep: 0.85, chord: 0.3, hub: 0.27, vanes: 28,
    phase: 0, vphase: 0, stage: 0, scale: 1, turn: 0, ox: 0, oy: 0, dim: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p0 = (uv - ANCHOR) * vec2(ASPECT, 1.0) - vec2(p_ox, p_oy);
  vec2 q = p0 / max(0.2, p_scale);
  float ca = cos(p_turn), sa = sin(p_turn);
  q = vec2(q.x * ca - q.y * sa, q.x * sa + q.y * ca);
  float r = length(q);
  float a = atan(q.y, q.x + 0.00001);

  float hubR = clamp(p_hub, 0.08, 0.5);
  float tipR = 0.86;
  float span = max(0.05, tipR - hubR);
  float t = clamp((r - hubR) / span, 0.0, 1.0);
  float N = max(3.0, floor(p_blades + 0.5));
  float pitch = 6.2831853 / N;

  // Matched blades: same count, phase and radii in both stages.
  float bend = (p_sweep + p_stage * 0.12) * smoothstep(0.0, 1.0, t) * (0.35 + 0.65 * t);
  float chord = p_chord * (1.0 + 0.05 * p_stage);
  float wAng = chord * pitch * 0.5 * (0.55 + 0.45 * smoothstep(0.06, 0.5, t));
  float ap = a + bend + p_phase;
  float f = mod(ap + pitch * 0.5, pitch) - pitch * 0.5;
  float edge = (abs(f) - wAng) * max(r, 0.05);
  float bladeD = max(max(hubR - r, r - tipR), edge);
  float blade = fillw(bladeD, 0.35);

  // Flow channel between the blades, with a stator ring showing behind the new stage.
  float chanTone = 0.62 + 0.38 * smoothstep(0.0, 1.0, t);
  vec3 channel = mix(c1 * 0.44, c0 * 0.62, 0.52) * chanTone;
  float backRing = fillw(abs(r - (hubR + 0.24)) - 0.022, 0.12);
  channel = mix(channel, mix(c2, c0, 0.55), backRing * 0.55 * p_stage);
  channel *= 1.0 - 0.12 * smoothstep(0.55, 0.98, r / tipR);

  // Blade face: deep trailing side, bright leading edge and a scoop tip cap.
  float c = clamp(f / max(wAng, 0.001), -1.0, 1.0);
  float s = c * 0.5 + 0.5;
  vec3 face = mix(c1 * 0.94, c0, smoothstep(0.02, 0.44, s));
  face = mix(face, c2, smoothstep(0.78, 0.93, s) * 0.92);
  float tipCap = smoothstep(0.86, 0.95, t);
  face = mix(face, mix(c2, c0, 0.25), tipCap * 0.88);
  face *= 0.86 + 0.14 * smoothstep(0.0, 0.16, t);
  float rd = (c - 0.42) * 3.2;
  face = mix(face, c2, 0.26 * exp(-rd * rd) * (1.0 - 0.55 * tipCap));

  vec3 col = mix(channel, face, blade);

  // Hub socket under the hub cap.
  float hubMask = fillw(r - hubR, 0.25);
  vec3 hubBase = mix(c1 * 0.52, c1 * 0.94, smoothstep(0.0, hubR, r));
  hubBase = mix(hubBase, c2, fillw(abs(r - hubR + 0.02) - 0.016, 0.14) * 0.8);
  col = mix(col, hubBase, hubMask);

  // Casing: a shroud band, a clean stator vane ring, and a broad outer housing band in the highlight colour.
  float casMask = fillw(tipR - r, 0.25);
  vec3 casing = mix(c1 * 0.62, c1 * 0.82, smoothstep(tipR, 1.36, r));
  casing = mix(casing, c0 * 0.6, fillw(abs(r - (tipR + 0.075)) - 0.016, 0.12) * 0.8);
  float vp = 6.2831853 / max(4.0, floor(p_vanes + 0.5));
  float vInner = tipR + 0.095;
  float vOuter = 1.32;
  float vf = mod(a + 0.5 * smoothstep(vInner, vOuter, r) + p_vphase + vp * 0.5, vp) - vp * 0.5;
  float vw = vp * 0.24;
  float vaneD = max(max(vInner - r, r - vOuter), (abs(vf) - vw) * max(r, 0.1));
  float vane = fillw(vaneD, 0.22);
  vec3 vaneCol = mix(c1 * 0.8, c0, 0.18 + 0.38 * smoothstep(vInner, vOuter, r));
  vaneCol = mix(vaneCol, c2, fillw(abs(vf) / max(vw, 0.001) - 0.72, 0.16) * 0.5);
  casing = mix(casing, vaneCol, vane);
  casing = mix(casing, c2, fillw(abs(r - (tipR + 0.028)) - 0.026, 0.14) * 0.9);
  float outer = smoothstep(1.34, 1.39, r);
  vec3 housing = mix(c2, c1, 0.34) * 0.86;
  housing = mix(housing, c1 * 0.52, fillw(abs(r - 1.56) - 0.018, 0.12) * 0.85);
  housing *= 1.0 - 0.2 * smoothstep(1.5, 2.2, r);
  casing = mix(casing, housing, outer);
  col = mix(col, casing, casMask);

  return vec4(clamp(col * p_dim, 0.0, 1.0), 1.0);
}`,
});

/** The shared hub cap and spinner that stays aligned while the two blade stages crossfade behind it. */
export const turbineHub = defineShape({
  name: 'turbine-hub',
  about: 'Turbine spinner cap with a rim ring, bright spinner cone, sheen and six bolts.',
  params: { hub: 0.27, phase: 0, scale: 1, turn: 0, ox: 0, oy: 0, dim: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p0 = (uv - ANCHOR) * vec2(ASPECT, 1.0) - vec2(p_ox, p_oy);
  vec2 q = p0 / max(0.2, p_scale);
  float ca = cos(p_turn), sa = sin(p_turn);
  q = vec2(q.x * ca - q.y * sa, q.x * sa + q.y * ca);
  float hubR = clamp(p_hub, 0.08, 0.5);
  float r = length(q);
  float a = atan(q.y, q.x + 0.00001);
  float rr = r / hubR;
  vec3 col = mix(c0, c1, smoothstep(0.28, 1.0, rr));
  float sheen = (1.0 - smoothstep(0.12, 0.85, length(q - vec2(-0.28, 0.3) * hubR) / hubR));
  col = mix(col, c2, 0.3 * sheen);
  col = mix(col, c1 * 0.7, fillw(abs(r - hubR * 0.9) - hubR * 0.075, 0.18));
  col = mix(col, c2, stroke(r - hubR * 0.975, hubR * 0.035) * 0.85);
  float coneD = length(q - vec2(-0.12, 0.14) * hubR) - hubR * 0.42;
  col = mix(col, mix(c1, c0, 0.35), fillw(coneD, 0.22) * 0.85);
  col = mix(col, c2, fillw(coneD + hubR * 0.12, 0.14) * 0.45);
  col = mix(col, c2, 0.65 * smoothstep(hubR * 0.2, 0.0, length(q - vec2(-0.2, 0.22) * hubR)));
  float bAng = 1.0471976;
  float bf = mod(a + p_phase + bAng * 0.5, bAng) - bAng * 0.5;
  vec2 bq = vec2(cos(bf), sin(bf)) * r - vec2(hubR * 0.72, 0.0);
  float boltD = length(bq) - hubR * 0.085;
  col = mix(col, mix(c1 * 0.9, c0, 0.25), fillw(boltD, 0.1));
  col = mix(col, c2, fillw(boltD + hubR * 0.04, 0.08) * 0.55);
  return vec4(clamp(col * p_dim, 0.0, 1.0), fillw(r - hubR, 0.22));
}`,
});

/** A thin alignment seam ring that sweeps from the hub out across the blades as the cut passes. */
export const turbineSeam = defineShape({
  name: 'turbine-seam',
  about: 'A bright alignment ring with an inner echo, laid over the blades during the crossfade.',
  params: { r: 0.6, width: 0.05, scale: 1, turn: 0, ox: 0, oy: 0, dim: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p0 = (uv - ANCHOR) * vec2(ASPECT, 1.0) - vec2(p_ox, p_oy);
  vec2 q = p0 / max(0.2, p_scale);
  float ca = cos(p_turn), sa = sin(p_turn);
  q = vec2(q.x * ca - q.y * sa, q.x * sa + q.y * ca);
  float r = length(q);
  float R = p_r;
  float w = max(p_width, 1.1 * PIXEL);
  float core = stroke(abs(r - R), w);
  float wake = stroke(abs(r - R + w * 2.7), w * 0.5);
  float alpha = max(core, wake * 0.85);
  vec3 col = mix(c2, c1, wake * 0.8);
  col = mix(col, c0, core * 0.85);
  return vec4(clamp(col * p_dim, 0.0, 1.0), alpha);
}`,
});
