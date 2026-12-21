// Shape for ambient.sparkling-dust-floorboards: a worn patch of timber floorboards lying on the ground,
// with dark open seams between the planks and a staggered butt joint in each board, so glittering dust
// can drop through the gaps. Lit grain and plank faces use c0, aged plank body c1, dusty gap lips and
// knot rings c2. Every drawn part keeps generous margins inside its quad so nothing clips a border.
import { defineShape } from '../core/define.ts';

export const openSeamFloorboards = defineShape({
  name: 'open-seam-floorboards',
  about:
    'A rounded patch of worn timber floorboards with three dark open seams and a staggered butt joint in each board: ' +
    'lit plank grain and face highlights in c0, aged timber planks in c1, dusty glint along the gap lips and knot rings in c2.',
  params: {
    /** Multiplier on the open seam and butt-joint gap width, 0.45..2.0. */
    seam: 1,
    /** Wood grain and knot contrast, 0.3..2.0. */
    grain: 1,
  },
  thin: '',
  glsl: `
float seamRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - max(b - vec2(r), vec2(0.0));
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 halfB = vec2(0.88, 0.80);
  float dFloor = seamRoundBox(uv, halfB, 0.12);
  float gapW = 0.030 * clamp(p_seam, 0.35, 2.2);

  // Four horizontal boards separated by three open seams and a staggered butt joint per board.
  float row = uv.y < -0.43 ? 0.0 : uv.y < 0.0 ? 1.0 : uv.y < 0.43 ? 2.0 : 3.0;
  float rowLo = row < 0.5 ? -0.80 : row < 1.5 ? -0.43 : row < 2.5 ? 0.0 : 0.43;
  float rowHi = row < 0.5 ? -0.43 : row < 1.5 ? 0.0 : row < 2.5 ? 0.43 : 0.80;
  float jx = row < 0.5 ? 0.30 : row < 1.5 ? -0.32 : row < 2.5 ? 0.14 : -0.22;

  float dSeamH = min(abs(uv.y + 0.43), min(abs(uv.y), abs(uv.y - 0.43))) - gapW;
  float dJoint = max(abs(uv.x - jx) - gapW, max(rowLo - uv.y, uv.y - rowHi));
  float dGap = min(dSeamH, dJoint);

  float hard = EDGE < 0.2 ? 1.0 : 0.0;
  float floorCov = fillw(dFloor, hard > 0.5 ? 0.10 : 0.18);
  float gapCov = fillw(dGap, 0.05);
  float guard = 1.0 - smoothstep(0.90, 0.98, max(abs(uv.x), abs(uv.y)));

  // Timber grain: flowing fibres that bend around two knots on opposite boards.
  float k1 = length((uv - vec2(-0.40, 0.13)) * vec2(1.0, 2.4));
  float k2 = length((uv - vec2(0.34, -0.21)) * vec2(1.0, 2.3));
  float knotDist = min(k1, k2);
  float warp = 0.12 * exp(-knotDist * 7.0);
  float fibre = vnoise(vec2(uv.x * 3.2 + row * 5.7, (uv.y + warp) * 26.0))
    + 0.4 * vnoise(vec2(uv.x * 8.0 + row * 2.1, (uv.y + warp) * 58.0));
  float gr = clamp(p_grain, 0.25, 2.2);
  float grain = clamp(0.5 + (fibre - 0.72) * 1.1 * gr, 0.0, 1.0);
  float plank = 0.84 + 0.16 * sin(row * 2.7 + 0.6);
  float knotRing = fillw(abs(knotDist - 0.10) - 0.022, 0.14) * floorCov;

  vec3 wood = c1 * plank * (0.70 + 0.36 * grain);
  wood = mix(wood, c0 * plank, smoothstep(0.40, 0.92, grain) * 0.64);
  wood = mix(wood, c2 * 0.95, clamp(knotRing * 0.82, 0.0, 0.82));

  // Dusty glint hugging each open gap lip, and a darker chamfer dropping into the gap.
  float lip = exp(-max(dGap, 0.0) / max(0.020, gapW * 0.80));
  wood = mix(wood, c2, lip * 0.58);
  wood = mix(wood, c0, lip * lip * 0.42);
  wood *= 1.0 - 0.30 * exp(-max(dGap, 0.0) / 0.018);

  // Outer edge bevel of the board patch.
  float bevel = smoothstep(-0.035, 0.0, dFloor);
  wood = mix(wood, c1 * 0.52, bevel * 0.5);

  // Deep dark gap: a nearly black tint taken from the secondary and accent roles so recolouring reaches it.
  vec3 voidCol = c1 * 0.085 + c2 * 0.055;
  vec3 col = mix(wood, voidCol, clamp(gapCov, 0.0, 1.0));

  float a = floorCov * guard;
  if (EDGE > 0.2) return vec4(col, a);
  return vec4(inked(col, dFloor), a);
}`,
});
