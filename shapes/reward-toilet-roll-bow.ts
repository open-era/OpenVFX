import { defineShape } from '../core/define.ts';

/** Orthographic projection of a hollow spool tipping towards the audience. */
export const tissueRoll = defineShape({
  name: 'tissue-roll',
  about: 'Wound paper with a recessed tube, a perforated loose end and a smiling face.',
  params: { pitch: 0.32, bore: 0.38, flap: 0.18, turn: 1, blink: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = 0.49;
  float depth = sin(p_pitch);
  float halfH = 0.53 * cos(p_pitch);
  vec2 q = vec2(uv.x * p_turn, uv.y);
  vec2 rim = vec2(q.x, (q.y-halfH)/depth);
  float radial = length(rim)/r;
  float cap = (radial-1.0)*r*depth;
  vec2 edge = vec2(q.x, max(abs(q.y)-halfH,0.0)/depth);
  float shell = (length(edge)-r)*mix(1.0,depth,abs(edge.y)/max(length(edge),0.001));
  float x = q.x/r;
  float front = sqrt(max(0.0,1.0-x*x));
  float y = (q.y+depth*r*front)/max(halfH,0.01);
  float end = -halfH-depth*r*front-p_flap*(0.75+0.25*sin(16.0*q.x));
  float sheet = max(abs(q.x-0.322)-0.133,max(q.y-halfH+depth*r*front,q.y*(-1.0)+end));
  float d = min(shell,sheet);
  vec3 paper = mix(c2,c1,0.2+0.8*front);
  paper = mix(paper,c0,0.62*front*(0.9-0.35*x));
  vec3 line = c2*0.27;
  float fold = abs(q.x-0.189)-0.009;
  paper = mix(paper,line,0.7*fillw(fold,0.06));
  float perforation = max(abs(q.y-end-0.105)-0.009,abs(fract(q.x*14.0)-0.5)-0.28);
  paper = mix(paper,c2,fillw(max(perforation,-sheet),0.05));
  vec2 face = vec2(q.x+0.065,y*0.43);
  vec2 eye = vec2(abs(face.x)-0.15,face.y-0.05);
  float eyes = length(vec2(eye.x,eye.y/(1.5-p_blink*1.18)))-0.038;
  float grin = max(abs(length(face-vec2(0.0,-0.025))-0.088)-0.014,face.y+0.055);
  paper = mix(paper,line,fillw(min(eyes,grin),0.075));
  vec3 layers = mix(c0,c1,0.14+0.17*rim.x);
  float winding = abs(fract((radial+0.013*rim.x)*4.6)-0.5)-0.055;
  layers = mix(layers,c1,0.52*fillw(winding*0.08,0.04));
  float hole = (radial-p_bore)*r*depth;
  vec3 tube = mix(c2*0.08,c2,0.12+0.38*smoothstep(-0.12,0.18,rim.y));
  layers = mix(layers,c1,stroke(hole-0.023,0.041));
  layers = mix(layers,tube,fillw(hole,0.12));
  layers = mix(layers,line,stroke(hole,0.025));
  paper = mix(paper,layers,fillw(cap,0.32));
  paper = mix(paper,c2,0.7*stroke(cap,0.019));
  return vec4(inked(paper,d),fillw(d,0.48));
}`,
});
