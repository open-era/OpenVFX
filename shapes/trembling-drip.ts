// Shapes for cave water: a pendant bead stretching on a stalactite tip, the falling teardrop, and the
// ripple rings the drops leave on the cave floor.
import { defineShape } from '../core/define.ts';

/**
 * A glossy bead of water hanging inside its quad: y = 1 - uv.y - 0.22 measures down from the rock tip (so the quad
 * keeps a margin above the tip), and the bead swells with `swell` and draws its neck down thin with `stretch`.
 * The layer centres the quad so that y = 0 sits on the point.
 */
export const dripBead = defineShape({
  name: 'trembling-drip-bead',
  about: 'A pendant water bead hanging on a stretching neck, with a glossy highlight. Swell fills it, stretch thins the neck.',
  params: { swell: 0.2, stretch: 0, gloss: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = 1.0 - uv.y - 0.22; // 0 at the rock tip, negative in the quad's top margin
  float sw = clamp(p_swell, 0.0, 1.0);
  float st = clamp(p_stretch, 0.0, 1.0);
  float rb = 0.06 + 0.34 * sw;
  float neck = 0.10 + 0.10 * sw + 0.50 * st;
  float yc = neck + rb;
  float wtop = 0.11 + 0.035 * (1.0 - sw);
  float wbot = mix(0.085, 0.022, st) * (0.55 + 0.45 * sw);
  float w = mix(wtop, wbot, clamp(y / max(neck, 0.02), 0.0, 1.0));
  float ytop = -0.05;
  float dn = max(abs(x) - w, abs(y - (yc + ytop) * 0.5) - (yc - ytop) * 0.5);
  float dc = length(vec2(x, y - yc)) - rb;
  float k = 0.05 + 0.03 * st;
  float hb = clamp(0.5 + 0.5 * (dn - dc) / k, 0.0, 1.0);
  float d = mix(dn, dc, hb) - k * hb * (1.0 - hb);
  // c0 body, c2 the deep lower-right flank, c1 the glossy highlight on the upper-left shoulder
  vec2 n = vec2(x, y - yc) / max(rb, 0.001);
  float rl = length(n);
  float rim = smoothstep(0.35, 1.0, rl);
  float lit = smoothstep(-0.35, 0.7, dot(n / max(rl, 0.001), vec2(0.5, 0.86)));
  vec3 col = mix(c0, c2, rim * (0.45 + 0.4 * (1.0 - lit)));
  vec2 hp = vec2(x + 0.36 * rb, (y - yc) + 0.38 * rb);
  float el = length(hp / vec2(max(0.2 * rb, 0.01), max(0.32 * rb, 0.01)));
  float hl = (1.0 - smoothstep(0.25, 1.0, el)) * p_gloss;
  col = mix(col, c1, clamp(hl, 0.0, 1.0));
  float el2 = length(vec2(x + 0.045, y - 0.02));
  col = mix(col, c1, (1.0 - smoothstep(0.0, 0.032, el2)) * clamp(p_gloss, 0.0, 1.0) * 0.7);
  float cover = max(fill(d), EDGE * 0.35 * halo(max(d, 0.0), 0.085));
  // Thin necks would be all ink in flat themes: widen the distance there so only a sliver is outlined.
  float inkK = 1.0 + 4.0 * clamp(1.0 - (yc - y) / max(yc, 0.01), 0.0, 1.0);
  return vec4(inked(col, d * inkK), cover);
}`,
});

/**
 * A falling teardrop in uv space: a round bulb below a tapered point, with a glossy streak down the lit side.
 * The layer gives the quad a taller height to stretch the drop as it accelerates.
 */
export const dripDrop = defineShape({
  name: 'trembling-drip-drop',
  about: 'A falling teardrop with a glossy highlight. Stretch its quad taller to make it longer.',
  params: { gloss: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y;
  float hq = clamp((0.86 - y) / 1.08, 0.0, 1.0);
  float cy = mix(0.86, -0.22, hq);
  float r = mix(0.05, 0.56, pow(hq, 0.85));
  float d = length(vec2(uv.x, y - cy)) - r;
  vec2 bc = vec2(uv.x, y + 0.22);
  float rr = length(bc);
  float rim = smoothstep(0.26, 0.56, rr);
  float lit = smoothstep(-0.35, 0.65, dot(bc / max(rr, 0.001), vec2(0.4, 0.9)));
  vec3 col = mix(c0, c2, rim * (0.35 + 0.5 * (1.0 - lit)));
  vec2 hp = vec2(uv.x + 0.23, y - 0.04);
  float el = length(hp / vec2(0.115, 0.34));
  float hl = (1.0 - smoothstep(0.35, 1.0, el)) * p_gloss;
  col = mix(col, c1, clamp(hl, 0.0, 1.0));
  float cover = max(fill(d), EDGE * 0.35 * halo(max(d, 0.0), 0.08));
  return vec4(inked(col, d), cover);
}`,
});

