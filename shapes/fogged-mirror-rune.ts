import { defineShape } from '../core/define.ts';

// All passes share the same fingertip distance field. The mirror itself is never erased.
export const mistWriting = defineShape({
  name: 'mist-writing',
  about: 'A bevelled looking glass, its bloom of breath, wet stroke banks and scattered beads.',
  params: { pass: 0, progress: 0, span: 0.32, weight: 0.059, dew: 10, grain: 0.5, phase: 0, sweep: 0, wet: 1 },
  glsl: `float wiped(vec2 q, vec2 a, vec2 b, float t) {
  vec2 line = b - a;
  float s = clamp(dot(q-a, line)/dot(line,line), 0.0, clamp(t,0.0,1.0));
  return length(q-a-s*line) + max(-t,0.0)*2.0;
}
float markDistance(vec2 q) {
  vec2 foot = vec2(-0.404,-0.467);
  vec2 hook = vec2(-0.442,-0.266);
  vec2 brow = vec2(p_span,0.253);
  vec2 peak = vec2(0.0,0.594);
  vec2 flip = vec2(-1.0,1.0);
  float t = p_progress;
  float d = wiped(q,hook,foot,t/0.066);
  d = min(d,wiped(q,foot,brow,(t-0.066)/0.294));
  d = min(d,wiped(q,brow,peak,(t-0.36)/0.14));
  d = min(d,wiped(q,peak,brow*flip,(t-0.5)/0.14));
  d = min(d,wiped(q,brow*flip,foot*flip,(t-0.64)/0.294));
  return min(d,wiped(q,foot*flip,hook*flip,(t-0.934)/0.066));
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float rim = length(q*vec2(1.19,1.0))-0.88;
  float slant = q.x - 0.43*q.y + p_sweep;
  float streak = 0.6*fillw(abs(slant+0.34)-0.072,0.18) + 0.36*fillw(abs(slant+0.2)-0.021,0.085)
               + 0.33*fillw(abs(slant-0.39)-0.15,0.3);
  if (p_pass < 0.5) {
    float edge = rim-0.069;
    float glint = clamp(0.5 + 0.42*sin(7.0*q.x-4.0*q.y) + 0.22*q.y,0.0,1.0);
    vec3 frame = mix(c0,c2,glint);
    frame = mix(frame,c1,stroke(rim-0.038,0.022));
    frame = mix(frame,c2,stroke(rim-0.012,0.012)*glint);
    vec3 glass = mix(c1,c0,0.11+0.1*q.y);
    glass = mix(glass,c2,min(0.94,streak*1.32));
    return vec4(inked(mix(glass,frame,fillw(-rim,0.07)),edge*2.5),fillw(edge,0.12));
  }
  vec2 seed = vec2(p_phase,13.1-p_phase);
  float coarse = vnoise(q*4.3+seed);
  float fine = vnoise(q*31.0+seed);
  float tip = 1.0-0.32*smoothstep(0.34,0.45,abs(q.x))*smoothstep(-0.46,-0.26,q.y)*(1.0-smoothstep(-0.25,-0.12,q.y));
  float depth = markDistance(q) - p_weight*tip*p_wet*(0.96+0.12*fine);
  float pane = fillw(rim+0.009,0.14);
  if (p_pass < 1.5) {
    float cloud = clamp(0.5 + (coarse-0.5)*0.83 + (fine-0.5)*0.25 + 0.25*q.y,0.0,1.0);
    vec3 mist = mix(c0,c1,clamp(cloud + (p_grain-0.8)*0.8,0.0,1.0));
    mist = mix(mist,c2,0.15*streak+0.10*cloud);
    float cover = EDGE < 0.2 ? 1.0 : min(1.0,p_grain + 0.12*cloud);
    float cleared = mix(1.0,fillw(-depth,0.048),min(1.0,4.0*p_wet));
    return vec4(mist,pane*cleared*cover);
  }
  if (p_pass < 2.5) {
    float bank = max(PIXEL*0.54,0.016+0.014*fine)*p_wet;
    float ridge = abs(depth-0.01)-bank;
    vec3 trim = mix(c0,c1,fillw(-depth+0.013,0.016));
    trim = mix(trim,c2,0.7*smoothstep(0.42,0.82,fine));
    return vec4(trim,pane*fillw(ridge,0.038)*p_wet);
  }
  vec2 grid = q*p_dew + seed;
  vec2 cell = floor(grid);
  float h = hash21(cell);
  vec2 b = fract(grid)-0.5-0.30*(vec2(hash21(cell+3.7),hash21(cell+8.5))-0.5);
  b.y *= 0.76 + 0.2*h;
  float r = 0.066+0.236*h*h;
  float drop = (length(b)-r)/p_dew;
  float shine = fillw((length(b-vec2(-0.32,0.36)*r)-r*0.5)/p_dew,0.012);
  vec3 water = mix(c1,c0,smoothstep(-r,r*0.45,-b.y));
  water = mix(water,c2,shine);
  float onFog = mix(1.0,fillw(0.018-depth,0.03),min(1.0,4.0*p_wet));
  return vec4(water,pane*onFog*fillw(drop,0.022)*step(0.52,h));
}`,
});
