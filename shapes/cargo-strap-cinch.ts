import { defineShape } from '../core/define.ts';

// Oblique projection: each unit away exposes 0.5 units of lid and right face.
export const freightCase = defineShape({
  name: 'freight-case',
  about: 'Slatted transit chest on skids, with inset boards, reinforced edges and upright handling marks.',
  params: { span: 1.82, height: 1.55, depth: 1, grain: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * 2.7 + vec2(0.25 * p_depth, 1.35);
  float w = p_span;
  float h = p_height;
  float d = 0.5 * p_depth;
  float y = q.y - 0.18;
  float side = q.x - w;
  float lid = y - h;
  float z = max(0., max(side, lid));
  float x = q.x - z;
  float v = y - z;
  float face = max(max(-w - q.x, -y), max(z - d, max(side - y, lid - q.x - w) * 0.707));
  float along = v;
  float border = min(w - abs(x), min(v, h - v));
  float shade = 0.76;
  if (z > 0.) {
    border = min(min(z, d - z), side > lid ? min(v, h-v) : w - abs(x));
    if (side > lid) { shade = 0.48; } else { along = z * h / d; shade = 1.0; }
  }
  float plank = along * 4. / h;
  float band = fract(plank);
  float grain = sin(53. * along + 1.7 * sin(4. * x + 17. * p_grain) + 3. * floor(plank));
  vec3 paint = mix(c1, c0, 0.16 + 0.12 * mod(floor(plank), 2.) + 0.035 * grain);
  paint *= mix(0.48, 1., smoothstep(0.01, 0.08, band));
  paint = mix(paint, c0, 0.30 * step(0.94, band));
  float rail = z > 0. ? 0.072 : 0.145;
  if (border < rail) {
    paint = mix(c1, c0, 0.68 + 0.25 * step(rail - 0.035, border));
    if (border < 0.027) paint *= 0.43;
  }
  if (z <= 0.) {
    vec2 corner = vec2(w - abs(x), min(v, h - v));
    if (max(corner.x, corner.y) < 0.235) {
      paint = mix(c1, c2, 0.48);
      if (length(corner - 0.112) < 0.046) paint = c1 * 0.4;
    }
    vec2 mark = vec2(abs(x + w - 0.38) - 0.078, v - h * 0.68);
    float arrow = min(max(abs(mark.x) - 0.022, abs(mark.y) - 0.12),
                      max(abs(mark.x) + mark.y * 0.68 - 0.117, 0.07 - mark.y));
    if (min(arrow, max(abs(x + w - 0.38) - 0.153, abs(mark.y + 0.15) - 0.017)) < 0.) paint = c2;
  }
  float foot = max(abs(q.y - 0.085) - 0.083, min(abs(q.x) - 0.19, abs(abs(q.x) - w + 0.22) - 0.18));
  if (foot < face) paint = mix(c1, c0, 0.42);
  float railBase = max(abs(q.y - 0.156) - 0.068, abs(q.x) - w);
  if (railBase < face) paint = mix(c1, c0, 0.17);
  float edge = min(min(face, foot), railBase) / 2.7;
  return vec4(inked(paint * shade, edge * 3.), fillw(edge, 0.045));
}`,
});

export const tieRatchet = defineShape({
  name: 'tie-ratchet',
  about: 'Chamfered ratchet frame, webbing slot and a locking roller.',
  params: { latch: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 a = abs(uv);
  float edge = max(max(a.x - 0.86, a.y - 0.81), a.x + a.y - 1.46);
  vec3 metal = mix(c0, c1, 0.33 + 0.3 * uv.y);
  if (max(a.x - 0.58, a.y - 0.62) < 0.) metal = c1 * 0.33;
  if (a.x < 0.39 && a.y < 0.63) metal = c2;
  float drum = uv.y - mix(0.3, -0.18, p_latch);
  if (abs(drum) < 0.21 && a.x < 0.71) metal = mix(c1, c0, smoothstep(-0.2, 0.13, drum));
  if (length(vec2(a.x - 0.69, drum)) < 0.105) metal = c0;
  return vec4(inked(metal, edge), fillw(edge, 0.12));
}`,
});
