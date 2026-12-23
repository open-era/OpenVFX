// Custom WGSL-portable fragment shapes for tech.draw-call-batch-merge:
//   - batchConveyor: upper-left angled feed chute lip + horizontal industrial roller conveyor belt
//     with moving tread chevrons, rotating rollers, and a crowding queue load bar along the side rail.
//   - batchMergeFlash: glowing weld bracket & horizontal seam-dissolve sweep locking over the crowded belt.
//
// All colours come strictly from c0, c1, c2 and inked(). Zero loops > 8 steps; 100% WGSL-portable.
import { defineShape } from '../core/define.ts';

const BATCH_HELPERS = `
float batchBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + vec2(r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 batchOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
`;

/** Upper-left angled feed chute and lower horizontal roller conveyor belt with animated rollers and load bar. */
export const batchConveyor = defineShape({
  name: 'batch-conveyor',
  about:
    'An upper-left angled warehouse feed chute above a horizontal roller conveyor belt with moving tread ticks and queue gauge: ' +
    'c0 steel chassis and rollers, c1 moving tread chevrons and load bar, c2 metallic rail highlight.',
  params: {
    /** Conveyor belt travel phase 0..4 (animates rollers and tread chevrons). */
    scroll: 0,
    /** Crowding progress 0..1 illuminating the side rail queue gauge from left to right. */
    crowd: 0,
    /** Overall scale/reveal factor 0..1 (kept solid in flat themes; shape closes via size). */
    solid: 0,
  },
  thin: '',
  glsl: `${BATCH_HELPERS}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float crowd = clamp(p_crowd, 0.0, 1.0);
  // Generous 1.16x padding inside quad so soft halos and ink outlines never touch border
  vec2 p = uv * 1.16;

  // 1. Lower horizontal conveyor belt bed (y ~ -0.60..-0.22, x ~ -0.88..0.88)
  vec2 beltCenter = vec2(0.0, -0.41);
  float dBelt = batchBox(p - beltCenter, vec2(0.88, 0.185), 0.105);
  // Right-end bumper stop block so crowded crates visibly stack up against it
  float dStop = batchBox(p - vec2(0.84, -0.15), vec2(0.072, 0.175), 0.028);

  // 2. Upper-left slanted feed chute lip (x ~ -0.88..-0.34, y ~ 0.34..0.60)
  vec2 chuteLocal = rot2(0.22) * (p - vec2(-0.62, 0.46));
  float dChute = batchBox(chuteLocal, vec2(0.30, 0.11), 0.036);
  // Short support strut anchoring the upper chute rail
  float dStrut = batchBox(p - vec2(-0.79, 0.04), vec2(0.056, 0.35), 0.020);

  float dAll = min(min(dBelt, dStop), min(dChute, dStrut)) / 1.16;

  // Support strut behind belt & chute
  float strutMask = fill(dStrut / 1.16);
  vec3 strutCol = mix(c0 * 0.62, c1 * 0.55, 0.25);
  vec4 col = vec4(strutCol, strutMask * mix(0.90, 1.0, S));

  // Right bumper stop block (c0 chassis with bright c1/c2 impact face on left side)
  float stopMask = fill(dStop / 1.16);
  float stopFace = (1.0 - smoothstep(0.77, 0.82, p.x));
  vec3 stopCol = mix(c0 * 0.85, mix(c1, c2, 0.45), stopFace * (0.45 + 0.55 * crowd));
  col = batchOver(vec4(stopCol, stopMask * mix(0.95, 1.0, S)), col);

  // Lower horizontal conveyor belt
  float beltMask = fill(dBelt / 1.16);
  float beltTopRim = smoothstep(-0.32, -0.25, p.y);
  float beltBotRim = (1.0 - smoothstep(-0.57, -0.50, p.y));
  vec3 beltCol = mix(c0, c2, 0.42 * beltTopRim);
  beltCol = mix(beltCol, c0 * 0.58, 0.55 * beltBotRim);

  // Moving tread chevrons along upper belt edge (O(1) tiling)
  float treadBand = step(-0.33, p.y) * step(p.y, -0.255) * step(abs(p.x), 0.80);
  float treadCell = fract((p.x - p_scroll * 0.35) * 6.5);
  float treadTick = (1.0 - smoothstep(0.20, 0.32, abs(treadCell - 0.5))) * treadBand;
  beltCol = mix(beltCol, mix(c1, c2, 0.45), treadTick * 0.82);

  // Repeating rotating roller drums along the center of the conveyor housing (O(1) tiled circles)
  float rollerSpan = step(abs(p.x), 0.78);
  float rx = (fract(p.x * 4.5 + 0.5) - 0.5) / 4.5;
  vec2 rp = vec2(rx, p.y + 0.435);
  float dRoller = (length(rp) - 0.064) / 1.16;
  float rollerMask = fillw(dRoller, 0.25) * rollerSpan * beltMask;
  // Rotating spoke glint inside each roller hub
  vec2 spokeP = rot2(-p_scroll * 3.8) * rp;
  float dSpoke = (abs(spokeP.y) - max(0.012, 0.75 * PIXEL)) / 1.16;
  float spokeMask = fillw(max(dSpoke, length(rp) - 0.052), 0.2) * rollerMask;
  vec3 rollerCol = mix(c0 * 0.65, c1, 0.52 + 0.45 * spokeMask);
  rollerCol = mix(rollerCol, c2, spokeMask * 0.75);
  beltCol = mix(beltCol, rollerCol, rollerMask);

  // Crowding queue load gauge strip along bottom rail filling left-to-right with p_crowd
  float gaugeBand = step(-0.545, p.y) * step(p.y, -0.505) * step(-0.78, p.x) * step(p.x, 0.78);
  float gaugeFill = step(p.x, mix(-0.78, 0.78, crowd));
  vec3 gaugeCol = mix(c0 * 0.45, mix(c1, c2, 0.35), gaugeFill);
  beltCol = mix(beltCol, gaugeCol, gaugeBand * 0.92);

  col = batchOver(vec4(beltCol, beltMask * mix(0.95, 1.0, S)), col);

  // Upper-left slanted feed chute lip
  float chuteMask = fill(dChute / 1.16);
  float chuteTop = smoothstep(0.01, 0.085, chuteLocal.y);
  float chuteChev = (1.0 - smoothstep(0.20, 0.32, abs(fract((chuteLocal.x - p_scroll * 0.45) * 7.0) - 0.5))) * step(abs(chuteLocal.x), 0.24) * step(0.0, chuteLocal.y);
  vec3 chuteCol = mix(c0 * 0.85, c2, 0.45 * chuteTop);
  chuteCol = mix(chuteCol, c1, chuteChev * 0.78);
  // Bright drop lip beacon at the right tip of the feed chute
  float lipGlow = smoothstep(0.18, 0.28, chuteLocal.x) * chuteMask;
  chuteCol = mix(chuteCol, c2, lipGlow * 0.58);
  col = batchOver(vec4(chuteCol, chuteMask * mix(0.96, 1.0, S)), col);

  // Soft outer rim glow in soft themes
  float outerHalo = (1.0 - S) * EDGE * 0.38 * halo(max(dAll, 0.0), 0.13);
  if (col.a < 0.01 && outerHalo > 0.005) {
    col = vec4(c0, outerHalo);
  } else {
    col.a = max(col.a, outerHalo);
  }

  return vec4(inked(col.rgb, dAll), col.a);
}`,
});

