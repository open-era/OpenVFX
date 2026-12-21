// The buckle of a saddle girth seen as a metal plate: a rounded rectangular frame with a prong that lifts while the
// strap is drawn through and snaps shut when the cinch is done. Drawn in effect units (the quad's half-size is in
// units); the panel sits in space on the wrapped strap, so the whole plate tilts with its normal.
import { defineShape } from '../core/define.ts';

export const girthBucklePlate = defineShape({
  name: 'girth-buckle-plate',
  about:
    'A buckle plate drawn in units: c0 the frame, c1 the prong and the lit edge. open is how far the prong is lifted ' +
    '(1 lifted, 0 shut); glint lights it up for a moment.',
  params: {
    open: 1,
    glint: 0,
    /** Scale of the whole buckle, in units of half width. */
    frameW: 0.34,
    frameH: 0.26,
    bar: 0.075,
  },
  glsl: `
float gbBox(vec2 p, vec2 h, float r) {
  vec2 d = abs(p) - (h - r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float frame = max(gbBox(q, vec2(p_frameW, p_frameH), 0.05), -gbBox(q, vec2(p_frameW - p_bar * 2.0, p_frameH - p_bar * 2.0), 0.02));
  // The prong turns about the middle of the left bar.
  vec2 pv = vec2(-(p_frameW - p_bar), 0.0);
  float ang = p_open * 0.8;
  vec2 dir = vec2(cos(ang), sin(ang));
  vec2 pa = q - pv;
  float t = clamp(dot(pa, dir), 0.0, (p_frameW - p_bar) * 1.45);
  float prong = length(pa - dir * t) - p_bar * 0.62;
  float d = min(frame, prong) / SIZE.y;
  // A lit top edge on the frame.
  float lit = smoothstep(0.0, 0.09, q.y - (p_frameH - p_bar * 1.3));
  vec3 rgb = mix(c0, c1, clamp(lit, 0.0, 1.0));
  rgb = mix(rgb, c1, step(prong, frame) * 0.9);
  rgb = mix(rgb, c1, clamp(p_glint, 0.0, 1.0) * 0.4);
  return vec4(inked(rgb, d), fill(d));
}`,
});
