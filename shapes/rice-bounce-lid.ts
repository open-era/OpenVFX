import { defineShape } from '../core/define.ts';

// The glass lid, the enamel pot and the heap of rice share one square frame (uv -1..1) so the effect can line each
// grain's bounce up with the dome's underside. All three draw inside 0.94 of the quad, clear of its border.

/** A clear domed pot lid with a rolled rim, a glass knob and a sheen sweeping across it. */
export const glassPotLid = defineShape({
  name: 'glass-pot-lid',
  about: 'A clear domed pot lid: a curved glass shell, rolled rim flange, knob on top and a travelling sheen.',
  params: { span: 0.86, base: -0.3, top: 0.32, thick: 0.085, rimY: -0.335, rimR: 0.052, knobY: 0.53, knobR: 0.112, sheen: -1.4, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float ax = abs(x);
  float ux = x / p_span;
  float h = p_top - (p_top - p_base) * ux * ux;
  float o = h + p_thick;
  float solid = p_flat > 0.5 ? 1.0 : 0.0;

  // Air under the dome: a faint glass tint in soft styles, nothing in flat ones.
  float dAir = max(max(ax - p_span, p_rimY - y), y - h);
  float air = fillw(dAir, 0.18);
  float tint = 0.13 + 0.12 * clamp(1.0 - ax / p_span, 0.0, 1.0);
  vec3 col = mix(c0, c1, clamp(0.20 + 0.80 * (y - p_rimY) / max(p_top - p_rimY, 0.01), 0.0, 1.0));
  float alpha = air * (1.0 - solid) * tint;

  // The thickness of the glass along the dome and the sheen crossing it.
  float sw = (x - p_sheen) * 0.94 + (y - 0.05) * 0.34;
  float dShell = max(max(ax - p_span, h - y), y - o);
  float shell = fillw(dShell, 0.28);
  vec3 shellCol = mix(c0, c1, clamp((y - h) / max(p_thick, 0.001), 0.0, 1.0));
  shellCol = mix(shellCol, c1, 0.85 * stroke(max(abs(sw), dShell), 0.034));
  col = mix(col, shellCol, shell);
  alpha = max(alpha, shell);

  // Bright outer edge and a thinner inner edge of the dome.
  float outer = stroke(max(abs(y - o), ax - p_span), 0.022);
  col = mix(col, c1, outer);
  alpha = max(alpha, outer);
  float under = stroke(max(abs(y - h), ax - p_span), 0.013);
  col = mix(col, c0, under);
  alpha = max(alpha, under);

  // Broad glass reflections and the moving sheen in the air under the dome.
  float refl = max(
    stroke(max(abs(y - (h - 0.050)), max(-0.68 - x, x + 0.30)), 0.026),
    stroke(max(abs(y - (h - 0.050)), max(0.34 - x, x - 0.54)), 0.018));
  refl = max(refl, stroke(max(abs(y - (h - 0.036)), max(-0.24 - x, x - 0.02)), 0.014));
  col = mix(col, c1, 0.92 * refl);
  alpha = max(alpha, refl * (0.80 + 0.20 * solid));
  float inSheen = stroke(max(abs(sw), dAir), 0.024);
  col = mix(col, c1, 0.80 * inSheen);
  alpha = max(alpha, inSheen * (0.65 + 0.35 * solid));

  // Rolled rim flange that rests on the pot, with a shaded lower band.
  float dRim = length(vec2(max(ax - p_span - 0.03, 0.0), y - p_rimY)) - p_rimR;
  float rim = fillw(dRim, 0.24);
  vec3 rimCol = mix(c0, c1, clamp(0.35 + 0.75 * (y - p_rimY) / max(2.0 * p_rimR, 0.001), 0.0, 1.0));
  float dRimHi = length(vec2(max(ax - (p_span + 0.01) * 0.9, 0.0), y - (p_rimY + p_rimR * 0.45))) - 0.010;
  rimCol = mix(rimCol, c1, stroke(max(dRimHi, dRim), 0.012));
  rimCol = inked(rimCol, dRim);
  col = mix(col, rimCol, rim);
  alpha = max(alpha, rim);
  float dShade = length(vec2(max(ax - p_span - 0.01, 0.0), y - (p_rimY - p_rimR * 0.55))) - 0.009;
  col = mix(col, c2, stroke(max(dShade, dRim), 0.014) * rim);

  // Stem and glass knob on top.
  float stemTop = p_knobY - p_knobR * 0.55;
  float stemD = length(vec2(x, max(abs(y - (o + stemTop) * 0.5) - (stemTop - o) * 0.5, 0.0))) - 0.058;
  float knobD = length(vec2(x, y - p_knobY)) - p_knobR;
  float dKnob = min(stemD, knobD);
  float knobA = fillw(dKnob, 0.22);
  vec3 kc = mix(c0, c1, smoothstep(-p_knobR * 0.9, p_knobR * 0.65, y - p_knobY));
  kc = mix(kc, c1, fillw(length(vec2(x + p_knobR * 0.36, y - (p_knobY + p_knobR * 0.30))) - p_knobR * 0.28, 0.07));
  kc = mix(kc, mix(c0, c1, 0.45), fillw(stemD, 0.1) * (1.0 - fillw(knobD, 0.1)));
  kc = inked(kc, dKnob);
  col = mix(col, kc, knobA);
  alpha = max(alpha, knobA);
  return vec4(col, clamp(alpha, 0.0, 1.0));
}`,
});

/** An enamel pot seen from the side: a rounded bowl under a rolled lip, with a curved highlight. */
export const ricePot = defineShape({
  name: 'rice-pot',
  about: 'A rounded enamel pot in side view with a rolled rim lip and a soft highlight down the left wall.',
  params: { span: 0.86, rimY: -0.4, rimR: 0.052, rimHalf: 0.84, depth: 0.46 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float ax = abs(x);

  // Bowl: the lower half of an ellipse hanging from the rim line.
  vec2 q = vec2(x / p_rimHalf, (y - p_rimY) / p_depth);
  float bowlD = (length(q) - 1.0) * min(p_rimHalf, p_depth);
  bowlD = max(bowlD, y - p_rimY);
  // Rolled lip crossing the top of the bowl.
  float dRim = length(vec2(max(ax - p_span - 0.02, 0.0), y - p_rimY)) - p_rimR;
  float dPot = min(bowlD, dRim);

  float t = clamp((p_rimY - y) / p_depth, 0.0, 1.0);
  vec3 col = mix(c0, c1, 0.28 + 0.64 * t);
  // Soft curved reflection down the left wall, and a second thin one on the right.
  float stripeL = max(abs(x + 0.48 + 0.20 * t * t) - 0.085, bowlD);
  float stripeR = max(abs(x - 0.55 - 0.10 * t) - 0.035, bowlD);
  col = mix(col, c2, 0.42 * fillw(stripeL, 0.11));
  col = mix(col, c2, 0.30 * fillw(stripeR, 0.08));
  col = mix(col, c1, 0.30 * smoothstep(0.52, 1.0, t));

  vec3 rimCol = mix(c1, c0, clamp(0.55 + 0.8 * (y - p_rimY) / max(2.0 * p_rimR, 0.001), 0.0, 1.0));
  float dHi = length(vec2(max(ax - p_span * 0.88, 0.0), y - (p_rimY + p_rimR * 0.45))) - 0.011;
  rimCol = mix(rimCol, c2, stroke(max(dHi, dRim), 0.012));
  col = mix(col, rimCol, fillw(dRim, 0.22));

  col = inked(col, dPot);
  return vec4(col, fillw(dPot, 0.22));
}`,
});

