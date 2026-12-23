import { defineShape } from '../core/index.ts';

// A pair of boughs in tree coordinates. Unbend the sample first so the
// needles, their cast shadow and both layers of snow share one spine.
export const pineTier = defineShape({
  name: 'pine-tier',
  about: 'Two tapered sprays of needles or the scalloped blanket carried by them.',
  params: { level: 0, span: 0.8, bend: 0.2, depth: 0.12, slip: 0, snow: 0, fringe: 0.15, phase: 0 },
  glsl: `float pineStroke(vec2 q, vec2 v, float radius) {
    float t = clamp(dot(q,v) / dot(v,v), 0.0, 1.0);
    return length(q - v*t) - radius * (1.0 - 0.96*t);
  }
  vec4 shape(vec2 uv) {
    float side = step(0.0,uv.x);
    float phase = p_phase + 2.4*side;
    float reach = p_span * (0.97 + 0.03*sin(phase));
    float x = abs(uv.x);
    float s = x/reach;
    float t = min(s,1.08);
    float arch = t*(0.15 + 0.035*cos(phase)) + p_bend*t*t - 0.064*pow(abs(t),6.0);
    float y = uv.y - p_level + arch;
    float tip = 1.0 - smoothstep(0.70,1.04,s);
    if (p_snow < 0.5) {
      float spine = max(abs(y) - (0.012+0.028*tip),x-reach);
      float shade = 1.0;
      float lightEdge = 1.0;
      for (int j=0; j<7; j++) {
        float f = float(j)/7.0;
        float a = phase+float(j)*2.73;
        float len = p_fringe*(1.0-0.55*f)*(1.0+0.15*sin(a));
        vec2 q = vec2(x-reach*f, y);
        float w = reach*(0.22-0.06*f);
        shade = min(shade, pineStroke(q,vec2(w,-len),0.047));
        shade = min(shade, pineStroke(q-vec2(0.33*w,-0.36*len),vec2(0.24*w,-0.82*len),0.026));
        lightEdge = min(lightEdge,pineStroke(q,vec2(w*1.22,-0.49*len),0.041));
        lightEdge = min(lightEdge,pineStroke(q,vec2(w,0.08-0.048*f),0.034));
      }
      float d = min(spine,min(shade,lightEdge));
      if (p_level > 0.4) {
        // Central leader and the trunk behind all three tiers.
        float trunk = max(x-0.022-0.037*(0.80-uv.y),abs(uv.y-0.015)-0.804);
        float crown = pineStroke(vec2(x,uv.y-0.74),vec2(0.18,-0.25),0.046);
        d = min(d,min(trunk,crown));
      }
      vec3 fir = mix(c0,c1,0.42 + 0.38*smoothstep(-0.13,0.02,y));
      fir = mix(fir,c0,0.64*step(shade,lightEdge));
      fir = mix(fir,c2,0.19*step(lightEdge,shade)*tip);
      return vec4(inked(fir,d*2.4),fillw(d,0.12));
    }
    float along = s - p_slip;
    float wave = sin(17.0*along+phase) + 0.43*sin(36.0*along-phase);
    float mound = p_depth*(0.82+0.15*wave)*(1.0-0.43*along);
    float lip = -0.021 + 0.014*cos(23.0*along+phase) - 0.012*wave;
    float start = p_slip*reach-0.045 + 0.13*smoothstep(0.80,0.96,p_slip);
    float edge = max(start-x,x-reach*0.98);
    float top = max(lip+0.021,mound*(1.0-0.89*smoothstep(0.72,0.95,p_slip)));
    vec2 box = vec2(edge,max(y-top,lip-y));
    float r = min(0.038,0.45*(top-lip));
    vec2 rounded = box + r;
    float d = length(max(rounded,vec2(0.0))) + min(max(rounded.x,rounded.y),0.0) - r;
    float band = (y-lip)/(top-lip);
    vec3 snow = mix(c0,c1,smoothstep(0.16,0.26,band+0.09*wave));
    snow = mix(snow,c2,smoothstep(0.40,0.48,band-0.08*cos(21.0*along+phase)));
    if (p_level > 0.4) {
      float hat = pineStroke(vec2(x,uv.y-0.774),vec2(0.113,-0.116),0.46*p_depth);
      if (hat < d) { d = hat; snow = mix(c1,c2,smoothstep(0.66,0.75,uv.y)); }
    }
    return vec4(inked(snow,d*2.6),fillw(d,0.13));
  }`,
});
