// Custom WGSL-portable shapes for water.test-strip-colour-match: a calm 3/4-view pool water disc,
// an expanding soft reagent tint ring on the water surface, and a paper test strip with reacting colour pads.
import { defineShape } from '../core/define.ts';

/** Calm 3/4-perspective swimming pool surface disc with gentle water caustics and a clean rim. */
export const poolWaterDisc = defineShape({
  name: 'pool-water-disc',
  about: 'A foreshortened swimming pool water surface with gentle caustic shimmer and a clean rim.',
  params: { radius: 0.86, rim: 0.042, shimmer: 0, fillAmt: 0.78 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - p_radius;
  float inside = fill(d);
  float rimW = PIXEL > 0.0 ? PIXEL * 0.48 : p_rim;
  float rimCov = stroke(d + rimW * 0.3, rimW * 0.62) * inside;

  // Gentle organic swimming-pool light caustics (no competing bullseye rings).
  vec2 flow = uv * 3.4 + vec2(p_shimmer * 0.55, -p_shimmer * 0.35);
  float n1 = vnoise(flow + vec2(PLAY * 4.1, 1.3));
  float n2 = vnoise(flow * 1.7 - vec2(p_shimmer * 0.4, PLAY * 2.7));
  float caust = smoothstep(0.54, 0.88, 0.55 * n1 + 0.45 * n2) * inside * smoothstep(p_radius, p_radius * 0.12, r);
  float caustStrength = EDGE < 0.2 ? 0.26 : 0.46;

  // Soft depth shading from bright centre toward deeper rim.
  float depthShade = smoothstep(0.0, p_radius, r) * 0.22;
  vec3 col = mix(c1, c0, clamp(caust * caustStrength + rimCov * 0.82 + (0.18 - depthShade), 0.0, 1.0));
  col = mix(col, c2, clamp(caust * (EDGE < 0.2 ? 0.1 : 0.24) + rimCov * 0.2, 0.0, 1.0));

  float fillA = EDGE < 0.2 ? inside : inside * p_fillAmt;
  float a = max(max(fillA, rimCov), EDGE * 0.32 * halo(max(d, 0.0), 0.14));
  vec3 outCol = inside > 0.05 ? inked(col, d) : c0;
  return vec4(outCol, a);
}`,
});

/** Expanding soft reagent tint ring rolling outward across the pool surface from the dipped strip edge. */
export const poolTintRing = defineShape({
  name: 'pool-tint-ring',
  about: 'One soft reagent tint ring with a crisp water crest rolling outward across a pool surface.',
  params: { radius: 0.45, width: 0.22, crest: 0.04, softness: 0.65 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float halfW = max(p_width * 0.5, PIXEL * 0.58);
  float dBand = abs(r - p_radius) - halfW;
  float bandCov = fill(dBand);

  // Crisp leading water-ripple crest right at the outer front of the tint ring.
  float outerR = p_radius + halfW * 0.72;
  float crestW = PIXEL > 0.0 ? PIXEL * 0.46 : p_crest;
  float crestCov = stroke(r - outerR, crestW);

  // Soft reagent tint (c2 = accent) filling the rolling band, framed by primary crest and secondary trail.
  float radialT = clamp((r - (p_radius - halfW)) / max(2.0 * halfW, 0.02), 0.0, 1.0);
  vec3 col = mix(c1, c2, smoothstep(0.04, 0.42, radialT));
  col = mix(col, c0, clamp(crestCov * 0.82, 0.0, 1.0));

  float softHalo = EDGE * p_softness * halo(max(dBand, 0.0), halfW * 1.4 + 0.06);
  float a = max(max(bandCov * (EDGE < 0.2 ? 1.0 : 0.88), crestCov), softHalo);
  vec3 outCol = bandCov > 0.05 || crestCov > 0.05 ? inked(col, dBand) : c2;
  return vec4(outCol, a);
}`,
});

