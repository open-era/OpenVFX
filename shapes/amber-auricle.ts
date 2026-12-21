import { defineShape } from '../core/define.ts';

// Work in one ear's coordinates, with positive x towards the outside of the head.
export const auricle = defineShape({
  name: 'amber-auricle',
  about: 'Paired auricles, their inner folds and a pulse through branching vessels.',
  params: { layer: 0, spacing: 0.49, lean: 0.13, gauge: 0.023, forks: 5, phase: 0, surge: 0.7, roll: 0.1, seed: 1, side: 0, center: 0 },
  glsl: `float earOval(vec2 q, vec2 r) {
  return (length(q / r) - 1.0) * min(r.x, r.y);
}
float earJoin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b-a) / k, 0.0, 1.0);
  return mix(b, a, h) - k*h*(1.0-h);
}
float vessel(float y, float seed) {
  return 0.044 + 0.09*sin(5.2*y+0.53) + 0.022*sin(13.0*y+seed) + 0.009*sin(29.0*y+1.7*seed);
}
vec4 shape(vec2 rawUv) {
  vec2 uv = abs(p_side) > 0.5 ? vec2(rawUv.x * 0.5 + p_center, rawUv.y) : rawUv;
  float earSide = abs(p_side) > 0.5 ? sign(p_side) : sign(uv.x);
  if (abs(p_side) > 0.5 && uv.x * earSide < 0.0) return vec4(0.0);
  float seed = p_seed + 2.7*earSide;
  vec2 q = vec2(abs(uv.x)-p_spacing-p_lean*uv.y,uv.y);
  float bowl = earOval(q-vec2(0.0,0.226), vec2(0.373,0.565));
  float lobe = earOval(q-vec2(-0.043,-0.49), vec2(0.228,0.29));
  float d = earJoin(bowl,lobe,0.235);
  float cup = earOval(q-vec2(-0.14,-0.108),vec2(0.171,0.244));
  float notch = earOval(q-vec2(-0.346,-0.152),vec2(0.153,0.188));
  d = max(d,-notch);
  float y = q.y;
  float flow = p_phase - (y+0.68)*0.71;
  float pulse = p_surge * exp(-flow*flow*12.0) * smoothstep(0.0,0.1,U) * (1.0-smoothstep(0.9,1.0,U));
  if (p_layer < 0.5) {
    float fold = abs(d+p_roll);
    float lip = 1.0-smoothstep(0.0,p_roll*0.82,abs(d+p_roll*0.56));
    float ridge = 1.0-smoothstep(0.0,0.066,abs(cup-0.035));
    float arch = earOval(q-vec2(-0.055,0.232),vec2(0.234,0.36));
    ridge += (1.0-smoothstep(0.0,0.051,abs(arch)))*smoothstep(0.0,0.26,y-0.48*q.x);
    float shade = 0.26 + 0.11*y + 0.24*lip + 0.16*ridge + 0.13*pulse;
    shade *= 0.47 + 0.53*smoothstep(-0.028,0.02,cup);
    shade *= 0.69 + 0.31*smoothstep(0.0,0.039,fold);
    vec3 skin = mix(c1,c0,clamp(0.32+0.47*y+lip*0.41,0.0,1.0))*shade;
    skin += c2*0.1*ridge;
    return vec4(inked(skin,d),fillw(d,0.24));
  }
  if (p_layer < 1.5) {
    float rim = abs(d+p_roll*0.46);
    float bright = smoothstep(-0.61,0.44,y+0.32*q.x);
    float w = p_roll*(0.065+0.12*bright+0.11*pulse);
    float cover = stroke(rim,2.0*w);
    return vec4(mix(c0,c1,bright*0.55+pulse*0.23),cover);
  }
  float trunk = abs(q.x-vessel(y,seed));
  float branch = 1.0;
  for (int i=0; i<7; i++) {
    float n = float(i);
    float side = mod(n,2.0)*2.0-1.0;
    float start = -0.46 + n*0.84/max(p_forks-1.0,1.0) + 0.035*sin(seed+n*3.0);
    float reach = (0.23+0.072*sin(4.0*n+seed))*(1.0-0.25*start);
    float t = clamp((y-start)/reach,0.0,1.0);
    float x = vessel(start,seed) + side*(0.22*t+0.046*sin(t*4.8+n)*t+0.016*sin(t*8.0+seed)*t);
    float dist = length(vec2(0.74*(q.x-x),y-start-t*reach));
    float tip = max(t-0.46,0.0);
    float split = length(vec2(q.x-x+side*tip*0.29,y-start-t*reach));
    float twig = min(dist,split+0.18*p_gauge) + p_gauge*(0.11+0.33*t);
    branch = min(branch, mix(1.0,twig,step(n+0.5,p_forks)));
  }
  float vein = min(trunk,branch);
  float width = max(PIXEL*0.74,p_gauge*(1.05-0.24*y+0.58*pulse));
  float shell = max(d+p_roll*0.82, -y-0.66);
  float edge = max(vein-width,shell);
  float heat = clamp(0.12+0.85*pulse+0.14*cos(y*12.0+seed),0.0,1.0);
  float hot = 1.0-smoothstep(0.0,width*1.06,vein);
  float bleed = halo(max(edge,0.0),width*3.8) * fillw(d,0.14);
  vec3 col = mix(c0,max(c1,0.84*c0),0.67*heat*hot);
  col = mix(c2,col,0.48+0.52*hot)*(1.12+0.28*hot);
  return vec4(col,max(fillw(edge,0.039),EDGE*bleed*(0.36+0.38*pulse)));
}`,
});
