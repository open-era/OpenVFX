import { defineShape } from '../core/define.ts';

// Profile of a ridge guardian looking to the right. Sweep a varying radius along each bone.
export const ridgeDragon = defineShape({
  name: 'ridge-dragon',
  about: 'Horned dragon crouched on the roof with a spreading sail and hinged lower jaw.',
  params: { facing: 1, gape: 1, sail: 1 },
  glsl: `float bone(vec2 v, vec2 a, vec2 b, float r, float t) {
  vec2 ab = b - a;
  float k = clamp(dot(v-a, ab) / dot(ab, ab), 0.0, 1.0);
  return length(v-a-k*ab) - mix(r,t,k);
}
vec4 shape(vec2 uv) {
  vec2 v = uv * vec2(p_facing, 1.0) * 1.21;
  vec2 w = v;
  w.y = (w.y+0.28)/p_sail - 0.28;
  // Scalloped web stretched between swept wing fingers.
  float top = 0.60 - 1.42*abs(w.x+0.55);
  float base = -0.40 - 0.65*(w.x+0.18) + 0.14*sin(26.0*(w.x+0.18));
  float web = max(max(w.y-top, base-w.y),max(-0.88-w.x,w.x+0.17));
  vec2 knuckle = vec2(-0.55,0.60);
  float rib = bone(w, vec2(-0.14,-0.31), knuckle, 0.085,0.04);
  rib = min(rib, bone(w, knuckle, vec2(-0.92,0.07),0.045,0.003));
  rib = min(rib, bone(w, knuckle, vec2(-0.65,-0.14),0.025,0.005));
  rib = min(rib, bone(w, knuckle, vec2(-0.4,-0.27),0.025,0.005));
  float wing = min(web,rib);
  float tail = bone(v,vec2(-0.23,-0.41),vec2(-0.67,-0.53),0.16,0.064);
  tail = min(tail,bone(v,vec2(-0.67,-0.53),vec2(-0.86,-0.40),0.064,0.04));
  tail = min(tail,bone(v,vec2(-0.86,-0.40),vec2(-0.91,-0.19),0.045,0.002));
  float flank = length((v-vec2(-0.17,-0.39))*vec2(0.75,1.0))-0.245;
  float neck = bone(v,vec2(0.02,-0.36),vec2(-0.018,0.089),0.205,0.125);
  neck = min(neck,bone(v,vec2(-0.018,0.089),vec2(0.21,0.31),0.126,0.135));
  float feet = bone(v,vec2(0.10,-0.37),vec2(0.24,-0.625),0.10,0.054);
  feet = min(feet,bone(v,vec2(0.23,-0.62),vec2(0.40,-0.65),0.062,0.025));
  feet = min(feet,bone(v,vec2(-0.31,-0.54),vec2(-0.12,-0.65),0.113,0.045));
  float crest = bone(v,vec2(0.19,0.415),vec2(-0.21,0.78),0.087,0.002);
  crest = min(crest,bone(v,vec2(0.09,0.34),vec2(-0.29,0.49),0.082,0.002));
  crest = min(crest,bone(v,vec2(-0.02,0.16),vec2(-0.29,0.22),0.084,0.002));
  crest = min(crest,bone(v,vec2(-0.09,0.0),vec2(-0.30,-0.02),0.075,0.002));
  float head = length(v-vec2(0.245,0.335))-0.193;
  head = min(head, bone(v,vec2(0.315,0.375),vec2(0.65,0.475),0.12,0.073));
  head = min(head, bone(v,vec2(0.63,0.47),vec2(0.644,0.545),0.073,0.041));
  float jaw = bone(v,vec2(0.255,0.21),vec2(0.60,0.35-0.18*p_gape),0.085,0.035);
  float body = min(min(flank,tail),min(neck,feet));
  float d = min(min(wing,body),min(crest,min(head,jaw)));
  vec3 col = mix(c1,c0,0.22+0.56*smoothstep(-0.6,0.49,v.y));
  if (wing < 0.0 && body > 0.0) col = mix(c1,c0,0.18+0.76*fillw(rib,0.08));
  if (crest < 0.0 || jaw < 0.0) col = c2;
  float belly = bone(v,vec2(0.107,-0.32),vec2(0.051,0.07),0.065,0.025);
  belly = min(belly,bone(v,vec2(0.051,0.07),vec2(0.23,0.24),0.025,0.047));
  col = mix(col,c2,fillw(belly,0.11)*0.88);
  float eye = bone(v,vec2(0.205,0.417),vec2(0.35,0.37),0.045,0.024);
  col = mix(col, c1*0.25, fillw(eye-0.028,0.08));
  col = mix(col, c2, fillw(eye,0.08));
  float rim = 1.0-smoothstep(0.0,0.04,abs(d));
  col = mix(col,c0,rim*0.8);
  return vec4(inked(col, d*2.8),max(fillw(d,0.16),EDGE*0.48*halo(max(d,0.0),0.085)));
}`,
});

export const ridgeTiles = defineShape({
  name: 'ridge-tiles',
  about: 'Tiled roof in perspective with a ridge cap, pitched ribs and upswept eaves.',
  params: { pitch: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float ridge = 0.80 - p_pitch * 0.86*x + 0.43*pow(x,7.0);
  float eave = -0.36 + 0.65*pow(x,5.0);
  float side = x - 0.976;
  float d = max(max(uv.y-ridge,eave-uv.y),max(side,x-0.965));
  float wall = max(x-0.62,abs(uv.y+0.52)-0.34);
  float row = (uv.y-eave)/max(0.08,ridge-eave);
  float rib = abs(fract(x * (10.0+3.0*row)+0.5)-0.5);
  vec3 col = mix(c1,c0,0.20+0.63*smoothstep(0.04,0.15,row));
  col = mix(col,c1,0.72*smoothstep(0.2,0.45,rib));
  if (row > 0.81 || row < 0.14) col = mix(c1,c2,0.72);
  if (row > 0.90 || (row > 0.12 && row < 0.18)) col = c2;
  if (uv.y < eave) {
    float panes = abs(fract(x*10.0)-0.5);
    col = mix(c0*0.42,c2,0.88*fillw(max(panes-0.27,abs(uv.y+0.61)-0.12),0.1));
  }
  d = min(d,wall);
  return vec4(inked(col,d*2.8),fillw(d,0.15));
}`,
});
