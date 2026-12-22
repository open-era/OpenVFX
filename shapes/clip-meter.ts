import { defineShape } from '../core/define.ts';

// One segmented level meter with a red clip indicator bar above it. Everything is laid out in proportional quad
// units (q.y spans the quad's half-height, q.x is scaled by the quad's aspect) so distances stay uniform for any
// meter width and bar height. Layer 0 draws the frame, slots and scale; 1 the lit LED cells; 2 the red clip zone
// over them; 3 the peak-hold marker; 4 the flickering clip bar.
export const clipMeter = defineShape({
  name: 'clip-meter',
  about: 'A segmented LED level meter: its track and ticks, lit cells, red clip zone, peak marker and clip indicator bar.',
  params: {
    layer: 0,
    aspect: 2,
    cells: 22,
    level: 0,
    peak: 0,
    clipStart: 0.82,
    lit: 0,
    over: 0,
  },
  glsl: `float cmBox(vec2 p, vec2 h, float r) {
  vec2 d = abs(p) - h + r;
  return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float asp = max(p_aspect, 0.2);
  vec2 q = vec2(uv.x * asp, uv.y);
  float x0 = -0.86 * asp;
  float x1 = 0.86 * asp;
  float bw = x1 - x0;
  float gap = 0.16;
  float n = max(1.0, floor(p_cells + 0.5));
  float cw = bw / n;
  float fx = clamp((q.x - x0) / bw, 0.0, 1.0);
  float ci = clamp(floor(fx * n), 0.0, n - 1.0);
  float cf = (ci + 0.5) / n;
  float vy = clamp((q.y + 0.20) / 0.195, -1.0, 1.0);

  if (p_layer < 0.5) {
    // Frame bezel, recessed slot bed, unlit cells, clip slot and the scale ticks below.
    float bd = cmBox(q - vec2(0.0, -0.20), vec2(0.86 * asp + 0.09, 0.35), 0.07);
    float rec = cmBox(q - vec2(0.0, -0.20), vec2(0.86 * asp + 0.015, 0.275), 0.045);
    vec3 col = mix(mix(mix(c1, c0, 0.42), c2, 0.48), mix(c1, c0, 0.05) * 0.46, fillw(rec, 0.7));
    float lx = mod(q.x - x0, cw) - cw * 0.5;
    float cd = cmBox(vec2(lx, q.y + 0.20), vec2(cw * (1.0 - gap) * 0.5, 0.195), 0.028);
    cd = max(cd, max(x0 - q.x, q.x - x1));
    col = mix(col, mix(c1, c0, 0.16) * 0.34, fillw(cd, 0.2) * 0.94);
    float cs = cmBox(q - vec2(0.0, 0.48), vec2(0.86 * asp + 0.025, 0.17), 0.05);
    col = mix(col, mix(c1, c0, 0.04) * 0.40, fillw(cs, 0.5));
    vec3 framed = inked(col, min(bd, cs));
    float a = max(fillw(bd, 1.0), fillw(cs, 0.5));
    // Scale ticks under the meter: every tenth, longer every fifth and at the ends.
    float fi = clamp(floor((q.x - x0) / bw * 10.0 + 0.5), 0.0, 10.0);
    float tx = abs(q.x - (x0 + fi / 10.0 * bw));
    float major = step(mod(fi, 5.0), 0.5);
    float tw = max(mix(0.013, 0.024, major), 0.5 * PIXEL * asp);
    float tl = mix(0.046, 0.082, major);
    float tick = fillw(max(tx - tw, abs(q.y + 0.72) - tl), 0.14);
    return vec4(mix(framed, c2, tick), max(a, tick));
  }

  float lx = mod(q.x - x0, cw) - cw * 0.5;
  float cellD = cmBox(vec2(lx, q.y + 0.20), vec2(cw * (1.0 - gap) * 0.5, 0.195), 0.028);
  cellD = max(cellD, max(x0 - q.x, q.x - x1));
  float lit = step(cf, p_level + 0.0005);

  if (p_layer < 1.5) {
    // Lit LED cells, cooler low on the bar and hotter toward the clip end.
    vec3 base = cf < 0.4 ? mix(c1, c0, 0.22) : cf < 0.6 ? c0 : c2;
    vec3 col = base * (0.84 + 0.24 * smoothstep(-0.9, 0.9, vy));
    col = mix(col, c2, 0.5 * smoothstep(0.35, 1.0, vy) * smoothstep(0.08, 0.8, cf));
    return vec4(col, fillw(cellD, 0.2) * lit);
  }
  if (p_layer < 2.5) {
    // The red clip zone painted over the top share of the lit cells, warming as the meter pegs.
    float zone = step(p_clipStart, cf);
    float heat = smoothstep(0.80, 1.0, cf);
    vec3 base = mix(c0, c1, 0.04 + 0.2 * heat * clamp(p_over, 0.0, 1.0));
    vec3 col = base * (0.86 + 0.20 * smoothstep(-0.9, 0.9, vy));
    col = mix(col, c1, 0.13 * smoothstep(0.55, 1.0, vy) * clamp(p_over, 0.0, 1.0));
    return vec4(col, fillw(cellD, 0.2) * lit * zone);
  }
  if (p_layer < 3.5) {
    // Peak-hold marker: a slim needle through the bar with a tab sitting on the top frame.
    float pxx = x0 + clamp(p_peak, 0.0, 1.0) * bw;
    float hw = max(0.034, 0.75 * PIXEL * asp);
    float nd = cmBox(q - vec2(pxx, -0.20), vec2(hw, 0.235), 0.018);
    float capH = max(0.095, 1.15 * PIXEL * asp);
    float capY = max(0.058, 0.75 * PIXEL);
    float cd2 = cmBox(q - vec2(pxx, 0.108), vec2(capH, capY), 0.028);
    float d = min(nd, cd2);
    vec3 col = mix(c0, c1, step(cd2, nd));
    return vec4(col, fillw(d, 0.2));
  }
  // The clip indicator bar: flickers between on (here) and hidden.
  if (p_lit < 0.5) return vec4(0.0);
  float halfx = 0.86 * asp;
  float bd = cmBox(q - vec2(0.0, 0.48), vec2(halfx, 0.14), 0.055);
  float ly = clamp((q.y - 0.48) / 0.14, -1.0, 1.0);
  vec3 col = mix(c0 * 0.66, c0, smoothstep(-1.0, 0.35, ly));
  float sd = cmBox(q - vec2(0.0, 0.49), vec2(halfx - 0.09, 0.036), 0.02);
  float stripe = fillw(sd, 0.22);
  col = mix(col, mix(c0, c1, 0.32), stripe * 0.8);
  col = mix(col, c1, 0.05 * smoothstep(0.65, 1.0, ly));
  return vec4(inked(col, bd), fillw(bd, 0.6));
}`,
});
