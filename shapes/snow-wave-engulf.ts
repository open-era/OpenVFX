// Screen-space shapes for ice.snow-wave-engulf: a rolling snow wave seen head-on that rushes toward the
// viewer, swells to fill the frame and breaks into flying powder before clearing.
// uv spans -1..1 across the screen; (uv - ANCHOR) * vec2(ASPECT, 1.0) gives round, effect-centred coordinates
// in which the screen is 2 units high.
import { defineShape } from '../core/define.ts';

const WAVE_COMMON = `
float swSmooth(float a, float b, float x) {
  float t = clamp((x - a) / max(b - a, 1e-5), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}

vec2 swCenter(float phase) {
  return vec2(
    0.05 * cos(PLAY * 6.2831853 + phase * 2.0),
    -0.04 + 0.05 * sin(PLAY * 4.710 + phase)
  );
}

// Wave frame: the mass turns with roll and winds tighter toward its centre by curl, so the snow billows
// curl into a rolling spiral instead of a regular pinwheel.
vec2 swTwist(vec2 rel, float r, float R, float roll, float curl) {
  float rr = max(R, 0.04);
  return rot2(roll + 0.85 * curl * log(r / rr + 0.45)) * rel / rr;
}

// Sculpted height of the rolling snow mass, with fine grain for powdery texture.
float swField(vec2 rel, float r, float R, float size, float curl, float roll, float phase) {
  vec2 w = swTwist(rel, r, R, roll, curl);
  float n = fbm(w * (1.25 * size) + vec2(phase * 3.7 + 11.3, 4.1 + roll * 0.15));
  float grain = vnoise(w * (6.5 * size) + vec2(phase * 9.1 + 3.3, roll * 0.3 + 6.2));
  return n * 0.84 + (grain - 0.5) * 0.26;
}

// Scalloped outer radius noise of the tumbling, billowing front.
float swRimNoise(vec2 dir, float size, float roll, float phase) {
  return fbm(dir * (1.6 * size) + vec2(phase * 5.3 + 2.7, roll * 0.25 + 7.1));
}

// One asymmetric crest arm curling inward from the rim around the wave's eye.
float swArm(float th, float r, float R, float roll) {
  return pow(0.5 + 0.5 * cos(th - 2.8 * log(r / max(R, 0.04) + 0.42) - roll * 0.9), 2.6);
}

// Scalloped outer radius of the tumbling, billowing front.
float swRim(vec2 dir, float th, float R, float size, float rough, float roll, float phase) {
  float n = swRimNoise(dir, size, roll, phase);
  float lobes = 0.5 + 0.5 * sin(3.0 * th + roll * 1.15 + phase * 2.1);
  return R * (0.78 + (0.2 + 0.14 * rough) * n + (0.05 + 0.05 * rough) * lobes);
}
`;

/**
 * The oncoming rolling snow wall: a billowing, curling mass with sculpted light and shadow that swells
 * outward from the centre until it covers the whole view. c0 = primary (snow body), c1 = secondary
 * (deep folds in the curl), c2 = bright lit billows and leading lip.
 */
export const snowWaveWall = defineShape({
  name: 'snow-wave-wall',
  about: 'A billowing wall of snow that swells outward from the centre and curls as it covers the frame.',
  params: {
    /** Outer radius of the wall in half-screen heights. */
    grow: 1,
    /** Rolling turn of the curl, in radians. */
    roll: 0,
    /** Scale of the billows and curl pattern. */
    size: 1,
    /** Strength of the spiral curl bands. */
    curl: 0.7,
    /** Raggedness of the billows and rim. */
    rough: 0.55,
    /** Per-play variation offset, 0..1. */
    phase: 0,
    /** 1 draws the calm reduced-motion tone, biased to the deeper shade. */
    calm: 0,
  },
  glsl: `${WAVE_COMMON}
vec4 shape(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  vec2 rel = q - swCenter(p_phase);
  float r = max(length(rel), 0.001);
  vec2 dir = rel / r;
  float th = atan(dir.y, dir.x);
  float R = max(p_grow, 0.04);
  float Rb = swRim(dir, th, R, p_size, p_rough, p_roll, p_phase);
  float d = r - Rb;

  float h0 = swField(rel, r, R, p_size, p_curl, p_roll, p_phase);
  vec2 rel2 = rel + vec2(-0.68, 0.73) * (R * 0.07);
  float h1 = swField(rel2, max(length(rel2), 0.001), R, p_size, p_curl, p_roll, p_phase);
  float shade = clamp(0.42 + (h0 - 0.5) * 0.75 + (h1 - h0) * (2.6 + 2.8 * p_rough), 0.0, 1.0);
  shade *= mix(1.0, 0.8, p_calm);

  // The fast rolled lip along the outer rim and one curling crest arm catch the most light.
  float rn = r / max(Rb, 0.001);
  float rimN = swRimNoise(dir, p_size, p_roll, p_phase);
  float tube = swSmooth(0.74, 1.0, rn) * (0.55 + 0.45 * rimN);
  float arm = swArm(th, r, R, p_roll) * swSmooth(0.16, 0.8, rn);
  shade = clamp(shade + 0.4 * arm + 0.3 * tube, 0.0, 1.0);
  shade *= mix(0.82, 1.0, swSmooth(0.04, 0.46, rn));

  // Flat styles get three bold cel-shaded tones; soft styles keep the full relief.
  float cel = step(EDGE, 0.2);
  float band = step(0.34, shade) * 0.5 + step(0.63, shade) * 0.5;
  float tone = mix(shade, band, cel);

  vec3 rgb = mix(mix(c1, c0, 0.18), c0, swSmooth(0.2, 0.46, tone));
  rgb = mix(rgb, c2, swSmooth(0.52, 0.78, tone));
  float a = fill(d);
  return vec4(inked(rgb, d), a);
}`,
});

