import { defineShape } from '../core/define.ts';

/** Inverse projection of a rounded slab rocking about its long hinge. */
export const foamCushion = defineShape({
  name: 'foam-cushion',
  about: 'A porous cushion with a rolled edge and a separate luminous welt around its upper face.',
  params: { angle: 0, thickness: 0.16, piping: 0, seam: 0.04, pulse: 1, grain: 0 },
  glsl: `float padEdge(vec2 q) {
  vec2 corner = abs(q) - vec2(0.395, 0.38);
  return length(max(corner, 0.0)) + min(max(corner.x, corner.y), 0.0) - 0.16;
}
vec4 shape(vec2 uv) {
  // Project right, away and up to (x + 0.22y, 0.74y + 0.78z).
  // Undo the rotation of right and up before measuring the cushion and its welt.
  float cs = cos(p_angle);
  float sn = sin(p_angle);
  float det = 0.74*cs - 0.22*0.78*sn;
  vec2 axis = vec2(-sn, 0.78*cs);
  vec2 p = uv - axis * p_thickness * 0.5 - vec2(0.0, abs(sn)*0.34);
  vec2 q = vec2(0.74*p.x-0.22*p.y, cs*p.y-0.78*sn*p.x)/det;
  float top = padEdge(q);
  if (p_piping > 0.5) {
    float line = abs(top + 0.056);
    float wire = stroke(line, p_seam * (0.72 + 0.4*p_pulse));
    float spill = EDGE * halo(line, p_seam * 2.8) * p_pulse;
    vec3 light = mix(c0, c1, wire * (0.42 + 0.58*p_pulse));
    return vec4(light, max(wire, spill));
  }
  // Project the thickness along the tilted normal, including the visible side walls.
  vec2 delta = vec2(0.74*axis.x-0.22*axis.y, cs*axis.y-0.78*sn*axis.x)*p_thickness/det;
  float wall = min(top, padEdge(q + delta));
  for (int i = 1; i < 6; i++) {
    wall = min(wall, padEdge(q + delta*(float(i)/6.0)));
  }
  float face = fillw(top, 0.18);
  float bevel = smoothstep(-0.15, -0.02, top);
  float belly = smoothstep(0.0, 0.3, -top);
  float shade = clamp(0.32 + 0.42*belly + q.y*0.29 - q.x*0.19 - sn*0.44, 0.0, 1.0);
  vec3 foam = mix(c1, c0, shade);
  // Four soft depressions catch a crescent of light along the lower edge.
  vec2 dent = q - sign(q)*vec2(0.21, 0.20);
  dent.y *= 1.65;
  float press = 1.0-smoothstep(0.012, 0.162, length(dent));
  foam = mix(foam, c1*0.6, 0.42*press);
  foam = mix(foam, c2, 0.36*press*smoothstep(0.0, 0.052, -dent.y));
  vec2 cell = q*9.0 + p_grain;
  float pore = hash21(floor(cell));
  float pit = length(fract(cell)-vec2(0.35 + 0.28*pore, 0.5));
  foam *= 1.0 - 0.23 * fillw((pit-0.17)*0.09, 0.035) * step(0.46, pore);
  foam = mix(foam, c2, bevel * (0.36 + 0.28*q.y));
  vec3 side = c1*(0.4 + 0.3*smoothstep(0.0, p_thickness, top));
  return vec4(inked(mix(side, foam, face), wall), fillw(wall, 0.2));
}`,
});
