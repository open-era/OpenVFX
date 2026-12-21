import { defineShape } from '../core/define.ts';

export const pierPaving = defineShape({
  name: 'pier-paving',
  about: 'Weathered, staggered stone slabs with a narrow seaward coping course.',
  params: { grain: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(1.08,1.08);
  float chips = vnoise(uv*26.0 + p_grain);
  float outline = max(abs(q.x),abs(q.y))-1.0 + .035*(chips-.5);
  float cap = 1.0-step(-.72,q.x);
  vec2 grid = vec2((q.x+.72)*1.75,(q.y+1.0)*2.0);
  grid.x += .5*mod(floor(grid.y),2.0);
  if (cap > .5) grid = vec2((q.x+1.0)/.28,(q.y+1.0)*1.5);
  float quarry = hash21(floor(grid)+p_grain);
  vec2 slab = fract(grid)-.5;
  vec2 bevel = (abs(slab)-.438)*vec2(mix(.57,.28,cap),mix(.5,.667,cap));
  float joint = length(max(bevel,vec2(0.0))) + min(max(bevel.x,bevel.y),0.0) - .024 + .024*(chips-.5);
  float d = max(joint,outline);
  float edge = smoothstep(-.058,-.01,d)*(.55-.42*slab.x+.38*slab.y);
  vec3 rock = mix(c0,c1,.13+.24*quarry+.14*chips);
  rock = mix(rock, c2, .32*edge+.11*cap);
  rock = mix(rock, vec3((rock.r+rock.g+rock.b)/3.0), .56);
  rock *= (.52+.22*quarry+.2*chips+.19*cap);
  return vec4(inked(rock, d*2.6),fillw(d,.12));
}`,
});

export const pierWash = defineShape({
  name: 'pier-wash',
  about: 'An irregular travelling sheet of water with lacy holes, foam scallops and long streaks of current.',
  params: { front: 0, back: -1, width: .68, froth: .09, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x,uv.y/p_width);
  vec2 drift = vec2(q.x-p_front*.83,q.y);
  float cell = vnoise(drift*vec2(9.,6.)+p_phase);
  float lace = vnoise(drift*vec2(25.,17.)+p_phase);
  float veins = vnoise(drift*vec2(5.,23.)+p_phase);
  float leading = q.x - p_front + .26*q.y*q.y + .09*(cell-.52) + .035*(lace-.5) + .052*(veins-.5);
  float receding = p_back-q.x+.14*q.y*q.y + .16*(veins-.46);
  float side = (abs(q.y)-.9)*.52 + .14*(cell-.5) + .08*(lace-.5);
  float rim = max(leading,side);
  float d = max(rim,receding);
  float thin = smoothstep(-.45,0.,receding);
  float hole = (.19*thin+.055)-(.6*lace+.4*veins);
  d = max(d, hole*.18);
  float froth = max(rim+1.08*p_froth, receding+.19*p_froth) + p_froth*(1.5*lace + .85*cell - 1.1);
  float foam = smoothstep(-.012,.007,froth);
  float bands = smoothstep(.43,.74,veins*.7+cell*.3);
  vec3 water = mix(c1,c0,.25+.4*bands+.19*lace);
  water = mix(water,c2,.12+.19*smoothstep(.65,.82,veins)+.69*foam);
  water = mix(water,c2,smoothstep(-.02,-.005,rim));
  return vec4(inked(water, d*4.0),fillw(d,.15));
}`,
});
