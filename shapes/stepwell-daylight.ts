import { defineShape } from '../core/index.ts';

// The stone stairwell: stepped treads and risers narrowing down a shaft, framed by two stone walls.
// Layout constants in quad uv (-1..1): stair top at y = 0.76, bottom at y = -0.90, opening top at y = 0.95.
export const wellSteps = defineShape({
  name: 'stepwell-stairs',
  about: 'A stairway of stone treads and risers narrowing down into a well, with side walls.',
  params: { span: 0.78, taper: 0.44, steps: 7, grain: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float yTop = 0.72, yBot = -0.90, skyTop = 0.90, spanY = 1.62;
  float t = clamp((yTop - uv.y) / spanY, 0.0, 1.0);
  float halfW = mix(p_span, p_span * (1.0 - p_taper), t);
  float ax = abs(uv.x);
  float outer = p_span + 0.10;
  float stepsN = max(1.0, p_steps);
  float pitch = spanY / stepsN;
  float rc = (yTop - uv.y) / pitch;
  float f = fract(rc);
  float row = clamp(floor(rc), 0.0, stepsN - 1.0);
  float tt = clamp(row / max(1.0, stepsN - 1.0), 0.0, 1.0);
  float grain = 0.94 + 0.10 * vnoise(uv * vec2(11.0, 9.0) + vec2(p_grain * 23.0, p_grain * 17.0));
  float isFlat = step(EDGE, 0.2);

  // ---- side walls: between the inner shaft edge and the outer rim, bottom to opening top ----
  float dWall = max(max(ax - outer, halfW - ax), max(yBot - uv.y, uv.y - skyTop));
  float mWall = fillw(dWall, 0.2);
  float wallF = fract(rc);
  float seam = 1.0 - smoothstep(0.0, 0.05, min(wallF, 1.0 - wallF));
  seam = mix(seam, step(0.5, seam), isFlat);
  float inner = clamp((ax - halfW) / max(0.001, outer - halfW), 0.0, 1.0);
  vec3 wallCol = mix(c0, c1, 0.22) * mix(1.0, 0.46, t);
  wallCol *= mix(1.06, 0.72, inner * inner);
  wallCol *= mix(1.0, 0.68, seam * 0.8);
  float coping = smoothstep(skyTop - 0.06, skyTop - 0.035, uv.y) * (1.0 - step(skyTop, uv.y));
  wallCol = mix(wallCol, mix(c2, c1, 0.2) * mix(0.98, 0.66, 1.0 - t), coping * 0.88);
  float rim = 1.0 - smoothstep(0.006, 0.03, ax - halfW);
  wallCol = mix(wallCol, mix(c2, c1, 0.35) * mix(1.0, 0.58, t), rim * 0.6);
  wallCol *= grain;
  wallCol = inked(wallCol, dWall);

  // ---- steps: between yBot and yTop inside the shaft ----
  float dStep = max(max(ax - halfW, yBot - uv.y), uv.y - yTop);
  float mStep = fillw(dStep, 0.16);
  float nose = 0.44;
  float aa = fwidth(f) * 0.75 + 0.001;
  float isTread = 1.0 - smoothstep(nose - aa, nose + aa, f);
  isTread = mix(isTread, 1.0 - step(nose, f), isFlat);
  vec3 tread = mix(c0, c1, 0.3) * mix(1.0, 0.62, t) * mix(0.86, 1.0, clamp(f / nose, 0.0, 1.0));
  vec3 riser = mix(c0, c1, 0.08) * mix(0.92, 0.48, t) * mix(1.0, 0.78, clamp((f - nose) / (1.0 - nose), 0.0, 1.0));
  vec3 stepCol = mix(riser, tread, isTread);
  float crease = 1.0 - smoothstep(0.0, 0.032, f * pitch);
  stepCol *= mix(1.0, 0.66, crease * 0.8);
  float dNose = abs(f - nose) * pitch - 0.016;
  float mNose = fillw(dNose, 0.1);
  vec3 noseCol = mix(c2, c1, 0.22) * mix(1.02, 0.62, t);
  stepCol = mix(stepCol, noseCol, mNose);
  float sideSh = 1.0 - smoothstep(0.0, 0.04, halfW - ax);
  stepCol *= mix(1.0, 0.72, sideSh);
  stepCol *= grain;
  stepCol = inked(stepCol, dStep);

  vec3 rgb = wallCol;
  float a = mWall;
  rgb = mix(rgb, stepCol, mStep);
  a = mStep + a * (1.0 - mStep);
  return vec4(rgb, a);
}`,
});

// Stepped bands of daylight, one on each tread, bright and full at the top and dimmer as they go down.
export const wellBands = defineShape({
  name: 'stepwell-bands',
  about: 'Stepped bands of daylight lying on the stair treads, growing dimmer down the shaft.',
  params: { span: 0.78, taper: 0.44, steps: 7, band: 0.3, falloff: 0.74, slant: 0.22, front: 1, phase: 0, shimmer: 0.05 },
  glsl: `vec4 shape(vec2 uv) {
  float yTop = 0.72, yBot = -0.90, spanY = 1.62;
  float stepsN = max(1.0, p_steps);
  float pitch = spanY / stepsN;
  float rc = (yTop - uv.y) / pitch;
  if (rc < 0.0 || rc >= stepsN) return vec4(0.0);
  float row = floor(rc);
  float f = fract(rc);
  float t = clamp((yTop - uv.y) / spanY, 0.0, 1.0);
  float halfW = mix(p_span, p_span * (1.0 - p_taper), t);
  float tt = clamp(row / max(1.0, stepsN - 1.0), 0.0, 1.0);
  float cy = 0.22;
  float halfBand = 0.5 * p_band;
  float dy = (abs(f - cy) - halfBand) * pitch;
  float shift = p_slant * tt * p_span * 0.46;
  float bw = halfW * 0.88;
  float dx = abs(uv.x - shift) - bw;
  float d = max(dx, dy);
  d = max(d, abs(uv.x) - (halfW - 0.018));
  float cov = fillw(d, 0.18);

  float lit = clamp((p_front - (tt * 0.78 + 0.04)) / 0.18, 0.0, 1.0);
  lit = lit * lit * (3.0 - 2.0 * lit);
  if (EDGE <= 0.2) lit = step(0.42, lit);

  float fMax = max(1.0, stepsN - 1.0);
  float g = clamp((1.0 - pow(p_falloff, row)) / max(0.001, 1.0 - pow(p_falloff, fMax)), 0.0, 1.0);
  vec3 col = g < 0.5 ? mix(c0, c1, g * 2.0) : mix(c1, c2, g * 2.0 - 1.0);
  float top = clamp((cy - f + halfBand) / max(0.001, p_band), 0.0, 1.0);
  col = mix(col, c0, (1.0 - g) * 0.25 * top);
  col *= mix(1.08, 0.52, pow(g, 0.85));
  float shim = 1.0 + p_shimmer * sin(T * 1.7 + row * 1.9 + p_phase * 6.2831853 + uv.x * 2.0);
  col *= shim;

  float a = cov * lit;
  if (EDGE > 0.2) {
    float haloA = halo(max(d, 0.0), 0.085) * 0.34 * lit * (1.0 - 0.45 * g);
    a = max(a, haloA * step(0.0, d));
  }
  return vec4(col, a);
}`,
});

// The bright opening at the top of the well and the rays of daylight fanning down from it.
export const wellSkylight = defineShape({
  name: 'stepwell-skylight',
  about: 'A bright sky opening at the top of the well with slanting rays of daylight fading into the shaft.',
  params: { span: 0.78, taper: 0.44, open: 1, aperture: 0.8, rays: 4, slant: 0.22, phase: 0, shimmer: 0.05 },
  glsl: `vec4 shape(vec2 uv) {
  float yTop = 0.72, skyTop = 0.90, spanY = 1.62;
  float open = clamp(p_open, 0.0, 1.0);
  if (open <= 0.002) return vec4(0.0);
  float t = clamp((yTop - uv.y) / spanY, 0.0, 1.0);
  float halfW = mix(p_span, p_span * (1.0 - p_taper), t);

  float yOpen = mix(skyTop - 0.02, yTop - 0.012, open);
  float dOpen = max(max(abs(uv.x) - p_span, yOpen - uv.y), uv.y - skyTop);
  float mOpen = fillw(dOpen, 0.16);
  float yn = clamp((uv.y - yOpen) / max(0.001, skyTop - yOpen), 0.0, 1.0);
  float xn = clamp(abs(uv.x) / max(0.001, p_span), 0.0, 1.0);
  vec3 skyCol = mix(c1, c0, clamp((1.0 - xn * 0.75) * mix(0.45, 1.0, p_aperture) * (0.55 + 0.45 * yn), 0.0, 1.0));
  skyCol = inked(skyCol, dOpen);

  float depth = yTop - uv.y;
  float below = step(0.0, depth) * step(depth, spanY);
  float shaftM = fillw(abs(uv.x) - (halfW - 0.012), 0.16);
  float len = 0.42 + 0.66 * p_aperture;
  float fall = clamp(1.0 - depth / max(0.05, len), 0.0, 1.0);
  float xs = (uv.x - p_slant * depth * 0.75) / max(0.05, p_span);
  float rayN = 0.5 + 0.5 * cos(xs * p_rays * 6.2831853 + p_phase * 6.2831853);
  rayN = clamp(rayN + p_shimmer * sin(T * 1.3 + xs * 4.0 + p_phase * 6.2831853), 0.0, 1.0);
  float belowM = below * shaftM;

  vec3 rgb = skyCol;
  float a = mOpen;
  if (EDGE > 0.2) {
    float rayA = smoothstep(0.55, 0.98, rayN) * fall * fall * 0.42 * p_aperture * belowM;
    vec3 rayCol = mix(c1, c0, 0.45 * fall);
    rgb = mix(rgb, rayCol, clamp(rayA, 0.0, 1.0));
    a = rayA + a * (1.0 - rayA);
    float glowA = halo(max(dOpen, 0.0), 0.09) * 0.5 * p_aperture * (1.0 - mOpen);
    rgb = mix(rgb, c1, clamp(glowA, 0.0, 1.0));
    a = glowA + a * (1.0 - glowA);
  }
  return vec4(rgb, a);
}`,
});
