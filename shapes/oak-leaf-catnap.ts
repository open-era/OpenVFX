import { defineShape } from '../core/define.ts';

export const oakBlade = defineShape({
  name: 'catnap-oak-blade',
  about: 'An oak leaf with paired rounded lobes, a bent midrib and forked veins.',
  params: { breadth: 1, curl: 0 },
  glsl: `float oakOval(vec2 q, vec2 r) {
  return (length(q / r) - 1.0) * min(r.x, r.y);
}
vec4 shape(vec2 uv) {
  float y = uv.y;
  float x = (uv.x - p_curl * (y * y - 0.25)) / p_breadth;
  vec2 q = vec2(abs(x), y + x * 0.08);
  vec2 l = vec2(q.x, q.y - 0.34 * q.x);
  float blade = oakOval(q - vec2(0.0, 0.04), vec2(0.229, 0.67));
  blade = min(blade, oakOval(q - vec2(0.0, 0.635), vec2(0.205, 0.275)));
  blade = min(blade, oakOval(l - vec2(0.214, 0.326), vec2(0.203, 0.151)));
  blade = min(blade, oakOval(l - vec2(0.253,-0.018), vec2(0.236, 0.162)));
  blade = min(blade, oakOval(l - vec2(0.185,-0.351), vec2(0.184, 0.153)));
  float stem = length(vec2(x, y - clamp(y, -0.88, -0.52))) - 0.027;
  float d = min(blade, stem);
  float veins = abs(l.y - 0.33 * clamp(floor(l.y / 0.33 + 0.55), -1.0, 1.0) + 0.016);
  float rib = max(abs(x) - 0.019, y - 0.69);
  rib = min(rib, max(veins - 0.012, q.x - 0.29));
  vec3 paint = mix(c0, c1, smoothstep(-0.06, 0.08, x + 0.05 * y));
  paint = mix(paint, c2, fillw(rib, 0.09) * 0.82);
  return vec4(inked(paint, d * 1.9), fillw(d, 0.31));
}`,
});

export const oakSleeper = defineShape({
  name: 'oak-sleeper',
  about: 'A sleeping tabby with tucked paws, a striped tail and a gently rising flank.',
  params: { breath: 0, tip: 0, ear: 0 },
  glsl: `float napOval(vec2 q, vec2 r) {
  return (length(q / r) - 1.0) * min(r.x, r.y);
}
float napLine(vec2 q, vec2 a, vec2 b) {
  vec2 ab = b - a;
  return length(q - a - ab * clamp(dot(q-a, ab) / dot(ab, ab), 0.0, 1.0));
}
vec4 shape(vec2 uv) {
  vec2 b = uv - vec2(0.21, 0.018 + 0.5 * p_breath);
  b.y -= 0.085 * b.x;
  float body = napOval(b, vec2(0.666, 0.493 + 0.5 * p_breath));
  float bands = abs(fract((b.x + b.y * 0.33 - b.y * b.y * 0.68) * 4.8) - 0.5);
  float tabby = max(bands * 0.21 - 0.052, 0.18 + bands * 0.69 - b.y);
  vec3 fur = mix(c0, c1, 0.68 * fillw(tabby, 0.16));
  fur = mix(fur, c1, 0.68 * fillw(b.y + 0.18 - 0.22 * b.x, 0.4));
  fur = mix(fur, c2, 0.37 * fillw(body + 0.042, 0.2) * smoothstep(0.28, 0.56, b.y));
  vec2 h = uv - vec2(-0.387, -0.074 + 0.18 * p_breath);
  h = vec2(h.x + 0.132 * h.y, h.y - 0.132 * h.x);
  vec2 cheek = vec2(abs(h.x), h.y);
  float face = napOval(h, vec2(0.407, 0.329));
  vec2 e = cheek - vec2(0.265, 0.218);
  e.x -= (0.31 + p_ear) * e.y;
  float ear = max(abs(e.x) + 0.55 * e.y - 0.145, -e.y - 0.128);
  float head = min(face, ear);
  float mask = napOval(cheek - vec2(0.073,-0.154), vec2(0.135, 0.099));
  float blaze = min(abs(h.x) + 0.25 * (h.y - 0.123) - 0.025,
                    abs(cheek.x - 0.125 + 0.24 * h.y) - 0.18 * (h.y - 0.15));
  vec3 coat = mix(c0, c1, 0.74 * fillw(max(blaze, 0.112 - h.y), 0.08));
  coat = mix(coat, c1, fillw(max(ear + 0.058, -face + 0.01), 0.14));
  coat = mix(coat, c2, 0.9 * fillw(mask, 0.19));
  vec3 line = c1 * 0.24;
  float lid = napLine(cheek, vec2(0.085, 0.015), vec2(0.15, -0.023));
  lid = min(lid, napLine(cheek, vec2(0.15,-0.023), vec2(0.227, 0.017)));
  float nose = max(cheek.x - h.y - 0.153, h.y + 0.089);
  float mouth = napLine(cheek, vec2(0.0,-0.14), vec2(0.053,-0.185));
  mouth = min(mouth, napLine(cheek, vec2(0.053,-0.185), vec2(0.094,-0.168)));
  float features = min(min(lid - max(0.026, PIXEL * 0.47), nose), mouth - 0.014);
  coat = mix(coat, line, fillw(features, 0.068));
  fur = mix(fur, line, fillw(head - 0.014, 0.13));
  fur = mix(fur, coat, fillw(head, 0.16));
  float d = min(body, head);
  float whisker = min(napLine(cheek, vec2(0.254,-0.101), vec2(0.497,-0.061)),
                      napLine(cheek, vec2(0.253,-0.145), vec2(0.47,-0.197))) - 0.008;
  fur = mix(fur, line, fillw(whisker, 0.045));
  d = min(d, whisker);
  vec2 paw = uv - vec2(-0.489,-0.365 + 0.15 * (uv.x + 0.489));
  paw.x = abs(paw.x) - 0.113;
  float paws = napOval(paw, vec2(0.144, 0.105));
  fur = mix(fur, line, fillw(paws - 0.011, 0.11));
  fur = mix(fur, c2, fillw(paws, 0.095));
  d = min(d, paws);
  // The tail sweeps along the lower arc of an ellipse and curls up beside the paws.
  vec2 t = uv - vec2(0.279, -0.052);
  t.y -= p_tip * smoothstep(0.14, 0.54, -t.x);
  vec2 v = t / vec2(0.522, 0.386);
  float a = clamp(atan(-v.y, v.x + 0.00001), 0.0, 2.61);
  if (v.x < 0.0 && v.y > 0.0) a = 2.61;
  float tail = length(t - vec2(0.522 * cos(a), -0.386 * sin(a))) - 0.123 + 0.012 * a;
  float rings = abs(fract(a * 1.94 + 0.15) - 0.5) - 0.178;
  vec3 fluff = mix(c0, c1, 0.84 * fillw(rings, 0.15));
  fluff = mix(fluff, c2, smoothstep(2.21, 2.29, a));
  fur = mix(fur, line, fillw(tail - 0.013, 0.08));
  fur = mix(fur, fluff, fillw(tail, 0.14));
  d = min(d, tail);
  return vec4(inked(fur, d * 2.6), fillw(d, 0.2));
}`,
});
