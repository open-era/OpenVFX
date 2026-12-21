import { defineShape } from '../core/define.ts';

// Each fan has a rear and a near row. The light pass reuses their exact contours.
export const anemoneFan = defineShape({
  name: 'anemone-fan',
  about: 'A fan of curling tentacles with rounded clubs that catch a passing ridge of light.',
  params: {
    arms: 7, phase: 0, sway: 0.08, girth: 0.05, bulb: 1.4, near: 0, lit: 0,
    front: 0, span: 0.25, height: 1, breadth: 0.17, drift: 0, calm: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float d = 2.0;
  float sheen = 0.0;
  float bead = 0.0;
  float level = 0.0;
  float base = -0.58 - 0.09*p_near;
  float arms = p_arms - p_near;
  for (int i = 0; i < 8; ++i) {
    float n = float(i);
    float unused = step(arms,n);
    float side = 2.0*n/(arms-1.0)-1.0;
    float phase = p_phase + n*2.41 + p_near*1.2;
    float high = 0.71 - 0.41*side*side - 0.37*p_near + 0.085*sin(phase);
    float root = base + 0.1*side*side;
    float t = clamp((uv.y-root)/(high-root),0.0,1.0);
    float bend = sin(t*5.6 + phase + p_drift)*0.054;
    float flow = p_sway*sin(3.6*t + p_drift - 1.1*side + p_phase*0.3);
    float x = side*(0.18 + (0.48 - 0.12*p_near)*t) + t*(bend+flow);
    float radius = p_girth*(1.48-0.7*t+0.18*sin(5.0*t+phase));
    vec2 q = uv - vec2(x,mix(root,high,t));
    float stem = length(q)-radius;
    vec2 tip = vec2(q.x, (uv.y-high)*0.85);
    float cap = length(tip)-p_bulb*p_girth*(1.0+0.1*sin(phase));
    float edge = mix(min(stem,cap),2.0,unused);
    if (edge < d) {
      d = edge;
      level = t;
      bead = 1.0-smoothstep(-0.014,0.015,cap-stem);
      sheen = 1.0-smoothstep(0.0,0.76,abs(q.x/radius+0.38));
    }
  }
  if (p_near < 0.5) {
    float foot = length(vec2(uv.x, (uv.y+0.61)*1.86))-0.29;
    if (foot < d) {
      level = 0.06;
      sheen = 0.5+0.5*cos(uv.x*36.0);
      bead = 0.0;
      d = foot;
    }
  }
  float wave = p_front - p_span*(uv.x + 0.31*uv.y*p_height + 0.085*sin(6.0*uv.y+p_phase));
  float crest = 1.0-smoothstep(0.0,p_breadth,abs(fract(wave+0.5)-0.5));
  float wake = 1.0-smoothstep(0.0,p_breadth*0.48,abs(fract(wave+0.31)-0.5));
  float shine = mix(max(crest,0.53*wake),0.31+0.1*cos(6.283185*U),p_calm);
  if (p_lit > 0.5) {
    float energy = shine*(0.32+0.68*level);
    float line = d + p_girth*(1.5-1.28*energy-0.36*sheen);
    float light = fillw(line,0.06)*smoothstep(0.15,0.47,energy);
    float bloom = EDGE*energy*(0.35+0.32*bead)*halo(max(0.0,d),0.08+0.08*bead);
    return vec4(mix(c0,c1,clamp(0.68*energy+0.4*bead,0.0,1.0)),max(light,bloom));
  }
  vec3 body = mix(c0,c1,clamp(0.12+0.65*level+0.19*sheen,0.0,1.0));
  body = mix(body,c2,0.86*bead);
  return vec4(inked(body,d*2.7),fillw(d,0.08));
}`,
});
