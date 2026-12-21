import { defineShape } from '../core/define.ts';

/** One stamped arm, in local units measured from the hinge toward the serving end. */
export const tongArm = defineShape({
  name: 'kitchen-tong-arm',
  about: 'Rolled steel rail, ribbed thumb grip and a scalloped serving spoon.',
  params: { side: 1, jaw: 1, polish: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
    float x = 1.35 + 1.55 * uv.x;
    float y = 0.44 * uv.y * p_side;
    float bend = smoothstep(0.0, 0.36, x) - 0.64 * smoothstep(1.6, 2.35, x);
    float off = y - 0.105 * bend;
    float rail = length(vec2(x - clamp(x, 0.0, 2.22), off)) - 0.082;
    float grip = length(vec2(x - clamp(x, 0.39, 1.38), off - 0.024)) - 0.119;
    float q = (x - 2.39) / 0.43;
    float w = 0.215 * p_jaw;
    float scallop = 0.024 * cos(32.0 * (x - 2.39)) * smoothstep(0.0, 0.12, 0.09 - y);
    float spoon = (length(vec2(q, (y - 0.069 + scallop) / w)) - 1.0) * w;
    float d = min(min(rail, grip), spoon);
    float stripe = smoothstep(0.0, 0.05, off * p_side + 0.029);
    float shine = 1.0 - smoothstep(0.0, 0.028, abs(off * p_side - 0.042));
    vec3 col = mix(c1, c0, 0.26 + 0.62 * stripe);
    col = mix(col, c2, shine * (0.54 + 0.42 * p_polish));
    if (spoon < rail) {
      float lip = 1.0 - smoothstep(0.012, 0.05, abs(spoon + 0.035));
      float bowl = smoothstep(-0.08, 0.09, (y - 0.08) * p_side + 0.055 * q);
      col = mix(c1, c0, 0.13 + 0.81 * bowl);
      col = mix(col, c2, lip * (0.32 + 0.58 * bowl));
    }
    if (grip < 0.0) {
      float ribs = smoothstep(0.61, 0.86, cos(48.0 * x + 5.0 * off));
      float ridge = smoothstep(0.045, 0.09, (off - 0.024) * p_side);
      col = mix(c1, c0, 0.14 + 0.32 * ribs + 0.37 * ridge);
    }
    return vec4(inked(col, d * 1.95), fillw(d, 0.13));
  }`,
});
