import { defineShape } from '../core/index.ts';

export const paleOval = defineShape({
  name: 'pale-oval',
  about: 'A pale oval contact mark with a press rim, mottled wash and powder speckles.',
  params: { depth: 0.64, edge: 0.55, grain: 0.6, rim: 0.6, powder: 0.55, loss: 0, band: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float depth = max(p_depth, 0.14);
  vec2 seedv = vec2(PLAY * 23.7, PLAY * 11.3);
  float n1 = fbm(uv * 2.6 + seedv);
  float n2 = vnoise(uv * 13.0 + seedv * 2.1);
  float n3 = vnoise(uv * 34.0 - seedv * 1.7);
  float n4 = vnoise(uv * 67.0 + seedv * 0.9);

  // Pressed oval with a slightly wavy outline.
  float ang = atan(uv.y / depth, uv.x);
  float wob = 0.022 * p_edge * (sin(ang * 3.0 + PLAY * 17.0) + 0.55 * sin(ang * 5.0 - PLAY * 9.0))
    + 0.010 * p_edge * sin(ang * 2.0 + PLAY * 31.0);
  float a = 0.87 + wob;
  vec2 ab = vec2(a, a * depth);
  float f = length(uv / ab);
  float g = length(uv / (ab * ab));
  float d = (f - 1.0) * (g > 1e-5 ? f / g : a);
  float rough = ((n1 - 0.5) * 0.10 + (n2 - 0.5) * 0.030) * p_edge * (0.35 + 0.65 * p_grain);
  d += rough;

  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  float dens = clamp(0.55 + 0.60 * (n2 - 0.5) + 0.55 * (n3 - 0.5) + 0.50 * (n1 - 0.5) + p_grain * 0.30 * (n4 - 0.5), 0.0, 1.0);
  float ero = p_loss * 1.12 - 0.10;
  float alive = soft > 0.5 ? smoothstep(ero - 0.10, ero + 0.10, dens) : step(ero, dens);

  if (p_band < 0.5) {
    // Pale mottled wash; its sparse flecks break away first.
    float cover = fillw(d, 0.30) * alive;
    float fade = soft > 0.5 ? 1.0 - 0.88 * smoothstep(0.45, 1.02, p_loss) : 1.0;
    vec3 pale = mix(c0, c1, 0.34);
    pale = mix(pale, c2, 0.48 * smoothstep(0.30, 0.82, 0.55 * n2 + 0.45 * n3));
    pale = mix(pale, c0, 0.24 * smoothstep(0.50, 0.90, dens));
    return vec4(inked(pale, d), cover * fade * (soft > 0.5 ? 0.86 : 1.0));
  }
  if (p_band < 1.5) {
    // Denser pale contact rim and a fainter inner press ring, broken by worn gaps.
    float gapN = 0.5 + 0.30 * sin(ang * 5.0 + PLAY * 6.0) + 0.34 * (n2 - 0.5) + 0.20 * (n1 - 0.5);
    float gapE = 0.5 + 0.32 * sin(ang * 7.0 - PLAY * 8.0) + 0.30 * (n3 - 0.5);
    float halfW = 0.022 + 0.055 * p_rim;
    float rimD = abs(d + 0.085 + 0.040 * (n1 - 0.5)) - halfW;
    rimD = max(rimD, (0.37 - gapN) * 0.14);
    float echoD = abs(d + 0.215 + 0.030 * (n2 - 0.5)) - halfW * 0.30;
    echoD = max(echoD, (0.43 - gapE) * 0.14);
    rimD = min(rimD, echoD);
    float rdens = clamp(0.55 + 0.62 * (n2 - 0.5) + 0.52 * (n3 - 0.5) + 0.28 * (n1 - 0.5), 0.0, 1.0);
    float rero = p_loss * 1.16 - 0.14;
    float ralive = soft > 0.5 ? smoothstep(rero - 0.11, rero + 0.11, rdens) : step(rero, rdens);
    float cover = fillw(rimD, 0.18) * ralive;
    float fade = soft > 0.5 ? 1.0 - 0.85 * smoothstep(0.55, 1.04, p_loss) : 1.0;
    vec3 pale = mix(c0, c1, 0.48);
    pale = mix(pale, c2, 0.30 * smoothstep(0.40, 0.82, n3));
    return vec4(pale, cover * fade * (soft > 0.5 ? 0.92 : 1.0));
  }
  // Powder speckles across the mark, thinning out as it fades.
  float spot = vnoise(uv * 15.0 + vec2(PLAY * 17.0, 3.7)) * 0.58 + vnoise(uv * 33.0 - PLAY * 11.0) * 0.42;
  float cut = 0.84 - 0.34 * p_powder + 0.44 * p_loss;
  float sdist = (cut - spot) * 0.32;
  sdist = max(sdist, d + 0.015);
  float cover = fillw(sdist, 0.18);
  float fade = soft > 0.5 ? 1.0 - 0.82 * smoothstep(0.45, 1.02, p_loss) : 1.0;
  vec3 pale = mix(c0, c1, 0.32);
  pale = mix(pale, c2, 0.22 * smoothstep(0.45, 0.85, n3));
  return vec4(pale, cover * fade);
}`,
});
