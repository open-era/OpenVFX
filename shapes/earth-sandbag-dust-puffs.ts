import { defineShape } from '../core/define.ts';

/** Three staggered courses of plump burlap sandbags in a pyramid stack, with tied ends, stitched mouths and shaded faces. */
export const sandbagBarricade = defineShape({
  name: 'sandbag-barricade',
  about: 'A low pyramid wall of stacked sandbags: plump sacks with gathered tied ends, a stitched mouth seam and a sunlit crown.',
  params: { bags: 5 },
  glsl: `vec4 shape(vec2 uv) {
  float bags = max(4.0, floor(p_bags + 0.5));
  float span = 0.915;
  float cw = 2.0 * span / bags;
  float bh = cw * 0.52;
  if (abs(uv.x) > span + 0.07 || abs(uv.y) > bh * 1.52) return vec4(0.0);
  // Three courses: bottom, staggered middle and a narrower top course.
  float row = uv.y < -bh * 0.49 ? 0.0 : (uv.y > bh * 0.49 ? 2.0 : 1.0);
  float count = max(2.0, bags - row);
  float yc = (row - 1.0) * bh * 0.98;
  if (abs(uv.y - yc) > bh * 0.5) return vec4(0.0);
  float gx = uv.x / cw + count * 0.5;
  float ci = floor(gx);
  if (ci < 0.0 || ci >= count) return vec4(0.0);
  // Hand-laid shake from PLAY so the stack stays put across loop periods.
  float rnd = fract(sin(dot(vec2(ci + 2.0, row * 6.0 + 1.0), vec2(12.9898, 78.233))) * 43758.5453 + PLAY * 0.37);
  float rnd2 = fract(rnd * 7.31 + 0.43);
  float tilt = (rnd - 0.5) * 0.09 + (row > 0.5 ? (mod(ci + row, 2.0) - 0.5) * 0.10 : 0.0);
  vec2 ctr = vec2((ci + 0.5 - count * 0.5) * cw + (rnd2 - 0.5) * cw * 0.04, yc + (rnd - 0.5) * bh * 0.05);
  vec2 loc = uv - ctr;
  float cs = cos(tilt), sn = sin(tilt);
  vec2 r = vec2(loc.x * cs - loc.y * sn, loc.x * sn + loc.y * cs);
  float hw = cw * 0.42;
  float hh = bh * 0.49;
  float endT = clamp(abs(r.x) / hw, 0.0, 1.0);
  float pinch = smoothstep(0.40, 1.0, endT);
  float taper = 1.0 - 0.38 * pinch;
  vec2 lp = vec2(r.x, r.y / taper);
  vec2 q = abs(lp) - vec2(hw * 0.94, hh) + vec2(hh * 0.74);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - hh * 0.74;
  // A small tied ear knot poking out of each gathered end.
  vec2 ear = vec2(abs(r.x) - hw * 1.0, (r.y - (rnd2 - 0.5) * bh * 0.10) * 1.35);
  float dEar = length(ear) - bh * 0.115;
  d = min(d, dEar);
  float ny = clamp(r.y / hh, -1.0, 1.0);
  float nx = clamp(r.x / hw, -1.0, 1.0);
  float lit = clamp(0.57 + 0.37 * ny - 0.13 * nx + 0.06 * (rnd2 - 0.5), 0.0, 1.0);
  // Mix in the accent role on about half the sacks so a sack wall looks gathered from mixed burlap.
  float alt = step(0.5, fract(rnd * 3.7 + row * 0.37));
  vec3 body = mix(c0, c2, 0.78 * alt);
  vec3 hi = mix(c2, c0, 0.35);
  vec3 paint = mix(c1 * 0.9, body, smoothstep(0.04, 0.94, lit));
  paint = mix(paint, hi, 0.56 * smoothstep(0.64, 0.97, lit) * (1.0 - 0.5 * smoothstep(0.25, 0.9, endT)));
  paint = mix(paint, c1 * 0.54, 0.6 * smoothstep(0.28, 0.88, -ny));
  paint = mix(paint, c1 * 0.66, 0.55 * pinch);
  // Stitched mouth seam running across the face.
  float seamY = hh * 0.48 + hh * 0.12 * (1.0 - endT * endT);
  float sd = (r.y - seamY) / (bh * 0.052);
  float seam = exp(-sd * sd) * (1.0 - smoothstep(0.52, 0.92, endT));
  paint = mix(paint, c1 * 0.60, 0.6 * seam);
  float st = (r.y - seamY - bh * 0.05) / (bh * 0.03);
  float stitch = step(0.40, fract(r.x / (cw * 0.105) + rnd * 4.0)) * exp(-st * st) * (1.0 - smoothstep(0.30, 0.80, endT));
  paint = mix(paint, hi, 0.72 * stitch);
  // Fine burlap weave only where the theme can resolve it.
  if (EDGE > 0.2) {
    float wv = sin(r.x / cw * 46.0 + r.y / bh * 24.0) * sin(r.x / cw * 31.0 - r.y / bh * 17.0);
    paint *= 0.955 + 0.045 * wv;
  }
  return vec4(inked(paint, d * 1.5), fillw(d, 0.2));
}`,
});
