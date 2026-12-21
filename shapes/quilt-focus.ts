import { defineShape } from '../core/define.ts';

// All three passes use the same cloth coordinates. Only the optical footprint changes over time.
export const quiltFocus = defineShape({
  name: 'quilt-focus',
  about: 'Padded diamonds with a moving depth of field, inset embroidery and running stitch.',
  params: { folds: 2.4, loft: 0.88, patches: 4.2, stitches: 6, phase: 0, focus: 0, aperture: 0.34, tilt: 0.3, part: 0, framing: 0.96, stratum: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 point = uv / max(p_framing,0.001);
  float wave = (point.x + 0.13*point.y + 0.062*sin(4.3*point.y+p_phase))*3.14159*p_folds + p_phase;
  float ridge = sin(wave);
  float bend = p_loft*(0.067*ridge + 0.016*sin(2.0*wave+0.6));
  vec2 cloth = vec2(point.x + 0.024*sin(5.0*point.y+p_phase), point.y - bend - 0.048*point.x);
  vec2 edge = abs(cloth) - vec2(0.798,0.563);
  float outline = length(max(edge,vec2(0.0))) + min(max(edge.x,edge.y),0.0) - 0.087;
  float depth = point.x + p_tilt*point.y + 0.55*bend;
  float sharp = 1.0 - smoothstep(0.28,1.32,abs(depth-p_focus)/p_aperture);
  float blur = 1.0 - sharp;
  float cover = mix(fillw(outline,0.11),1.0-smoothstep(-0.045,0.045,outline),blur*EDGE);
  vec2 q = vec2(cloth.x + 0.039*p_loft*cos(wave), cloth.y*1.16);
  vec2 grid = vec2(q.x+q.y, q.y-q.x)*(0.354*p_patches) + vec2(0.53,0.47);
  vec2 cell = fract(grid)-0.5;
  vec2 borders = 0.5-abs(cell);
  float seam = min(borders.x,borders.y);
  float aa = max(0.008, PIXEL*p_patches*0.23);
  float lightness = 0.78 + p_loft*(0.17*cos(wave-0.35) + 0.11*ridge - 0.08*cos(2.0*wave));
  float puff = smoothstep(0.0,0.25,seam);
  // Nest the batting under each crest. Thread belongs only to the uppermost
  // surface at its cloth coordinate so the pattern stays single in projection.
  float relief = (0.38 + 0.36*ridge + 0.26*puff) * smoothstep(0.045,0.18,-outline);
  float level = min(3.0,floor(4.0*relief));
  if (p_part < 0.5) {
    if (p_stratum > 0.5) cover *= smoothstep(p_stratum-0.35,p_stratum+0.35,4.0*relief);
  } else if (abs(level-p_stratum) > 0.5) return vec4(0.0);
  float shade = lightness * (1.0 - (0.42-0.33*blur)*(1.0-puff));
  if (p_part < 0.5) {
    // Filter each axis of the pieced fabric separately as the lens falls out of focus.
    vec2 panels = sin(grid*3.14159);
    float spread = aa + 0.045 + 1.22*blur;
    vec2 dye = smoothstep(vec2(-spread),vec2(spread),panels);
    vec3 rowA = mix(c0,c1,dye.x);
    vec3 rowB = mix(c2,c0,dye.x);
    vec3 fabric = mix(rowA,rowB,dye.y);
    // The unfocused petals merge into a soft spot rather than vanishing altogether.
    float impression = 1.0-smoothstep(0.025,0.38,length(cell));
    fabric = mix(fabric,mix(c2,c0,0.38),0.34*impression*blur);
    float nap = sin(148.0*q.x)*sin(137.0*q.y);
    fabric *= shade*(1.0+0.09*sharp*nap*(1.0-smoothstep(0.008,0.023,PIXEL)));
    float hem = abs(outline+0.045);
    fabric = mix(fabric,c1*lightness,1.0-smoothstep(0.012,0.023+0.03*blur,hem));
    return vec4(inked(fabric,outline*2.7),cover);
  }
  float inset = fillw(outline+0.073,0.05);
  if (p_part < 1.5) {
    // Four pointed petals sit inside each padded diamond.
    vec2 leaf = vec2(max(abs(cell.x),abs(cell.y)),min(abs(cell.x),abs(cell.y)));
    float petal = abs(leaf.x-0.168)*0.53 + leaf.y - 0.082;
    float motif = min(petal,length(cell)-0.058);
    vec3 silk = mix(c0,c2,step(0.0,cell.x*cell.y));
    silk = mix(silk,c1,1.0-smoothstep(0.008,0.03,-motif));
    float mask = fillw(motif*0.55 + (0.52-sharp)*0.047,0.05);
    return vec4(silk*lightness,mask*inset*sharp);
  }
  float along = borders.x < borders.y ? grid.y : grid.x;
  float dash = abs(fract(along*p_stitches)-0.5);
  float thread = max(abs(seam-0.063)-max(0.018,aa*0.62),(dash-0.31)/p_stitches);
  float binding = max(abs(outline+0.045)-0.007, (abs(fract((cloth.x+cloth.y)*15.0)-0.5)-0.3)/15.0);
  float yarn = max(fillw(thread*0.55,0.043)*inset,fillw(binding,0.035)*cover);
  vec3 twist = mix(c0,c2,0.24+0.18*sin(along*31.416*p_stitches));
  return vec4(twist*lightness,yarn*sharp);
}`,
});
