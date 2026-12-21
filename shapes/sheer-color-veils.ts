import { defineShape } from '../core/define.ts';

/** One hanging panel, in cloth coordinates from the gathered edge down to the fluted hem. */
export const sheerVeil = defineShape({
  name: 'sheer-color-veil',
  about: 'A translucent pleated veil with a travelling dye gradient and rolled edges.',
  params: {
    side: 0, phase: 0, drift: 0, dye: 0, breadth: 0.4, offset: 0.32, sway: 0.13,
    pleats: 4, curl: 0.07, weight: 0.45, trim: 0.012, flat: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float s = p_side;
  float top = 0.82 - 0.075 * abs(s) + 0.035 * s;
  float v = clamp((top - uv.y) / 1.52, 0.0, 1.12);
  float wave = p_phase + 4.8 * v - p_drift;
  float bend = sin(wave) + 0.26 * sin(2.0 * wave + 0.8);
  float center = s * p_offset * (1.0 - 0.55 * v) + p_sway * v * bend;
  float halfSpan = p_breadth * (0.68 + 0.32 * v + 0.08 * sin(wave + 1.8));
  float x = (uv.x - center) / halfSpan;
  float bias = 0.42 * sin(3.4 * x + 1.3 * v + p_phase) + 0.58 * v * sin(wave + 2.0 * x);
  float fold = p_pleats * 3.141593 * x + p_phase + bias;
  float crest = 0.5 + 0.5 * cos(fold);
  float shine = pow(crest, 5.0);
  // Sample the shape of the hem at the foot, not at each fragment's height.
  // Otherwise a gust can fold a trough back on itself and turn it into a spike.
  float foot = p_phase + 4.8 * (0.89 + 0.14 * abs(s) - 0.08 * s) - p_drift;
  float hemX = (uv.x - 0.45 * s * p_offset - p_sway * (sin(foot) + 0.26 * sin(2.0 * foot + 0.8))) / p_breadth;
  float scallop = sin(p_pleats * 3.141593 * hemX + p_phase + 0.7);
  float toe = -0.51 - 0.21 * abs(s) + 0.085 * s + 0.14 * x * x + 0.105 * x * cos(p_phase)
            + p_curl * (0.5 * scallop + 0.65 * sin(foot + 2.2 * hemX));
  float head = top - 0.05 * (1.0 - x * x) + 0.018 * cos(fold);
  float edge = (abs(x) - 1.0) * halfSpan;
  float end = max(uv.y - head, toe - uv.y);
  float d = max(edge, end);
  float seam = 1.0 - smoothstep(0.25 * p_trim, p_trim * 1.55, -d);
  float thread = stroke(end + 2.7 * p_trim, p_trim * 0.45);
  float band = 0.5 + 0.5 * sin(4.8 * v + 1.6 * x + 0.65 * cos(fold) - p_dye + p_phase);
  vec3 dye = mix(c0, c1, smoothstep(0.08, 0.92, band));
  vec3 silk = mix(dye, c2, 0.14 * crest + 0.46 * shine);
  silk *= 0.76 + 0.24 * crest;
  float border = max(seam, thread * 0.64);
  silk = mix(silk, c2, 0.72 * border);
  float gauze = p_weight * (0.52 + 0.5 * crest + 0.48 * shine);
  float coverage = min(0.93, gauze + 0.54 * border);
  float silhouette = d;
  if (p_flat > 0.5) {
    // Open the valleys of the pleats to let the back colours show through solid paint.
    float openness = (0.2 - 0.24 * p_weight) * (1.0 - abs(s)) + 0.035 * s;
    float slit = (openness - crest) * halfSpan / p_pleats;
    if (s > -0.5) {
      d = max(d, min(slit, min(-d - 3.0 * p_trim, 0.07 - 0.22 * abs(v - 0.48))));
    }
    coverage = 1.0;
  }
  return vec4(inked(silk, silhouette * 3.5), fillw(d, 0.09) * coverage);
}`,
});
