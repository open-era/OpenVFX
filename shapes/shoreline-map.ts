import { defineShape } from '../core/define.ts';

// Shapes for the glowing shoreline map: a chart sheet whose depth contours echo the coast, a flat stand-in for the
// raised landmass, and the upright beacon spark that rides the tracing tip. The coast harmonics are the same in all
// three and in the effect file (coast harmonics: 3/0.22/0.55, 5/0.11/-1.25, 8/0.07/2.35, 13/0.035/0.4), so the
// chart, the landmass and the glowing ribbon share one coastline.

/** A square chart sheet lying on the map plane: frame, graticule, and depth-contour echoes in the water. */
export const seaChart = defineShape({
  name: 'shoreline-sea-chart',
  about: 'A square map sheet with a frame, graticule and depth-contour echoes in the water around the coast.',
  params: { coast: 0.55, rough: 0.62, echoes: 3, echo: 0.046, echoW: 0.013 },
  glsl: `vec4 shape(vec2 uv) {
  float edge = max(abs(uv.x), abs(uv.y));
  float d = edge - 0.985;
  // Graticule: major lines every quarter of the sheet, minor lines every eighth.
  vec2 f4 = fract(uv * 4.0);
  float g4 = min(min(f4.x, 1.0 - f4.x), min(f4.y, 1.0 - f4.y)) * 0.25;
  vec2 f8 = fract(uv * 8.0);
  float g8 = min(min(f8.x, 1.0 - f8.x), min(f8.y, 1.0 - f8.y)) * 0.125;
  float major = stroke(g4, 0.0068);
  float minor = stroke(g8, 0.0036);
  // Frame just inside the sheet edge.
  float frame = stroke(edge - 0.955, 0.016);
  float tick = stroke(edge - 0.925, 0.005);
  // Coastline shared with the landmass and the ribbon.
  float a = atan(uv.y, uv.x);
  float cr = p_coast * (1.0 + p_rough * (0.22 * sin(3.0 * a + 0.55) + 0.11 * sin(5.0 * a - 1.25)
    + 0.07 * sin(8.0 * a + 2.35) + 0.035 * sin(13.0 * a + 0.4)));
  float len = length(uv);
  float dOut = len - cr;
  float outer = step(0.0, dOut);
  // Depth-contour echoes stepping outward into the water.
  float best = 10.0;
  for (int i = 0; i < 5; i++) {
    float k = float(i) + 1.0;
    if (k <= p_echoes) {
      float dd = abs(dOut - k * p_echo);
      if (dd < best) best = dd;
    }
  }
  float echo = stroke(best, p_echoW) * outer;
  vec3 col = c1;
  col = mix(col, mix(c1, c0, 0.45), minor * 0.7);
  col = mix(col, mix(c1, c0, 0.9), major);
  col = mix(col, c2, echo);
  col = mix(col, c2, frame);
  col = mix(col, c0, tick * 0.7);
  // Shallow-water tint hugging the shore in soft themes only.
  float soft = smoothstep(0.18, 0.35, EDGE);
  float shallow = halo(max(dOut, 0.0), p_echo * 2.0) * outer * soft;
  col = mix(col, c2, shallow * 0.35);
  return vec4(inked(col, d), fill(d));
}`,
});

/** Flat stand-in for the raised landmass: fills the coast with banded relief, a cliff lip and contour terraces. */
export const landMass = defineShape({
  name: 'shoreline-land-mass',
  about: 'A filled relief landmass with a cliff lip band and inland contour terraces.',
  params: { coast: 0.55, rough: 0.62, cliff: 0.17 },
  glsl: `vec4 shape(vec2 uv) {
  float a = atan(uv.y, uv.x);
  float cr = p_coast * (1.0 + p_rough * (0.22 * sin(3.0 * a + 0.55) + 0.11 * sin(5.0 * a - 1.25)
    + 0.07 * sin(8.0 * a + 2.35) + 0.035 * sin(13.0 * a + 0.4)));
  float len = length(uv);
  float d = len - cr;
  float f = len / max(cr, 0.0001);
  // Seaward cliff lip: a crisp accent rim whose width follows the relief height, then terraced plateaus stepping
  // lighter inward from secondary (low ground) to primary (high centre), so the raised ground reads in the flat view.
  float lip = 1.0 - p_cliff;
  float f1 = lip * 0.70;
  float f2 = lip * 0.40;
  vec3 col = mix(c1, c0, 0.58);
  col = mix(col, mix(c1, c0, 0.84), step(f, f1));
  col = mix(col, c0, step(f, f2));
  col = mix(col, c2, step(lip, f));
  float lipLine = stroke(abs(f - lip) * cr, 0.0055);
  col = mix(col, c0, lipLine);
  // Contour terrace edges in primary.
  float r1 = stroke(abs(f - f1) * cr, 0.005);
  float r2 = stroke(abs(f - f2) * cr, 0.005);
  col = mix(col, c0, max(r1, r2));
  return vec4(inked(col, d), fill(d));
}`,
});

/** The upright beacon spark at the tracing tip: a tall diamond with a hot core and a soft halo in soft themes. */
export const traceSpark = defineShape({
  name: 'shoreline-trace-spark',
  about: 'An upright diamond beacon spark, bright core, inked in flat themes and haloed in soft ones.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x, uv.y * 0.82);
  float d = abs(p.x) + abs(p.y) - 0.48;
  float coreD = abs(p.x) * 2.0 + abs(p.y) * 1.8 - 0.3;
  float body = fill(d);
  float core = fill(coreD);
  vec3 col = mix(c0, c1, core);
  col = inked(col, d);
  float soft = smoothstep(0.18, 0.35, EDGE);
  float gl = soft * 0.75 * halo(max(d, 0.0), 0.28);
  col = mix(col, c0, 1.0 - body);
  float alpha = max(max(body, core), gl);
  return vec4(col, clamp(alpha, 0.0, 1.0));
}`,
});