/**
 * Bright froth and powder along the rolling crest and billow tops, aligned with the wall's geometry.
 * c0 = core (spindrift), c1 = accent (thick churned froth), c2 = primary (thin streaked foam).
 */
export const snowWaveCrest = defineShape({
  name: 'snow-wave-crest',
  about: 'Bright froth and powder streaking along the rolling crest and billow tops of the snow wave.',
  params: {
    /** Outer radius of the wall in half-screen heights. */
    grow: 1,
    /** Rolling turn of the curl, in radians. */
    roll: 0,
    /** Scale of the froth pattern. */
    size: 1,
    /** Strength of the spiral curl bands. */
    curl: 0.7,
    /** Raggedness of the rim. */
    rough: 0.55,
    /** Amount of froth and spindrift. */
    foam: 0.72,
    /** Per-play variation offset, 0..1. */
    phase: 0,
    /** 1 in the calm reduced-motion version. */
    calm: 0,
  },
  glsl: `${WAVE_COMMON}
vec4 shape(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  vec2 rel = q - swCenter(p_phase);
  float r = max(length(rel), 0.001);
  vec2 dir = rel / r;
  float th = atan(dir.y, dir.x);
  float R = max(p_grow, 0.04);
  float Rb = swRim(dir, th, R, p_size, p_rough, p_roll, p_phase);
  float d = r - Rb * 1.02;

  vec2 w = swTwist(rel, r, R, p_roll, p_curl);
  float n = fbm(w * (1.85 * p_size) + vec2(PLAY * 7.3 + p_phase, p_roll * 0.4 + 2.2));
  float rimN = swRimNoise(dir, p_size, p_roll, p_phase);
  float arm = swArm(th, r, R, p_roll);
  float froth = n * 0.52 + rimN * 0.24 + arm * 0.5;
  float gain = 0.8 + 0.5 * clamp(p_foam, 0.0, 1.3);

  float rn = r / max(Rb, 0.001);
  float lip = swSmooth(0.62, 1.0, rn);
  float cut = mix(0.72, 0.4, clamp(p_foam, 0.0, 1.3) / 1.3);
  float m1 = lip * swSmooth(cut, cut + 0.24, froth * gain);
  float m2 = swSmooth(0.6, 0.86, froth * gain) * swSmooth(0.2, 0.65, rn) * 0.85;
  float mask = max(m1, m2);
  float cel = step(EDGE, 0.2);
  mask = mix(mask, step(0.3, mask * gain) * 0.92, cel);

  vec3 rgb = mix(c2, c1, swSmooth(0.24, 0.54, froth * gain));
  rgb = mix(rgb, c0, swSmooth(0.6, 0.9, froth * gain));
  float a = clamp(mask, 0.0, 1.0) * fill(d);
  return vec4(inked(rgb, d), a);
}`,
});

/**
 * One pass of radial snow flakes in log-polar cells: every flake streams outward from the wave eye, growing
 * as it nears the camera and stretched along its motion. Returns straight-alpha colour.
 */
const FLAKE_COMMON = `
vec4 swFlakePass(vec2 rel, float rush, float dens, float size, float streak, float seedOff) {
  float r = max(length(rel), 0.05);
  float th = atan(rel.y, rel.x);
  float dth = 0.31415927;
  float lrMin = -1.832581;
  float lr = log(r);
  float colF = (th + 3.14159265) / dth;
  float rowF = (lr - lrMin) / dth;
  float ci = floor(colF);
  float rj = floor(rowF);
  vec2 cell = vec2(ci, rj) + vec2(seedOff, seedOff * 2.7);
  float h1 = hash21(cell + vec2(3.1, 1.7));
  float h2 = hash21(cell + vec2(17.3, 9.1));
  float h3 = hash21(cell + vec2(31.7, 23.9));
  float h4 = hash21(cell * 0.73 + vec2(5.3, 11.1));

  float speed = 0.7 + 0.6 * h3;
  float phase = fract(h2 + rush * speed);
  float lrC = lrMin + (rj + phase) * dth;
  float rc = exp(lrC);
  float angC = -3.14159265 + (ci + 0.5 + (h1 - 0.5) * 0.5) * dth;
  float dAng = (th - angC) * r;
  float dRad = r - rc;
  float fsize = size * 0.024 * rc * (0.6 + 0.5 * h3);
  float fl = length(vec2(dAng / max(fsize, 1e-4), dRad / max(fsize * streak, 1e-4)));
  float dotA = 1.0 - swSmooth(0.3, 1.0, fl);
  float fade = swSmooth(0.0, 0.16, phase) * (1.0 - swSmooth(0.84, 1.0, phase));
  float on = step(h4, clamp(dens * 0.9, 0.0, 1.0));
  float inner = swSmooth(0.1, 0.26, r);
  float a = dotA * fade * on * inner;
  vec3 col = mix(c2, c1, step(0.68, h1));
  col = mix(col, c0, swSmooth(0.35, 0.85, h3));
  return vec4(col, clamp(a, 0.0, 1.0));
}
`;

