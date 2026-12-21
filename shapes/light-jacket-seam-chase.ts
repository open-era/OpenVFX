import { defineShape } from '../core/define.ts';

export const seamTip = defineShape({
  name: 'light-jacket-seam-tip',
  about: 'A pinpoint of light and its fabric reflection in a single soft pool.',
  params: { reach: 0.26 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - p_reach;
  float edge = fillw(d,0.06);
  float pool = EDGE * 0.72 * pow(max(0.0,1.0-r),2.0);
  vec3 col = mix(c0,c1,1.0-smoothstep(0.01,p_reach,r));
  return vec4(col,max(edge,pool));
}`,
});

export const jacket = defineShape({
  name: 'light-jacket-seam-chase',
  about: 'A zip jacket with a raised collar, ribbed cuffs and inset pocket welts.',
  params: { pleats: 6, collar: 0.8, pivotX: 0, pivotY: 0, halfX: 1, halfY: 1, pass: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // Panels are sampled in the whole jacket's own coordinates around their own centre, so the
  // torso, each sleeve and the raised collar can stand at different depths and still line up.
  // The defaults (pivot 0, half 1, pass 0) draw the whole jacket unchanged.
  vec2 q = uv * vec2(p_halfX, p_halfY) + vec2(p_pivotX, p_pivotY);
  float x = abs(q.x);
  float y = q.y;
  float waist = 0.405 + 0.037*smoothstep(-0.55,0.18,y);
  float shoulder = 0.635 - 0.34*x;
  float body = max(max(x-waist, y-shoulder), -0.77-y);
  float side = x + 0.244*y - 0.605;
  float cuff = y + 0.609 - 0.22*side;
  float arm = max(max(abs(side) - (0.127 + 0.042*smoothstep(-0.56,0.35,y)), -cuff), y-shoulder);
  arm = max(arm, x + 0.53*y - 0.84);
  float neck = max(x-0.188-0.12*(y-0.52), y-p_collar+0.24*x);
  neck = max(neck,0.435-y);
  float dFull = min(min(arm,body),neck);
  float panel = x - 0.27 - 0.034*sin(4.2*y) + 0.54*max(y-0.19,0.0);
  float ribs = 0.5+0.5*cos(p_pleats*32.0*x);
  float band = max(1.0-step(-0.652,y),step(cuff,0.091)*step(arm,0.0));
  float shade = 0.36 + 0.14*smoothstep(-0.6,0.5,y) + 0.09*cos(x*19.0+y*3.5);
  shade -= 0.15*smoothstep(-0.01,0.025,panel);
  shade += step(arm,0.0)*(0.12+0.092*cos(side*24.0));
  shade = mix(shade,0.31+0.15*ribs,band);
  float sleeve = step(arm,0.0) * (1.0-band);
  vec3 cloth = mix(c0,c2,0.18*smoothstep(-0.012,0.012,panel)+0.82*sleeve)*(shade+0.21*sleeve);
  float lapel = y-0.39-1.05*x;
  cloth = mix(cloth, c1*0.55, step(0.0,lapel));
  cloth = mix(cloth, c0*0.18, step(0.0,y-0.455-1.53*x));
  float piping = max(abs(lapel)-0.012,x-0.194);
  float welt = max(abs(y+0.354-1.24*(x-0.143))-0.022,abs(x-0.143)-0.061);
  float trim = min(piping,welt);
  trim = min(trim,max(abs(y+0.65)-0.012,x-waist));
  trim = min(trim,max(abs(cuff-0.094)-0.013,arm));
  cloth = mix(cloth, c1*0.76,fillw(trim,0.025));
  float zip = max(x-0.026,y-0.39);
  cloth = mix(cloth,c0*0.16,fillw(zip,0.034));
  float teeth = max(x-0.012, y-0.39);
  cloth = mix(cloth,c2*(0.34+0.34*step(0.55,fract(24.0*y))),fillw(teeth,0.023));
  float pullTab = max(x-0.031,abs(y-0.331)-0.054);
  cloth = mix(cloth,c2,fillw(pullTab,0.045));
  float dPart = p_pass < 0.5 ? dFull : (p_pass < 1.5 ? body : (p_pass < 3.5 ? arm : neck));
  float mask = 1.0;
  if (p_pass > 1.5 && p_pass < 2.5) mask = step(0.0,q.x);
  else if (p_pass > 2.5 && p_pass < 3.5) mask = step(0.0,-q.x);
  return vec4(inked(cloth,dFull*2.0),fillw(dPart,0.08)*mask);
}`,
});
