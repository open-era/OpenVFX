// Shapes for earth.sand-pour-figure: a sculpted standing desert sand-bodied figure whose shoulders and draped arms
// pour silky curtains of fine grains down into climbing, spreading twin dune heaps at its feet.
//
// All animation reads U (0..1) with integer cycle counts (never T or SEED), so sustained cycles wrap with zero seam.
import { defineShape } from '../core/define.ts';

/** Shared world-space layout and motion parameters read by all three sand-pour shapes. */
const SAND = {
  /** Quad half-width in world units. */
  hx: 2.35,
  /** Quad half-height in world units. */
  hy: 2.55,
  /** Standing figure height from foot dune to hooded crown in world units. */
  figH: 2.05,
  /** Half-width across the figure's shoulders and draped arms in world units. */
  span: 0.85,
  /** Half-width of the accumulating sand dune at the figure's feet. */
  heapW: 1.65,
  /** Pour volume and slip-speed factor (0.35..1.9). */
  spill: 1.0,
  /** Grain and slip-bead visual scale (0.55..1.75). */
  grain: 1.0,
  /** Sideways desert crosswind pull (-0.9..0.9). */
  gust: 0.25,
  /** Raking sunlight sheen gain (0.3..1.8). */
  sheen: 1.0,
  /** 1 for flat themes (fx.look.solid > 0); 0 for soft-light themes. */
  solid: 0,
  /** 1 in calm reduced-motion mode; 0 for full motion. */
  calm: 0,
  /** Per-play phase offset in 0..1. */
  phase: 0,
};

// Shared SDF helpers and sand-figure landmark coordinates so body, pouring streams, and foot dune lock seamlessly.
const SAND_GLSL = `
const float TAU = 6.2831853;
float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float sandBaseY() {
  return -p_figH * 0.44;
}
float sandShoulderY() {
  return sandBaseY() + p_figH * 0.72;
}
float sandElbowY() {
  return sandBaseY() + p_figH * 0.36;
}
// Smoothly curving stream centreline slipping over shoulder -> outer arm -> foot heap, bent by desert crosswind p_gust.
float streamCenterX(float side, float y) {
  float yTop = sandShoulderY() + p_figH * 0.04;
  float yBot = sandBaseY() - 0.06;
  float t = clamp((yTop - y) / max(yTop - yBot, 0.25), 0.0, 1.0);
  // Start tucked high on the sloping shoulder, hug the draped outer arm, then drop with wind bend into the foot heap.
  float armCurve = side * p_span * (0.58 + 0.46 * smoothstep(0.0, 0.46, t));
  float windBend = p_gust * 0.72 * pow(t, 1.45);
  return armCurve + windBend;
}`;

