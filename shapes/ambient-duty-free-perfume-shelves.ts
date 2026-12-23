// Custom shapes for ambient.duty-free-perfume-shelves: a tilted mirrored boutique glass display shelf,
// sliding multi-layer mirror reflections of tall invented perfume flacons (both behind and inverted under the glass),
// and a crisp row of architectural luxury glass perfume bottles with glowing elixir and faceted stoppers.
// Every shader reads U (0..1) and p_phase (from fx.rand) for seamless looping, uses only c0/c1/c2 for colour,
// keeps generous quad margins against clipping, and converts cleanly to WGSL.
import { defineShape } from '../core/define.ts';

const SHELF_GLSL = `
float perfumeBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
// Evaluate one of three distinct architectural invented perfume flacons sitting upright on y = 0.
vec3 perfumeFlacon(vec2 p, float idx) {
  float style = mod(idx, 3.0);
  float dBody;
  float bodyTop;
  float dCap;
  float neckY;
  if (style < 0.5) {
    // Tall slender Art-Deco column flacon with a wide flat metallic disc cap.
    dBody = perfumeBox(p - vec2(0.0, 0.19), vec2(0.070, 0.19), 0.018);
    bodyTop = 0.38;
    neckY = bodyTop + 0.028;
    dCap = perfumeBox(p - vec2(0.0, neckY + 0.044), vec2(0.060, 0.028), 0.010);
  } else if (style < 1.5) {
    // Plush rounded-shoulder crystal decanter with a tall faceted gem stopper.
    dBody = perfumeBox(p - vec2(0.0, 0.155), vec2(0.095, 0.155), 0.058);
    bodyTop = 0.31;
    neckY = bodyTop + 0.030;
    dCap = perfumeBox(p - vec2(0.0, neckY + 0.062), vec2(0.038, 0.056), 0.014);
  } else {
    // Classic bevelled square apothecary flacon with a round crystal orb stopper.
    dBody = perfumeBox(p - vec2(0.0, 0.175), vec2(0.084, 0.175), 0.022);
    bodyTop = 0.35;
    neckY = bodyTop + 0.028;
    dCap = length(p - vec2(0.0, neckY + 0.058)) - 0.046;
  }
  float dNeck = perfumeBox(p - vec2(0.0, neckY), vec2(0.028, 0.034), 0.008);
  float dBottle = min(min(dBody, dNeck), dCap);
  float isCap = step(dCap, min(dBody, dNeck) + 0.004);
  // Tinted perfume elixir fills the lower ~70% of each bottle body.
  float inLiquid = step(p.y, bodyTop * 0.72) * step(0.016, p.y);
  return vec3(dBottle, isCap, inLiquid);
}
`;

export const mirrorShelfBackdrop = defineShape({
  name: 'mirror-shelf-backdrop',
  about:
    'A boutique mirrored glass display wall and bevelled glass shelf ledge with a sweeping ceiling-lamp reflection.',
  params: {
    /** Shelf tilt angle in radians. */
    tilt: 0.08,
    /** Reflection sheen visibility multiplier. */
    fade: 0.85,
    /** Whole shopper-pass reflection sweeps per loop period; 0 holds steady for reduced motion. */
    wave: 1.0,
    /** Per-play random phase in 0..1. */
    phase: 0.0,
  },
  glsl: `${SHELF_GLSL}
vec4 shape(vec2 uv) {
  vec2 q = rot2(-p_tilt) * uv;
  float dMirror = perfumeBox(q - vec2(0.0, 0.04), vec2(0.74, 0.56), 0.04);
  float dFrame = abs(dMirror) - 0.022;
  // Horizontal glass display shelf ledge placed to give generous room for inverted under-shelf reflections.
  float shelfY = -0.06;
  float dLedge = perfumeBox(q - vec2(0.0, shelfY), vec2(0.76, 0.032), 0.012);

  // Subtle vertical mirror panel seams + sliding shopper pass sheen across the mirrored glass.
  float passX = 0.62 * sin(6.2831853 * p_wave * U + p_phase * 6.2831853);
  float diag = q.x * 0.82 + q.y * 0.36;
  float sheen = exp(-pow(abs((diag - passX) / 0.24), 2.0));
  float panelSeam = (1.0 - smoothstep(0.002, 0.018, abs(abs(q.x) - 0.36))) * step(dMirror, 0.0);

  float mirrorA = fillw(dMirror, 0.22);
  float frameA = fillw(dFrame, 0.16);
  float ledgeA = fillw(dLedge, 0.14);

  float edgeGuard = (1.0 - smoothstep(0.78, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.78, 0.96, abs(uv.y)));
  float haloA = EDGE * 0.42 * halo(max(min(dMirror, dLedge), 0.0), 0.12) * edgeGuard;
  float solidA = max(max(mirrorA, frameA), ledgeA);
  float a = max(solidA, haloA);

  // Three-role mirror palette:
  // c1 = deep boutique mirror glass well, c0 = glowing glass shelf ledge & frame, c2 = sweeping reflection sheen.
  float glassGrad = clamp(0.22 + 0.45 * (0.5 + 0.5 * q.y), 0.0, 1.0);
  vec3 col = c1 * (0.58 + 0.34 * glassGrad);
  col = mix(col, c2, clamp((sheen * 0.44 * clamp(p_fade, 0.25, 1.5) + panelSeam * 0.30) * mirrorA, 0.0, 0.82));
  col = mix(col, c0, clamp(max(frameA * 0.88, ledgeA * 0.96), 0.0, 1.0));
  col = mix(col, c2, clamp(ledgeA * (0.35 + 0.45 * sheen), 0.0, 0.8));

  float dOuter = min(dMirror, dLedge);
  vec3 finalRgb = mix(c0, inked(col, dOuter), clamp(solidA / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, a);
}`,
});

