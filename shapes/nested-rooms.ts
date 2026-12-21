import { defineShape } from '../core/index.ts';

const BOX = `
float boxDist(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
`;

/**
 * Nested rectangular rooms seen from their doorway: each room draws its perspective side walls,
 * tiled floor and ceiling around a back wall with a door opening, then expands outward and
 * leaves the frame through that opening.
 */
export const nestedRooms = defineShape({
  name: 'nested-rooms',
  about: 'Nested rectangular rooms in one-point perspective, each with tiled floor, side walls and a door opening, expanding outward one after another.',
  thin: 'bloom',
  params: {
    /** Number of rooms in the sequence (1..5). */
    rooms: 4,
    /** Back wall size as a share of the room opening: smaller is deeper. */
    depth: 0.42,
    /** Share of the duration between room starts. */
    stagger: 0.1,
    /** Growth exponent: higher keeps rooms small longer then rushes them out. */
    pace: 1.8,
    /** Floor tiles across the room. */
    tiles: 5,
    /** Room width over height. */
    aspect: 1.26,
    /** Door opening half-width in back wall coordinates. */
    door: 0.42,
    /** Soft glow strength around the room edges. */
    bloom: 0.85,
    /** Time used for the room expansion, 0..1; negative follows the layer's own U. */
    clock: -1,
    /** Draw quiet room outlines only instead of filled walls (the calm reduced-motion view). */
    wire: 0,
  },
  glsl: `${BOX}
vec4 shape(vec2 uv) {
  float tt = p_clock >= 0.0 ? p_clock : U;
  float n = clamp(floor(p_rooms + 0.5), 1.0, 5.0);
  float dep = clamp(p_depth, 0.24, 0.62);
  float stag = clamp(p_stagger, 0.02, 0.25);
  float lifeLen = max(1.0 - (n - 1.0) * stag, 0.25);
  float asp = clamp(p_aspect, 0.9, 1.8);
  float pace = clamp(p_pace, 1.0, 3.5);
  float tiles = max(p_tiles, 1.0);
  float dw = clamp(p_door, 0.24, 0.55);
  float r0 = 0.1;
  float rexit = 1.04 / max(dep * min(dw * asp, 0.5), 0.08);
  float bloom = clamp(p_bloom, 0.0, 2.0);
  float soft = EDGE;
  vec3 pre = vec3(0.0);
  float covAcc = 0.0;

  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    if (fi < n) {
      float v = (tt - fi * stag) / lifeLen;
      if (v > 0.0 && v < 1.0) {
        float R = r0 + (rexit - r0) * pow(v, pace);
        vec2 ext = vec2(R * asp, R);
        vec2 ib = ext * dep;
        float dOut = boxDist(uv, ext);
        float dIn = boxDist(uv, ib);
        vec2 doorCenter = vec2(0.0, -0.25 * R * dep);
        vec2 doorHalf = vec2(dw * R * asp * dep, 0.75 * R * dep);
        float dDoor = boxDist(uv - doorCenter, doorHalf);
        float dRoom = max(dOut, -dDoor);
        float cov;
        vec3 rc;

        if (p_wire > 0.5) {
          float lw = max(0.012, 0.5 * PIXEL);
          cov = max(stroke(dRoom, lw), stroke(dIn, lw));
          rc = c1;
        } else {
        cov = fillw(dRoom, 0.1);
        rc = c0;
        vec2 q = uv / ext;
        vec2 b = uv / max(ib, vec2(1e-3));

        if (dDoor < 0.0) {
          rc = c0;
        } else if (dIn < 0.0) {
          // Back wall around the door opening.
          float grad = clamp(b.y * 0.5 + 0.5, 0.0, 1.0);
          rc = mix(c2, c1, 0.16 + 0.3 * grad);
          float fw = max(0.018, 0.05 * R * dep);
          float trimIn = stroke(dDoor - fw, fw);
          float trimOut = stroke(-dIn - fw, fw);
          rc = mix(rc, c0, clamp(max(trimIn, trimOut), 0.0, 1.0));
        } else {
          float ax = abs(q.x);
          float ay = abs(q.y);
          float a = max(ax, ay);
          float t = clamp((a - dep) / max(1.0 - dep, 1e-3), 0.0, 1.0);
          if (ax > ay) {
            // Side walls with skirting at the floor corner and cornice at the ceiling.
            rc = mix(c0, c1, 0.1 + 0.42 * t);
            float baseLine = (ax + q.y) * R;
            float cornLine = (ax - q.y) * R;
            rc = mix(rc, c1 * 0.55, fillw(0.1 - baseLine, 0.12) * 0.85);
            rc = mix(rc, c0, fillw(0.035 - cornLine, 0.08) * 0.6);
          } else if (q.y > 0.0) {
            // Ceiling panels.
            rc = mix(c0, c1, 0.3 + 0.34 * t);
            float zc = 1.0 / max(ay, 1e-3);
            float rowf = (zc - 1.0) * tiles * 0.5;
            float drow = 0.5 - abs(fract(rowf) - 0.5);
            float rowUv = drow * (ay * ay / max(0.5 * tiles * R, 1e-3));
            rc = mix(rc, c1 * 0.6, fillw(rowUv - 0.015, 0.1) * 0.5);
          } else {
            // Perspective checkered floor tiles.
            float xr = q.x / max(ay, 1e-3);
            float zc = 1.0 / max(ay, 1e-3);
            float colf = xr * 0.5 * tiles + 0.5;
            float rowf = (zc - 1.0) * tiles * 0.55;
            float chk = mod(floor(colf) + floor(rowf), 2.0);
            rc = mix(c1, c0, 0.1 + 0.28 * chk);
            rc *= 0.84 + 0.24 * (1.0 - t);
            float dcol = 0.5 - abs(fract(colf) - 0.5);
            float drow = 0.5 - abs(fract(rowf) - 0.5);
            float colUv = dcol * (2.0 * ay * R * asp / tiles);
            float rowUv = drow * (ay * ay / max(0.5 * tiles * R, 1e-3));
            float seam = max(fillw(colUv - 0.022, 0.1), fillw(rowUv - 0.022, 0.1));
            rc = mix(rc, c1 * 0.5, seam * 0.7);
          }
          float diag = abs(ax - ay) * R;
          rc = mix(rc, c1 * 0.5, stroke(diag, 0.016) * 0.55);
        }

        rc = inked(rc, dRoom);
        rc *= 1.0 - 0.14 * (fi / max(n - 1.0, 1.0));
        }

        pre = pre * (1.0 - cov) + rc * cov;
        covAcc = covAcc * (1.0 - cov) + cov;

        if (p_wire < 0.5) {
          float ga = soft * bloom * 0.22 * halo(max(dRoom, 0.0), 0.14 + 0.08 * R);
          pre += mix(c0, c2, 0.4) * ga * (1.0 - 0.5 * covAcc);
          covAcc = covAcc + ga * (1.0 - covAcc);
        }
      }
    }
  }

  if (covAcc < 0.002) return vec4(0.0);
  float edgeFade = 1.0 - smoothstep(0.915, 0.97, max(abs(uv.x), abs(uv.y)));
  vec3 rgb = pre / max(covAcc, 1e-4);
  return vec4(clamp(rgb, 0.0, 1.0), clamp(covAcc, 0.0, 1.0) * edgeFade);
}`,
});

