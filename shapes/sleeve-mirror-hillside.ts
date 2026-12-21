import { defineShape } from '../core/define.ts';

// The glass oval doubles as the inner edge of the frame, so every layer shares one distance.
const OVAL = `float ovalD(vec2 p, vec2 c, vec2 r) {
  return (length((p - c) / r) - 1.0) * min(r.x, r.y);
}`;

export const mirrorSky = defineShape({
  name: 'sleeve-mirror-sky',
  about: 'An oval mirror glass whose silver clears from the top into a sunlit sky with a drifting cloud.',
  params: { reveal: 0, sun: 0.075, salt: 0.5 },
  glsl: `${OVAL}
vec4 shape(vec2 uv) {
  vec2 centre = vec2(0.0, 0.24);
  vec2 radii = vec2(0.42, 0.54);
  float dG = ovalD(uv, centre, radii);
  float nx = uv.x / 0.42;
  float ss = smoothstep(0.0, 1.0, p_reveal);
  float skyY = mix(0.78, -0.30, ss);

  // Silver glass with one diagonal gleam travelling as the scene clears.
  float strip = uv.x - uv.y * 0.55;
  vec3 silver = mix(c0, c2, 0.30 + 0.40 * clamp((uv.y + 0.30) / 1.08, 0.0, 1.0));
  silver = mix(silver, c2, 0.50 * halo(abs(strip - mix(-0.85, 0.85, ss)), 0.17));

  // Sky: deep accent at the top, bright near the horizon.
  float sy = clamp((uv.y + 0.30) / 1.08, 0.0, 1.0);
  vec3 sky = mix(mix(c0, c2, 0.60), mix(c0, c1, 0.20), sy);

  // A soft cloud band drifting high and a sun rising with the land.
  float cloudY = 0.56 + 0.025 * cos(2.6 * nx + p_salt * 5.0);
  float cloudN = vnoise(vec2(nx * 2.1 + p_salt * 8.0 + T * 0.06, 4.0));
  float cloud = halo(abs(uv.y - cloudY), 0.05) * smoothstep(0.32, 0.74, cloudN);
  sky = mix(sky, c2, 0.42 * cloud);

  float sunX = 0.09 + 0.15 * (p_salt - 0.5);
  float dSun = length(uv - vec2(sunX, mix(0.20, 0.48, ss)));
  sky = mix(sky, c2, 0.34 * halo(dSun, p_sun * 2.0));
  sky = mix(sky, c2, fillw(dSun - p_sun, 0.12));

  vec3 col = mix(silver, sky, fillw(skyY - uv.y, 0.16));
  col = mix(col, mix(c0, c1, 0.45), 0.35 * fillw(dG + 0.045, 0.09));
  return vec4(inked(col, dG), fillw(dG, 0.14));
}`,
});

