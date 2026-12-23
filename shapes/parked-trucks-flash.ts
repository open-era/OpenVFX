// Lightning over a row of parked trucks: a whole-screen storm-sky flash, a lens-shaped horizon glow behind the
// truck row, a wet-light pool on the lot floor in front of it, and the flat silhouette of each parked truck (the
// fallback of its extruded solid for flat hosts). All WGSL-portable: no dynamic loops, no discard, and colour
// comes from c0, c1 and c2 only.
import { defineShape } from '../core/define.ts';

/**
 * Whole-screen storm-sky flash (fx.post). Brightest just above the horizon and directly behind the strike, fading
 * upward and cleaned to nothing over the ground below the horizon. c0 carries the band, c1 the deep outer wash and
 * c2 the white-hot epicentre and column above the bolt.
 */
export const truckSky = defineShape({
  name: 'truck-sky',
  about: 'A whole-screen storm-sky brightening strongest just above the horizon and behind the lightning strike.',
  params: { horizon: -0.18, focus: 0, strength: 1, grain: 0.4 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x * ASPECT;
  float above = uv.y - p_horizon;
  float clear = smoothstep(-0.55, -0.03, above);
  float up = max(above, 0.0);
  float band = exp(-up * 2.4) * 0.72 + 0.28 * exp(-up * 0.5);
  float dx = (uv.x - p_focus) * ASPECT;
  float epi = exp(-dx * dx * 1.15);
  float column = exp(-dx * dx * 5.0) * exp(-up * 1.15);
  float sx = fract(PLAY * 13.7) * 4.0;
  float sy = fract(PLAY * 29.3) * 4.0;
  vec2 hq = vec2(x * 0.85 + sx, uv.y * 1.8 + sy);
  float haze = fbm(hq) * 0.62 + vnoise(hq * 2.7 + vec2(1.9, 3.7)) * 0.38;
  float texture = mix(1.0, 0.64 + 0.72 * smoothstep(0.16, 0.84, haze), p_grain);
  float a = clamp(clear * (band * (0.54 + 0.46 * epi) + 0.78 * column) * texture * p_strength, 0.0, 1.0);
  float seam = smoothstep(0.12, 0.86, epi + 0.42 * exp(-up * 1.6));
  vec3 col = mix(c1, c0, seam);
  col = mix(col, c2, clamp(epi * 0.7 * exp(-up * 1.5) + column * 0.72, 0.0, 0.95));
  return vec4(col, a);
}`,
});

/**
 * Upright lens of backlit storm glow standing on the horizon behind the row of trucks. Flat themes get a banded
 * solid lens with an ink outline; soft themes add a halo bloom around it. c0 is the lens body, c1 the deep outer
 * rim and c2 the white-hot heart behind the strike.
 */
export const horizonLens = defineShape({
  name: 'horizon-lens',
  about: 'An upright banded lens of horizon glow behind a skyline of trucks, with a white-hot heart behind the strike.',
  params: { horizon: -0.343, focus: 0, soft: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float ground = p_horizon;
  float fx = q.x - p_focus;
  float wide = 1.75 + 0.25 * exp(-fx * fx * 0.3);
  float tall = 0.1 + 0.42 * exp(-fx * fx * 0.18);
  float cy = ground + 0.03 + tall * 0.42;
  vec2 n = vec2(fx / wide, (q.y - cy) / tall);
  float e = length(n);
  float d = (e - 1.0) * min(wide, tall);
  float guard = (1.0 - smoothstep(0.9, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.87, 0.99, abs(uv.y)));
  float flatness = 1.0 - smoothstep(0.04, 0.65, EDGE);
  float heat = clamp(1.0 - e, 0.0, 1.0);
  float heart = clamp(1.0 - length(vec2(fx / (wide * 0.5), (q.y - cy) / (tall * 0.62))), 0.0, 1.0);
  float steppedHeat = mix(heat, floor(heat * 4.0 + 0.42) / 4.0, flatness * 0.8);
  float steppedHeart = mix(heart, floor(heart * 4.0 + 0.42) / 4.0, flatness * 0.8);
  vec3 col = mix(c1, c0, smoothstep(0.0, 0.38, steppedHeat + 0.06));
  col = mix(col, c2, smoothstep(0.42, 0.92, steppedHeart + steppedHeat * 0.3));
  float body = fill(d);
  float bloom = p_soft * halo(max(e - 1.0, 0.0), 0.44) * 0.48;
  float a = max(body, bloom) * guard;
  vec3 outCol = mix(col, c2, clamp(bloom * 0.7 + (1.0 - body) * 0.5, 0.0, 0.85));
  return vec4(inked(outCol, d), a);
}`,
});

/**
 * Pool of flash light on the wet lot floor in front of the trucks (space: 'ground'). A long, gently scalloped
 * ellipse with ripple streaks; flat themes get a solid banded pool with an ink edge, soft themes a halo bloom.
 * c0 is the pool body, c1 the cool outer edge and c2 the bright reflection under the strike.
 */
