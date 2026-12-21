import { defineShape } from '../core/define.ts';

export const frozenLip = defineShape({
  name: 'frozen-lip',
  about: 'A rolling edge of roof ice with a travelling reflection along its upper bevel.',
  params: { phase: 0, gleam: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float s = uv.x / 1.86 + 0.5;
  float y = uv.y - 0.16*sin(15.0*s+p_phase) - 0.113*cos(27.0*s);
  float rim = 0.41 + 0.07*sin(36.0*s) + 0.045*cos(55.0*s+p_phase);
  float d = max(abs(y)-rim, (abs(uv.x)-0.93)*5.0 + 0.45*y*y);
  float shine = smoothstep(0.68,1.0,cos(12.0*s-p_gleam));
  vec3 ice = mix(c1,c0,smoothstep(-0.32,0.09,y));
  ice = mix(ice,c2,smoothstep(0.08,0.16,y)*(0.55+0.45*shine));
  return vec4(inked(ice,d),fillw(d,0.35));
}`,
});

export const pendantIce = defineShape({
  name: 'pendant-ice',
  about: 'Tapered ice with offset growth ledges and a narrow moving reflection on the front ridge.',
  params: { grain: 0, turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float t = (0.9 - uv.y) / 1.8;
  float level = 5.0 * t + p_grain;
  float lip = fract(level);
  float terrace = smoothstep(0.68, 0.96, lip) - smoothstep(0.96, 1.0, lip);
  float w = (0.84 - 0.24 * smoothstep(0.1, 0.48, t) + 0.075 * terrace) * max(0.0, 1.0-t);
  float x = uv.x - 0.045 * sin(13.0 * t + p_grain) * (1.0-t);
  float d = max(abs(x)-w, max(uv.y-0.9+0.1*abs(x), -uv.y-0.9));
  float side = x / max(w, 0.03);
  float ridge = -0.18 + 0.25*p_turn + 0.18*t;
  float plane = smoothstep(ridge-0.025, ridge+0.025, side);
  vec3 ice = mix(c0, c1, 0.15 + 0.74*plane);
  ice = mix(ice, c2, 0.75 * smoothstep(0.6, 0.69, side));
  float glass = abs(side - ridge + 0.19 - 0.1*lip);
  float edge = (1.0-smoothstep(0.07, 0.15, glass)) * smoothstep(0.05,0.2,t);
  float cut = smoothstep(0.75,0.85,fract(level+0.23*x)) * (1.0-smoothstep(0.85,0.98,fract(level+0.23*x)));
  ice = mix(ice, c2, max(edge, cut * (0.4 + 0.35*plane)));
  return vec4(inked(ice,d), fillw(d,0.26));
}`,
});
