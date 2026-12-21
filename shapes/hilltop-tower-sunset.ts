import { defineShape } from '../core/define.ts';

/** All passes share the same horizon, so the sun can sink behind the silhouette. */
export const hilltopDusk = defineShape({
  name: 'hilltop-dusk',
  about: 'A setting disc in streaked evening light, a ridge of watchtowers and their sunlit edges.',
  params: { layer: 0, phase: 0, radius: 0.36, sunX: 0.16, sunY: 0.2, slope: 0.54,
    height: 1, rim: 0.015, light: 1, drift: 0 },
  glsl: `
float crest(float x) {
  float r = abs(x + 0.13);
  return -0.045 - p_slope * (0.42*r + 0.58*r*r)
    + 0.025*sin(11.0*x+p_phase) + 0.012*sin(35.0*x) + 0.006*sin(81.0*x);
}
float stone(vec2 q, float w, float h, float spire) {
  float x = abs(q.x);
  float shaft = max(x - w * (0.83 - 0.13*q.y/h), q.y - h);
  float ledge = max(x-w, abs(q.y-h+0.022)-0.038);
  float teeth = max(min(x-0.016, abs(x-w+0.016)-0.016),abs(q.y-h-0.037)-0.034);
  float roof = max(q.y-h-0.17+1.34*x, h-q.y);
  float cap = mix(teeth, min(roof,max(x-0.008,abs(q.y-h-0.17)-0.048)),spire);
  return max(-q.y-0.14,min(shaft,min(ledge,cap)));
}
float arch(vec2 q) {
  return max(length(vec2(q.x,max(q.y,0.0)))-0.019,-q.y-0.055);
}
vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  vec2 ray = uv - vec2(p_sunX,p_sunY);
  float sun = length(ray) - p_radius;
  float edge = length(uv * vec2(1.0,1.09)) - 0.94;
  float mask = fillw(edge,0.23);
  float warm = 1.0 - smoothstep(-0.18,0.87,y);
  float beam = halo(max(0.0,sun),0.32);
  float streak = y + 0.015*sin(8.0*x+p_drift) + 0.008*sin(19.0*x-p_drift);
  float wisp = abs(fract(5.8*streak+0.48)-0.5) - 0.085*cos(5.0*x+p_drift+34.0*y+p_phase);
  float veil = fillw(wisp,0.09);
  if (p_layer < 0.5) {
    float band = clamp(warm*0.85 + 0.26*beam,0.0,1.0);
    if (EDGE < 0.2) band = floor(band*7.0)/7.0;
    vec3 sky = mix(c0*0.52,c1,smoothstep(0.0,0.82,band));
    sky = mix(sky,c2,clamp(band*band*0.88+veil*0.21,0.0,1.0));
    float crag = y+0.31-0.24*abs(x)-0.057*sin(x*16.0+p_phase)-0.018*sin(42.0*x);
    sky = mix(sky,mix(c0,c1,0.32)*0.71,fillw(crag,0.15));
    return vec4(inked(sky*p_light,edge*2.0),mask);
  }
  if (p_layer < 1.5) {
    float elevation = smoothstep(-p_radius,p_radius,ray.y);
    vec3 disc = mix(c0,c1,elevation)*(1.06+0.75*elevation);
    disc = mix(disc,c2,0.36*veil + 0.25*(1.0-smoothstep(0.0,0.04,abs(sun))));
    return vec4(disc,mask*fillw(sun,0.18));
  }
  vec2 a = uv - vec2(-0.52,crest(-0.52));
  vec2 b = uv - vec2(-0.18,crest(-0.18));
  vec2 c = uv - vec2(0.43,crest(0.43));
  float h = 0.43*p_height;
  float towers = min(stone(a,0.092,h*0.82,0.0),min(stone(b,0.115,h,1.0),stone(c,0.09,h*0.78,0.0)));
  float hill = y-crest(x);
  float skyline = min(hill,towers);
  float windows = min(arch(a-vec2(0.0,h*0.82-0.105)),min(arch(b-vec2(0.0,h-0.11)),arch(c-vec2(0.0,h*0.78-0.105))));
  if (p_layer < 2.5) {
    float ledges = smoothstep(-0.56,-0.02,hill);
    vec3 rock = mix(c0,c1,0.18+0.27*ledges)*(0.13+0.22*ledges);
    float spur = y + 0.53 - 0.19*x - 0.05*sin(9.0*x+p_phase) - 0.012*sin(42.0*x);
    rock = mix(rock,c0*0.11,fillw(spur,0.18));
    rock = mix(rock,c2,fillw(windows,0.06)*(1.0-smoothstep(-0.08,0.35,p_sunY)));
    return vec4(inked(rock,edge*2.0),mask*fillw(skyline,0.09));
  }
  float hot = clamp(beam*0.68+0.34,0.0,1.0);
  float gleam = stroke(skyline,p_rim*(1.03+0.62*hot));
  float shine = halo(abs(skyline),p_rim*3.0)*EDGE*0.44*hot;
  vec3 trim = mix(mix(c0,c1,hot),c2,0.36+0.32*hot);
  return vec4(trim*p_light,mask*max(gleam,shine));
}`,
});