export const bottleMirrorEchoes = defineShape({
  name: 'bottle-mirror-echoes',
  about:
    'Doubled parallax mirror reflections of the perfume bottle row sliding sideways behind the bottles and inverted beneath the glass shelf.',
  params: {
    /** Number of upright perfume bottles in the row (3..5). */
    bottles: 4.0,
    /** Number of stacked mirror echo layers behind the bottles (1..3). */
    echoes: 2.0,
    /** Shelf tilt angle in radians. */
    tilt: 0.08,
    /** Reflection contrast and visibility scale (0.25..1.5). */
    fade: 0.85,
    /** Sideways parallax slide amplitude when a shopper walks past. */
    slide: 0.9,
    /** Whole shopper-pass slide cycles per loop period; 0 holds steady for reduced motion. */
    wave: 1.0,
    /** Per-play random phase in 0..1. */
    phase: 0.0,
  },
  glsl: `${SHELF_GLSL}
vec4 shape(vec2 uv) {
  vec2 q = rot2(-p_tilt) * uv;
  float shelfY = -0.06;
  float nB = clamp(floor(p_bottles + 0.5), 3.0, 5.0);
  float nE = clamp(floor(p_echoes + 0.5), 1.0, 3.0);
  float span = 1.08;
  float stepX = span / nB;

  // Clip reflections cleanly inside the mirror glass frame.
  float dMirror = perfumeBox(q - vec2(0.0, 0.04), vec2(0.72, 0.54), 0.035);
  float inMirror = fillw(dMirror, 0.14);

  // Shopper walks past: smooth sideways reflection slide that settles back upright seamlessly over U in 0..1.
  float sway = sin(6.2831853 * p_wave * U);
  float slideBase = (0.09 + 0.085 * p_slide) * (p_wave > 0.01 ? sway : 0.48);
  float visScale = clamp(p_fade, 0.25, 1.5);

  float bestA = 0.0;
  vec3 bestCol = c1;
  float flatMask = step(EDGE, 0.2);

  // Evaluate up to 3 layered mirror depth echoes behind the bottles (loop <= 3 steps, WGSL-safe).
  for (int e = 1; e <= 3; e++) {
    float ef = float(e);
    if (ef <= nE + 0.1) {
      float shiftX = slideBase * ef * 0.88;
      float shiftY = 0.048 * ef;
      float sc = 1.0 - 0.10 * ef;
      vec2 ep = vec2((q.x - shiftX) / sc, (q.y - (shelfY + shiftY)) / sc);
      float idx = clamp(floor((ep.x + span * 0.5) / stepX), 0.0, nB - 1.0);
      float bx = -span * 0.5 + (idx + 0.5) * stepX;
      vec3 fl = perfumeFlacon(vec2(ep.x - bx, ep.y), idx + floor(p_phase * 3.0));
      // Keep echoes crisp and cool-tinted (c1 + c2) so they separate cleanly from bright c0 foreground bottles in toon & pixel.
      float depthDrop = clamp((0.76 - 0.18 * ef) * visScale, 0.18, 0.94);
      float shrunkD = fl.x + flatMask * 0.015 * ef;
      float ea = fillw(shrunkD, 0.16) * mix(depthDrop, 1.0, flatMask);
      vec3 ec = mix(c1, c2, 0.28 + 0.36 * fl.z);
      ec = mix(ec, c0, fl.y * 0.65);
      if (ea > bestA) {
        bestA = ea;
        bestCol = ec;
      }
    }
  }

  // Inverted reflection underneath the glass shelf ledge (y < shelfY), sliding subtly opposite.
  if (q.y < shelfY) {
    vec2 rp = vec2(q.x + slideBase * 0.58, (shelfY - 0.025 - q.y) * 1.15);
    float rIdx = clamp(floor((rp.x + span * 0.5) / stepX), 0.0, nB - 1.0);
    float rbx = -span * 0.5 + (rIdx + 0.5) * stepX;
    vec3 rfl = perfumeFlacon(vec2(rp.x - rbx, rp.y), rIdx + floor(p_phase * 3.0));
    float yFade = clamp(1.0 - (shelfY - q.y) / 0.44, 0.0, 1.0);
    float ra = fillw(rfl.x + flatMask * 0.012, 0.18) * mix(yFade * 0.72 * visScale, step(0.24, yFade), flatMask);
    vec3 rc = mix(c1, c2, 0.30 + 0.34 * rfl.z);
    rc = mix(rc, c0, rfl.y * 0.72);
    if (ra > bestA) {
      bestA = ra;
      bestCol = rc;
    }
  }

  return vec4(bestCol, clamp(bestA * inMirror, 0.0, 1.0));
}`,
});

