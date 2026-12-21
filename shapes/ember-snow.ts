import { defineShape } from '../core/define.ts';

/** Wind-carved lips on a patch of snow, seen along the ground normal. */
export const emberSnow = defineShape({
  name: 'ember-snow',
  about: 'Two overlapping banks of powder with broken blue undersides and crystalline highlights.',
  params: { ripple: 1, glint: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float seed = 6.283185 * PLAY;
  float roll = p_ripple * (0.1*sin(6.0*x+seed) + 0.045*sin(14.0*x-2.0*seed));
  vec2 q = vec2(x, uv.y-roll);
  float edge = length(q*vec2(1.1, 1.42)) - 0.93;
  edge += 0.055*(vnoise(uv*vec2(11.0,5.0)+seed)-0.5);
  float fold = uv.y + 0.13 + 0.21*sin(x*4.4+seed) + 0.06*sin(x*9.0);
  float lip = smoothstep(0.0, 0.04, fold) * (1.0-smoothstep(0.04,0.29,fold));
  float rim = smoothstep(-0.27,-0.09,edge) * (1.0-smoothstep(-0.15,0.04,q.y));
  float grain = vnoise(uv*vec2(50.0,19.0)+seed);
  vec3 snow = mix(c0,c1,0.08+0.12*grain+0.28*smoothstep(0.04,0.65,q.y));
  snow = mix(snow,c2,clamp(0.59*lip+0.73*rim,0.0,1.0));
  vec2 cell = uv*vec2(17.0,7.0);
  float salt = hash21(floor(cell)+seed);
  vec2 s = abs(fract(cell)-0.5);
  float ice = max(s.x,s.y)+min(s.x,s.y)*3.0;
  float shine = 0.5+0.5*cos(6.283185*(U+salt*4.0));
  snow = mix(snow,c0,step(0.72,salt)*fillw(ice-0.35*shine*p_glint,0.1));
  return vec4(inked(snow,edge*1.9),fillw(edge,0.18));
}`,
});
