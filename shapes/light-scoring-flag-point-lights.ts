// Shapes for light.scoring-flag-point-lights: a bold snapping tournament referee flag with cloth
// ripple, and a sturdy tatami mat-edge boundary rail with judges' point-light scoring lamps.
import { defineShape } from '../core/define.ts';

/**
 * Referee scoring flag on a tapered wooden pole pivoting cleanly upward around its lower-left grip.
 * Uses GLSL column-major rot2(+angle) so positive angles swing CCW upward into the held call position.
 * c0: main banner cloth (primary), c1: wooden pole & deep cloth fold (secondary), c2: gold border trim & bright fly edge (accent).
 */
export const refereeFlag = defineShape({
  name: 'light-scoring-flag-banner',
  about: 'A referee scoring flag on a pole that pivots upward with a travelling cloth ripple and bright fly-edge trim.',
  params: { angle: 0.9, ripple: 0.5, ripplePhase: 0.5, hueMix: 0.5, bloom: 0.58 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  // Generous 30% inner padding so swinging pole and rippling fly corner never clip the quad border.
  vec2 q = vec2(uv.x * ASPECT, uv.y) * 1.30;
  vec2 pivot = vec2(-0.56, -0.38);
  vec2 v = q - pivot;

  float ang = clamp(p_angle, -0.65, 1.65);
  // Pole runs along local +x from 0 (handle) to poleLen (tip); flag cloth hangs off local -y side.
  vec2 r = rot2(ang) * v;

  float poleLen = 1.28;
  // Sturdy wooden flag pole + rounded handle finial at tip.
  vec2 pD = abs(vec2(r.x - poleLen * 0.5, r.y)) - vec2(poleLen * 0.5, 0.056) + vec2(0.025);
  float dPole = length(max(pD, 0.0)) + min(max(pD.x, pD.y), 0.0) - 0.025;
  float dFinial = length(r - vec2(poleLen, 0.0)) - 0.088;

  // Bold rectangular tournament referee flag cloth mounted along the upper pole (x = 0.44..1.24),
  // hanging down on local -y (drop ~0.68) with a sharp single travelling cloth-crack wave.
  float cStart = 0.44;
  float cEnd = 1.24;
  float uX = clamp((r.x - cStart) / max(cEnd - cStart, 0.1), 0.0, 1.0);
  float clothDrop = 0.68;
  float uY = clamp(-r.y / clothDrop, 0.0, 1.0);

  // Single dramatic cloth-crack ripple travelling down the banner toward the fly corner.
  float wavePos = mix(-0.12, 1.28, clamp(p_ripplePhase, 0.0, 1.0));
  float waveEnv = exp(-pow(abs((uY - wavePos) / 0.34), 2.0)) * p_ripple;
  float flutterX = sin(uY * 7.8 - p_ripplePhase * 10.5) * 0.115 * waveEnv * uY;
  float flutterY = cos(uX * 6.2 - p_ripplePhase * 8.5) * 0.075 * waveEnv * uY;

  vec2 cLocal = vec2(r.x - 0.5 * (cStart + cEnd) - flutterX, r.y + clothDrop * 0.5 - flutterY);
  vec2 cD = abs(cLocal) - vec2(0.5 * (cEnd - cStart), clothDrop * 0.5) + vec2(0.035);
  float dCloth = length(max(cD, 0.0)) + min(max(cD.x, cD.y), 0.0) - 0.035;

  float d = min(min(dPole, dFinial), dCloth);

  // Cloth shading: crisp fold shadow across the ripple + bold gold/accent border trim controlled by p_hueMix.
  float foldShade = 0.5 + 0.5 * sin(uY * 7.8 - p_ripplePhase * 10.5) * waveEnv;
  float borderDist = min(min(uX, 1.0 - uX), min(uY, 1.0 - uY));
  float trimWidth = mix(0.11, 0.30, clamp(p_hueMix, 0.0, 1.0));
  float trimMask = 1.0 - smoothstep(trimWidth - 0.03, trimWidth + 0.03, borderDist);
  float diagStripe = smoothstep(0.42, 0.70, uX * 0.55 + uY * 0.45) * clamp(p_hueMix, 0.0, 1.0);

  vec3 clothCol = mix(c0, c1, clamp(0.14 + (1.0 - foldShade) * 0.30 * (0.4 + 0.6 * p_ripple), 0.0, 1.0));
  clothCol = mix(clothCol, c2, clamp(max(trimMask * 0.90, diagStripe * 0.64), 0.0, 1.0));

  // Bright gleaming fly-edge highlight along the snapping outer edge of the cloth.
  float flyEdge = smoothstep(0.74, 1.0, uY) * 0.50;
  clothCol = mix(clothCol, mix(c0, c2, 0.68), flyEdge);

  // Wooden pole in c1 with bright c2 tip finial.
  float poleMask = 1.0 - smoothstep(-0.01, 0.03, dPole);
  float finialMask = 1.0 - smoothstep(-0.01, 0.03, dFinial);
  vec3 col = mix(clothCol, c1, poleMask * (1.0 - finialMask));
  col = mix(col, c2, finialMask * 0.94);

  float dUv = d / 1.30;
  float a = max(fill(dUv), EDGE * 0.38 * p_bloom * halo(max(dUv, 0.0), 0.13));
  return vec4(inked(col, dUv), a);
}`,
});

/**
 * Tournament tatami mat-edge boundary bar with embedded scoring lamp lenses along the top edge.
 * c0: tatami mat base (secondary), c1: crisp out-of-bounds line (primary), c2: illuminated scoring lamp lenses (accent).
 */
export const matEdgeBar = defineShape({
  name: 'light-scoring-mat-edge',
  about: 'A sturdy horizontal tournament mat-edge boundary strip with illuminated scoring lamp lenses.',
  params: { width: 0.88, lit: 0.8, bloom: 0.50 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y) * 1.24;
  float span = max(ASPECT * p_width, 0.25);

  // Sturdy horizontal mat-edge platform bar with two raised scoring lamp housings.
  vec2 bD = abs(vec2(q.x, q.y + 0.06)) - vec2(span, 0.36) + vec2(0.06);
  float dBar = length(max(bD, 0.0)) + min(max(bD.x, bD.y), 0.0) - 0.06;

  vec2 lampP = vec2(abs(q.x) - span * 0.52, q.y - 0.24);
  vec2 lD = abs(lampP) - vec2(0.32, 0.16) + vec2(0.06);
  float dLamp = length(max(lD, 0.0)) + min(max(lD.x, lD.y), 0.0) - 0.06;

  float d = min(dBar, dLamp);

  // Top boundary stripe in c1 + illuminated lamp lenses & center score strip in c2.
  float topLine = smoothstep(0.02, 0.28, q.y + 0.06);
  float lampMask = 1.0 - smoothstep(-0.02, 0.04, dLamp);
  float centerBand = (1.0 - smoothstep(0.05, 0.14, abs(q.y + 0.06))) * smoothstep(span * 0.88, span * 0.72, abs(q.x));

  vec3 col = mix(c0, c1, clamp(0.20 + topLine * 0.56, 0.0, 1.0));
  col = mix(col, c2, clamp(max(lampMask * (0.42 + 0.58 * clamp(p_lit, 0.0, 1.2)), centerBand * (0.30 + 0.55 * p_lit)), 0.0, 1.0));

  float dUv = d / 1.24;
  float a = max(fill(dUv), EDGE * 0.34 * p_bloom * (0.45 + 0.55 * p_lit) * halo(max(dUv, 0.0), 0.13));
  return vec4(inked(col, dUv), a);
}`,
});
