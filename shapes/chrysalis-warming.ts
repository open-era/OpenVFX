import { defineShape } from '../core/define.ts';

export const warmingPalm = defineShape({
  name: 'warming-palm',
  about: 'An inward-facing open hand with curved fingers, a thumb pad and a rim lit by the palm.',
  params: { side: 1, heat: 0 },
  glsl: `float digitDist(vec2 p, vec2 a, vec2 b, float r, float tip) {
  vec2 ab = b - a;
  float t = clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0);
  return length(p - a - t * ab) - mix(r, tip, t);
}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * p_side, uv.y);
  vec2 q = p - vec2(0.0, -0.13);
  float palm = (length(q * vec2(1.0, 0.88)) - 0.409);
  float wrist = digitDist(p, vec2(-0.10, -0.37), vec2(-0.30,-0.82), 0.275, 0.23);
  wrist = max(wrist, -p.y - 0.86 - 0.31*p.x);
  float d = min(wrist, palm);
  vec2 f = p;
  f.x -= 0.32 * pow(max(0.0, p.y), 2.0);
  d = min(d, digitDist(f, vec2(-0.305,0.055), vec2(-0.43,0.49), 0.102,0.076));
  d = min(d, digitDist(f, vec2(-0.13,0.11), vec2(-0.206,0.705), 0.108,0.083));
  d = min(d, digitDist(f, vec2(0.06,0.11), vec2(0.052,0.81), 0.11,0.085));
  d = min(d, digitDist(f, vec2(0.25,0.08), vec2(0.318,0.67), 0.106,0.082));
  float thumb = digitDist(p, vec2(0.172,-0.31), vec2(0.51,-0.11), 0.193,0.117);
  thumb = min(thumb,digitDist(p, vec2(0.51,-0.11), vec2(0.676,0.118), 0.118,0.091));
  d = min(d, thumb);
  float rim = smoothstep(-0.095, -0.012, d);
  float fold = abs(length((p - vec2(0.48,-0.33))*vec2(0.8,1.0)) - 0.32);
  float crease = stroke(fold,0.024) * smoothstep(-0.28,-0.07,p.y) * smoothstep(0.09,0.3,p.x);
  float light = smoothstep(-0.47,0.56, p.x+0.32*p.y);
  vec3 flesh = mix(c1,c0,0.12+0.66*light+0.18*p_heat);
  flesh = mix(flesh,c1,0.74*crease);
  flesh = mix(flesh,c2,rim*(0.1+0.8*light)*p_heat);
  return vec4(inked(flesh, d*1.7), fillw(d,0.24));
}`,
});

export const silkChrysalis = defineShape({
  name: 'silk-chrysalis',
  about: 'A hanging pupa with a silk tether, overlapping abdominal plates and folded wing cases.',
  params: { heat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y;
  float x = abs(uv.x);
  float t = clamp((y + 0.81) / 1.52, 0.0, 1.0);
  float bands = 5.8 * (y - 0.44*x*x + 0.035*sin(6.0*x));
  float rib = 0.5+0.5*cos(6.2831853*bands);
  float upper = smoothstep(-0.15,0.14,y);
  float radius = sqrt(max(0.0,4.0*t*(1.0-t))) * (0.52-0.27*t);
  radius *= 1.0 - 0.33*smoothstep(0.36,0.72,y) - 0.10*upper*rib;
  float d = max(x-radius, max(-0.81-y,y-0.71));
  float thread = max(x-0.018, abs(y-0.79)-0.18);
  float knot = length((uv-vec2(0.0,0.665))*vec2(1.0,0.57))-0.057;
  d = min(d,min(thread,knot));
  float facet = x / max(radius,0.035);
  float wing = x - (0.018+0.53*(y+0.54)*(y+0.54));
  float cover = smoothstep(-0.03,0.01,wing) * (1.0-upper);
  float seam = stroke(wing,0.043) * (1.0-upper) * smoothstep(-0.69,-0.5,y);
  float stripe = upper * smoothstep(0.45,0.94,rib);
  float shade = clamp(0.96-0.82*facet*facet - 0.32*uv.x - 0.46*cover - 0.77*stripe,0.0,1.0);
  vec3 shell = mix(c1,c0,shade);
  float glint = stroke(facet-0.72,0.12)*smoothstep(-0.59,-0.15,y)*(1.0-upper);
  float hot = (0.98*seam + 0.72*upper*stroke(rib-0.19,0.28) + 0.8*glint + 0.28*halo(length(uv),0.48));
  shell = mix(shell,c2,clamp(hot*(0.36+0.64*p_heat),0.0,1.0));
  return vec4(inked(shell,d*1.6),fillw(d,0.32));
}`,
});