export const sandFigureBody = defineShape({
  name: 'sand-figure-body',
  about:
    'Sculpted standing desert sand-bodied figure with hooded crown, narrow waist, broad sloping shoulders, and draped spilling arms: ' +
    'c0 warm sand body, c1 deep shaded ochre cloak & cowl folds, c2 sun-caught shoulder rim.',
  params: {
    ...SAND,
    /** Thinning handle for flat themes. */
    width: 0.08,
  },
  thin: 'width',
  glsl: `${SAND_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  vec2 w = uv * vec2(p_hx, p_hy);

  float y0 = sandBaseY();
  float ySh = sandShoulderY();
  float yEl = sandElbowY();
  float yNeck = y0 + p_figH * 0.80;
  float yHead = y0 + p_figH * 0.92;

  // Gentle wind-leaning desert poise & calm breathing sway (integer cycle on U for seamless loop).
  float sway = p_calm > 0.5 ? 0.0 : sin((U + p_phase) * TAU) * 0.028 * p_span;
  vec2 p = vec2(w.x - sway * smoothstep(y0, yHead, w.y) - p_gust * 0.07 * smoothstep(y0, yHead, w.y), w.y);

  // Sculpted standing desert sentinel: distinct hooded head, graceful neck, heroic sloping shoulders,
  // tapering waist flaring into a sand-draped cloak, and long draped arms angled outward.
  float rHead = p_figH * 0.125;
  float dHead = length(p - vec2(0.0, yHead)) - rHead;
  float dCrown = length((p - vec2(0.0, yHead + rHead * 0.28)) * vec2(1.18, 0.9)) - rHead * 0.92;
  float dNeck = sdSeg(p, vec2(0.0, ySh), vec2(0.0, yNeck)) - p_span * 0.19;

  // Hourglass-sculpted cloak torso: broad chest -> tapered waist -> flaring sand hem resting in the dune.
  float hT = clamp((p.y - y0) / max(ySh - y0, 0.2), 0.0, 1.0);
  float waistPinch = 1.0 - 0.34 * sin(hT * 3.14159);
  float torsoHalf = p_span * mix(0.54, 0.44, hT) * waistPinch;
  float dTorso = sdSeg(p, vec2(0.0, y0 + 0.04), vec2(0.0, ySh - 0.02)) - torsoHalf;

  // Broad sloping mantle shoulders and draped outer arms spilling sand off their outer surfaces.
  vec2 shL = vec2(-p_span * 0.68, ySh);
  vec2 shR = vec2( p_span * 0.68, ySh);
  vec2 elL = vec2(-p_span * 0.98, yEl);
  vec2 elR = vec2( p_span * 0.98, yEl);
  float armR = p_figH * 0.088;
  float dShBar = sdSeg(p, shL, shR) - p_figH * 0.098;
  float dArmL = sdSeg(p, shL, elL) - armR;
  float dArmR = sdSeg(p, shR, elR) - armR;

  float dBody = smin(dTorso, dShBar, 0.13);
  dBody = smin(dBody, min(dArmL, dArmR), 0.11);
  dBody = smin(dBody, dNeck, 0.08);
  dBody = smin(dBody, min(dHead, dCrown), 0.07);
  // Seat cleanly into the foot dune apron.
  dBody = max(dBody, y0 - 0.06 - p.y);

  float dUv = dBody / max(p_hy, 0.1);
  float edgeGuard = (1.0 - smoothstep(0.84, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.84, 0.98, abs(uv.y)));
  float bodyA = fillw(dUv, 0.26) * edgeGuard;

  // Cascading fine grain strata slipping downward over the hood, shoulders, and cloak folds.
  float flow = p_calm > 0.5 ? 0.0 : U * floor(clamp(p_spill * 2.0, 1.0, 4.0) + 0.5) + p_phase;
  float grainScale = clamp(1.0 / max(p_grain, 0.45), 0.5, 2.0);
  float strata = 0.5 + 0.5 * sin((p.y * 10.5 * grainScale + flow * TAU) + sin(p.x * 7.5) * 0.85);
  float strataS = mix(strata, step(0.55, strata), S * 0.8);

  // Rich shaded desert cloak fold (c1 = secondary) on the shadowed right side & hooded face recess,
  // warm sunlit sand (c0 = primary) across the lit torso & crown, bright raking shoulder rim (c2 = accent).
  float shadowSide = smoothstep(-0.18 * p_span, 0.52 * p_span, p.x);
  float hoodShadow = (1.0 - smoothstep(rHead * 0.28, rHead * 0.85, length(p - vec2(0.0, yHead - rHead * 0.15)))) * 0.65;
  float drapeShade = clamp(shadowSide * 0.72 + hoodShadow + (1.0 - hT) * 0.22, 0.0, 1.0);
  float drapeS = mix(drapeShade, step(0.52, drapeShade), S * 0.78);

  float rim = smoothstep(-0.14, -0.01, dBody) * smoothstep(yEl - 0.12, yHead, p.y);
  float rimS = mix(rim, step(0.45, rim), S * 0.85);

  vec3 col = mix(c0, c1, clamp(drapeS * 0.82, 0.0, 0.86));
  col = mix(col, c0, strataS * 0.22);
  col = mix(col, c2, rimS * clamp(0.48 + 0.34 * p_sheen, 0.3, 0.94));

  float on = step(mix(1e-4, 0.5 * px, S), p_width);
  return vec4(inked(col, dUv), bodyA * on);
}`,
});

