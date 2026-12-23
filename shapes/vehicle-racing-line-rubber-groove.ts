// Custom shapes for vehicle.racing-line-rubber-groove (Racing Line Groove Sun Sheen):
//  - trackTarmac: sweeping motorsport apex corner tarmac strip with pale matte asphalt aggregate
//    grain, crisp painted track-limit boundary lines, and alternating apex rumble kerbs.
//  - rubberGroove: dark vulcanised rubber racing-line band (twin parallel tyre tracks sweeping
//    out-in-out through the apex) with low sunlight gliding across its glossy skin that sharpens
//    as sunAngle climbs while the pale tarmac beside it stays dull and matte.
//
// All colours come strictly from c0, c1, c2; all GLSL is WGSL-portable (no discard, loops <= 8).
import { defineShape } from '../core/define.ts';

/** Sweeping pale matte tarmac corner patch with painted track boundaries and apex rumble kerbs. */
export const trackTarmac = defineShape({
  name: 'track-tarmac',
  about:
    'Sweeping motorsport tarmac corner with pale matte asphalt grain and painted apex kerbs: ' +
    'c0 dull matte tarmac surface, c1 alternating apex rumble kerb colour, c2 white boundary lines and kerb blocks.',
  params: {
    /** Corner curvature (-0.7..0.7; 0 straight, positive bends upward/left, negative bends downward/right). */
    bend: 0.52,
    /** Prominence of the painted apex rumble kerbs (0.35..1.8). */
    kerb: 1,
    /** Track half-width in uv.y units (0.32..0.44). */
    roadHalf: 0.38,
    /** 0 on dark backdrop, 1 on light backdrop (keeps pale matte tarmac clean and distinct). */
    lightBg: 0,
  },
  glsl: `float trackCenterY(float x, float bend) {
  return bend * (0.38 - 0.72 * x * x);
}

vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  float px = max(PIXEL, 0.005);

  float cy = trackCenterY(uv.x, p_bend);
  float dy = uv.y - cy;
  float lenHalf = 0.82;
  float roadHalf = p_roadHalf;
  float kerbW = 0.092 + 0.048 * clamp(p_kerb, 0.35, 1.8);
  // Apex kerb hugs the inner shoulder of the bend (bottom when bend >= 0, top when bend < 0).
  float kerbSign = p_bend >= 0.0 ? -1.0 : 1.0;

  // Sweeping track road slab with rounded entry/exit shoulders.
  float dEnds = abs(uv.x) - lenHalf;
  float dRoadY = abs(dy) - roadHalf;
  float dRoad = length(max(vec2(dEnds, dRoadY), 0.0)) + min(max(dEnds, dRoadY), 0.0) - 0.035;

  // Bold apex rumble kerb strip hugging the inner corner apex + shorter painted exit kerb on the outer shoulder!
  float kerbX = abs(uv.x) - 0.62;
  float kerbY = abs(dy - kerbSign * (roadHalf + kerbW * 0.40)) - kerbW * 0.54;
  float dKerbIn = length(max(vec2(kerbX, kerbY), 0.0)) + min(max(kerbX, kerbY), 0.0) - 0.022;

  float outKerbX = abs(uv.x) - 0.52;
  float outKerbY = abs(dy + kerbSign * (roadHalf + kerbW * 0.34)) - kerbW * 0.42;
  float dKerbOut = length(max(vec2(outKerbX, outKerbY), 0.0)) + min(max(outKerbX, outKerbY), 0.0) - 0.020;

  float dKerb = min(dKerbIn, dKerbOut);
  float dAll = min(dRoad, dKerb);
  float cover = fillw(dAll, 0.22);
  if (cover < 0.002) return vec4(0.0);

  // Dull, matte fine asphalt aggregate grain across the pale tarmac (zero specular shine).
  float grit1 = vnoise(uv * 28.0 + vec2(PLAY * 9.0, PLAY * 5.0));
  float grit2 = vnoise(uv * 56.0 + vec2(PLAY * 3.0, PLAY * 11.0));
  float matteGrain = mix(0.86 + 0.18 * grit1 + 0.10 * (grit2 - 0.5), 0.92 + 0.12 * step(0.52, grit1), flatMode);
  float paleLift = mix(1.04, 1.14, p_lightBg);
  float edgeShade = 1.0 - 0.14 * smoothstep(roadHalf * 0.65, roadHalf, abs(dy));
  vec3 tarmacCol = clamp(c0 * paleLift * matteGrain * edgeShade, 0.0, 1.0);

  // Crisp painted track-limit boundary lines running along both edges of the tarmac.
  float lineW = max(0.022, 1.1 * px);
  float dLine = min(abs(dy - (roadHalf - 0.044)), abs(dy + (roadHalf - 0.044))) - lineW;
  float onLine = fillw(max(dLine, abs(uv.x) - (lenHalf - 0.02)), 0.14) * fillw(dRoad, 0.16);
  tarmacCol = mix(tarmacCol, c2, onLine * 0.85);

  // Alternating coloured/bright painted apex rumble kerb blocks along both corner shoulders.
  float inKerb = fillw(dKerb, 0.18) * (1.0 - fillw(dRoad + 0.014, 0.18));
  float stripe = step(0.22, sin(uv.x * 23.0 + PLAY * 1.5));
  vec3 kerbCol = mix(c1, c2, stripe * 0.84) * (0.90 + 0.10 * grit1);
  float blockSeam = 1.0 - smoothstep(0.0, 0.18, abs(sin(uv.x * 23.0 + PLAY * 1.5) - 0.22));
  kerbCol *= 1.0 - 0.18 * blockSeam;

  vec3 col = mix(tarmacCol, kerbCol, inKerb);
  return vec4(inked(col, dAll), cover);
}`,
});

