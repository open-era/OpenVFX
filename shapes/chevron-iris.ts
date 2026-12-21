// The gold chevron iris wipe's screen shapes (transition.chevron-iris-wipe): the cover outside the hole, the ring of
// chevrons that frames the hole, and the gold rim between them. uv is -1..1 across the whole screen;
// (uv - ANCHOR) * vec2(ASPECT, 1.0) gives round, effect-centred coordinates, in which the screen is 2 high.
import { defineShape } from '../core/define.ts';

/**
 * The cover: everything outside the hole of radius `open` x the screen's far corner. Paint it with color 'primary',
 * color2 'secondary', color3 'accent'. In the theme's own colours (`whole` 0) it is the theme's dark ink tinted toward
 * c1 (the effect's deep colour) by `tint`, deepening toward the screen edges and catching a little c1 near the hole.
 * Recoloured (`whole` 1: the effect or this part given one colour, a list or colour stops) it is drawn in the given
 * colours: c0 body, c1 deeper toward the edges, c2 lighting the cover along the hole's edge. `px` is the theme's art
 * pixel size, so pixel themes decide each art pixel whole.
 */
export const chevronIrisCover = defineShape({
  name: 'chevron-iris-cover',
  about: 'The cover of a chevron iris wipe: everything outside a closing circle, in dark ink tinted toward c1, or recoloured in c0, c1 and c2 with a light along the hole. Animate open from 1 to 0 to cover the screen.',
  params: { open: 1, soft: 1, tint: 0.4, whole: 0, px: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float len = length(q);
  float reach = length(vec2(ASPECT, 1.0) * (1.0 + abs(ANCHOR)));
  float r = p_open * reach;
  float d = r - len;
  float hard = step(0.5, p_px);
  float cel = max(hard, 1.0 - smoothstep(0.1, 0.4, EDGE));
  float cover = fillw(d, 0.5 * min(1.0, p_open * 6.0) * p_soft);
  cover = mix(cover, step(d, 0.0), hard);
  if (p_open <= 0.001) cover = 1.0;
  float far = mix(smoothstep(0.25, 1.2, len), step(0.9, len), cel);
  float beyond = max(0.0, -d);
  float lit = smoothstep(0.0, 0.04, p_open) * (1.0 - smoothstep(0.85, 1.0, p_open));
  vec3 col;
  if (p_whole > 0.5) {
    col = mix(c0, c1, far);
    float glow = (1.0 - smoothstep(0.0, 0.42, beyond)) * 0.62 * lit;
    float band = step(beyond, 0.2 * lit) * 0.6 * step(0.02, lit);
    col = mix(col, c2, mix(glow, band, cel));
  } else {
    col = mix(INK, c1, p_tint * (0.55 + 0.45 * (1.0 - far)));
    float glow = (1.0 - smoothstep(0.0, 0.42, beyond)) * 0.35 * lit;
    float band = step(beyond, 0.2 * lit) * 0.4 * step(0.02, lit);
    col = mix(col, c1, mix(glow, band, cel));
  }
  return vec4(col, cover);
}`,
});

/**
 * The frame: a ring of chevrons around the hole. Each chevron points inward: its apex touches the inner radius and its
 * two arms rise outward to `height`, with `weight` the radial thickness of the stroke and `spread` the share of its
 * sector each chevron fills. `gap` is the distance from the hole to the inner edge, `count` the number around the
 * ring, and `rot` turns the whole frame (radians). `units` carries the effect's extent so `UNIT` scales every length,
 * and `px` the theme's art pixel size. Paint c0 for the body, c1 for the bright outer edge and c2 for the inner shade.
 * `open` 1 is fully open (the ring sits beyond the screen's far corner and draws nothing); 0 is shut.
 */
export const chevronIrisFrame = defineShape({
  name: 'chevron-iris-frame',
  about: 'A ring of chevrons framing a closing circle, pointing inward: c0 body, c1 bright outer edge, c2 inner shade. Animate open from 1 to 0 and rot to turn the frame; seal holds its radius around the centre while the iris is shut.',
  params: { open: 1, count: 10, height: 0.19, weight: 0.07, gap: 0.055, spread: 0.78, rot: 0, units: 4.32, px: 0, span: 0, seal: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float reach = length(vec2(ASPECT, 1.0) * (1.0 + abs(ANCHOR)));
  float base = p_span > 0.0 ? p_span : reach;
  float S = UNIT > 0.0 ? UNIT * p_units : 1.0;
  float R = max(p_open * base, p_seal * S);
  float hard = step(0.5, p_px);
  float cel = max(hard, 1.0 - smoothstep(0.1, 0.4, EDGE));
  float n = max(4.0, floor(p_count + 0.5));
  float theta = 6.2831853 / n;
  float delta = theta * 0.5;
  vec2 qg = q + vec2(1e-4, 0.0) * step(length(q), 1e-5);
  float ang = atan(qg.y, qg.x) - p_rot;
  float k = floor(ang / theta + 0.5);
  float ac = k * theta + p_rot;
  vec2 er = vec2(cos(ac), sin(ac));
  vec2 et = vec2(-sin(ac), cos(ac));
  float pr = dot(q, er);
  float pt = dot(q, et);
  float phi = atan(pt, max(pr, 1e-4)) / delta;
  float ap = abs(phi);
  float spread = clamp(p_spread, 0.2, 0.98);
  float gap = p_gap * S;
  float h = p_height * S;
  float th = max(p_weight * S, 1e-4);
  float rise = h * (ap / spread);
  float r0 = R + gap;
  float dIn = (r0 + rise) - pr;
  float dOut = pr - (r0 + rise + th);
  float dSide = (ap - spread) * delta * max(pr, 1e-3);
  float d = max(max(dIn, dOut), dSide);
  float a = mix(fillw(d, 0.15), step(d, 0.0), hard);
  float sv = clamp((pr - (r0 + rise)) / th, 0.0, 1.0);
  float hi = mix(smoothstep(0.76, 0.98, sv), step(0.8, sv), cel);
  float lo = mix(1.0 - smoothstep(0.02, 0.24, sv), step(sv, 0.2), cel);
  vec3 col = c0;
  col = mix(col, c1, hi);
  col = mix(col, c2, lo);
  col = inked(col, d * 4.0);
  return vec4(col, a);
}`,
});

