// Shapes for ambient.grandstand-crowd-waves: stepped stadium bleacher tiers with dusk shadow stripes
// that stretch and soften before sharpening under overhead stadium floodlight towers.
// Every animated term reads U (0..1) periodically so sustained loops close seamlessly.
import { defineShape } from '../core/define.ts';

const STAND_GLSL = `
float standRBoxSd(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float standSegSd(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 standOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}`;

/**
 * Stepped stadium grandstand tiers with horizontal upper-tier shadow stripes that stretch and soften
 * in the dusk wash, then snap razor-sharp as the floodlights power up, plus a rolling crowd-wave crest.
 * c0: deep tier shadow stripes (secondary), c1: lit dusk-tinted bleacher faces (primary), c2: crowd wave & pennant rail trim (accent).
 */
export const grandstandBleacherTiers = defineShape({
  name: 'grandstand-bleacher-tiers',
  about: 'Stepped bleacher rows with stretching dusk shadow stripes that sharpen under stadium floodlights.',
  params: {
    /** Number of bleacher tiers / shadow stripes (3..8). */
    stripes: 5,
    /** How far dark shadows stretch down across each tier (0.35..1.9). */
    shadowLen: 1,
    /** Strength of the warm dusk colour wash across the stand (0.25..1.85). */
    dusk: 1,
    /** Crowd wave prominence across the tiers (0.3..1.9). */
    waveH: 1,
    /** 1 for calm reduced-motion mode, 0 for normal rolling wave. */
    calm: 0,
    /** Per-play phase offset for the rolling crowd wave, in turns. */
    phase: 0,
    /** 1 for flat themes (fx.look.solid > 0); 0 for soft themes. */
    solid: 0,
  },
  glsl: `${STAND_GLSL}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float edgeFade = 1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y)));

  // Trapezoidal stadium grandstand silhouette: wider at the bottom trackside rail, tapering subtly toward upper canopy.
  float yNorm = clamp((uv.y + 0.56) / 1.04, 0.0, 1.0);
  float halfW = mix(0.76, 0.62, yNorm);
  vec2 trapP = vec2(uv.x * (0.72 / max(halfW, 0.1)), uv.y + 0.04);
  float dStand = standRBoxSd(trapP, vec2(0.72, 0.52), 0.045);
  float inside = fill(dStand);
  if (inside <= 0.001 && S > 0.5) return vec4(0.0);

  // Dusk-to-floodlight cycle over U (0..1):
  // flood = 0 at U = 0.5 (deep dusk: stripes stretch long and soften), flood = 1 at U = 0/1 (floodlights crisp & sharp).
  float flood = 0.5 + 0.5 * cos(TURN * U);
  float duskPhase = 1.0 - flood;

  // Stepped bleacher tier coordinates & falling upper-tier shadow stripes.
  float nTiers = clamp(floor(p_stripes + 0.5), 3.0, 8.0);
  float tierCoord = yNorm * nTiers;
  float tierFrac = fract(tierCoord);

  // Shadow stretches dramatically longer and softer during dusk, then snaps tighter and razor-sharp under floodlights.
  float shFrac = clamp((0.24 + 0.28 * clamp(p_shadowLen, 0.2, 2.0)) * (0.62 + 0.62 * duskPhase), 0.14, 0.86);
  float softness = mix(0.025, 0.22, duskPhase) * (1.0 - 0.78 * S);
  // Shadow falls downward from each upper tier edge (top of each tier cell -> darker shadow stripe).
  float inShadow = smoothstep(1.0 - shFrac - softness, 1.0 - shFrac + softness, tierFrac);
  // Crisp bright handrail / step lip right at the front of each tier.
  float railLip = (1.0 - smoothstep(0.02, 0.14, tierFrac)) * (0.45 + 0.55 * flood);

  // Twin vertical stadium aisle stairways dividing the grandstand into classic seating bays.
  float xNorm = clamp((uv.x / max(halfW, 0.1)) * 0.5 + 0.5, 0.0, 1.0);
  float aisleDist = abs(abs(uv.x / max(halfW, 0.1)) - 0.42);
  float inAisle = (1.0 - smoothstep(0.025, 0.055, aisleDist)) * smoothstep(0.08, 0.14, yNorm) * (1.0 - smoothstep(0.86, 0.93, yNorm));

  // Rolling horizontal stadium crowd wave sweeping smoothly across the bleacher rows once per period.
  float wavePos = mix(fract(U + p_phase), 0.5, clamp(p_calm, 0.0, 1.0));
  float dx = abs(fract(xNorm - wavePos + 0.5) - 0.5);
  float waveBand = exp(-dx * dx * 26.0) * smoothstep(0.05, 0.22, tierFrac) * (1.0 - smoothstep(0.42, 0.95, tierFrac));
  float waveMask = waveBand * clamp(0.48 + 0.45 * p_waveH, 0.2, 1.35) * (1.0 - inAisle * 0.7);

  // Trackside pennant rail trim along the bottom row + canopy fascia along the top row.
  float bottomRail = (1.0 - smoothstep(0.04, 0.11, yNorm));
  float topCanopy = smoothstep(0.89, 0.96, yNorm);

  // Compose tier colours: secondary shadow stripes, primary dusk-washed bleacher rows, accent crowd wave & rail trim.
  vec3 litTier = mix(c1 * (0.76 + 0.26 * flood), mix(c1, c2, 0.34 * clamp(p_dusk, 0.2, 1.8) * duskPhase), 0.65);
  vec3 shTier = mix(c0 * (0.58 + 0.22 * flood), c0, 0.52);
  vec3 tierRgb = mix(litTier, shTier, inShadow);
  tierRgb = mix(tierRgb, c0 * 0.78, inAisle * 0.55);
  tierRgb = mix(tierRgb, c1 * 1.15, railLip * 0.68);
  tierRgb = mix(tierRgb, c2, clamp(waveMask * 0.88, 0.0, 0.94));
  tierRgb = mix(tierRgb, c2, bottomRail * 0.85);
  tierRgb = mix(tierRgb, mix(c0, c1, 0.5), topCanopy * 0.78);

  float standHalo = (1.0 - S) * EDGE * 0.35 * halo(max(dStand, 0.0), 0.12) * (0.65 + 0.35 * flood) * edgeFade;
  vec4 softCol = vec4(mix(c0, c1, 0.5), standHalo);
  softCol = standOver(vec4(tierRgb, inside * 0.95), softCol);

  // Flat-theme crisp graphic stepped grandstand with clear alternating stripes, aisle columns, accent wave & trackside trim.
  vec3 flatTier = mix(c1, c0, step(1.0 - shFrac, tierFrac));
  flatTier = mix(flatTier, c0, step(0.5, inAisle) * 0.65);
  flatTier = mix(flatTier, c2, max(step(0.32, waveMask), max(step(yNorm, 0.12), step(0.92, yNorm) * 0.65)));
  vec4 flatCol = vec4(inked(flatTier, dStand), inside);

  return mix(softCol, flatCol, S);
}`,
});