/** Dark vulcanised rubber racing-line groove with gliding, angle-sharpened sunlight sheen. */
export const rubberGroove = defineShape({
  name: 'rubber-groove',
  about:
    'Dark glossy rubber racing-line band curving out-in-out through the apex: c0 deep laid-down rubber groove, ' +
    'c1 sharp grazing sunlight sheen sliding along the polished rubber skin, c2 warm specular rim highlight.',
  params: {
    /** Corner curvature matching trackTarmac (-0.7..0.7). */
    bend: 0.52,
    /** Width and build-up depth of the dark rubber groove (0.3..2.0). */
    depth: 1,
    /** Intensity of the glossy sunlight sheen across the rubber (0.25..2.0). */
    gloss: 1,
    /** Sun elevation 0.1..1.0 (low = broad grazing sheen, high = sharp concentrated specular streak). */
    sunAngle: 0.5,
    /** Phase offset in turns (for seamless intro handoff). */
    phase: 0,
    /** Whole sheen sweep cycles per period (1 for normal loop, 0 for calm reduced motion). */
    cycles: 1,
    /** 0 on dark backdrop, 1 on light backdrop (keeps glossy sheen bright on light backdrops). */
    lightBg: 0,
  },
  glsl: `float racingLineY(float x, float bend) {
  // Authentic out-in-out racing line: hugs the outer edge on entry/exit and sweeps smoothly through the inner apex!
  float trackY = bend * (0.38 - 0.72 * x * x);
  float apexSign = bend >= 0.0 ? -1.0 : 1.0;
  float apexBias = apexSign * (0.12 - 0.22 * x * x) * (0.35 + 0.65 * min(abs(bend) * 1.5, 1.0));
  return trackY + apexBias;
}

vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  float gy = racingLineY(uv.x, p_bend);
  float dy = uv.y - gy;

  float lenHalf = 0.79;
  float endTaper = 1.0 - smoothstep(lenHalf - 0.15, lenHalf, abs(uv.x));
  float grooveHalf = (0.12 + 0.068 * clamp(p_depth, 0.3, 2.0)) * (0.78 + 0.22 * endTaper);

  // Subtle organic tyre-rubber edge and longitudinal rubber grain striations.
  float rubNoise = vnoise(vec2(uv.x * 13.0 + PLAY * 7.0, dy * 18.0));
  float striation = vnoise(vec2(uv.x * 6.0 + PLAY * 4.0, dy * 46.0));
  float dGroove = max(abs(dy) - grooveHalf + (rubNoise - 0.5) * 0.020 * (1.0 - flatMode * 0.5), abs(uv.x) - lenHalf);

  float cover = fillw(dGroove, 0.22);
  if (cover < 0.002) return vec4(0.0);

  // Twin parallel tyre-contact tracks inside the rubber groove (heaviest rubber at +/-0.48 of grooveHalf).
  float laneNorm = abs(dy) / max(grooveHalf, 0.02);
  float twinTrack = exp(-pow(abs((laneNorm - 0.48) / 0.28), 2.0));

  // Deep vulcanised rubber base (unmistakably darker than the pale matte tarmac beside it!).
  float darkFactor = mix(0.52, 0.24, clamp((p_depth - 0.3) / 1.7, 0.0, 1.0));
  vec3 rubCol = c0 * (darkFactor + 0.14 * striation) * (1.14 - 0.28 * twinTrack);

  // Low sunlight gliding smoothly across the glossy rubber skin!
  // Seamless loop over U; as sunAngle climbs (0.1 -> 1.0), sheen tightens and sharpens down the polished tyre tracks!
  float ph = 6.2831853 * (p_cycles * U + p_phase);
  float sunSweep = p_cycles > 0.5 ? sin(ph) * 0.64 : (p_sunAngle - 0.5) * 0.48;
  float elev = clamp(p_sunAngle, 0.1, 1.0);
  float sheenSpanX = mix(0.54, 0.19, elev);
  float sheenSpanY = mix(0.84, 0.24, elev);
  float alongGlow = exp(-pow(abs((uv.x - sunSweep) / sheenSpanX), 2.0));
  float alongGlow2 = exp(-pow(abs((uv.x - (sunSweep - 1.02 * sign(sunSweep + 0.001))) / (sheenSpanX * 1.15)), 2.0)) * 0.42;
  float sheenX = clamp(alongGlow + alongGlow2, 0.0, 1.0);
  float acrossGlow = mix(exp(-pow(laneNorm / sheenSpanY, 2.0)), twinTrack * exp(-pow(abs((laneNorm - 0.48) / (0.13 + 0.20 * (1.0 - elev))), 2.0)), elev * 0.78);
  float sheenCore = sheenX * acrossGlow * (0.78 + 0.42 * striation) * clamp(p_gloss * (0.78 + 0.62 * elev), 0.2, 1.65);
  float sheenStyled = mix(sheenCore, smoothstep(0.24, 0.32, sheenCore) * 0.90, flatMode);

  // Crisp glossy highlight strictly inside the rubber groove, carrying warm c2 sun-tint into the sheen!
  vec3 sheenHi = mix(c1, clamp(c0 * 1.55 + c2 * 1.15, 0.0, 1.0), p_lightBg);
  vec3 warmRim = mix(c2, sheenHi, clamp(sheenStyled * 0.50, 0.0, 0.55));
  vec3 col = mix(rubCol, warmRim, clamp(sheenStyled * 0.94, 0.0, 0.98));

  float edgeFade = mix((1.0 - smoothstep(0.70, 1.06, laneNorm)) * endTaper, 1.0, flatMode);
  float alpha = clamp(cover * (0.76 + 0.24 * edgeFade) * clamp(0.72 + 0.24 * p_depth, 0.62, 1.0), 0.0, 1.0);
  return vec4(col, mix(alpha, cover, flatMode));
}`,
});