/** A heaped mound of cooked rice: a pale dome covered in small tilted grain ovals. */
export const riceHeap = defineShape({
  name: 'rice-heap',
  about: 'A heaped dome of rice with a bumpy profile and a texture of small tilted grain ovals.',
  params: { half: 0.8, baseY: -0.385, topY: -0.08, power: 0.72, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float ax = abs(x);
  float u = clamp(ax / p_half, 0.0, 1.0);
  float edge = p_baseY + (p_topY - p_baseY) * pow(max(0.0, 1.0 - u * u), p_power);
  float dHeap = max(max(y - edge, ax - p_half), (p_baseY - 0.10) - y);

  float up = clamp((y - p_baseY) / max(p_topY - p_baseY, 0.001), 0.0, 1.0);
  vec3 col = mix(c1, c0, 0.35 + 0.55 * up);
  col = mix(col, c2, 0.26 * (1.0 - up));

  // Grain texture: small tilted ovals in a jittered grid, some pale and some shaded.
  vec2 g = uv * 7.0;
  vec2 cell = floor(g);
  vec2 f = fract(g) - 0.5;
  float n1 = hash21(cell + p_seed * 0.17);
  float n2 = hash21(cell + 17.3 + p_seed * 0.31);
  float n3 = hash21(cell + 41.7);
  vec2 q = f - (vec2(n1, n2) - 0.5) * 0.55;
  float ca = cos(n3 * 3.14159);
  float sa = sin(n3 * 3.14159);
  q = vec2(q.x * ca + q.y * sa, -q.x * sa + q.y * ca);
  float grain = (length(q * vec2(1.0, 0.46)) - 0.26 - 0.07 * n2) / 7.0;
  float gm = fillw(grain, 0.08) * fillw(dHeap, 0.12);
  vec3 gcol = n1 > 0.54 ? c0 : (n1 < 0.24 ? c2 : c1);
  col = mix(col, gcol, gm * 0.72);

  col = inked(col, dHeap);
  return vec4(col, fillw(dHeap, 0.22));
}`,
});
