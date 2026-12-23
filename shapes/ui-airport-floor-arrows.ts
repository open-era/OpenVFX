// Shapes for ui.airport-floor-arrows: open parallel concourse floor corridor rails, sequentially stencilled
// wayfinding arrows filling tip-to-tail with weathered traffic-scuffed edges, and a diagonal dry sheen sweep.
// Every shape colours strictly from c0, c1, c2 (and inked() on flat themes), avoids breaks/while loops,
// and converts cleanly to WGSL.
import { defineShape } from '../core/define.ts';

// Shared exact SDF for a bold modernist airport wayfinding arrow pointing along +x inside local coords q in [-1, 1].
// Head tip at q.x = +0.88, barbs at q.x = +0.02 / q.y = +/-0.78, sturdy shaft back to q.x = -0.84.
const ARROW_SDF_GLSL = `
float sdBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
float arrowSdf(vec2 q) {
  // Shaft: sturdy rectangle from x = -0.84 to x = +0.18, half-height 0.31.
  float dShaft = sdBox(q - vec2(-0.33, 0.0), vec2(0.51, 0.31));
  // Bold triangular arrowhead pointing +x: base at x = +0.02 (half-height 0.80), tip at x = +0.88.
  float px = q.x - 0.02;
  float py = abs(q.y);
  // Slanted edge from (0, 0.80) to (0.86, 0): normal = normalize(vec2(0.80, 0.86)).
  vec2 nEdge = vec2(0.681, 0.732);
  float dSlant = dot(vec2(px, py) - vec2(0.86, 0.0), nEdge);
  float dBack = -px;
  float dHead = max(dSlant, dBack);
  return min(dShaft, dHead);
}`;

/**
 * Open parallel concourse floor guide rails framing the sequence of stencilled floor arrows.
 * On soft themes draws a subtle translucent floor wash between the rails; on flat themes draws crisp
 * open parallel stripes and subtle corner ticks so the painted arrows stand out with full contrast.
 * c0 is secondary floor lane / rail body, c1 is primary stencil guide accent, c2 is accent dash ticks.
 */
