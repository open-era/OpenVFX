import { defineShape } from '../core/define.ts';

// A butterfly seen from above with its wings held half folded against the cold, shivering open and shut as
// `open` changes. Its forewings sweep up and out, its hindwings round down to a short tail, and two curled
// feelers rise from a small head. c0 is the wing root, c1 the veins, rim bands, eyespot and body, c2 the frosty
// wing tips, rim and spots.
export const huddleButterfly = defineShape({
  name: 'butterfly-huddle',
  about: 'A folded-wing butterfly seen from above, with scalloped wings and curled feelers that close up as open goes toward zero.',
  params: { open: 1 },
  glsl: `float wingLobe(vec2 p, vec2 c, vec2 r, float a) {
  vec2 q = rot2(a) * (p - c);
  float k0 = length(q / r);
  float k1 = length(q / (r * r));
  return k0 * (k0 - 1.0) / max(k1, 1e-4);
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y);
  float fold = max(p_open, 0.42);
  vec2 w = vec2(q.x / fold, q.y);

  float fore = wingLobe(w, vec2(0.48, 0.30), vec2(0.54, 0.29), 0.62);
  vec2 hc = w - vec2(0.35, -0.27);
  float hind = wingLobe(w, vec2(0.35, -0.27), vec2(0.39, 0.30), -0.34);
  hind += 0.024 * cos(20.0 * hc.y + 0.9) * smoothstep(-0.03, 0.24, hc.x);
  float tail = wingLobe(w, vec2(0.26, -0.56), vec2(0.07, 0.12), 0.28);
  float wing = min(min(fore, hind), tail);

  float abdomen = (length((q - vec2(0.0, -0.05)) / vec2(0.055, 0.29)) - 1.0) * 0.055;
  float thorax = length((q - vec2(0.0, 0.17)) * vec2(1.0, 0.92)) - 0.085;
  float head = length(q - vec2(0.0, 0.255)) - 0.062;
  float stalk = abs(q.x - (0.035 + 2.05 * (q.y - 0.29) * (q.y - 0.29))) - 0.016;
  float stalkMask = abs(q.y - 0.42) - 0.14;
  float antenna = max(stalk, stalkMask);
  float tip = length(q - vec2(0.215, 0.555)) - 0.025;
  float feeler = min(antenna, tip);
  float body = min(min(abdomen, thorax), head);
  float d = min(min(wing, body), feeler);

  vec3 paint = mix(c0, c1, clamp(smoothstep(0.06, 0.5, w.x) * 1.12 + 0.34 * (1.0 - smoothstep(-0.5, 0.25, w.y)), 0.0, 1.0));
  float vein1 = abs(w.y - (0.15 + 0.42 * w.x)) - 0.017;
  float vein2 = abs(w.y - (0.45 - 0.28 * w.x)) - 0.016;
  float veins = max(min(vein1, vein2), fore + 0.05);
  paint = mix(paint, c1, fillw(veins, 0.16));
  float eyeD = length(hc - vec2(0.13, -0.02));
  float eyeRing = abs(eyeD - 0.095) - 0.03;
  float eyeDisc = eyeD - 0.056;
  float eye = max(min(eyeRing, eyeDisc), hind + 0.045);
  paint = mix(paint, c1, fillw(eye, 0.14));
  paint = mix(paint, c2, fillw(max(eyeD - 0.026, hind + 0.045), 0.1));
  float rim = max(fillw(-fore - 0.062, 0.17), fillw(-hind - 0.052, 0.17));
  paint = mix(paint, c2, max(rim, fillw(-tail - 0.04, 0.14)));
  float dotD = length(w - vec2(0.66, 0.42)) - 0.04;
  paint = mix(paint, c2, fillw(max(dotD, fore + 0.05), 0.12));
  vec3 bodyPaint = mix(c1, c2, (1.0 - smoothstep(0.0, 0.05, abs(q.x))) * 0.3);
  paint = mix(paint, bodyPaint, fillw(body, 0.16));
  paint = mix(paint, c1, fillw(feeler, 0.1));
  paint = mix(paint, c2, fillw(length(q - vec2(0.215, 0.555)) - 0.032, 0.1));
  return vec4(inked(paint, d), fillw(d, 0.32));
}`,
});

// A flat patch of frost lying on the floor: a lobed crystalline bloom with six radial arms, inner rings,
// scattered twinkling ice grains and a pale frosted rim. c0 is the centre, c1 the inner frost, c2 the rings,
// arms, grains and rim. Its twinkle loops with U (whole turns per layer period).
export const frostBloom = defineShape({
  name: 'frost-bloom',
  about: 'A flat patch of frost on the ground: a lobed crystalline bloom with radial arms, inner rings and twinkling ice grains.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float edge = 0.52 + 0.05 * cos(4.0 * a + 0.4) + 0.036 * cos(7.0 * a - 1.1) + 0.022 * cos(11.0 * a + 2.1)
    + 0.014 * cos(17.0 * a - 0.6) + 0.008 * cos(25.0 * a + 1.3);
  float bloom = r - edge;
  float frond = abs(sin(3.0 * (a - 0.07) + 5.5 * r)) * r - 0.03 + 0.016 * smoothstep(0.3, 0.58, r);
  float frondBand = max(frond, max(r - 0.56, 0.0));
  float twig = abs(sin(6.0 * (a - 0.07) - 4.0 * r + 1.3)) * r - 0.022;
  float twigBand = max(twig, max(r - 0.46, 0.07 - r));
  vec2 g = floor(uv * 5.5);
  vec2 f = fract(uv * 5.5) - 0.5;
  vec2 ctr = (vec2(hash21(g + 1.3), hash21(g + 5.7)) - 0.5) * 0.62;
  float grainD = length((f - ctr) * vec2(1.0, 0.6)) - (0.026 + 0.016 * hash21(g + 9.1));
  float tw = 0.5 + 0.5 * sin(6.283185 * (U * 2.0 + hash21(g + 2.9)));
  float grain = max(grainD, bloom + 0.05);
  float mott = vnoise(uv * 4.3 + 1.7);
  vec3 paint = mix(c0, c1, clamp(0.34 + 0.5 * mott - 0.3 * smoothstep(0.1, 0.5, r), 0.0, 1.0));
  paint = mix(paint, c2, max(fillw(frondBand, 0.13), fillw(twigBand, 0.11)) * 0.85);
  paint = mix(paint, c2, fillw(-bloom - 0.07, 0.16));
  paint = mix(paint, c2, fillw(grain, 0.1) * tw);
  return vec4(inked(paint, bloom), fillw(bloom, 1.0));
}`,
});
