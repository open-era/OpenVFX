import { defineShape } from '../core/define.ts';

/** Elevation of a bolstered seat, with the top projected toward the viewer. */
export const velvetBench = defineShape({
  name: 'velvet-bench',
  about: 'A rolled velvet cushion, its welt and the turned woodwork below it.',
  params: { panel: 0, press: 0.4, seat: 0, spread: 0.4, loft: 1, tufts: 6, nap: 0.5, trim: 0.025 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x * 1.1;
  float y = uv.y * 1.16 + 1.0;
  float ax = abs(x);
  if (p_panel < 0.5) {
    // Rail, a short apron, and a pair of turned legs with small ferrules.
    float legX = ax - 0.76 - 0.019 * (1.0 - y * 2.0);
    float bulb = length(vec2(legX, (y - 0.393) * 0.87)) - 0.077;
    float spindle = max(abs(legX) - (0.045 + 0.04 * y), abs(y - 0.29) - 0.26);
    float toe = max(abs(legX) - 0.059, abs(y - 0.062) - 0.045);
    float leg = min(min(bulb, spindle), toe);
    float apron = max(ax - 0.851, max(y - 0.72, 0.53 - 0.097 * pow(ax, 4.0) - y));
    float rail = max(ax - 0.89, abs(y - 0.64) - 0.072);
    float d = min(leg, min(apron, rail));
    float polish = 1.0 - smoothstep(0.001, 0.048, abs(legX + 0.024));
    float inlay = max(stroke(y - 0.602, 0.026), stroke(y - 0.494, 0.02));
    float stud = length(vec2((fract(x * 7.0 + 0.5) - 0.5) / 7.0, y - 0.646));
    vec3 wood = mix(c1 * 0.62, c0, 0.15 + 0.45 * polish);
    float gilding = max(smoothstep(0.565, 0.60, y), 0.68 * polish);
    wood = mix(wood, c2, 0.69 * gilding);
    wood = mix(wood, c2, max(max(inlay, fillw(stud - 0.017, 0.025)), 1.0 - smoothstep(0.085, 0.11, y)));
    return vec4(inked(wood, d * 2.6), fillw(d, 0.2));
  }
  // The pressed section follows a Gaussian in the long axis. The front cord
  // sinks less than the crown; the boxing remains pinned to the rail.
  float r = (x - p_seat) / p_spread;
  float dent = p_press * exp(-1.75 * r * r);
  float side = max(0.0, ax - 0.765) / 0.167;
  float turn = 1.0 - sqrt(max(0.0, 1.0 - side * side));
  float hem = 0.673 + 0.145 * turn;
  float crown = 0.68 + 0.88 * p_loft - 0.074 * x * x - dent - 0.205 * turn;
  float lip = 0.68 + 0.49 * p_loft - 0.53 * dent + 0.045 * turn;
  float edge = max(ax - 0.932, max(y - crown, hem - y));
  float z = clamp((y - lip) / max(0.045, crown - lip), 0.0, 1.0);
  float face = clamp((y - hem) / max(0.045, lip - hem), 0.0, 1.0);
  if (p_panel > 1.5) {
    float cord = abs(y - lip) - p_trim;
    float binding = min(cord, abs(y - hem - 0.042) - p_trim * 0.65);
    vec3 silk = mix(c1, c0, smoothstep(-p_trim, p_trim, y - lip));
    silk = mix(silk, c2, 0.64 * stroke(y - lip - p_trim * 0.42, p_trim * 0.46));
    return vec4(silk, fillw(max(binding, edge), 0.055));
  }
  // Map the staggered button pulls onto the receding top. Each depression
  // catches the light on its far side, and gathers a pair of diagonal folds.
  float col = x * p_tufts / (1.78 - 0.13 * z);
  vec2 q = vec2(fract(col + 0.5) - 0.5, (z - 0.52) * 0.84);
  float notch = length(q * vec2(1.0, 1.24));
  float fold = exp(-19.0 * abs(abs(q.x) - abs(q.y))) * (1.0 - smoothstep(0.02, 0.51, notch));
  float pull = exp(-20.0 * notch * notch);
  float pile = vnoise(vec2(x * 108.0 + PLAY * 21.0, (y + dent) * 40.0));
  float slope = 3.5 * dent * r / p_spread;
  float glint = exp(-4.4 * (slope + 0.32) * (slope + 0.32));
  float sheen = 0.19 + 0.6 * z + p_nap * (0.36 * glint + 0.21 * (pile - 0.5));
  sheen -= 0.74 * pull + 0.34 * fold + 0.57 * dent + 0.5 * turn;
  float flank = 0.06 + 0.42 * face + 0.095 * sin(6.283 * col) - 0.35 * turn - 0.5 * dent;
  float lightness = mix(flank, sheen, smoothstep(-0.012, 0.012, y - lip));
  vec3 cloth = mix(c1 * 0.54, c0, clamp(lightness, 0.0, 1.0));
  float brushed = smoothstep(0.33, 0.89, z) * (1.0 - pull) * (0.52 + 0.32 * glint);
  cloth = mix(cloth, c2, brushed);
  cloth = mix(cloth, c2, fillw(notch - 0.063, 0.08));
  return vec4(inked(cloth, edge * 1.9), fillw(edge, 0.22));
}`,
});
