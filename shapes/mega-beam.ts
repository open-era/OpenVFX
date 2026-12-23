// Shapes for beam.mega: the giant rippling beam body (`megaBeam`), the pulsing 3D-tilted shock rings
// marching along it (`megaRings`), and the charging / muzzle blast orb at the origin (`megaOrb`).
// All three read c0/c1/c2 from the layer so every colour role and per-part recolour reaches them,
// and keep soft halos gated by EDGE so flat and pixel themes draw crisp solid shapes with zero fades.
import { defineShape } from '../core/define.ts';

/**
 * Giant beam body along +x from x = 0 to x = len in effect units.
 * Place the quad so its left edge is at -left and its height is 2 * SIZE.y; pass the same len and left.
 * c0 is the mid energy body, c1 the rippling outer sheath, c2 the white-hot centre core.
 */
export const megaBeam = defineShape({
  name: 'mega-beam',
  about: 'A huge energy beam along +x with outward-rippling edges, streaming plasma veins, a hot core and geometric thinning.',
  params: {
    len: 9,
    radius: 1.5,
    left: 0.9,
    reach: 1,
    thick: 1,
    ripple: 0.9,
    speed: 10,
    core: 0.36,
  },
  glsl: `vec4 shape(vec2 uv) {
  float sy = max(SIZE.y, 0.001);
  float bx = (uv.x + 1.0) * SIZE.x - p_left;
  float by = uv.y * sy;
  float curLen = max(0.08, p_len * clamp(p_reach, 0.0, 1.0));
  float s = clamp(bx / curLen, 0.0, 1.0);
  float rad = p_radius * max(p_thick, 0.0);
  float live = step(0.015, p_thick) * step(0.01, p_reach);

  // Traveling outward ripples along top and bottom edges, out of phase so the silhouette surges dynamically.
  float sidePhase = by >= 0.0 ? 0.0 : 2.35;
  float invR = 1.0 / max(p_radius, 0.4);
  float ph1 = bx * 1.85 * invR - T * p_speed * 1.8 + SEED * 6.2831853 + sidePhase;
  float ph2 = bx * 3.7 * invR - T * p_speed * 2.9 + SEED * 13.0 - sidePhase * 0.65;
  float wave = 0.66 * sin(ph1) + 0.34 * sin(ph2);
  float jitter = (vnoise(vec2(fract(bx * 0.22 - T * p_speed * 0.12) * 16.0, by >= 0.0 ? 1.7 : 5.3)) - 0.5) * 0.52;
  float ripAmp = clamp(p_ripple, 0.0, 1.8) * 0.155 * (0.25 + 0.75 * smoothstep(0.0, 0.14, s));

  // Broad muzzle flare at x = 0 and an energetic surging taper toward the spearhead tip at curLen.
  float muzzleSwell = 0.18 * exp(-max(bx, 0.0) * 1.3 * invR);
  float tipTaper = 1.0 - 0.22 * smoothstep(0.72, 1.0, s);
  float localR = rad * clamp((1.0 + muzzleSwell + ripAmp * (wave + jitter)) * tipTaper, 0.22, 1.34);

  // Smooth parabolic caps: rounded muzzle at x = 0 and sleek tapered lance tip at x = curLen.
  float dx = bx < 0.0 ? -bx : max(0.0, bx - curLen) * 0.85;
  float distW = length(vec2(dx, by)) - localR;
  float d = distW / sy;
  float radUv = max(localR / sy, 1e-4);

  // Keep thin lines visible in pixel art and stop toon ink from swallowing the beam as it thins shut.
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float keepThin = step(0.55 * px, radUv) * live;
  float bodyA = fill(d) * keepThin;

  // Inner concentric layers: rippling outer sheath (c1), vibrant main body (c0), hot centre core (c2).
  float fracR = length(vec2(dx, by)) / max(localR, 1e-4);
  float streamPh = fract(bx * 0.16 - T * p_speed * 0.24) * 12.0;
  float vein = vnoise(vec2(streamPh, by * 1.7 * invR + SEED * 9.0));
  float midCut = 0.62 + 0.09 * sin(ph1 * 0.85 + 0.9) + 0.06 * (vein - 0.5);
  float coreCut = clamp(p_core, 0.18, 0.55) + 0.055 * sin(ph2 * 0.7 - 0.4);

  // Sharp band transitions in flat/pixel themes, smooth plasma blend in soft themes.
  float soft = smoothstep(0.15, 0.45, EDGE);
  float bandSoft = mix(0.012, 0.11, soft);
  float inMid = 1.0 - smoothstep(midCut - bandSoft, midCut + bandSoft, fracR);
  float inCore = 1.0 - smoothstep(coreCut - bandSoft * 0.8, coreCut + bandSoft * 0.8, fracR);

  // Fast longitudinal plasma streaks inside the main body.
  float streak = smoothstep(0.56, 0.86, vein) * (1.0 - inCore) * inMid * 0.5;
  vec3 col = mix(c1, c0, inMid);
  col = mix(col, c2, clamp(inCore + streak, 0.0, 1.0));

  // Proportional toon ink outline so thinning near the end stays luminous instead of turning solid black.
  float inkD = d * max(1.0, 0.11 / radUv);
  col = inked(col, inkD);

  // Soft radiant outer halo for glowing themes only (strictly 0 in toon and pixel, and 0 well inside quad edges).
  float quadEdge = (1.0 - smoothstep(0.80, 0.97, abs(uv.y))) * (1.0 - smoothstep(0.86, 0.98, abs(uv.x)));
  float haloA = soft * 0.62 * halo(max(d, 0.0), 0.26 * max(p_thick, 0.25) + 0.04) * quadEdge * live;
  vec3 haloRgb = mix(c1, c0, halo(max(d, 0.0), 0.16));
  float a = bodyA + haloA * (1.0 - bodyA);
  vec3 rgb = (col * bodyA + haloRgb * haloA * (1.0 - bodyA)) / max(a, 1e-4);
  return vec4(rgb, a);
}`,
});

