import { defineShape } from '../core/index.ts';

// Each half of the mask is a fan of paper panels. The same vertices form the
// ridge, valley and foothill after unfolding; no crossfade between drawings.
export const foxFold = defineShape({
  name: 'fox-fold',
  about: 'An origami fox mask opening along its centre crease into a snowy mountain range.',
  params: { fold: 0, ears: 0.75, summit: 0.72, span: 0.93, bow: 0, detail: 0, part: 0 },
  glsl: `
float sideOf(vec2 p, vec2 a, vec2 b) {
  vec2 v = b-a;
  return dot(p-a, vec2(-v.y,v.x)) / max(length(v),0.0001);
}
float panel(vec2 p, vec2 a, vec2 b, vec2 c) {
  float area = sideOf(c,a,b);
  if (abs(area)<0.00001) return 2.0;
  float dir = sign(area);
  return max(max(sideOf(p,a,b)*-dir,sideOf(p,b,c)*-dir),sideOf(p,c,a)*-dir);
}
vec4 foxFoldShape(vec2 uv) {
  float f = p_fold;
  float side = sign(uv.x);
  vec2 p = vec2(abs(uv.x),uv.y);
  float w = p_span;
  vec2 top = vec2(0.0,mix(0.34,p_summit,f)+p_bow);
  vec2 vale = mix(vec2(0.255,0.29),vec2(w*0.335,0.085+side*0.055),f);
  vec2 tip = mix(vec2(0.54+p_bow,p_ears+p_bow),vec2(w*0.55,p_summit*(0.56+side*0.11)),f);
  vec2 hinge = mix(vec2(0.49,0.12),vec2(w*0.78,-0.095+side*0.05),f);
  vec2 outer = mix(vec2(0.635,-0.065),vec2(w,-0.44),f);
  vec2 foot = mix(vec2(0.315,-0.30),vec2(w*0.58,-0.47),f);
  vec2 chin = vec2(0.0,mix(-0.615,-0.405,f));
  vec2 brow = mix(vec2(0.31,0.085),vec2(w*0.40,-0.245),f);
  vec2 bridge = mix(vec2(0.0,-0.175),vec2(0.0,-0.05),f);
  vec2 snout = mix(vec2(0.115,-0.41),vec2(w*0.32,-0.40),f);
  vec2 crease = mix(tip,brow,0.69);
  if (p_detail > 0.5) {
    // The muzzle tucks under as two cuts open out into snow lines.
    float hide = 1.0-smoothstep(0.04,0.53,f);
    vec2 q = (p-vec2(0.226,-0.054))/max(hide,0.001);
    float eye = panel(q,vec2(-0.137,-0.028),vec2(0.105,0.094),vec2(-0.022,-0.108));
    float gleam = length(q-vec2(-0.009,-0.026))-0.026;
    vec2 n = (p-vec2(0.0,-0.49))/max(hide,0.001);
    float nose = panel(n,vec2(-0.095,0.04),vec2(0.095,0.04),vec2(0.0,-0.075));
    float face = min(eye,nose);
    float snow = smoothstep(0.36,0.96,f);
    vec2 edge = mix(top,vale,snow*0.53);
    vec2 shelf = mix(top,bridge,snow*0.34);
    vec2 cut = mix(shelf,edge,0.53)-vec2(0.0,0.12*snow);
    float cap = min(panel(p,top,edge,cut),panel(p,top,cut,shelf));
    vec2 left = mix(tip,vale,0.61*snow);
    vec2 right = mix(tip,hinge,0.45*snow);
    vec2 notch = mix(tip,brow,0.44*snow);
    float smaller = min(panel(p,tip,left,notch),panel(p,tip,notch,right));
    float ice = min(cap,smaller);
    vec3 faceColor = mix(c0*0.16,c1,fillw(gleam,0.05));
    float fa = fillw(face,0.065)*step(0.025,hide);
    float ca = fillw(ice,0.10)*step(0.025,snow);
    return vec4(mix(faceColor,mix(c1,c2,side>0.0 ? 0.25 : 0.02),ca),max(fa,ca));
  }
  float ear = panel(p,tip,vale,brow);
  float back = panel(p,tip,brow,hinge);
  float temple = panel(p,hinge,brow,outer);
  float cheek = panel(p,brow,outer,foot);
  float jaw = panel(p,brow,foot,snout);
  float throat = panel(p,foot,snout,chin);
  float muzzle = panel(p,snout,bridge,chin);
  float mask = panel(p,brow,bridge,snout);
  float middle = panel(p,top,brow,bridge);
  float slope = panel(p,top,vale,brow);
  float d = min(min(min(ear,back),min(temple,cheek)),min(min(jaw,throat),min(min(muzzle,mask),min(middle,slope))));
  vec3 col = mix(c0,c1,0.22);
  if (ear<=0.0) col = mix(c2,c0,0.18);
  if (back<=0.0) col = c1*0.75;
  if (temple<=0.0) col = mix(c1,c0,0.48);
  if (cheek<=0.0) col = c2;
  if (jaw<=0.0) col = mix(c2,c0,0.59);
  if (throat<=0.0) col = c1*0.65;
  if (muzzle<=0.0) col = mix(c0,c2,0.56);
  if (mask<=0.0) col = c0;
  if (middle<=0.0) col = mix(c0,c1,side>0.0 ? 0.77 : 0.06);
  if (slope<=0.0) col = mix(c1,c2,0.17);
  float inset = panel(p,mix(tip,crease,0.30),mix(vale,brow,0.18),mix(brow,hinge,0.52));
  col = mix(col,c1*0.62,fillw(inset,0.07)*(1.0-f));
  col *= mix(1.0,side>0.0 ? 0.78 : 1.0,f);
  return vec4(inked(col,d*4.5),fillw(d,0.022));
}
// part: 0 draws the whole sheet; -1 and 1 draw only the left and right half of the
// same fold, so the two halves can stand as folded 3D panels and still tile the 2D sheet.
vec4 shape(vec2 uv) {
  vec4 c = foxFoldShape(uv);
  float keep = p_part < -0.5 ? (uv.x < 0.0 ? 1.0 : 0.0)
    : p_part > 0.5 ? (uv.x < 0.0 ? 0.0 : 1.0) : 1.0;
  return vec4(c.rgb, c.a * keep);
}`,
});