export const lotPool = defineShape({
  name: 'lot-pool',
  about: 'A long rippled pool of flash light on the floor in front of the parked trucks, brightest under the strike.',
  params: { focus: 0, soft: 0, streaks: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float fx = uv.x * ASPECT - p_focus;
  float rx = 0.9 + 0.05 * exp(-fx * fx * 0.3);
  float ry = 0.72 + 0.04 * cos(uv.x * 5.2 + PLAY * 6.283);
  vec2 n = vec2(uv.x / rx, uv.y / ry);
  float e = length(n);
  float d = (e - 1.0) * min(rx, ry);
  float guard = (1.0 - smoothstep(0.9, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.86, 0.99, abs(uv.y)));
  float flatness = 1.0 - smoothstep(0.04, 0.65, EDGE);
  float heat = clamp(1.0 - e, 0.0, 1.0);
  float heart = clamp(1.0 - length(vec2(fx / (rx * 0.52), uv.y / (ry * 0.8))), 0.0, 1.0);
  float steppedHeat = mix(heat, floor(heat * 4.0 + 0.42) / 4.0, flatness * 0.8);
  float steppedHeart = mix(heart, floor(heart * 4.0 + 0.42) / 4.0, flatness * 0.8);
  float rip = 0.78 + 0.22 * sin(uv.y * 17.0 + uv.x * 6.0 + PLAY * 8.0) * p_streaks;
  vec3 col = mix(c1, c0, smoothstep(0.04, 0.7, steppedHeat + 0.1));
  col = mix(col, c2, smoothstep(0.42, 0.92, steppedHeart + steppedHeat * 0.3));
  col = mix(col, c1, clamp((1.0 - rip) * 0.42, 0.0, 0.5));
  float body = fill(d);
  float bloom = p_soft * halo(max(e - 1.0, 0.0), 0.46) * 0.44;
  float a = max(body, bloom) * guard;
  vec3 outCol = mix(col, c2, clamp(bloom * 0.65 + (1.0 - body) * 0.5, 0.0, 0.8));
  return vec4(inked(outCol, d), a);
}`,
});

/**
 * Side silhouette of one parked truck for flat hosts (the fallback shape of its extruded solid): box trailer or
 * cargo box, sloped cab and round wheels dipped under the body, with a dark body, an ink outline and a lightning
 * rim light along the upper edges. The quad is the truck's own box: uv.x spans its length and uv.y its squashed
 * height. model: 0 for a semi-trailer, 1 for a box truck. flip: 1 faces right, -1 faces left. rim: rim light
 * strength 0..1. c0 is the dark body (deep role), c2 the lightning rim highlight.
 */
export const truckSide = defineShape({
  name: 'truck-side',
  about: 'The side silhouette of a parked truck with round wheels, dark body and a bright lightning rim on its upper edges.',
  params: { model: 0, flip: 1, rim: 1 },
  glsl: `float edgeLine(vec2 p, vec2 a, vec2 b) {
  vec2 e = b - a;
  return dot(p - a, normalize(vec2(-e.y, e.x)));
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float boxModel = step(0.5, p_model);
  float sx = p_flip >= 0.0 ? 1.0 : -1.0;
  vec2 p = vec2(q.x * sx, q.y);
  float flatness = 1.0 - smoothstep(0.04, 0.65, EDGE);

  // Trailer (semi) or cargo box (box truck): an axis-aligned box in truck-side q space.
  vec2 loT = mix(vec2(-1.608, -0.375), vec2(-1.526, -0.375), boxModel);
  vec2 hiT = mix(vec2(0.206, 1.0), vec2(0.103, 0.893), boxModel);
  vec2 cT = (loT + hiT) * 0.5, hT = (hiT - loT) * 0.5;
  vec2 dT = abs(p - cT) - hT;
  float dTrailer = length(max(dT, 0.0)) + min(max(dT.x, dT.y), 0.0);

  // Cab: convex five-sided profile with a sloped windscreen and a short nose.
  vec2 a1 = mix(vec2(0.330, -0.375), vec2(0.227, -0.375), boxModel);
  vec2 a2 = mix(vec2(0.330, 0.679), vec2(0.227, 0.536), boxModel);
  vec2 a3 = mix(vec2(1.155, 0.679), vec2(1.031, 0.536), boxModel);
  vec2 a4 = mix(vec2(1.464, 0.036), vec2(1.340, -0.036), boxModel);
  vec2 a5 = mix(vec2(1.608, -0.375), vec2(1.526, -0.375), boxModel);
  float dCab = max(max(edgeLine(p, a1, a2), edgeLine(p, a2, a3)), max(edgeLine(p, a3, a4), max(edgeLine(p, a4, a5), edgeLine(p, a5, a1))));
  float dBody = min(dTrailer, dCab);

  // Wheels: round tyres dipped below the body, slightly oval in the ground view.
  vec2 rw = vec2(0.392, 0.339);
  float wy = -0.661;
  float dw1 = (length((p - vec2(mix(1.155, 1.093, boxModel), wy)) / rw) - 1.0) * 0.339;
  float dw2 = (length((p - vec2(mix(-0.516, -0.825, boxModel), wy)) / rw) - 1.0) * 0.339;
  float dw3 = (length((p - vec2(-1.361, wy)) / rw) - 1.0) * 0.339 + boxModel * 5.0;
  float dWheel = min(min(dw1, dw2), dw3);
  float d = min(dBody, dWheel);

  // Dark silhouette body shading upward, wheels a shade deeper.
  float shade = clamp(smoothstep(-0.45, 1.0, q.y), 0.0, 1.0);
  float stepped = floor(shade * 3.0 + 0.5) / 3.0;
  float sh = mix(shade, stepped, flatness * 0.85);
  vec3 col = mix(c0 * 0.34, c0 * 0.72, sh);
  float wheelMask = (1.0 - smoothstep(-0.025, 0.025, dWheel - dBody));
  col = mix(col, c0 * 0.24, wheelMask);

  // Lightning rim light hugging the upper silhouette edge.
  float rim = (1.0 - smoothstep(0.0, 0.15, -d)) * smoothstep(-0.25, 0.35, q.y) * p_rim;
  col = mix(col, c2, clamp(rim * 0.9, 0.0, 0.92));

  float a = fillw(d, 0.4);
  return vec4(inked(col, d), a);
}`,
});
