// Dashed symmetric jump arc for the gravity slingshot: a parabola that plots outward from its apex.
import { defineShape } from '../core/define.ts';

/**
 * A symmetric dashed parabola with two glowing plotting beads that sweep out from the apex as `reveal` grows
 * (and back again as it falls). c0 is the dash colour, c1 the hot apex and bead, c2 the cooler outer dashes.
 * Distances are in effect units, taken from the quad's own SIZE, so the geometry does not depend on aspect.
 */
export const dashedArc = defineShape({
  name: 'dashed-arc',
  about: 'A symmetric dashed jump arc (parabola) plotted from its apex outward with two glowing beads.',
  params: {
    span: 2.05,
    height: 1.95,
    dashes: 9,
    width: 0.085,
    reveal: 1,
  },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  // Round coordinates in the quad's half-height units: one unit is SIZE.y effect units on both axes.
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float hh = max(SIZE.y, 1e-4);
  float span = max(p_span / hh, 0.05);
  float hgt = max(p_height / hh, 0.05);
  float w = max(p_width / hh, 0.004);
  float rv = clamp(p_reveal, 0.0, 1.0);
  if (rv <= 0.0008) return vec4(0.0);

  // Symmetric parabola through (-span, 0) and (span, 0), apex at (0, height); the quad is centred on height / 2.
  float sx = clamp(q.x / span, -1.0, 1.0);
  float yArc = hgt * (0.5 - sx * sx);
  float slope = -2.0 * hgt * sx / span;
  float inv = inversesqrt(1.0 + slope * slope);
  float dPerp = abs(q.y - yArc) * inv;

  // Arc length from the apex out to |x| (exact for a parabola); g runs 0 at the apex to 1 at an end.
  float k = 2.0 * hgt / (span * span);
  float ax = abs(q.x);
  float Lx = 0.5 * ax * sqrt(1.0 + k * k * ax * ax) + asinh(k * ax) / (2.0 * k);
  float Ls = 0.5 * span * sqrt(1.0 + k * k * span * span) + asinh(k * span) / (2.0 * k);
  float g = clamp(Lx / max(Ls, 1e-4), 0.0, 1.0);
  float gs = sign(q.x) * (Lx / max(Ls, 1e-4));
  // Arc-length position of the plotting beads (they ride the physical x = reveal * span).
  float arx = rv * span;
  float Lr = 0.5 * arx * sqrt(1.0 + k * k * arx * arx) + asinh(k * arx) / (2.0 * k);
  float gr = Lr / max(Ls, 1e-4);

  // Symmetric dash cells along the whole arc length: each cell holds one rounded dash.
  float nd = max(1.0, floor(p_dashes + 0.5));
  float cellLen = 2.0 * Ls / nd;
  float cell = (gs * 0.5 + 0.5) * nd;
  float ci = floor(cell);
  float c = cell - ci;
  float centreS = ((ci + 0.5) / nd) * 2.0 - 1.0;
  float shown = step(abs(centreS), gr + 0.015) * step(0.0, cell) * step(cell, nd);
  float along = (c - 0.5) * cellLen;
  float dashHalf = cellLen * 0.29;
  float halfW = max(w * 0.5, 0.6 * PIXEL);
  float qx = abs(along) - dashHalf;
  float qy = dPerp;
  float dDash = length(max(vec2(qx, qy), 0.0)) + min(max(qx, qy), 0.0) - halfW;

  float detail = clamp(w * 2.2, 0.03, 0.8);
  float dashCov = fillw(dDash, detail) * shown;

  // Two plotting beads at the reveal front, one on each side of the apex.
  float bx = rv * span;
  float by = hgt * (0.5 - rv * rv);
  float bd = min(length(q - vec2(bx, by)), length(q - vec2(-bx, by)));
  float br = max(w * 1.25, 0.9 * PIXEL);
  float bOn = smoothstep(0.0, 0.05, rv) * (1.0 - smoothstep(0.95, 1.0, rv));
  float beadCov = fillw(bd - br, detail * 1.6) * bOn;

  float haloA = EDGE * 0.45 * (halo(max(dDash, 0.0), w * 1.35 + 0.02) * shown
    + halo(max(bd - br, 0.0), br * 1.9) * bOn);

  // Dashes run from the hot apex colour c1 to c0 and cool to c2 at the ends.
  vec3 dashCol = mix(c1, c0, smoothstep(0.0, 0.42, g));
  dashCol = mix(dashCol, c2, smoothstep(0.55, 1.0, g) * 0.85);
  vec3 col = dashCol;
  float cov = max(dashCov, haloA * 0.9);
  if (beadCov > 0.001) {
    col = mix(col, c1, smoothstep(0.0, 0.6, beadCov));
    cov = max(cov, beadCov);
  }
  return vec4(col, cov);
}`,
});
