import { defineShape } from '../core/index.ts';

/** All passes share the same facade coordinates, including the image below the quay. */
export const skylineSwitch = defineShape({
  name: 'skyline-switch',
  about: 'Stepped office towers with lit panes, mast lights and broken reflections on the water.',
  params: { pass: 0, towers: 9, height: 1, panes: 0.6, decks: 9, key: 1, surge: 0, depth: 0.34, shift: 0.41 },
  glsl: `float skylineHash(float a, float b, float c) {
  uint x = uint(int(a) + 1009) * 2654435761u + uint(int(b) + 1009) * 2246822519u + uint(int(c) + 1009) * 3266489917u;
  x ^= x >> 15; x *= 2246822519u; x ^= x >> 13; x *= 374761393u; x ^= x >> 16;
  return float(x >> 8) / 16777216.0;
}
vec4 shape(vec2 uv) {
    float pitch = 1.76 / p_towers;
    float slot = (uv.x + 0.88) / pitch;
    float i = clamp(floor(slot), 0.0, p_towers - 1.0);
    float x = (slot - i - 0.5) * pitch;
    float seed = skylineHash(i, p_key, 0.0);
    float style = skylineHash(i, p_key, 7.0);
    float center = abs((i + 0.5) / p_towers - 0.5) * 2.0;
    float h = min(1.06, (0.32 + 0.44 * seed + 0.37 * (1.0 - center) + 0.12 * mod(i, 2.0)) * p_height);
    float w = pitch * (0.39 + 0.085 * style);
    float y = uv.y + p_shift;
    float spire = step(0.55, style);
    float top = h + 0.035 + 0.145 * spire;
    float dx = abs(x);
    float aa = max(0.009, PIXEL);
    float facade = max(dx - w, max(-y, y - h));
    float ledge = max(dx - (0.42 + 0.35 * style) * w, abs(y - h - 0.014) - 0.021 - 0.035 * spire);
    float mast = max(dx - max(0.008, PIXEL * 0.5), max(h - y, y - top));
    float shell = min(facade, min(ledge, mast));
    if (p_pass < 0.5) {
      float rim = fillw(abs(shell) - 0.009, 0.02);
      vec3 wall = c0 * (0.49 + 0.26 * y / h + 0.1 * style);
      wall *= 1.0 - 0.38 * step(0.54 * w, x);
      return vec4(mix(wall, c1, rim * 0.67), fillw(shell, 0.05));
    }
    if (p_pass < 1.5) {
      vec2 q = vec2(x, y - top);
      float r = min(pitch * 0.21, (0.017 + 0.008 * style) * (1.0 + 0.6 * p_surge));
      float star = min(max(abs(q.x) - r * 0.37, abs(q.y) - 2.4 * r),
                       max(abs(q.y) - r * 0.37, abs(q.x) - 1.7 * r));
      float d = mix(max(abs(q.x) - w * 0.74, abs(q.y) - 0.014), min(star, length(q) - max(r, aa * 0.6)), spire);
      float bloom = halo(length(q), min(0.49 * pitch, 0.057 + 0.035 * p_surge));
      bloom *= 1.0 - smoothstep(0.32 * pitch, 0.5 * pitch, dx);
      return vec4(mix(c0, c1, fillw(d, r)), max(fillw(d, r), bloom * EDGE));
    }
    if (p_pass < 2.5) {
      float cols = 2.0 + step(0.44, style);
      float rows = max(3.0, floor(h * p_decks));
      vec2 grid = vec2(1.7 * w / cols, (h - 0.08) / rows);
      vec2 cell = vec2(x + 0.85 * w, y - 0.045) / grid;
      vec2 id = floor(cell);
      float roll = hash21(id + vec2(i * 3.0, p_key));
      vec2 pane = abs(fract(cell) - 0.5) * grid - max(grid * p_panes * 0.5, vec2(0.48 * PIXEL));
      float d = max(max(pane.x, pane.y), max(dx - w * 0.85, abs(y - h * 0.5 - 0.005) - h * 0.5 + 0.04));
      vec3 tint = mix(c0, c1, step(0.48, roll));
      tint = mix(tint, c2, step(1.5, mod(id.y + i, 3.0)));
      float edge = max(abs(x + 0.84 * w) - 0.14 * w, abs(y - h * 0.5) - h * 0.5 + 0.018);
      float trim = fillw(edge, 0.02);
      vec3 windows = mix(tint * (0.77 + 0.23 * roll), c1, trim);
      return vec4(windows * (1.0 + 0.38 * p_surge), max(fillw(d, 0.015), trim));
    }
    float strip = max(0.057, PIXEL * 1.8);
    float row = floor(-y / strip);
    float wave = hash21(vec2(i + p_key, row));
    float span = p_depth * (0.52 + 0.44 * seed);
    float band = abs(y + (row + 0.5) * strip) - strip * 0.26;
    float line = abs(x + 0.19 * w * sin(row * 2.2 + T * 4.0)) - w * (0.49 + 0.46 * wave) * clamp(1.0 + 0.74 * y / span, 0.0, 1.0);
    float water = max(max(line, band), max(y + 0.024, -y - span));
    float quay = max(abs(uv.x) - 0.9, abs(y) - 0.012);
    return vec4(mix(c0, c1, wave) * (0.66 + 0.34 * p_surge), fillw(min(water, quay), 0.025));
  }`,
});