export const sandArmStreams = defineShape({
  name: 'sand-arm-streams',
  about:
    'Twin continuous curtains of fine sand slipping over the shoulders and down both arms into the foot dune, bent by wind: ' +
    'c0 bright sun-caught stream core, c1 warm amber slip sheen, c2 outer sand veil.',
  params: {
    ...SAND,
    /** Thinning handle for flat themes. */
    width: 0.08,
  },
  thin: 'width',
  glsl: `${SAND_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  vec2 w = uv * vec2(p_hx, p_hy);

  float yTop = sandShoulderY() + p_figH * 0.04;
  float yBot = sandBaseY() - 0.04;
  float tDrop = clamp((yTop - w.y) / max(yTop - yBot, 0.25), 0.0, 1.0);
  float inY = smoothstep(yTop + 0.07, yTop - 0.05, w.y) * smoothstep(yBot - 0.12, yBot + 0.06, w.y);

  // Twin pouring stream centrelines flowing smoothly off both shoulders, hugging the arms, and bending with crosswind.
  float cxL = streamCenterX(-1.0, w.y);
  float cxR = streamCenterX( 1.0, w.y);
  float dL = abs(w.x - cxL);
  float dR = abs(w.x - cxR);
  float dMin = min(dL, dR);

  // Stream curtain fans gracefully wider toward the foot heap and scales cleanly with spillRate & grainSize.
  float spillW = clamp(0.70 + 0.48 * p_spill, 0.45, 1.5);
  float halfW = (0.095 + 0.095 * tDrop) * spillW * clamp(0.84 + 0.24 * p_grain, 0.68, 1.38);

  // Integer-speed tumbling grain ripples flowing downward along both pours so loops wrap seamlessly.
  float spd = floor(clamp(p_spill * 3.0, 1.0, 6.0) + 0.5);
  float phase = p_calm > 0.5 ? 0.0 : U * spd + p_phase;
  float freq = 10.0 / clamp(p_grain, 0.55, 1.75);
  float waveA = 0.5 + 0.5 * sin(w.y * freq + phase * TAU + (dL < dR ? 0.0 : 2.1));
  float waveB = 0.5 + 0.5 * sin(w.y * freq * 1.75 + phase * TAU * 2.0 + 1.4);
  float bead = clamp(0.42 + 0.58 * (waveA * 0.62 + waveB * 0.38), 0.0, 1.0);

  float wMod = halfW * (0.76 + 0.36 * bead);
  float dStream = dMin - wMod;
  float dUv = dStream / max(p_hx, 0.1);

  float edgeGuard = (1.0 - smoothstep(0.80, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.80, 0.98, abs(uv.y)));
  float streamFill = fillw(dUv, 0.28) * inY;
  // Soft sunlit sand mist halo hugging the falling streams on non-solid themes.
  float streamHalo = (1.0 - S) * halo(max(dStream, 0.0), 0.22 * spillW) * inY * clamp(0.46 + 0.34 * p_sheen, 0.25, 1.05);

  float a = clamp(max(streamFill, streamHalo * 0.68), 0.0, 1.0) * edgeGuard;

  // Bright core down the heart of each stream, warm amber sheen on tumbling waves, c2 outer sand veil.
  float coreBand = 1.0 - smoothstep(0.0, max(wMod * 0.82, 0.02), dMin);
  float glint = clamp(coreBand * (0.55 + 0.45 * bead) * clamp(0.55 + 0.45 * p_sheen, 0.35, 1.25), 0.0, 1.0);
  float glintS = mix(glint, step(0.52, glint), S * 0.82);

  vec3 col = mix(c2, c1, clamp(0.48 + 0.45 * bead, 0.0, 1.0));
  col = mix(col, c0, glintS);

  float on = step(mix(1e-4, 0.5 * px, S), p_width);
  return vec4(inked(col, S > 0.5 ? dUv : -1.0), a * on);
}`,
});