/**
 * Bright 3D-tilted shock rings pulsing outward along the beam.
 * Uses c0 (accent) for the ring hoop, c1 (core) for the front highlight crest, and c2 (secondary) for depth.
 */
export const megaRings = defineShape({
  name: 'mega-rings',
  about: 'Elliptical energy shock rings marching along +x around a beam, shrinking cleanly at both ends.',
  params: {
    len: 9,
    radius: 1.5,
    left: 0.9,
    reach: 1,
    thick: 1,
    count: 4,
    speed: 9,
    ringW: 0.16,
  },
  glsl: `vec4 shape(vec2 uv) {
  float sy = max(SIZE.y, 0.001);
  float bx = (uv.x + 1.0) * SIZE.x - p_left;
  float by = uv.y * sy;
  float curLen = max(0.08, p_len * clamp(p_reach, 0.0, 1.0));
  float live = step(0.02, p_thick) * step(0.05, p_reach) * step(0.5, p_count);
  float nRings = max(1.0, floor(p_count + 0.5));
  float spacing = max(p_len / nRings, 0.6);
  float shift = T * p_speed + SEED * spacing;
  float baseCell = floor((bx - shift) / spacing);
  float soft = smoothstep(0.15, 0.45, EDGE);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  float bestA = 0.0;
  float bestHalo = 0.0;
  vec3 bestRgb = c0;
  float bestD = 9.0;

  // Check nearest ring and its immediate neighbours so hoops never clip at cell boundaries.
  for (int j = -1; j <= 1; j++) {
    float cell = baseCell + float(j);
    float rx = (cell + 0.5) * spacing + shift;
    float s = rx / max(curLen, 0.05);
    float inSpan = step(0.04, s) * step(s, 0.98);
    // Rings grow out of the muzzle and thin away geometrically before the far tip (no alpha ghosts).
    float env = smoothstep(0.04, 0.15, s) * (1.0 - smoothstep(0.84, 0.98, s)) * inSpan;
    float ry = p_radius * p_thick * (1.16 + 0.16 * smoothstep(0.05, 0.55, s)) * (0.55 + 0.45 * env);
    float rxRad = max(ry * 0.27, 0.08);
    vec2 q = vec2((bx - rx) / max(rxRad, 1e-4), by / max(ry, 1e-4));
    // True growing Euclidean approximation to the ellipse perimeter in effect units: k0 * (k0 - 1) / k1.
    float ql = length(q);
    float grad = length(vec2(q.x / max(rxRad, 1e-4), q.y / max(ry, 1e-4)));
    float eDist = abs(ql * (ql - 1.0) / max(grad, 1e-4));

    // Front half (bx >= rx) reads slightly thicker and hotter than the back half for a 3D wrap feel.
    float front = smoothstep(-0.35, 0.35, q.x);
    float halfW = p_ringW * p_radius * 0.5 * (0.68 + 0.44 * front) * env * clamp(p_thick, 0.0, 1.2);
    float dRing = (eDist - halfW) / sy;
    float wUv = max(halfW / sy, 1e-4);
    float valid = step(0.55 * px, wUv) * live * inSpan;
    float ringA = fillw(dRing, 0.25) * valid;

    // Colour: accent body (c0) with hot core ridge (c1) on the front rim and secondary depth (c2) on the back.
    float ridge = fillw((eDist - halfW * 0.42) / sy, 0.15) * (0.35 + 0.65 * front);
    vec3 rCol = mix(mix(c2, c0, 0.55 + 0.45 * front), c1, ridge * 0.72);
    float quadEdge = (1.0 - smoothstep(0.80, 0.97, abs(uv.y))) * (1.0 - smoothstep(0.86, 0.98, abs(uv.x)));
    float hA = soft * 0.6 * halo(max(dRing, 0.0), 0.14 * max(p_thick, 0.25) + 0.03) * quadEdge * valid;

    float take = step(bestA, ringA);
    bestRgb = mix(bestRgb, rCol, take * step(0.01, ringA));
    bestD = mix(bestD, dRing, take * step(0.01, ringA));
    bestA = max(bestA, ringA);
    bestHalo = max(bestHalo, hA);
  }

  vec3 col = inked(bestRgb, bestD * 2.2);
  float a = bestA + bestHalo * (1.0 - bestA);
  vec3 rgb = (col * bestA + c0 * bestHalo * (1.0 - bestA)) / max(a, 1e-4);
  return vec4(rgb, a);
}`,
});

