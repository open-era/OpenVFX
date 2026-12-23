// Custom WGSL-portable shapes for tech.call-stack-tower ("Call Stack Tower"):
// 1) callStackBase: isometric dark emitter pedestal grounding the tower
// 2) stackGlassPanes: vertical stack of translucent isometric glass call-frame panes with top-edge light hairlines
// 3) activeFrameRim: luminous call-pointer highlight bracket hovering on the active top frame
// All animated terms read integer harmonics of TAU * U so every 2 s sustained cycle is 100% seamless.
import { defineShape } from '../core/define.ts';

const ISO_DIAMOND_GLSL = `
// Smooth signed distance to a rounded isometric diamond centred at origin with half-width rx, half-height ry.
float sdIsoDiamond(vec2 p, float rx, float ry, float rad) {
  vec2 q = abs(p);
  // Distance to the four diamond sides scaled into Euclidean uv units.
  float k = sqrt(rx * rx + ry * ry);
  float dEdge = (q.x * ry + q.y * rx - rx * ry) / max(k, 1e-4);
  // Subtle corner rounding so isometric glass slabs have crisp bevelled tips.
  float dBox = max(q.x - rx, q.y - ry);
  return max(dEdge, dBox) - rad;
}

vec4 stackOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
`;

/**
 * Isometric dark-tinted emitter plinth at the foot of the call stack tower.
 * c0 is the deep pedestal body (secondary), c1 the socket core & projection rim (primary),
 * and c2 the corner anchor pins (accent).
 */
export const callStackBase = defineShape({
  name: 'call-stack-base',
  about:
    'An isometric dark emitter plinth grounding the call stack tower: ' +
    'c0 bevelled base body, c1 lit inner socket ring, c2 corner anchor pins.',
  params: {
    /** Horizontal half-width of the diamond pedestal inside the quad (keep <= 0.68 for quad margin). */
    rx: 0.64,
    /** Vertical half-height of the isometric pedestal diamond. */
    ry: 0.34,
    /** Pulse cycles per 2 s period (rounded integer, 1..4). */
    pulses: 2,
    /** Constant per-play phase (0..1). */
    phase: 0,
    /** 1 for opaque flat-theme rendering, 0 for soft-lit rendering. */
    solid: 0,
  },
  glsl:
    ISO_DIAMOND_GLSL +
    `
vec4 shape(vec2 uv) {
  const float TAU = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float rx = clamp(p_rx, 0.25, 0.72);
  float ry = clamp(p_ry, 0.14, 0.44);
  float c = max(1.0, floor(p_pulses + 0.5));
  float breath = 0.5 + 0.5 * sin(U * c * TAU + p_phase * TAU);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Lower plinth skirt + raised upper emitter face for 3D bevel depth.
  float dLower = sdIsoDiamond(uv - vec2(0.0, -0.07), rx * 1.02, ry * 1.02, 0.025);
  float dUpper = sdIsoDiamond(uv - vec2(0.0, 0.03), rx * 0.90, ry * 0.88, 0.022);
  float d = min(dLower, dUpper);
  float a = fill(d);

  // Inner luminous call-stack emitter socket diamond.
  float dSocket = sdIsoDiamond(uv - vec2(0.0, 0.03), rx * 0.56, ry * 0.54, 0.015);
  float rimW = min(0.06, max(0.028, 1.1 * px));
  float socketRim = 1.0 - smoothstep(0.0, rimW, abs(dSocket));
  float upperMask = 1.0 - smoothstep(-0.01, 0.02, dUpper);

  // Corner anchor indicator pins and subtle outer accent trim at the left/right/front tips.
  float pL = length(uv - vec2(-rx * 0.76, 0.03)) - 0.062;
  float pR = length(uv - vec2(rx * 0.76, 0.03)) - 0.062;
  float pF = length(uv - vec2(0.0, 0.03 - ry * 0.72)) - 0.056;
  float pinMask = 1.0 - smoothstep(-0.008, max(0.018, px), min(min(pL, pR), pF));
  float outerTrim = (1.0 - smoothstep(0.0, max(0.025, 1.1 * px), abs(dUpper))) * smoothstep(-ry * 0.2, ry * 0.6, -uv.y);

  // Shade lower bevel deeper in c0 (secondary), upper deck subtly lit toward c1 (primary),
  // with crisp c2 (accent) emitter socket ring, corner anchor pins, and front trim.
  float side = smoothstep(-rx * 0.6, rx * 0.7, uv.x);
  vec3 colRgb = mix(c0, c1, 0.16 + 0.28 * upperMask * (1.0 - 0.45 * side));
  colRgb = mix(colRgb, c2, clamp(socketRim * (0.78 + 0.20 * breath) + pinMask * 0.96 + outerTrim * 0.65, 0.0, 0.96));

  vec4 outCol = vec4(inked(colRgb, d), a);
  if (S < 0.5) {
    float g = EDGE * (0.24 + 0.26 * breath) * halo(max(d, 0.0), 0.13);
    outCol = stackOver(outCol, vec4(mix(c1, c2, 0.35), g));
  }
  return outCol;
}`,
});

