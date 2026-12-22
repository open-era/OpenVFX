import { defineShape } from '../core/define.ts';

export const reactorDistrict = defineShape({
  name: 'skyscraper-cores',
  about: 'Stepped office towers with recessed reactor chambers and light travelling through their spines.',
  params: { plan: 1, count: 5, windows: 0.52, radius: 0.58, lag: 0.16, phase: 0, depth: 0.95, pass: 0, painted: 0, group: -1 },
  glsl: `vec4 shape(vec2 uv) {
  // The same street plan registers the three passes even when a game hides the buildings.
  float pitch = 1.88 / p_count;
  float slot = (uv.x + 0.94) / pitch;
  float i = clamp(floor(slot), 0.0, p_count - 1.0);
  float x = (slot - i - 0.5) * pitch;
  float y = uv.y + 0.76;
  float a = hash21(vec2(i, p_plan));
  float b = hash21(vec2(p_plan, i + 3.0));
  float centre = abs(i - 0.5 * (p_count - 1.0));
  float inGroup = p_group < 0.0 ? 1.0 : step(abs(mod(i, 3.0) - p_group), 0.5);
  float showLow = p_group < 0.0 ? 1.0 : 0.0;
  float h = 1.33 - 0.48 * centre / (0.5 * p_count) + 0.23 * (a - 0.5) + 0.12 * cos(centre * 3.14);
  float w = pitch * (0.36 + 0.085 * b);
  float ax = abs(x);
  float spine = h * (0.46 + 0.22 * b);
  float dy = abs(y - spine);
  float beat = 0.5 + 0.5 * cos(6.2831853 * (p_phase - i * p_lag));
  float charge = 1.0 - p_depth * (1.0 - beat * beat);
  float wave = 0.5 + 0.5 * cos(6.2831853 * (p_phase - i * p_lag - dy * 0.73));
  float surge = 1.0 - p_depth * (1.0 - wave * wave);
  float crown = mix(0.32, 0.68, b) * w;
  float roof = h - (0.045 + 0.1 * a) * step(crown, ax) - 0.09 * step(0.8 * w, ax);
  if (a < 0.38) {
    roof = h - max(0.0, x / w + 0.3) * 0.14;
  }
  float wall = max(ax - w, max(-y, y - roof)) + (1.0 - inGroup) * 100.0;
  float mast = max(abs(x - (a - 0.5) * w * 0.6) - max(0.009, PIXEL * 0.52), max(h - 0.11 - y, y - h - 0.085 * b - 0.04)) + (1.0 - inGroup) * 100.0;
  // Lower office blocks sit behind the main street, filling the gaps at its foot.
  float block = floor((uv.x + 0.94) * 14.0);
  float lowRoof = 0.12 + 0.27 * hash21(vec2(block, p_plan + 1.0));
  float low = max(abs(uv.x) - 0.94, max(-y, y - lowRoof)) + (1.0 - showLow) * 100.0;
  float body = min(min(wall, mast), low);
  float r = w * p_radius;
  float chamber = max(max(ax, dy), (ax + dy) * 0.72);
  if (p_pass > 0.5 && inGroup < 0.5) return vec4(0.0);
  if (p_pass < 0.5) {
    // Setbacks, bevels and the shadow of a deep central service duct.
    float facade = 0.11 + 0.12 * smoothstep(0.0, h, y) + 0.11 * step(x, -0.55 * w);
    float recess = min(chamber - r * 1.14, ax - w * 0.27);
    // Let supplied paint cover the glass, leaving only the recessed channel in shadow.
    vec3 panels = mix(c0, c2, step(x, -0.42 * w));
    panels = mix(panels, c1, step(0.58 * w, x));
    float shade = mix(facade, 0.83 + 0.15 * smoothstep(0.0, h, y), p_painted);
    vec3 rgb = mix(c0, panels, p_painted) * shade * (0.32 + 0.68 * step(0.0, recess));
    float rim = 1.0 - smoothstep(0.0, 0.014, abs(body));
    rgb += c1 * (0.2 + 0.3 * surge) * rim;
    rgb += c2 * 0.32 * (1.0 - smoothstep(0.0, 0.014, abs(recess))) * step(y, h - 0.085);
    rgb = mix(rgb, c0 * 0.34 + c1 * 0.1, step(0.0, wall) * step(low, 0.0));
    return vec4(inked(rgb, body * 5.0), fillw(body, 0.075));
  }
  if (p_pass < 1.5) {
    vec2 grid = vec2((ax / w - 0.32) * 3.2, y * 15.0);
    vec2 pane = (abs(fract(grid) - 0.5) - vec2(0.33, 0.24)) * vec2(w / 3.2, 1.0 / 15.0);
    float tenant = hash21(floor(grid) + vec2(i * 3.0 + p_plan, 4.0 * sign(x)));
    float blind = max(max(-grid.x, grid.x - 2.0) * w / 3.2, max(0.07 - y, y - roof + 0.06));
    float d = max(max(pane.x, pane.y), max(blind, r * 1.24 - chamber));
    float lit = fillw(d, 0.018) * step(tenant, p_windows);
    float deck = max(max(abs(y - h + 0.056) - 0.012, ax - w * 0.43), wall + 0.008);
    vec3 glass = mix(c1, c0, step(0.32, tenant)) * (0.45 + 0.48 * surge);
    return vec4(mix(glass, c0, fillw(deck, 0.025)), max(lit, fillw(deck, 0.025)));
  }
  // Paired conductors carry the flash away from the octagonal aperture.
  float pipe = max(abs(ax - w * 0.13) - max(w * (0.032 + 0.054 * surge), PIXEL * 0.52), max(0.04 - y, y - h + 0.1));
  float iris = chamber - r * (0.45 + 0.52 * charge);
  float lens = fillw(iris, r);
  float line = fillw(pipe, 0.025);
  float ring = fillw(abs(chamber - r) - 0.009, 0.025);
  float light = max(lens, max(line, ring));
  float haze = halo(max(iris, 0.0), r * 1.15) * (0.15 + 0.52 * charge) * step(0.2, EDGE);
  vec3 rgb = c0 * (0.3 + 0.7 * surge);
  rgb = mix(rgb, c1 * (0.5 + 0.5 * charge), ring);
  rgb = mix(rgb, mix(c0, c2, 1.0 - smoothstep(0.08, 0.67, chamber / r)), lens);
  return vec4(rgb, max(light, haze));
}`,
});
