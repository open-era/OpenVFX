// Custom shapes for ambient.video-store-shelf-aisle: overhead fluorescent ceiling tube, clamshell tape spine shelf rows,
// overhead aisle light cone and shelf-masked plastic clamshell sheen glints.
import { defineShape } from '../core/define.ts';

/**
 * A neighbourhood shop fluorescent ceiling tube: housing hood (c1), glowing glass lamp bar (c0) and bright filament core (c2),
 * with subtle ballast hum variation along its length.
 */
export const ceilingTube = defineShape({
  name: 'ceiling-tube',
  about: 'An overhead fluorescent ceiling tube fixture with housing (c1), luminous glass tube (c0) and bright core (c2).',
  params: { fillX: 0.88, hum: 0.55, flicker: 1, bloom: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float hx = max(p_fillX, 0.001);

  // Upper metal housing hood seated directly over the fluorescent glass bar.
  vec2 hb = abs(vec2(uv.x, uv.y - 0.16)) - vec2(hx * 0.96, 0.14);
  float dHood = length(max(hb, 0.0)) + min(max(hb.x, hb.y), 0.0) - 0.04;

  // Main fluorescent glass tube bar and end sockets.
  vec2 tb = abs(vec2(uv.x, uv.y + 0.08)) - vec2(hx * 0.88, 0.16);
  float dTube = length(max(tb, 0.0)) + min(max(tb.x, tb.y), 0.0) - 0.06;

  vec2 cap = abs(vec2(abs(uv.x) - hx * 0.9, uv.y + 0.04)) - vec2(0.065, 0.22);
  float dCaps = length(max(cap, 0.0)) + min(max(cap.x, cap.y), 0.0) - 0.02;

  float dAll = min(min(dHood, dTube), dCaps);
  float visible = step(1.2 * px, hx);
  float hoodCov = fillw(min(dHood, dCaps), 0.16) * visible;
  float tubeCov = fillw(dTube, 0.18) * visible;
  float solidCov = max(hoodCov, tubeCov);

  float boxEdge = 1.0 - smoothstep(0.84, 1.0, max(abs(uv.x), abs(uv.y)));
  float humWave = 0.85 + 0.15 * sin(uv.x * 7.0 + U * 12.56637) * p_hum;
  float bloomCov = EDGE * 0.58 * p_bloom * p_flicker * humWave * halo(max(dTube, 0.0), 0.34) * boxEdge * visible;
  float cover = max(solidCov, bloomCov);

  float coreBand = clamp(1.0 - abs(uv.y + 0.08) / 0.14, 0.0, 1.0) * tubeCov;
  vec3 tubeRgb = mix(c0, c2, clamp(coreBand * (0.55 + 0.4 * p_flicker) * humWave, 0.0, 1.0));
  vec3 solidRgb = mix(tubeRgb, c1, clamp(hoodCov * (1.0 - tubeCov * 0.85), 0.0, 1.0));

  float inkD = dAll * max(1.0, 0.12 / 0.16);
  vec3 inkedRgb = inked(solidRgb, inkD);
  vec3 finalRgb = mix(mix(c0, c2, 0.35), inkedRgb, clamp(solidCov / max(cover, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, cover);
}`,
});

/**
 * A single shelf row of standing VHS clamshell tape spines packed shoulder-to-shoulder:
 * outer silhouette gets one crisp ink outline while individual tape boxes divide cleanly by colour seams,
 * so even pixel art and cartoon styles show juicy, colourful standing cassettes rather than thin comb teeth.
 */
export const clamshellShelfRow = defineShape({
  name: 'clamshell-shelf-row',
  about: 'A row of colourful VHS clamshell tape box spines standing on a shelf plank with title bands and overhead light falloff.',
  params: { fillX: 0.9, tapes: 9, tint: 0.72, sheen: 0.85, falloff: 0.85, tierSeed: 0.1, bloom: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float hx = max(p_fillX, 0.001);
  float count = clamp(floor(p_tapes + 0.5), 5.0, 14.0);

  // Horizontal wooden/plastic shelf plank along the bottom of the tier.
  vec2 pb = abs(vec2(uv.x, uv.y + 0.68)) - vec2(hx, 0.13);
  float dPlank = length(max(pb, 0.0)) + min(max(pb.x, pb.y), 0.0) - 0.03;

  // Standing row of VHS clamshell boxes resting shoulder-to-shoulder on the shelf plank (y from -0.55 to +0.58).
  float nx = (uv.x / hx) * 0.5 + 0.5;
  float clampedNx = clamp(nx, 0.0, 0.9999);
  float cellIdx = floor(clampedNx * count);
  float cellU = fract(clampedNx * count);

  // Deterministic per-tape height variation and label band placement.
  float h1 = hash21(vec2(cellIdx + 1.3, floor(p_tierSeed * 37.0) + 2.7));
  float h2 = hash21(vec2(cellIdx + 7.1, floor(p_tierSeed * 53.0) + 5.1));
  float topY = 0.44 + 0.16 * h1;
  float botY = -0.55;
  float cy = (topY + botY) * 0.5;
  float hy = (topY - botY) * 0.5;

  // Outer row block SDF: one unified crisp outer silhouette so flat-theme ink never swallows individual boxes.
  vec2 rb = abs(vec2(uv.x, uv.y - cy)) - vec2(hx * 0.96, hy);
  float dRow = length(max(rb, 0.0)) + min(max(rb.x, rb.y), 0.0) - 0.02;

  float dAll = min(dPlank, dRow);
  float visible = step(1.2 * px, hx);
  float plankCov = fillw(dPlank, 0.16) * visible;
  float rowCov = fillw(dRow, 0.16) * visible;
  float solidCov = max(plankCov, rowCov);

  float boxEdge = 1.0 - smoothstep(0.86, 1.0, max(abs(uv.x), abs(uv.y)));
  float edgeDim = mix(1.0, 0.42 + 0.58 * clamp(1.0 - pow(abs(uv.x) / max(hx, 0.01), 1.6), 0.0, 1.0), p_falloff);
  float bloomCov = EDGE * 0.34 * p_bloom * edgeDim * halo(max(dAll, 0.0), 0.2) * boxEdge * visible;
  float cover = max(solidCov, bloomCov);

  // Alternate spine colours cleanly across all three theme roles (c0 primary, c1 secondary, c2 accent).
  float bucket = mod(cellIdx + floor(p_tierSeed * 10.0), 3.0);
  vec3 baseSpine = c0;
  if (bucket > 0.5 && bucket < 1.5) {
    baseSpine = c1;
  } else if (bucket >= 1.5) {
    baseSpine = c2;
  }
  vec3 mutedSpine = mix(c1, c0, 0.45);
  vec3 spineRgb = mix(mutedSpine, baseSpine, p_tint);

  // Printed title label band near upper third and small rental-number tag near the foot of each spine.
  float labelY = botY + (topY - botY) * (0.64 + 0.12 * h2);
  float labelMask = 1.0 - smoothstep(0.05, 0.095, abs(uv.y - labelY));
  float tagMask = 1.0 - smoothstep(0.04, 0.075, abs(uv.y - (botY + 0.14)));
  vec3 labelCol = bucket >= 1.5 ? c0 : c2;
  spineRgb = mix(spineRgb, labelCol, clamp(labelMask * 0.72 * p_tint + tagMask * 0.55, 0.0, 1.0));

  // Glossy vertical plastic clamshell edge highlight catching the overhead tube light.
  float sheenStripe = (1.0 - smoothstep(0.0, 0.32, abs(cellU - 0.26))) * smoothstep(-0.3, 0.5, uv.y);
  vec3 sheenCol = mix(c0, c2, 0.55);
  spineRgb = mix(spineRgb, sheenCol, clamp(sheenStripe * 0.42 * p_sheen * edgeDim, 0.0, 0.85));

  // Crisp narrow seam between neighbouring tape boxes (colour-darkened seam, never eating the box in pixel art).
  float seamEdge = min(cellU, 1.0 - cellU);
  float seamWidth = max(0.06, 0.03 * count / 9.0);
  float seamDark = 1.0 - smoothstep(seamWidth * 0.4, seamWidth, seamEdge);
  spineRgb *= mix(1.0, 0.48, seamDark * (PIXEL > 0.0 ? 0.55 : 0.9));

  // Shelf plank colour with subtle genre strip bar in the middle.
  float genreStrip = (1.0 - smoothstep(0.3, 0.36, abs(uv.x))) * (1.0 - smoothstep(0.02, 0.06, abs(uv.y + 0.68)));
  vec3 plankRgb = mix(c1, c2, genreStrip * 0.72);

  // Apply gentle overhead falloff toward the outer ends and lower back rows.
  float lightMul = mix(0.52, 1.0, edgeDim);
  vec3 litSpine = spineRgb * lightMul;
  vec3 solidRgb = mix(litSpine, plankRgb * mix(0.68, 1.0, edgeDim), clamp(plankCov * (1.0 - rowCov * 0.85), 0.0, 1.0));

  float inkD = dAll * max(1.0, 0.11 / 0.14);
  vec3 inkedRgb = inked(solidRgb, inkD);
  vec3 finalRgb = mix(mix(c0, c1, 0.5), inkedRgb, clamp(solidCov / max(cover, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, cover);
}`,
});

/**
 * Overhead aisle light curtain dropping from the fluorescent tube across the tape shelves:
 * soft atmospheric light wash in soft themes, sleek angled ceiling reflector side-wings in flat themes.
 */
export const aisleBeam = defineShape({
  name: 'aisle-beam',
  about: 'Overhead fluorescent ceiling light wash falling across the shelf aisle, fading softly toward the back wall.',
  params: { spread: 0.84, hum: 0.55, falloff: 0.7, bloom: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float tY = clamp((0.92 - uv.y) / 1.82, 0.0, 1.0);
  float coneHalf = mix(p_spread * 0.72, p_spread * 0.98, tY);
  float dCone = max(abs(uv.x) - coneHalf, max(uv.y - 0.92, -0.9 - uv.y));

  // Sleek outer angled light-cone border wings for flat themes (cartoon/pixel lamp light edges flanking the shelves).
  float wingThick = max(0.055 + 0.03 * p_hum, 1.1 * PIXEL);
  float dWingEdge = abs(abs(uv.x) - (coneHalf - wingThick * 0.5)) - wingThick * 0.5;
  float wingCutY = 0.54 - 0.16 * p_falloff;
  float dWings = max(dWingEdge, max(uv.y - 0.9, (0.92 - 1.82 * wingCutY) - uv.y));

  float vFade = pow(1.0 - tY, 0.65 + 0.75 * p_falloff);
  float pulse = 0.84 + 0.16 * sin(U * 6.2831853 * 2.0 + uv.x * 3.0) * p_hum;
  float edgeFade = 1.0 - smoothstep(0.84, 1.0, max(abs(uv.x), abs(uv.y)));

  float softCurtain = EDGE * 0.42 * p_bloom * fillw(dCone, 0.35) * vFade * pulse * edgeFade;
  float flatWings = (1.0 - smoothstep(0.15, 0.35, EDGE)) * fillw(dWings, 0.12) * step(1.2 * px, p_spread);
  float cover = max(softCurtain, flatWings);

  vec3 col = mix(c0, c2, clamp(1.0 - tY * 0.8, 0.0, 1.0));
  col = mix(c1, col, clamp(vFade + 0.25, 0.0, 1.0));
  vec3 finalRgb = EDGE < 0.2 ? inked(col, dWings * 1.4) : col;
  return vec4(finalRgb, cover);
}`,
});

/**
 * Sweeping specular plastic clamshell sheen glints masked cleanly onto the shelf spine bands (never slashing empty gaps).
 */
export const plasticSheen = defineShape({
  name: 'plastic-sheen',
  about: 'Angled specular sheen glints gliding across the glossy plastic tape spines on each shelf row.',
  params: { sweep: 0.5, width: 0.16, gain: 0.85, rows: 3, bloom: 1 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float w = max(p_width * 0.5, 0.85 * PIXEL);
  float count = clamp(floor(p_rows + 0.5), 2.0, 4.0);

  // Mask vertically to the shelf spine bands so sheen glints only catch the plastic VHS boxes.
  float bandU = fract((uv.y * 0.5 + 0.5) * count);
  float dBandY = abs(bandU - 0.54) - 0.28;
  float bandMask = 1.0 - smoothstep(0.0, 0.06, dBandY);

  float slantX = uv.x + uv.y * 0.24;
  float center1 = mix(-0.88, 0.88, p_sweep);
  float center2 = mix(-0.88, 0.88, fract(p_sweep + 0.5));

  float d1 = max(abs(slantX - center1) - w, abs(uv.y) - 0.88);
  float d2 = max(abs(slantX - center2) - w * 0.62, abs(uv.y) - 0.82);
  float d = min(d1, d2);
  // Taper horizontal bounds downward to match the receding perspective width of lower shelf tiers.
  float rowEdge = mix(0.76, 0.88, clamp(uv.y * 0.5 + 0.5, 0.0, 1.0));
  float inBounds = (1.0 - smoothstep(rowEdge - 0.08, rowEdge, abs(uv.x))) * bandMask;
  float visible = step(1.1 * px, p_width * 0.5);

  float solidCov = fillw(d, max(p_width * 1.8, 0.14)) * inBounds * visible;
  float bloomCov = EDGE * 0.42 * p_bloom * p_gain * halo(max(d, 0.0), p_width * 1.5 + 0.05) * inBounds * visible;
  float cover = max(solidCov, bloomCov);

  float coreBand = clamp(1.0 - abs(slantX - center1) / max(w, 1e-4), 0.0, 1.0);
  vec3 col = mix(c0, c2, clamp(coreBand * 0.75, 0.0, 1.0));
  col = mix(c1, col, clamp(0.45 + 0.55 * coreBand, 0.0, 1.0));
  vec3 finalRgb = mix(c0, col, clamp(solidCov / max(cover, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, cover);
}`,
});