/**
 * Rushing snow flakes and powder streaks flying radially outward past the viewer in two layers.
 * c0 = core (bright flakes), c1 = primary (main flakes), c2 = accent (streak edges).
 */
export const snowWaveSpray = defineShape({
  name: 'snow-wave-spray',
  about: 'Snow flakes and powder streaks rushing outward toward the viewer, growing as they near the camera.',
  params: {
    /** Outward travel progress of the flakes. */
    rush: 0,
    /** Flake density, 0.3..1.9. */
    density: 1,
    /** Flake size multiplier. */
    size: 1,
    /** Radial streak length multiplier. */
    streak: 2.4,
    /** Per-play variation offset, 0..1. */
    phase: 0,
    /** 1 in the calm reduced-motion version. */
    calm: 0,
  },
  glsl: `${WAVE_COMMON}${FLAKE_COMMON}
vec4 shape(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  vec2 rel = q - swCenter(p_phase);
  vec4 f1 = swFlakePass(rel, p_rush, p_density, p_size, p_streak, p_phase * 11.0);
  vec4 f2 = swFlakePass(rel, p_rush * 1.18 + 0.37, p_density * 0.9, p_size * 0.78, p_streak * 0.85, p_phase * 5.0 + 31.0);
  float use2 = step(f1.a, f2.a);
  vec3 rgb = mix(f1.rgb, f2.rgb, use2);
  float a = max(f1.a, f2.a) * mix(1.0, 0.72, p_calm);
  return vec4(rgb, a);
}`,
});

/**
 * Swirling snow mist and spindrift around the rolling wall, thickening as the wave swallows the view.
 * c0 = secondary (deep haze), c1 = primary (mist body), c2 = accent (bright spindrift wisps).
 */
export const snowWaveMist = defineShape({
  name: 'snow-wave-mist',
  about: 'Swirling snow mist and spindrift boiling around the wave and thickening as it engulfs the view.',
  params: {
    /** Outer radius of the wall in half-screen heights. */
    grow: 1,
    /** Rolling turn of the mist, in radians. */
    roll: 0,
    /** Scale of the mist clouds. */
    size: 1,
    /** Strength of the spiral swirl bands. */
    curl: 0.7,
    /** Raggedness of the mist patches. */
    rough: 0.55,
    /** Per-play variation offset, 0..1. */
    phase: 0,
    /** 1 in the calm reduced-motion version. */
    calm: 0,
  },
  glsl: `${WAVE_COMMON}
vec4 shape(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  vec2 rel = q - swCenter(p_phase);
  float r = max(length(rel), 0.001);
  vec2 dir = rel / r;
  float R = max(p_grow, 0.04);

  vec2 w = swTwist(rel, r, R, p_roll * 0.6, p_curl * 0.8);
  float n1 = fbm(w * (1.15 * p_size) + vec2(PLAY * 8.1 + p_phase, p_roll * 0.25 + 1.3));
  float n2 = fbm(w * (2.15 * p_size) + vec2(p_roll * 0.4 + 3.7, PLAY * 5.3 - p_roll * 0.2));
  float cloud = n1 * 0.64 + n2 * 0.46;
  float rr = r / R;
  float env = (1.0 - swSmooth(0.95, 1.75, rr)) * (0.4 + 0.6 * swSmooth(0.05, 0.45, rr));
  float cel = step(EDGE, 0.2);
  float shapeM = swSmooth(0.46, 0.74, cloud * (0.65 + 0.55 * p_rough));
  shapeM = mix(shapeM, step(0.42, shapeM * 1.15), cel);
  env = mix(env, step(0.4, env) * 0.95, cel);
  float a = shapeM * env;
  vec3 rgb = mix(c0, c1, swSmooth(0.32, 0.74, cloud));
  rgb = mix(rgb, c2, swSmooth(0.58, 0.86, cloud + n2 * 0.25));
  return vec4(rgb, clamp(a, 0.0, 1.0));
}`,
});
