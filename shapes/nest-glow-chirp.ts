import { defineShape } from '../core/index.ts';

// A ground-plane woven twig bowl: crossing sticks and hoops around a hollow heart that lights with each chirp.
export const nestBowl = defineShape({
  name: 'nest-bowl',
  about: 'A round woven nest seen from above, its twigs and hollow heart glowing in a wave.',
  params: { radius: 0.8, hollow: 0.44, twigs: 22, weave: 5, pulse: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x) / 6.28318530718;
  float ta = ang + 0.5;
  float outer = max(0.2, p_radius);
  float inner = outer * clamp(p_hollow, 0.15, 0.85);
  float pulse = clamp(p_pulse, 0.0, 1.0);
  float seed = PLAY * 41.0;
  // Fan of woven sticks around the bowl, each with its own length and thickness.
  float spokeN = max(4.0, floor(p_twigs + 0.5));
  float s = ta * spokeN;
  float ci = floor(s);
  float cf = fract(s) - 0.5;
  float h1 = hash21(vec2(mod(ci, spokeN), 3.7 + seed));
  float h2 = hash21(vec2(mod(ci, spokeN), 9.1 + seed));
  float h3 = hash21(vec2(mod(ci, spokeN), 14.9 + seed));
  float arc = abs(cf) * (6.28318530718 * max(r, 0.05) / spokeN);
  float halfW = 0.023 + 0.021 * h1;
  float r0 = inner * (0.60 + 0.38 * h2);
  float r1 = outer * (0.86 + 0.26 * h3);
  float dStick = max(arc - halfW, max(r0 - r, r - r1));
  // Wobbly woven hoops crossing the sticks.
  float hoops = max(3.0, floor(p_weave + 0.5));
  float stepR = (outer - inner) / hoops;
  float wob = 0.014 * sin(ta * 6.28318530718 * 2.0 + seed) + 0.008 * sin(ta * 6.28318530718 * 5.0 - seed);
  float ringC = (r + wob - inner) / stepR;
  float ringD = abs(fract(ringC + 0.5) - 0.5) * stepR;
  float hoopW = 0.024 + 0.008 * sin(ta * 6.28318530718 * 3.0 + seed);
  float dHoop = max(ringD - hoopW, max(inner - r, r - outer));
  // Hollow floor of the bowl.
  float dFloor = r - inner * 0.96;
  float d = min(min(dStick, dHoop), dFloor);
  // The glow sweeps around the rim with the chirp and beats in the hollow.
  float wave = 0.5 + 0.5 * cos(6.28318530718 * (2.0 * (ta - U) + 1.25 * r));
  float lit = pulse * (0.34 + 0.66 * wave);
  float heart = 1.0 - smoothstep(0.0, inner * 0.85, r);
  float beat = 0.26 + 0.74 * pulse * (0.62 + 0.38 * cos(6.28318530718 * 2.0 * U));
  float grain = 0.5 + 0.5 * sin(ta * 6.28318530718 * spokeN * 0.5 + r * 26.0 + seed);
  vec3 floorCol = mix(c1, c0, 0.24 + 0.32 * grain);
  floorCol = mix(floorCol, c2, clamp(heart * beat * 1.15, 0.0, 1.0));
  vec3 twigCol = mix(c0, c1, 0.12 + 0.46 * h1);
  twigCol = mix(twigCol, c2, clamp(lit, 0.0, 1.0));
  vec3 hoopCol = mix(c1, c0, 0.42 + 0.25 * sin(ta * 6.28318530718 * 4.0 + seed));
  hoopCol = mix(hoopCol, c2, clamp(lit * 0.88, 0.0, 1.0));
  vec3 col = floorCol;
  if (dStick <= dHoop && dStick <= dFloor) col = twigCol;
  else if (dHoop <= dFloor) col = hoopCol;
  return vec4(inked(col, d * 2.4), fillw(d, 0.18));
}`,
});
