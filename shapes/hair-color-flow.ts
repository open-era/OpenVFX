import { defineShape } from '../core/define.ts';

/** A flowing lock of combed hair whose broad colour bands (c0, c1, c2) slide root to tip and crossfade. */
export const hairColorFlow = defineShape({
  name: 'hair-color-flow',
  about: 'A flowing lock of combed strands carrying broad colour bands (c0, c1, c2) that slide along the hair and crossfade into one another.',
  params: {
    bands: 1.05,
    slide: 0,
    crossfade: 0.42,
    strands: 8,
    sway: 0.65,
    phase: 0,
    bend: 0.5,
    trimStart: 0,
    trimEnd: 1,
  },
  glsl: `float lockCentre(float t, float bend) {
  return 0.22 * sin(t * 2.6 + bend) + 0.10 * sin(t * 5.2 + bend * 1.6) * t;
}
float lockHalf(float t) {
  float tt = clamp(t, 0.0, 1.0);
  return 0.66 * (0.40 + 0.60 * smoothstep(0.0, 0.55, tt));
}
vec4 shape(vec2 uv) {
  float rootX = -0.86;
  float tipX = 0.88;
  float t = (uv.x - rootX) / (tipX - rootX);
  float tt = clamp(t, 0.0, 1.0);
  float H = lockHalf(tt);
  float centre = p_sway * lockCentre(tt, p_bend);
  float vRaw = (uv.y - centre) / max(H, 0.05);
  float wave = p_sway * 0.085 * sin(tt * 5.6 + clamp(vRaw, -1.3, 1.3) * 2.4 + p_bend) * (0.3 + 0.7 * tt);
  float v = (uv.y - centre - wave) / max(H, 0.05);
  float clampV = clamp(v, -1.0, 1.0);
  // The outer strands end sooner than the long middle ones, giving a ragged, pointed fringe of tips.
  float tEnd = min(0.995 - 0.20 * clampV * clampV + 0.035 * sin(clampV * 7.0 + 1.3), 1.02);

  // Combed strands fan from the gathered root: each lane fills its width at the root, then tapers to a point.
  float n = max(p_strands, 2.0);
  float laneF = clamp((clampV * 0.5 + 0.5) * (n - 1.0), 0.0, n - 1.0001);
  float laneI = floor(laneF);
  float fl = fract(laneF);
  float ridge = sin(fl * 3.14159265);
  float laneOff = abs(fl - 0.5) * 2.0;
  float ti = t / max(tEnd, 0.2);
  float sw = 0.94 * (1.0 - smoothstep(0.46, 1.0, ti));
  float laneW = 2.0 * H / (n - 1.0);
  float detail = 1.0 - smoothstep(0.32, 0.85, PIXEL / max(laneW, 0.002));
  float outerEdge = (abs(v) - 1.0) * H;
  float strandEdge = (laneOff - sw) * laneW * 0.5;
  float rootT = 0.08 * (1.0 - sqrt(max(0.0, 1.0 - clampV * clampV)));
  float dn = max(outerEdge, max(strandEdge, (t - tEnd) * 1.7));
  dn = max(dn, (rootT - t) * 1.7);
  dn = max(dn, max((p_trimStart - t) * 1.7, (t - p_trimEnd) * 1.7));
  if (dn > 0.3) return vec4(0.0);

  // Bands of three colours slide along the lock and crossfade softly at their edges.
  float q = tt * p_bands * 3.0 - p_slide + p_phase;
  q += 0.28 * sin(v * 1.6 + p_bend) * (0.25 + 0.75 * p_sway);
  q += (hash21(vec2(laneI, 7.0)) - 0.5) * 0.45 * detail;
  float r = mod(q, 3.0);
  float f = clamp(p_crossfade, 0.02, 0.9);
  float lo = 0.5 - 0.5 * f;
  float hi = 0.5 + 0.5 * f;
  float w0 = 1.0 - smoothstep(lo, hi, abs(mod(r + 1.0, 3.0) - 1.5));
  float w1 = 1.0 - smoothstep(lo, hi, abs(mod(r, 3.0) - 1.5));
  float w2 = 1.0 - smoothstep(lo, hi, abs(mod(r - 1.0, 3.0) - 1.5));
  vec3 col = (c0 * w0 + c1 * w1 + c2 * w2) / max(w0 + w1 + w2, 1e-4);

  float groove = mix(1.0, 0.78 + 0.28 * pow(ridge, 0.72), detail);
  float root = 0.88 + 0.12 * smoothstep(0.0, 0.22, tt);
  float tip = 0.95 + 0.09 * smoothstep(0.55, 1.0, tt);
  col = clamp(col * groove * root * tip, 0.0, 1.0);
  float soft = clamp(laneW * 1.5, 0.08, 0.5);
  float inkD = dn * mix(3.5, 1.6, smoothstep(0.1, 0.5, tt));
  return vec4(inked(col, inkD), fillw(dn, soft));
}`,
});
