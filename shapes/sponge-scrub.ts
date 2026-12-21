import { defineShape } from '../core/define.ts';

export const glazedTile = defineShape({
  name: 'scrub-glazed-tile',
  about: 'Bevelled ceramic with a pair of window reflections travelling over the clean glaze.',
  params: { shine: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv) - vec2(0.825, 0.57);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.085;
  float edge = fillw(d+0.045,0.13);
  float lip = smoothstep(-0.1,0.1,uv.y-uv.x*0.5);
  float x = uv.x - 0.42*uv.y + 1.4 - 2.8*p_shine;
  float streak = fillw(abs(x)-0.085,0.18) + fillw(abs(x-0.18)-0.018,0.06);
  vec3 glaze = mix(c0,c1,0.26 + 0.20*uv.y + 0.10*uv.x);
  glaze = mix(glaze,c2,0.5*streak);
  vec3 bevel = mix(c0*0.58,c2,lip*0.75);
  return vec4(inked(mix(bevel,glaze,edge),2.0*d),fillw(d,0.22));
}`,
});

export const mineralScale = defineShape({
  name: 'scrub-mineral-scale',
  about: 'Dried hard-water rings and flaking chalk, cut away by the current and previous sponge passes.',
  params: { head: 0, row: 0, direction: 1, reach: 0.53, pad: 0.49, crust: 0.5, grain: 0, band: 0.16 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv + vec2(p_grain, 0.4*p_grain);
  float rough = vnoise(p*32.0) - 0.5;
  float drift = vnoise(p*8.0) - 0.5;
  vec2 cell = p*vec2(3.6,3.8) + 0.13*drift;
  vec2 f = fract(cell) - 0.5;
  float ring = abs(length(f)-0.32-0.06*rough);
  float mineral = 0.55*drift + 0.34*rough + 0.25*fillw(ring-0.043,0.1);
  float deposit = length(uv/vec2(p_reach+0.18,0.48)) - 0.98 + 0.36*drift + 0.12*rough;
  // Overlapping tide lines survive even where the centre of a water spot has dried clear.
  vec2 spot = vec2(uv.x/(p_reach+0.18),uv.y*1.9);
  float tide = min(abs(length(spot-vec2(0.26,0.13))-0.53),abs(length(spot+vec2(0.28,0.19))-0.45));
  float chalkLine = tide*0.5 - 0.024 + 0.036*rough + 0.045*drift;
  float crust = max(deposit*0.35, min(chalkLine, (0.24 - p_crust*0.42 - mineral + 0.08*fillw(tide-0.1,0.1))*0.24));
  float ahead = (uv.x-p_head)*p_direction - 0.58*p_pad;
  float drag = 0.024*(vnoise(vec2(uv.x*18.0,p_grain))-0.5) + 0.016*sin(uv.x*7.0);
  float cleared = min(max(ahead, p_row-uv.y-p_band+drag), p_row-uv.y+p_band+drag);
  float d = max(max(crust,abs(uv.y)-0.48), -cleared + 0.024*rough);
  vec3 chalk = mix(c1,c0,clamp(0.66+0.48*mineral+0.2*rough,0.0,1.0));
  chalk = mix(c2,chalk,0.48+0.52*fillw(crust+0.014,0.04));
  return vec4(chalk,fillw(d,0.06));
}`,
});

export const scouringPad = defineShape({
  name: 'scrub-scouring-pad',
  about: 'A porous, rounded sponge with a compressed foam wall and a coarse scouring layer beneath.',
  params: { squeeze: 0.1, pores: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv;
  p.x -= 0.18*p.y;
  float h = 0.37 - p_squeeze;
  vec2 q = abs(p-vec2(0.0,0.12)) - vec2(0.63,h-0.14);
  float top = length(max(q,0.0)) + min(max(q.x,q.y),0.0) - 0.15;
  vec2 wall = vec2(q.x,abs(p.y+0.055)-h-0.035);
  float body = length(max(wall,0.0)) + min(max(wall.x,wall.y),0.0) - 0.15;
  vec2 a = p*vec2(5.2,5.9)*p_pores + 4.0*PLAY;
  float r = hash21(floor(a));
  vec2 hole = fract(a)-0.5 + 0.36*(vec2(r,hash21(floor(a)+3.1))-0.5);
  float pit = length(hole) - 0.08 - 0.21*r;
  float holes = fillw(pit,0.25);
  float rim = fillw(length(hole-vec2(0.0,-0.085))-0.12-0.2*r,0.22);
  vec3 face = mix(c0,c2,0.17 + 0.18*p.y + 0.48*rim);
  face = mix(face,c0*0.45,0.77*holes);
  face = mix(face,c2,0.64*fillw(abs(top+0.045)-0.017,0.05)*smoothstep(-0.18,0.35,p.y));
  float strip = fillw(body+0.13+0.025*vnoise(uv*40.0),0.07);
  vec3 side = mix(c1*0.58,c0*(0.65+0.13*r),strip);
  return vec4(inked(mix(side,face,fillw(top,0.16)),body),fillw(body,0.2));
}`,
});

export const sudsEdge = defineShape({
  name: 'scrub-suds-edge',
  about: 'Scalloped soap bubbles piled along the edge of a moving sponge.',
  params: { froth: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv*vec2(5.0,5.0);
  p.x += 0.46*floor(p.y) + PLAY;
  float n = hash21(floor(p)+vec2(PLAY));
  vec2 b = fract(p)-0.5 + (0.5 - n)*vec2(0.16,-0.2);
  float r = min(0.49,(0.22+0.26*n)*p_froth);
  float d = length(b)-r;
  float bank = length((uv-b*0.2)*vec2(1.04,1.36))-0.78;
  float edge = (length(b) - r*(1.0-smoothstep(0.09,0.24,abs(bank))))*0.2;
  edge = max(edge, abs(bank)-0.24);
  vec3 soap = mix(c0,c1,fillw(d+0.085,0.12)*0.68);
  soap = mix(soap,c2,fillw(length(b-vec2(-0.09,0.11))-0.073,0.1));
  return vec4(soap,fillw(edge,0.048));
}`,
});
