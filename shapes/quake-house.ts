import { defineShape } from '../core/define.ts';

/** A hipped roof with eleven loose pantiles along its lowest course. */
export const quakeHouse = defineShape({
  name: 'quake-house',
  about: 'A two-storey house with sash windows, a brick chimney and a roof that sheds tiles from either end.',
  params: { lean: 0, shed: 0, pitch: 0.46 },
  glsl: `float houseBox(vec2 q, vec2 b) {
  vec2 d = abs(q) - b;
  return max(d.x, d.y);
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  q.x -= p_lean * clamp(q.y + 0.78, 0.0, 1.36);
  float x = abs(q.x);
  vec3 trim = c1 * 0.32;
  float wall = houseBox(q + vec2(0.0, 0.25), vec2(0.655, 0.51));
  float base = houseBox(q + vec2(0.0, 0.744), vec2(0.71, 0.046));
  vec3 col = c0 * (0.82 + 0.14 * q.y);
  float pilaster = abs(x - 0.587) - 0.039;
  float sill = abs(q.y + 0.21) - 0.024;
  col = mix(col, c1, fillw(min(pilaster, sill), 0.04));
  col = mix(col, trim, fillw(base, 0.08));
  float d = min(wall, base);

  // Recessed panes, a transom over the door and projecting window ledges.
  float wx = x - 0.405 * step(0.2, x);
  float wy = q.y + 0.016 + 0.455 * (1.0 - step(-0.21, q.y));
  vec2 w = vec2(wx, wy);
  float frame = houseBox(w, vec2(0.125, 0.154));
  float pane = houseBox(w, vec2(0.096, 0.126));
  float bars = min(abs(wx), abs(wy - 0.019)) - 0.012;
  float ledge = houseBox(w + vec2(0.0, 0.156), vec2(0.15, 0.019));
  col = mix(col, trim, fillw(frame, 0.1));
  col = mix(col, c2 * (0.9 + 0.8 * wy), fillw(max(pane,-bars), 0.05));
  col = mix(col, c1, fillw(ledge, 0.04));
  float entry = houseBox(q + vec2(0.0, 0.51), vec2(0.149, 0.233));
  col = mix(col, trim, fillw(entry, 0.08));
  col = mix(col, c1, fillw(houseBox(q + vec2(0.0, 0.56), vec2(0.114, 0.164)), 0.08));
  col = mix(col, c2, fillw(houseBox(q + vec2(0.0, 0.348), vec2(0.115, 0.033)), 0.05));
  col = mix(col, c2, fillw(length(q - vec2(0.069,-0.55)) - 0.02, 0.02));

  float vent = houseBox(q - vec2(0.443, 0.60), vec2(0.088, 0.23));
  float cap = houseBox(q - vec2(0.443, 0.816), vec2(0.119, 0.042));
  d = min(d, min(vent, cap));
  col = mix(col, c0 * 0.71, fillw(vent, 0.1));
  col = mix(col, trim, fillw(cap, 0.06));

  float v = (q.y - 0.26) / p_pitch;
  float roof = max(x - 0.824 + 0.54 * v, max(-v, v - 1.0) * p_pitch);
  float ridge = houseBox(q - vec2(0.0, 0.26 + p_pitch), vec2(0.32, 0.037));
  float fascia = houseBox(q - vec2(0.0, 0.236), vec2(0.796, 0.044));
  d = min(d, min(roof, min(ridge, fascia)));
  col = mix(col, trim, fillw(fascia, 0.06));
  vec2 cell = vec2(q.x / (0.15 - 0.039 * clamp(v, 0.0, 1.0)), v * 4.0);
  cell.x += 0.5 * mod(floor(cell.y), 2.0);
  vec2 f = fract(cell + vec2(0.5, 0.0));
  float course = min(min(f.x, 1.0 - f.x), f.y);
  vec3 tile = mix(c1, c2, 0.22 + 0.27 * f.y + 0.18 * smoothstep(0.5, 0.85, f.x));
  tile = mix(trim, tile, smoothstep(0.03, 0.13, course));
  col = mix(col, tile, fillw(roof, 0.09));
  col = mix(col, c2, fillw(ridge, 0.06));

  // The same outside-in order is used by the falling pieces.
  float slot = floor(q.x / 0.15 + 0.5);
  float order = 2.0 * (5.0 - abs(slot)) + step(0.5, slot);
  vec2 lip = vec2(q.x - slot * 0.15, q.y - 0.24);
  float loose = max(abs(slot) - 5.5, max(p_shed - order - 0.5,
    houseBox(lip, vec2(0.067, 0.075))));
  d = min(d, loose);
  col = mix(col, mix(c1, c2, 0.72 + 2.0 * lip.y), fillw(loose, 0.04));
  return vec4(inked(col, d * 1.8), fillw(d, 0.12));
}`,
});
