import { defineShape } from '../core/define.ts';

// Shapes for a clinical light scan across a stack of translucent membrane sheets:
// one organic membrane sheet, the vertical scanning light blade, and a label tag with its leader tick.

/**
 * One membrane sheet with a soft irregular edge, fibrous veins and scattered pores.
 * `reveal` is the scan line in the sheet's own units; everything to its left is fluoresced and lit.
 * In soft themes the sheet is see-through with crisp bright structure; in flat themes it is solid paint with an ink edge.
 */
export const membraneSheet = defineShape({
  name: 'membrane-sheet',
  about: 'A translucent membrane sheet that lights up where a scan line has passed; c0 membrane, c1 shade, c2 lit veins.',
  params: { aspect: 1.23, reveal: -4, band: 0.2, pore: 0.6, salt: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  vec2 w = vec2(uv.x * p_aspect, uv.y);
  float rad = 0.18;
  vec2 bh = vec2(p_aspect * 0.87, 0.83) - rad;
  vec2 dd = abs(w) - bh;
  float d = length(max(dd, 0.0)) + min(max(dd.x, dd.y), 0.0) - rad;
  // Soft organic wrinkles on the edge so the sheet reads as tissue, not a card.
  float wav = 0.036 * (vnoise(w * vec2(2.3, 2.1) + vec2(p_salt, 1.7)) - 0.5)
            + 0.016 * (vnoise(w * vec2(5.1, 4.6) + vec2(3.1, p_salt * 1.7)) - 0.5);
  d += wav;

  // Fibrous veins running through the membrane.
  float fib = 1.0 - abs(2.0 * vnoise(w * vec2(2.9, 3.4) + vec2(p_salt * 1.3, 0.6)) - 1.0);
  float fib2 = 1.0 - abs(2.0 * vnoise(w * vec2(6.4, 7.6) + vec2(1.3, p_salt)) - 1.0);
  float vein = smoothstep(0.52, 0.92, fib) * (0.35 + 0.65 * fib2);

  // Pores: small scattered rings in a jittered grid.
  vec2 gp = w * vec2(4.2, 4.8) + vec2(p_salt * 3.7, p_salt * 1.9);
  vec2 ip = floor(gp);
  vec2 fp = fract(gp) - 0.5;
  float h1 = hash21(ip + p_salt);
  float h2 = hash21(ip + 5.3);
  float h3 = hash21(ip + 9.1);
  vec2 off = (vec2(h1, h2) - 0.5) * 0.56;
  float rr = 0.085 + 0.11 * h3;
  float pc = length(fp - off);
  float poreDot = 1.0 - smoothstep(rr * 0.45, rr, pc);
  float poreRing = stroke(pc - rr, 0.03);

  float pv = clamp(p_pore, 0.0, 1.5);

  // Scan reveal: lit behind the blade, a bright band on it, dark ahead of it.
  float xr = w.x - p_reveal;
  float bw = max(p_band, 0.02);
  float lit;
  float glowBand;
  float core;
  if (EDGE > 0.2) {
    lit = 1.0 - smoothstep(-0.05, 0.1, xr);
    glowBand = halo(abs(xr), bw * 1.6);
    core = 1.0 - smoothstep(0.0, bw * 0.3, abs(xr));
  } else {
    lit = step(xr, 0.0);
    glowBand = step(abs(xr), bw * 0.62);
    core = step(abs(xr), bw * 0.22);
  }

  float rim = 1.0 - smoothstep(0.0, 0.07, -d);
  if (EDGE > 0.2) {
    float rimLine = stroke(d + 0.012, 0.016);
    vec3 base = mix(c1, c0, 0.30 + 0.34 * fib);
    base = mix(base, c0, 0.28 * lit);
    base = mix(base, c2, clamp(lit * (0.62 * vein + 0.66 * poreDot) * pv, 0.0, 0.94));
    base = mix(base, c2, clamp(poreRing * pv * (0.4 + 0.45 * lit), 0.0, 0.88));
    base = mix(base, c2, clamp(0.5 * vein * pv * (0.3 + 0.7 * lit), 0.0, 0.82));
    base = mix(base, c0, 0.45 * rim);
    base = mix(base, c0, 0.62 * glowBand);
    base = mix(base, c2, 0.9 * core);
    base = mix(base, c0, 0.85 * rimLine);
    float edge = fillw(d, 0.26);
    float body = 0.30 + 0.16 * lit + 0.14 * rim + 0.22 * glowBand + 0.28 * core;
    float a = edge * clamp(body, 0.0, 0.92);
    a = max(a, rimLine * (0.62 + 0.3 * lit));
    a = max(a, halo(max(d, 0.0), 0.07) * EDGE * (0.10 + 0.16 * lit + 0.22 * glowBand));
    return vec4(base, clamp(a, 0.0, 1.0));
  }
  // Flat themes: opaque paint, clearly dim ahead of the blade and bright with accent veins behind it.
  vec3 dim = mix(c1, c0, 0.16 + 0.16 * fib);
  dim = mix(dim, c1, 0.55 * poreDot * pv);
  dim = mix(dim, c0, 0.14 * vein * pv);
  dim = mix(dim, c2, 0.25 * poreRing * pv);
  vec3 bright = mix(c0, c1, 0.2 + 0.22 * fib);
  bright = mix(bright, c2, clamp((vein * 0.66 + poreDot * 0.52 + poreRing * 0.46) * pv, 0.0, 0.86));
  vec3 paint = mix(dim, bright, lit);
  paint = mix(paint, c0, 0.36 * rim);
  paint = mix(paint, c0, 0.7 * glowBand);
  paint = mix(paint, c2, 0.85 * core);
  return vec4(inked(paint, d * 1.5), fill(d));
}`,
});

/**
 * A vertical blade of scanning light: a hot core stripe, a bright painted band around it and a soft halo.
 * In flat themes it is a solid bright bar with an ink edge.
 */
export const membraneScan = defineShape({
  name: 'membrane-scan',
  about: 'A narrow vertical blade of scanning light with a hot core, a bright shoulder and a soft halo.',
  params: { width: 0.42, strength: 1, salt: 0.5 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float w = max(p_width, 0.02);
  float ax = abs(uv.x);
  float taper = 1.0 - smoothstep(0.74, 0.97, abs(uv.y));
  float ticks = step(0.62, fract(uv.y * 8.0 + p_salt * 3.1));
  vec3 rgb;
  float a;
  if (EDGE > 0.2) {
    float core = 1.0 - smoothstep(0.0, w * 0.24, ax);
    float band = 1.0 - smoothstep(0.0, w * 0.62, ax);
    float ring = halo(ax, w * 1.9);
    rgb = mix(c2, c1, ring);
    rgb = mix(rgb, c0, core);
    rgb = mix(rgb, c1, 0.22 * ticks * band);
    a = (core + band * 0.52 + ring * EDGE * 0.34) * taper * p_strength;
  } else {
    float core = step(ax, w * 0.26);
    float band = step(ax, w * 0.62);
    float ty = step(abs(uv.y), 0.92);
    vec3 bar = mix(c1, c0, core);
    bar = mix(bar, c2, ticks * band * 0.55);
    float dBar = max(ax - w * 0.62, abs(uv.y) - 0.92);
    rgb = inked(bar, dBar);
    a = band * ty * step(0.5, p_strength);
  }
  return vec4(rgb, clamp(a, 0.0, 1.0));
}`,
});

