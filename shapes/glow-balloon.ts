import { defineShape } from '../core/define.ts';

/** A plump glowing balloon with a tied knot, soft luminous halo and glossy curved highlights. */
export const glowBalloon = defineShape({
  name: 'glow-balloon',
  about: 'A plump glowing balloon with a tied knot, bright rim and soft halo around its body.',
  params: {
    /** Soft halo strength in soft themes and rim brightening in every theme. */
    halo: 0.85,
    /** Strength of the curved glossy highlight and its catchlight. */
    gloss: 0.9,
    /** 0 to 1 pull-taut swell: stretches the body slightly and brightens its rim before the pop. */
    taut: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float taut = clamp(p_taut, 0.0, 1.0);

  // Plump balloon body, slightly narrower toward the tied neck, centered to leave room for the knot and halo.
  vec2 q = uv - vec2(0.0, 0.06);
  q.y /= 1.0 + 0.07 * taut;
  float belly = 1.0 - 0.21 * clamp(-q.y * 1.4, 0.0, 1.0);
  vec2 e = vec2(q.x / (0.60 * max(belly, 0.72)), q.y / 0.66);
  float rr = length(e);
  float dBody = (rr - 1.0) * 0.58;

  // Cinched neck and flared knot below the body.
  vec2 kp = q - vec2(0.0, -0.73);
  float kw = 0.046 + 0.048 * clamp(-kp.y * 12.0 + 0.45, 0.0, 1.0);
  float dKnot = max(abs(kp.y) - 0.080, abs(kp.x) - kw);
  float dNeck = max(abs(q.y + 0.63) - 0.062, abs(q.x) - 0.078);
  float d = min(dBody, min(dKnot, dNeck));

  float body = fill(d);
  float haloAmt = 0.0;
  if (EDGE > 0.2) {
    haloAmt = clamp(EDGE * p_halo * 0.55 * halo(max(d, 0.0), 0.23), 0.0, 0.8);
  }
  if (body < 0.004 && haloAmt < 0.004) return vec4(c0, 0.0);

  // Spherical lighting from the upper left: bright face in c0, deeper cheek in c1.
  vec2 n = q / vec2(0.60, 0.66);
  float nl = max(length(n), 0.001);
  float key = dot(n / nl, vec2(-0.55, 0.835));
  float shade = smoothstep(-0.85, 0.70, key);
  if (EDGE < 0.2) shade = 0.22 + 0.45 * step(-0.22, key) + 0.33 * step(0.38, key);
  vec3 col = mix(c1, c0, shade);

  // Luminous rim that brightens toward c2 and glows harder as the skin pulls taut before popping.
  float rim = smoothstep(0.55, 0.96, rr);
  col = mix(col, c2, clamp(rim * (0.24 + 0.30 * taut + 0.24 * p_halo), 0.0, 0.84));

  // Curved glossy window highlight and a small catchlight on the upper-left face.
  vec2 w = n - vec2(-0.26, 0.31);
  float arcD = abs(length(w * vec2(0.92, 1.15)) - 0.23) - 0.050;
  float arc = fillw(max(arcD, w.x - 0.06), 0.30);
  float dotD = length((n - vec2(-0.06, 0.42)) * vec2(0.90, 1.20)) - 0.048;
  float shine = clamp(max(arc, fillw(dotD, 0.35)) * p_gloss, 0.0, 1.0);
  col = mix(col, c2, shine * 0.90);

  // Faint reflected bounce on the lower bend of the balloon.
  float bounce = smoothstep(0.45, 0.95, rr) * (1.0 - smoothstep(-0.55, 0.05, n.y));
  col = mix(col, c0, bounce * 0.22);
  col = mix(col, c2, 0.10 * taut);

  vec3 haloCol = mix(c0, c2, 0.35);
  vec3 rgb = mix(haloCol, inked(col, d), body);
  return vec4(rgb, max(body, haloAmt));
}`,
});