export const concourseLane = defineShape({
  name: 'concourse-lane',
  about: 'Open parallel concourse floor guide rails with subtle stencil markings flanking floor arrows.',
  params: {
    reveal: 1,
    wear: 0.65,
    fade: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float isSoft = smoothstep(0.08, 0.3, EDGE);
  float rev = clamp(p_reveal, 0.0, 1.0);
  float maxX = -0.88 + 1.76 * rev;
  if (uv.x < -0.9 || uv.x > maxX + 0.02) return vec4(c0, 0.0);

  // Subtle floor wash on soft themes ONLY (flat themes skip translucent fill so arrows keep 100% contrast).
  float cx = 0.5 * (-0.88 + maxX);
  float hx = max(0.001, 0.5 * (maxX + 0.88));
  vec2 dBox = abs(uv - vec2(cx, 0.0)) - vec2(hx, 0.72);
  float dFloor = length(max(dBox, 0.0)) + min(max(dBox.x, dBox.y), 0.0);
  float wash = isSoft * fill(dFloor) * 0.24 * p_fade;

  // Two open parallel painted corridor stripes at y = +/-0.74 (no closed box end-walls).
  float railH = max(0.055 * clamp(p_fade, 0.0, 1.0), PIXEL * 0.9 * step(0.24, p_fade));
  float dRail = max(abs(abs(uv.y) - 0.74) - railH * 0.5, max(uv.x - maxX, -0.88 - uv.x));
  float railActive = mix(step(0.24, p_fade), clamp(p_fade, 0.0, 1.0), isSoft);
  float railCov = fillw(dRail, 0.06) * railActive;

  // Subtle dashed stencil marks running symmetrically outside both parallel rails (pixel-snapped minimum height).
  float dash = step(0.42, fract((uv.x + 0.88) * 3.5));
  float dashH = max(railH * 0.38, PIXEL * 0.9 * step(0.24, p_fade));
  float dDash = max(abs(abs(uv.y) - 0.84) - dashH * 0.5, max(uv.x - maxX, -0.88 - uv.x));
  float dashCov = fillw(dDash, 0.05) * dash * railActive * 0.85;

  // Light traffic scuffing across the painted guide rails.
  float scuff = vnoise(uv * vec2(7.0, 12.0) + PLAY * 19.0);
  float wearCut = 1.0 - p_wear * 0.24 * smoothstep(0.58, 0.82, scuff);
  float quadFade = 1.0 - smoothstep(0.92, 0.98, max(abs(uv.x), abs(uv.y)));
  float a = max(wash, max(railCov, dashCov) * wearCut) * quadFade;
  if (a <= 0.001) return vec4(c0, 0.0);

  vec3 railCol = mix(c0, c1, 0.35);
  vec3 col = mix(c0, railCol, clamp(railCov / max(a, 1e-4), 0.0, 1.0));
  col = mix(col, c2, clamp(dashCov * 0.85, 0.0, 1.0));
  return vec4(col, a);
}`,
});

/**
 * Sequentially stencilled modernist floor arrows pointing along +x.
 * Each arrow fills smoothly from its tip (+x) back toward its tail (-x), then develops traffic-scuffed edges.
 * c0 is primary arrow paint, c1 is accent warm ochre-tinted bevel/tone, c2 is core fresh-paint specular lip.
 */
export const stencilArrows = defineShape({
  name: 'stencil-arrows',
  about: 'A row of wayfinding floor arrows stencilled one after another from tip to tail with weathered edges.',
  params: {
    count: 3,
    progress: 0.7,
    wear: 0.65,
    tint: 0.55,
    exit: 0,
  },
  glsl: `${ARROW_SDF_GLSL}
vec4 shape(vec2 uv) {
  float n = clamp(floor(p_count + 0.5), 2.0, 5.0);
  int nInt = int(n);
  float isSoft = smoothstep(0.08, 0.3, EDGE);
  float spanX = 1.74;
  float slotW = spanX / n;

  float bestA = 0.0;
  vec3 bestCol = c0;

  for (int i = 0; i < 5; i++) {
    if (i < nInt) {
      float fi = float(i);
      float slotCenter = -0.87 + (fi + 0.5) * slotW;
      float halfW = slotW * 0.46;
      float halfH = 0.62;
      vec2 q = vec2((uv.x - slotCenter) / max(halfW, 0.05), uv.y / halfH);

      if (abs(q.x) < 1.15 && abs(q.y) < 1.15) {
        float d = arrowSdf(q);

        // Sequential stagger: arrow 0 stencils first, then arrow 1, etc.
        float startP = fi / (n + 0.45);
        float durP = 1.32 / (n + 0.45);
        float fillU = clamp((p_progress - startP) / max(durP, 0.05), 0.0, 1.0);

        // Tip-to-tail stencil fill: starts at tip (q.x = +0.88) and sweeps backward to tail (q.x = -0.84).
        float frontX = 0.92 - 1.84 * fillU;
        float tipToTail = mix(step(frontX, q.x), smoothstep(frontX - 0.14, frontX + 0.06, q.x), isSoft);
        float isLit = step(0.01, fillU);

        // Passing-foot scuff wear along outer paint edges and arrow tips after the paint is laid.
        vec2 nUv = vec2(q.x * 5.2 + fi * 3.7 + PLAY * 11.0, q.y * 7.2 - PLAY * 5.0);
        float grit = vnoise(nUv) * 0.65 + vnoise(nUv * 2.3 + 4.1) * 0.35;
        float edgeBand = smoothstep(-0.24, 0.02, d);
        float scuffMask = p_wear * (0.28 + 0.72 * smoothstep(0.52, 1.0, p_progress)) * edgeBand;
        float dWorn = d + scuffMask * 0.16 * smoothstep(0.44, 0.76, grit);

        // Clean exit erosion from edges inward so arrows disappear cleanly before the end.
        float dOut = dWorn + p_exit * 0.55;
        float body = fillw(dOut, 0.12) * tipToTail * isLit * step(p_exit, 0.96);

        // Bright fresh-stencil edge right at the sweeping tip-to-tail frontier while painting.
        float brushLine = exp(-pow(abs((q.x - frontX) / 0.15), 2.0)) * step(0.02, fillU) * (1.0 - smoothstep(0.88, 1.0, fillU));
        float bevel = smoothstep(-0.28, -0.02, d);
        float paintVar = smoothstep(0.34, 0.74, grit);

        vec3 face = mix(c0, c1, clamp(p_tint * (0.36 + 0.54 * bevel + 0.2 * paintVar), 0.0, 0.92));
        face = mix(face, c2, clamp(brushLine * 0.88, 0.0, 0.94));
        vec3 col = inked(face, dOut * 0.75);

        float take = step(bestA, body);
        bestCol = mix(bestCol, col, take);
        bestA = max(bestA, body);
      }
    }
  }

  float quadFade = 1.0 - smoothstep(0.92, 0.98, max(abs(uv.x), abs(uv.y)));
  float a = bestA * quadFade;
  return vec4(bestCol, a);
}`,
});

/**
 * A thin diagonal dry-paint sheen crossing the laid arrows from left to right once the last arrow finishes.
 * Masked tightly onto the arrow silhouettes so the sheen only gleams across the painted strokes.
 * c0 is accent warm sheen, c1 is core crisp specular streak, c2 is primary outer gloss halo.
 */
export const drySheen = defineShape({
  name: 'dry-sheen',
  about: 'A thin diagonal dry-paint gloss sheen sweeping across stencilled floor arrows.',
  params: {
    count: 3,
    sweep: 0.5,
    width: 0.22,
    strength: 1,
  },
  glsl: `${ARROW_SDF_GLSL}
vec4 shape(vec2 uv) {
  float n = clamp(floor(p_count + 0.5), 2.0, 5.0);
  int nInt = int(n);
  float spanX = 1.74;
  float slotW = spanX / n;

  float inArrow = 0.0;
  for (int i = 0; i < 5; i++) {
    if (i < nInt) {
      float fi = float(i);
      float slotCenter = -0.87 + (fi + 0.5) * slotW;
      vec2 q = vec2((uv.x - slotCenter) / max(slotW * 0.46, 0.05), uv.y / 0.62);
      if (abs(q.x) < 1.1 && abs(q.y) < 1.1) {
        inArrow = max(inArrow, fillw(arrowSdf(q), 0.12));
      }
    }
  }
  if (inArrow <= 0.001) return vec4(c0, 0.0);

  // Diagonal dry-paint sheen line crossing from -x to +x across the arrows.
  float diag = uv.x + uv.y * 0.38;
  float sweepX = -1.25 + 2.5 * p_sweep;
  float dist = abs(diag - sweepX);
  float isSoft = smoothstep(0.08, 0.3, EDGE);

  float w = max(p_width, 0.045);
  float flatBand = fillw(dist - w * 0.45, 0.05);
  float softBand = exp(-dist * dist / max(w * w * 0.65, 0.004));
  float band = mix(flatBand, softBand, isSoft);
  float endEnv = smoothstep(0.0, 0.14, p_sweep) * (1.0 - smoothstep(0.84, 1.0, p_sweep));
  float a = inArrow * band * endEnv * clamp(p_strength, 0.2, 1.4);
  if (a <= 0.001) return vec4(c0, 0.0);

  float coreStreak = exp(-dist * dist / max(w * w * 0.16, 0.001));
  vec3 col = mix(c2, c0, 0.72);
  col = mix(col, c1, clamp(coreStreak * 0.92, 0.0, 0.96));
  return vec4(col, a);
}`,
});