/**
 * The rim: a gold ring round the hole, its width `rim` in screen-height share at the effect's own size, scaled by UNIT
 * so `scale`, the part's size and the play's intensity reach it. Paint c0 for the band and c1 for its bright outer
 * edge. It fades out as the hole reaches a screen corner so the first and last frames leave nothing behind.
 */
export const chevronIrisRim = defineShape({
  name: 'chevron-iris-rim',
  about: 'A ring round a closing circle, c0 with a c1 highlight on its outer edge, its width following the play\'s scale and the part\'s size. Animate open from 1 to 0 with the cover; seal holds its radius around the centre while the iris is shut.',
  params: { open: 1, rim: 0.055, units: 4.32, px: 0, span: 0, seal: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float len = length(q);
  float reach = length(vec2(ASPECT, 1.0) * (1.0 + abs(ANCHOR)));
  float base = p_span > 0.0 ? p_span : reach;
  float S = UNIT > 0.0 ? UNIT * p_units : 1.0;
  float r = max(p_open * base, p_seal * S);
  float d = r - len;
  float w = max(p_rim * 0.5 * S, 1e-4);
  float hard = step(0.5, p_px);
  float cel = max(hard, 1.0 - smoothstep(0.1, 0.4, EDGE));
  vec2 corner = vec2(ASPECT * (q.x < 0.0 ? 1.0 + ANCHOR.x : 1.0 - ANCHOR.x), q.y < 0.0 ? 1.0 + ANCHOR.y : 1.0 - ANCHOR.y);
  float inside = length(corner) - r;
  float wf = min(w, 2.0 * max(0.0, inside - 0.5 * w));
  float soft = mix(stroke(d, w), step(abs(d), w), hard) * smoothstep(w, w + 3.0 * min(w, 0.035), inside);
  float solid = mix(stroke(d, wf), step(abs(d), wf), hard) * step(0.0001, wf);
  float a = mix(soft, solid, cel);
  float t = clamp((w - d) / (2.0 * w), 0.0, 1.0);
  float hi = mix(smoothstep(0.68, 0.96, t), step(0.76, t), cel);
  return vec4(mix(c0, c1, hi), a);
}`,
});
