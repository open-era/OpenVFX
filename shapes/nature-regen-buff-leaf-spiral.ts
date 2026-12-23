// Custom shape for nature.regen-buff-leaf-spiral: a gently turning three-leaf sorrel sprout emblem with glowing
// central veins and a warm bud that pulses softly on each full turn.
import { defineShape } from '../core/define.ts';

/**
 * A symmetric sorrel sprout rosette turning smoothly by `spin` whole turns per period (read from U so the loop is
 * exact). c0 is the main leaf blade, c1 the sunlit/secondary blend, and c2 the vein & bud accent when `recol` > 0.
 */
export const sorrelSprout = defineShape({
  name: 'nature-sorrel-sprout',
  about: 'A turning three-leaf sorrel sprout rosette with glowing veins and a central bud that pulses on each turn.',
  thin: '',
  params: {
    radius: 0.76,
    leaves: 3,
    spin: 1,
    turn: 0,
    pulse: 0,
    recol: 0,
    bloom: 0.8,
  },
  glsl: `float nsSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  float rot = 6.2831853 * (p_spin * U + p_turn);
  // Note: core rot2(a) is column-major mat2(c, -s, s, c), which rotates clockwise by +a.
  vec2 q = rot2(-rot) * uv;
  float n = clamp(floor(p_leaves + 0.5), 2.0, 5.0);
  float cell = 6.2831853 / n;
  float ang = atan(q.y, q.x);
  float k = floor(ang / cell + 0.5);
  // Rotate clockwise by +k*cell so every symmetric sector maps cleanly onto the +x axis.
  vec2 lq = rot2(k * cell) * q;

  // Plump pointed sorrel leaf blade along +x with a gentle botanical swell.
  float r = clamp(p_radius, 0.2, 0.86);
  float t = clamp((lq.x - 0.08) / max(r - 0.08, 0.05), 0.0, 1.0);
  float lw = r * 0.34 * sin(t * 3.1415926) * (0.64 + 0.46 * (1.0 - t));
  float dLeaf = length(vec2(lq.x - mix(0.08, r, t), lq.y)) - lw;

  // Small central bud uniting the three leaves cleanly.
  float dBud = length(q) - r * 0.24;
  float d = nsSmin(dLeaf, dBud, 0.045);

  // Delicate glowing midrib vein down the centre of each sorrel leaf.
  float dVein = length(vec2(lq.x - clamp(lq.x, 0.12, r * 0.76), lq.y)) - 0.025;
  float veinMask = fillw(dVein, 0.16) * (1.0 - smoothstep(-0.02, 0.02, d));
  float budMask = smoothstep(r * 0.28, r * 0.05, length(q));

  float warm = clamp(p_pulse, 0.0, 1.0);
  float rc = clamp(p_recol, 0.0, 1.0);

  // Unrecoloured: rich fresh sorrel leaf gradient with bright sunlit core veins; recoloured: blends c0, c1, c2.
  vec3 leafBase = mix(c0 * 0.70, c0, smoothstep(0.0, 0.78, t));
  vec3 leafCol = mix(leafBase, mix(c0, c1, 0.58 * smoothstep(0.22, 0.95, t)), rc);
  vec3 detailCol = mix(c1, c2, rc);
  vec3 col = mix(leafCol, detailCol, clamp(veinMask * (0.55 + 0.40 * warm) + budMask * (0.50 + 0.45 * warm), 0.0, 1.0));

  float bodyA = fillw(d, 0.42);
  float rimGlow = EDGE * p_bloom * (0.32 + 0.55 * warm) * halo(max(d, 0.0), 0.20)
    * (1.0 - smoothstep(0.84, 0.99, length(uv)));
  float a = max(bodyA, rimGlow);
  vec3 rgb = mix(mix(c0, detailCol, 0.35 + 0.35 * warm), inked(col, d), clamp(bodyA / max(a, 1e-4), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});
