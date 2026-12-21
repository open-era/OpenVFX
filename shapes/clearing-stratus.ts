import { defineShape } from '../core/define.ts';

/** Sample the bank in its original coordinates as each exposed end evaporates. */
export const clearingStratus = defineShape({
  name: 'clearing-stratus',
  about: 'A shallow fog shelf whose two ragged ends burn away towards the middle.',
  params: { span: 1, phase: 1, folds: 5, roll: 1, fray: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
    float x = uv.x * p_span;
    float t = U * p_roll;
    vec2 q = vec2(x * p_folds * 0.82 + p_phase, uv.y * 2.05 - t);
    float curl = vnoise(q * vec2(0.69, 0.73) + vec2(t, p_phase));
    q += vec2(0.85, 1.36) * (curl - 0.5);
    float hill = vnoise(q + vec2(0.3 * t, 0.0));
    float lace = vnoise(q * vec2(2.6, 3.8) - vec2(t, 0.2 * t));
    float cloud = mix(hill, lace, p_fray);
    float y = uv.y - 0.32 * (curl - 0.5);
    float shore = abs(uv.x + 0.13 * y) + 0.43 * y * y - 0.81;
    float face = abs(y + 0.09) - 0.49 - 0.14 * y;
    float join = max(0.0, 0.36 - abs(shore - face));
    float d = max(shore, face) + join * join / 1.44 + (0.5 - cloud) * 0.62 + 0.26 * (1.0 - p_span);
    d = max(d, max(abs(uv.x), abs(uv.y)) - 0.94);
    float lightness = 0.43 + y * 0.44 + (hill - 0.5) * 0.8 + 0.2 * (lace - 0.5);
    vec3 tint = mix(c2, c1, smoothstep(0.24, 0.49, lightness));
    tint = mix(tint, c0, smoothstep(0.48, 0.78, lightness));
    float cover = EDGE > 0.2 ? 1.0 - smoothstep(-0.54, 0.16, d) : fill(d);
    return vec4(inked(tint, d), cover * (1.0 - smoothstep(0.88, 1.0, max(abs(uv.x), abs(uv.y)))));
  }`,
});
