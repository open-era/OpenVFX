import { defineShape } from '../core/define.ts';

/** The three eaves are measured from the foot of the fly, in units of its bounding box. */
export const foldingFly = defineShape({
  name: 'folding-fly',
  about: 'A pitched tent fly with scalloped binding, alternating gores and creases along its slack edges.',
  params: { left: 0.55, peak: 0.86, right: 0.55, skirt: 0.14, slack: 0.04, pleats: 4 },
  glsl: `vec4 shape(vec2 uv) {
    float x = abs(uv.x) / 0.94;
    float y = (uv.y + 1.0) * 0.5;
    float tip = mix(p_left, p_right, step(0.0, uv.x));
    float bow = 4.0 * x * (1.0 - x);
    float top = mix(p_peak, tip, x) - p_slack * bow;
    float seam = x * p_pleats;
    float panel = fract(seam);
    float scallop = 4.0 * panel * (1.0 - panel);
    float hem = min(p_skirt, max(0.0, top) * 0.58);
    float drop = hem * (0.67 + 0.21 * scallop + 0.36 * bow);
    float v = (top - y) / max(0.0001, drop);
    float side = (x - 1.0) * 0.94;
    float d = max(side, 2.0 * max(y - top, top - drop - y));
    vec3 cloth = mix(c1, c0, 0.16 + 0.70 * mod(floor(seam), 2.0));
    cloth = mix(cloth, c1, 0.42 * smoothstep(0.12, 0.91, v));
    cloth = mix(cloth, c0, 0.36 * (1.0 - smoothstep(0.0, 0.12, panel)));
    float tape = min(abs(top - y), abs(top - drop - y));
    cloth = mix(cloth, c2, 1.0 - smoothstep(0.065, 0.105, tape / max(0.0001, p_skirt)));
    return vec4(inked(cloth, d * 2.2), fillw(d, 0.1));
  }`,
});
