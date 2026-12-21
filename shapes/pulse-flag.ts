// Shapes for the pulsing red flag over stubble: the waving signal cloth and the stubble clump used as the
// 2D fallback for the 3D stubble field.
import { defineShape } from '../core/define.ts';

/** The signal flag: anchored cloth with a swallowtail cut, cloth folds and a round emblem that flares on each pulse. */
export const pulseFlag = defineShape({
  name: 'pulse-flag',
  about: 'A waving swallowtail flag pinned at its hoist, with cloth folds and a round emblem that brightens on the pulse.',
  params: { wave: 0.6, phase: 0, billow: 0, cut: 0.24, emblem: 1, folds: 5.2, span: 1.18, tall: 1.62 },
  glsl: `vec4 shape(vec2 uv) {
  // Cloth space: cx runs from the hoist (-1) to the fly (+1); cy is the cloth's height.
  float cx = uv.x * p_span;
  float t = clamp(cx * 0.5 + 0.5, 0.0, 1.0);
  float ph = p_phase * 6.2831853;
  float pin = 0.14 + 0.86 * smoothstep(0.0, 0.9, t);
  float w1 = sin(t * p_folds - ph + p_billow * 1.5);
  float w2 = sin(t * p_folds * 1.73 - ph * 1.35 + 1.1);
  float cy = uv.y * p_tall - p_wave * pin * 0.22 * (w1 * 0.86 + w2 * 0.28);
  float fold = 0.5 + 0.5 * w1;
  float crease = 0.5 + 0.5 * w2;
  vec3 col = mix(c0, c1, 0.16 + 0.66 * fold);
  col = mix(col, c2, 0.16 * crease * (1.0 - fold));
  // Swallowtail notch cut into the fly edge.
  float notch = p_cut * (1.0 - clamp(abs(cy), 0.0, 1.0));
  float d = max(max(abs(cx) - 1.0, abs(cy) - 1.0), cx - 1.0 + notch);
  // Round emblem with a bar across it, kept round in world units.
  float ax = (SIZE.x / p_span) / max(SIZE.y / p_tall, 1e-4);
  vec2 e = vec2((cx - 0.08) * ax, cy);
  float er = length(e);
  float ringD = abs(er - 0.34 * p_emblem) - 0.09 * p_emblem;
  float barD = max(abs(e.x) - 0.46 * p_emblem, abs(e.y) - 0.085 * p_emblem);
  float em = fillw(min(ringD, barD), 0.35);
  vec3 ecol = mix(c2, c1, 0.12 + 0.22 * fold + 0.18 * p_billow);
  col = mix(col, ecol, em);
  col = mix(col, c2, 0.32 * p_billow * fold * fold);
  return vec4(inked(col, d), fill(d));
}`,
});

/** A low clump of cut straw stalks: the flat fallback for the 3D stubble field. */
export const stubblePatch = defineShape({
  name: 'stubble-patch',
  about: 'A low patch of short cut straw stalks for the flat view of the stubble field.',
  params: { stalks: 5, span: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float ux = (uv.x * p_span + 1.0) * 0.5;
  float col = floor(ux * p_stalks);
  float lx = fract(ux * p_stalks) - 0.5;
  float hgt = 0.34 + 0.34 * abs(sin(col * 1.7 + 0.6));
  float lean = 0.16 * sin(col * 2.3 + 1.0);
  float y = uv.y + 0.3;
  float rise = clamp(y / hgt, 0.0, 1.0);
  float xw = 0.14 * (1.0 - rise) + 0.03;
  float stalkD = max(max(abs(lx - lean * y) - xw, -y), y - hgt);
  float moundD = length((uv - vec2(0.0, -0.42)) * vec2(0.85, 2.6)) - 0.68;
  float d = min(stalkD, moundD);
  vec3 colc = mix(c1, c0, smoothstep(-0.3, 0.4, uv.y));
  colc = mix(colc, c2, 0.25 * smoothstep(0.2, 0.6, uv.y));
  return vec4(inked(colc, d), fill(d));
}`,
});
