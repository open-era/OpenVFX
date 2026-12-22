import { defineShape } from '../core/index.ts';

// The wooden ball as seen from the front (2D fallback of the lathe solid): a turned sphere with incised rings
// about its leaned lathe axis, a raised equatorial collar, grain, and warm light hugging its limb. In three.js the
// lathe solid itself draws this face; flat hosts draw this painted projection.
export const woodenBall = defineShape({
  name: 'wooden-ball',
  about: 'A turned wooden ball with incised rings, a raised collar and warm pulsing light along its limb.',
  params: { radius: 0.9, tilt: 0.42, rings: 2, pulse: 1, phase: 2.2, grain: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float R = p_radius;
  float r = length(uv);
  float d = r - R;
  float inside = fill(d);
  float rr = clamp(r / R, 0.0, 1.0);
  float z = sqrt(max(0.0, 1.0 - rr * rr));
  vec2 q = uv / R;
  // The lathe axis lies in the screen plane, leaned by p_tilt: the turned rings read as tilted parallel cuts.
  vec2 ax = vec2(sin(p_tilt), cos(p_tilt));
  float h = dot(q, ax);
  // Raised equatorial collar with a dark seam on each shoulder.
  float cw = 0.085;
  float collar = 1.0 - smoothstep(cw * 0.55, cw, abs(h));
  float seam = 1.0 - smoothstep(0.0, cw * 0.26, abs(abs(h) - cw));
  // Incised turned rings: even on both halves of the ball, clear of the collar.
  float n = max(1.0, floor(p_rings + 0.5));
  float hh = (abs(h) - 0.28) / 0.5;
  float tt = clamp(hh, 0.0, 0.9999) * n;
  float gd = abs(fract(tt) - 0.5);
  float inRange = step(0.0, hh) * step(hh, 1.0);
  float groove = (1.0 - smoothstep(0.07, 0.26, gd)) * inRange;
  if (EDGE < 0.2) groove = step(0.42, groove);
  // Key light from the upper left; flat themes use three clean tones.
  vec3 n3 = vec3(q, z);
  float key = dot(n3, normalize(vec3(-0.42, 0.58, 0.70)));
  float lit = smoothstep(-0.5, 0.92, key);
  if (EDGE < 0.2) lit = 0.12 + 0.42 * step(0.02, key) + 0.46 * step(0.55, key);
  vec3 wood = mix(c1, c0, lit);
  // Turned grain: faint streaks along the rings.
  float grain = 0.5 + 0.5 * sin(h * 24.0 + p_grain + 2.0 * vnoise(vec2(h * 4.0, fract(p_grain * 0.31))));
  wood *= 0.85 + 0.23 * grain;
  wood = mix(wood, wood * 0.36, groove * 0.85);
  // The collar catches the light on its face and casts a dark seam.
  wood = mix(wood, mix(c1, c0, clamp(lit + 0.24, 0.0, 1.0)), collar * 0.6);
  wood *= 1.0 - 0.42 * seam;
  // Warm rim light along the limb, stronger on the key side and breathing with p_pulse.
  float ang = atan(q.y, q.x);
  float lobe = 0.64 + 0.36 * cos(ang - p_phase);
  float limb = 1.0 - z;
  float rim = smoothstep(0.42, 1.0, limb) * (0.35 + 0.65 * p_pulse) * lobe;
  if (EDGE < 0.2) rim = smoothstep(0.72, 0.9, limb) * (0.5 + 0.5 * p_pulse) * (0.6 + 0.4 * step(0.0, cos(ang - p_phase)));
  wood = mix(wood, c2, clamp(rim * 0.92, 0.0, 1.0));
  return vec4(inked(wood, d), inside);
}`,
});

// The carved eight-lobed rosette on the front of the ball (2D fallback of its extruded solid): a raised scalloped
// plaque with petal grooves and a recessed ring around its centre.
export const woodenRosette = defineShape({
  name: 'wooden-ball-rosette',
  about: 'An eight-lobed carved wooden rosette with petal grooves and a recessed centre ring.',
  params: { radius: 0.773, lobe: 0.073, petals: 8, phase: 2.2, grain: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float rimR = p_radius + p_lobe * cos(a * p_petals);
  float d = r - rimR;
  float inside = fillw(d, 0.5);
  // Key light from the upper left across the raised scallops.
  float key = cos(a - p_phase) * 0.6 + (r / max(rimR, 1e-3)) * 0.35;
  float lit = 0.3 + 0.7 * smoothstep(-0.25, 0.85, key);
  if (EDGE < 0.2) lit = 0.22 + 0.4 * step(0.05, key) + 0.38 * step(0.58, key);
  vec3 col = mix(c1, c0, clamp(lit, 0.0, 1.0));
  // Carved radial petal divisions.
  float t = a / 6.2831853 * p_petals + 0.5;
  float petalLine = 1.0 - smoothstep(0.03, 0.11, abs(fract(t) - 0.5));
  if (EDGE < 0.2) petalLine = step(0.42, petalLine);
  float spoke = smoothstep(p_radius * 0.3, p_radius * 0.72, r) * petalLine;
  col = mix(col, col * 0.5, 0.78 * spoke);
  // Recessed ring between the petals and the centre boss.
  float ringD = abs(r - p_radius * 0.45) - 0.036;
  float ring = fillw(ringD, 0.3);
  col = mix(col, col * 0.4, ring * 0.85);
  col *= 0.92 + 0.12 * sin(r * 36.0 + p_grain + a * 3.0);
  return vec4(inked(col, d), inside);
}`,
});

