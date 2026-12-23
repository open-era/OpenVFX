import { defineShape } from '../core/define.ts';

/** Front face of a hanging silk cocoon: shaded silk wraps, luminous seams and light glowing from inside. */
export const silkCocoon = defineShape({
  name: 'breathing-cocoon-silk',
  about: 'A spindle-shaped silk cocoon with winding wraps, glowing seams and a hot inner core seen through the shell.',
  params: { turns: 2.2, heat: 0.6, twist: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float y = clamp(uv.y, -1.0, 1.0);
  float t = y * 0.5 + 0.5;
  float s = max(sin(3.14159265 * t), 0.0);
  float rad = 0.62 * pow(max(s, 0.0001), 0.72) * (1.0 + 0.5 * (0.45 - t));
  float d = abs(uv.x) - rad;
  float nx = uv.x / max(rad, 0.06);
  // Shaded silk body, bright on the lit flank and deeper at the edges.
  float sheen = exp(-pow(abs((uv.x + 0.24) / 0.34), 2.0));
  float flank = smoothstep(0.2, 1.0, abs(nx));
  vec3 rgb = mix(c0, c1, clamp(0.62 * flank + 0.28 * (1.0 - sheen), 0.0, 1.0));
  // Winding silk wraps, with light leaking through the turns of the thread.
  float w = t * 4.6 + uv.x * 1.45 * p_turns + p_twist;
  float k = abs(fract(w) - 0.5) * 2.0;
  float seam = 1.0 - smoothstep(0.0, 0.34, k);
  float gap = smoothstep(0.48, 1.0, k);
  rgb = mix(rgb, c1, 0.3 * gap);
  float body = fillw(abs(nx) - 0.88, 0.5);
  float heat = 0.35 + 0.65 * p_heat;
  rgb = mix(rgb, c2, clamp(seam * (0.25 + 0.55 * body) * heat + 0.2 * p_heat * body, 0.0, 1.0));
  // Hot core glowing through the front of the silk.
  float core = p_heat * (1.0 - smoothstep(0.0, 0.82, length(uv * vec2(0.92, 0.58))));
  rgb = mix(rgb, c2 * 1.25 + c0 * 0.22, 0.62 * core);
  // Rim light along the silk edge.
  rgb = mix(rgb, c0, 0.5 * fillw(abs(d) - 0.075, 0.22));
  return vec4(inked(rgb, d), fill(d));
}`,
});
