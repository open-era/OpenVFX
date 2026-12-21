import { defineShape } from '../core/define.ts';

/** The sitter is separate so the same cloth can dress a game's own character. */
export const gauzeFigure = defineShape({
  name: 'gauze-figure',
  about: 'A robed figure with bowed head, sloping shoulders and lowered arms.',
  params: { reach: 0.42 },
  glsl: `float limb(vec2 q, vec2 a, vec2 b, float ra, float rb) {
  vec2 ab = b - a;
  float t = clamp(dot(q-a, ab) / dot(ab, ab), 0.0, 1.0);
  return length(q-a-t*ab) - mix(ra,rb,t);
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x),uv.y);
  vec2 head = rot2(0.18) * (uv-vec2(-0.025,0.666));
  float face = length(head*vec2(1.0,0.77))-0.124;
  float neck = limb(uv,vec2(-0.012,0.56),vec2(0.0,0.394),0.063,0.079);
  float shoulders = limb(q,vec2(0.03,0.401),vec2(0.198,0.337),0.083,0.071);
  float waist = 0.137 + 0.064*smoothstep(0.02,0.32,q.y) + 0.155*pow(max(-q.y,0.0),1.25);
  float robe = max(q.x-waist, max(q.y-0.39,-0.836-q.y+0.016*cos(uv.x*36.0)));
  float sleeve = limb(q,vec2(0.21,0.33),vec2(0.29,0.056),0.067,0.051);
  float forearm = limb(q,vec2(0.29,0.056),vec2(p_reach,-0.145),0.05,0.026);
  float hand = limb(q,vec2(p_reach,-0.15),vec2(p_reach+0.043,-0.22),0.032,0.014);
  float d = min(min(face,neck),min(min(shoulders,robe),min(sleeve,min(forearm,hand))));
  float side = smoothstep(-0.11,0.22,uv.x);
  float edge = smoothstep(-0.052,0.0,d);
  vec3 body = mix(c0*0.78, c1*0.61, 0.15 + side*0.48 + 0.14*cos(uv.y*6.0));
  body = mix(body,c2,edge*(0.42 + 0.48*side));
  return vec4(inked(body,d*3.6),fillw(d,0.35));
}`,
});

export const gauzeMantle = defineShape({
  name: 'gauze-mantle',
  about: 'A sheer mantle gathered over the crown, with travelling nacreous pleats and a scalloped selvage.',
  params: { phase: 0, sway: 0.1, spread: 0.7, folds: 7, depth: 0.07, sheen: 1, trim: 0.012, border: 0, drift: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // The pinned crown does not travel. Each lower section follows the one above it a little later.
  float drop = 0.89 - uv.y;
  float t = clamp(drop / 1.67,0.0,1.0);
  float wave = p_phase - t*5.6;
  float x = uv.x + 0.025*(1.0-t) - p_sway*t*(sin(wave)+0.29*sin(2.0*wave+1.7));
  float crown = sqrt(max(0.0,0.0361-pow(max(0.0,0.19-drop),2.0)));
  float span = crown + 0.147*smoothstep(0.19,0.61,drop) + (p_spread-0.337)*smoothstep(0.41,1.76,drop);
  span += t*0.03*sin(wave*2.0+1.3);
  float s = clamp(x / max(0.035,span),-1.0,1.0);
  // Unroll the fabric across its width; broad central pleats split into narrower ones at the sides.
  float bend = 0.68*sin(4.8*s + wave) + 0.47*sin(8.1*s-3.0*t+p_drift);
  float fold = 3.141593*p_folds*(0.82*s+0.18*s*s*s) + bend + p_drift;
  float ridge = 0.5+0.5*cos(fold);
  float scallop = cos(fold+0.6) * min(1.0,6.0/p_folds);
  float hem = -0.795 + 0.16*s*s + p_depth*(scallop + 0.52*sin(wave+4.2*s));
  float side = span-abs(x);
  // Convert vertical height to the approximate normal distance on steep sections of the hem.
  float slope = 3.141593*min(p_folds,6.0)*p_depth*sin(fold+0.6)/max(0.3,span);
  float hemDistance = (hem-uv.y)*inversesqrt(1.0+slope*slope);
  float d = max(-side,max(-drop,hemDistance));
  if (drop < 0.19) d = length(vec2(x,uv.y-0.70))-0.19;
  float coverage = fillw(d,0.24);
  float colour = 0.5+0.5*sin(7.6*t+3.9*s+1.93*sin(fold+0.64)-p_phase);
  float gleam = pow(ridge,5.0)*(0.46+0.54*colour);
  if (p_border > 0.5) {
    float thread = max(p_trim,PIXEL);
    float line = fillw(abs(d+thread*0.7)-thread*0.61,0.045);
    float seam = fillw(abs(uv.y-hem-thread*3.1)-thread*0.33,0.027)*smoothstep(0.0,0.07,side);
    float shine = pow(0.5+0.5*sin(10.0*s+5.0*t-p_phase),4.0);
    vec3 yarn = mix(mix(c0,c1,colour),c2,shine);
    return vec4(yarn,coverage*max(line,seam));
  }
  float openFace = smoothstep(0.095,0.27,abs(x)+max(0.0,drop-0.35)*0.46);
  float chest = smoothstep(0.16,0.39,abs(uv.x)+max(0.0,drop-0.77)*0.57);
  float transmission = mix(0.12,1.0,openFace*(0.37+0.63*chest));
  vec3 strand = mix(c0,c1,colour);
  strand = mix(strand,c2,clamp(gleam*p_sheen,0.0,1.0));
  float density = (0.16+0.32*ridge+0.38*gleam*p_sheen)*transmission;
  if (EDGE < 0.2) {
    float cut = 0.63 - 0.18*colour - 0.12*p_sheen + 0.51*(1.0-openFace);
    density = smoothstep(cut,cut+0.05,ridge);
  }
  return vec4(strand,coverage*min(1.0,density));
}`,
});
