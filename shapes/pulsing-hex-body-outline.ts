import { defineShape } from '../core/define.ts';

// A standing body, front view, in body units: feet at y = -0.833, crown at y = 0.775, arms out to x = +/-0.480.
// uv (-1..1) maps onto body space with a margin (ROOM) so the halo and the ring of hexagons never clip at the quad.
const BODY_SD = `
float sminBody(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float sdSeg(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
float sdRound(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}
float bodySd(vec2 p) {
  vec2 q = vec2(abs(p.x), p.y);
  float head = length((p - vec2(0.0, 0.605)) * vec2(1.0, 0.93)) - 0.158;
  float neck = sdSeg(q, vec2(0.0, 0.44), vec2(0.0, 0.50), 0.055);
  float chest = sdRound(p - vec2(0.0, 0.30), vec2(0.205, 0.155), 0.075);
  float waist = sdRound(p - vec2(0.0, 0.10), vec2(0.158, 0.125), 0.065);
  float torso = sminBody(chest, waist, 0.05);
  float upper = sdSeg(q, vec2(0.245, 0.36), vec2(0.335, 0.14), 0.060);
  float fore = sdSeg(q, vec2(0.335, 0.14), vec2(0.425, -0.075), 0.055);
  float arm = sminBody(upper, fore, 0.035);
  float leg = sdSeg(q, vec2(0.118, -0.02), vec2(0.175, -0.745), 0.074);
  float foot = sdSeg(q, vec2(0.175, -0.765), vec2(0.245, -0.785), 0.048);
  float limb = sminBody(leg, foot, 0.035);
  float d = sminBody(head, neck, 0.03);
  d = sminBody(d, torso, 0.035);
  d = sminBody(d, arm, 0.025);
  d = sminBody(d, limb, 0.035);
  return d;
}
`;

export const hexBodyOutline = defineShape({
  name: 'pulsing-hex-body-outline',
  about: 'A standing body silhouette drawn as a honeycomb of hexagons inside a pulsing hexagonal contour.',
  params: {
    layer: 0, width: 1, spread: 0.05, freq: 7.5, cellLine: 0.016, band: 0.06, beat: 0.5, sweep: 0.5, girth: 1,
  },
  glsl: `${BODY_SD}
vec4 shape(vec2 uv) {
  vec2 b = uv * 1.18;
  float pg = max(p_girth, 0.4);
  float dU = bodySd(vec2(b.x / pg, b.y)) * min(1.0, pg) / 1.18;
  // Pointy-top honeycomb lattice in uv units.
  vec2 g = uv * p_freq;
  vec2 hg = vec2(1.0, 1.7320508);
  vec2 ha = mod(g, hg) - hg * 0.5;
  vec2 hb = mod(g - hg * 0.5, hg) - hg * 0.5;
  vec2 gv = dot(ha, ha) < dot(hb, hb) ? ha : hb;
  float hd = max(abs(gv.x), abs(gv.x) * 0.5 + abs(gv.y) * 0.8660254);
  float eU = (0.5 - hd) / p_freq;
  vec2 cc = (g - gv) / p_freq;
  float ch = hash21(g - gv + 19.3);
  float lineU = max(p_cellLine * p_width, 0.006);
  float beat = clamp(p_beat, 0.0, 1.0);
  // A crest climbing the body from below the feet to above the crown; it is dark outside the body, so it wraps unseen.
  float crest = mix(-1.15, 1.15, p_sweep);
  float cw = clamp(1.0 - abs(cc.y - crest) / 0.34, 0.0, 1.0);
  cw = cw * cw * (3.0 - 2.0 * cw) * cw;
  float cwl = clamp(1.0 - abs(uv.y - crest) / 0.42, 0.0, 1.0);
  cwl = cwl * cwl * (3.0 - 2.0 * cwl) * cwl;
  float isFlat = step(EDGE, 0.2);
  float inside = fillw(dU, 0.5);
  if (p_layer < 0.5) {
    // The hexagonal body: honeycomb lines inside the silhouette, softly filled in soft themes.
    float edge = stroke(eU, lineU) * inside;
    if (isFlat > 0.5) {
      vec3 col = mix(c0, c1, clamp(cw * 0.78 + 0.2 * ch, 0.0, 1.0));
      return vec4(col, edge);
    }
    float tile = fillw(-eU + 0.006, 0.3) * inside;
    float heat = clamp(0.16 + 0.55 * cw + 0.26 * ch + 0.3 * beat * (0.4 + 0.6 * cw), 0.0, 1.0);
    vec3 edgeCol = mix(c0, c1, clamp(cw * 0.85 + 0.2 * ch, 0.0, 1.0));
    vec3 tileCol = mix(c0, c1, clamp(0.2 + 0.6 * cw + 0.2 * ch, 0.0, 1.0));
    float tileA = tile * (0.07 + 0.19 * heat);
    return vec4(mix(tileCol, edgeCol, edge), max(edge, tileA));
  }
  if (p_layer < 1.5) {
    // The halo follows the whole contour: soft light in soft themes, a crisp wider band in flat ones.
    if (isFlat > 0.5) {
      float halfB = p_spread * (1.1 + 0.4 * beat);
      float a = fillw(abs(dU) - halfB, 0.35) * step(0.0, dU);
      vec3 col = mix(c0, c1, clamp(0.1 + 0.18 * beat, 0.0, 1.0));
      return vec4(col, a);
    }
    float reach = p_spread * (0.65 + 0.4 * beat);
    float dd = max(abs(dU) - 0.017 * p_width, 0.0);
    float side = 0.32 + 0.68 * smoothstep(-0.025, 0.025, dU);
    float gH = halo(dd, max(reach, 0.002)) * (0.55 + 0.45 * beat) * side;
    vec3 inner = mix(c1, c2, clamp(0.45 + 0.25 * beat, 0.0, 1.0));
    vec3 col = mix(inner, c0, clamp(dd / max(reach, 0.002), 0.0, 1.0));
    return vec4(col, clamp(gH, 0.0, 1.0));
  }
  // The outline: a bright contour line with a chain of hexagon edges hugging it.
  float wCore = 0.034 * p_width * (0.62 + 0.48 * beat);
  float core = stroke(dU, wCore);
  float band = p_band * (0.72 + 0.42 * beat);
  float bmask = fillw(abs(dU) - band, 0.35);
  float chain = stroke(eU, lineU * 1.15) * bmask;
  float mask = max(core, chain * 0.96);
  float hot = clamp(0.22 + 0.42 * beat + 0.5 * cwl, 0.0, 1.0);
  vec3 coreCol = mix(c0, c2, hot);
  vec3 chainCol = mix(c1, c2, clamp(cwl * 0.8 + 0.12 * ch, 0.0, 1.0));
  vec3 col = mix(chainCol, coreCol, clamp(core, 0.0, 1.0));
  return vec4(col, mask);
}`,
});
