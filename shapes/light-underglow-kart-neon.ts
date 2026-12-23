// Custom shapes for light.underglow-kart-neon: the sleek flat perspective wet-tarmac underglow pool, concentric
// puddle ripples, the low-slung side-profile racing kart with helmeted driver, and the catching neon underglow strip.
// All geometry stays inside the quad borders so halos never clip, and flat themes draw crisp solid bands.
import { defineShape } from '../core/define.ts';

/**
 * Sleek flat perspective oval pool of neon light spilled onto wet rain-slicked tarmac beneath the kart,
 * with shimmering horizontal wet-asphalt reflection bands and subtle rain specular glints.
 * Paint with color 'primary' (neon pool), color2 'secondary' (outer wet asphalt), color3 'accent' (wet specular streaks).
 */
export const wetTarmacPool = defineShape({
  name: 'wet-tarmac-pool',
  about: 'A wide flat perspective pool of neon underglow light reflected across wet rain-slicked tarmac.',
  params: { scale: 1, lit: 1, wet: 1, px: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float sc = clamp(p_scale, 0.0, 1.0);
  float hard = step(0.5, p_px);
  float cel = max(hard, 1.0 - smoothstep(0.1, 0.4, EDGE));
  if (sc <= (cel > 0.5 ? 0.20 : 0.04)) return vec4(c0, 0.0);

  vec2 p = uv / max(sc, 0.1);
  float r = length(p);
  if (r > 0.94) return vec4(c0, 0.0);

  // Outer pool radius expands smoothly as the neon tube catches from dim stutter (0.45) to full steady band (0.86).
  float lit = clamp(p_lit, 0.18, 1.3);
  float spread = clamp(0.46 + 0.40 * clamp(lit, 0.0, 1.05), 0.44, 0.86);
  float innerR = spread * 0.68;
  float coreR = spread * 0.36;

  float dOuter = r - spread;
  float dInner = r - innerR;
  float dCore = r - coreR;

  float outerMask = mix(fillw(dOuter, 0.35), step(dOuter, 0.0), hard);
  float innerMask = mix(fillw(dInner, 0.35), step(dInner, 0.0), hard);
  float coreMask = mix(fillw(dCore, 0.35), step(dCore, 0.0), hard);

  // Horizontal rain-slicked tarmac reflection bands stretched cleanly across the puddle.
  float wetW = clamp(0.45 + 0.35 * p_wet, 0.35, 1.0);
  float s1 = max(abs(p.x + 0.04) - 0.58 * wetW * spread, abs(p.y + 0.04) - 0.11);
  float s2 = max(abs(p.x - 0.12) - 0.42 * wetW * spread, abs(p.y + 0.34) - 0.075);
  float s3 = max(abs(p.x + 0.16) - 0.34 * wetW * spread, abs(p.y - 0.28) - 0.068);
  float dStreaks = min(min(s1, s2), s3);
  float streakMask = mix(fillw(dStreaks, 0.32), step(dStreaks, 0.0), hard) * outerMask;

  float edgeFade = 1.0 - smoothstep(0.76, 0.94, r);
  float haloAmt = (1.0 - cel) * halo(max(dOuter, 0.0), 0.16) * 0.52 * clamp(lit, 0.2, 1.1) * edgeFade;
  float a = clamp(max(outerMask, haloAmt), 0.0, 1.0);
  if (a <= 0.002) return vec4(c0, 0.0);

  // Outer wet tarmac spill (c1) -> vibrant neon pool (c0) -> wet reflection streaks & hot centre reflection (c2).
  float falloff = 1.0 - smoothstep(0.06, spread, r);
  vec3 col = mix(c1, c0, mix(falloff * 0.92, innerMask, cel));
  col = mix(col, c2, clamp(mix(coreMask * 0.45, coreMask * 0.62, cel) * lit + streakMask * 0.62 * wetW, 0.0, 0.90));

  return vec4(col, a);
}`,
});

/**
 * Subtle wet-tarmac puddle ripples spreading across the flat glowing tarmac pool as the kart motor wakes.
 * Paint with color 'accent', color2 'primary', color3 'secondary'.
 */
export const tarmacPuddleRipple = defineShape({
  name: 'tarmac-puddle-ripple',
  about: 'Concentric wet-tarmac ripples shimmering outward across the kart underglow puddle.',
  params: { radius: 0.4, width: 0.08, px: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float hard = step(0.5, p_px);
  float cel = max(hard, 1.0 - smoothstep(0.1, 0.4, EDGE));
  float minW = cel > 0.5 ? 0.036 : 0.005;
  float rawW = p_width >= minW ? p_width : 0.0;
  if (rawW <= 0.0) return vec4(c0, 0.0);
  float w = hard > 0.5 ? max(rawW, PIXEL * 1.25) : rawW;

  float r = length(uv);
  if (r > 0.92) return vec4(c0, 0.0);

  float r1 = clamp(p_radius, 0.08, 0.84);
  float r2 = r1 - 0.22;
  float d1 = abs(r - r1) - w * 0.5;
  float d2 = abs(r - r2) - w * 0.38;

  float m1 = mix(fillw(d1, 0.28), step(d1, 0.0), hard);
  float m2 = mix(fillw(d2, 0.28), step(d2, 0.0), hard) * step(0.10, r2);
  float edgeFade = 1.0 - smoothstep(0.76, 0.92, r);
  float g1 = (1.0 - cel) * halo(max(d1, 0.0), 0.12) * 0.46 * edgeFade;
  float g2 = (1.0 - cel) * halo(max(d2, 0.0), 0.10) * 0.34 * step(0.10, r2) * edgeFade;

  float mask = max(m1, m2);
  float a = clamp(max(mask, max(g1, g2)), 0.0, 1.0);
  if (a <= 0.002) return vec4(c0, 0.0);

  vec3 col = mix(c2, c1, clamp(m2 + g1 + g2, 0.0, 1.0));
  col = mix(col, c0, clamp(m1 * 0.90 + m2 * 0.35, 0.0, 1.0));
  return vec4(col, a);
}`,
});

