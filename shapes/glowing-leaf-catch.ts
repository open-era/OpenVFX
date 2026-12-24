import { defineShape } from '../core/index.ts';

/** One lobe of the trap leaf, drawn in its own plane: hinge along the bottom edge, toothed dome with glowing veins. */
export const trapLeaf = defineShape({
  name: 'glowleaf-lobe',
  about: 'One half of a hinged trap leaf: a toothed dome with a bright midrib, glowing veins and a luminous throat.',
  params: { teeth: 4, tooth: 0.26, side: 1, lume: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x, uv.y * p_side);
  float s = clamp(p.x, 0.0, 1.0);
  float dome = 0.52 * pow(max(sin(3.14159265 * s), 0.0), 0.62) * (1.0 - 0.18 * s);
  float tn = max(p_teeth, 0.0);
  float wave = 1.0 - p_tooth * (1.0 - abs(2.0 * fract(s * tn) - 1.0));
  float h = dome * wave;
  float d = max(max(p.y - h, -p.y), max(-p.x, p.x - 1.0));
  float inside = fill(d);
  // glowing midrib along the hinge and three ribs fanning into the dome
  float vein = 1.0 - smoothstep(0.0, 0.04, abs(p.y - 0.045) - 0.02);
  for (int i = 0; i < 3; i++) {
    float x0 = 0.2 + 0.25 * float(i);
    float line = abs(p.y - (0.035 + 1.05 * (p.x - x0))) * 0.69 - 0.02;
    float mask = smoothstep(x0 - 0.02, x0 + 0.04, p.x) * smoothstep(0.0, 0.06, h - p.y - 0.02);
    vein = max(vein, (1.0 - smoothstep(0.0, 0.04, line)) * mask);
  }
  float mouth = exp(-p.x * 4.2) * smoothstep(0.0, 0.16, h);
  float lume = clamp(p_lume, 0.0, 1.4);
  vec3 col = mix(c1, c0, smoothstep(-0.26, -0.02, d));
  col = mix(col, c2, 0.5 * lume * mouth);
  col = mix(col, c2, 0.8 * vein);
  vec3 rgb = inked(col, d);
  float glowA = EDGE * 0.5 * lume * halo(max(d, 0.0), 0.3);
  rgb = mix(rgb, c2, clamp(glowA, 0.0, 1.0) * 0.7);
  return vec4(rgb, max(inside, glowA));
}`,
});

/** A small glowing winged bug with a bright body and two fluttering wings, seen from above. */
export const lureBug = defineShape({
  name: 'glowleaf-bug',
  about: 'A small glowing bug: bright oval body, round head and two swept wings that flutter with flap.',
  params: { flap: 0.5, glow: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 a = vec2(abs(uv.x), uv.y);
  vec2 b = (a - vec2(0.0, -0.05)) / vec2(0.26, 0.43);
  float body = (length(b) - 1.0) * 0.26;
  float head = length(a - vec2(0.0, 0.43)) - 0.21;
  float coreD = min(body, head);
  float ang = 0.22 + 0.9 * p_flap;
  vec2 v = a - vec2(0.04, 0.2);
  vec2 w = vec2(v.x * cos(ang) - v.y * sin(ang), v.x * sin(ang) + v.y * cos(ang));
  float wing = (length(w / vec2(0.5, 0.2)) - 1.0) * 0.2;
  float d = min(coreD, wing);
  float bodyA = fillw(coreD, 0.16);
  float inside = max(bodyA, fillw(wing, 0.22));
  vec3 col = mix(c0, c1, bodyA);
  col = mix(col, c2, 0.35 * bodyA * (1.0 - smoothstep(0.0, 0.5, length(b))));
  vec3 rgb = inked(col, d);
  float glowA = EDGE * 0.55 * p_glow * halo(max(d, 0.0), 0.22);
  rgb = mix(rgb, c2, clamp(glowA, 0.0, 1.0) * 0.7);
  return vec4(rgb, max(inside, glowA));
}`,
});
