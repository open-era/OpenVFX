// Procedural drifting interstellar nebula clouds: domain-warped periodic gas filaments,
// winding dark dust lanes, and slowly swelling emission patches.
// Uses PLAY (fixed per play) and integer drift/pulse cycles over U in 0..1 so loops close
// seamlessly without ever reading SEED (which changes each period).
import { defineShape } from '../core/define.ts';

export const nebulaCloud = defineShape({
  name: 'nebula-cloud',
  about:
    'A drifting interstellar nebula cloud: swirling filamentary gas in c0 with glowing swelling patches in c1 and ' +
    'dark dust veins in c2. Loops seamlessly when drift and pulse are whole numbers.',
  params: {
    /** Cloud thickness/coverage. Animating toward 0 cleanly erodes the cloud on close. */
    density: 1,
    /** Whole periodic drift cycles per loop period (negative drifts left, 0 holds still). */
    drift: 1,
    /** Domain-warp curl strength for cosmic gas filaments. */
    warp: 1,
    /** Depth of winding dark dust veins inside the gas. */
    dust: 0.7,
    /** Strength of slow bright-patch swelling over the loop. */
    swell: 1,
    /** Whole swell cycles per loop period. */
    pulse: 1,
    /** Pattern offset so stacked parallax layers form distinct clouds. */
    shift: 0,
    /** Tilt of the cosmic gas band and drift axis, in radians. */
    tilt: 0.3,
    /** Pattern scale across the periodic lattice. */
    zoom: 1,
    /** Coverage threshold: lower draws broader clouds, higher draws focused patches or veins. */
    cutoff: 0.32,
    /** Soft-theme translucency multiplier (unused on flat themes so no ghost or dither appears). */
    softAlpha: 0.6,
    /** Layer kind: 0 = glowing gas cloud, 1 = dark dust filament lanes, 2 = bright swelling patches. */
    kind: 0,
  },
  glsl: `
float nebHash(vec2 p) {
  vec2 q = mod(p, 32.0);
  return hash21(q + vec2(3.1, 7.7));
}

float nebNoise(vec2 p, float per) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 i0 = mod(i, per);
  vec2 i1 = mod(i + 1.0, per);
  float a = nebHash(i0);
  float b = nebHash(vec2(i1.x, i0.y));
  float c = nebHash(vec2(i0.x, i1.y));
  float d = nebHash(i1);
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float nebFbm2(vec2 p, float per) {
  return 0.64 * nebNoise(p, per) + 0.36 * nebNoise(p * 2.0 + vec2(1.37, 2.91), per * 2.0);
}

float nebFbm(vec2 p, float per) {
  float v = 0.50 * nebNoise(p, per);
  v += 0.32 * nebNoise(p * 2.0 + vec2(1.37, 2.91), per * 2.0);
  v += 0.18 * nebNoise(p * 4.0 + vec2(3.73, 1.19), per * 4.0);
  return v;
}

vec4 shape(vec2 uv) {
  // Smooth radial-box safety fade strictly inside the quad border so quad edges never clip.
  vec2 b = abs(uv);
  float boxDist = max(b.x / 0.94, b.y / 0.92);
  float radDist = length(uv / vec2(0.98, 0.96));
  float edgeFade = (1.0 - smoothstep(0.58, 1.0, max(boxDist, radDist * 0.94)));
  if (edgeFade <= 0.001 || p_density <= 0.001) return vec4(c0, 0.0);

  // Rotate into a sweeping diagonal cosmic band; periodic 4-cell lattice wraps cleanly per drift cycle.
  float per = 4.0;
  vec2 bandUv = rot2(p_tilt) * uv;
  vec2 p = bandUv * vec2(1.35, 1.55) * p_zoom;
  float turns = floor(p_drift + 0.5);
  float playShift = PLAY * per;
  vec2 base = p + vec2(-turns * U * per + p_shift + playShift, p_shift * 0.63 + playShift * 0.71);

  // Smooth periodic domain warp creates sweeping cosmic arms, open starry bays, and curling filaments.
  float wAmp = 0.82 * p_warp;
  float wx = nebNoise(base + vec2(1.4, 2.8), per) - 0.5;
  float wy = nebNoise(base + vec2(3.1, 0.7), per) - 0.5;
  vec2 q = base + vec2(wx, wy) * wAmp;

  // Sweeping, noise-sculpted diagonal ribbon mask: stretches wide across space with ragged organic
  // tendrils and open dark voids, avoiding any circular planet silhouette.
  vec2 warpedBand = bandUv * vec2(0.68, 1.12) + vec2(wx, wy) * (0.64 * clamp(p_warp, 0.4, 1.6));
  float lobe = 0.82 + 0.42 * wx;
  float bandMask = (1.0 - smoothstep(0.08, 1.06, dot(warpedBand, warpedBand) / max(lobe, 0.35))) * edgeFade;

  // High-contrast 3-octave cloud density so deep starry bays open between billowing gas ridges.
  float gas = nebFbm(q, per);
  float wisp = clamp((gas - 0.22) / 0.6, 0.0, 1.0);
  float cloud = pow(wisp, 1.28);

  // Sinuous dark dust filaments winding smoothly through the glowing gas (exact periodic coords).
  float ridgeCenter = nebFbm2(q + vec2(2.2, 1.5), per) * 2.0 - 1.0;
  float ridgeRaw = 1.0 - sqrt(ridgeCenter * ridgeCenter + 0.03);
  float lane = pow(clamp(ridgeRaw, 0.0, 1.0), 3.1) * p_dust;

  // Slow periodic swelling of bright star-forming emission knots across the 12 s loop.
  float pulses = max(1.0, floor(p_pulse + 0.5));
  float breath = 0.5 + 0.5 * sin(6.2831853 * (U * pulses + p_shift * 0.37) + (wy + 0.5) * 5.2);
  float swellBoost = 1.0 + 0.46 * p_swell * (breath - 0.5);

  float isLane = step(0.5, p_kind) * step(p_kind, 1.5);
  float isPatch = step(1.5, p_kind);

  // Sculpted field strength per layer kind.
  // Low-density gas still has a continuous luminous filament. Bend it with
  // the periodic flow so even quiet phases hold a wispy, connected shape.
  float filamentY = bandUv.y + wy * 0.43 - wx * 0.16;
  float taper = 1.0 - smoothstep(0.24, 0.78, abs(bandUv.x));
  float filament = 1.0 - smoothstep(0.015, 0.12 + 0.24 * cloud, abs(filamentY));
  float ridge = filament * taper * edgeFade * (0.66 + 0.18 * wisp);
  float gasField = max(cloud * bandMask, ridge) * p_density * mix(1.0, swellBoost, 0.35);
  float laneField = lane * smoothstep(0.14, 0.58, cloud) * bandMask * p_density * 0.96;
  float patchField = pow(clamp(cloud * 1.12, 0.0, 1.0), 1.6) * (0.55 + 0.68 * breath * clamp(p_swell, 0.0, 2.0)) * bandMask * p_density;
  float field = mix(mix(gasField, laneField, isLane), patchField, isPatch);

  // Signed distance: negative inside cloud, positive outside.
  float d = p_cutoff - field;

  // Theme-adaptive edge: 0 on flat themes (toon/pixel), 1 on soft glowing themes (neon).
  float soft = smoothstep(0.12, 0.5, EDGE);

  // Flat themes draw crisp, solid organic silhouettes (zero half-transparent ghosts or checker dither).
  // Soft themes draw velvety translucent interstellar gas and misty dust lanes with soft feathering.
  float hardCov = fill(d);
  float featherHi = mix(0.28, 0.42, isLane);
  float featherLo = mix(-0.26, -0.44, isLane);
  float softCov = smoothstep(featherHi, featherLo, d) * edgeFade;
  float outerHalo = halo(max(d, 0.0), 0.24) * edgeFade * 0.34 * (1.0 - isLane);
  float softA = clamp((softCov + outerHalo) * p_softAlpha, 0.0, 1.0);
  float cov = mix(hardCov, softA, soft);

  // Paint using c0 (main gas), c1 (swelling highlight / backlit rim), c2 (dark dust).
  float bright = smoothstep(p_cutoff + 0.02, p_cutoff + 0.32, field);
  float vein = smoothstep(0.22, 0.74, lane) * (1.0 - isLane);
  float band = mix(floor(bright * 3.0 + 0.25) / 3.0, bright, soft);
  vec3 gasCol = mix(c0, c1, clamp(band * (0.68 + 0.32 * breath), 0.0, 1.0));
  gasCol = mix(gasCol, c2, clamp(vein * 0.52, 0.0, 0.65));
  vec3 laneCol = mix(c1, c0, smoothstep(p_cutoff, p_cutoff + 0.16, field));
  vec3 patchCol = mix(c0, c1, clamp(band * 0.85 + 0.12, 0.0, 1.0));
  vec3 col = mix(mix(gasCol, laneCol, isLane), patchCol, isPatch);

  // Keep toon ink on the main gas & dust silhouettes; leave glowing inner patches clean and luminous.
  vec3 outlined = mix(inked(col, d), col, isPatch * 0.85);
  vec3 finalCol = mix(outlined, col, soft);
  return vec4(finalCol, cov);
}
`,
});
