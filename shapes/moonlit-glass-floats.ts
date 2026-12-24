import { defineShape } from '../core/define.ts';

// The night pond: a wavy oval of dark water with broken rolling crests and a pale wavy shore line.
export const moonlitWater = defineShape({
  name: 'moonlit-water',
  about: 'A wavy oval pond of dark water with broken rolling wave crests, glimmers and a pale shore line.',
  params: { phase: 0, rows: 10, chop: 0.6, shimmer: 0.55, shore: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  // A wavy rounded pond boundary keeps clear of all four corners of the quad.
  vec2 q = vec2(uv.x * 0.97, uv.y * 1.17);
  float ang = atan(q.y, q.x);
  float rad = 0.86 + 0.03 * sin(ang * 3.0 + p_phase * 0.3) + 0.02 * sin(ang * 5.0 - 1.3 - p_phase * 0.2);
  float s4 = pow(abs(q.x), 4.0) + pow(abs(q.y), 4.0);
  float shoreD = pow(s4, 0.25) - rad;
  float water = fillw(shoreD, 0.06);

  // Wave rows crowd toward the far shore and widen toward the viewer; the phase pushes crests nearward.
  float t = clamp(1.0 - 0.5 * (uv.y + 1.0), 0.0, 1.0);
  float rows = sqrt(t * 0.9 + 0.1) * p_rows;
  float sway = 0.16 * p_chop * (sin(uv.x * 4.5 + t * 6.0 - p_phase) + 0.55 * sin(uv.x * 9.0 - t * 12.0 + p_phase * 1.4));
  float wave = rows + sway;
  float ridge = 0.5 + 0.5 * sin(6.2831853 * wave - p_phase * 1.5);
  float noise = vnoise(vec2(uv.x * 5.5 - p_phase * 0.25, wave * 2.2 + p_phase * 0.4));
  // Crests break into separate curved arcs instead of running straight across.
  float crest = smoothstep(0.55, 0.95, ridge) * (0.45 + 0.55 * smoothstep(0.22, 0.72, noise));
  float glint = smoothstep(0.66, 0.92, noise) * smoothstep(0.7, 0.98, ridge);

  // Deep dark water with lighter far water; accent crests catch the sky in broken arcs.
  vec3 deep = mix(c0, c1, 0.1 + 0.2 * (1.0 - t)) * 0.68;
  vec3 col = mix(deep, c2, (0.3 + 0.34 * p_chop) * crest * (0.35 + 0.65 * t));
  col = mix(col, c2, 0.55 * p_shimmer * glint * (0.35 + 0.65 * t));

  // A pale line of foamy shore water follows the pond edge.
  float foam = abs(shoreD + 0.045 + 0.012 * sin(ang * 13.0 - p_phase)) - 0.011;
  float shoreBand = fillw(foam, 0.04) * water * p_shore * (0.65 + 0.35 * smoothstep(0.25, 0.75, noise));
  col = mix(col, mix(c2, c1, 0.3), shoreBand);

  float soft = step(0.21, EDGE);
  float haze = soft * EDGE * 0.32 * halo(max(shoreD, 0.0), 0.06) * p_shore;
  vec3 face = mix(c0 * 0.68, col, water);
  float a = max(water * mix(0.94, 1.0, soft), haze);
  return vec4(inked(face, shoreD), a);
}`,
});

// The broken path of moonlight across the water: dashes that crowd toward the horizon and widen toward the viewer.
export const moonlitPath = defineShape({
  name: 'moonlit-path',
  about: 'Broad broken dashes of moonlight trailing from the far horizon to the viewer across water, with a soft sheen.',
  params: { phase: 0, rows: 9, spread: 1, chop: 0.5, sheen: 1 },
  glsl: `vec4 shape(vec2 uv) {
  // t runs 0 at the far horizon (top of the quad) to 1 at the near edge (bottom).
  float t = clamp(0.5 - 0.5 * uv.y, 0.0, 1.0);
  float y = p_rows * t + 0.18 * p_chop * sin(t * 8.0 - p_phase * 1.2 + uv.x * 2.5);
  float row = floor(y);
  float f = fract(y) - 0.5;
  float h = hash21(vec2(row, PLAY * 13.0 + 1.0));
  float h2 = hash21(vec2(row + 7.0, PLAY * 5.0 + 3.0));
  // Each row carries a bright broken dash: wider toward the viewer and offset a little either side of the path.
  float halfW = (0.1 + 0.56 * t) * p_spread * (0.66 + 0.42 * h);
  float mid = (h2 - 0.5) * 0.48 * (0.15 + 0.85 * t) * p_spread;
  float span = (0.55 + 0.45 * h2) * p_spread;
  float sx = max(halfW * span, 0.002);
  float flatK = 1.0 - step(0.21, EDGE);
  vec2 e = vec2((uv.x - mid) / sx, f / (0.33 + 0.1 * flatK));
  float d = (length(e) - 1.0) * min(sx, 0.26) * 0.5;
  float present = step(h, 0.94 + 0.04 * flatK) * smoothstep(0.02, 0.08, t) * (1.0 - smoothstep(0.93, 1.0, t));
  float shimmer = 0.6 + 0.4 * sin(p_phase + row * 2.2 + h * 5.0);
  float body = fillw(d, 0.16) * present;
  float soft = step(0.21, EDGE);
  float glow = soft * EDGE * 0.55 * halo(max(d, 0.0), 0.2) * present * shimmer;
  // A soft sheen runs down the middle of the path under the dashes.
  float sheen = soft * EDGE * 0.34 * p_sheen * halo(abs(uv.x - 0.3 * mid), max(halfW * 1.1, 0.06))
    * smoothstep(0.04, 0.3, t) * (1.0 - smoothstep(0.8, 1.0, t));
  vec3 col = mix(c1, c0, 0.35 + 0.65 * shimmer);
  col = mix(col, c2, step(0.8, h2) * 0.75);
  float a = max(max(body, glow), sheen * 0.7);
  return vec4(mix(c1, inked(col, d * 1.5), body), a);
}`,
});

// The full moon in the night sky, mottled with pale seas and wrapped in a soft halo.
export const moonDisc = defineShape({
  name: 'moonlit-moon',
  about: 'A full moon disc with mottled lunar seas, bright rim and soft halo, in the theme roles.',
  params: { rad: 0.47, mute: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float face = r - p_rad;
  float blotch = fbm(uv * 2.3 + vec2(2.4, 5.3)) + 0.2 * vnoise(uv * 6.5 + 1.7);
  float sea = smoothstep(0.5, 0.75, blotch) * (1.0 - smoothstep(0.18, 0.62, r));
  float limb = smoothstep(0.18, p_rad, r);
  vec3 col = mix(c0, c1, 0.16 + 0.5 * limb);
  col = mix(col, c2, p_mute * sea);
  // A brighter band just inside the rim catches the moonlight.
  float rim = smoothstep(p_rad * 0.76, p_rad * 0.96, r) * (1.0 - smoothstep(p_rad * 0.96, p_rad, r));
  col = mix(col, c0, 0.5 * rim);
  float body = fillw(face, 0.26);
  float soft = step(0.21, EDGE);
  float haze = soft * EDGE * (0.55 * halo(max(face, 0.0), 0.34) + 0.22 * halo(max(face, 0.0), 0.56));
  return vec4(mix(c1, inked(col, face * 1.4), body), max(body, haze));
}`,
});

