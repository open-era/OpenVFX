import { defineShape } from '../core/define.ts';

export const gridCrest = defineShape({
  name: 'water-grid-crest',
  about: 'A square wave with rounded elbows and a moving reflection along each tile.',
  params: { radius: 0.6, width: 0.1, tiles: 9, gap: 0.1, age: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 a = abs(uv);
  float r = p_radius;
  float bevel = min(0.09, 0.27*r);
  vec2 q = a - vec2(r - bevel);
  float wave = length(max(q, vec2(0.0))) + min(max(q.x,q.y),0.0) - bevel;
  // Each corner owns half a tile on each of the two sides it joins.
  float along = (a.x > a.y ? uv.y : uv.x) / max(r, 0.001);
  float cell = 0.5*(1.0+along)*p_tiles;
  float seam = abs(fract(cell) - 0.5);
  float glint = 0.5 + 0.5*cos(6.2831853*(along + p_phase - p_age) + 1.8*uv.y);
  float dry = smoothstep(0.54, 1.0, p_age);
  float span = max(0.0, 1.0-p_gap-dry*(1.32-0.32*glint));
  float w = p_width*(0.88+0.22*glint);
  float tile = max(abs(wave)-0.5*w, (0.5*(1.0-span)-seam)*2.0*r/p_tiles);
  float thread = abs(wave+0.18*w) - 0.115*w + 0.09*dry;
  float d = min(tile,thread);
  float ridge = smoothstep(-0.32,0.22,wave/max(w,0.0001));
  vec3 paint = mix(c1,c0,ridge);
  paint = mix(paint,c2,smoothstep(0.51,0.95,glint)*ridge);
  float coverage = fillw(d, 0.12)*smoothstep(0.0,0.08,span);
  return vec4(paint,coverage);
}`,
});

export const gridRaindrop = defineShape({
  name: 'water-grid-raindrop',
  about: 'A tapered bead with a deep rim, a reflected foot and a pin of sky.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float tip = smoothstep(-0.25,0.93,uv.y);
  vec2 p = vec2(uv.x/(1.0-0.88*tip), (uv.y+0.25)/(0.77+0.73*tip));
  float d = max(length(p)-0.77,uv.y-0.89);
  float gleam = length((uv-vec2(-0.26,0.0))*vec2(1.0,0.72));
  vec3 body = mix(c1,c0,0.92-smoothstep(0.28,0.85,length(p-vec2(0.05,-0.17))));
  body = mix(body,c2,max(fillw(gleam-0.15,0.16),0.72*smoothstep(0.41,0.68,-p.y)));
  return vec4(inked(body,d),fill(d));
}`,
});
