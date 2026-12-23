import { defineShape } from '../core/define.ts';

// One shared geometry for the coat, the sunlit fur and the glints it catches, so the light always lines up with
// the strands it falls across. Coordinates are the layer's own uv (-1..1); the body silhouette sits inside it.
export const sunFur = defineShape({
  name: 'sliding-sun-fur',
  about: 'A pelt of combed fur locks with a warm patch of sunlight sliding across it: shaded coat, sunlit strands and glints on the lit crests.',
  params: {
    pass: 0, locks: 18, slant: 0.26, seed: 0, phase: 0, slideX: 0.5, slideY: 0.1,
    patchW: 0.36, patchH: 0.5, patchY: 0, salt: 0, dapple: 0.4, halo: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  // Flat themes (toon, pixel and generated flat styles) get crisp edges and no soft alpha.
  float softT = step(0.2, EDGE);
  // Silhouette: rounded, slightly domed patch of coat with a ragged, furry border.
  float rag = vnoise(vec2(uv.x * 6.5 + p_salt * 13.0, uv.y * 3.0 + p_phase));
  float rag2 = vnoise(vec2(uv.x * 18.0 - p_salt * 4.0, uv.y * 7.5));
  vec2 relB = abs(uv) - (vec2(0.82, 0.78) - vec2(0.34));
  float edge = length(max(relB, 0.0)) + min(max(relB.x, relB.y), 0.0) - 0.34;
  edge += 0.055 * (rag - 0.5) + 0.022 * (rag2 - 0.5) - 0.01 * uv.x * uv.x;
  // Combed locks: wavy flow, each lock with its own bend, width, length and shade; pairs share a clump.
  float flow = uv.x + p_slant * uv.y + 0.055 * sin(2.7 * uv.y + p_phase) + 0.02 * sin(6.1 * uv.y + p_seed * 6.0);
  float g = (flow * 0.5 + 0.5) * p_locks + p_seed;
  float row = floor(g);
  float h0 = hash21(vec2(row, p_seed * 17.0 + 3.0));
  float hc = hash21(vec2(floor(row * 0.5), p_seed * 5.0 + 1.0));
  float h = mix(h0, hc, 0.35);
  float lane = fract(g) - 0.5 + 0.095 * sin(uv.y * 4.6 + h * 6.2831853 + p_seed * 5.0) * (0.35 + 0.65 * h);
  float prof = 1.0 - smoothstep(0.15 + 0.20 * h, 0.50, abs(lane));
  // Each lock tapers to its own tip near the bottom, so the coat ends in ragged layers of strands.
  float yEnd = -0.56 - 0.34 * h + 0.05 * sin(uv.x * 5.0 + p_phase);
  prof *= 0.12 + 0.88 * smoothstep(yEnd - 0.12, yEnd + 0.20, uv.y);
  float fine = 1.0 - smoothstep(0.008, 0.034, PIXEL);
  float fibre = sin(g * 37.0 + 3.0 * sin(uv.y * 5.0 + h * 6.3 + p_phase) + h * 29.0);
  float nap = 0.5 + 0.5 * fibre * fine;
  // Long guard strands hang past the lower edge.
  float droop = (1.0 - smoothstep(-0.76, -0.32, uv.y));
  edge -= 0.07 * droop * prof * (0.35 + 0.65 * h);
  // The sun patch: a noise-warped, dappled oval sliding across the coat.
  float ang = 6.2831853 * U + p_phase;
  vec2 pc = vec2(p_slideX * sin(ang), p_patchY + p_slideY * cos(ang * 1.3 + 0.7));
  vec2 rel = (uv - pc) / vec2(max(p_patchW, 0.05), max(p_patchH, 0.05));
  rel = rot2(0.24 * sin(ang * 0.5 + p_seed * 7.0)) * rel;
  float r = length(rel);
  vec2 ns = uv * vec2(3.6, 4.4) + vec2(p_salt * 6.1, p_seed * 4.3);
  float wob = (vnoise(ns) - 0.5) + 0.55 * (vnoise(ns * 2.3 + 5.0) - 0.5);
  float rimR = 0.88 + 0.38 * p_dapple * wob;
  float pv = rimR - r + 0.035 * sin(ang * 2.0 + r * 3.0);
  // Dark leaf-shadow holes inside the patch.
  float hole = smoothstep(0.58, 0.86, vnoise(ns * 1.7 + vec2(2.0, 7.0)));
  pv -= p_dapple * 0.55 * hole;
  // Light field: crisp in flat themes, feathered in soft ones.
  float pen = mix(0.10, 0.40 + 0.42 * p_halo, softT);
  float light = smoothstep(0.0, pen, pv);

  if (p_pass < 0.5) {
    // Coat: shaded fur, only faintly warmed near the passing sun.
    float ambient = 0.55 + 0.45 * smoothstep(-0.85, 0.85, uv.y);
    float shade = 0.10 + 0.62 * prof + 0.14 * nap + 0.16 * ambient + 0.10 * (h - 0.5);
    shade += light * (0.12 + 0.14 * prof);
    vec3 base = mix(c0 * 0.66, c1, clamp(shade * 0.82, 0.0, 1.0));
    base = mix(base, c0 * 0.38, (1.0 - prof) * 0.60);
    base = mix(base, c2, 0.22 * smoothstep(0.62, 1.0, prof) * ambient * (0.45 + 0.55 * nap));
    return vec4(inked(base, edge), fillw(edge, 0.2));
  }
  if (p_pass < 1.5) {
    // Sunlit strands: the sliding light and the fur it falls across, painted together.
    float body = smoothstep(0.12, 0.86, prof);
    float ridge = smoothstep(0.60, 1.0, prof) * (0.45 + 0.55 * nap);
    vec3 base = mix(c0 * 0.74, c0, 0.25 + 0.75 * body);
    vec3 lit = mix(base, c1, 0.05 + 0.24 * body);
    lit = mix(lit, c2, 0.36 * ridge + 0.14 * smoothstep(0.60, 1.06, pv) * body);
    lit = mix(lit * 0.72, lit, 0.35 + 0.65 * prof);
    float a;
    if (softT > 0.5) {
      a = smoothstep(-0.30 * p_halo, 0.14, pv);
      a *= 1.0 - smoothstep(-0.018, 0.012, edge);
    } else {
      a = fillw(-pv * min(p_patchW, p_patchH) * 1.2, 0.22) * fillw(edge, 0.22);
    }
    return vec4(lit, a);
  }
  // Glints: sparse star points where lit hair crests catch the sun.
  vec2 cell = uv / vec2(0.155, 0.145) + vec2(p_seed * 5.0, p_phase * 1.7);
  vec2 ci = floor(cell);
  vec2 cf = fract(cell) - 0.5;
  float gh = hash21(ci + vec2(p_seed * 29.0, 11.0));
  float gh2 = hash21(ci * 1.7 + vec2(7.0, p_seed * 13.0));
  vec2 jit = (vec2(gh2, fract(gh2 * 7.31)) - 0.5) * 0.55;
  float dist = length((cf - jit) * vec2(0.155, 0.145));
  float tw = 0.5 + 0.5 * sin(6.2831853 * U * 2.0 + gh * 23.0 + p_phase);
  float rad = max(0.032, PIXEL * 1.25);
  float cov = softT > 0.5 ? 1.0 - smoothstep(rad * 0.25, rad, dist) : fillw(dist - rad, 0.16);
  float spot = cov * step(0.62, gh) * smoothstep(0.12, 0.45, pv) * smoothstep(0.25, 0.7, prof);
  spot *= fillw(edge, 0.18);
  if (softT > 0.5) spot *= 0.45 + 0.55 * tw;
  float coreMix = softT > 0.5 ? 1.0 : 0.55 + 0.45 * tw;
  vec3 gc = mix(c1, c0, 0.3 + 0.7 * cov * coreMix);
  return vec4(gc, spot);
}`,
});