// The small round wooden knob at the centre of the rosette (2D fallback of its extruded solid).
export const woodenBoss = defineShape({
  name: 'wooden-ball-boss',
  about: 'A small round carved wooden knob with a lit shoulder, a turned groove and a shaded underside.',
  params: { radius: 0.82, phase: 2.2, grain: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - p_radius;
  float inside = fill(d);
  float rr = clamp(r / p_radius, 0.0, 1.0);
  vec3 n3 = vec3(uv / p_radius, sqrt(max(0.0, 1.0 - rr * rr)));
  float key = dot(n3, normalize(vec3(-0.42, 0.58, 0.70)));
  float lit = smoothstep(-0.4, 0.9, key);
  if (EDGE < 0.2) lit = 0.2 + 0.5 * step(-0.1, key) + 0.3 * step(0.55, key);
  vec3 col = mix(c1, c0, lit);
  // Turned groove around the knob's shoulder.
  float ring = fill(abs(r - p_radius * 0.62) - 0.034);
  col = mix(col, col * 0.45, ring * 0.8);
  col *= 0.92 + 0.1 * sin(r * 30.0 + p_grain);
  return vec4(inked(col, d), inside);
}`,
});

// The pulsing rim light around the ball's circular silhouette: a bright band hugging the limb, a soft outer halo
// with a travelling pulse wave, and a directional lobe that follows the warm key side.
export const ballRim = defineShape({
  name: 'ball-rim-pulse',
  about: 'A bright pulsing rim band hugging a circular silhouette with a soft outer halo and pulse wave.',
  params: { radius: 0.56, thickness: 0.085, pulse: 1, phase: 2.2, wobble: 0.24, wave: 0, ringA: 0, glow: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float R = p_radius;
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float beat = clamp(p_pulse, 0.0, 1.2);
  float lobe = 0.62 + 0.38 * cos(ang - p_phase);
  float wob = 1.0 + p_wobble * (0.42 * sin(ang * 3.0 + p_phase * 1.7) + 0.28 * sin(ang * 5.0 - p_phase * 0.8));
  float gain = clamp(lobe * wob, 0.12, 1.45);
  float haloW = max(1.0 - R, 0.001);
  float waveR = R + haloW * clamp(p_wave, 0.0, 1.0);
  if (EDGE < 0.2) {
    // Flat themes: crisp solid bands; the pulse reads through band width and colour, never through alpha.
    float thF = max(p_thickness * R * (0.55 + 0.65 * beat) * gain, 0.034);
    float band = stroke(r - (R + thF * 0.14), thF * 0.68);
    float wave = stroke(r - waveR, max(0.03 + 0.02 * p_wobble, 0.5 * PIXEL)) * step(0.3, beat) * step(0.16, p_ringA);
    vec3 col = mix(c1, c0, 0.3 + 0.62 * beat);
    return vec4(col, max(band, wave));
  }
  float th = max(p_thickness * R * (0.5 + 0.72 * beat) * gain, 0.014);
  float rimD = r - (R + th * 0.16);
  float band = stroke(rimD, th * 0.7);
  float outD = max(r - R, 0.0);
  float haloA = halo(outD, haloW) * (0.16 + 0.9 * beat) * gain * p_glow;
  float ringW = max(0.028 * (1.0 - 0.4 * p_wave), 0.012);
  float ring = stroke(r - waveR, ringW) * p_ringA;
  float innerA = smoothstep(R - max(th * 2.4, 0.07), R, r) * step(r, R) * beat * gain * 0.55;
  float t = clamp((r - R) / haloW, 0.0, 1.0);
  vec3 haloCol = mix(c1, c2, smoothstep(0.06, 0.82, t));
  vec3 col = mix(haloCol, c0, band);
  col = mix(col, c0, ring * 0.85);
  float a = max(band, max(haloA, ring * 0.9));
  a = max(a, innerA);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

// A warm pool of light on the floor around the ball's foot, with an expanding pulse ring running out over it.
export const floorGlow = defineShape({
  name: 'wooden-ball-floor-glow',
  about: 'A soft warm pool of light on the floor with an expanding pulse ring.',
  params: { radius: 0.9, ring: 0.44, width: 0.07, pulse: 1, ringA: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float R = p_radius;
  float beat = clamp(p_pulse, 0.0, 1.0);
  float pool = clamp(1.0 - r / max(R, 0.001), 0.0, 1.0);
  float ringD = abs(r - p_ring) - p_width * 0.5;
  if (EDGE < 0.2) {
    // Flat themes: two clean discs whose radii breathe with the pulse, and a crisp expanding ring.
    float disc = fill(r - R * (0.58 + 0.22 * beat));
    float hot = fill(r - R * 0.36 * (0.55 + 0.45 * beat));
    float ringF = stroke(r - p_ring, max(p_width * 0.55, 0.03)) * step(0.22, p_ringA);
    vec3 col = mix(c0, c1, max(hot, 0.0));
    col = mix(col, c2, ringF);
    return vec4(col, max(max(disc, hot), ringF));
  }
  vec3 col = mix(c2, c0, smoothstep(0.0, 0.55, pool));
  col = mix(col, c1, smoothstep(0.55, 1.0, pool) * (0.35 + 0.65 * beat));
  float ring = fill(ringD) * p_ringA;
  col = mix(col, c0, ring * 0.85);
  float ringGlow = halo(max(ringD, 0.0), p_width * 2.6 + 0.02) * p_ringA * 0.55;
  float a = max(pow(pool, 1.7) * (0.3 + 0.7 * beat) * 0.9, max(ring, ringGlow));
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

// The soft contact shadow the resting ball casts on the floor directly under its foot.
export const ballShadow = defineShape({
  name: 'wooden-ball-contact-shadow',
  about: 'A soft circular contact shadow on the floor under a resting ball.',
  params: { radius: 0.86 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - p_radius;
  return vec4(c0, fill(d));
}`,
});
