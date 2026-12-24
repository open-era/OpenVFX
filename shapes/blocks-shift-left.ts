// Floor board and solid block tile for the block row shift effect.
import { defineShape } from '../core/define.ts';

/**
 * A floor board for a grid of sliding blocks: c0 paints the plate, c1 the rounded socket pads and c2 the lit gap
 * outline, the left-pointing arrows in open gaps and the landing rings. `hole0..2` are the per-row gap columns in
 * slot units; the timing numbers are in effect seconds, advanced by `time` so a restyled speed stays in step.
 */
export const blocksBoard = defineShape({
  name: 'blocks-board',
  about: 'A floor board of socket pads with a per-row gap that highlights and closes as blocks slide left and new ones arrive.',
  params: {
    cols: 4, rows: 3, pitchX: 0.95, pitchY: 1.05, block: 0.68,
    hole0: 0, hole1: 1, hole2: 2, hold: 0.12, stagger: 0.15, slide: 0.3, colDelay: 0.054, arrival: 0.3, time: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float now = p_time;
  float nC = max(1.0, p_cols);
  float nR = max(1.0, p_rows);
  float padH = min(p_block * 0.55, min(p_pitchX, p_pitchY) * 0.47);
  vec2 corner = vec2((nC - 1.0) * 0.5 * p_pitchX + p_block * 0.62, (nR - 1.0) * 0.5 * p_pitchY + p_block * 0.62);
  float roundR = p_block * 0.26;
  vec2 pb = abs(q) - corner + vec2(roundR);
  float dPlate = length(max(pb, 0.0)) + min(max(pb.x, pb.y), 0.0) - roundR;
  float body = fill(dPlate);
  // Base plate: gentle shade toward the back plus an inset trim line.
  vec3 rgb = mix(c0, c2, 0.05 + 0.05 * clamp(q.y / max(corner.y, 0.001), -1.0, 1.0));
  float dRim = abs(dPlate + p_block * 0.075) - p_block * 0.018;
  rgb = mix(rgb, c2, 0.55 * fillw(dRim, 0.12));

  // Nearest cell in the grid.
  float c = clamp(floor(q.x / max(p_pitchX, 0.001) + (nC - 1.0) * 0.5 + 0.5), 0.0, nC - 1.0);
  float r = clamp(floor((nR - 1.0) * 0.5 - q.y / max(p_pitchY, 0.001) + 0.5), 0.0, nR - 1.0);
  vec2 centre = vec2((c - (nC - 1.0) * 0.5) * p_pitchX, ((nR - 1.0) * 0.5 - r) * p_pitchY);
  vec2 dq = q - centre;
  float pc = min(padH * 0.32, p_block * 0.16);
  vec2 pb2 = abs(dq) - padH + vec2(pc);
  float dPad = length(max(pb2, 0.0)) + min(max(pb2.x, pb2.y), 0.0) - pc;

  float hole = mix(mix(p_hole0, p_hole1, step(0.5, r)), p_hole2, step(1.5, r));
  float rowStart = p_hold + p_stagger * r;
  float landT = rowStart + 0.04;
  float gapOpen = 0.0;
  if (c < hole - 0.5) {
    gapOpen = 0.0;
  } else if (c < nC - 1.5) {
    landT = rowStart + (c - hole) * p_colDelay + p_slide;
    if (c < hole + 0.5) {
      gapOpen = 1.0 - smoothstep(landT - 0.10, landT + 0.02, now);
    } else {
      float leave = rowStart + (c - 1.0 - hole) * p_colDelay;
      gapOpen = smoothstep(leave, leave + 0.07, now) * (1.0 - smoothstep(landT - 0.09, landT + 0.02, now));
    }
  } else {
    landT = rowStart + p_arrival + p_slide;
    float leave = rowStart + (nC - 2.0 - hole) * p_colDelay;
    gapOpen = smoothstep(leave, leave + 0.07, now) * (1.0 - smoothstep(landT - 0.09, landT + 0.02, now));
  }
  gapOpen = clamp(gapOpen, 0.0, 1.0);

  float seated = smoothstep(landT - 0.06, landT + 0.03, now);
  float dt = now - landT;
  float ring = 0.0;
  if (dt >= 0.0 && dt < 0.46) {
    float q2 = dt / 0.46;
    float rad = padH * 1.02 + p_block * 1.55 * q2;
    float rr = rad * 0.34;
    vec2 rb = abs(dq) - vec2(rad - rr);
    float dRing = abs(length(max(rb, 0.0)) + min(max(rb.x, rb.y), 0.0) - rr);
    ring = fillw(dRing - 0.045 * p_block * (1.0 - q2), 0.16) * (1.0 - smoothstep(0.55, 1.0, q2));
  }

  float padCov = fillw(dPad, 0.22);
  vec3 padCol = mix(c1, c2, 0.34 * seated + 0.10 * gapOpen);
  rgb = mix(rgb, padCol, padCov * 0.96);
  float dPadRim = abs(dPad + padH * 0.12) - padH * 0.055;
  rgb = mix(rgb, c2, padCov * fillw(dPadRim, 0.1) * (0.42 + 0.55 * gapOpen));

  // Left-pointing arrow inside an open gap.
  vec2 a = dq / max(padH, 0.001);
  float f1 = a.y - (a.x + 0.44) * 0.55;
  float f2 = -a.y - (a.x + 0.44) * 0.55;
  float f3 = a.x - 0.34;
  float dArrow = max(f1, max(f2, f3)) * padH;
  float arrow = fillw(dArrow, 0.14) * gapOpen * padCov;
  rgb = mix(rgb, c2, arrow * (0.82 + 0.18 * sin(now * 12.0)));

  // Landing ring in the cell accent.
  rgb = mix(rgb, c2, ring * 0.92);
  return vec4(inked(rgb, dPlate), body);
}`,
});

/** One solid block seen from above in the flat view: c0 its lit face, c1 its shaded side and c2 its bevel rim. */
export const blockTile = defineShape({
  name: 'block-tile',
  about: 'A solid square block seen from above, with a bevelled rim and a short flash as it seats.',
  params: { bevel: 0.08, land: 0.5, flash: 1, time: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float b = clamp(p_bevel, 0.02, 0.2);
  float dt = p_time - p_land;
  float flash = dt > 0.0 ? clamp(p_flash * exp(-dt * 7.0), 0.0, 1.0) : 0.0;
  vec2 v = uv / (1.0 + 0.075 * flash);
  float c = clamp(b * 3.2, 0.09, 0.4);
  vec2 qo = abs(v) - (0.90 - c);
  float dOuter = length(max(qo, 0.0)) + min(max(qo.x, qo.y), 0.0) - c;
  float inner = max(0.24, 0.90 - 0.10 - b * 0.9 - c * 0.7);
  vec2 qi = abs(v) - inner;
  float dFace = length(max(qi, 0.0)) + min(max(qi.x, qi.y), 0.0) - c * 0.7;
  float light = clamp(0.58 - 0.40 * (v.y * 0.78 + v.x * 0.42), 0.0, 1.0);
  vec3 rgb = mix(c1, c0, light);
  float bevel = clamp(fill(dOuter) - fillw(dFace, 0.2), 0.0, 1.0);
  vec3 rimCol = mix(c1, c2, smoothstep(-0.12, 0.14, v.y + v.x * 0.8));
  rgb = mix(rgb, rimCol, 0.82 * bevel);
  rgb = mix(rgb, c2, 0.5 * fillw(dFace, 0.2) * flash);
  return vec4(inked(rgb, dOuter), fill(dOuter));
}`,
});
