import { defineShape } from '../core/define.ts';

/** A brushed metal strip that bows and shivers along its length while its heated centre glows. */
export const tremblingStrip = defineShape({
  name: 'trembling-strip',
  about: 'A long brushed metal strip, clipped at the ends, flexing and shivering while it warms from cool steel to a bright hot face.',
  params: { phase: 0, heat: 1, span: 2.6, girth: 0.55, tremble: 0.12, bow: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  // Work in box-height units: q.y spans -1..1, q.x spans the strip's aspect.
  vec2 q = uv * vec2(SIZE.x / max(SIZE.y, 1e-4), 1.0);
  float ux = clamp(q.x / max(p_span, 1e-3), -1.0, 1.0);
  // Flexing centerline: a slow bow, a quicker shiver and a fine buzz, stronger toward the free ends, plus a
  // rock about the middle. All terms repeat over a whole shake, so the loop closes.
  float env = 0.32 + 0.68 * abs(ux);
  float term = p_bow * sin(ux * 2.6 + p_phase)
    + 0.55 * sin(ux * 5.3 + p_phase * 2.0)
    + 0.28 * sin(ux * 11.0 - p_phase * 3.0);
  float line = p_tremble * (env * term + 0.35 * ux * sin(p_phase));
  float x = q.x;
  float y = q.y - line;

  // Flat strip body with slightly clipped corners.
  float r = min(p_girth * 0.14, p_span * 0.02);
  vec2 box = vec2(abs(x), abs(y)) - vec2(p_span - r, p_girth - r);
  float d = length(max(box, 0.0)) + min(max(box.x, box.y), 0.0) - r;

  float v = clamp((y + p_girth) / max(2.0 * p_girth, 1e-3), 0.0, 1.0);
  float heatSpot = 0.18 + 0.95 * exp(-ux * ux * 1.6);
  float temp = clamp(p_heat * heatSpot, 0.0, 1.8);
  float cool = smoothstep(0.25, 1.05, temp);
  vec3 metal = mix(c1, c0, cool);

  // Brushed grain and top-lit face.
  float brush = vnoise(vec2(q.x * 6.5, v * 32.0) + vec2(PLAY * 9.1, PLAY * 4.7));
  metal *= 0.82 + 0.28 * brush;
  float lit = smoothstep(0.28, 0.95, v);
  metal *= 0.60 + 0.48 * lit;

  // A sheen that shivers across the face with the tremor.
  float sheenX = 0.55 * sin(p_phase);
  float sheen = exp(-(ux - sheenX) * (ux - sheenX) * 8.0);
  metal = mix(metal, c2, sheen * (0.26 + 0.26 * clamp(temp, 0.0, 1.0)));

  // Plate seams, rivets and end bolts.
  float cell = max(p_span * 0.44, 0.25);
  float gx = abs(fract(x / cell + 0.5) - 0.5) * cell;
  float inside = step(abs(x), p_span - p_girth * 0.16);
  float groove = stroke(gx, p_girth * 0.07) * inside;
  metal *= 1.0 - 0.55 * groove;

  // Bright top bevel and shaded underside.
  float bevel = stroke(y - p_girth * 0.80, p_girth * 0.10);
  metal = mix(metal, c2, bevel * (0.30 + 0.48 * clamp(temp, 0.0, 1.0)));
  float under = stroke(y + p_girth * 0.88, p_girth * 0.10);
  metal = mix(metal, c1, under * 0.55);

  // Rivets either side of each seam: a dark seat with a small bright head.
  float rivet = length(vec2(gx - p_girth * 0.42, y - p_girth * 0.16)) - p_girth * 0.13;
  metal = mix(metal, c1 * 0.72, fillw(rivet, 0.2) * inside);
  float rivetHead = length(vec2(gx - p_girth * 0.42, y - p_girth * 0.16)) - p_girth * 0.07;
  metal = mix(metal, c2, fillw(rivetHead, 0.14) * mix(0.45, 0.85, clamp(temp, 0.0, 1.0)) * inside);

  // A bolt hole at each end of the strap.
  float bolt = length(vec2(abs(x) - (p_span - p_girth * 0.64), y));
  metal = mix(metal, c1 * 0.62, fillw(bolt - p_girth * 0.22, 0.24));
  metal = mix(metal, c2, stroke(bolt - p_girth * 0.25, p_girth * 0.055) * (0.35 + 0.4 * clamp(temp, 0.0, 1.0)));

  // Warm glow pooling in the hottest part of the strip.
  float glow = clamp(temp - 0.72, 0.0, 1.0) * (0.45 + 0.55 * heatSpot);
  glow *= 0.78 + 0.22 * sin(p_phase * 2.0 + ux * 4.5);
  metal = mix(metal, c2, clamp(glow * 0.55, 0.0, 0.6));

  return vec4(inked(metal, d), fill(d));
}`,
});
