import { defineShape } from '../core/index.ts';

// A single moving local frame keeps the bore, its thread and the travelling reflection aligned.
export const swingingBead = defineShape({
  name: 'swinging-glass-bead',
  about: 'Threaded spherical bead with a refracted lower crescent or turned wood grain and a swept glint.',
  params: { layer: 0, span: 1, radius: 0.3, cord: 0.02, angle: 0, sweep: 0, flare: 1, grain: 0, slice: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float reach = p_span;
    float r = p_radius;
    vec2 axis = vec2(sin(p_angle), -cos(p_angle));
    vec2 side = vec2(-axis.y, axis.x);
    vec2 anchor = vec2(0.0, 0.56 * p_span);
    vec2 t = uv - anchor;
    vec2 local = vec2(dot(t, side), dot(t, axis));
    vec2 q = (local - vec2(0.0, reach)) / r;
    float dist = length(q);
    if (p_layer < 0.5) {
      float w = max(p_cord, min(0.55*PIXEL, 0.21*r));
      float stringD = length(vec2(local.x, local.y - clamp(local.y, 0.0, reach - 0.65*r))) - w;
      float cap = length(vec2(local.x, local.y*1.15)) - 2.25*w;
      float knot = length((q + vec2(0.0, 1.03))*vec2(0.77, 1.0))*r - 0.143*r;
      float d = min(stringD, min(cap, knot));
      vec3 thread = mix(c1, c0, smoothstep(-w, w, -local.x));
      thread = mix(thread, c2, 0.78*fillw(abs(local.x + w*0.26) - w*0.24, w));
      return vec4(inked(thread, d*4.0), fillw(d, w));
    }
    vec2 v = (uv - anchor - axis*reach) / r;
    vec2 bore = (q + vec2(0.0, 0.74))*vec2(1.0, 1.88);
    float hole = length(bore);
    if (p_layer > 2.5) {
      float capR = sqrt(max(0.01, 1.0 - p_slice * p_slice));
      float d = (dist - capR) * r;
      float z = p_slice >= 0.0 ? sqrt(max(0.0, 1.0 - dist * dist)) : max(0.0, sqrt(max(0.0, 1.0 - dist * dist)) + p_slice * 0.72);
      float lit = clamp(0.54 * z + 0.36 * v.y - 0.27 * v.x + 0.21, 0.0, 1.0);
      float bend = length(v - vec2(0.16 * p_sweep, 0.41));
      vec3 glass = mix(c1 * 0.62, c0, smoothstep(0.25, 0.98, lit));
      glass = mix(glass, c2, 0.88 * smoothstep(0.87, 1.19, bend));
      glass = mix(glass, c1 * 0.65, smoothstep(0.79, 0.95, dist));
      float annual = 21.0 * (q.x + 0.2 * q.y + 0.21 * z) + 1.8 * sin(q.y * 4.3 + PLAY * 6.28);
      float grainLine = smoothstep(0.53, 0.96, sin(annual + 0.39 * sin(annual * 2.0)));
      vec3 wood = mix(c1, c0, lit) * (1.0 - 0.24 * grainLine);
      wood = mix(wood, c2, 0.38 * lit * lit);
      vec3 body = mix(glass, wood, p_grain);
      float a = fillw(d, r);
      if (p_slice > 0.0 && p_slice < 0.70) a *= 1.0 - fillw((hole - 0.295) * r, r * 0.12);
      return vec4(body, a);
    }
    if (p_layer < 1.5) {
      float z = sqrt(max(0.0, 1.0 - dist*dist));
      float lit = clamp(0.54*z + 0.36*v.y - 0.27*v.x + 0.21, 0.0, 1.0);
      float bend = length(v - vec2(0.16*p_sweep, 0.41));
      vec3 glass = mix(c1*0.62, c0, smoothstep(0.25, 0.98, lit));
      glass = mix(glass, c2, 0.88*smoothstep(0.87, 1.19, bend));
      glass = mix(glass, c1*0.65, smoothstep(0.79, 0.95, dist));
      glass = mix(glass, c0, 0.83*stroke((dist - 0.926)*r, 0.054*r));
      float annual = 21.0*(q.x + 0.2*q.y + 0.21*z) + 1.8*sin(q.y*4.3 + PLAY*6.28);
      float grainLine = smoothstep(0.53, 0.96, sin(annual + 0.39*sin(annual*2.0)));
      vec3 wood = mix(c1, c0, lit) * (1.0 - 0.24*grainLine);
      wood = mix(wood, c2, 0.38*lit*lit);
      vec3 body = mix(glass, wood, p_grain);
      body = mix(body, c2, fillw((hole - 0.285)*r, r*0.12));
      body = mix(body, c1*0.34, fillw((hole - 0.215)*r, r*0.1));
      float end = max(abs(q.x)*r - p_cord, (q.y + 0.74)*r);
      body = mix(body, mix(c0, c1, 0.38), fillw(end, p_cord));
      float d = (dist - 1.0)*r;
      return vec4(inked(body, d*2.5), fillw(d, r));
    }
    vec2 h = v - vec2(-0.44 + 0.26*p_sweep, 0.42 - 0.1*p_sweep);
    vec2 a = vec2(0.82*h.x - 0.57*h.y, 0.57*h.x + 0.82*h.y);
    float fleck = length(a*vec2(0.63, 1.44)) - 0.148;
    float dotD = length(h - vec2(0.275, 0.107)) - 0.069;
    float arc = max(abs(length(v + vec2(0.03, 0.02)) - 0.73) - 0.047, 0.68 - dot(v, vec2(0.54, -0.84)));
    float shine = fillw(min(min(dotD, fleck), arc)*r, r*0.10);
    vec2 b = abs(vec2(h.x + 0.17*h.y, h.y - 0.17*h.x));
    float star = min(b.x*0.92 + 5.0*b.y, b.y*0.78 + 5.0*b.x) - p_flare;
    float flare = fillw(star*r*0.25, 0.09*r);
    vec3 light = mix(c1, c0, max(shine, flare));
    float bloom = halo(length(h)*r, max(0.0001, p_flare*r*0.88));
    float alpha = max(max(shine, flare), bloom*0.55*EDGE);
    return vec4(light, alpha);
  }`,
});
