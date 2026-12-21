import { defineShape } from '../core/define.ts';

/** A side view through the bell, with radial canals ending at the scalloped lip. */
export const jellyBell = defineShape({
  name: 'jelly-bell',
  about: 'A fluted jellyfish bell with a luminous rolled margin and curved radial canals.',
  params: { charge: 0, flutes: 8 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x / 0.89;
  float y = (uv.y + 0.33) / 1.12;
  float shell = length(vec2(x, max(y, 0.0))) - 1.0;
  float fold = cos(3.141593 * p_flutes * x);
  float lip = -0.31 - 0.13 * (1.0 - x*x) - 0.044 * fold;
  float rim = uv.y - lip;
  float d = max(shell, -rim);
  float turn = x / max(0.22, sqrt(max(0.0, 1.0 - y*y)));
  float rib = abs(sin(1.570796 * p_flutes * turn));
  float canal = (1.0 - smoothstep(0.035, 0.19, rib)) * (1.0 - smoothstep(0.6, 0.94, y));
  float edge = 1.0 - smoothstep(0.0, 0.19, abs(shell));
  float roll = 1.0 - smoothstep(0.045, 0.125, abs(rim - 0.09));
  float glint = length((uv - vec2(-0.33, 0.47)) * vec2(2.1, 4.8));
  vec3 skin = mix(c1, c0, clamp(0.18 + 0.48*y + 0.28*edge + 0.12*fold, 0.0, 1.0));
  skin = mix(skin, c2, (0.68 - 0.21*EDGE)*canal + 0.19*edge);
  skin = mix(skin, mix(c0, c2, 0.28 + 0.72*p_charge), roll);
  skin = mix(skin, c2, 0.75*(1.0 - smoothstep(0.15, 0.4, glint)));
  float film = 1.0 - EDGE * 0.53 * (1.0 - max(max(roll, canal), edge));
  return vec4(inked(skin, d), fillw(d, 0.25) * film);
}`,
});
