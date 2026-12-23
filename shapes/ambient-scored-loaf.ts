// The scored loaf of ambient.french-traditions: a long loaf, the baker's slanted cuts across it, the golden ear that lifts
// along each cut as it opens, and the blade that draws them. Three shapes over one quad so each is its own part. All three
// read the same cut geometry (`CUTS`), so the blade, the opening and the ears always agree.
import { defineShape } from '../core/define.ts';

/**
 * Coordinates: q is the quad's own square units, q.x from -1 to 1 across and q.y from -0.5 to 0.5 (the quad is twice as
 * wide as it is tall), so distances are the same in both directions. The loaf is an ellipse of 0.94 by 0.36.
 *
 * Cut i of `n` (the parameter, up to 5) is a straight line of length `len` at `ang` radians from the loaf's long axis,
 * its middle on the long axis; cuts are spread along the loaf. `t` 0..1 is how far the blade has got through ALL the cuts
 * (cut after cut), so cut i is drawn `f` of its length; `open` 0..1 is how open the cuts are (each a little after the one
 * before).
 */
const CUTS = `vec2 qOf(vec2 uv) { return uv * SIZE / SIZE.x; }
float loafD(vec2 q) {
  vec2 e = q - vec2(0.0, -0.02);
  vec2 rad = vec2(0.94, 0.36);
  float k0 = length(e / rad);
  float k1 = length(e / (rad * rad));
  return k0 * (k0 - 1.0) / max(k1, 1e-4);
}
void cutOf(int i, out vec2 a0, out vec2 dir, out float hl, out float f, out float o) {
  float n = max(p_n, 1.0);
  float cx = (float(i) - 0.5 * (n - 1.0)) * min(0.3, 1.3 / n);
  dir = vec2(cos(p_ang), sin(p_ang));
  hl = 0.5 * p_len;
  a0 = vec2(cx, -0.02) - dir * hl;
  f = clamp(p_t * n - float(i), 0.0, 1.0);
  o = smoothstep(0.0, 1.0, clamp(p_open * 1.3 - 0.1 * float(i), 0.0, 1.0));
}
/** How far along its length a cut is open: 0 at both ends, 1 in the middle. */
float lipW(float s) { return pow(max(sin(3.14159265 * clamp(s, 0.0, 1.0)), 0.0), 0.7); }
/** Distance from q to the segment a-b. */
float segD(vec2 q, vec2 a, vec2 b) {
  vec2 pa = q - a;
  vec2 ba = b - a;
  return length(pa - ba * clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0));
}
`;

const PARAMS = { n: 3, ang: 0.5, len: 0.6, t: 1, open: 1, bloom: 1 };

/**
 * The loaf: the pale crust with a lighter top, and the cuts drawn into it, each showing the crumb (c1) as it opens.
 * Paint it with color 'primary', color2 'accent', color3 'secondary' (the loaf's browned underside).
 */
export const scoredLoaf = defineShape({
  name: 'scored-loaf',
  about: 'A long loaf in c0, browning to c2 underneath, with slanted cuts drawn into it, each showing c1 (the crumb) as it opens. t is how far the blade has got, open how open the cuts are.',
  params: PARAMS,
  glsl: `${CUTS}
vec4 shape(vec2 uv) {
  vec2 q = qOf(uv);
  float db = loafD(q);
  vec3 col = mix(c0, c2, 0.7 * (1.0 - smoothstep(-0.34, 0.05, q.y)));
  float crumb = 0.0;
  for (int i = 0; i < 5; i++) {
    if (float(i) < p_n - 0.5) {
      vec2 a0; vec2 dir; float hl; float f; float o;
      cutOf(i, a0, dir, hl, f, o);
      if (f > 0.001) {
        vec2 tip = a0 + dir * (2.0 * hl * f);
        float al = dot(q - a0, dir) / (2.0 * hl);
        float w = 0.014 + 0.07 * o * lipW(al);
        crumb = max(crumb, fillw(segD(q, a0, tip) - w, 0.05));
      }
    }
  }
  col = mix(col, c1, crumb);
  return vec4(inked(col, db), fill(db));
}`,
});

/**
 * The ears: the crust lifting along each cut into a golden lip on one side of it, as tall as `bloom` and `open` say, lit
 * with c1 along its crest. Paint it with color 'gold', color2 'core'.
 */
export const loafEars = defineShape({
  name: 'loaf-ears',
  about: 'The golden lips that lift along a loaf\'s cuts as they open: c0, with c1 along the crest. Same cuts as scored-loaf.',
  params: PARAMS,
  glsl: `${CUTS}
vec4 shape(vec2 uv) {
  vec2 q = qOf(uv);
  float best = 0.0;
  float hi = 0.0;
  float bd = 1.0;
  for (int i = 0; i < 5; i++) {
    if (float(i) < p_n - 0.5) {
      vec2 a0; vec2 dir; float hl; float f; float o;
      cutOf(i, a0, dir, hl, f, o);
      if (f > 0.001) {
        vec2 nrm = vec2(-dir.y, dir.x);
        float al = dot(q - a0, dir) / (2.0 * hl);
        float perp = dot(q - a0, nrm);
        float lw = lipW(al);
        float w0 = 0.014 + 0.07 * o * lw;
        float e = o * p_bloom * 0.12 * lw;
        float dl = max(perp - (w0 + e), 0.5 * w0 - perp);
        float da = max(-al, al - f) * 2.0 * hl;
        float cov = fillw(max(dl, da), 0.05) * step(0.004, e);
        if (cov > best) {
          best = cov;
          bd = max(dl, da);
          hi = smoothstep(0.5, 1.0, (perp - w0) / max(e, 1e-3));
        }
      }
    }
  }
  float inside = fill(loafD(q));
  return vec4(inked(mix(c0, c1, hi * 0.55), bd), best * inside);
}`,
});

/**
 * The blade: a thin bright stroke with its tip on the end of the cut being drawn, and a glint on the tip. Colour c0.
 */
export const loafBlade = defineShape({
  name: 'loaf-blade',
  about: 'A thin blade with a glint at its tip, drawing the loaf\'s cuts one after another. c0. Same cuts as scored-loaf.',
  params: PARAMS,
  glsl: `${CUTS}
vec4 shape(vec2 uv) {
  vec2 q = qOf(uv);
  float n = max(p_n, 1.0);
  int ii = int(min(floor(p_t * n), n - 1.0));
  vec2 tip = vec2(0.0);
  for (int i = 0; i < 5; i++) {
    if (i == ii) {
      vec2 a0; vec2 dir; float hl; float f; float o;
      cutOf(i, a0, dir, hl, f, o);
      tip = a0 + dir * (2.0 * hl * f);
    }
  }
  vec2 hd = normalize(vec2(0.5, 0.86));
  float d = segD(q, tip, tip + hd * 0.34) - 0.014;
  float glint = length(q - tip) - 0.035;
  float a = max(fillw(d, 0.05), fillw(glint, 0.05)) * step(0.0001, p_t) * step(p_t, 0.9999);
  return vec4(c0, a);
}`,
});
