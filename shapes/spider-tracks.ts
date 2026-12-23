import { defineShape } from '../core/define.ts';

// A whole meandering trail of tiny spider leg-print clusters pressed into loose sand, drawn on one ground quad.
// Cluster positions are in effect units (uv * SIZE): the quad lies in the effect's ground plane in 3D and is the
// projection of that plane in 2D. Each cluster is born along the walk, pressed in, then softens: its dabs fill in and
// shrink until nothing is left. Within a cluster each dab is a small capsule with a shaded groove and a sunlit lip.
export const spiderTracks = defineShape({
  name: 'spider-tracks',
  about: 'A meandering trail of tiny splayed leg-print clusters in sand, appearing along the walk and softening away.',
  params: {
    steps: 9, stride: 0.46, weave: 0.5, cluster: 0.44, legs: 4, spread: 0.5,
    walk: 1.1, linger: 0.7, dur: 3.2, phase: 0, sunX: 0.6, sunY: 0.8,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 P = uv * SIZE;
  float n = max(2.0, floor(p_steps + 0.5));
  float last = n - 1.0;
  float len = max(0.4, last * p_stride);
  float legs = clamp(floor(p_legs + 0.5), 1.0, 5.0);
  float ic = clamp(round(P.x / p_stride + 0.5 * last), 0.0, last);
  float bestEdge = 9.0;
  float bestD = 0.0;
  vec2 bestRel = vec2(0.0);
  float bestWear = 0.0;
  vec2 bestSun = vec2(1.0, 0.0);
  float bestSeed = 0.0;
  for (int k = -1; k <= 1; k++) {
    float idx = clamp(ic + float(k), 0.0, last);
    float t = idx / last;
    float hj = hash21(vec2(idx + 0.5, p_phase));
    float hj2 = hash21(vec2(idx + 21.5, p_phase + 3.7));
    float hs = hash21(vec2(idx + 67.5, p_phase + 9.1));
    vec2 c = vec2((t - 0.5) * len, p_weave * sin(p_phase + t * 4.2));
    float slope = p_weave * 4.2 * cos(p_phase + t * 4.2) / len;
    float heading = atan(slope, 1.0) + (hj - 0.5) * 0.22;
    float birth = 0.06 + p_walk * t + (hj2 - 0.5) * 0.024;
    float life = max(0.6, p_dur - birth);
    float pressSec = 0.085;
    float hold = min(p_linger, life - pressSec - 0.36);
    float fadeSpan = max(0.05, life - pressSec - hold);
    float age = T - birth;
    if (age >= 0.0 && age <= life) {
      float press = 1.0 - pow(1.0 - clamp(age / pressSec, 0.0, 1.0), 3.0);
      float soft = clamp((age - pressSec - hold) / fadeSpan, 0.0, 1.0);
      soft = soft * soft * (3.0 - 2.0 * soft);
      if (soft < 0.999 && press > 0.001) {
        float scale = max(0.01, p_cluster * (0.9 + 0.18 * hs) * press * (1.0 - 0.55 * soft * soft));
        vec2 off = P - c;
        float ch = cos(heading), sh = sin(heading);
        vec2 rel = vec2(off.x * ch + off.y * sh, -off.x * sh + off.y * ch) / scale;
        vec2 sunL = vec2(p_sunX * ch + p_sunY * sh, -p_sunX * sh + p_sunY * ch);
        float grain = vnoise(rel * 8.5 + vec2(idx * 13.1, p_phase * 7.3) + SEED * 17.0) - 0.5;
        float lipW = (0.095 + 0.025 * grain) * (1.0 - soft);
        float dl = 0.21 * (1.0 - 0.5 * soft);
        float dr = 0.074 * (1.0 - 0.56 * soft);
        float lf = clamp(round((rel.x / 1.28 + 0.5) * (legs - 1.0)), 0.0, legs - 1.0);
        for (int j = -1; j <= 1; j++) {
          float li = clamp(lf + float(j), 0.0, legs - 1.0);
          float f = legs > 1.5 ? li / (legs - 1.0) - 0.5 : 0.0;
          float along = f * 1.28;
          float bow = 0.9 + 0.1 * cos(f * 3.14159265);
          vec2 dirL = normalize(vec2(sin(f * 1.2), -cos(f * 1.2)));
          vec2 qL = rel - vec2(along, -p_spread * bow);
          float uL = dot(qL, dirL);
          float vL = dot(qL, vec2(-dirL.y, dirL.x));
          float eL = length(vec2(max(abs(uL) - dl, 0.0), vL)) - dr;
          float edgeL = (eL - lipW) * scale;
          if (edgeL < bestEdge) {
            bestEdge = edgeL; bestD = eL; bestRel = rel; bestWear = soft; bestSun = sunL; bestSeed = idx;
          }
          vec2 dirR = normalize(vec2(sin(f * 1.2), cos(f * 1.2)));
          vec2 qR = rel - vec2(along, p_spread * bow);
          float uR = dot(qR, dirR);
          float vR = dot(qR, vec2(-dirR.y, dirR.x));
          float eR = length(vec2(max(abs(uR) - dl, 0.0), vR)) - dr;
          float edgeR = (eR - lipW) * scale;
          if (edgeR < bestEdge) {
            bestEdge = edgeR; bestD = eR; bestRel = rel; bestWear = soft; bestSun = sunL; bestSeed = idx;
          }
        }
      }
    }
  }
  float scaleUv = max(0.05, min(SIZE.x, SIZE.y));
  float cov = fillw(bestEdge / scaleUv, 0.1);
  if (cov <= 0.002) return vec4(0.0);
  vec2 sun = normalize(bestSun + vec2(1e-4, 0.0));
  float sunDot = 2.4 * dot(bestRel, sun);
  // A pit's inner wall on the far side from the sun catches the light; its floor stays in shadow.
  float wall = clamp(0.5 - sunDot, 0.0, 1.0);
  float depth = (1.0 - smoothstep(-0.075, 0.01, bestD));
  vec3 groove = mix(c1, c0, 0.15 + 0.75 * wall * (1.0 - 0.6 * depth));
  // The pushed-up lip is bright on the sun side and shaded on the far side.
  float rim = clamp(0.5 + sunDot, 0.0, 1.0);
  vec3 lip = mix(mix(c0, c1, 0.55 * (1.0 - rim)), c2, 0.28 + 0.5 * rim);
  float inside = 1.0 - smoothstep(-0.016, 0.006, bestD);
  vec3 paint = mix(lip, groove, inside);
  paint = mix(paint, c0, 0.62 * bestWear);
  return vec4(paint, cov);
}`,
});
