// Shapes for celebration.finish-line-flags: a hanging swallowtail pennant that ripples and flashes colours,
// a checkered finish strip with a bright colour sweep, and a slender flagpole with a base plate and cap.
import { defineShape } from '../core/define.ts';

/** A hanging swallowtail pennant pinned along the top edge, rippling sideways and flashing through c0, c1 and c2. */
export const finishFlag = defineShape({
  name: 'finish-flag',
  about: 'A swallowtail pennant hanging from the top edge that ripples sideways and flashes through its three colours.',
  params: { flutter: 0.14, phase: 0, flash: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  // Hanging swallowtail pennant: top edge at uv.y = 0.82, outer bottom corners at uv.y = -0.80,
  // and a centre V-notch rising to uv.y = -0.32.
  float fy = clamp((0.82 - uv.y) / 1.62, 0.0, 1.0);
  float wave = sin(fy * 5.4 - p_phase) * p_flutter * fy * (0.35 + 0.65 * fy);
  float x = uv.x - wave;
  float y = uv.y;
  float halfW = mix(0.60, 0.44, fy);
  float dTop = y - 0.82;
  float dSide = (abs(x) - halfW) * 0.995;
  float dNotch = (-0.32 - 1.0909 * abs(x) - y) * 0.6757;
  float d = max(max(dTop, dSide), dNotch);

  // Cloth folds follow the travelling ripple.
  float fold = 0.5 + 0.5 * sin(fy * 6.8 - p_phase * 1.15);
  float sideLit = clamp(0.5 + 0.5 * x / max(halfW, 0.001), 0.0, 1.0);
  float fl = clamp(p_flash, 0.0, 1.0);

  // The cloth body shifts clearly from c0 to c1 during the flash, with only a brief hot c2 core at the peak.
  vec3 cloth = mix(c0, c1, smoothstep(0.04, 0.38, fl));
  cloth = mix(cloth, c2, smoothstep(0.78, 1.0, fl) * 0.4);

  // Hoist band along the top edge and a chevron band near the tip, both in c2.
  float hoist = 1.0 - smoothstep(0.10, 0.17, fy);
  float chevron = 1.0 - smoothstep(0.025, 0.068, abs(y + 0.44 - 0.24 * abs(x)));
  cloth = mix(cloth, c2, clamp(max(hoist * 0.94, chevron * 0.86), 0.0, 1.0));

  cloth *= 0.84 + 0.28 * fold * (0.55 + 0.45 * sideLit);
  float edgeDist = -d;
  float rim = 1.0 - smoothstep(0.025, 0.085, edgeDist);
  cloth = mix(cloth, c2, rim * 0.42 * (0.55 + 0.45 * fl));

  float body = fillw(d, 0.45);
  float glowA = EDGE * 0.42 * halo(max(d, 0.0), 0.095) * (0.28 + 0.82 * fl);
  float a = clamp(max(body, glowA), 0.0, 1.0);
  vec3 haloCol = mix(c1, c2, 0.55);
  vec3 rgb = mix(haloCol, inked(cloth, d), body);
  return vec4(rgb, a);
}`,
});

/** A checkered finish-line strip of near-square tiles with a soft colour highlight sweeping along it. */
export const finishChecker = defineShape({
  name: 'finish-checker',
  about: 'A checkered finishing strip of near-square tiles with a bright colour sweep running along it.',
  params: { halfLen: 0.93, halfH: 0.84, cellX: 0.1, cellY: 0.3, sweep: -1.6 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float Lf = clamp(p_halfLen, 0.2, 0.99);
  float Hf = clamp(p_halfH, 0.2, 0.99);
  // Work in world offsets scaled to the quad width, so edges and ink keep the same size on both axes.
  vec2 p = uv * SIZE;
  float sx = max(SIZE.x, 0.0001);
  float Lw = Lf * SIZE.x;
  float Hw = Hf * SIZE.y;
  float radius = 0.03 * sx;
  vec2 q = vec2(abs(p.x) - Lw + radius, abs(p.y) - Hw + radius);
  float dW = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
  float d = dW / sx;

  // Checker cells fill the strip exactly.
  vec2 cell = floor((uv + vec2(Lf, Hf)) / vec2(max(p_cellX, 0.001), max(p_cellY, 0.001)));
  float parity = mod(cell.x + cell.y, 2.0);
  vec3 tile = mix(c0, 0.34 * c1, parity);

  // A soft band of c2 sweeps along the length and flashes the tiles it passes.
  float along = uv.x / Lf;
  float ds = (along - p_sweep) * 3.0;
  float sweepGlow = exp(-ds * ds);
  tile = mix(tile, c2, clamp(sweepGlow * 0.8, 0.0, 1.0));

  // Slight top light so the strip reads as a painted band.
  float topLight = smoothstep(-Hf + 0.01, -Hf + 0.11, uv.y);
  tile *= 0.88 + 0.16 * topLight;

  float body = fillw(d, 0.35);
  float glowA = EDGE * 0.32 * halo(max(d, 0.0), 0.03) * (0.25 + 0.85 * sweepGlow);
  float a = clamp(max(body, glowA), 0.0, 1.0);
  vec3 rgb = mix(mix(c0, c2, 0.5), inked(tile, d), body);
  return vec4(rgb, a);
}`,
});

