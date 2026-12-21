// One stratum band of a pencil-sketched snowpack cross-section.
// The band fills c0, its hatching or grain marks are c1, and its drawn contour and lead edge are c2.
// kind: 0 fresh powder, 1 packed slab, 2 ice crust, 3 depth hoar.
import { defineShape } from '../core/define.ts';

export const snowBand = defineShape({
  name: 'pencil-snow-band',
  about: 'One hand-drawn layer of a snowpack section with its own hatch or grain, revealed behind a moving pencil lead line.',
  params: {
    kind: 0,
    yTop: 0.68,
    yBot: 0.28,
    slope: 0.08,
    wobble: 0.03,
    phase: 0,
    prog: 1,
    dir: 1,
    hatch: 24,
    line: 0.032,
  },
  glsl: `
// Boundary curves of the section: 0 snow surface, 1 powder/slab, 2 slab/crust, 3 crust/hoar, 4 ground cut.
float bandBnd(float x, float base, float which) {
  float ph = p_phase * 6.2831853;
  float w = p_wobble;
  float s = p_slope * x;
  if (which < 0.5) {
    float dome = 0.028 * cos(1.9 * x + 0.6 * ph) + 0.016 * sin(4.3 * x + 0.37 * ph);
    return base + s + dome + w * (0.58 * sin(3.3 * x + ph) + 0.30 * sin(6.9 * x - 1.7 * ph) + 0.16 * sin(11.7 * x + 2.3 * ph));
  }
  if (which < 1.5) {
    return base + s + w * (0.55 * sin(3.9 * x + 1.1 * ph) + 0.32 * sin(7.3 * x - 1.4 * ph) + 0.18 * sin(12.1 * x + 0.8 * ph));
  }
  if (which < 2.5) {
    return base + s + w * (0.50 * sin(4.4 * x + 0.5 * ph) + 0.34 * sin(8.1 * x + 1.8 * ph) + 0.16 * sin(13.3 * x - 2.2 * ph));
  }
  if (which < 3.5) {
    return base + s + w * (0.52 * sin(3.5 * x - 0.7 * ph) + 0.30 * sin(6.7 * x + 1.3 * ph) + 0.18 * sin(11.1 * x + 2.5 * ph));
  }
  return base + 0.25 * s + w * (0.22 * sin(5.1 * x + ph));
}
vec4 shape(vec2 uv) {
  float x = uv.x;
  float v = uv.y;
  float ph = p_phase * 6.2831853;
  float kind = p_kind;
  float vTop = bandBnd(x, p_yTop, kind);
  float vBot = bandBnd(x, p_yBot, kind + 1.0);

  // Block sides are cut straight at x = +-0.94; the reveal front sweeps a little past them.
  float sideIn = min(0.94 - x, x + 0.94);
  float bandD = max(max(vBot - v, v - vTop), -sideIn);
  float bandCov = fillw(bandD, 0.45);
  float rightToLeft = step(p_dir, 0.0);
  float frontX = mix(mix(-1.08, 1.08, p_prog), mix(1.08, -1.08, p_prog), rightToLeft);
  float cx = clamp(frontX, -0.94, 0.94);
  float tipV = 0.5 * (bandBnd(cx, p_yTop, kind) + bandBnd(cx, p_yBot, kind + 1.0));
  float side = x - frontX - 0.22 * (v - tipV);
  float sd = mix(side, -side, rightToLeft);
  float reveal = fillw(sd, 0.35);
  float mask = bandCov * reveal;

  // Pixel art pixels are big in uv units: keep at least about three art pixels between pattern marks there.
  float gap = max(1.84 / max(p_hatch, 4.0), 3.2 * PIXEL);
  float pixK = step(0.0001, PIXEL);
  float pat = 0.0;

  if (kind < 0.5) {
    // Fresh powder: a loose stipple of soft grains.
    float cells = 1.0 / (gap * 1.25);
    vec2 g = vec2(x * cells, v * cells);
    vec2 id = floor(g);
    vec2 fp = fract(g) - 0.5;
    float h1 = hash21(id + vec2(p_phase * 23.0, 3.0));
    float h2 = hash21(id + vec2(5.0, p_phase * 17.0));
    vec2 jit = (vec2(h2, h1) - 0.5) * 0.45;
    float rad = (0.22 + 0.16 * h2) * mix(1.0, 0.74, pixK);
    float dDot = (length(fp - jit) - rad) / cells;
    pat = fillw(dDot, 0.10) * step(0.28, h1);
    float dFl = abs(v - (vTop - 0.095 + 0.014 * sin(x * 7.5 + 1.4 * ph)));
    pat = max(pat, stroke(dFl, 0.010));
  } else if (kind < 1.5) {
    // Packed slab: one family of slanted pencil hatches.
    float wv = 0.55 * p_wobble * sin(x * 8.0 + ph);
    float sp = gap * 1.2;
    float n = (x * 0.62 - v + wv) / sp;
    float dd = abs(fract(n) - 0.5) * sp / 1.177;
    pat = stroke(dd, 0.019);
  } else if (kind < 2.5) {
    // Ice crust: two wavy bright lens lines and scattered diamond glints.
    float mid = 0.5 * (vTop + vBot);
    float th = max(vTop - vBot, 0.02);
    float wv = 0.06 * th * sin(x * 8.5 + 2.1 * ph) + 0.03 * th * sin(x * 16.0 - 1.3 * ph);
    float dA = abs(v - (mid + 0.14 * th + wv));
    pat = stroke(dA, 0.13 * th);
    if (PIXEL <= 0.0001) {
      float dB = abs(v - (mid - 0.22 * th + 0.8 * wv));
      pat = max(pat, stroke(dB, 0.11 * th));
    }
    float cells = 1.0 / (gap * 1.6);
    vec2 g = vec2(x * cells, v * cells);
    vec2 id = floor(g);
    vec2 fp = fract(g) - 0.5;
    float h = hash21(id + vec2(9.0, p_phase * 29.0));
    vec2 jit = (vec2(hash21(id + 2.3), hash21(id + 7.1)) - 0.5) * 0.4;
    float dm = (abs(fp.x - jit.x) + abs(fp.y - jit.y) - (0.20 + 0.12 * h) * mix(1.0, 0.74, pixK)) / cells;
    pat = max(pat, fillw(dm, 0.08) * step(0.45, h));
  } else {
    // Depth hoar: coarse cross-hatching with round sugar grains between it.
    float wv = 0.3 * p_wobble * sin(x * 9.0 + ph);
    float sp = gap * 1.35;
    float n1 = (x * 0.72 - v + wv) / sp;
    float n2 = (x * 0.72 + v - wv) / sp;
    float d1 = abs(fract(n1) - 0.5) * sp / 1.232;
    float d2 = abs(fract(n2) - 0.5) * sp / 1.232;
    pat = max(stroke(d1, 0.012), stroke(d2, 0.012));
    float cells = 1.0 / (gap * 1.7);
    vec2 g = vec2(x * cells, v * cells);
    g.x += 0.5 * mod(floor(g.y), 2.0);
    vec2 id = floor(g);
    vec2 fp = fract(g) - 0.5;
    float h = hash21(id + vec2(p_phase * 41.0, 11.0));
    vec2 jit = (vec2(hash21(id + 1.7), hash21(id + 4.3)) - 0.5) * 0.5;
    float dm = (length(fp - jit) - (0.16 + 0.10 * h) * mix(1.0, 0.74, pixK)) / cells;
    pat = max(pat, fillw(dm, 0.08) * step(0.35, h));
  }

  vec3 col = mix(c0, c1, pat * mask);
  // Soft themes shade each layer a little darker toward its foot; flat themes keep even fills.
  float ly = clamp((v - vBot) / max(vTop - vBot, 0.02), 0.0, 1.0);
  if (EDGE > 0.2) col *= 0.84 + 0.16 * smoothstep(0.0, 0.9, ly);

  // Graphite contour: every band draws its own upper boundary, the hoar draws the ground cut,
  // all bands draw the cut sides, and a slanted lead line rides the reveal front.
  float dTop = v - vTop;
  float dBot = v - vBot;
  float lineTop = stroke(dTop, p_line) * fillw(-sideIn, 0.25) * reveal;
  float lineBot = kind > 2.5 ? stroke(dBot, p_line) * fillw(-sideIn, 0.25) * reveal : 0.0;
  float dSide = (abs(x) - 0.94) * ASPECT;
  float lineSide = stroke(dSide, p_line) * fillw(max(vBot - v, v - vTop), 0.25) * reveal;
  float leadOn = smoothstep(0.02, 0.06, p_prog) * (1.0 - smoothstep(0.94, 0.98, p_prog));
  float lineLead = stroke(sd, p_line * 0.9) * fillw(-sideIn, 0.25) * bandCov * leadOn;
  float inkLine = max(max(lineTop, lineBot), max(lineSide, lineLead));
  col = mix(col, c2, inkLine);

  float body = fillw(sd, 0.35) * bandCov;
  return vec4(inked(col, bandD), body);
}`,
});