/**
 * Vertical tower of translucent isometric glass call-frame panes rising from the base.
 * Iterates bottom-to-top (up to 8 panes) so lower panes visibly show through upper translucent panes.
 * c0 is the glass body tint (primary), c1 the deeper pane bevel/depth tint (secondary),
 * and c2 the crisp hairline of light tracing each pane's top edge (core).
 */
export const stackGlassPanes = defineShape({
  name: 'stack-glass-panes',
  about:
    'A vertical tower of translucent isometric glass panes stacked with vertical spacing: ' +
    'c0 glass tint, c1 bevel depth, c2 top-edge hairline of light. Lower panes show through upper ones.',
  params: {
    /** Number of glass call-frame panes (3..8, rounded integer). */
    frames: 5,
    /** Glass pane optical density (0.2..0.95). Lower values show lower panes more clearly. */
    opacity: 0.55,
    /** Vertical spacing between panes in uv units. */
    spacing: 0.22,
    /** Horizontal half-width of each diamond pane in uv units (keep <= 0.74 for quad headroom). */
    rx: 0.64,
    /** Vertical half-height of each isometric diamond pane in uv units. */
    ry: 0.20,
    /** Hairline of light strength along each pane's top/rim edge (0.4..2). */
    hairline: 1,
    /** Upward call-trace light pulse cycles per period (1..4, rounded integer). */
    pulses: 2,
    /** Stack build/unwind progress (0..1): pushes panes up on open and pops top-down on stop. */
    progress: 1,
    /** Constant per-play phase (0..1). */
    phase: 0,
    /** 1 for reduced-motion calm breathing. */
    calm: 0,
    /** 1 for flat-theme crisp opaque glass frames (no translucent dither), 0 for soft translucent glass. */
    solid: 0,
    /** Single-pane mode: draw only this pane index at the quad centre (-1 draws the whole stack). */
    only: -1,
  },
  glsl:
    ISO_DIAMOND_GLSL +
    `
vec4 shape(vec2 uv) {
  const float TAU = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float N = clamp(floor(p_frames + 0.5), 3.0, 8.0);
  float prog = clamp(p_progress, 0.0, 1.0);
  if (prog <= 0.02) return vec4(0.0);
  float solo = step(-0.5, p_only);

  float rx = clamp(p_rx, 0.28, 0.74);
  float ry = clamp(p_ry, 0.08, 0.28);
  float op = clamp(p_opacity, 0.15, 0.96);
  float hl = clamp(p_hairline, 0.3, 2.2);
  float pulses = max(1.0, floor(p_pulses + 0.5));
  float calm = clamp(p_calm, 0.0, 1.0);
  // Single-pane mode draws into a tight card: the virtual pane coordinates are mapped so the diamond fills
  // 0.80 of the half-width and 0.50 of the half-height, while each virtual unit keeps the stack card's world scale.
  vec2 quv = mix(uv, vec2(uv.x * (rx / 0.80), uv.y * (ry / 0.50)), solo);
  float px = max(PIXEL * mix(1.0, ry / 0.50, solo), 0.7071 * length(fwidth(quv)));

  // Bottom pane sits near uv.y = -0.78 + ry so the whole tower sits comfortably inside [-0.84, +0.84].
  float yStart = -0.80 + ry;
  float tracePos = fract(U * pulses + p_phase) * (N + 1.2) - 0.6;

  vec4 acc = vec4(0.0);

  // Composite bottom-to-top (bounded 8 steps, WGSL-portable, no break/continue for clean GPU derivatives)
  // so lower panes visibly show through upper ones.
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    // Sequential push-in / top-down unwind reveal per pane, gated branchlessly.
    float reveal = clamp(prog * N - fi, 0.0, 1.0);
    float keep = mix(1.0, 1.0 - step(0.5, abs(fi - p_only)), solo);
    float paneOn = step(fi, N - 0.5) * step(0.02, reveal) * keep;

    float hFrac = clamp(fi / max(N - 1.0, 1.0), 0.0, 1.0);
    // Gentle floating breath synced cleanly to U (zero discontinuity across periods).
    float bobAmp = mix(0.022, 0.006, calm);
    float bob = sin(U * TAU + fi * 0.85 + p_phase * TAU) * bobAmp;
    float slide = (1.0 - reveal) * 0.14;
    float cy = yStart + fi * p_spacing + bob + slide;

    // Subtle taper: upper panes are very slightly sleeker so nested stack depth reads immediately.
    float scale = (1.0 - 0.09 * hFrac) * (0.72 + 0.28 * reveal);
    float prx = rx * scale;
    float pry = ry * scale;

    vec2 p = quv - vec2(0.0, mix(cy, 0.0, solo));
    // Thin physical glass slab thickness (front bevel lip slightly below top face).
    float dTop = sdIsoDiamond(p, prx, pry, 0.016);
    float dSlab = sdIsoDiamond(p + vec2(0.0, 0.028), prx, pry, 0.016);
    float dPane = min(dTop, dSlab);

    float paneFill = fillw(dPane, max(pry * 2.4, 0.10));
    float topFill = fillw(dTop, max(pry * 2.4, 0.10));

    // Upward call-trace wave illuminating each pane as execution pulses up the stack.
    float wave = mix(exp(-pow(abs((fi - tracePos) * 1.4), 2.0)), 0.35 + 0.25 * sin(U * TAU + fi), calm);
    float isTop = step(N - 1.5, fi);

    // Subtle diagonal glass specular reflection sweep across the pane face.
    float sheenCoord = (p.x / max(prx, 0.01)) * 0.7 + (p.y / max(pry, 0.01)) * 0.45;
    float sheen = exp(-pow(abs((sheenCoord - (-0.25 + 0.35 * sin(U * TAU + fi * 0.5))) * 3.2), 2.0));

    // Hairline of light along the top/upper edge of each glass pane (strongest along upper-front bevel).
    float rimW = min(0.055, max(0.016 * (0.7 + 0.45 * hl), 1.05 * px));
    float rimLine = (1.0 - smoothstep(0.0, rimW, abs(dTop))) * (0.55 + 0.45 * smoothstep(-pry * 0.6, pry * 0.55, p.y));
    // Crisp lower glass thickness bevel in c1 (secondary).
    float bevelMask = clamp(paneFill - topFill, 0.0, 1.0);

    // Colour gradient across stack height: deeper secondary lower frames -> brighter primary upper frames.
    vec3 glassCol = mix(c1, c0, clamp(0.32 + 0.58 * hFrac + 0.16 * sheen, 0.0, 0.96));
    glassCol = mix(glassCol, c1, bevelMask * 0.72);
    // Hairline of light in c2 (core), brightened clearly by the upward call-trace wave & top-frame highlight.
    float hiAmt = clamp(rimLine * (0.55 + 0.34 * hl + 0.42 * wave + 0.25 * isTop) + sheen * 0.22 + wave * 0.24, 0.0, 0.98);
    glassCol = mix(glassCol, c2, hiAmt);

    if (S < 0.5) {
      // Soft themes: true translucent glass body (scaled by frameOpacity) + opaque bright hairline edge!
      float bodyAlpha = topFill * (0.14 + 0.62 * op) * (0.82 + 0.32 * wave);
      float edgeAlpha = max(bevelMask * (0.45 + 0.45 * op), rimLine * clamp(0.68 + 0.35 * hl, 0.0, 1.0));
      float paneA = clamp(max(bodyAlpha, edgeAlpha), 0.0, 1.0) * reveal * paneOn;
      float haloA = EDGE * (0.16 + 0.30 * wave + 0.12 * isTop) * hl * halo(max(dTop, 0.0), 0.07) * reveal * paneOn;
      vec4 layer = vec4(glassCol, paneA);
      layer = stackOver(layer, vec4(mix(c0, c2, 0.55), haloA));
      acc = stackOver(layer, acc);
    } else {
      // Flat themes (toon & pixel): zero translucent dither! frameOpacity controls how wide the opaque
      // glass frame border fills inward (low opacity = open window frames showing lower panes right through!).
      float holeScale = clamp(1.0 - (op - 0.15) * 1.15, 0.0, 0.80);
      float dHole = sdIsoDiamond(p, prx * holeScale, pry * holeScale, 0.008);
      // When op is high (>0.82), hole disappears for solid frosted panes; lower op opens a clean glass window.
      float frameMask = holeScale > 0.10 ? paneFill * (1.0 - fillw(dHole, max(pry * 1.8, 0.08))) : paneFill;
      float flatA = clamp(max(frameMask, rimLine * paneFill), 0.0, 1.0) * step(0.18, reveal) * paneOn;
      float inkD = dPane * max(1.0, 0.08 / max(pry * (1.0 - holeScale), 0.03));
      vec4 flatLayer = vec4(inked(glassCol, inkD), flatA);
      acc = stackOver(flatLayer, acc);
    }
  }

  return acc;
}`,
});

