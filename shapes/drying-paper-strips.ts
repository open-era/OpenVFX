import { defineShape } from '../core/define.ts';

// One strip in paper coordinates. All three passes share the torn perimeter and moisture field.
export const pastedStrip = defineShape({
  name: 'pasted-strip',
  about: 'Deckled paper with a receding film of paste and short pulp strands in its dry surface.',
  params: { pass: 0, grain: 1, roughness: 1, dry: 0, gloss: 1, seed: 0, pigment: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float s = p_seed;
  q.y += 0.04 * sin(q.x * 5.0 + s) + 0.028 * sin(q.x * 11.0 - s);
  vec2 v = q * vec2(4.0, 1.0) + vec2(s, s * 0.37);
  float pulp = vnoise(v * vec2(4.5, 19.0));
  float tooth = vnoise(v * vec2(15.0, 8.0)) - 0.5;
  float end = abs(q.x + 0.029 * q.y * sin(s)) - 0.884;
  end += p_roughness * (0.082 * tooth + 0.044 * (pulp - 0.5));
  float side = abs(q.y) - 0.77 + p_roughness * (0.045 * tooth + 0.078 * (pulp - 0.5));
  float d = max(4.0 * end, side);
  float paper = fillw(d, 0.29);
  float pooling = vnoise(v * 1.37) * 0.68 + vnoise(v * 3.9) * 0.32;
  // Both torn ends wick first. Uneven pools of paste survive longest down the spine.
  float damp = 0.32 + 0.56 * pooling - 0.30 * pow(abs(q.x), 3.0) - 0.33 * q.y * q.y;
  float dried = smoothstep(damp - 0.16, damp + 0.16, p_dry + 0.09 * (pulp - 0.5));
  float margin = 1.0 - smoothstep(0.0, 0.10, -d);
  if (p_pass < 0.5) {
    vec3 wet = mix(c1, c0, 0.24 + 0.54 * pooling + 0.15 * tooth);
    // A light backdrop can give the core a darker tone than the wet stock.
    // Scatter the paper's own pigment through the dry pulp instead of inverting the wick.
    float bright = smoothstep(-0.03, 0.15, dot(c2 - c0, vec3(0.333)));
    vec3 scatter = sqrt(mix(c0, c2, 0.24 + 0.54 * bright));
    float peak = max(scatter.r, max(scatter.g, scatter.b));
    vec3 dry = mix(scatter, vec3(peak), (1.0 - bright) * 0.70 + 0.10 * pulp);
    dry = mix(dry, c0, p_pigment) * (0.91 + 0.09 * pulp);
    vec3 tint = mix(wet, dry, dried);
    tint = mix(tint, c1, 0.43 * smoothstep(0.48, 0.80, q.y) + 0.16 * margin);
    tint = mix(tint, c2, 0.6 * margin * step(q.y, 0.0));
    float opacity = EDGE > 0.2 ? mix(0.54 + 0.15 * pooling, 1.0, dried) : 1.0;
    return vec4(inked(tint, d * 0.78), paper * opacity);
  }
  if (p_pass < 1.5) {
    float ridge = q.y + 0.42 + 0.13 * sin(q.x * 6.0 + s) + 0.19 * (pooling - 0.5);
    float sheen = max(0.11 * p_gloss - abs(ridge), 0.052 * p_gloss - abs(ridge - 0.28));
    float wet = min(sheen, min(0.62 - pulp, 0.51 - dried));
    float mask = fillw(max(d + 0.055, -wet), 0.07);
    vec3 gleam = mix(c1, c0, smoothstep(-0.22, 0.12, dot(c0 - c1, vec3(0.333))));
    return vec4(mix(gleam, vec3(max(gleam.r, max(gleam.g, gleam.b))), 0.45), mask);
  }
  // Broken, slightly crossed strands, not a scrolling texture.
  float spacing = PIXEL > 0.0 ? 0.52 : 1.0;
  vec2 cell = vec2(v.x * 2.8, (v.y + 0.07 * sin(3.7 * v.x)) * 9.0) * spacing;
  float h = hash21(floor(cell));
  vec2 strand = fract(cell) - 0.5;
  strand.y += (h - 0.5) * (0.47 + 0.87 * strand.x);
  float thread = abs(strand.y) + 0.60 * abs(strand.x) - 0.24 * p_grain;
  float show = min(dried - 0.28, h - (PIXEL > 0.0 ? 0.62 : 0.27));
  float fibers = fillw(max(d + 0.045, max(thread * 0.13, -show)), 0.055);
  return vec4(mix(c0, c1, step(0.72, h) * 0.52), fibers);
}`,
});