// The reflection of a glass float on the water: a bright rippling oval broken into drifting horizontal bands.
export const floatMirror = defineShape({
  name: 'moonlit-float-mirror',
  about: 'A bright rippling oval reflection of a floating glass float, broken by moving bands of ripples.',
  params: { phase: 0, chop: 0.7, shape: 0.66 },
  glsl: `vec4 shape(vec2 uv) {
  float a = atan(uv.y, uv.x);
  float r = length(uv);
  float wob = 0.04 * sin(a * 3.0 + p_phase) + 0.026 * sin(a * 5.0 - p_phase * 1.3 + uv.x * 3.0);
  float edge = p_shape + wob;
  float oval = r - edge;
  // Sliding horizontal ripple bands break the oval into drifting slices.
  float band = fract(uv.y * 3.0 + 0.14 * sin(uv.x * 4.0 + p_phase) + p_phase * 0.16);
  float cut = abs(band - 0.5);
  float solid = mix(1.0, smoothstep(0.05, 0.13, cut), p_chop);
  float body = fillw(oval, 0.26) * solid;
  // Brightest close to the float (the upper side of the reflection), cooler toward the viewer.
  float nearTop = smoothstep(-0.85, 0.85, uv.y);
  vec3 col = mix(c2, mix(c0, c1, nearTop), 0.3 + 0.7 * nearTop);
  col = mix(col, c1, 0.4 * (1.0 - smoothstep(0.0, 0.48, r)) * nearTop);
  col = mix(col, inked(col, oval * 1.3), body);
  float soft = step(0.21, EDGE);
  float haze = soft * EDGE * 0.45 * halo(max(oval, 0.0), 0.2) * solid;
  return vec4(mix(c1, col, body), max(body, haze));
}`,
});

// One spreading ripple ring around a bobbing float, wobbling out of round and brightest on the viewer side.
export const rippleRing = defineShape({
  name: 'moonlit-ripple-ring',
  about: 'A spreading water ripple ring with a bright leading crest and a fainter trailing echo.',
  params: { radius: 0.5, width: 0.12, wobble: 0.06, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float a = atan(uv.y, uv.x);
  float r = length(uv);
  float wob = 1.0 + p_wobble * (0.5 * sin(3.0 * a + p_phase) + 0.28 * sin(5.0 * a - 1.6 * p_phase + 0.6));
  float rr = r / wob;
  float w = max(p_width, 0.02);
  float lead = abs(rr - p_radius) - w * 0.31;
  float wake = abs(rr - p_radius * (0.88 - w * 0.4)) - w * 0.2;
  float crest = fillw(lead, 0.16);
  float follow = fillw(wake, 0.1) * 0.62;
  // The viewer-side arc of the ring catches the moonlight most.
  float near = 0.62 + 0.38 * (1.0 - smoothstep(-0.8, 0.3, uv.y));
  float edge = clamp((p_radius + w * 0.31 - rr) / max(w, 0.001), 0.0, 1.0);
  vec3 col = mix(c0, c1, (0.25 + 0.75 * edge) * (0.55 + 0.45 * near));
  col = mix(col, c2, 0.5 * (1.0 - edge) * near);
  col = mix(col, c2, 0.5 * follow * (1.0 - crest));
  float body = max(crest, follow);
  float soft = step(0.21, EDGE);
  float haze = soft * EDGE * 0.48 * halo(max(lead, 0.0), w * 0.6 + 0.03) * near;
  return vec4(mix(c2, col, body), max(body, haze));
}`,
});