export const sandFootDune = defineShape({
  name: 'sand-foot-dune',
  about:
    'Twin accumulating sand heaps at the figure feet that climb slowly and spread outward in wind-rippled cones: ' +
    'c0 shaded leeward dune slope, c1 sunlit sand apron, c2 bright stream-impact crest.',
  params: {
    ...SAND,
    /** Thinning handle for flat themes. */
    width: 0.08,
  },
  thin: 'width',
  glsl: `${SAND_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  vec2 w = uv * vec2(p_hx, p_hy);

  float y0 = sandBaseY();
  float hitL = streamCenterX(-1.0, y0);
  float hitR = streamCenterX( 1.0, y0);
  float midX = 0.5 * (hitL + hitR);

  // Noticeable slow climbing & outward-spreading dune pulse across the sustained cycle (integer cycle on U).
  float swell = p_calm > 0.5 ? 0.65 : 0.5 + 0.5 * sin((U + p_phase) * TAU);
  float minCatch = max(abs(hitL - midX), abs(hitR - midX)) + 0.42;
  float spread = max(p_heapW, minCatch) * (0.86 + 0.14 * swell);
  float peakH = (0.48 + 0.18 * clamp(p_spill, 0.35, 1.9)) * (0.82 + 0.18 * swell) * clamp(p_heapW / 1.65, 0.72, 1.40);

  // Twin overlapping sand cones centered where the two arm streams strike, linked by a grounded central dune ridge,
  // feathering smoothly down to the floor at the outer toes so there are never boxy clipped corners!
  float coneW = max(spread * 0.44, 0.36);
  float hL = peakH * exp(-pow(abs((w.x - hitL) / coneW), 2.0));
  float hR = peakH * exp(-pow(abs((w.x - hitR) / coneW), 2.0));
  float hBase = peakH * 0.52 * exp(-pow(abs((w.x - midX) / max(spread * 0.72, 0.50)), 2.0));
  float toeTaper = smoothstep(spread, spread * 0.58, abs(w.x - midX));

  float floorY = y0 - 0.30 - 0.04 * toeTaper;
  float crestY = floorY + (0.06 + max(max(hL, hR), hBase)) * toeTaper;

  float dTop = w.y - crestY;
  float dBot = floorY - w.y;
  float dSides = abs(w.x - midX) - spread;
  float dHeap = max(max(dTop, dBot), dSides);
  float dUv = dHeap / max(p_hy, 0.1);

  float edgeGuard = (1.0 - smoothstep(0.84, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.84, 0.98, abs(uv.y)));
  float heapA = fillw(dUv, 0.30) * edgeGuard;

  // Expanding sand-ripple rings radiating outward from each stream impact cone!
  float rL = abs(w.x - hitL);
  float rR = abs(w.x - hitR);
  float rMin = min(rL, rR);
  float ripPhase = p_calm > 0.5 ? 0.0 : U * 2.0 + p_phase;
  float rip = 0.5 + 0.5 * sin(rMin * 11.5 - ripPhase * TAU);
  float ripS = mix(rip, step(0.55, rip), S * 0.82);

  // Distinct shaded leeward base (c0 = secondary) vs sunlit upper dune face (c1 = primary) vs bright impact cones (c2 = core).
  float heightFrac = clamp((w.y - floorY) / max(crestY - floorY, 0.08), 0.0, 1.0);
  float leeShade = smoothstep(0.0, 0.72, (w.x - midX) / max(spread, 0.5) * 0.55 + (1.0 - heightFrac) * 0.85);
  float leeS = mix(leeShade, step(0.52, leeShade), S * 0.78);

  float impactGlow = exp(-pow(rMin / max(coneW * 0.44, 0.14), 2.0)) * smoothstep(0.32, 0.92, heightFrac);
  float impactS = mix(impactGlow, step(0.45, impactGlow), S * 0.8);

  vec3 col = mix(c1, c0, clamp(leeS * 0.86, 0.0, 0.9));
  col = mix(col, c1, ripS * 0.24 * heightFrac);
  col = mix(col, c2, impactS * clamp(0.58 + 0.36 * p_sheen, 0.38, 0.96));

  float on = step(mix(1e-4, 0.5 * px, S), p_width);
  return vec4(inked(col, dUv), heapA * on);
}`,
});
