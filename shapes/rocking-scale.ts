import { defineShape } from '../core/define.ts';

export const scaleProjection = defineShape({
  name: 'rocking-scale-projection',
  about: 'Lamplight, fringe and umbra of a beam balance with independently suspended dishes. Part 0 draws the whole silhouette, parts 1 to 5 split it into stand, rocking beam, pivot ring and the two hanging dishes.',
  params: { layer: 0, span: 0.46, drop: 0.43, pan: 0.187, angle: 0, lag: 0, slant: 0.095, softness: 0.047, grain: 1, part: 0 },
  glsl: `float barDist(vec2 q, vec2 a, vec2 b) {
  vec2 ab = b-a;
  return length(q-a-ab*clamp(dot(q-a,ab)/dot(ab,ab),0.0,1.0));
}
float standDist(vec2 q, vec2 pivot) {
  float x = abs(q.x);
  float d = barDist(q,vec2(0.0,-0.51),pivot)-0.032;
  // Stepped foot, flared column, pierced finial.
  d = min(d,barDist(q,vec2(-0.27,-0.56),vec2(0.27,-0.56))-0.034);
  d = min(d,barDist(q,vec2(-0.205,-0.51),vec2(0.205,-0.51))-0.03);
  d = min(d,max(x-0.045+0.35*(q.y+0.24),abs(q.y+0.36)-0.125));
  d = min(d,barDist(q,vec2(-0.067,-0.23),vec2(0.067,-0.23))-0.021);
  d = min(d,abs(length(q-vec2(0.0,0.48))-0.068)-0.02);
  d = min(d,barDist(q,pivot,vec2(0.0,0.418))-0.029);
  return d;
}
float beamDist(vec2 q, vec2 pivot, vec2 dir, vec2 up) {
  vec2 beam = vec2(abs(dot(q-pivot,dir)),dot(q-pivot,up));
  float t = clamp(beam.x/p_span,0.0,1.0);
  float arch = 0.046*t*(1.0-t)*4.0;
  float d = max(abs(beam.y-arch)-mix(0.041,0.021,t),beam.x-p_span);
  d = min(d,max(0.2*abs(dot(q-pivot,dir))-0.009-0.045*beam.y,abs(beam.y+0.095)-0.094));
  for (int i=0; i<2; ++i) {
    vec2 hook = pivot+(float(i)*2.0-1.0)*dir*p_span;
    d = min(d,length(q-hook)-0.038);
  }
  return d;
}
float panDist(vec2 q, vec2 hook) {
  vec2 rim = hook+vec2(sin(p_lag),-cos(p_lag))*p_drop;
  vec2 halfRim = vec2(p_pan,0.0);
  float d = min(barDist(q,hook,rim-halfRim),barDist(q,hook,rim+halfRim))-max(0.013+0.007*EDGE,0.58*PIXEL);
  d = min(d,barDist(q,rim-halfRim,rim+halfRim)-0.019);
  vec2 bowl = q-rim;
  d = min(d,max(bowl.y,length(vec2(bowl.x,1.72*bowl.y))-p_pan));
  return d;
}
vec4 shape(vec2 uv) {
  if (p_layer < 0.5) {
    vec2 lamp = vec2(uv.x-0.085*uv.y,uv.y*1.09);
    float noise = vnoise(lamp*5.0+p_grain)-0.5;
    float r = mix(length(lamp),max(abs(lamp.x),abs(lamp.y)),0.26)+noise*0.045;
    float edge = r-0.913;
    float light = 1.0-smoothstep(0.18,0.96,length(lamp+vec2(0.19,-0.12)));
    vec3 pool = mix(c0,c2,0.15+0.68*light+0.11*noise);
    pool = mix(pool,c1,0.47*smoothstep(0.48,0.94,r));
    float opacity = EDGE > 0.2 ? 0.94*(1.0-smoothstep(0.64,0.955,r)) : fill(edge);
    return vec4(pool,opacity);
  }
  vec2 q = vec2(uv.x-p_slant*uv.y,uv.y);
  vec2 pivot = vec2(0.0,0.325);
  vec2 dir = vec2(cos(p_angle),sin(p_angle));
  vec2 up = vec2(-dir.y,dir.x);
  // The balance is measured as separate parts so each can stand at its own depth; a pixel belongs to the
  // nearest part, so drawing the parts on top of each other covers exactly the whole silhouette.
  float dStand = standDist(q,pivot);
  float dBeam = beamDist(q,pivot,dir,up);
  float dPivot = length(q-pivot)-0.086;
  float dLeft = panDist(q,pivot-dir*p_span);
  float dRight = panDist(q,pivot+dir*p_span);
  float d = dStand;
  float owner = 1.0;
  if (dBeam < d) { d = dBeam; owner = 2.0; }
  if (dPivot < d) { d = dPivot; owner = 3.0; }
  if (dLeft < d) { d = dLeft; owner = 4.0; }
  if (dRight < d) { d = dRight; owner = 5.0; }
  d = max(d,0.031-length(q-pivot));
  if (p_layer > 1.5 && abs(owner-p_part) > 0.5) return vec4(0.0);
  if (p_layer < 1.5) {
    float feather = p_softness*(0.84+0.34*q.y);
    float a = EDGE > 0.2 ? 0.59*halo(max(d,0.0),feather) : fillw(d-feather*0.44,0.15);
    return vec4(mix(c1,c0,0.36),a);
  }
  return vec4(mix(c1,c0,0.09)*(0.33+0.14*smoothstep(-0.52,0.55,q.y)),fillw(d,0.14));
}`,
});