export const mirrorLand = defineShape({
  name: 'sleeve-mirror-land',
  about: 'Three rolling hill ridges with a small tarn that holds the sky, rising into the oval glass.',
  params: { reveal: 0, crest: 0.62, salt: 0.5 },
  glsl: `${OVAL}
vec4 shape(vec2 uv) {
  vec2 centre = vec2(0.0, 0.24);
  vec2 radii = vec2(0.42, 0.54);
  float dG = ovalD(uv, centre, radii);
  float nx = uv.x / 0.42;
  float ss = smoothstep(0.0, 1.0, p_reveal);
  float floorY = -0.30;

  float fa = (nx + 0.25 - 0.20 * p_salt) / 0.55;
  float fb = (nx - 0.55) / 0.38;
  float farY = 0.04 + p_crest * (0.05 + 0.17 * exp(-fa * fa) + 0.07 * exp(-fb * fb));
  float nearY = -0.10 + p_crest * (0.07 + 0.14 * (0.5 - 0.5 * nx) + 0.012 * sin(4.5 * nx + 1.0 + p_salt * 3.0));
  float fgY = -0.20 + p_crest * (0.05 + 0.03 * cos(3.2 * nx + p_salt * 4.0));

  float rFar = mix(floorY, farY, ss);
  float rNear = mix(floorY, nearY, ss);
  float rFg = mix(floorY, fgY, ss);

  vec3 farCol = c1;
  farCol = mix(farCol, c2, 0.50 * stroke(rFar - uv.y - 0.014, 0.014));
  vec3 nearCol = c0;
  nearCol = mix(nearCol, c1, 0.30 * smoothstep(0.0, 0.75, nx));
  nearCol = mix(nearCol, c2, 0.40 * stroke(rNear - uv.y - 0.013, 0.013));
  vec3 fgCol = mix(c1, c0, 0.12);

  // Three small pines stand on the slope, cut out against the hill.
  float trees = 0.0;
  for (int i = 0; i < 3; i++) {
    float tx = -0.20 + 0.19 * float(i) + 0.05 * (p_salt - 0.5) * float(i);
    float bh = 0.052 + 0.012 * float(i);
    float baseY = -0.058 - 0.045 * float(i);
    float dT = max(abs(uv.x - tx) - (0.36 - 0.06 * float(i)) * bh * (1.0 - clamp((uv.y - baseY) / bh, 0.0, 1.0)), max(uv.y - (baseY + bh), baseY - uv.y));
    trees = max(trees, fillw(dT, 0.06));
  }
  nearCol = mix(nearCol, c1, trees);

  // A small tarn in the valley holds the sky, its sun and two ripples.
  vec2 pc = vec2(0.10 + 0.08 * (p_salt - 0.5), -0.100);
  float dp = (length((uv - pc) / vec2(0.17, 0.040)) - 1.0) * 0.040;
  float pond = fillw(dp, 0.14) * fillw(uv.y - rNear, 0.12);
  vec3 water = mix(mix(c2, c0, 0.30), mix(c2, c0, 0.62), clamp((uv.y - pc.y + 0.040) / 0.080, 0.0, 1.0));
  float rip = stroke(uv.y - pc.y + 0.010 - 0.004 * cos(14.0 * nx + p_salt * 4.0), 0.0028)
            + stroke(uv.y - pc.y - 0.004 - 0.003 * cos(18.0 * nx + 1.0), 0.0022);
  water = mix(water, c2, 0.70 * clamp(rip, 0.0, 1.0));
  water = mix(water, c2, 0.70 * halo(length((uv - vec2(0.10 + 0.10 * (p_salt - 0.5), pc.y + 0.002)) * vec2(1.0, 3.0)), 0.042));
  water = mix(water, c1, 0.85 * fillw(dp + 0.009, 0.055));

  vec3 land = mix(farCol, nearCol, fillw(uv.y - rNear, 0.10));
  land = mix(land, fgCol, fillw(uv.y - rFg, 0.10));
  land = mix(land, water, pond);

  float dL = max(dG, uv.y - max(rFar, max(rNear, rFg)));
  return vec4(inked(land, dL), fillw(dL, 0.14));
}`,
});

export const mirrorGleam = defineShape({
  name: 'sleeve-mirror-gleam',
  about: 'A diagonal band of sheen travelling across the mirror glass.',
  params: { track: 0, width: 0.055 },
  glsl: `${OVAL}
vec4 shape(vec2 uv) {
  float dG = ovalD(uv, vec2(0.0, 0.24), vec2(0.42, 0.54));
  float strip = uv.x * 0.78 + uv.y * 0.62;
  float cov = fillw(dG, 0.12);
  float band = fillw(abs(strip - p_track) - p_width, 0.14);
  float core = fillw(abs(strip - p_track) - p_width * 0.45, 0.08);
  vec3 col = mix(c1, c0, core);
  return vec4(col, cov * band);
}`,
});

