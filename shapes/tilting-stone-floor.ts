import { defineShape } from '../core/define.ts';

// Invert the bank and perspective divide before cutting the courses. All the
// wear, joints and mineral streaks then stay attached to their own stones.
export const bankedPavers = defineShape({
  name: 'banked-pavers',
  about: 'Chipped, staggered courses of dressed stone on a banking ground plane.',
  params: { bank: 0, pitch: 0.69, rows: 5, bevel: 0.08, grain: 1, bed: 0, depth: 0.09 },
  glsl: `vec4 shape(vec2 uv) {
    float h = uv.y - uv.x*p_bank + p_depth*p_bed;
    float inv = 1.0 / (1.0 - 0.47*h);
    vec2 slab = vec2(uv.x, h / p_pitch)*inv;
    vec2 bounds = abs(slab) - vec2(0.656, 0.70);
    float rim = max(max(bounds.x,bounds.y), (bounds.x+bounds.y+0.046)*0.707);
    vec2 tiles = (slab+vec2(0.656,0.70))*vec2((p_rows-1.0)/1.312,p_rows/1.40);
    float row = floor(tiles.y);
    tiles.x += mod(row,2.0)*0.50;
    vec2 id = floor(tiles) + p_grain;
    float grade = hash21(id);
    vec2 q = fract(tiles)-0.5;
    vec2 side = abs(q)-0.5;
    float chip = vnoise(tiles*8.0+p_grain);
    float joint = max(max(side.x,side.y), (side.x+side.y+0.055+0.18*grade)*0.707);
    float edge = max(joint, rim*p_rows*0.72) + 0.012 + 0.084*chip*chip;
    float bedEdge = max(rim,(abs(q.x)-0.49)*0.24);
    if (p_bed > 0.5) {
      float band = 0.33 + 0.24*grade + 0.13*chip;
      vec3 rock = mix(c1,c0,0.18+0.30*grade)*band;
      rock *= 1.0 - 0.52*fillw(-bedEdge-0.009,0.045);
      return vec4(inked(rock,rim*2.0),fillw(rim,0.15));
    }
    float mottling = vnoise(tiles*3.2+p_grain);
    float light = 0.42 + 0.35*grade + 0.12*mottling + 0.08*chip + 0.13*slab.y;
    vec3 rock = mix(c1,c0,light)*(0.66+0.27*grade+0.11*chip);
    float seam = q.x + 0.32*q.y + 0.42*(mottling-0.5) + 0.20*(chip-0.5);
    float crack = fillw(abs(seam)-0.028,0.042)*smoothstep(-0.14,0.21,q.y)*step(0.55,grade);
    rock *= 1.0 - 0.77*crack;
    float facet = step(-p_bevel,edge);
    float lit = step(0.0,side.x>side.y ? -q.x : q.y);
    rock = mix(rock,mix(c1*0.48,mix(c0,c2,0.82),lit),facet);
    rock = mix(rock,c1*0.24,fillw(-edge*0.24,0.04));
    return vec4(inked(rock,rim*3.0),fillw(rim,0.15));
  }`,
});

export const pivotShadow = defineShape({
  name: 'pivot-shadow',
  about: 'The unbanked footprint under the hinge provides a fixed reference for the moving viewpoint.',
  params: { pitch: 0.61 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = vec2(uv.x,uv.y/p_pitch)/(1.0-0.47*uv.y);
    vec2 edge = abs(q)-vec2(0.65,0.69);
    float d = max(max(edge.x,edge.y),(edge.x+edge.y+0.064)*0.707);
    vec3 shade = mix(c0,c1,0.38+0.25*q.y)*0.25;
    return vec4(inked(shade,2.0*d),fillw(d,0.32));
  }`,
});

export const floorDrift = defineShape({
  name: 'floor-drift',
  about: 'A delayed lateral camera slide and roll, easing back to the original framing.',
  warp: true,
  params: { slide: 0, roll: 0 },
  glsl: `vec2 warp(vec2 uv) {
    vec2 p = uv * vec2(ASPECT,1.0);
    return (vec2(-p_slide, 0.24*p_slide) + vec2(p.y,-p.x)*p_roll) / (1.0+0.42*dot(p,p));
  }`,
});