/**
 * A small label plate on a leader line whose left end touches the sheet at (quad x = -qw, world y = p_lead).
 * All distances are world units around the quad centre; the plate sits centred at (p_px, 0).
 * `light` (0 or 1) lifts the plate toward c0 so labels keep contrast on a light backdrop.
 */
export const membraneTag = defineShape({
  name: 'membrane-tag',
  about: 'A rounded label plate with a rim on a leader tick; c0 plate highlight, c1 shade, c2 rim, dot and leader.',
  params: { qw: 1, qh: 0.3, px: 0.5, pw: 0.2, ph: 0.14, lead: 0, light: 0, salt: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  vec2 w = uv * vec2(p_qw, p_qh);
  float artW = PIXEL * p_qh;
  float lw = max(0.02, 0.6 * artW);
  float x0 = -p_qw + 0.03;
  float x1 = p_px - p_pw + 0.02;
  float dLine = max(abs(w.y - p_lead) - lw, max(x0 - w.x, w.x - x1));
  float dDot = length(w - vec2(x0, p_lead)) - max(0.05, 0.9 * artW);
  vec2 pc = vec2(p_px, 0.0);
  vec2 q = abs(w - pc);
  float rr = min(0.085, max(0.0, min(p_pw, p_ph) * 0.55));
  vec2 bp = vec2(max(p_pw, 0.001), max(p_ph, 0.001)) - rr;
  float dP = length(max(q - bp, 0.0)) + min(max(q.x - bp.x, q.y - bp.y), 0.0) - rr;
  float hasP = step(0.004, min(p_pw, p_ph));

  float grad = 0.10 + 0.12 * clamp(w.y / max(p_ph, 0.01), -1.0, 1.0);
  vec3 plate = mix(c1, c0, mix(grad, 0.72, p_light));
  float inset = min(0.03, min(p_pw, p_ph) * 0.35);
  float rw = max(0.011, 0.55 * artW);
  float rimLine = (fillw(dP + inset - rw, 0.15) - fillw(dP + inset + rw, 0.15)) * hasP;
  plate = mix(plate, c2, rimLine);
  float inkScale = max(1.0, 0.15 / max(p_ph, 0.001));
  vec3 plateInk = inked(plate, dP * inkScale);
  vec3 rgb = mix(c2, plateInk, hasP);
  float mark = max(fillw(dLine, 0.12), fill(dDot)) * hasP;
  rgb = mix(rgb, c2, mark);
  float a = max(fill(dP) * hasP, mark);
  return vec4(rgb, clamp(a, 0.0, 1.0));
}`,
});