export const mirrorFrame = defineShape({
  name: 'sleeve-mirror-frame',
  about: 'An oval gilt hand mirror frame with a beaded rim, a diamond finial and a short collar grip.',
  params: { glint: 0.25 },
  glsl: `${OVAL}
vec4 shape(vec2 uv) {
  uv *= 1.08; // Match the padded frame quad, keeping all glass coordinates unchanged.
  vec2 centre = vec2(0.0, 0.24);
  float dIn = ovalD(uv, centre, vec2(0.41, 0.53));
  float dOut = ovalD(uv, centre, vec2(0.545, 0.67));
  float band = max(dOut, -dIn);

  vec2 j = uv - vec2(0.0, 0.935);
  float dJewel = (abs(j.x) / 0.062 + abs(j.y) / 0.062 - 1.0) * 0.062;
  float dCollar = max(abs(uv.x) - 0.075, abs(uv.y - 0.885) - 0.024);

  float hw = 0.040 + 0.075 * clamp((-uv.y - 0.42) / 0.40, 0.0, 1.0);
  float dHandle = max(abs(uv.x) - hw, max(uv.y + 0.40, -0.92 - uv.y));

  float d = min(band, min(dJewel, min(dCollar, dHandle)));

  // Beaded band: three ridges with a groove and a lit inner lip.
  float lv = clamp(dIn / max(0.02, dIn - dOut), 0.0, 1.0);
  float beads = 0.5 + 0.5 * cos(lv * 15.7);
  vec3 metal = mix(c1, c0, 0.72 + 0.22 * beads);
  metal = mix(metal, c1, 0.70 * fillw(abs(lv - 0.52) - 0.05, 0.06));
  metal = mix(metal, c2, 0.45 * fillw(lv - 0.12, 0.06));
  metal = mix(metal, c1, 0.50 * fillw(0.93 - lv, 0.05));
  float ang = atan(uv.y - centre.y, uv.x);
  metal = mix(metal, c2, 0.75 * halo(abs(ang - p_glint), 0.55));

  // Column-shaded grip with a ring collar.
  vec3 grip = mix(c1, c0, 0.55 + 0.35 * (1.0 - clamp(abs(uv.x) / max(0.02, hw), 0.0, 1.0)));
  grip = mix(grip, c2, 0.50 * fillw(abs(uv.y + 0.445) - 0.018, 0.05));

  vec3 collarCol = mix(c1, c0, 0.25);
  vec3 gem = mix(c1, c0, 0.55);
  gem = mix(gem, c2, 0.80 * fillw(length(j - vec2(-0.016, 0.020)) - 0.018, 0.06));

  vec3 col = metal;
  col = mix(col, grip, fillw(dHandle, 0.09));
  col = mix(col, collarCol, fillw(dCollar, 0.05));
  col = mix(col, gem, fillw(dJewel, 0.06));
  return vec4(inked(col, d), fillw(d, 0.10));
}`,
});

export const sleeveWrap = defineShape({
  name: 'sleeve-mirror-sleeve',
  about: 'A draped sleeve cuff with deep vertical folds, a bright trimmed opening and a round button, wrapping the mirror grip.',
  params: { folds: 3, trim: 0.085, salt: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float nx = uv.x / 0.50;
  float top = -0.465 - 0.11 * min(nx * nx, 1.6);
  float bot = -0.965 + 0.06 * min(nx * nx, 1.6);
  float drop = clamp((-uv.y - 0.465) / 0.50, 0.0, 1.0);
  float halfW = 0.47 + 0.16 * drop;
  float d = max(abs(uv.x) - halfW, max(uv.y - top, bot - uv.y));

  float fx = clamp(uv.x / halfW, -1.0, 1.0);
  float wave = 0.5 + 0.5 * cos(3.14159 * p_folds * fx + 0.55 * sin(uv.y * 3.5 + p_salt * 4.0));
  float ridge = smoothstep(0.10, 0.85, wave);
  vec3 cloth = mix(c1, c0, 0.16 + 0.72 * ridge);
  cloth = mix(cloth, c1, 0.26 * drop);
  cloth = mix(cloth, c2, 0.12 * smoothstep(0.86, 1.0, wave));

  vec3 trimCol = c2;
  trimCol = mix(trimCol, c1, 0.55 * stroke(uv.y - (top - p_trim), 0.008));
  trimCol = mix(trimCol, c2, 0.75 * fillw(abs(uv.y - (top - p_trim * 0.5)) - p_trim * 0.14, 0.06));
  vec3 col = mix(cloth, trimCol, fillw((top - p_trim) - uv.y, 0.09));
  col = mix(col, mix(c1, c0, 0.12), fillw(uv.y - (bot + p_trim * 0.85), 0.09));

  vec2 bc = vec2(-0.22, -0.70);
  float db = length(uv - bc) - 0.062;
  vec3 btn = mix(c1, c2, 0.55 + 0.35 * fillw(length(uv - bc - vec2(-0.016, 0.016)) - 0.036, 0.07));
  btn = mix(btn, c1, 0.65 * fillw(db + 0.026, 0.06));
  col = mix(col, btn, fillw(db, 0.08));

  return vec4(inked(col, d), fillw(d, 0.10));
}`,
});