/** Paper test strip with square reagent pads that dip into water, wick upward and settle to a clear shade. */
export const reagentStrip = defineShape({
  name: 'reagent-strip',
  about: 'A vertical paper test strip with reagent pads that dip into water and settle to a clear colour.',
  params: { hw: 0.48, hh: 0.86, pads: 3, react: 0, wetLine: -0.9, gleam: -1.4, cutY: -1.2 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float hx = p_hw * ASPECT;
  float hy = p_hh;
  float cornerR = min(hx * 0.22, 0.06);

  // Rounded rectangle SDF for the paper strip, cleanly clipped below the water meniscus while dipped.
  vec2 b = vec2(max(hx - cornerR, 0.02), max(hy - cornerR, 0.05));
  vec2 dBox = abs(q) - b;
  float dRect = length(max(dBox, 0.0)) + min(max(dBox.x, dBox.y), 0.0) - cornerR;
  float d = max(dRect, p_cutY - q.y);

  float bodyCov = fillw(d, 0.34);
  float borderW = PIXEL > 0.0 ? PIXEL * 0.46 : 0.026;
  float rimCov = stroke(d + borderW * 0.45, borderW * 0.55) * bodyCov;

  // Reagent pads stacked along the lower dipped half of the strip.
  float nPads = clamp(floor(p_pads + 0.5), 1.0, 4.0);
  float padAreaBot = -hy * 0.84;
  float padAreaTop = hy * 0.38;
  float slotH = (padAreaTop - padAreaBot) / nPads;
  float padHalfY = min(slotH * 0.39, hx * 0.78);
  float padHalfX = hx * 0.76;

  float inPads = 0.0;
  float padEdge = 0.0;
  float padReact = 0.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float onPad = step(fi + 0.5, nPads);
    float cy = padAreaBot + (fi + 0.5) * slotH;
    vec2 pq = vec2(abs(q.x) - padHalfX, abs(q.y - cy) - padHalfY);
    float pd = length(max(pq, 0.0)) + min(max(pq.x, pq.y), 0.0);
    float pCov = fillw(pd, 0.28) * onPad * bodyCov;
    float pRim = stroke(pd, PIXEL > 0.0 ? PIXEL * 0.40 : 0.017) * onPad * bodyCov;
    // Lower pads react first as water wicks upward from the dipped tip.
    float delay = fi / max(nPads, 1.0) * 0.36;
    float rProg = smoothstep(delay, delay + 0.5, p_react);
    inPads = max(inPads, pCov);
    padEdge = max(padEdge, pRim);
    padReact = max(padReact, pCov * rProg);
  }

  // Wet waterline absorption front and bright meniscus contact line where strip enters the water.
  float wetZone = smoothstep(p_wetLine + 0.14, p_wetLine - 0.08, q.y) * bodyCov;
  float meniscusLine = stroke(q.y - max(p_cutY, -hy * 1.05), PIXEL > 0.0 ? PIXEL * 0.48 : 0.028) * bodyCov * step(-hy * 0.96, p_cutY);

  // Dry handle grip marks near the top end of the strip.
  float handleZone = step(hy * 0.54, q.y) * step(q.y, hy * 0.80) * step(abs(q.x), hx * 0.5);
  float gripLines = stroke(abs(fract(q.y * 8.5) - 0.5) / 8.5, PIXEL > 0.0 ? PIXEL * 0.38 : 0.013) * handleZone * bodyCov;

  // Confirmation sheen sweeping vertically up the reacted strip.
  float ny = q.y / max(hy, 0.05);
  float sheen = (1.0 - smoothstep(0.0, 0.38, abs(ny - p_gleam))) * p_react;

  // Pale paper starts in c2/c0; dipped half picks up a faint settled reagent wash while pads bloom vividly into c1 (accent).
  vec3 paperCol = mix(c2, c0, 0.18 + wetZone * 0.14);
  paperCol = mix(paperCol, c1, wetZone * p_react * 0.28);
  vec3 padUnreacted = mix(c2, c0, 0.32);
  vec3 padReacted = mix(c1, c2, 0.08 * (1.0 - p_react));
  vec3 padCol = mix(padUnreacted, padReacted, clamp(padReact, 0.0, 1.0));

  vec3 col = mix(paperCol, padCol, inPads);
  col = mix(col, c0, clamp(rimCov * 0.86 + padEdge * 0.62 + gripLines * 0.55, 0.0, 1.0));
  col = mix(col, c2, clamp(sheen * (0.45 + 0.45 * inPads) + meniscusLine * 0.85, 0.0, 1.0));

  float a = max(bodyCov, EDGE * 0.18 * halo(max(d, 0.0), 0.07));
  vec3 outCol = bodyCov > 0.05 ? inked(col, d) : c0;
  return vec4(outCol, a);
}`,
});
