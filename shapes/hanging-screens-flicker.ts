// Custom shapes for screen.hanging-screens-flicker: a row of monitors hanging from a top rail, every screen
// flickering in a top-to-bottom cascade with rolling scan bars and glitch tears.
// All coordinates are effect units: the quad's half-size (SIZE) maps uv (-1..1) directly onto the row's rectangle.
import { defineShape } from '../core/define.ts';

const HELPERS = `
float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}
float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
`;

/**
 * The hanging screens row, drawn in three passes selected by `mode`:
 * 0 = screen bodies (frame and lit glass face, part `screens`),
 * 1 = flicker content on the glass (rolling bars and glitch tears, part `flicker`),
 * 2 = light spill behind and around each screen (part `spill`).
 * Every pass computes the same per-panel layout from the parameters and the play seed, so all three line up.
 */
export const hangingScreens = defineShape({
  name: 'hanging-screens',
  about: 'A row of hanging display screens; mode 0 draws the bodies, 1 the flickering bars and glitch tears on the glass, 2 the light spill behind them.',
  params: {
    mode: 0,
    extX: 2.66,
    extY: 1.255,
    count: 4,
    spacing: 1.18,
    drop: 0.95,
    scale: 1,
    waves: 2,
    flicker: 0.82,
    cascade: 0.34,
    bars: 2,
    glitch: 0.65,
    seed: 0.25,
    calm: 0,
  },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  float n = clamp(round(p_count), 2.0, 6.0);
  float sc = max(p_scale, 0.05);
  float hw = 0.63 * sc;
  float hh = 0.46 * sc;
  float anchorY = (p_drop + 2.0 * hh) * 0.5 + 0.20;
  float pseed = fract(p_seed);
  float flatMode = 1.0 - smoothstep(0.15, 0.25, EDGE);
  float bars = max(1.0, round(p_bars));
  float act = 1.0 - clamp(p_calm, 0.0, 1.0);
  float mode = p_mode;
  vec2 w = uv * vec2(p_extX, p_extY);
  vec3 acc = vec3(0.0);
  float accA = 0.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    if (fi < n - 0.5) {
    float h1 = hash21(vec2(fi + 1.0, 3.0 + pseed * 97.0));
    float h2 = hash21(vec2(fi + 5.0, 11.0 + pseed * 53.0));
    float f = fract((fi + 0.5) * 0.6180339 + pseed * 7.0);
    float px = (fi - (n - 1.0) * 0.5) * p_spacing;
    float py = anchorY - 0.26 - p_drop * f - hh;
    float tilt = (h1 - 0.5) * 0.13;
    float ct = cos(tilt), st = sin(tilt);
    vec2 l = w - vec2(px, py);
    vec2 q = vec2(ct * l.x + st * l.y, -st * l.x + ct * l.y);
    float rad = 0.045 * sc;
    float t = 0.12 * sc;
    float gx = hw - t;
    float gy = hh - t;

    // Flicker timing: every cascade passes each screen once, delayed in proportion to how low it hangs (top-down).
    float wv = fract(U * p_waves + (0.10 + 0.05 * h2) - p_cascade * f);
    float dip = smoothstep(0.34, 0.42, wv) * (1.0 - smoothstep(0.52, 0.62, wv));
    float shimmer = 0.5 + 0.5 * sin(6.2831853 * (9.0 * U + h2));
    float level = clamp(1.0 - p_flicker * (0.92 * dip + 0.06 * shimmer) * act, 0.06, 1.0);

    if (mode > 1.5) {
      // ---- mode 2: spill behind each screen
      float d = sdRoundBox(q, vec2(hw, hh), rad);
      if (flatMode > 0.5) {
        vec2 bback = vec2(hw + 0.08 * sc, hh + 0.08 * sc);
        float dBack = sdRoundBox(q, bback, rad + 0.025);
        float cov = fill(dBack);
        if (cov > 0.001) {
          vec3 col = mix(mix(c0, c1, 0.62), mix(c0, c1, 0.12), level);
          float na = cov + accA * (1.0 - cov);
          acc = (col * cov + acc * accA * (1.0 - cov)) / max(na, 1e-4);
          accA = na;
        }
      } else {
        float g = halo(max(d, 0.0), 0.21 + 0.02 * level);
        float a = g * (0.34 + 0.30 * level);
        if (a > 0.002) {
          vec3 col = mix(c1, c0, g);
          float na = a + accA * (1.0 - a);
          acc = (col * a + acc * accA * (1.0 - a)) / max(na, 1e-4);
          accA = na;
        }
      }
    } else if (mode > 0.5) {
      // ---- mode 1: rolling bright bars and glitch tears over the glass
      float dGlass = sdRoundBox(q, vec2(gx, gy), rad * 0.55);
      float gCov = fill(dGlass);
      if (gCov > 0.001) {
        float v = clamp((q.y + gy) / max(2.0 * gy, 1e-4), 0.0, 1.0);
        float rollT = mix(U * bars, 0.37 * bars, clamp(p_calm, 0.0, 1.0));
        float pat = fract(v * bars + rollT + f * 0.27 + h2 * 0.43);
        float bar = (1.0 - smoothstep(0.04, 0.26, abs(pat - 0.5)));
        float bar2 = (1.0 - smoothstep(0.005, 0.055, abs(fract(pat + 0.16) - 0.5)));
        float gAmt = p_glitch * act * smoothstep(0.34, 0.44, wv) * (1.0 - smoothstep(0.54, 0.64, wv));
        float tick = floor(wv * 14.0);
        float row = floor(v * 12.0);
        float sliceOn = step(0.55, hash21(vec2(row + 1.0, tick + 7.0 * h1)));
        float bx = floor((q.x / max(gx, 1e-4) * 0.5 + 0.5) * 5.0);
        float blockOn = step(0.35, hash21(vec2(bx + 11.0, row * 1.7 + tick * 2.0 + 19.0)));
        float gl = gAmt * sliceOn * blockOn;
        float barI = max(bar, bar2 * 0.7);
        float sum = max(barI, gl);
        vec3 bcol = mix(c1, c0, clamp(sum + 0.12, 0.0, 1.0));
        vec3 col = mix(mix(c2, c1, 0.45), bcol, 0.30 + 0.70 * level);
        float aSoft = clamp(sum * (0.30 + 0.70 * level), 0.0, 1.0) * gCov;
        float aHard = step(0.42, sum) * gCov;
        float a = mix(aSoft, aHard, flatMode);
        if (a > 0.002) {
          float na = a + accA * (1.0 - a);
          acc = (col * a + acc * accA * (1.0 - a)) / max(na, 1e-4);
          accA = na;
        }
      }
    } else {
      // ---- mode 0: screen body (frame and lit glass)
      float dOuter = sdRoundBox(q, vec2(hw * 0.985, hh * 0.985), rad);
      float cov = fill(dOuter);
      if (cov > 0.001) {
        float dGlass = sdRoundBox(q, vec2(gx, gy), rad * 0.55);
        float gCov = fill(dGlass);
        vec3 fcol = mix(mix(c1, INK, 0.46), c0, 0.14 + 0.12 * clamp(l.y / hh, -1.0, 1.0));
        float innerRim = 1.0 - smoothstep(0.010 * sc, 0.045 * sc, dGlass);
        fcol = mix(fcol, c2, 0.55 * innerRim * step(0.0, dGlass));
        // Chin detail: a thin accent strip and a little power LED on the lower bezel.
        float chinY = -hh + 0.060 * sc;
        float dStrip = max(abs(q.y - chinY) - 0.012 * sc, abs(q.x) - gx * 0.52);
        fcol = mix(fcol, c2, 0.55 * fill(dStrip));
        float dLed = length(q - vec2(gx * 0.82, chinY)) - 0.022 * sc;
        fcol = mix(fcol, mix(c0, c2, 0.5 + 0.5 * level), fill(dLed));
        float v = clamp((q.y + gy) / max(2.0 * gy, 1e-4), 0.0, 1.0);
        float ux = clamp((q.x + gx) / max(2.0 * gx, 1e-4), 0.0, 1.0);
        vec3 bright = mix(c0, c2, clamp(0.20 + 0.36 * (1.0 - v) + 0.12 * (ux - 0.5), 0.0, 1.0));
        vec3 dim = mix(mix(c1, INK, 0.40), c0, 0.06);
        vec3 gcol = mix(dim, bright, 0.10 + 0.90 * level);
        float scan = 0.5 + 0.5 * sin(v * 44.0 + fi * 1.7 + h1 * 5.0);
        gcol = mix(gcol, mix(gcol, c0, 0.42), 0.20 * scan * (0.35 + 0.65 * level));
        float sheen = (1.0 - smoothstep(0.0, 0.42, abs(q.x / max(hw, 1e-4) + q.y / max(hh, 1e-4) * 0.72 - 0.36)));
        gcol = mix(gcol, mix(c0, c2, 0.5), 0.15 * sheen);
        float rimG = smoothstep(-0.055 * sc, -0.005 * sc, dGlass);
        gcol = mix(gcol, c2, 0.34 * rimG * (0.45 + 0.55 * level));
        vec3 col = mix(fcol, gcol, gCov);
        col = inked(col, dOuter);
        float na = cov + accA * (1.0 - cov);
        acc = (col * cov + acc * accA * (1.0 - cov)) / max(na, 1e-4);
        accA = na;
      }
    }
    }
  }
  return vec4(acc, clamp(accA, 0.0, 1.0));
}`,
});

/**
 * The top rail and the hanging cords with their clamps and plugs (part `cords`).
 * Shares the layout arithmetic of hangingScreens so every cord lands on its screen's top edge.
 */
export const hangingCords = defineShape({
  name: 'hanging-cords',
  about: 'A slim overhead rail with a thin cord, top clamp and screen plug for every hanging screen.',
  params: {
    extX: 2.66,
    extY: 1.255,
    count: 4,
    spacing: 1.18,
    drop: 0.95,
    scale: 1,
    seed: 0.25,
    cord: 0.026,
  },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  float n = clamp(round(p_count), 2.0, 6.0);
  float sc = max(p_scale, 0.05);
  float hw = 0.63 * sc;
  float hh = 0.46 * sc;
  float anchorY = (p_drop + 2.0 * hh) * 0.5 + 0.20;
  float pseed = fract(p_seed);
  vec2 w = uv * vec2(p_extX, p_extY);
  vec3 col = vec3(0.0);
  float a = 0.0;

  // Overhead rail.
  vec2 rl = w - vec2(0.0, anchorY);
  float railHalf = (n - 1.0) * 0.5 * p_spacing + hw + 0.10;
  float dRail = sdRoundBox(rl, vec2(railHalf, 0.080), 0.040);
  float covRail = fill(dRail);
  if (covRail > 0.001) {
    float hl = smoothstep(-0.03, 0.06, rl.y);
    vec3 rcol = mix(c1, c0, 0.42 - 0.24 * hl);
    rcol = mix(rcol, c2, 0.35 * hl);
    rcol = inked(rcol, dRail);
    col = rcol;
    a = covRail;
  }

  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    if (fi < n - 0.5) {
    float h1 = hash21(vec2(fi + 1.0, 3.0 + pseed * 97.0));
    float f = fract((fi + 0.5) * 0.6180339 + pseed * 7.0);
    float px = (fi - (n - 1.0) * 0.5) * p_spacing;
    float py = anchorY - 0.26 - p_drop * f - hh;
    float tilt = (h1 - 0.5) * 0.13;
    float ct = cos(tilt), st = sin(tilt);
    vec2 aTop = vec2(px, anchorY);
    vec2 bEnd = vec2(px - st * hh, py + ct * hh);
    float dSeg = sdSeg(w, aTop, bEnd);
    float covC = fillw(dSeg - p_cord, 0.05);
    if (covC > 0.001) {
      vec3 ccol = mix(c1, c0, 0.28 + 0.16 * sin(w.y * 9.0 + fi));
      float na = covC + a * (1.0 - covC);
      col = (ccol * covC + col * a * (1.0 - covC)) / max(na, 1e-4);
      a = na;
    }
    float dClamp = sdRoundBox(w - aTop, vec2(0.070, 0.055), 0.018);
    float covCl = fill(dClamp);
    if (covCl > 0.001) {
      vec3 clcol = mix(c1, c2, 0.45);
      float na = covCl + a * (1.0 - covCl);
      col = (clcol * covCl + col * a * (1.0 - covCl)) / max(na, 1e-4);
      a = na;
    }
    float dPlug = sdRoundBox(w - bEnd, vec2(0.085, 0.045), 0.015);
    float covPl = fill(dPlug);
    if (covPl > 0.001) {
      vec3 plcol = mix(c1, c0, 0.30);
      float na = covPl + a * (1.0 - covPl);
      col = (plcol * covPl + col * a * (1.0 - covPl)) / max(na, 1e-4);
      a = na;
    }
    }
  }
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
