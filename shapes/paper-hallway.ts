import { defineShape } from '../core/index.ts';

// Map each projected pleat back to a point on the flat print. Adjacent panels
// meet exactly, so a door split by the hinge stays in register as it closes.
export const paperHallway = defineShape({
  name: 'paper-hallway',
  about: 'A concertina sheet with a perspective corridor print and luminous mountain folds.',
  params: { fold: 0, height: 0.62, ridges: 2, depth: 0.2, seam: 0.02, pass: 0, gleam: 0, lean: 0, bandLo: 0, bandHi: 1 },
  glsl: `
float hallBox(vec2 q, vec2 b) {
  vec2 d = abs(q) - b;
  return max(d.x, d.y);
}
vec4 shape(vec2 uv) {
  float span = 0.92 * (1.0 - 0.68 * p_fold);
  float x = uv.x / span;
  float panel = (x + 1.0) * p_ridges;
  float ridge = 1.0 - abs(mod(panel, 2.0) - 1.0);
  float inBand = step(p_bandLo, ridge) * step(ridge, p_bandHi);
  float lift = p_fold * (0.42 / sqrt(p_ridges));
  float slope = lift * p_ridges / span;
  float y = (uv.y - lift * (ridge - 0.5 + x * p_lean * (2.0 * PLAY - 1.0))) / p_height;
  float edge = max(abs(uv.x) - span, (abs(y) - 1.0) * p_height / sqrt(1.0 + slope * slope));
  float mask = fillw(edge, 0.1) * inBand;
  float side = step(1.0, mod(panel, 2.0));
  float shade = 1.0 - p_fold * (0.08 + 0.45 * side + 0.22 * (1.0 - ridge));
  float seamDist = (1.0 - ridge) * span / p_ridges;
  if (p_pass > 1.5) {
    float w = p_seam * (0.3 + 0.7 * p_gleam) * min(1.0, 2.7 * span / p_ridges + 0.1);
    float hot = stroke(seamDist, w);
    float bloom = halo(seamDist, 5.0 * w) * p_gleam;
    float star = abs(y - (p_gleam * 1.6 - 0.8));
    float shine = fillw(seamDist + star * 0.46 - 2.1 * w, 0.04);
    float rim = stroke(seamDist, 2.1 * w);
    float a = max(rim, max(shine, bloom * 0.77));
    if (EDGE < 0.2) a = max(shine, rim);
    vec3 lineColor = mix(c1, c0, max(shine, hot));
    return vec4(lineColor, a * mask);
  }
  if (p_pass < 0.5) {
    vec3 paper = mix(c0, c1, 0.16 + side * (0.12 + 0.4 * p_fold));
    paper = mix(paper, c2, 0.15 * ridge + 0.12 * (1.0 - y));
    float margin = stroke(edge + 0.044, 0.011);
    return vec4(inked(mix(paper, c1, 0.64 * margin) * shade, edge), mask);
  }

  // A single vanishing point. On each surface, 1/r measures distance along
  // the passage; dividing the transverse coordinate by r gives parallel trim.
  vec2 q = vec2(x, y) / 0.94;
  vec2 v = abs(q);
  float r = max(max(v.x, v.y), p_depth);
  float across = min(v.x, v.y) / r;
  float station = (1.0 / r - 1.0) / (1.0 / p_depth - 1.0);
  float bay = fract(station * 3.0 + 0.05);
  float border = 0.008 / r;
  vec3 paint;
  if (max(v.x, v.y) < p_depth) {
    vec2 end = q / p_depth;
    float door = hallBox(end - vec2(0.0, -0.19), vec2(0.57, 0.81));
    paint = mix(c0, c1 * 0.42, fillw(door, 0.06));
    paint = mix(paint, c2, stroke(door, 0.12));
    paint = mix(paint, c2, fillw(hallBox(end - vec2(0.0, 0.82), vec2(0.33, 0.076)), 0.06));
    paint = mix(paint, c0, fillw(hallBox(end - vec2(0.0, 0.16), vec2(0.35, 0.23)), 0.06));
    paint = mix(paint, c2, fillw(length(end - vec2(0.33, -0.36)) - 0.077, 0.06));
  } else if (v.x > v.y) {
    float h = q.y / r;
    paint = mix(c0, c2, 0.16 + 0.17 * step(0.0, x));
    paint = mix(paint, c1, 0.57 * step(h, -0.42));
    paint = mix(paint, c1 * 0.46, max(stroke(h + 0.86, 0.085), stroke(h - 0.85, 0.05)));
    vec2 frame = vec2(bay - 0.56, h + 0.2);
    float door = hallBox(frame, vec2(0.25, 0.8));
    paint = mix(paint, c1 * 0.52, fillw(door, 0.06));
    paint = mix(paint, c1, fillw(hallBox(frame, vec2(0.195, 0.74)), 0.05));
    paint = mix(paint, c2, fillw(hallBox(frame - vec2(0.0, 0.39), vec2(0.12, 0.19)), 0.06));
    paint = mix(paint, c2, fillw(length((frame + vec2(0.13, 0.14)) * vec2(2.0, 1.0)) - 0.058, 0.04));
  } else if (q.y > 0.0) {
    paint = mix(c1, c0, 0.25 + 0.35 * (1.0 - across));
    float lamp = hallBox(vec2(across, bay - 0.42), vec2(0.4, 0.14));
    paint = mix(paint, c1 * 0.5, fillw(lamp - 0.045, 0.06));
    paint = mix(paint, c2, fillw(lamp, 0.06));
    paint = mix(paint, c1, stroke(across - 0.74, 0.025));
  } else {
    float tile = floor(station * 6.0);
    float col = floor(q.x / r * 3.0);
    paint = mix(c0, c1, 0.22 + 0.36 * mod(col + tile, 2.0));
    paint = mix(paint, c2, stroke(across - 0.74, 0.05));
  }
  paint *= shade * (1.0 - station * 0.24);
  paint = mix(paint, c1 * 0.38, stroke(1.0 - across, border));
  float printEdge = max(v.x, v.y) - 1.0;
  return vec4(inked(paint, printEdge * 3.0), fillw(printEdge, 0.04) * mask);
}`,
});
