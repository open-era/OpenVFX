// Shapes for earth.mud-bog-truck-splash: a spinning tall knobby off-road tyre with chunky flat-topped lug treads
// and steel bead-lock rim, plus a churned clay bog rut and ragged dark splatter ring on the ground.
import { defineShape } from '../core/define.ts';

/**
 * Tall knobby mud-bog tyre biting into soft clay: chunky flat-topped off-road tread blocks, thick rubber sidewall
 * caked with wet clay, recessed steel bead-lock rim and 5 spinning lug nuts. Rotates whole turns per period for
 * seamless looping.
 * c0: tyre rubber sidewall & axle center (secondary), c1: bead-lock rim & lug nuts (accent), c2: mud caked on tread lugs (primary).
 */
export const knobbyMudTyre = defineShape({
  name: 'knobby-mud-tyre',
  about: 'A spinning tall knobby off-road tyre with chunky mud-caked lug blocks and a steel bead-lock rim.',
  params: {
    radius: 0.78,
    lugs: 14,
    turns: 2,
    mudCoat: 0.85,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  // Whole turns per period keep the spinning tyre loop 100% seamless (clockwise spin throws mud to +x).
  float spin = -U * floor(p_turns + 0.5) * 6.2831853;
  float ra = a - spin;

  float lugs = max(8.0, floor(p_lugs + 0.5));
  // Squared-off chunky off-road mud-bogger tread blocks (broad flat crowns, clean notch gaps).
  float lugWave = smoothstep(-0.18, 0.18, cos(ra * lugs));
  float outerR = p_radius * (0.89 + 0.11 * lugWave);
  float treadInnerR = p_radius * 0.76;
  float rimR = p_radius * 0.42;
  float hubR = p_radius * 0.16;

  // Clip the bottom where the heavy tyre sinks deep into the soft clay rut.
  float sinkClip = -p_radius * 0.72 - uv.y;
  float dTyre = max(r - outerR, sinkClip);
  float body = fillw(dTyre, 0.24);
  if (body <= 0.001 && EDGE <= 0.2) return vec4(0.0);

  // Subtle wet mud rim glow on soft themes only.
  float softHalo = EDGE > 0.2
    ? EDGE * 0.26 * halo(max(dTyre, 0.0), 0.11) * (1.0 - smoothstep(0.86, 1.0, r))
    : 0.0;
  float cover = clamp(max(body, softHalo), 0.0, 1.0);

  // Recessed steel wheel rim ring, center axle cap, and 5 spinning lug nuts.
  float dRimRing = abs(r - rimR) - p_radius * 0.068;
  float rimCov = fillw(dRimRing, 0.18) * step(sinkClip, 0.0);
  float dHubRing = abs(r - hubR) - p_radius * 0.036;
  float hubCov = fillw(dHubRing, 0.18) * step(sinkClip, 0.0);

  float boltCell = 6.2831853 / 5.0;
  float boltIdx = floor((ra / boltCell) + 0.5);
  float boltAng = boltIdx * boltCell + spin;
  vec2 boltPos = vec2(cos(boltAng), sin(boltAng)) * (rimR * 0.64);
  float dBolt = length(uv - boltPos) - p_radius * 0.056;
  float boltCov = (PIXEL > 0.0 ? step(dBolt, 0.0) : (1.0 - smoothstep(-0.015, 0.015, dBolt))) * step(sinkClip, 0.0);

  // Thick wet clay packed into the outer lug blocks and smeared across the sidewall.
  vec2 mudUv = rot2(-spin) * uv * 4.2 + vec2(fract(PLAY * 4.1) * 5.0, fract(PLAY * 7.9) * 5.0);
  float nMud = fbm(mudUv);
  float onTread = smoothstep(treadInnerR * 0.88, outerR * 0.94, r);
  float sidewallSplat = smoothstep(0.56, 0.82, nMud) * smoothstep(rimR * 1.12, treadInnerR, r);
  float mudMask = clamp((onTread * (0.52 + 0.48 * lugWave) + sidewallSplat * 0.85) * p_mudCoat, 0.0, 1.0);

  // Colour roles: secondary (c0) thick rubber sidewall & recessed dish, primary (c2) wet clay on lugs, accent (c1) bead-lock rim & lug nuts.
  vec3 col = mix(c0, c2, clamp(mudMask * 0.88, 0.0, 0.92));
  float rimAmt = clamp(max(rimCov, max(hubCov * 0.85, boltCov)), 0.0, 1.0);
  col = mix(col, c1, rimAmt * 0.92);

  // Ink only the outer tyre silhouette on toon themes so rim & lug nuts stay brightly recolourable.
  vec3 finalRgb = EDGE > 0.2 ? col : inked(col, dTyre);
  vec3 rgb = mix(c2, finalRgb, clamp(body / max(cover, 0.0001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});

/**
 * Churned clay bog rut & distinct ragged dark outer splatter ring on the ground catching falling mud clumps.
 * Open negative space between the wet central rut and outer clump ring makes the splash landing zone read clearly.
 * c0: deep bog rut & dark fallen clumps (secondary), c1: churned clay lip & splatter ring (primary), c2: glossy wet splash ripples (accent).
 */
export const mudSplashRing = defineShape({
  name: 'mud-splash-ring',
  about: 'A churned clay bog rut surrounded by a ragged outer ring of fallen mud clumps and glossy mud ripples.',
  params: {
    radius: 0.82,
    waves: 2,
    churn: 1,
    phase: 0,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float ph = fract(p_phase) * 6.2831853;

  // Organic churned bog rut in the middle beneath the spinning wheels.
  vec2 nUv = uv * 3.6 + vec2(fract(PLAY * 3.3) * 5.0, fract(PLAY * 6.7) * 5.0);
  float n = fbm(nUv);
  float edgeBump = 0.06 * sin(a * 4.0 + ph) + 0.04 * cos(a * 7.0 - ph * 1.4) + (n - 0.5) * 0.14;
  float poolR = p_radius * 0.56 + edgeBump;
  float dPool = r - poolR;

  // Distinct outer ring of fallen mud clumps separated from the rut by clean negative space.
  float ringR = p_radius * 0.86 + 0.045 * sin(a * 5.0 - ph) + (n - 0.5) * 0.06;
  float clumpBreak = sin(a * 11.0 + ph * 1.7 + n * 4.2);
  float dClumpRing = abs(r - ringR) - (0.042 + 0.032 * clumpBreak) + max(0.0, 0.08 - clumpBreak) * 0.10;

  float dAll = min(dPool, dClumpRing);
  float body = fillw(dAll, 0.24);
  if (body <= 0.001 && EDGE <= 0.2) return vec4(0.0);

  // Seamless outward-moving wet bog ripples pulsing inside the central clay rut.
  float wCount = max(1.0, floor(p_waves + 0.5));
  float ripPhase = fract(r * 4.0 - U * wCount);
  float ripBand = exp(-pow(abs((ripPhase - 0.5) / 0.15), 2.0)) * (1.0 - smoothstep(poolR * 0.62, poolR * 0.98, r));

  float softEdge = EDGE > 0.2
    ? EDGE * 0.30 * halo(max(dAll, 0.0), 0.11) * (1.0 - smoothstep(0.88, 1.0, r))
    : 0.0;
  float cover = clamp(max(body, softEdge), 0.0, 1.0);

  // Colour roles: secondary (c0) deep bog rut & dark fallen clumps, primary (c1) churned clay edge & splatter dots, accent (c2) glossy ripples.
  float onRing = 1.0 - smoothstep(-0.02, 0.02, dClumpRing - dPool);
  float rutLip = smoothstep(poolR * 0.55, poolR * 0.96, r) * (1.0 - onRing);
  vec3 col = mix(c0, c1, clamp(onRing * 0.62 + rutLip * 0.72 + smoothstep(0.35, 0.80, n) * 0.35, 0.0, 0.92));
  col = mix(col, c2, clamp(ripBand * 0.85 * p_churn + onRing * smoothstep(0.62, 0.88, n) * 0.35, 0.0, 0.90));

  vec3 finalRgb = EDGE > 0.2 ? col : inked(col, dAll);
  vec3 rgb = mix(c1, finalRgb, clamp(body / max(cover, 0.0001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});
