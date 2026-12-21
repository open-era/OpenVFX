import { defineShape } from '../core/define.ts';

export const stressPlate = defineShape({
  name: 'glass-stress-fringes',
  about: 'A bevelled plate with photoelastic contours from opposing line loads and a travelling reflection.',
  params: { aspect: 0.7, offset: 0.19, contact: 0.23, bevel: 0.05, shift: 0, bias: 1, pressure: 4.8, sweep: 0, layer: 0, dispersion: 0 },
  glsl: `
// Sum the deviatoric stresses in double-angle space before taking their magnitude.
vec2 glassLoad(vec2 q, float w) {
  float rr = dot(q,q) + w*w;
  vec2 axis = vec2(q.y*q.y - q.x*q.x + w*w, 2.0*q.x*q.y);
  return axis * (1.9*w*abs(q.y) / (rr*rr));
}
vec4 shape(vec2 uv) {
  vec2 pt = uv / vec2(p_aspect, 1.0);
  vec2 side = abs(pt) - vec2(0.945/p_aspect, 0.92);
  float d = max(max(side.x,side.y), (side.x+side.y+0.104)*0.7071);
  float inner = d + p_bevel;
  float line = pt.x * p_aspect - 0.39*uv.y;
  if (p_layer < 0.5) {
    float facet = smoothstep(-0.02,0.02,side.y-side.x);
    float shine = mix(0.5-0.43*uv.x,0.48+0.46*uv.y,facet);
    float sky = smoothstep(-0.84,0.86,uv.y+0.28*uv.x);
    vec3 body = mix(c0,c1,0.18+0.32*sky)*(0.21+0.19*sky);
    vec3 rim = mix(c1,c2,shine)*(0.43+0.57*shine);
    vec3 glass = mix(body,rim,smoothstep(-0.009,0.008,inner));
    glass = mix(glass,c2,0.74*stroke(inner,0.009));
    return vec4(inked(glass,d*2.5),fillw(d,0.12));
  }
  if (p_layer < 1.5) {
    float y = 0.92-p_bevel+p_contact*0.82;
    vec2 a = pt - vec2((p_shift+p_offset)/p_aspect,y);
    vec2 b = pt - vec2((p_shift-p_offset)/p_aspect,-y);
    vec2 stress = glassLoad(a,p_contact) + p_bias*glassLoad(b,p_contact);
    float order = length(stress)*p_pressure * (PIXEL > 0.0 ? 0.69 : 1.0);
    float band = fract(order);
    // Each role gets a bright lobe, with the extinction line between accent and primary.
    vec3 tint = mix(c0,c1,smoothstep(0.16,0.47,band));
    tint = mix(tint,c2,smoothstep(0.54,0.82,band));
    tint = mix(tint,c0,smoothstep(0.91,1.0,band));
    // Rotate the role palette about the neutral axis as retardation increases.
    float phase = 6.2831853*order;
    vec3 neutral = vec3(dot(tint,vec3(1.0/3.0)));
    vec3 chroma = tint-neutral;
    vec3 axis = normalize(vec3(1.0));
    vec3 spectral = neutral + chroma*cos(phase) + cross(axis,chroma)*sin(phase);
    tint = mix(tint,max(spectral,vec3(0.0)),p_dispersion);
    float value = 0.16 + 0.84*smoothstep(0.015,0.36,1.0-cos(phase));
    float edge = max(inner+0.018,(0.25-order)*0.26);
    float envelope = smoothstep(0.25,0.78,order);
    float coverage = EDGE > 0.2 ? envelope : 1.0;
    float shade = smoothstep(-0.84,0.86,uv.y+0.28*uv.x);
    vec3 base = mix(c1,c0,0.18+0.32*shade)*(0.21+0.19*shade);
    vec3 fringe = EDGE > 0.2 ? tint*value : mix(base,tint*value,envelope);
    return vec4(fringe,fillw(edge,0.15)*coverage);
  }
  float across = line - p_sweep;
  float slash = min(abs(across)-0.041,abs(across-0.107)-0.012);
  float strip = max(slash,abs(uv.y-0.53+0.18*uv.x)-0.24);
  float edgeLight = min(abs(line-p_sweep*0.6)-0.23,abs(line+0.61+0.12*p_sweep)-0.14);
  float rim = max(abs(d+p_bevel*0.47)-0.32*p_bevel,edgeLight);
  float reflection = min(max(strip,inner+0.045),rim);
  vec3 gleam = mix(c0,c1,smoothstep(0.32,0.83,uv.y)*0.36);
  gleam = mix(gleam,c2,0.58*smoothstep(0.18,0.78,-uv.y));
  return vec4(gleam,fillw(reflection,0.04));
}`,
});