/** Batch-merge weld bracket & horizontal seam-dissolve sweep locking over the crowded crate line. */
export const batchMergeFlash = defineShape({
  name: 'batch-merge-flash',
  about:
    'A glowing rectangular batch-merge frame and horizontal weld sweep that locks over crowded crates: ' +
    'c0 outer bracket frame, c1 hot inner weld sweep and core seam dissolve, c2 corner lock accents.',
  params: {
    /** Horizontal weld sweep progress 0..1 across the batch bar. */
    sweep: 0.5,
    /** Strength/thickness multiplier 0..1.8 (shrinks cleanly to 0 at exit). */
    weight: 1,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
  },
  thin: '',
  glsl: `${BATCH_HELPERS}
vec4 shape(vec2 uv) {
  float wt = clamp(p_weight, 0.0, 2.0);
  if (wt < 0.025) return vec4(0.0);

  float S = clamp(p_solid, 0.0, 1.0);
  float sw = clamp(p_sweep, 0.0, 1.0);
  vec2 p = uv * 1.18;

  // Elongated unified batch block silhouette hugging the packed crate row
  float halfW = 0.84;
  float halfH = 0.26 * clamp(0.7 + 0.3 * wt, 0.5, 1.25);
  float dBox = batchBox(p, vec2(halfW, halfH), 0.075);
  float boxMask = fill(dBox / 1.18);

  // Crisp glowing outer weld frame (band around dBox = 0)
  float frameW = max(0.042 * min(wt, 1.25), 0.85 * PIXEL);
  float dFrame = (abs(dBox + frameW * 0.45) - frameW * 0.55) / 1.18;
  float frameMask = fillw(dFrame, 0.28);

  // Corner lock brackets in c2 emphasising the merged batch
  float cornerMask = step(0.56, abs(p.x)) * frameMask;

  // Horizontal bright seam-dissolve sweep scanning left-to-right across the merged block
  float sweepX = mix(-0.95, 0.95, sw);
  float sweepDist = abs(p.x - sweepX);
  float sweepBand = (1.0 - smoothstep(0.0, 0.22, sweepDist)) * boxMask;
  float sweepEdge = (1.0 - smoothstep(0.0, 0.055, sweepDist)) * boxMask;
  float sweepA = mix(sweepBand * 0.82, step(0.45, sweepBand) * 0.88, S);

  // Soft interior batch merge fill (solid thin band in flat themes, luminous fill in soft themes)
  float innerFill = boxMask * mix(0.42 * min(wt, 1.3), 0.0, S);
  float outerHalo = (1.0 - S) * EDGE * 0.55 * halo(max(dBox / 1.18, 0.0), 0.14) * min(wt, 1.3);

  float a = max(max(frameMask, sweepA), max(innerFill, outerHalo));
  if (a < 0.002) return vec4(0.0);

  // Frame in c0/c1, horizontal weld sweep in bright c1 (accent) with crisp c2 hairline glint
  vec3 rgb = mix(c0, c1, cornerMask * 0.85);
  rgb = mix(rgb, mix(c0, c1, 0.78), clamp(sweepA * 0.92, 0.0, 1.0));
  rgb = mix(rgb, c2, clamp(sweepEdge * mix(0.85, 0.55, S) + (1.0 - S) * 0.30 * frameMask, 0.0, 1.0));
  float inkD = dFrame * max(1.0, 0.075 / max(frameW, 1e-4));
  return vec4(inked(rgb, inkD), a);
}`,
});
