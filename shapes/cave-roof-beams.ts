// Shapes for cave roof beams: ragged daylight openings high in a cave roof, and the pools of light
// each opening lays on the cave floor below.
import { defineShape } from '../core/define.ts';

/**
 * A ragged broken opening high in a cave roof: hot daylight through the jagged hole, a bright inner rim
 * and a rough rock lip around it whose outline and thickness breathe slowly with the loop.
 */
export const caveGap = defineShape({
  name: 'cave-gap',
  about: 'A ragged bright opening high in a cave roof with a rough rock lip around it.',
  params: { open: 1, phase: 0, rock: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float isFlat = step(EDGE, 0.201);
  float ph = 6.2831853 * p_phase;
  float t = 6.2831853 * U;
  float openAmt = clamp(p_open, 0.0, 1.0);
  // Leave room in the quad for the rough rock lip around the opening.
  vec2 q = uv / 0.76;
  float r = length(q);
  float ang = atan(q.y, q.x);
  // Broken rock-mouth outline: noise sampled around a circle so the hole is jagged and uneven,
  // never a drawn star; it drifts and breathes slowly with the loop.
  vec2 dir = rot2(0.30 * sin(t + ph) + ph) * vec2(cos(ang), sin(ang));
  float n1 = fbm(dir * 1.85 + vec2(ph * 3.0, 1.7) + vec2(0.0, 0.10 * sin(t + ph)));
  float n2 = fbm(dir * 4.7 + vec2(3.1, ph * 5.0 - 0.12 * t));
  float mouth = mix(0.44, 0.66, clamp(n1 * 1.25 - 0.12, 0.0, 1.0)) + 0.11 * (n2 - 0.5);
  float rimR = mouth * (0.58 + 0.42 * openAmt);
  // Chipped rock lip: uneven thickness, heavier on the broken lower edge.
  float lipT = 0.22 * p_rock * (0.52 + 0.72 * clamp(n2 + 0.32 * (0.5 - 0.5 * q.y), 0.0, 1.0));
  float outerR = rimR + lipT;
  // Daylight: white-hot at the centre, deeper toward the ragged rim, streaked by moving sun shafts.
  float heat = clamp(1.0 - r / max(rimR, 0.05), 0.0, 1.0);
  float streak = 0.5 + 0.5 * sin(ang * 5.0 + ph + 0.65 * sin(t + ph * 1.2));
  vec3 sky = mix(c1, c0, clamp(heat * 1.15 + 0.14 * streak, 0.0, 1.0));
  // Rock lip: a thin lit inner edge where it meets the bright hole, then rough shade out to the rim.
  float lip = clamp((r - rimR) / max(lipT, 0.02), 0.0, 1.0);
  vec3 rock = mix(mix(c1, c2, 0.36), c2, smoothstep(0.05, 0.72, lip));
  rock = mix(rock, c2, 0.35 * smoothstep(0.45, 0.95, fbm(dir * 6.5 + vec2(1.3, ph * 4.0))));
  vec3 col = mix(sky, rock, smoothstep(rimR - 0.008, rimR + 0.008, r));
  float d = r - outerR;
  float cov = fill(d);
  float glow = halo(max(r - outerR, 0.0), 0.24) * 0.22 * (1.0 - isFlat);
  if (isFlat > 0.5) {
    col = mix(c1, c0, step(0.40, heat + 0.06 * streak));
    col = mix(col, mix(c2, c1, 0.45), step(rimR, r));
    col = mix(col, c2, step(rimR + lipT * 0.38, r));
  }
  return vec4(inked(clamp(col, 0.0, 1.0), d), clamp(cov + glow, 0.0, 1.0));
}`,
});

/**
 * Daylight pooled on the cave floor beneath a roof opening: an irregular soft patch with a bright hot
 * foot under each falling shaft, a deeper shade around its rim and a slow shimmer across the middle.
 */
export const cavePool = defineShape({
  name: 'cave-pool',
  about: 'A soft irregular pool of light on the cave floor with bright feet under each falling shaft.',
  params: { open: 1, shafts: 2, spread: 0.52, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float isFlat = step(EDGE, 0.201);
  float ph = 6.2831853 * p_phase;
  float t = 6.2831853 * U;
  float openAmt = clamp(p_open, 0.0, 1.0);
  vec2 q = uv;
  float ang = atan(q.y, q.x * 1.35);
  float r = length(q * vec2(1.0, 1.16));
  // Irregular cave-floor outline: two slow lobes and one fbm clump so the patch is never a plain ellipse.
  float edge = 0.78 + 0.09 * sin(ang * 3.0 + ph + 0.40 * sin(t + ph)) + 0.05 * sin(ang * 7.0 - ph * 1.4)
             + 0.06 * (fbm(q * 3.2 + vec2(ph, 1.7)) - 0.5);
  float base = 1.0 - smoothstep(edge * 0.22, edge, r);
  // Bright feet under the shafts, in the quad's own width so the pool scales with the effect.
  float nBeams = clamp(floor(p_shafts + 0.5), 1.0, 4.0);
  float spanX = p_spread * 1.9 / max(SIZE.x, 0.05);
  float feet = 0.0;
  float cores = 0.0;
  float dFeet = 9.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float on = step(fi, nBeams - 0.5);
    float tt = (fi + 0.5) / max(nBeams, 1.0) - 0.5;
    float cx = clamp(tt * spanX, -0.56, 0.56);
    float fd = length(vec2((q.x - cx) / 0.30, q.y / 0.42));
    feet += on * (1.0 - smoothstep(0.10, 1.0, fd));
    cores += on * (1.0 - smoothstep(0.03, 0.46, fd));
    dFeet = min(dFeet, mix(9.0, (fd - 0.82) * 0.55, on));
  }
  float shimmer = 0.86 + 0.14 * sin(t * 2.0 + ph + r * 8.0);
  float lit = clamp((base * 0.48 + feet * 0.60 + cores * 0.38) * shimmer * openAmt, 0.0, 1.0);
  // Deep shade around the rim (c2), coloured middle (c1), white-hot feet (c0).
  vec3 col = mix(c2, c1, clamp(lit * 1.7, 0.0, 1.0));
  col = mix(col, c0, clamp(cores * 0.95 + base * base * 0.18, 0.0, 1.0));
  float d = min((r - edge) * 0.85, dFeet);
  float cov = fill(d);
  float a = isFlat > 0.5 ? cov * smoothstep(0.0, 0.12, openAmt) : clamp(lit * (0.34 + 0.66 * openAmt), 0.0, 1.0);
  if (isFlat > 0.5) {
    // Flat themes: a crisp patch of the middle colour with bright hot feet and a deeper soft rim.
    col = mix(c2, c1, step(0.40, base + 0.30 * feet));
    col = mix(col, c0, step(0.58, cores + 0.30 * feet));
  }
  return vec4(clamp(col, 0.0, 1.0), clamp(a, 0.0, 1.0));
}`,
});
