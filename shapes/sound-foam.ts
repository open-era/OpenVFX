// A broken ring of scalloped whitecap froth spreading outward across a water surface, in step with the
// 2 s sound-wave pulse rings so the froth always crowns a leading wave.
import { defineShape } from '../core/define.ts';

export const foamCrest = defineShape({
  name: 'foam-crest',
  about: 'A broken ring of scalloped whitecap froth spreading outward across a water surface, trailing a sound-wave pulse.',
  params: {
    /** Pulses per 2 s loop. */
    count: 3,
    /** Outer crest radius in quad uv units. */
    ring: 0.55,
    /** Base froth thickness in quad uv units. */
    width: 0.05,
    /** Crest lifetime as a fraction of the 2 s loop. */
    life: 0.62,
    /** 1 while looping, driven smoothly to 0 over the release so no new crest breaks. */
    open: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r0 = length(uv);
  float border = 1.0 - smoothstep(0.9, 0.99, max(abs(uv.x), abs(uv.y)));
  float ang = atan(uv.y, uv.x + 1e-6);
  float cover = 0.0;
  float lace = 0.0;
  float inkD = 1.0;
  float hot = 0.0;
  float isFlat = step(EDGE, 0.2);
  float freq = mix(1.9, 1.4, isFlat);

  for (int i = 0; i < 8; i++) {
    float id = float(i);
    float used = step(id, p_count - 0.5);
    float play = fract(PLAY);
    float h = hash21(vec2(id * 1.73 + 0.21, play * 11.3 + 0.37));
    float birth = (id + 0.5) / max(p_count, 1.0);
    float cyc = fract(U - birth);
    float closing = step(0.001, 1.0 - p_open);
    float noNew = mix(1.0, step((1.0 - p_open) * 0.342 - 0.002, cyc), closing);
    float alive = used * step(cyc, p_life) * noNew * step(0.001, p_open);
    if (alive > 0.5) {
      float age = clamp(cyc / max(p_life, 0.01), 0.0, 1.0);
      float spread = 1.0 - pow(max(1.0 - age, 1e-4), 1.65);
      float rad = p_ring * (0.08 + 0.92 * spread) * (0.96 + 0.08 * h);
      float env = smoothstep(0.0, 0.1, age) * (1.0 - smoothstep(0.68, 0.98, age));
      float n1 = clamp(0.5 + 0.5 * fbm(vec2(ang * freq + h * 9.0, age * 2.6 + h * 4.0)), 0.0, 1.0);
      float n2 = clamp(0.5 + 0.5 * fbm(vec2(ang * freq * 1.7 + 13.0 + h * 5.0, age * 3.3 + 7.0)), 0.0, 1.0);
      float n3 = clamp(0.5 + 0.5 * fbm(vec2(ang * 1.25 + 3.1 + h * 6.0, age * 1.4 + 1.7)), 0.0, 1.0);
      float gap = smoothstep(0.1, 0.3, n3);
      float eW = env * p_open * mix(1.0, 1.2, isFlat);
      float outer = p_width * (0.3 + 1.0 * n1) * gap * eW;
      float inner = p_width * (0.2 + 0.7 * n2) * (0.3 + 0.7 * gap) * eW;
      float wob = p_width * (n1 - 0.5) * 0.5 * eW;
      float rr = rad + wob;
      float dd = max(r0 - (rr + outer), (rr - inner) - r0);
      float size = max(outer, inner);
      float on = step(0.002, size);
      float cv = fillw(dd, 0.35) * on;
      float band = clamp((r0 - (rr - inner)) / max(outer + inner, 1e-4), 0.0, 1.0);
      cover = max(cover, cv);
      lace = max(lace, cv * (1.0 - smoothstep(0.3, 0.62, band)));
      inkD = min(inkD, mix(1.0, dd * max(1.0, 0.12 / max(size, 1e-4)), on));
      hot = max(hot, (0.35 + 0.65 * n1) * on * env);
    }
  }

  vec3 base = mix(c0, c1, clamp(hot * 0.6, 0.0, 0.6));
  vec3 rgb = inked(mix(base, c2, clamp(lace, 0.0, 1.0)), inkD);
  return vec4(rgb, cover * border);
}`,
});
