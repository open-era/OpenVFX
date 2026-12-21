import { defineShape } from '../core/define.ts';

// The halo, stone and heat share a cut. The hot mask recedes across it without moving the vertices.
export const crystalCut = defineShape({
  name: 'cooling-crystal-cut',
  about: 'Double terminated prism with a slanted table, kite facets and a retreating incandescent inclusion.',
  params: { pass: 0, breadth: 0.38, shoulder: 0.37, table: 0.4, offset: 0, cold: 0, reach: 0.2, polish: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x / p_breadth;
  float y = uv.y;
  float a = abs(x);
  float cap = 0.76 - p_shoulder;
  float slope = cap / p_breadth;
  float d = max(abs(uv.x) - p_breadth, (abs(y) + cap*a - 0.76) / sqrt(1.0 + slope*slope));
  if (p_pass < 0.5) {
    float radius = p_reach * (1.0 - 0.56*p_cold);
    vec3 tint = mix(c0, mix(c1, c2, 0.4), smoothstep(0.1, 0.87, p_cold));
    float corona = halo(max(0.0,d), radius) * (0.68 - 0.35*p_cold);
    if (EDGE < 0.2) corona = fillw(d - radius*0.25, 0.15);
    return vec4(tint, corona);
  }
  // Project the upper and lower pyramids onto a narrower, offset front face.
  float ridge = p_offset + 0.12*y;
  float side = x - ridge;
  float signX = sign(side);
  float face = abs(side) - p_table;
  float run = clamp(face / (1.0 - p_table - signX*ridge), 0.0, 1.0);
  float shoulder = p_shoulder - (1.0-run)*(0.14 + 0.075*side);
  float end = abs(y) - shoulder;
  float taper = clamp(end / max(0.01, 0.76-shoulder), 0.0, 1.0);
  float rib = abs(x - ridge*(1.0-taper)) - p_table*(1.0-taper);
  float key = 0.5 + 0.14*y - 0.16*side;
  if (face > 0.0) key = side < 0.0 ? 0.84 - 0.19*run : 0.08 + 0.18*run;
  if (end > 0.0) {
    key = rib < 0.0 ? 0.78 : (side < 0.0 ? 0.4 : 0.16);
    if (y < 0.0) key = 0.92 - key;
    key += 0.17*taper;
  }
  float inner = abs(y + 0.045) + abs(side)*0.56;
  float reflected = step(0.0, y - 0.39*x + 0.09) - step(0.0, y - 0.39*x - 0.035);
  key += p_polish * (0.23*reflected + 0.2*(1.0-smoothstep(0.0,0.4,inner)));
  float seam = min(abs(end), abs(rib)*p_breadth);
  float edge = max(stroke(seam,0.011), stroke(d + 0.016,0.014));
  float front = abs(y) + 0.29*a + 0.12*run + 0.06*side;
  float heat = front - mix(1.13, -0.16, p_cold);
  float opacity = fillw(d,0.18);
  vec3 rgb = mix(c1*0.49, c0, smoothstep(0.0,0.7,key));
  rgb = mix(rgb,c2,0.72*smoothstep(0.58,1.0,key));
  if (p_pass > 1.5) {
    rgb = mix(c0*0.61, c1, smoothstep(0.1,1.05,key));
    rgb = mix(rgb,c2,0.77*(1.0-smoothstep(0.01,0.44,inner + 0.22*p_cold)));
    opacity *= fillw(heat,0.32);
  }
  rgb = mix(rgb,c2,edge*p_polish*0.83);
  return vec4(inked(rgb,d),opacity);
}`,
});

export const crystalGleam = defineShape({
  name: 'cooling-crystal-gleam',
  about: 'A four-point reflection with a fine horizontal ray and a bright pin at its crossing.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float d = (q.x + 0.76*q.y + 5.0*q.x*q.y - 0.68) * 0.4;
  return vec4(mix(c0,c1,1.0-smoothstep(0.0,0.53,length(q))),fillw(d,0.25));
}`,
});
