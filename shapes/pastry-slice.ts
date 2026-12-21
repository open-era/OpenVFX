import { defineShape } from '../core/define.ts';

/** Orthographic view of two rolled cylinders turning their cut ends toward the viewer. */
export const pastrySlice = defineShape({
  name: 'pastry-slice',
  about: 'Fluted pastry shells, a spiral of filling and a hot rim on each newly exposed face.',
  params: { open: 1, gap: 0.12, radius: 0.25, turns: 2.4, seed: 0, rim: 0, heat: 1, tinted: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float side = sign(uv.x);
  float x = abs(uv.x);
  float cut = p_open * p_gap;
  float r = p_radius;
  float w = r * (0.022 + 0.69 * p_open);
  float front = cut + w;
  float rear = 0.62 + cut * 0.9;
  float y = uv.y - (x-front)*0.21*p_open - side*0.041*p_open;
  float v = y/r;
  float crown = sqrt(max(0.0, 1.0-v*v));
  float grain = vnoise(uv*39.0 + p_seed) - 0.5;
  float bend = (x-front-w*crown) / max(0.1, rear-front);
  float fold = 0.5+0.5*cos(20.0*bend + 1.2*v + 0.5*side);
  float ridge = pow(fold, 4.0);
  float radius = r*(1.0-0.06*ridge) + 0.012*grain;
  float rearX = max(0.0,x-rear) / (0.54+0.17*p_open);
  float shell = length(vec2(rearX,y)) - radius;
  vec2 q = vec2((x-front)/w, v);
  float face = length(q);
  float endD = (face-1.0)*w + 0.008*grain;
  float d = mix(shell,min(max(shell,front-x),endD),smoothstep(0.0,0.08,p_open));
  if (p_rim > 0.5) {
    float band = abs(endD+0.006) - p_heat*(0.009+0.011*(1.0-EDGE)+0.009*fold);
    float hot = fillw(band,0.044);
    float aura = halo(max(0.0,band),0.083*p_heat+0.001);
    vec3 lightColor = mix(c0,c1,hot);
    return vec4(lightColor, max(hot,EDGE*0.82*aura)*smoothstep(0.0,0.15,p_heat));
  }
  float shine = smoothstep(0.36,0.86,v) * (1.0-ridge);
  vec3 toast = mix(c0*0.38, c1, p_tinted*0.86);
  vec3 pastry = mix(toast,c0,clamp(0.61+0.41*v-0.44*ridge+0.12*grain,0.0,1.0));
  pastry = mix(pastry,c2,0.51*shine*smoothstep(0.0,0.5,fold));
  float angle = atan(q.y,q.x+0.0001);
  float coil = face*p_turns - side*angle/6.2831853 + 0.055*grain;
  float jam = 1.0-smoothstep(0.095,0.17,abs(fract(coil)-0.5));
  vec3 dough = mix(c0,c2,0.49+0.18*grain);
  vec3 spiral = mix(dough,toast,0.9*jam);
  spiral = mix(spiral,toast,smoothstep(0.77,0.88,face));
  spiral = mix(spiral,c0,smoothstep(0.90,0.96,face));
  vec3 col = mix(pastry,spiral,fillw(endD,0.07)*smoothstep(0.03,0.4,p_open));
  return vec4(inked(col,1.9*d),fillw(d,0.18));
}`,
});
