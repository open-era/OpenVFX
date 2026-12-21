import { defineShape } from '../core/define.ts';

const bond = { rows: 8, joint: 0.011, grain: 1, dusk: 0 };

// Both passes sample the same relief. A recessed mortar bed catches the projection
// a little farther up the wall than the front face of the brick beside it.
const masonry = `
  float wall = max(abs(uv.x)-0.94, abs(uv.y)-0.78);
  float h = 1.56 / p_rows;
  vec2 course = (uv + vec2(0.94,0.78)) / vec2(2.22*h,h);
  course.x += 0.5*mod(floor(course.y),2.0);
  vec2 cell = floor(course);
  vec2 local = (fract(course)-0.5)*vec2(2.22*h,h);
  float fired = hash21(cell+vec2(p_grain,3.5));
  float grit = vnoise(uv*vec2(34.0,56.0)+p_grain);
  float recess = max(p_joint,0.56*PIXEL);
  vec2 edge = abs(local)-vec2(1.11*h,0.5*h)+recess+0.012;
  float seam = length(max(edge,vec2(0.0))) + min(max(edge.x,edge.y),0.0) - 0.012 + (grit-0.5)*0.009;
  float face = fillw(seam,0.055);
  float rim = smoothstep(-0.024,0.0,seam)*smoothstep(-0.02,0.02,local.y-0.25*local.x);
  vec3 clay = mix(c1,c0,0.33+0.61*fired);
  clay = mix(clay,c2,0.12+0.28*(1.0-fired)+0.38*rim);
  clay *= (0.91+0.18*grit)*(0.93-0.15*uv.x+0.08*uv.y-0.16*p_dusk);
  vec3 bed = mix(c1,c0,0.23)*(0.46+0.12*grit);
`;

export const eveningBond = defineShape({
  name: 'evening-bond', about: 'Staggered kiln brick with rounded arrises and a recessed mortar bed.',
  params: { ...bond, face: 1 },
  glsl: `vec4 shape(vec2 uv) {
    ${masonry}
    vec3 surface = mix(bed,clay,p_face);
    return vec4(inked(surface,wall),fillw(wall,0.1)*mix(1.0,face,p_face));
  }`,
});

export const fenceShade = defineShape({
  name: 'evening-fence-shade', about: 'A row of spearhead shadows rooted along a sill and stretching over the masonry relief.',
  params: { ...bond, bars: 5, breadth: 0.18, lean: 0.3, reach: 1.38, depth: 0.8, shift: 0 },
  glsl: `vec4 shape(vec2 uv) {
    ${masonry}
    float spacing = 1.88 / p_bars;
    float y = uv.y+0.78-(1.0-face)*0.018;
    float along = (uv.x-p_lean*y)/spacing + 0.5*p_bars - p_shift;
    float post = floor(along);
    float x = abs(fract(along)-0.5)*spacing;
    float top = p_reach*(0.96+0.04*hash21(vec2(post,p_grain)));
    float halfBar = spacing*p_breadth*0.5;
    float shaft = max(x-halfBar,y-0.86*top);
    float spear = (x/(halfBar*2.35)+abs(y/top-0.9)*10.0-1.0)*halfBar;
    float collar = max(x-1.65*halfBar,abs(y-0.775*top)-0.02*top);
    float rail = abs(y-0.6*p_reach)-0.034*p_reach;
    float d = min(rail,min(shaft,min(spear,collar)));
    float penumbra = min(halfBar*0.73,0.005+0.015*max(y,0.0));
    float shade = 1.0-smoothstep(-penumbra,penumbra,d);
    vec3 brick = mix(bed,clay,face);
    vec3 shadow = mix(brick,c1*0.29,0.19)*(1.0-0.82*p_depth*shade);
    return vec4(shadow,fillw(max(wall,d-penumbra*0.55),0.06));
  }`,
});