/**
 * The lit doorway glimpsed through the nested rooms: a bright two-leaf door in a frame
 * with a soft spill of light on soft-edged themes.
 */
export const roomDoor = defineShape({
  name: 'room-door',
  about: 'A glowing two-leaf doorway in a frame with a soft spill of light, seen through nested rooms. c0 hot door light, c1 frame.',
  thin: '',
  params: {
    /** Soft light spill outside the frame, 0 for none. */
    spill: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float dFrame = max(q.x - 0.68, q.y - 0.84);
  float dInner = max(q.x - 0.56, q.y - 0.7);
  float inner = fillw(dInner, 0.12);
  float core = clamp(1.0 - max(q.x / 0.56, q.y / 0.7), 0.0, 1.0);
  vec3 warm = mix(c1, c0, pow(core, 0.55));
  vec3 col = mix(c1, warm, inner);
  // Centre seam between the two door leaves.
  col = mix(col, c1, stroke(q.x, 0.018) * 0.65 * inner);
  col = inked(col, dFrame);
  float body = fillw(dFrame, 0.14);
  float spill = EDGE * clamp(p_spill, 0.0, 2.0) * 0.65 * halo(max(dFrame, 0.0), 0.5);
  float edgeFade = 1.0 - smoothstep(0.915, 0.97, max(q.x, q.y));
  return vec4(col, max(body, spill) * edgeFade);
}`,
});