/**
 * Twin overhead stadium floodlight towers and sweeping diagonal light beams framing the upper grandstand.
 * c0: floodlight beams & stanchion housings (primary), c1: bright halogen bulb cores (core), c2: beacon trim & beam accents (accent).
 */
export const grandstandFloodlights = defineShape({
  name: 'grandstand-floodlights',
  about: 'Twin stadium floodlight towers casting crisp diagonal light beams down across the bleacher tiers.',
  params: {
    /** Brightness and width of the stadium floodlight beams (0.25..2.0). */
    glow: 1,
    /** Line thickness multiplier (pass fx.look.chunk). */
    line: 1,
    /** 1 for flat themes; 0 for soft themes. */
    solid: 0,
  },
  glsl: `${STAND_GLSL}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float edgeFade = 1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y)));

  // Floodlights power up symmetrically at U = 0/1 (flood = 1) and dip gently at dusk U = 0.5 (flood = 0.25).
  float flood = 0.5 + 0.5 * cos(TURN * U);
  float power = 0.32 + 0.68 * flood;

  // Mirror horizontally to draw both left and right stadium stanchions & inward-angled floodlight beams.
  vec2 mUv = vec2(abs(uv.x), uv.y);
  vec2 headPos = vec2(0.56, 0.62);

  // Steel stanchion pole rising from the upper canopy corner up to the lamp bank.
  float poleW = max(0.02 * p_line, mix(0.015, 0.85 * PIXEL, S));
  float dPole = standSegSd(mUv, vec2(0.56, 0.44), headPos) - poleW;
  // Wide stadium floodlight bank head.
  float dHead = standRBoxSd(mUv - headPos, vec2(0.11, 0.048), 0.016);
  // Glowing lamp core strip inside the head.
  float dBulbs = standRBoxSd(mUv - vec2(0.56, 0.6), vec2(0.082, 0.024), 0.01);

  // Diagonal volumetric beam aimed inward & downward from the floodlight bank across the grandstand.
  vec2 q = mUv - vec2(0.56, 0.59);
  float dist = length(q);
  float ang = atan(q.y, q.x);
  // Aim down-left in mirrored coords (-2.12 rad) across the center of the bleacher rows.
  float diff = abs(ang + 2.12);
  float spread = 0.24 + 0.09 * clamp(p_glow, 0.2, 2.0);
  float beamSoft = smoothstep(spread, spread * 0.2, diff) * (1.0 - smoothstep(0.08, 1.18, dist)) * smoothstep(0.02, 0.1, dist);
  float beamA = beamSoft * clamp(0.26 + 0.3 * p_glow, 0.16, 0.72) * power * edgeFade;

  float poleA = fillw(dPole, 0.06);
  float headA = fillw(dHead, 0.06);
  float bulbA = fillw(dBulbs, 0.06);
  float headHalo = (1.0 - S) * EDGE * clamp(0.45 + 0.4 * p_glow, 0.2, 1.15) * halo(max(dBulbs, 0.0), 0.14 + 0.05 * p_glow) * power * edgeFade;

  vec4 softCol = vec4(mix(c0, c2, 0.35 * (1.0 - flood)), beamA);
  softCol = standOver(vec4(c0, max(poleA, headA) * 0.92), softCol);
  softCol = standOver(vec4(c1, clamp(max(bulbA, headHalo), 0.0, 1.0)), softCol);

  // Flat-theme crisp inked floodlight towers + sharp graphic stadium light-ray wedges when floodlights brighten.
  float rayW = max(0.016 * p_line, 0.85 * PIXEL);
  float rayLen = (0.36 + 0.22 * clamp(p_glow, 0.2, 1.8)) * (0.55 + 0.45 * flood);
  float dRayA = standSegSd(q, vec2(0.0, 0.0), vec2(cos(-2.12 - spread * 0.55), sin(-2.12 - spread * 0.55)) * rayLen) - rayW;
  float dRayB = standSegSd(q, vec2(0.0, 0.0), vec2(cos(-2.12 + spread * 0.55), sin(-2.12 + spread * 0.55)) * rayLen) - rayW;
  float flatRayA = fillw(min(dRayA, dRayB), 0.06) * step(0.75 * px, rayW);

  float dTower = min(dPole, dHead);
  float towerA = fill(dTower);
  vec3 towerRgb = mix(c0, c2, step(dHead, dPole));
  towerRgb = mix(towerRgb, c1, bulbA);
  // Keep graphic stadium floodlight rays pure bright core (c1) in flat themes to avoid complementary green mixing on light backdrops.
  vec4 flatCol = vec4(c1, flatRayA);
  flatCol = standOver(vec4(inked(towerRgb, dTower * 1.3), towerA), flatCol);

  return mix(softCol, flatCol, S);
}`,
});