export const perfumeBottleRow = defineShape({
  name: 'perfume-bottle-row',
  about:
    'A neat row of tall invented glass perfume flacons with glowing liquid and faceted metallic stoppers standing upright on the shelf.',
  params: {
    /** Number of tall perfume bottles standing along the glass shelf (3..5). */
    bottles: 4.0,
    /** Shelf tilt angle in radians. */
    tilt: 0.08,
    /** Whole specular sweep cycles per loop period; 0 holds steady for reduced motion. */
    wave: 1.0,
    /** Per-play random phase in 0..1. */
    phase: 0.0,
  },
  glsl: `${SHELF_GLSL}
vec4 shape(vec2 uv) {
  vec2 q = rot2(-p_tilt) * uv;
  float shelfY = -0.06;
  float nB = clamp(floor(p_bottles + 0.5), 3.0, 5.0);
  float span = 1.08;
  float stepX = span / nB;

  // Analytic cell repetition along the shelf (zero loops, continuous within bottle margins).
  float xi = q.x + span * 0.5;
  float idx = clamp(floor(xi / stepX), 0.0, nB - 1.0);
  float bx = -span * 0.5 + (idx + 0.5) * stepX;
  vec2 lp = vec2(q.x - bx, q.y - (shelfY + 0.025));

  vec3 fl = perfumeFlacon(lp, idx + floor(p_phase * 3.0));
  float dBottle = fl.x;
  float isCap = fl.y;
  float inLiquid = fl.z;

  // Crisp vertical glass specular stripe that glides subtly across each bottle as light moves.
  float glintX = -0.030 + 0.046 * sin(6.2831853 * p_wave * U + idx * 1.1);
  float specStripe = (1.0 - smoothstep(0.004, 0.022, abs(lp.x - glintX))) * step(0.03, lp.y);

  float bodyA = fillw(dBottle, 0.14);
  float edgeGuard = (1.0 - smoothstep(0.80, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.80, 0.96, abs(uv.y)));
  float haloA = EDGE * 0.50 * halo(max(dBottle, 0.0), 0.08) * edgeGuard;
  float a = max(bodyA, haloA);

  // Three-role luxury bottle palette:
  // c1 = deep sculpted glass shoulders & base, c0 = glowing tinted perfume elixir, c2 = faceted cap & specular glass highlight.
  vec3 glassCol = mix(c1, c0, clamp(0.28 + 0.70 * inLiquid, 0.0, 1.0));
  glassCol = mix(glassCol, c2, clamp(isCap * 0.92 + specStripe * 0.72, 0.0, 1.0));
  vec3 finalRgb = mix(c0, inked(glassCol, dBottle), clamp(bodyA / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, a);
}`,
});
