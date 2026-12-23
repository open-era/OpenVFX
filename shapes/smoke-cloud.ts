// A billowing, slowly churning rounded smoke cloud for smoke.bomb. Opens once on T, loops on U
// and thins inward from its curling edges when `thin` is scaled up during release.
import { defineShape } from '../core/define.ts';

export const smokeCloud = defineShape({
  name: 'smoke-cloud',
  about:
    'A thick rounded cloud of overlapping smoke billows that churns smoothly on U and thins from the edges as thin ' +
    'rises: c0 sunlit upper puffs, c1 midtone billows, c2 deep underside shadow.',
  params: {
    /** Overall puff scale inside the quad (0..1; leaves margin for curling edges). */
    scale: 1,
    /** Opacity and fullness of the cloud (0.4 hazy veil .. 1 dense opaque cover). */
    density: 0.92,
    /** How strongly the lobes roll and edges curl (0 holds still, 1 gentle churn). */
    churn: 1,
    /** Whole churn cycles per layer period U. */
    turn: 1,
    /** Churn phase offset in turns. */
    phase: 0,
    /** Seconds for the dome to billow up from the canister. */
    open: 0.56,
    /** Release thin-out sentinel: 0.001 while standing; scale up to 1000 via close.p to erode from the edges. */
    thin: 0.001,
  },
  glsl: `float sminSmoke(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec4 shape(vec2 uv) {
  float thin = clamp((p_thin - 0.002) / 0.998, 0.0, 1.0);
  if (p_scale <= 0.01 || thin >= 0.995) return vec4(c1, 0.0);

  // Rise from the canister, then drift upward again as the cloud thins.
  float grow = 1.0 - pow(1.0 - clamp(T / max(0.01, p_open), 0.0, 1.0), 3.0);
  float offset = thin * 0.28 - 0.3225 * (1.0 - grow);
  vec2 q = (uv - vec2(0.0, offset)) / max(p_scale * (0.18 + 0.82 * grow), 0.05);
  float ang = 6.2831853 * (p_turn * U + p_phase);
  float cAmp = p_churn * 0.058;
  float plump = 0.78 + 0.22 * clamp(p_density, 0.0, 1.0);
  // Outer lobes shrink faster than the centre so the cloud visibly thins inward from the edges over the full release.
  float innerKeep = max(0.0, 1.0 - thin * 0.62);
  float outerKeep = max(0.0, 1.0 - thin * 0.90);
  float s = PLAY * 6.2831853;

  // Seven overlapping lobes forming a wide rounded dome sitting solidly along the floor.
  vec2 p0 = vec2(0.0, -0.05) + vec2(cos(ang + s), sin(ang + s)) * cAmp * 0.55;
  vec2 p1 = vec2(-0.36, -0.18) + vec2(cos(ang + s + 1.1), sin(ang + s + 1.1)) * cAmp;
  vec2 p2 = vec2(0.36, -0.17) + vec2(cos(ang + s + 2.3), sin(ang + s + 2.3)) * cAmp;
  vec2 p3 = vec2(-0.23, 0.22) + vec2(cos(ang + s + 3.5), sin(ang + s + 3.5)) * cAmp;
  vec2 p4 = vec2(0.24, 0.21) + vec2(cos(ang + s + 4.7), sin(ang + s + 4.7)) * cAmp;
  vec2 p5 = vec2(0.0, 0.35) + vec2(cos(ang + s + 5.6), sin(ang + s + 5.6)) * cAmp * 0.9;
  vec2 p6 = vec2(0.0, -0.26) + vec2(cos(ang + s + 0.5), sin(ang + s + 0.5)) * cAmp * 0.6;

  float d = length(q - p0) - 0.37 * plump * innerKeep;
  d = sminSmoke(d, length(q - p1) - 0.32 * plump * outerKeep, 0.16);
  d = sminSmoke(d, length(q - p2) - 0.32 * plump * outerKeep, 0.16);
  d = sminSmoke(d, length(q - p3) - 0.29 * plump * outerKeep, 0.16);
  d = sminSmoke(d, length(q - p4) - 0.29 * plump * outerKeep, 0.16);
  d = sminSmoke(d, length(q - p5) - 0.27 * plump * outerKeep, 0.16);
  d = sminSmoke(d, length(q - p6) - 0.33 * plump * innerKeep, 0.16);

  // Softly flatten the underside so the cloud sits heavily on the floor.
  float floorCut = -(q.y + 0.45) - 0.05;
  d = max(d, floorCut * 0.55);

  // Seamless periodic curling noise (circular orbit in noise space guarantees U=0 equals U=1).
  vec2 orbit = vec2(cos(ang), sin(ang)) * 0.46 * p_churn;
  float n1 = fbm(q * 2.5 + orbit + vec2(PLAY * 7.3, PLAY * 4.1));
  float n2 = vnoise(q * 5.2 - orbit * 1.4 + vec2(PLAY * 3.7, 2.9));
  float curl = (n1 - 0.5) * 0.17 + (n2 - 0.5) * 0.07;

  // Gradual curling erosion inward from the edges during release.
  float edgeDist = length(q * vec2(1.0, 1.15));
  float erode = thin * (0.20 + 0.24 * n1 + 0.15 * edgeDist);
  float dCloud = d + curl + erode;

  // Hard edge fade well before the quad border guarantees zero quad clipping.
  float edgeFade = 1.0 - smoothstep(0.78, 0.96, max(abs(uv.x), abs(uv.y)));

  // Soft themes get dense opaque centre with feathered curling rim; flat themes get crisp billowing fill.
  float softCov = (1.0 - smoothstep(-0.14, 0.11, dCloud)) * edgeFade;
  float denseCore = (1.0 - smoothstep(-0.24, 0.02, dCloud));
  float softA = clamp(softCov * (0.48 + 0.52 * denseCore) * p_density * (1.0 - 0.55 * thin * thin), 0.0, 1.0);
  float flatA = fill(dCloud) * edgeFade;
  float a = mix(flatA, softA, EDGE);

  // Dusty, grounded smoke shading: mixes deep c2 shadow with recolourable c1/c0 so default themes look smoky
  // while game recolours still shift nearly every pixel cleanly.
  float topLit = clamp(0.54 + q.y * 0.92 + (n1 - 0.45) * 0.68 - (1.0 - smoothstep(-0.42, -0.08, q.y)) * 0.46, 0.0, 1.0);
  float flatStep = smoothstep(0.32, 0.36, topLit) * 0.55 + smoothstep(0.68, 0.72, topLit) * 0.45;
  float shade = mix(flatStep, topLit, EDGE);

  vec3 lowCol = mix(c2, c1, 0.40);
  vec3 midCol = mix(c2, mix(c1, c0, 0.45), 0.56);
  vec3 hiCol = mix(c2, c0, 0.74);
  vec3 col = shade < 0.5
    ? mix(lowCol, midCol, shade * 2.0)
    : mix(midCol, hiCol, (shade - 0.5) * 2.0);
  col *= 0.88 + 0.18 * n2;

  return vec4(inked(col, dCloud), a);
}`,
});
