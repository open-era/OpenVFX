import { defineShape } from '../core/define.ts';

// A bowed glass pane catching broad diagonal bands of starlight.
export const windowSheen = defineShape({
  name: 'curved-window-sheen',
  about: 'Soft diagonal reflection bands sweeping slowly across a bowed glass pane.',
  params: { shine: 1, width: 0.26, bend: 0.09, sway: 0.26, phase: 0, sharp: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // The pane is 1.92 times as wide as it is tall: work in pane-height units so the bow and bands stay even.
  vec2 q = uv * vec2(1.92, 1.0);
  float bow = q.x * q.x * p_bend;
  float slide = p_sway * sin(6.2831853 * (U + p_phase));
  float s = q.x * 0.52 + uv.y * 0.86 + bow + slide;
  float broad = 1.0 - smoothstep(0.0, p_width, abs(s - 0.18));
  float second = 1.0 - smoothstep(0.0, p_width * 0.56, abs(s + 0.52));
  float crest = 1.0 - smoothstep(0.0, p_width * 0.17, abs(s - 0.27));
  vec3 rgb = mix(c0, c1, second * 0.85);
  rgb = mix(rgb, c2, crest * 0.85);
  float edge = max(abs(uv.x), abs(uv.y));
  if (p_sharp > 0.5) {
    // Flat themes paint no see-through light: crisp opaque bands, clear of the quad border.
    float band = max(max(broad, second), crest);
    return vec4(rgb, step(0.24, band) * step(edge, 0.92));
  }
  // Soft themes: a faint glass tint with the bands glowing over it, all fading out before the quad edge.
  float pane = 1.0 - smoothstep(0.80, 0.96, edge);
  float shade = max(broad * 0.4 + second * 0.22, crest * 0.56);
  float a = max(shade, 0.06 * pane) * pane * p_shine;
  return vec4(rgb, clamp(a, 0.0, 1.0));
}`,
});