/**
 * Unmistakable low-slung side-profile racing kart with sleek aerodynamic nose fairing, sidepod skirt, rear engine
 * cowl & spoiler, helmeted driver in the bucket seat, steering wheel, and chunky slick front & rear tyres.
 * Paint with color 'secondary' (body & tyres), color2 'primary' (racing livery & underglow bounce), color3 'accent' (helmet visor, wheel rims & tail trim).
 */
export const kartChassisSilhouette = defineShape({
  name: 'kart-chassis-silhouette',
  about: 'A sleek low-slung side-profile racing kart with helmeted driver, sidepod, spoiler and slick tyres.',
  params: { scale: 1, bounce: 1, px: 0 },
  glsl: `float segD(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  float sc = clamp(p_scale, 0.0, 1.0);
  float hard = step(0.5, p_px);
  float cel = max(hard, 1.0 - smoothstep(0.1, 0.4, EDGE));
  if (sc <= (cel > 0.5 ? 0.20 : 0.04)) return vec4(c0, 0.0);

  vec2 p = uv / max(sc, 0.1);
  if (abs(p.x) > 0.92 || abs(p.y) > 0.92) return vec4(c0, 0.0);

  // Facing right (+x is low aerodynamic nose fairing, -x is rear engine cowl & spoiler; tyre bottoms at y = -0.62).
  // 1) Low main chassis pan, sidepod & wedge nose fairing.
  vec2 dPod = abs(p - vec2(0.02, -0.22)) - vec2(0.58, 0.145);
  float sdPod = length(max(dPod, vec2(0.0))) + min(max(dPod.x, dPod.y), 0.0) - 0.045;
  float sdNose = segD(p, vec2(0.30, -0.02), vec2(0.76, -0.26)) - 0.125;
  float sdRearCowl = segD(p, vec2(-0.72, -0.14), vec2(-0.46, 0.16)) - 0.14;
  float sdWing = segD(p, vec2(-0.78, 0.30), vec2(-0.56, 0.25)) - 0.048;
  float sdWingPost = segD(p, vec2(-0.62, 0.04), vec2(-0.66, 0.26)) - 0.04;

  // 2) Bucket seat, driver torso leaning slightly forward, racing helmet & angled steering wheel column.
  float sdSeat = segD(p, vec2(-0.22, -0.10), vec2(-0.34, 0.36)) - 0.088;
  float sdTorso = segD(p, vec2(-0.14, -0.04), vec2(-0.16, 0.30)) - 0.115;
  float sdArm = segD(p, vec2(-0.12, 0.22), vec2(0.14, 0.24)) - 0.052;
  vec2 helmC = vec2(-0.12, 0.52);
  float sdHelmet = length(vec2((p.x - helmC.x) * 0.92, p.y - helmC.y)) - 0.165;
  float sdSteer = segD(p, vec2(0.34, -0.06), vec2(0.14, 0.28)) - 0.042;

  float sdDriver = min(min(sdTorso, sdArm), sdHelmet);
  float sdBody = min(min(min(sdPod, sdNose), min(sdRearCowl, min(sdWing, sdWingPost))),
                     min(sdSeat, min(sdSteer, sdDriver)));

  // 3) Chunky front & rear slick racing tyres resting squarely on the tarmac plane (bottom at y = -0.60).
  vec2 rearC = vec2(-0.48, -0.36);
  vec2 frontC = vec2(0.52, -0.39);
  float sdRearTyre = length(p - rearC) - 0.24;
  float sdFrontTyre = length(p - frontC) - 0.21;
  float sdTyres = min(sdRearTyre, sdFrontTyre);

  float dAll = min(sdBody, sdTyres);
  float maskAll = mix(fillw(dAll, 0.24), step(dAll, 0.0), hard);
  float maskTyres = mix(fillw(sdTyres, 0.24), step(sdTyres, 0.0), hard);
  float maskHelm = mix(fillw(sdHelmet, 0.24), step(sdHelmet, 0.0), hard);

  float edgeFade = (1.0 - smoothstep(0.78, 0.92, abs(p.x))) * (1.0 - smoothstep(0.78, 0.92, abs(p.y)));
  float haloAmt = (1.0 - cel) * halo(max(dAll, 0.0), 0.10) * 0.34 * edgeFade;
  float a = clamp(max(maskAll, haloAmt), 0.0, 1.0);
  if (a <= 0.002) return vec4(c0, 0.0);

  // Racing livery sidepod stripe (c1) + neon underglow bounce lighting the underside skirt!
  float stripe = step(abs(p.y + 0.16), 0.058) * step(-0.58, p.x) * step(p.x, 0.66);
  float underBounce = (1.0 - smoothstep(-0.36, 0.02, p.y)) * clamp(p_bounce, 0.18, 1.25);
  float topSheen = smoothstep(-0.12, 0.34, p.y);
  vec3 bodyCol = mix(c0 * 0.70, mix(c0, c2, 0.24), mix(topSheen, step(0.45, topSheen), cel));
  bodyCol = mix(bodyCol, c1, clamp(stripe * 0.88 + underBounce * 0.56, 0.0, 0.92));

  // Helmet painted in crisp primary c1 with bright forward-facing visor slit in c2!
  vec2 hp = p - helmC;
  float visor = step(0.02, hp.x) * step(abs(hp.y - 0.01), 0.065) * maskHelm;
  vec3 helmCol = mix(c1, mix(c1, c2, 0.35), smoothstep(-0.12, 0.14, hp.y));
  helmCol = mix(helmCol, c2, visor * 0.95);
  bodyCol = mix(bodyCol, helmCol, maskHelm);

  // Chunky dark tyres with glowing alloy rim rings & hub caps in c2 / c1.
  float rRear = length(p - rearC);
  float rFront = length(p - frontC);
  float rimRing = max(
    mix(fillw(abs(rRear - 0.115) - 0.032, 0.24), step(abs(rRear - 0.115), 0.032), hard),
    mix(fillw(abs(rFront - 0.098) - 0.028, 0.24), step(abs(rFront - 0.098), 0.028), hard)
  );
  float hubDot = max(
    mix(fillw(rRear - 0.046, 0.24), step(rRear, 0.046), hard),
    mix(fillw(rFront - 0.040, 0.24), step(rFront, 0.040), hard)
  );
  vec3 tyreCol = mix(c0 * 0.48, c1, clamp(underBounce * 0.35, 0.0, 0.50));
  tyreCol = mix(tyreCol, c2, clamp(rimRing * 0.92 + hubDot * 0.85, 0.0, 0.96));

  vec3 col = mix(bodyCol, tyreCol, maskTyres);
  if (uStyle.z > 0.0 && maskAll > 0.05) {
    col = inked(col, dAll);
    if (maskTyres > 0.5 && abs(sdTyres) < 0.035) col = inked(col, sdTyres);
  }
  return vec4(col, a);
}`,
});

