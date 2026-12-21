import { defineShape } from '../core/define.ts';

/** A common coordinate system keeps the incoming ray, facets and two outgoing beams registered. */
export const lunarPrism = defineShape({
  name: 'lunar-prism',
  about: 'A cut triangular prism with a travelling boundary between dispersed and lunar light.',
  params: { pass: 0, glass: 0.34, spread: 0.46, widthMoon: 0.21, moon: 0.16, change: 0.46,
    slope: 0.2, stars: 6, phase: 0, calm: 0, painted: 0, inset: 1 },
  glsl: `float facet(vec2 q) {
  return max(-q.y-0.76, (abs(q.x)+0.58*q.y-0.71)*0.865);
}
// Dispersion rotates the incident palette around its neutral axis. Custom palettes supply their own stops.
vec3 disperse(vec3 beam, float angle) {
  vec3 axis = normalize(vec3(1.0));
  return clamp(mix(axis * dot(axis,beam), beam, cos(angle)) + cross(axis,beam)*sin(angle),0.0,1.0);
}
vec4 shape(vec2 uv) {
  vec2 p = uv/max(0.001,p_inset) + vec2(0.26,0.0);
  vec2 q = p/p_glass;
  float night = smoothstep(p_change-0.17,p_change+0.02,U);
  float flick = sin(p_phase+U*12.0)*(1.0-p_calm);
  float rim = facet(q);
  float soft = smoothstep(0.2,0.5,EDGE);
  vec2 source = vec2(-0.49,0.42);
  if (p_pass < 0.5) {
    vec2 dir = normalize(source);
    float t = dot(p,dir)/length(source);
    float d = abs(dot(p,vec2(-dir.y,dir.x)));
    float w = (0.021+0.034*night)*(1.0+0.35*t);
    float line = max(d-w, max(-t,t-1.0+0.6*p_moon)*length(source));
    float a = max(fillw(line,0.035),0.42*soft*halo(max(0.0,line),0.075));
    return vec4(mix(c0,c1,smoothstep(0.0,w,d)),a);
  }
  if (p_pass < 1.5) {
    float edge = rim*p_glass;
    float inner = facet((q-vec2(0.0,-0.035))/0.79);
    float split = q.x+0.36*q.y+0.19;
    float shine = 1.0-smoothstep(0.012,0.056,abs(split-0.12*flick));
    vec3 face = mix(c0,c1,0.20+0.52*smoothstep(-1.0,0.8,q.y-q.x));
    face = mix(face,c2,0.26*step(split,0.0)+0.28*shine);
    vec3 bevel = mix(c1,c2,step(0.0,q.x)*0.72+0.20);
    if (q.y < -0.6) bevel = mix(c0,c2,0.35+0.26*q.x);
    face = mix(face,bevel,smoothstep(-0.025,0.0,inner));
    face = mix(face,c2,0.88*stroke(inner*p_glass,0.011));
    face = mix(face,c2,0.8*stroke(edge+0.014,0.012));
    return vec4(inked(face,edge*4.0),fillw(edge,0.13));
  }
  float x = p.x/1.17;
  float y = p.y+p_slope*p.x;
  float front = (U-p_change)*3.6+0.48;
  float border = x-front;
  float lit = 1.0-smoothstep(-0.055,0.055,border);
  if (p_pass < 3.5) {
    bool lunar = p_pass > 2.5;
    float join = smoothstep(-0.03,0.28,border);
    float spread = lunar ? p_widthMoon : mix(p_widthMoon,p_spread,join);
    float widthAt = 0.021 + spread*max(0.0,x);
    float band = y/widthAt;
    float reach = 0.98-0.13*band*band+0.016*flick;
    float end = (x-reach)*1.17;
    float edge = max(max(abs(y)-widthAt,-p.x),end);
    float cut = lunar ? border : -border-0.009;
    float a = fillw(max(edge,cut),0.085);
    float crest = 1.0-smoothstep(0.0,0.08,abs(border));
    float falloff = 1.0-smoothstep(0.44,1.0,x);
    if (lunar) {
      float silk = 0.5+0.5*cos(15.0*band+0.65*flick+3.0*x);
      float spine = 1.0-smoothstep(0.08,0.78,abs(band));
      vec3 ray = mix(c1,c0,0.32+0.4*silk);
      ray = mix(ray,c2,max(crest,0.28+0.63*spine));
      float aura = halo(max(0.0,edge),0.125)*lit*soft;
      return vec4(ray,max(a,0.38*aura)*mix(1.0,falloff,soft));
    }
    float s = clamp(0.5-0.5*band,0.0,1.0);
    s = mix((floor(s*6.99)+0.5)/7.0,s,soft);
    vec3 stops = mix(mix(c2,c0,min(1.0,s*2.0)),c1,max(0.0,2.0*s-1.0));
    vec3 color = mix(disperse(c0,3.24+4.65*s),stops,p_painted);
    color = mix(color,c2,max(0.8*crest,0.11*(1.0-x)));
    return vec4(color,a*mix(1.0,0.22+0.78*falloff,soft));
  }
  if (p_pass < 4.5) {
    vec2 m = p-source;
    float r = p_moon*(0.58+0.42*night);
    float disc = length(m)-r;
    vec2 shadow = r*vec2(0.43,0.29)*mix(3.85,1.0,night);
    float bite = length(m-shadow)-0.91*r;
    float d = max(disc,-bite);
    vec3 stone = mix(c0,c1,0.22+0.66*smoothstep(-r,r,m.y-m.x));
    float outer = halo(max(0.0,disc),0.12)*soft*0.36;
    return vec4(inked(stone,d*3.0),max(fillw(d,0.08),outer));
  }
  // Four-point glints catch the moving edge, then hang above the new beam.
  float shine = 0.0;
  for (int i=0;i<8;i++) {
    float j = float(i);
    if (j < p_stars) {
      float h = fract(0.618*j+p_phase);
      float t = (j+0.32+0.4*h)/p_stars;
      vec2 spot = vec2(0.15+0.88*t, (0.17+0.33*h)*mix(-1.0,1.0,mod(j,2.0))-0.12*t);
      float pulse = smoothstep(t-0.30,t+0.06,front);
      float r = (0.036+0.047*h)*pulse*(0.82+0.18*cos(j*4.0+U*19.0)*(1.0-p_calm));
      vec2 b = abs(p-spot);
      float star = min(b.x+3.8*b.y,b.y+3.8*b.x)-r;
      shine = max(shine,fillw(star,0.028)*step(0.001,r));
    }
  }
  float seam = max(abs(border)-0.012,abs(y)-0.02-p_widthMoon*x);
  float sweep = smoothstep(0.0,0.12,front)*(1.0-smoothstep(0.76,0.92,front));
  shine = max(shine,fillw(seam,0.024)*sweep);
  float hot = length(p)-0.047-0.009*flick;
  shine = max(shine,max(fillw(hot,0.04),0.68*soft*halo(max(0.0,hot),0.12)));
  return vec4(mix(c0,c1,smoothstep(0.04,0.15,length(p))),shine);
}`,
});
