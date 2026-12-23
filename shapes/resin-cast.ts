import { defineShape } from '../core/define.ts';

/** Oblique view through a poured slab. Front and back sections share the mould,
 * while the meniscus rolls in towards the face at either end of the pour. */
export const resinCast = defineShape({
  name: 'resin-cast',
  about: 'A clear casting with trapped air, a rounded lip and a travelling internal reflection.',
  params: { layer: 0, depth: 0.16, bevel: 0.06, tint: 0.35, phase: 0, lamp: 0, bubbles: 5, radiance: 1 },
  glsl: `float mould(vec2 q) {
  vec2 v = vec2(q.x + 0.13*q.y, q.y - 0.08*q.x);
  float a = atan(v.y, v.x + 0.00001);
  float r = length(v * vec2(0.95, 1.22));
  return r - 0.645 - 0.074*cos(3.0*a + p_phase) + 0.04*sin(5.0*a - 0.7) - 0.017*cos(7.0*a);
}
vec4 shape(vec2 uv) {
  vec2 slope = vec2(-0.46, 0.89)*p_depth;
  vec2 face = uv - 0.5*slope;
  float front = mould(face) + 0.38*p_bevel;
  float back = mould(uv + 0.5*slope) + 0.38*p_bevel;
  float shell = min(front, back);
  float pathLength = 0.0;
  for (int i = 0; i < 6; i++) {
    float z = (float(i)+0.5)/6.0 - 0.5;
    float section = mould(uv - slope*z) + p_bevel*(2.3*z*z - 0.18);
    shell = min(shell, section);
    pathLength += (1.0-smoothstep(-0.025,0.025,section))/6.0;
  }
  vec2 n = normalize(face + vec2(0.0001));
  vec2 beam = vec2(cos(p_lamp),sin(p_lamp));
  float incidence = 0.5+0.5*dot(n,beam);
  float caustic = pow(incidence, 9.0) + 0.63*pow(1.0-incidence, 15.0);
  float lip = stroke(front, p_bevel);
  float side = smoothstep(-0.025,0.025,front);
  if (p_layer < 0.5) {
    float vein = sin(11.0*face.y + 3.0*sin(4.0*face.x+p_phase) + 1.7*face.x);
    float curl = smoothstep(0.80,1.0,vein) * smoothstep(0.05,0.5,-front);
    float thickness = pathLength * p_depth * 3.5;
    vec3 resin = mix(c0,c1,clamp(0.38 - 0.56*face.y + 0.24*vein + 0.3*thickness,0.0,1.0));
    resin = mix(resin,c2,0.32*curl + 0.38*stroke(back,0.024));
    resin = mix(resin,mix(c1,c2,0.15+0.68*caustic),side);
    float coverage = min(1.0,p_tint*(0.64 + thickness) + 0.55*side + 0.23*curl + 0.35*stroke(back,0.024));
    if (EDGE < 0.2) {
      resin = mix(resin,c2,0.33*pathLength*(1.0-side)*(1.0-p_tint));
      coverage = 1.0;
    }
    return vec4(inked(resin,shell),coverage*fillw(shell,0.35));
  }
  if (p_layer < 1.5) {
    float gleam = max(lip,0.86*stroke(shell,max(PIXEL,p_bevel*0.68)));
    float scatter = halo(abs(front),p_bevel*2.15)*0.48 + halo(abs(shell),p_bevel*1.5)*0.35;
    float light = (0.57+0.43*caustic)*p_radiance;
    vec3 edge = mix(c0,c1,smoothstep(-0.6,0.5,n.y));
    edge = mix(edge,c2,clamp(caustic*0.94+0.12*lip,0.0,1.0));
    return vec4(edge,min(1.0,light*(gleam + EDGE*scatter)));
  }
  float air = 0.0;
  float shine = 0.0;
  for (int i = 0; i < 8; i++) {
    float k = float(i) + p_phase;
    float z = hash21(vec2(k,2.7))-0.5;
    vec2 at = vec2(0.41*cos(2.4*k),0.32*sin(2.4*k))*(0.38+0.62*hash21(vec2(k,0.4))) + slope*z;
    float r = 0.021 + 0.045*hash21(vec2(k,3.1));
    vec2 l = uv - at;
    float visible = clamp(p_bubbles-float(i),0.0,1.0);
    air = max(air, visible*stroke(length(l)-r,0.017));
    shine = max(shine,visible*fillw(length(l-beam*r*0.53)-r*0.48,0.04));
  }
  float glint = stroke(front+p_bevel*0.94,0.024)*pow(abs(incidence),24.0);
  float band = dot(face,vec2(0.87,-0.49)) - 0.4*beam.x;
  float window = (stroke(band,0.076)+stroke(band-0.078,0.017))*smoothstep(-0.12,0.26,face.y+0.12)*fillw(front+0.09,0.14);
  return vec4(mix(c0,c1,air*(1.0-shine)),max(max(shine,air*0.82),max(glint,window*0.74)));
}`,
});