/**
 * Thin neon underglow glass strip tucked cleanly under the kart chassis rail between the front and rear wheels,
 * with twin starter-electrode caps that flare as the fluorescent tube stutters twice and catches into a steady band.
 * Paint with color 'accent' (hot neon core), color2 'primary' (neon outer tube), color3 'secondary' (end-cap mounts).
 */
export const chassisUnderglowTube = defineShape({
  name: 'chassis-underglow-tube',
  about: 'A thin fluorescent neon underglow strip with twin starter electrodes catching into a steady band.',
  params: { scale: 1, lit: 1, thick: 1, catchWave: 1, px: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float sc = clamp(p_scale, 0.0, 1.0);
  float hard = step(0.5, p_px);
  float cel = max(hard, 1.0 - smoothstep(0.1, 0.4, EDGE));
  if (sc <= (cel > 0.5 ? 0.20 : 0.04)) return vec4(c0, 0.0);

  vec2 p = uv / max(sc, 0.1);
  if (abs(p.x) > 0.92 || abs(p.y) > 0.92) return vec4(c0, 0.0);

  float lit = clamp(p_lit, 0.18, 1.3);
  float tubeH = mix(0.10, 0.22, clamp((p_thick - 0.5) / 1.3, 0.0, 1.0));
  if (hard > 0.5) tubeH = max(tubeH, PIXEL * 1.45);
  float tubeLen = 0.74;

  // Main horizontal neon glass bar + twin ballast end-electrode collars at x = +-0.74.
  vec2 dTube = abs(p) - vec2(tubeLen, tubeH);
  float sdTube = length(max(dTube, vec2(0.0))) + min(max(dTube.x, dTube.y), 0.0) - 0.025;
  vec2 dCaps = abs(vec2(abs(p.x) - (tubeLen + 0.03), p.y)) - vec2(0.055, tubeH * 1.25);
  float sdCaps = length(max(dCaps, vec2(0.0))) + min(max(dCaps.x, dCaps.y), 0.0) - 0.015;

  float dAll = min(sdTube, sdCaps);
  float maskAll = mix(fillw(dAll, 0.24), step(dAll, 0.0), hard);
  float maskCaps = mix(fillw(sdCaps, 0.24), step(sdCaps, 0.0), hard);
  float coreMask = mix(fillw(abs(p.y) - tubeH * 0.46, 0.26), step(abs(p.y), tubeH * 0.46), hard) * step(abs(p.x), tubeLen);

  // During starter stutters (p_catchWave < 1), brightness hugs the twin end-electrodes and jumps inward!
  float cw = clamp(p_catchWave, 0.0, 1.0);
  float endProximity = smoothstep(0.18, tubeLen, abs(p.x));
  float activeSpan = mix(0.28 + 0.72 * endProximity, 1.0, cw);
  float tubeBright = clamp(lit * activeSpan, 0.22, 1.25);

  float edgeFade = (1.0 - smoothstep(0.76, 0.92, abs(p.x))) * (1.0 - smoothstep(0.68, 0.92, abs(p.y)));
  float haloAmt = (1.0 - cel) * halo(max(sdTube, 0.0), 0.28) * 0.74 * tubeBright * edgeFade;
  float a = clamp(max(maskAll, haloAmt), 0.0, 1.0);
  if (a <= 0.002) return vec4(c0, 0.0);

  vec3 tubeCol = mix(c1, c0, clamp(coreMask * 0.94 * tubeBright + (1.0 - abs(p.y) / max(tubeH, 0.05)) * 0.26, 0.0, 0.96));
  vec3 capCol = mix(c2, c1, 0.35 + 0.35 * (1.0 - cw));
  vec3 col = mix(tubeCol, capCol, maskCaps);
  return vec4(col, a);
}`,
});
