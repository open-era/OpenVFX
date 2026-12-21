// A waypoint beacon for a hyperspace route: a compass ring with tapered rays around a hot core.
import { defineShape } from '../core/define.ts';

export const routeGate = defineShape({
  name: 'route-gate',
  about: 'A glowing waypoint beacon: a compass ring, tapered compass rays and a hot core. Scale it in as a route opens.',
  params: { radius: 0.66, line: 0.14, spikes: 4, spin: 0.3, flare: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x) + p_spin;
  float seg = 6.2831853 / max(p_spikes, 1.0);
  float a = abs(mod(ang + seg * 0.5, seg) - seg * 0.5);
  float R = p_radius;
  float dRing = abs(r - R) - p_line * 0.5;
  float reach = R * 1.24;
  float hw = (1.0 - clamp(r / reach, 0.0, 1.0)) * seg * 0.4;
  float dRay = max((a - hw) * r, r - reach);
  float dCore = r - R * 0.32;
  float d = min(min(dRing, dRay), dCore);
  vec3 col = mix(c1, c0, smoothstep(R * 0.15, R * 1.05, r));
  col = mix(col, c2, fillw(dCore, 0.4));
  float glow = halo(max(d, 0.0), 0.2);
  float alpha = max(fill(d), EDGE * 0.55 * p_flare * glow);
  return vec4(inked(col, d), alpha);
}`,
});
