import { defineShape } from '../core/define.ts';

/** A folded chart sheet lying flat: rounded paper, printed grid, contour rings, a compass rose and a turned-up corner. */
export const chartSheet = defineShape({
  name: 'chart-sheet',
  about: 'A folded paper chart with a printed grid, contour rings, a compass rose and a turned-up corner.',
  params: { grid: 7 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  vec2 sheet = vec2(1.38, 0.94);
  vec2 d0 = abs(q) - sheet + 0.14;
  float dR = length(max(d0, 0.0)) + min(max(d0.x, d0.y), 0.0) - 0.14;
  float fold = 0.38;
  float diag = q.x + q.y;
  float dFold = (diag - (sheet.x + sheet.y - fold)) * 0.7071;
  float dSheet = max(dR, dFold);
  float fa = q.x - (sheet.x - fold);
  float fb = q.y - (sheet.y - fold);
  float fc = (sheet.x + sheet.y - fold) - diag;
  float flap = fill(max(max(-fa, -fb), -fc));
  float flapEdge = fillw(min(min(fa, fb), fc) - 0.016, 0.06);
  // printed grid
  float n = max(3.0, floor(p_grid + 0.5));
  float cellX = 2.76 / n;
  float gx = abs(fract(q.x / cellX + 0.5) - 0.5) * cellX;
  float cellY = 1.88 / max(2.0, floor(n * 0.62 + 0.5));
  float gy = abs(fract(q.y / cellY + 0.5) - 0.5) * cellY;
  float lw = max(0.022, PIXEL * 0.5);
  float grid = fillw(min(gx, gy) - lw, 0.06);
  // contour rings round a low hill
  vec2 cq = q - vec2(-0.42, 0.12);
  float rr = length(cq * vec2(1.0, 1.16)) + 0.12 * sin(q.x * 4.4 + 0.6) + 0.07 * sin(q.y * 5.2 - 1.2);
  float bandR = abs(fract(rr * 1.7 + 0.22) - 0.5) / 1.7;
  float contour = fillw(bandR - 0.017, 0.05) * smoothstep(0.06, 0.18, rr);
  // second low hill, lower right
  vec2 cq2 = q - vec2(0.92, -0.46);
  float rr2 = length(cq2 * vec2(1.1, 1.0)) + 0.08 * sin(q.y * 5.6 + 0.9);
  float bandR2 = abs(fract(rr2 * 2.1 + 0.1) - 0.5) / 2.1;
  float contour2 = fillw(bandR2 - 0.015, 0.05) * smoothstep(0.05, 0.15, rr2) * (1.0 - smoothstep(0.52, 0.72, rr2));
  // compass rose, upper left
  vec2 cp = q - vec2(-1.12, 0.58);
  float cr = length(cp);
  float ca = atan(cp.y, cp.x);
  float starR = 0.06 + 0.09 * pow(abs(cos(2.0 * ca)), 3.0);
  float star = fillw(cr - starR, 0.07);
  float ringC = fillw(abs(cr - 0.21) - 0.016, 0.06);
  float mot = fbm(q * 2.4 + vec2(1.7, 4.1));
  vec3 col = mix(c0, c1, 0.08 + 0.16 * mot);
  col = mix(col, c1, 0.80 * grid);
  col = mix(col, c2, 0.82 * max(contour, contour2));
  col = mix(col, c2, 0.90 * star);
  col = mix(col, c2, 0.72 * ringC);
  float frame = fillw(abs(dSheet + 0.075) - 0.026, 0.09) * (1.0 - fill(dFold + 0.14));
  col = mix(col, c2, 0.92 * frame);
  col = mix(col, mix(c1, c0, 0.28), 0.90 * flap);
  col = mix(col, c2, 0.70 * flapEdge * flap);
  float a = max(fill(dSheet), EDGE * 0.22 * halo(max(dSheet, 0.0), 0.09));
  return vec4(inked(col, dSheet), a);
}`,
});

/** One pressed scallop: a fan shell from a hinge point, fluted ribs, a scalloped rim and a bright pressed edge. */
export const scallopMark = defineShape({
  name: 'scallop-mark',
  about: 'A stamped fan shell with fluted ribs, a scalloped rim and a bright pressed edge.',
  params: { lobes: 5, glint: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 hinge = vec2(0.0, -0.72);
  vec2 q = uv - hinge;
  float r = length(q);
  float span = 0.78;
  float ang = atan(q.x, q.y);
  float t = clamp(ang / span, -1.0, 1.0);
  float lobes = max(2.0, floor(p_lobes + 0.5));
  float wave = 0.5 + 0.5 * cos(lobes * 3.14159265 * t);
  float rim = 1.36 * (0.90 + 0.16 * wave);
  float dRim = r - rim;
  float dSide = abs(q.x) * cos(span) - q.y * sin(span);
  float d = max(dRim, dSide);
  float band = clamp(r / max(rim, 1e-3), 0.0, 1.0);
  float ridge = smoothstep(0.84, 0.99, wave);
  float groove = 1.0 - smoothstep(0.0, 0.22, wave);
  float rings = 0.5 + 0.5 * cos(r * 22.0 - 0.6);
  vec3 col = c0 * mix(0.76, 1.0, smoothstep(0.0, 0.62, wave));
  col = mix(col, c1, 0.22 * groove);
  col *= mix(0.68, 1.0, smoothstep(0.0, 0.38, band));
  col = mix(col, c2, 0.82 * ridge * smoothstep(0.12, 0.58, band));
  col = mix(col, c2, 0.06 * rings * smoothstep(0.25, 0.92, band));
  col = mix(col, c2, 0.84 * smoothstep(0.70, 1.0, band));
  col = mix(col, c2, 0.58 * clamp(p_glint, 0.0, 1.0));
  float a = max(fill(d), EDGE * 0.32 * halo(max(d, 0.0), 0.08));
  return vec4(inked(col, d), a);
}`,
});

