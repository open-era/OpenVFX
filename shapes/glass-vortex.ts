import { defineShape } from '../core/define.ts';

// Orthographic view of a depression in the glass. Its depth is one at the throat,
// with a level tangent at the lip. Both images follow the same twisted surface.
const funnel = `vec2 unwind(vec2 q, float depth) {
  float a = p_twist * depth;
  return vec2(q.x*cos(a) + q.y*sin(a), q.y*cos(a) - q.x*sin(a));
}`;

export const glassTorsion = defineShape({
  name: 'glass-torsion', about: 'An anchored twist through the thickness of a lens, splitting the colours slightly.',
  warp: true, channels: [1.025, 1, 0.975], params: { radius: 2, twist: 4 },
  glsl: `${funnel}
vec2 warp(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float depth = 1.0 - smoothstep(0.0, max(0.0001, UNIT * p_radius), length(q));
  return (unwind(q, depth) - q) * 0.5;
}`,
});

export const glassBevel = defineShape({
  name: 'glass-vortex-bevel', about: 'Tinted glass with a cut outer edge and light caught on opposite corners.',
  params: { rim: 0.045 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 b = abs(uv) - vec2(0.84, 0.78);
  float d = length(max(b, vec2(0.0))) + min(max(b.x,b.y),0.0) - 0.09;
  float bevel = max(p_rim, 1.1*PIXEL);
  float edge = abs(d + bevel*0.5) - bevel*0.5;
  float line = fillw(edge, 0.06);
  float facet = smoothstep(-0.75, 0.75, uv.y-uv.x);
  vec3 tint = mix(c0, c1, facet);
  vec3 cut = mix(c1, c2, smoothstep(0.55, 1.35, abs(uv.y-uv.x)));
  float film = EDGE < 0.2 ? 0.0 : fill(d)*0.19;
  return vec4(mix(tint,cut,line), max(film,line));
}`,
});

export const glassImage = defineShape({
  name: 'glass-vortex-image', about: 'A window reflected down a twisting funnel, with a second grazing reflection.',
  params: { twist: 4, radius: 0.83, pitch: 0.35, tilt: 0.2, drift: 0, shine: 0 },
  glsl: `${funnel}
vec4 shape(vec2 uv) {
  float r = length(uv);
  float depth = 1.0 - smoothstep(0.0, p_radius, r);
  vec2 q = unwind(uv,depth) * (1.0 + depth * 0.7);
  q.x += q.y * p_tilt + p_drift;
  vec2 b = abs(uv) - vec2(0.77,0.71);
  float pane = length(max(b,vec2(0.0))) + min(max(b.x,b.y),0.0) - 0.08;
  if (p_shine > 0.5) {
    float pair = min(abs(q.x+0.49)-0.052,abs(q.x+0.36)-0.014);
    float ray = min(max(pair,abs(q.y-0.16)-0.57),max(abs(q.x-0.53)-0.028,abs(q.y+0.18)-0.48));
    float mask = fillw(max(ray,pane), 0.07);
    return vec4(mix(c0,c1,smoothstep(-0.4,0.54,q.y)),mask);
  }
  float bar = abs(fract(q.x/p_pitch + 0.5)-0.5)*p_pitch;
  float gap = min(0.038 + 0.016*depth, p_pitch*(0.093 + 0.052*depth));
  float lights = max(gap-bar, gap+0.008-abs(q.y-0.13*q.x-0.11));
  float box = max(abs(q.x)-0.71,abs(q.y-0.02)-0.67);
  float d = max(pane,max(box,lights));
  float face = smoothstep(-0.45,0.62,q.y+0.44*q.x);
  vec3 tint = mix(c0,c1,face);
  tint = mix(tint,c2,0.78*smoothstep(-0.18,0.27,-q.x)*smoothstep(-0.57,0.48,q.y));
  vec3 glass = mix(tint,c0,depth*0.66);
  float opacity = EDGE < 0.2 ? 1.0 : 0.44+0.36*face;
  return vec4(glass,fillw(d,0.09)*opacity);
}`,
});
