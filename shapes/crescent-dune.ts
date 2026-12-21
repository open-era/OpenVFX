import { defineShape } from '../core/define.ts';

// Shapes for a crescent dune drifting forward: the barchan crescent lying on the ground, the contact shadow and
// twin horn tracks it leaves on the sand, and the rounded heap used as the flat fallback of the 3D dome meshes.

export const crescentDune = defineShape({
  name: 'crescent-dune',
  about: 'A barchan crescent dune on the ground, opening forward: a sunlit rippled windward face sweeping up to a bright crest, a steep shaded slip face hollowed out ahead and two horn tips projecting forward.',
  params: { base: 0.32, rad: 0.82, cut: 0.88, push: 0.82, ripple: 1, crest: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float ph = p_phase * 6.2831853;
  vec2 cA = vec2(p_base, 0.0);
  vec2 cB = vec2(p_push, 0.0);
  // Inside the outer windward back circle, outside the forward hollow circle: a crescent open to +x.
  float dA = length(uv - cA) - p_rad;
  float dB = length(uv - cB) - p_cut;
  float d = max(dA, -dB);
  // 0 at the outer windward foot, 1 at the inner slip foot.
  float s = clamp(-dA / max(-dA + max(dB, 0.0), 1e-4), 0.0, 1.0);
  float crestAt = 0.66 + 0.035 * sin(uv.x * 5.0 + uv.y * 4.0 + ph);
  // Windward face: sunlit from the foot up to the crest, combed by curved sand ripples.
  float ang = atan(uv.y - cA.y, uv.x - cA.x);
  float rp = 0.5 + 0.5 * sin(dA * 24.0 + 1.3 * sin(ang * 6.0 + ph) + ph);
  float windward = smoothstep(crestAt - 0.12, crestAt, s);
  vec3 lit = mix(c0, c2, 0.16 + 0.30 * smoothstep(0.16, crestAt, s));
  lit = mix(lit, c0, 0.36 * p_ripple * (rp - 0.5) * 2.0 * smoothstep(0.05, 0.42, s));
  // Slip face: steep shaded inner slope falling from the crest into the hollow.
  vec3 slip = mix(c1, mix(c1, c0, 0.16), smoothstep(crestAt, 1.0, s));
  vec3 col = mix(lit, slip, windward);
  // A bright crest ridge between the two faces.
  float cr = (s - crestAt) / 0.055;
  float ridge = exp(-cr * cr);
  col = mix(col, c2, clamp(p_crest, 0.0, 1.5) * ridge * 0.6);
  // Taper the horns a little darker toward their tips.
  col *= 0.88 + 0.12 * smoothstep(0.0, 0.5, -d * 10.0);
  return vec4(inked(col, d), fill(d));
}`,
});

export const crescentShadow = defineShape({
  name: 'crescent-shadow',
  about: 'The soft dark contact shadow a crescent dune throws on the ground under and just ahead of itself, horn-shaped like the dune.',
  params: { base: 0.32, rad: 0.82, cut: 0.88, push: 0.82, soft: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float dA = length(uv - vec2(p_base, 0.0)) - (p_rad + 0.03);
  float dB = length(uv - vec2(p_push, 0.0)) - (p_cut * 1.02);
  float d = max(dA, -dB);
  float a = max(fillw(d, 1.2), EDGE * 0.5 * p_soft * halo(max(d, 0.0), 0.22));
  return vec4(mix(c1, c0, 0.18), a);
}`,
});

export const crescentTrail = defineShape({
  name: 'crescent-trail',
  about: 'Twin horn tracks and fine ripple arcs left on the sand behind a drifting crescent dune, narrowing to nothing at the tail.',
  params: { spread: 0.72, width: 0.11, ripple: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float ph = p_phase * 6.2831853;
  float x = uv.x;
  float wgt = smoothstep(-1.0, -0.25, x) * (1.0 - smoothstep(0.84, 1.0, x));
  float trackY = p_spread * (0.94 + 0.06 * smoothstep(-0.5, 1.0, x));
  float wob = 0.04 * sin(x * 5.0 + ph);
  float w = max(0.015, p_width * (0.5 + 0.5 * wgt));
  float dL = abs(uv.y - trackY - wob) - w;
  float dR = abs(uv.y + trackY + wob) - w;
  float dTrack = min(dL, dR);
  // Ripple arcs fill the strip between the two horn tracks.
  float between = smoothstep(trackY + 0.12, trackY - 0.08, abs(uv.y));
  float wave = sin((x * 10.0 + abs(uv.y) * 3.4 + ph) * 3.14159265);
  float dArc = abs(wave) * 0.075 * p_ripple - 0.034 * wgt;
  float tail = 1.0 - wgt;
  float dT = dTrack + tail * 0.30;
  float dA = dArc + tail * 0.09;
  float a = max(fill(dT), fill(dA) * between);
  // The inner flank of each ridge falls into shade; the arcs catch the accent colour.
  float inner = clamp((abs(uv.y) - (trackY - w)) / (2.0 * w + 1e-4), 0.0, 1.0);
  vec3 col = mix(c1, c0, inner);
  float isArc = step(dA, dT) * between;
  col = mix(col, c2, 0.55 * isArc);
  return vec4(col, a);
}`,
});

export const crescentMound = defineShape({
  name: 'crescent-mound',
  about: 'A rounded heap of the dune seen from above: a bright windward side lit from the left, a creased crest and a shaded slip face tumbling to the right.',
  params: { phase: 0, lit: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float ph = p_phase * 6.2831853;
  float h = (uv.y + 1.0) * 0.5;
  float rr = pow(pow(abs(uv.x) * 0.96, 2.4) + pow(max(h, 0.0), 2.4), 0.4167);
  float lump = 0.035 * sin(uv.x * 5.0 + ph) * (1.0 - h) + 0.020 * sin(uv.x * 8.0 - ph * 1.3) * (1.0 - h * 0.6);
  float d = max(rr - 0.94 - lump, (-0.955 - uv.y) * 3.0);
  float light = clamp(0.58 - 0.52 * uv.x + 0.40 * h, 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.26, 0.86, light));
  // A bright crest running just left of the peak.
  float crest = 1.0 - smoothstep(0.0, 0.28, abs(uv.x + 0.14 + 0.08 * (1.0 - h)));
  col = mix(col, c2, crest * 0.22 * smoothstep(0.1, 0.55, h));
  // Steep shaded lee toward the right edge.
  col = mix(col, c1, smoothstep(0.1, 0.75, uv.x) * 0.55);
  // Fine ripples on the windward slope.
  float rip = 0.5 + 0.5 * sin(uv.x * 14.0 + h * 5.0 + ph);
  col *= 0.92 + 0.10 * rip * (1.0 - smoothstep(0.02, 0.55, uv.x)) * p_lit;
  return vec4(inked(col, d), fill(d));
}`,
});
