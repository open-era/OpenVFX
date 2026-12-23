import { defineShape } from '../core/define.ts';

/** A round wet brass drain grate lying flat on the floor: a brass collar, dark water in the mouth and slats across it. */
export const drainGrate = defineShape({
  name: 'drain-grate',
  about: 'A circular brass drain grate with slatted bars across a dark wet opening and a steady sheen on its collar.',
  params: { twist: 0.38, sheen: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float cs = cos(p_twist);
  float sn = sin(p_twist);
  vec2 q = vec2(uv.x * cs - uv.y * sn, uv.x * sn + uv.y * cs);
  // Outer brass collar ring, shaded from the inner shade to the bright outer lip.
  float dFrame = max(r - 0.86, 0.58 - r);
  float rt = clamp((r - 0.58) / 0.28, 0.0, 1.0);
  vec3 brass = mix(c1, c0, smoothstep(0.0, 0.34, rt));
  brass = mix(brass, c2, smoothstep(0.70, 1.0, rt) * 0.8);
  // Steady wet sheen along one side of the collar; it never pulses with the beat.
  float wetArc = pow(max(0.0, 1.0 - abs(ang - 0.85) / 1.08), 4.0);
  float wetBand = smoothstep(0.60, 0.72, r) * (1.0 - smoothstep(0.80, 0.86, r));
  brass = mix(brass, c2, wetArc * wetBand * p_sheen);
  // Dark wet mouth and the brass bars thrown across it.
  float bdist = abs(fract(q.x / 0.26 + 0.5) - 0.5) * 0.26;
  float dBar = max(bdist - 0.045, r - 0.585);
  float back = smoothstep(0.0, 0.045, bdist);
  vec3 barCol = mix(c2, c0, clamp(back * 1.5, 0.0, 1.0));
  barCol = mix(barCol, c1, smoothstep(0.65, 1.0, back) * 0.7);
  float aBar = fillw(dBar, 0.22);
  vec3 wellCol = mix(c1, c0, 0.2 * (1.0 - smoothstep(0.0, 0.58, r)));
  float glint = (1.0 - smoothstep(0.0, 0.035, abs(q.y + q.x * 0.22 - 0.1))) * (1.0 - smoothstep(0.2, 0.58, r));
  wellCol = mix(wellCol, c2, glint * p_sheen * 0.55);
  vec3 innerCol = mix(wellCol, barCol, aBar);
  float innerA = max(fillw(r - 0.582, 0.3), aBar);
  vec4 fr = vec4(inked(brass, dFrame), fill(dFrame));
  float outA = fr.a + innerA * (1.0 - fr.a);
  vec3 outC = outA > 1e-4 ? (fr.rgb * fr.a + innerCol * innerA * (1.0 - fr.a)) / outA : fr.rgb;
  return vec4(outC, outA);
}`,
});

/** A trembling vibration ring on the floor: an out-of-round main ring with a thinner inner echo. */
export const drainRing = defineShape({
  name: 'drain-ring',
  about: 'A ring that trembles slightly out of round, with a thin trailing echo ring inside it.',
  params: { radius: 0.7, width: 0.08, wobble: 0.6, phase: 0, echo: 0.6, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float w1 = sin(ang * 7.0 + p_phase);
  float w2 = sin(ang * 12.0 - p_phase * 1.7);
  float rr = r * (1.0 + p_wobble * 0.06 * (0.62 * w1 + 0.38 * w2));
  float d = abs(rr - p_radius);
  float aO = max(stroke(d, max(p_width * 0.5, 0.001)), EDGE * 0.55 * p_bloom * halo(d, p_width * 1.5 + 0.02));
  vec3 colO = mix(c0, c1, clamp((rr - p_radius) / max(p_width, 0.001) + 0.5, 0.0, 1.0));
  float dE = abs(rr - p_radius * 0.64);
  float aE = stroke(dE, max(p_width * 0.17, 0.001)) * p_echo;
  vec3 colE = mix(c0, c2, 0.55);
  vec4 m = vec4(colO, aO);
  vec4 e = vec4(colE, aE * (1.0 - aO));
  float outA = m.a + e.a;
  vec3 outC = outA > 1e-4 ? (m.rgb * m.a + e.rgb * e.a) / outA : colO;
  return vec4(outC, outA);
}`,
});

/** A steady damp film spreading on the floor around the drain, with broken wet sheen arcs. */
export const drainWet = defineShape({
  name: 'drain-wet',
  about: 'A damp ring of water on the floor around a drain with static arcs of reflected sheen.',
  params: { inner: 0.58, outer: 0.95, phase: 0, sheen: 0.6, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float d = max(r - p_outer, p_inner - r);
  float a = max(fillw(d, 0.55), EDGE * 0.45 * p_bloom * halo(max(d, 0.0), 0.1));
  float t = clamp((r - p_inner) / max(p_outer - p_inner, 0.001), 0.0, 1.0);
  vec3 col = mix(c1, c0, 0.18 + 0.62 * t);
  float arcA = pow(0.5 + 0.5 * sin(ang * 3.0 + p_phase), 3.0) * (0.3 + 0.7 * smoothstep(0.1, 0.85, t));
  float arcB = pow(0.5 + 0.5 * sin(ang * 5.0 - p_phase * 1.3 + 0.7), 4.0) * (1.0 - smoothstep(0.1, 0.55, t));
  col = mix(col, c2, clamp(p_sheen * (arcA * 0.45 + arcB * 0.5), 0.0, 0.75));
  return vec4(col, a);
}`,
});
