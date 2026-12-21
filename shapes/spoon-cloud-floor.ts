import { defineShape } from '../core/define.ts';

/** The spoon travels through a fixed window whose lower edge is the cloud surface. */
export const dippingSpoon = defineShape({
  name: 'dipping-spoon',
  about: 'A rolled metal lip, concave bowl and flared handle cut off by the cloud deck.',
  params: { height: 1, lean: 0.4, bowl: 1, gleam: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(0.0, p_height);
  float sn = sin(p_lean), cs = cos(p_lean);
  vec2 p = vec2(cs*q.x-sn*q.y, sn*q.x+cs*q.y);
  float h = clamp((p.y+0.28)/0.98, 0.0, 1.0);
  float w = 0.047 + 0.044*h*h*h + 0.012*(1.0-h);
  float stem = length(vec2(p.x, p.y-clamp(p.y,-0.31,0.69)))-w;
  vec2 bowl = vec2(p.x/(0.248*p_bowl), (p.y+0.495)/0.345);
  bowl.x *= 1.0+0.18*bowl.y;
  float r = length(bowl);
  float d = min(stem, (r-1.0)*0.245);
  float bevel = clamp(0.5 + 0.5*p.x/w, 0.0, 1.0);
  vec3 metal = mix(c1,c0,smoothstep(0.06,0.48,bevel));
  metal = mix(metal,c2,smoothstep(0.55,0.78,bevel));
  float sweep = abs(p.y - p_gleam - p.x*0.8);
  metal = mix(metal,c2,0.8*(1.0-smoothstep(0.01,0.09,sweep)));
  float facing = clamp(0.55+0.68*bowl.x-0.45*bowl.y,0.0,1.0);
  vec3 rim = mix(c0,c2,smoothstep(0.0,0.55,facing));
  vec3 inside = mix(c1,c0,smoothstep(0.24,1.05,1.0-facing+0.2*r));
  float glint = abs(length(bowl-vec2(-0.10,0.09))-0.61);
  inside = mix(inside,c2,(1.0-smoothstep(0.018,0.09,glint))*smoothstep(0.45,0.9,facing));
  vec3 cup = mix(inside,rim,smoothstep(0.77,0.85,r));
  metal = mix(metal,cup,1.0-smoothstep(0.96,1.0,r));
  d = max(d,-0.91-uv.y);
  return vec4(inked(metal,d*2.3),fillw(d,0.17));
}`,
});

/** Two banks meet on the ground plane, with the nearer shadow under their crests. */
export const cloudShelf = defineShape({
  name: 'spoon-cloud-shelf',
  about: 'Overlapping tufts with a shaded underside and a light-catching upper edge.',
  params: { phase: 0, parting: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float d = 3.0;
  float light = 0.0;
  for (int i=0; i<7; i++) {
    float j = float(i)-3.0;
    float f = j*2.73+p_phase;
    float bump = 0.18*sin(f) + 0.09*cos(j*1.6+p_phase);
    vec2 v = vec2(uv.x-j*0.221-0.036*sin(f),uv.y*1.16-0.44*bump-p_parting*abs(j)*0.05);
    v.x *= 2.95;
    float radius = 0.61+bump-0.023*abs(j);
    float edge = length(v)-radius;
    float blend = max(0.0,0.16-abs(d-edge));
    d = min(d,edge)-blend*blend/0.64;
    light = max(light,1.0-length(v-vec2(-0.10,0.34))/(radius*1.75));
  }
  light = 0.58*light+0.42*smoothstep(-0.5,0.52,uv.y);
  vec3 paint = mix(c1,c0,smoothstep(0.02,0.47,light));
  paint = mix(paint,c2,smoothstep(0.42,0.87,light));
  return vec4(inked(paint,d),fillw(d,0.38));
}`,
});
