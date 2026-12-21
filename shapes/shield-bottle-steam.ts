import { defineShape } from '../core/define.ts';

/** A cut-glass bottle with a rolled lip. The liquid moves inside the glass, not with its reflections. */
export const wardFlask = defineShape({
  name: 'ward-flask',
  about: 'A round potion bottle with an open mouth, a rocking meniscus and a drop of reflected light.',
  params: { level: -0.1, rock: 0, offset: 0.25 },
  glsl: `vec4 shape(vec2 uv) {
  uv = uv*(1.0+p_offset)+vec2(0.0,p_offset);
  float x = abs(uv.x);
  float y = uv.y;
  vec2 bulb = uv + vec2(0.0,0.23);
  float body = max(length(bulb)-0.625,-0.78-y);
  float neck = max(x-0.213,abs(y-0.47)-0.31);
  float join = max(0.14-abs(body-neck),0.0);
  float d = min(body,neck)-join*join/0.56;
  vec2 lip = abs(uv-vec2(0.0,0.72))-vec2(0.244,0.054);
  float rim = length(max(lip,vec2(0.0)))+min(max(lip.x,lip.y),0.0)-0.067;
  d = min(d,rim);
  float surface = y-p_level-p_rock*uv.x-0.14*x*x;
  float inside = max(body+0.084,surface);
  float lens = 1.0-smoothstep(0.36,0.61,length(bulb-vec2(-0.1,0.06)));
  vec3 glass = mix(c1,c0,0.14+0.37*lens);
  vec3 elixir = mix(c0,c1,0.46*smoothstep(0.12,0.62,length(bulb-vec2(-0.15,0.03))));
  vec3 col = mix(glass,elixir,fillw(inside,0.1));
  float line = max(abs(surface+0.012)-0.029,body+0.077);
  float crescent = max(abs(length(bulb)-0.507)-0.032,abs(uv.x+0.421)+abs(y-0.055)*0.45-0.133);
  float gleam = min(crescent,length(uv-vec2(-0.504,-0.155))-0.042);
  gleam = min(gleam,max(abs(uv.x+0.123)-0.029,abs(y-0.469)-0.101));
  col = mix(col,c2,0.8*fillw(min(line,gleam),0.08));
  col = mix(col,c0,fillw(rim,0.15));
  col = mix(col,c2,fillw(max(abs(y-0.773)-0.024,x-0.244),0.07));
  col = mix(col,c1,fillw(length(vec2(uv.x,4.2*(y-0.779)))-0.208,0.11));
  return vec4(inked(col,d),fillw(d,0.4));
}`,
});

/** Sloped shoulders and a pointed keel keep the shield distinct from a circular aura. */
export const vapourWard = defineShape({
  name: 'vapour-ward',
  about: 'A translucent escutcheon with a double bevel and light skating around its edge.',
  params: { rim: 0.065, angle: 0, mist: 0.12 },
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float y = uv.y;
  float shoulder = (y-0.87+0.30*x)*0.958;
  float keel = (0.51*x+0.8*x*x-0.89-y)*inversesqrt(1.0+pow(0.51+1.6*x,2.0));
  float d = max(max(shoulder,keel),x-0.74);
  float edge = abs(d+0.5*p_rim)-0.5*p_rim;
  float inset = abs(d+p_rim+0.047)-0.18*p_rim;
  float beam = dot(uv,vec2(cos(p_angle),sin(p_angle)));
  vec3 metal = mix(c0,c1,smoothstep(0.0,1.0,-d/p_rim));
  metal = mix(metal,c2,0.87*smoothstep(0.53,0.78,beam));
  float band = min(edge,inset);
  float sheen = p_mist*fill(d)*(0.3+0.7*smoothstep(-0.5,0.0,d));
  float frame = fillw(band,0.1);
  vec3 col = mix(c1,metal,frame);
  return vec4(col,max(frame,sheen));
}`,
});
