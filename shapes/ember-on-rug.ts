import { defineShape } from '../core/define.ts';

// A charred ember lump resting on the rug: a lumpy, flat-bottomed coal with glowing fracture veins that cool.
export const emberCinder = defineShape({
  name: 'ember-on-rug-cinder',
  about: 'A flat-bottomed charcoal ember lump whose glowing fracture veins cool as its heat falls to zero.',
  params: { heat: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(0.94, 1.14);
  float r = length(q);
  float a = atan(q.y, q.x);
  float lump = 0.82 + 0.085 * sin(a * 3.0 + 0.8 + PLAY * 2.4) + 0.05 * cos(a * 5.0 - 0.5 + PLAY * 1.3)
             + 0.025 * sin(a * 7.0 + PLAY * 5.1);
  float d = max(r - lump, -(q.y + 0.64));
  float inside = 1.0 - smoothstep(lump * 0.42, lump * 0.98, r);
  float flatFace = 1.0 - smoothstep(-0.82, 0.06, q.y);
  float grain = vnoise(q * 9.0 + vec2(PLAY * 5.0, 4.1));
  float veinA = abs(vnoise(q * 4.1 + vec2(PLAY * 8.0, 2.3)) - 0.5);
  float veinB = abs(vnoise(q * 6.5 - vec2(3.7 + PLAY * 6.0, 1.1)) - 0.5);
  float crack = max(1.0 - smoothstep(0.015, 0.095, veinA), 0.7 * (1.0 - smoothstep(0.02, 0.075, veinB)));
  crack *= smoothstep(0.0, 0.1, lump - r);
  float hot = clamp(p_heat, 0.0, 1.0);
  float pocket = smoothstep(0.42, 0.88, vnoise(q * 3.1 + vec2(PLAY * 3.0, 7.0)));
  vec3 crust = mix(c1 * 0.34, c0 * 0.52, 0.10 + 0.22 * grain + 0.20 * flatFace);
  float glowAmt = clamp((crack * 1.15 + pocket * 0.16 * inside) * hot, 0.0, 1.0);
  vec3 molten = mix(c0, c2, clamp(0.15 + 0.25 * inside + 0.5 * crack, 0.0, 1.0));
  vec3 col = mix(crust, molten, glowAmt);
  float rim = smoothstep(-0.14, 0.0, d) * (1.0 - step(0.0, d)) * hot;
  col = mix(col, mix(c0, c2, 0.45), rim * 0.32);
  return vec4(inked(col, d), fill(d));
}`,
});

// The warm pool of light the ember throws onto the rug: a soft glow in soft styles, a solid flat ellipse in flat ones.
export const emberLight = defineShape({
  name: 'ember-on-rug-light',
  about: 'A soft elliptical pool of warm light cast on the rug fibres by an ember, solid in flat themes.',
  params: { power: 1.6 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float flatStyle = 1.0 - step(0.2, EDGE);
  float t = clamp(1.0 - r, 0.0, 1.0);
  vec3 col = mix(c0, c1, smoothstep(0.0, 0.55, t));
  col = mix(col, c2, smoothstep(0.48, 0.96, t) * 0.9);
  // A faint woven pile under the light, so it reads as light on the rug rather than a flat puddle.
  float pile = 0.9 + 0.1 * vnoise(uv * vec2(21.0, 29.0) + vec2(PLAY * 7.0, 1.7));
  col *= pile;
  float soft = pow(t, p_power) * (1.0 - smoothstep(0.9, 1.0, r));
  float solid = fill(r - 0.93);
  return vec4(col, mix(soft, solid, flatStyle));
}`,
});