/**
 * Gathering energy sphere (wind-up) and blazing muzzle anchor flare (firing).
 * c0 is primary, c1 is accent (organic plasma flares & focus ring), c2 is core (hot centre).
 */
export const megaOrb = defineShape({
  name: 'mega-orb',
  about: 'A pulsing energy sphere with organic plasma flares, forward muzzle sweep and a contracting focus ring.',
  params: {
    radius: 0.55,
    ringR: 0.88,
    ringW: 0.06,
    rays: 5,
    rayLen: 0.28,
    spin: 3.5,
    flare: 1,
    forward: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  // Subtle forward stretch along +x when acting as the beam's erupting muzzle flare.
  vec2 q = vec2(uv.x / (1.0 + 0.22 * p_forward * step(0.0, uv.x)), uv.y);
  float r = length(q);
  float ang = atan(q.y, q.x);
  float soft = smoothstep(0.15, 0.45, EDGE);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Irregular harmonic plasma licks (avoids looking like a uniform mechanical gear).
  float nRays = max(2.0, floor(p_rays + 0.5));
  float a1 = ang - T * p_spin + SEED * 6.2831853;
  float a2 = ang + T * p_spin * 0.65 + SEED * 11.0;
  float w1 = pow(0.5 + 0.5 * cos(a1 * nRays), 2.4);
  float w2 = pow(0.5 + 0.5 * cos(a2 * (nRays - 1.0) + 1.3), 2.0);
  float fwdBoost = 1.0 + p_forward * 0.45 * max(0.0, cos(ang));
  float spikeR = p_radius * (1.0 + p_rayLen * p_flare * (0.62 * w1 + 0.45 * w2) * fwdBoost);
  float dCorona = r - spikeR;
  float coronaA = fill(dCorona) * step(0.6 * px, p_radius);

  // Smooth inner orb and hot centre.
  float dBody = r - p_radius * 0.84;
  float dCore = r - p_radius * 0.48;
  float bodyA = fill(dBody);
  float coreA = fill(dCore);

  // Contracting focus ring (during wind-up) or brief ignition blast halo.
  float rRaw = length(uv);
  float halfRW = max(p_ringW * 0.5, 0.0);
  float dRing = abs(rRaw - p_ringR) - halfRW;
  float ringVis = step(0.55 * px, halfRW) * step(0.02, p_ringR);
  float ringA = fillw(dRing, 0.2) * ringVis;

  // Paint: accent licks (c1), primary body (c0), hot core (c2), accent ring with core highlight.
  vec3 orbRgb = mix(c1, c0, bodyA);
  orbRgb = mix(orbRgb, c2, coreA);
  float inkD = dCorona * max(1.0, 0.14 / max(p_radius, 1e-4));
  orbRgb = inked(orbRgb, inkD);

  vec3 ringRgb = mix(c1, c2, 0.35 * fillw(abs(rRaw - p_ringR) - halfRW * 0.35, 0.15));
  ringRgb = inked(ringRgb, dRing * max(1.0, 0.12 / max(halfRW, 1e-4)));

  // Composite ring over orb; add neon soft glow only in glowing themes.
  float solidA = max(coronaA, ringA);
  float ringOnTop = ringA * (1.0 - bodyA * 0.82);
  vec3 solidRgb = mix(orbRgb, ringRgb, clamp(ringOnTop, 0.0, 1.0));
  float glowA = soft * (0.72 * halo(max(dBody, 0.0), 0.36) * step(0.02, p_radius) + 0.45 * halo(max(dRing, 0.0), 0.14) * ringVis);
  vec3 glowRgb = mix(c0, c1, 0.35);

  float a = solidA + glowA * (1.0 - solidA);
  vec3 rgb = (solidRgb * solidA + glowRgb * glowA * (1.0 - solidA)) / max(a, 1e-4);
  return vec4(rgb, a);
}`,
});