/**
 * Luminous active-frame spotlight rim & corner pointer chevrons hovering on the top call frame.
 * c0 is the bold active call accent (accent), c1 the hot core edge (core), c2 the frame tint (primary).
 */
export const activeFrameRim = defineShape({
  name: 'active-frame-rim',
  about:
    'A bright isometric highlight rim and corner call-pointer brackets framing the topmost active call pane: ' +
    'c0 active accent rim, c1 hot core glint, c2 secondary glow tint.',
  params: {
    /** Horizontal half-width of the active rim diamond inside the quad (keep <= 0.72). */
    rx: 0.64,
    /** Vertical half-height of the active rim diamond. */
    ry: 0.24,
    /** Hairline & bracket thickness multiplier (0.4..2). */
    hairline: 1,
    /** Pulse cycles per 2 s period (rounded integer, 1..4). */
    pulses: 2,
    /** Constant per-play phase (0..1). */
    phase: 0,
    /** 1 for opaque flat-theme rendering, 0 for soft-lit rendering. */
    solid: 0,
  },
  glsl:
    ISO_DIAMOND_GLSL +
    `
vec4 shape(vec2 uv) {
  const float TAU = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float rx = clamp(p_rx, 0.25, 0.72);
  float ry = clamp(p_ry, 0.10, 0.34);
  float hl = clamp(p_hairline, 0.35, 2.1);
  float c = max(1.0, floor(p_pulses + 0.5));
  float pulse = 0.55 + 0.45 * sin(U * c * TAU + p_phase * TAU);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Crisp hollow isometric halo rim around the topmost call frame.
  float dOuter = sdIsoDiamond(uv, rx, ry, 0.016);
  float bandW = min(0.105, max(0.038 * (0.75 + 0.45 * hl), 1.35 * px));
  float dRim = abs(dOuter) - bandW * 0.5;

  // Left and right pointer chevron bars marking the currently executing frame pointer.
  vec2 qL = abs(uv - vec2(-rx - 0.10, 0.0)) - vec2(0.072, 0.044 * (0.82 + 0.25 * hl));
  float dL = length(max(qL, 0.0)) + min(max(qL.x, qL.y), 0.0) - 0.012;
  vec2 qR = abs(uv - vec2(rx + 0.10, 0.0)) - vec2(0.072, 0.044 * (0.82 + 0.25 * hl));
  float dR = length(max(qR, 0.0)) + min(max(qR.x, qR.y), 0.0) - 0.012;
  float d = min(dRim, min(dL, dR));

  float a = fillw(d, max(bandW * 2.2, 0.08));
  float bracketMask = 1.0 - smoothstep(-0.01, 0.02, min(dL, dR));

  // Travelling highlight spark sweeping around the top frame perimeter while keeping c0 (accent) strong.
  float ang = atan(uv.y / max(ry, 0.01), uv.x / max(rx, 0.01));
  float sweep = pow(0.5 + 0.5 * cos(ang - U * c * TAU + p_phase * TAU), 6.0);

  vec3 colRgb = mix(c0, c1, clamp(0.14 + 0.38 * sweep + 0.16 * bracketMask * pulse, 0.0, 0.85));
  float inkD = d * max(1.0, 0.12 / max(bandW, 0.025));
  vec4 outCol = vec4(inked(colRgb, inkD), a);

  if (S < 0.5) {
    float g = EDGE * (0.35 + 0.35 * pulse) * halo(max(d, 0.0), 0.13);
    outCol = stackOver(outCol, vec4(mix(c0, c1, 0.45), g));
  }
  return outCol;
}`,
});