/** A slender flagpole with a weighted base plate and a rounded finial, rising from the ground as `grow` advances. */
export const finishPost = defineShape({
  name: 'finish-post',
  about: 'A slender flagpole with a weighted base plate and a rounded finial that rises as grow advances.',
  params: { halfW: 0.056, grow: 1, flash: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  // Scale the quad's world coordinates by its height so the pole and plate keep their proportions in a narrow quad.
  vec2 q = vec2(uv.x * SIZE.x / max(SIZE.y, 0.0001), uv.y);
  float poleR = max(p_halfW, 0.012);
  float y0 = -0.80;
  float y1 = y0 + 1.60 * clamp(p_grow, 0.0, 1.0);

  // Base plate at the foot of the pole.
  vec2 bq = abs(q - vec2(0.0, -0.85)) - vec2(0.165, 0.055) + vec2(0.035);
  float dBase = length(max(bq, 0.0)) + min(max(bq.x, bq.y), 0.0) - 0.035;

  // Pole shaft from the foot to the grown top.
  float mid = 0.5 * (y0 + y1);
  float halfLen = max(0.5 * (y1 - y0), 0.01);
  vec2 pq = abs(q - vec2(0.0, mid)) - vec2(poleR, halfLen);
  float dPole = length(max(pq + vec2(poleR * 0.4), 0.0)) + min(max(pq.x + poleR * 0.4, pq.y), 0.0) - poleR * 0.4;

  // Rounded finial cap.
  float capR = max(poleR * 1.55, 0.035);
  float dCap = length(q - vec2(0.0, y1 + 0.03)) - capR;

  float d = min(min(dBase, dPole), dCap);
  float fl = clamp(p_flash, 0.0, 1.0);

  // Shading: the shaft catches the light on one side, the cap and base flash with the colour wave.
  float sideLit = clamp(0.5 - q.x / poleR * 0.42, 0.0, 1.0);
  vec3 pole = mix(c0, c1, clamp(0.16 + 0.52 * sideLit + 0.34 * fl, 0.0, 1.0));
  vec3 cap = mix(c2, c1, fl * 0.72);
  vec3 base = mix(0.62 * c0, c2, 0.55 + 0.25 * fl);
  float isCap = step(dCap, dBase) * step(dCap, dPole);
  float isPole = (1.0 - isCap) * step(dPole, dBase);
  vec3 col = mix(base, pole, isPole);
  col = mix(col, cap, isCap);

  float body = fillw(d, 0.25);
  float glowA = EDGE * 0.36 * halo(max(d, 0.0), 0.055) * (0.15 + 0.85 * fl);
  float a = clamp(max(body, glowA), 0.0, 1.0);
  vec3 rgb = mix(mix(c1, c2, 0.35), inked(col, d), body);
  return vec4(rgb, a);
}`,
});