/**
 * Floor ripples for three landing drops in one ground-space quad. Each impact has its own centre on the floor
 * and start time as a share of the layer's loop, and draws a spreading ring with a smaller echo trailing it.
 * Distances are measured from the quad's largest half-axis so the halo and edge stay inside the quad.
 */
export const dripRipple = defineShape({
  name: 'trembling-drip-ripple',
  about: 'Three spreading floor ripple rings with trailing echoes at three floor points, each starting at its own time in the loop.',
  params: {
    x1: 0, y1: 0, s1: 0.3, x2: 0.6, y2: 0, s2: 0.5, x3: -0.6, y3: 0, s3: 0.7,
    span: 0.35, reach: 0.7, width: 0.12, echo: 0.6, glow: 1,
  },
  glsl: `vec4 ringAt(vec2 p, float s, vec2 c, float startU, float span, float reach, float width, float echo, float glow) {
  float age = fract(U - startU + 1.0);
  float t = age / max(span, 0.001);
  vec4 res = vec4(0.0);
  if (t < 1.0) {
    // Flat themes have no soft edge to carry a thin band, so the ring is drawn a little bolder there.
    float wk = mix(1.3, 1.0, smoothstep(0.15, 0.3, EDGE));
    float r = reach * (0.09 + 0.91 * (1.0 - pow(1.0 - t, 3.0)));
    float w = width * wk * pow(1.0 - t, 0.8) * (1.0 - 0.3 * t);
    float aw = smoothstep(0.0, 0.003, w);
    float d1 = (abs(length(p - c) - r) - w * 0.5) / s;
    float a1 = fill(d1);
    vec3 col = mix(c0, c1, (1.0 - t) * (1.0 - t) * 0.4);
    float a2 = 0.0;
    float d2 = 9.0;
    float t2 = (age - 0.045) / max(span, 0.001);
    if (t2 > 0.0 && t2 < 1.0) {
      float r2 = reach * echo * (0.09 + 0.91 * (1.0 - pow(1.0 - t2, 3.0)));
      float w2 = width * wk * 0.78 * pow(1.0 - t2, 0.85) * (1.0 - 0.25 * t2);
      d2 = (abs(length(p - c) - r2) - w2 * 0.5) / s;
      a2 = fill(d2) * smoothstep(0.0, 0.002, w2);
      if (a2 > a1) col = mix(c0, c2, 0.8);
    }
    float g = EDGE * glow * halo(max(min(d1, d2), 0.0), 0.07);
    res = vec4(col, max(max(a1, a2), g) * aw);
  }
  return res;
}
vec4 shape(vec2 uv) {
  vec2 p = uv * SIZE;
  float s = max(SIZE.x, SIZE.y);
  vec4 acc = vec4(c0, 0.0);
  vec4 r1 = ringAt(p, s, vec2(p_x1, p_y1), p_s1, p_span, p_reach, p_width, p_echo, p_glow);
  if (r1.a > acc.a) acc = r1;
  vec4 r2 = ringAt(p, s, vec2(p_x2, p_y2), p_s2, p_span, p_reach, p_width, p_echo, p_glow);
  if (r2.a > acc.a) acc = r2;
  vec4 r3 = ringAt(p, s, vec2(p_x3, p_y3), p_s3, p_span, p_reach, p_width, p_echo, p_glow);
  if (r3.a > acc.a) acc = r3;
  return acc;
}`,
});
