import { defineShape } from '../core/define.ts';

// A low, wide vault with a curved lower edge shared by the four depth planes.
const vault = `float boundary(vec2 q) {
  vec2 b = abs(q);
  return max(b.x - 0.916, b.y + 0.23 * pow(abs(b.x), 4.0) - 0.91);
}`;

export const alpineDusk = defineShape({
  name: 'alpine-dusk', about: 'Starlight deepens toward the zenith above a pool of twilight.',
  params: { afterglow: 0.55, breath: 0, palette: 0 },
  glsl: `${vault}
vec4 shape(vec2 uv) {
  float d = boundary(uv);
  float altitude = clamp(uv.y + 0.28, 0.0, 1.0);
  float haze = exp(-altitude * (5.1 - 3.3 * p_afterglow));
  float pass = exp(-3.6 * (uv.x - 0.13) * (uv.x - 0.13));
  float ribbon = vnoise(vec2(uv.x * 3.0 + PLAY, uv.y * 12.0 + 0.12 * p_breath));
  vec3 night = c0 * (0.115 + 0.36 * haze) + c1 * (0.036 + 0.43 * haze);
  vec3 air = mix(night, c2, haze * (0.24 + 0.48 * pass) * (0.82 + 0.18 * ribbon + 0.04 * p_breath));
  // A supplied palette already contains the game's chosen night and horizon values.
  float band = smoothstep(0.02, 0.64, altitude + 0.08 * ribbon - 0.24 * p_afterglow);
  vec3 gradient = mix(c2, c0, band) * (1.0 - 0.23 * altitude);
  air = mix(air, gradient, p_palette);
  return vec4(inked(air, d * 4.0), fillw(d, 0.09));
}`,
});

export const alpineStars = defineShape({
  name: 'alpine-stars', about: 'Jittered pinpoints and a few four-ray stars with independent slow twinkles.',
  params: { stars: 17, brilliance: 1, twinkle: 0.68, phase: 0 },
  glsl: `${vault}
vec4 shape(vec2 uv) {
  vec2 grid = uv * vec2(ASPECT, 1.0) * (0.5 * p_stars / ASPECT) + 7.0 * p_phase;
  vec2 cell = floor(grid);
  vec2 key = cell + PLAY * 9.0;
  float rank = hash21(key);
  vec2 jitter = vec2(hash21(key + 13.6), hash21(key - 19.2));
  vec2 q = (fract(grid) - 0.18 - 0.64 * jitter) * (2.0 * ASPECT / p_stars);
  float wave = 0.5 + 0.5 * cos(6.2831853 * (U * (1.0 + floor(2.0 * jitter.x)) + jitter.y + p_phase));
  float bright = 1.0 - p_twinkle * (1.0 - wave) * 0.72;
  float r = max(min(0.51 * PIXEL, 0.36 * ASPECT / p_stars), (0.007 + 0.015 * rank * rank) * p_brilliance * bright);
  vec2 a = abs(q);
  float pin = length(q) - r;
  float arm = min(3.1 * r, 0.43 * ASPECT / p_stars);
  float rays = min(a.x, a.y) * 4.0 + max(a.x, a.y) - arm;
  float d = rank > 0.89 ? min(pin, rays) : pin;
  float gain = max(fillw(d, 0.025), 0.42 * EDGE * halo(max(pin, 0.0), 2.8 * r));
  vec3 star = mix(mix(c1, c2, jitter.y), c0, 0.26 + rank * 0.32);
  star += 0.48 * (c1 + c2) * rank;
  return vec4(star * (0.46 + 0.54 * bright), gain * fillw(max(boundary(uv) + 0.012, -0.3 - uv.y), 0.04));
}`,
});

export const alpineRange = defineShape({
  name: 'alpine-range', about: 'Two overlapping sawtooth ridges with moonlit faces and broken snow lines.',
  params: { relief: 1, sheen: 0, palette: 0 },
  glsl: `${vault}
float summit(float x, float at, float rise, float left, float right) {
  return rise - max((at - x) * left, (x - at) * right);
}
vec4 shape(vec2 uv) {
  float x = uv.x;
  float grit = vnoise(vec2(x * 37.0, PLAY * 4.0)) - 0.5;
  float chips = vnoise(vec2(x * 89.0, 2.0 + PLAY)) - 0.5;
  float rear = -0.24 + p_relief * (0.15 + 0.23 * vnoise(vec2(8.0 * x, PLAY + 4.0)) + 0.1 * grit);
  float west = max(summit(x, -0.68, 0.47, 1.0, 1.45), summit(x, -0.39, 0.64, 1.9, 1.15));
  float east = max(summit(x, 0.48, 0.55, 1.2, 1.83), summit(x, 0.78, 0.43, 1.05, 1.54));
  float massif = max(max(west, east), summit(x, -0.06, 0.35, 1.9, 1.4));
  float crest = -0.39 + p_relief * (max(0.09, massif) + grit * 0.072 + chips * 0.032);
  float depth = crest - uv.y;
  float ridge = max(crest, rear);
  float flank = x + 0.39 * depth + 0.02 * grit;
  float fold = vnoise(vec2(flank * 16.0, uv.y * 2.2));
  float sunward = smoothstep(0.4, 0.59, fold + 0.18 * grit);
  float snow = 1.0 - smoothstep(0.02, 0.045, depth - (0.19 * sunward + 0.036 * chips) * smoothstep(0.28, 0.6, massif));
  vec3 farRock = mix(c1, c2, 0.52 + 0.22 * grit) * (0.55 + 0.12 * uv.y);
  vec3 rock = c0 * (0.29 + 0.16 * fold) + c1 * (0.065 + 0.18 * sunward);
  vec3 ice = mix(c1, c2, 0.26) * (0.7 + 0.23 * sunward + 0.04 * p_sheen);
  rock = mix(rock, mix(c1, c0, 0.32 * (1.0 - sunward)) * (0.59 + 0.24 * fold), p_palette);
  vec3 face = mix(farRock, mix(rock, ice, snow), fillw(-depth, 0.05));
  float d = max(boundary(uv), uv.y - ridge);
  return vec4(inked(face, d * 5.0), fillw(d, 0.065));
}`,
});

export const alpineSpurs = defineShape({
  name: 'alpine-spurs', about: 'Near pine-covered slopes framing the notch in the distant range.',
  params: { timber: 0.12, palette: 0 },
  glsl: `${vault}
vec4 shape(vec2 uv) {
  float x = uv.x;
  float valley = -0.69 + 0.44 * abs(x - 0.16) + 0.07 * vnoise(vec2(x * 8.0, 3.0 + PLAY));
  float trunk = x * 20.0 + 0.38 * vnoise(vec2(x * 12.0, PLAY));
  float height = p_timber * (0.22 + 0.94 * hash21(vec2(floor(trunk), PLAY)));
  float spread = abs(fract(trunk) - 0.5);
  float tip = 1.0 - spread * 3.8;
  float boughs = max(0.71 - spread * 2.25, 0.37 - spread * 0.86);
  float fir = height * max(tip, boughs);
  float d = max(boundary(uv), uv.y - valley - fir);
  float nearEdge = -0.9 + 0.47 * abs(x + 0.16) + 0.05 * sin(9.0 * x);
  vec3 slope = mix(c0, c1, 0.25) * (0.23 + 0.28 * p_palette);
  vec3 forest = mix(slope, mix(c0, c2, 0.17) * (0.09 + 0.16 * p_palette), fillw(uv.y - nearEdge, 0.05));
  return vec4(inked(forest, d * 6.0), fillw(d, 0.045));
}`,
});