/** Top view of the solid stamping die for flat hosts: bevelled scalloped slab and a round grip knob. */
export const stampDie = defineShape({
  name: 'stamp-die',
  about: 'A bevelled scalloped stamp block seen from above, with a round grip knob on its face.',
  params: { lobes: 5, glint: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 hinge = vec2(0.0, -0.72);
  vec2 q = uv - hinge;
  float r = length(q);
  float span = 0.78;
  float ang = atan(q.x, q.y);
  float t = clamp(ang / span, -1.0, 1.0);
  float lobes = max(2.0, floor(p_lobes + 0.5));
  float wave = 0.5 + 0.5 * cos(lobes * 3.14159265 * t);
  float rim = 1.36 * (0.90 + 0.16 * wave);
  float dRim = r - rim;
  float dSide = abs(q.x) * cos(span) - q.y * sin(span);
  float d = max(dRim, dSide);
  float band = clamp(r / max(rim, 1e-3), 0.0, 1.0);
  vec3 col = mix(c0, c2, 0.12);
  // bevelled outer edge, shaded all round and lit on the upper left
  col = mix(col, c1, 0.55 + 0.3 * (1.0 - smoothstep(-0.8, 0.3, q.y)));
  col = mix(col, mix(c0, c2, 0.12), 1.0 - smoothstep(0.74, 0.88, band));
  // pressed face outline set in from the rim
  float inset = abs(r - rim * 0.82);
  float faceLine = fillw(inset - 0.020, 0.12) * step(abs(ang), span);
  col = mix(col, c1, 0.55 * faceLine);
  // round grip knob in the middle
  vec2 kp = uv - vec2(0.0, 0.06);
  float kr = length(kp);
  float knob = fill(kr - 0.28);
  vec3 knobCol = mix(mix(c2, c0, 0.25), mix(c2, c0, 0.75), (1.0 - smoothstep(-0.6, 0.28, kp.y / 0.28)));
  col = mix(col, knobCol, knob);
  col = mix(col, c1, 0.62 * (1.0 - smoothstep(0.16, 0.28, kr)) * knob);
  col = mix(col, c2, 0.75 * fill(kr - 0.11));
  col = mix(col, c2, 0.5 * clamp(p_glint, 0.0, 1.0));
  float a = max(fill(d), EDGE * 0.26 * halo(max(d, 0.0), 0.07));
  return vec4(inked(col, d), a);
}`,
});
