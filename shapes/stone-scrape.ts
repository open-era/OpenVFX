import { defineShape } from '../core/define.ts';

// The polished lane a dragging stone leaves behind: a satin body, a travelling soft sheen and fine scrape grooves.
export const scrapeLane = defineShape({
  name: 'stone-scrape-lane',
  about: 'A chipped satin polish lane revealed up to a moving scraper front, with soft sheen bands and scrape striations.',
  params: { layer: 0, front: -0.86, breadth: 0.78, softness: 0.5, shine: 0.75, grain: 16, sweep: -1.1, phase: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float ax = uv.x;
  float ay = uv.y;
  float ph = p_phase;
  float flatMode = EDGE < 0.2 ? 1.0 : 0.0;
  float wob = 0.020 * sin(ax * 4.7 + ph) + 0.008 * sin(ax * 9.3 + ph * 2.1);
  float py = ay - wob;
  float brd = p_breadth * (0.96 + 0.04 * sin(ax * 3.1 + ph * 0.7));
  float rough = vnoise(vec2(ax * p_grain * 0.55 + ph, py * 3.7 + ph * 1.3)) - 0.5;
  float rough2 = vnoise(vec2(ax * p_grain * 1.35 + ph * 3.0, py * 8.1)) - 0.5;
  float side = abs(py) - brd + rough * 0.055 + rough2 * 0.030;
  float leadN = (vnoise(vec2(py * p_grain * 0.8 + ph * 1.9, ph + 4.0)) - 0.5) * 0.10;
  float tailN = (vnoise(vec2(py * p_grain * 0.55 + ph * 5.0, ph + 9.0)) - 0.5) * 0.07;
  float lead = ax - (p_front + leadN);
  float tail = (-0.86 + tailN) - ax;
  float d = max(side, max(lead, tail));
  float inside = fillw(d, 0.28);
  float t = clamp(py / max(brd, 0.001), -1.0, 1.0);
  vec3 col = c2;
  float a = 0.0;
  if (p_layer < 0.5) {
    // Anisotropic brushed grain running along the drag, with a broad satin band across the lane.
    float brushed = vnoise(vec2(ax * 1.8 + ph, py * p_grain * 0.92)) * 0.60
                  + vnoise(vec2(ax * 5.6 + ph * 1.7, py * p_grain * 1.85 + 3.0)) * 0.40;
    float fine = vnoise(vec2(ax * 2.6 + ph * 0.4, py * p_grain * 3.4 + 1.0));
    float mixAmt = mix(0.16 + 0.64 * smoothstep(0.18, 0.86, brushed),
      0.10 + 0.42 * smoothstep(0.30, 0.88, brushed), flatMode);
    col = mix(c1, c0, mixAmt);
    col = mix(col, c1, (1.0 - flatMode) * 0.30 * smoothstep(0.55, 0.95, fine));
    float satin = 1.0 - smoothstep(0.0, 0.85, abs(t - 0.22 - 0.10 * sin(ax * 2.7 + ph)));
    col = mix(col, c0, 0.26 * satin * p_shine);
    float veinN = vnoise(vec2(ax * 3.8 + ph * 0.6, py * p_grain * 1.7 + 7.0));
    float vein = mix(smoothstep(0.52, 0.82, veinN), step(0.70, veinN), flatMode);
    col = mix(col, c2, 0.55 * vein * (0.40 + 0.60 * p_shine));
    float fresh = smoothstep(0.0, 0.62, (ax - (p_front - 0.62)) / 0.62);
    float chatter = 0.5 + 0.5 * sin((ax - p_front) * 44.0 + 2.0 * sin(py * 4.2 + ph));
    col = mix(col, c0, 0.10 * chatter * fresh * p_shine);
    col = mix(col, c2, 0.16 * fresh * p_shine);
    float lipMask = 0.45 + 0.55 * vnoise(vec2(ax * p_grain * 0.9 + ph * 2.0, py * 2.0));
    float lip = stroke(abs(py) - brd + 0.028, 0.036) * lipMask;
    col = mix(col, c2, clamp(lip, 0.0, 1.0) * 0.45);
    col = mix(col, c1, smoothstep(0.80, 1.0, abs(t)) * 0.32);
    col = inked(col, d);
    a = inside;
  } else if (p_layer < 1.5) {
    // Soft satin reflection: a crisp narrow core band inside a wider soft band, plus a fresh glint at the stone.
    float w = mix(0.10, 0.36, p_softness);
    float diag = ax * 0.92 + py * 0.42;
    float ds = diag - p_sweep;
    float band = exp(-(ds * ds) / (w * w));
    float de = ds + 0.46;
    float w2 = w * 0.38;
    float edge = exp(-(de * de) / (w2 * w2)) * 0.40;
    float df = ax - (p_front - 0.20);
    float fresh = exp(-(df * df) / 0.011) * smoothstep(-0.84, -0.66, p_front);
    float ry = py - brd * 0.42 - 0.05 * sin(ax * 3.6 + ph);
    float rw = brd * 0.30;
    float ridge = exp(-(ry * ry) / (rw * rw));
    if (flatMode > 0.5) {
      float main = step(0.46, (band * 0.85 + fresh * 0.55 + ridge * 0.28) * p_shine);
      float echo = step(0.34, edge * 1.7 * p_shine);
      float hot = step(0.78, (band * 0.85 + fresh * 0.55) * p_shine);
      col = mix(c1, c0, hot);
      a = inside * max(main, echo);
    } else {
      float v = clamp((band * 0.82 + edge + fresh * 0.60 + ridge * 0.30) * p_shine, 0.0, 1.3);
      col = mix(c1, c0, smoothstep(0.50, 1.05, v));
      a = inside * smoothstep(0.10, 0.95, v);
    }
  } else {
    // Parallel scrape striations, broken and fading out behind the stone.
    float wav = 0.24 * sin(ax * 2.1 + ph) + 0.14 * vnoise(vec2(ax * 1.5 + ph, py * 2.2));
    float fq = p_grain * 0.56 * (PIXEL > 0.02 ? 0.68 : 1.0);
    float lines = py * fq + wav;
    float id = floor(lines);
    float dLine = abs(fract(lines) - 0.5) / fq;
    float broken = smoothstep(0.28, 0.62, vnoise(vec2(ax * 3.4 + ph * 2.3, id * 1.7 + ph)));
    float fresh = smoothstep(p_front - 0.95, p_front - 0.04, ax);
    float weight = (0.20 + 0.80 * fresh) * broken;
    float maskA = weight;
    if (flatMode > 0.5) maskA = step(0.34, weight);
    col = mix(c1, c0, clamp(0.25 + 0.75 * fresh, 0.0, 1.0));
    float lineW = PIXEL > 0.02 ? 0.016 : 0.014;
    a = inside * stroke(dLine, lineW) * maskA;
  }
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

// The scraping stone itself: a chipped, worn slab whose bright leading edge drags at the lane's front.
export const scrapeStone = defineShape({
  name: 'stone-scrape-stone',
  about: 'A chamfered scarred stone block with a chipped forward edge and a worn bright scraping lip.',
  params: { wear: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  // A chiselled slab: narrower worn back, a forward edge that bites into the floor.
  float back = (1.0 - smoothstep(-0.55, 0.15, q.x));
  vec2 s = vec2(q.x + (0.055 + 0.05 * back) * q.y, q.y * (0.98 - 0.10 * back));
  vec2 b = abs(s) - vec2(0.44, 0.52);
  float d = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - 0.055;
  // Chips only along the leading edge and corners.
  float chip = vnoise(vec2(q.y * 9.5 + PLAY * 9.0, q.x * 3.0 + 2.0)) - 0.5;
  float chip2 = vnoise(vec2(q.y * 19.0 + PLAY * 4.0, q.x * 6.0)) - 0.5;
  float bite = smoothstep(0.10, 0.55, q.x) * 0.85 + 0.12;
  d += (chip * 0.13 + chip2 * 0.05) * bite * (0.45 + 0.75 * p_wear);
  // Shadowed warm body with a lit upper face.
  vec3 col = mix(c1, c0, smoothstep(-0.40, 0.10, q.y + 0.20 * q.x));
  float shade = mix(0.62, 0.94, smoothstep(-0.55, 0.35, q.y));
  col *= shade;
  col = mix(col, c0 * 0.96, smoothstep(0.12, 0.44, q.y - 0.10 * q.x) * 0.40);
  // Thin bright bevel line behind the forward face.
  float bevelEdge = stroke(q.x - 0.30 - 0.18 * q.y, 0.085);
  col = mix(col, c2, bevelEdge * 0.38);
  // Speckled grit and pits.
  float speck = vnoise(q * vec2(10.0, 14.0) + PLAY * 17.0);
  col = mix(col, c0 * 0.62, smoothstep(0.62, 0.84, speck) * 0.45);
  float pit = smoothstep(0.81, 0.93, vnoise(q * vec2(16.0, 18.0) + PLAY * 5.0));
  col = mix(col, c0 * 0.55, pit * 0.50);
  // A crack across the face.
  float crack = stroke(q.y - 0.30 * q.x - 0.10 + 0.045 * sin(q.x * 8.0 + PLAY * 6.0), 0.018);
  col = mix(col, c0 * 0.58, crack * 0.50);
  // Bright worn scraping lip at the very front.
  float lip = smoothstep(0.34, 0.52, q.x + 0.05 * q.y) * (1.0 - smoothstep(0.46, 0.62, abs(q.y)));
  col = mix(col, c2, lip * 0.58);
  return vec4(inked(col, d), fill(d));
}`,
});
