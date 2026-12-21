import { defineShape } from '../core/define.ts';

// The tip sits at the origin. Fold the image before turning into the blade's
// frame, so both tips stay pinned when the sword leans or the water moves.
export const mirrorSword = defineShape({
  name: 'mirror-sword',
  about: 'A tapered sword with swept quillons and a faceted pommel, or its broken image in water.',
  params: { tilt: 0.3, breadth: 1, image: 0, chop: 0.05, phase: 0, shine: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 v = uv;
  float crest = 0.0;
  if (p_image > 0.5) {
    v.y = -v.y;
    float z = v.y * 29.0 - p_phase;
    crest = sin(z + 0.65 * sin(z * 0.48));
    float bend = p_chop * smoothstep(0.0, 0.24, v.y) * (1.0 - 0.45 * smoothstep(0.46, 0.84, v.y));
    v.x -= bend * (crest + 0.32 * sin(2.4 * z + p_phase));
    v.y += p_chop * 0.26 * sin(z) * smoothstep(0.0, 0.12, v.y);
  }
  float ca = cos(p_tilt), sa = sin(p_tilt);
  vec2 q = vec2(v.x * ca - v.y * sa, v.y * ca + v.x * sa);
  float x = abs(q.x), y = q.y;
  float w = p_breadth * (0.058 + 0.058 * y);
  float steel = max(max(x - w, 0.42 * x - 0.18 * y), y - 0.659);
  float grip = max(x - 0.036, abs(y - 0.76) - 0.104);
  float cap = (x + abs(y - 0.886) - 0.071) * 0.707;
  float bar = max(abs(y - 0.657 + 0.93 * x * x) - (0.038 - 0.068 * x), x - 0.253);
  float jewel = (x + abs(y - 0.652) - 0.087) * 0.707;
  float d = min(min(steel, min(cap, grip)), min(bar, jewel));
  float glint = 1.0 - smoothstep(0.02, 0.085, abs(y - p_shine - q.x * 0.67));
  vec3 metal = mix(c0, c1, smoothstep(-0.006, 0.006, q.x));
  metal = mix(metal, c1, smoothstep(0.67, 0.78, x / w));
  metal = mix(metal, c2, (1.0 - smoothstep(0.008, 0.016, x)) * smoothstep(0.2, 0.28, y));
  metal = mix(metal, c1, glint);
  if (grip < steel) metal = mix(c2, c0, smoothstep(0.1, 0.52, sin(y * 135.0 + q.x * 28.0)));
  if (bar < min(steel, grip)) metal = mix(c2, c1, step(0.66, y + 0.93 * x * x));
  if (jewel < 0.0 || cap < 0.0) {
    float bevel = min(jewel, cap);
    metal = mix(c2, mix(c0, c1, step(0.0, q.x)), smoothstep(-0.023, -0.015, bevel));
  }
  if (p_image > 0.5) {
    metal = mix(metal, c2, 0.24 + 0.21 * crest);
    float gap = 0.062 * (crest - 0.91) + 0.007 * sin(25.0 * uv.x + p_phase);
    d = max(d, gap - 0.05 * smoothstep(0.51, 0.67, y));
  }
  return vec4(inked(metal, d * 4.5), fillw(d, 0.095));
}`,
});
