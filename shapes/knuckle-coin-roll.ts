import { defineShape } from '../core/define.ts';

// The four curled fingers are seen end on. Their crests share the coin's travel coordinate.
// `part` -1 draws the whole fist in one layer (the original drawing); 0 draws the palm and cuff; 1..4 each
// finger; 5 the thumb. The split parts carry the same colours and the same union ink outline, so they composite
// back into the single drawing on flat hosts while standing on separate depth planes in space.
export const knuckleHand = defineShape({
  name: 'knuckle-hand',
  about: 'A gloved fist with four independently lifting knuckles, a folded thumb and a striped cuff.',
  params: { stepAt: 0, flex: 0.09, reach: 1, part: -1 },
  glsl: `float boxRound(vec2 q, vec2 h, float r) {
  vec2 b = abs(q) - h + r;
  return length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 v = uv;
  v.y /= p_reach;
  float palm = boxRound(v - vec2(-0.034,-0.26), vec2(0.55,0.315),0.23);
  float cuff = boxRound(v - vec2(-0.07,-0.57), vec2(0.39,0.115),0.058);
  float edge = min(palm,cuff);
  vec3 col = c0 * 0.42;
  if (cuff < 0.0) {
    col = mix(c0*0.8,c1,fillw(abs(v.y+0.605)-0.021,0.07));
    col *= 0.68 + 0.32 * smoothstep(-0.46,0.28,-v.x);
  }
  vec3 baseCol = col;
  float fingerD = 1.0;
  vec3 fingerCol = vec3(0.0);
  for (int j=0; j<4; j++) {
    float i = float(j);
    float offset = i-1.5;
    float lift = p_flex * max(0.0,1.0-abs(i-p_stepAt));
    float top = 0.095 - 0.038*(i-1.25)*(i-1.25) + lift;
    float base = -0.40 + 0.021*(i-1.25)*(i-1.25) + lift*0.5;
    float w = 0.148 - 0.019*step(2.5,i);
    vec2 q = v - vec2(offset*0.296,0.5*(top+base));
    q.x -= q.y*offset*0.055;
    float d = boxRound(q,vec2(w,0.5*(top-base)),w*0.82);
    float rim = fillw(d+0.019,0.1);
    float face = smoothstep(base,top,v.y) * (1.0-0.45*smoothstep(0.035,w,q.x));
    vec3 leather = mix(c0*0.63,c1,face);
    float knucklePad = boxRound(vec2(q.x+0.01,v.y-top+0.125),vec2(w*0.66,0.077),0.06);
    leather = mix(leather,c2,0.76*fillw(knucklePad,0.13));
    float seam = abs(v.y - base - 0.135 + q.x*q.x*2.1) - 0.009;
    leather *= 1.0-0.52*fillw(max(seam,abs(q.x)-w*0.65),0.045);
    vec3 fcol = mix(c0*0.27,leather,rim);
    if (p_part > 0.5 && abs(i-(p_part-1.0)) < 0.5) { fingerD = d; fingerCol = fcol; }
    col = mix(col,fcol,fillw(d,0.10));
    edge = min(edge,d);
  }
  vec2 thumb = v - vec2(-0.546,-0.274);
  thumb = vec2(0.76*thumb.x+0.65*thumb.y,-0.65*thumb.x+0.76*thumb.y);
  float td = boxRound(thumb,vec2(0.166,0.29),0.145);
  vec3 hide = mix(c0*0.68,c1,smoothstep(-0.25,0.21,thumb.y));
  hide = mix(hide,c2,0.72*fillw(boxRound(thumb-vec2(-0.007,0.14),vec2(0.097,0.085),0.055),0.11));
  vec3 thumbCol = mix(c0*0.32,hide,fillw(td+0.023,0.10));
  col = mix(col,thumbCol,fillw(td,0.12));
  edge = min(edge,td);
  if (p_part < -0.5) return vec4(inked(col,edge*2.1),fillw(edge,0.18));
  // Split layers keep the union outline for the ink so no seam is inked; each layer fills only its own shape.
  if (p_part < 0.5) return vec4(inked(baseCol,edge*2.1),fillw(min(palm,cuff),0.18));
  if (p_part < 4.5) return vec4(inked(fingerCol,edge*2.1),fillw(fingerD,0.18));
  return vec4(inked(thumbCol,edge*2.1),fillw(td,0.18));
}`,
});

export const knuckleCoin = defineShape({
  name: 'knuckle-coin',
  about: 'A turning reeded coin with a raised star, a bevel and a travelling reflection.',
  params: { phase: 0, stamp: 0, teeth: 20, tilt: 0.85 },
  glsl: `vec4 shape(vec2 uv) {
  float lean = sin(p_phase);
  float face = 1.0-p_tilt*(1.0-abs(cos(p_phase)));
  float side = 0.135*lean;
  vec2 q = vec2((uv.x-side*0.5)/face,uv.y);
  float r = length(q);
  float front = (r-0.82)*face;
  float shell = (length(vec2(max(0.0,abs(uv.x)-abs(side)*0.5)/face,uv.y))-0.82)*face;
  float ridges = 0.5+0.5*cos(uv.y*p_teeth*3.14159);
  vec3 metal = mix(c0*0.29,c0*0.89,ridges);
  float stripe = abs(q.x+0.48*q.y-1.15*sin(p_phase+0.32));
  float shine = 1.0-smoothstep(0.04,0.29,stripe);
  vec3 gold = c0 * (0.70+0.25*q.y);
  gold = mix(gold,c1,shine*0.62);
  float a = atan(q.y,q.x+0.00001) + p_stamp + p_phase*0.42;
  float crest = r - 0.34 - 0.105*cos(5.0*a);
  gold = mix(gold,c0*0.31,fillw(crest-0.042,0.12));
  gold = mix(gold,mix(c0,c1,0.51+0.4*q.y),fillw(crest,0.18));
  gold = mix(gold,c0*0.32,stroke(r-0.61,0.049));
  float bevel = 0.5+0.5*cos(2.0*a+0.9);
  gold = mix(gold,mix(c0*0.76,c1,bevel),fillw(0.65-r,0.11));
  gold = mix(gold,c2,0.42*fillw(0.74-r,0.1)*step(0.74,cos(a*p_teeth)));
  vec3 col = mix(metal,gold,fillw(front+0.015,0.14));
  col = mix(col,c0*0.28,0.85*stroke(shell+0.02,0.043));
  return vec4(inked(col,shell),fillw(shell,0.22));
}`,
});

export const coinCatch = defineShape({
  name: 'coin-catch',
  about: 'A sharp four-point catchlight with a soft reflected aureole.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float d = q.x + q.y + 8.0*q.x*q.y - 0.84;
  float sheen = halo(length(uv),0.7)*EDGE;
  return vec4(mix(c0,c1,sheen),max(fillw(d,0.24),0.5*sheen));
}`,
});
