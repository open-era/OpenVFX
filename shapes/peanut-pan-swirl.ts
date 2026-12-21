import { defineShape } from '../core/define.ts';

export const skillet = defineShape({
  name: 'peanut-skillet',
  about: 'A seasoned skillet with a spun well, brushed shoulder and a rolled lip.',
  params: { glint: 0, turn: 0, streak: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - 0.96;
  float key = dot(uv, vec2(-0.68, 0.73));
  float brush = 0.018 * sin(184.0*r + key*2.0);
  vec3 well = c0 * (0.38 + 0.15*r + brush) + c1 * (0.075 + 0.04*key);
  float angle = atan(uv.y,uv.x+0.00001)-p_turn;
  float wave = cos(3.0*angle + 0.7);
  float arc = stroke(r-0.49-0.06*sin(3.0*angle),0.028)*smoothstep(0.04,0.96,wave);
  well = mix(well,c2,0.72*arc*p_streak);
  float bevel = smoothstep(0.72,0.90,r);
  vec3 col = mix(well, c2 * (0.62 - 0.27*key), bevel);
  float reflection = smoothstep(0.32, 0.86, abs(key + p_glint));
  col = mix(col, c1 * (0.34 + 0.53*reflection), stroke(r-0.88,0.042));
  col = mix(col, c2, stroke(r-0.912,0.023)*reflection);
  col = mix(col, c0*0.28, smoothstep(0.92,0.94,r));
  return vec4(inked(col,d*2.0), fillw(d,0.22));
}`,
});

export const skilletGrip = defineShape({
  name: 'peanut-skillet-grip',
  about: 'A riveted grip with a metal socket and a hanging eye.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(max(abs(uv.x)-0.64,0.0), uv.y*0.40);
  float edge = length(q) - 0.29;
  float eye = length(vec2(uv.x-0.62,uv.y*0.40)) - 0.107;
  float d = max(edge,-eye);
  vec3 grip = mix(c0*0.34,c0*0.83,smoothstep(-0.55,0.48,uv.y));
  vec3 col = mix(grip,c1*(0.7+uv.y*0.35),1.0-smoothstep(-0.36,-0.32,uv.x));
  col = mix(col,c2,fillw(length(vec2(uv.x+0.14,uv.y*0.40))-0.075,0.14));
  col = mix(col,c1,stroke(eye-0.034,0.035));
  return vec4(inked(col,d*1.7),fillw(d,0.3));
}`,
});

export const roastPeanut = defineShape({
  name: 'roast-peanut',
  about: 'Two unequal, pinched lobes with a raised seam and crisscross shell ridges.',
  params: { roll: 0, toast: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * 1.35;
  q.y -= 0.07*sin(3.5*q.x) + 0.05*q.x;
  float a = length((q+vec2(0.38,0.0))*vec2(0.84,1.0))-0.444;
  float b = length((q-vec2(0.37,0.0))*vec2(0.92,1.0))-0.47;
  float h = max(0.0, 0.24-abs(a-b));
  float d = min(a,b) - h*h/0.96;
  float v = q.y + p_roll*0.14;
  float seam = stroke(v-0.034*sin(5.0*q.x),0.037);
  vec2 lattice = sin(12.0*vec2(q.x+v,q.x-v)+q.x*q.x);
  float ridge = smoothstep(0.77,0.98,max(lattice.x,lattice.y));
  float lightness = clamp(-d*2.4 + 0.63*q.y - 0.14*q.x,0.0,1.0);
  vec3 skin = mix(c0,c1,0.22*p_toast) * (0.49+0.57*lightness);
  skin = mix(skin,c2,(0.1*ridge+0.34*seam+0.26*smoothstep(0.74,0.96,lightness)));
  skin = mix(skin,c1*0.26,smoothstep(-0.075,-0.025,d));
  return vec4(inked(skin,d),fillw(d,0.42));
}`,
});
