// Custom WGSL-portable shapes for smoke.airfield-fog-burnoff: a wet concrete airfield apron slab,
// a low white mist sheet peeling back across it, a billowing curling mist roll, and emerging apron edge lamps.
import { defineShape } from '../core/define.ts';

const SLAB_SDF = `
float slabDist(vec2 q, float hx, float hy) {
  // Subtle perspective trapezoid: slightly narrower along the far upper apron edge.
  float ny = clamp(q.y / max(hy, 0.05), -1.0, 1.0);
  float topScale = mix(1.0, 0.84, (ny + 1.0) * 0.5);
  float ex = hx * topScale;
  float r = min(ex, hy) * 0.14;
  vec2 b = max(vec2(ex, hy) - vec2(r), vec2(0.02));
  vec2 d = abs(q) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
`;

/** Wet concrete airfield apron slab with expansion seams, painted taxiway dashes and uncovered dawn gloss. */
export const apronTarmacSlab = defineShape({
  name: 'apron-tarmac-slab',
  about: 'A foreshortened wet concrete airfield apron slab whose dark tarmac shines as mist peels away.',
  params: { hx: 0.84, hy: 0.76, peelX: -1.0, gloss: 1.0, sheenPos: -1.2 },
  thin: '',
  glsl: `${SLAB_SDF}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float hx = p_hx * ASPECT;
  float hy = p_hy;
  float d = slabDist(q, hx, hy);
  float inside = fillw(d, 0.34);

  // Concrete apron expansion joints (horizontal + vertical slab bays).
  float seamW = PIXEL > 0.0 ? PIXEL * 0.44 : 0.018;
  float hJoint = stroke(q.y, seamW) * inside;
  float bayCoord = (q.x / max(hx, 0.1) + 1.0) * 2.0;
  float vDist = abs(fract(bayCoord + 0.5) - 0.5) * (hx * 0.5);
  float vJoint = stroke(vDist, seamW) * inside;
  float joints = max(hJoint, vJoint);

  // Painted airfield apron guide line & dashed centreline stripe (c2 = accent).
  float stripeW = PIXEL > 0.0 ? PIXEL * 0.64 : 0.056;
  float dashOn = step(0.24, fract(q.x * 2.0 + 0.15));
  float centreLine = stroke(q.y + hy * 0.14, stripeW) * dashOn * step(abs(q.x), hx * 0.85) * inside;
  float edgeStripe = stroke(q.y - hy * 0.66, PIXEL > 0.0 ? PIXEL * 0.52 : 0.038) * step(abs(q.x), hx * 0.82) * inside;
  float markings = max(centreLine, edgeStripe);

  // Uncovered mask: left of the peeling mist boundary (p_peelX in -1..1 of slab width).
  float nx = q.x / max(hx, 0.05);
  float uncovered = smoothstep(p_peelX + 0.14, p_peelX - 0.06, nx);

  // Wet tarmac gloss sheen & specular dawn band shimmering across the freshly uncovered concrete.
  float wetNoise = vnoise(vec2(q.x * 2.6, q.y * 5.8) + vec2(PLAY * 3.1, 1.7));
  float diagSheen = (1.0 - smoothstep(0.0, 0.58, abs((nx - q.y * 0.25) - p_sheenPos))) * uncovered;
  float wetShine = uncovered * clamp(p_gloss, 0.2, 2.0) * (0.24 + 0.38 * wetNoise + 0.72 * diagSheen);

  float rimW = PIXEL > 0.0 ? PIXEL * 0.48 : 0.028;
  float rimCov = stroke(d + rimW * 0.4, rimW * 0.55) * inside;

  // Dark wet concrete base (c1), glossy dawn reflection (c0), crisp airfield apron markings & warm dawn sheen (c2).
  vec3 col = mix(c1, c0, clamp(wetShine * 0.58 + rimCov * 0.76 + joints * 0.28, 0.0, 1.0));
  col = mix(col, c2, clamp(markings * (0.78 + 0.22 * uncovered) + diagSheen * 0.52 + wetShine * 0.26, 0.0, 1.0));

  float a = max(inside, EDGE * 0.26 * halo(max(d, 0.0), 0.1));
  vec3 outCol = inside > 0.05 ? inked(col, d) : c0;
  return vec4(outCol, a);
}`,
});

/** Low pale white dawn mist blanket lying over the right (not yet uncovered) portion of the concrete apron. */
export const mistPeelSheet = defineShape({
  name: 'mist-peel-sheet',
  about: 'A low pale mist sheet blanketing an apron slab that peels smoothly back from left to right.',
  params: { hx: 0.84, hy: 0.76, peelX: -1.0, drift: 0.0, fillAmt: 0.90 },
  thin: '',
  glsl: `${SLAB_SDF}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float hx = p_hx * ASPECT;
  float hy = p_hy;
  float dSlab = slabDist(q, hx * 1.02, hy * 1.03);

  // Billowing organic mist peel boundary advancing from left (-1.15) to right (+1.18).
  float nx = q.x / max(hx, 0.05);
  float ny = q.y / max(hy, 0.05);
  float wave = 0.065 * sin(ny * 4.5 + p_drift * 2.2) + (vnoise(vec2(q.y * 3.4 + p_drift * 1.3, PLAY * 5.2)) - 0.5) * 0.16;
  float cutDist = (p_peelX + wave - nx) * hx;
  float dMist = max(dSlab, cutDist);

  float mistCov = fillw(dMist, 0.42);
  float billow = fbm(q * 2.3 + vec2(-p_drift * 0.75, PLAY * 3.7));

  // Bright lifted vapour edge where the sheet separates from the dark wet concrete.
  float liftEdge = (1.0 - smoothstep(0.0, 0.32, abs(cutDist))) * mistCov;

  // Strongly pale mist colour (c0 primary + c2 pale core) so it contrasts cleanly against the darker c1 tarmac in every theme.
  vec3 col = mix(c0, c2, clamp(0.46 + billow * 0.42 + liftEdge * 0.35, 0.0, 1.0));
  col = mix(col, c1, clamp((1.0 - billow) * (EDGE < 0.2 ? 0.14 : 0.22), 0.0, 1.0));

  float fillA = EDGE < 0.2 ? mistCov : mistCov * p_fillAmt;
  float a = max(fillA, EDGE * 0.46 * halo(max(dMist, 0.0), 0.16));
  vec3 outCol = mistCov > 0.05 ? inked(col, dMist) : c0;
  return vec4(outCol, a);
}`,
});

/** Sculpted billowing curled-up lip of lifting mist rolling back across the wet apron like a sheet. */
export const mistCurlRoll = defineShape({
  name: 'mist-curl-roll',
  about: 'A billowing curled-up roll of pale mist lifting off the apron edge and rolling backward like a sheet.',
  params: { rx: 0.42, ry: 0.84, curlPhase: 0.0, fillAmt: 0.94 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float rx = p_rx * ASPECT;
  float ry = p_ry;

  // Build an organic billowing curled-mist silhouette from 4 soft cloud lobes along the peel edge (no rigid bar!).
  float d = 10.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float t = (fi + 0.5) / 4.0;
    float cy = mix(-ry * 0.72, ry * 0.72, t);
    float bowX = sin(t * 3.14159265) * rx * 0.22 + sin(fi * 2.4 + p_curlPhase * 4.2 + PLAY * 5.0) * rx * 0.14;
    float rLobe = rx * (0.68 + 0.24 * sin(t * 3.14159265) + 0.14 * cos(fi * 1.9 - p_curlPhase * 3.6));
    vec2 lp = (q - vec2(bowX, cy)) * vec2(1.0, 0.78);
    float dl = length(lp) - rLobe;
    // Smooth union (polynomial smin) so the mist billows flow seamlessly into one rolled sheet.
    float h = clamp(0.5 + 0.5 * (dl - d) / max(rx * 0.55, 0.05), 0.0, 1.0);
    d = mix(dl, d, h) - rx * 0.55 * h * (1.0 - h);
  }

  float cov = fillw(d, 0.42);

  // Rolled sheet lighting: bright pale lifted crest (c2) on the front roll, rich dawn accent catch-light (c1) in the curl.
  float across = clamp((q.x + rx * 0.9) / max(1.8 * rx, 0.05), 0.0, 1.0);
  float crest = (1.0 - smoothstep(0.08, 0.46, across)) * cov;
  float hollow = smoothstep(0.18, 0.82, across) * cov;
  float swirl = fbm(q * 3.1 + vec2(p_curlPhase * 1.6, -p_curlPhase * 0.9));

  vec3 col = mix(c0, c1, clamp(hollow * 0.86 + (1.0 - swirl) * 0.32, 0.0, 1.0));
  col = mix(col, c2, clamp(crest * 0.52 + swirl * 0.16, 0.0, 1.0));

  float fillA = EDGE < 0.2 ? cov : cov * p_fillAmt;
  float a = max(fillA, EDGE * 0.52 * halo(max(d, 0.0), 0.18));
  vec3 outCol = cov > 0.05 ? inked(col, d) : c0;
  return vec4(outCol, a);
}`,
});

/** Row of airfield apron edge lamps & wet concrete reflection streaks emerging as the mist clears. */
export const apronEdgeLamps = defineShape({
  name: 'apron-edge-lamps',
  about: 'A row of airfield apron edge lights and wet tarmac reflection streaks emerging behind the mist peel.',
  params: { hx: 0.82, hy: 0.76, count: 4, peelX: -1.0, gloss: 1.0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float hx = p_hx * ASPECT;
  float hy = p_hy;
  float nLamps = clamp(floor(p_count + 0.5), 2.0, 6.0);

  float lampCov = 0.0;
  float coreCov = 0.0;
  float reflCov = 0.0;
  float haloCov = 0.0;

  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float onLamp = step(fi + 0.5, nLamps);
    float frac = (fi + 0.5) / nLamps;
    float nx = mix(-0.78, 0.78, frac);
    float lx = nx * hx * 0.88;
    float ly = hy * 0.74;

    // Each lamp wakes up brightly as the mist peel line passes it!
    float wake = smoothstep(nx - 0.14, nx + 0.16, p_peelX) * onLamp;
    float lampR = PIXEL > 0.0 ? PIXEL * 1.15 : 0.074;
    float r = length(q - vec2(lx, ly));
    float body = fillw(r - lampR, 0.26) * wake;
    float hotC = fillw(r - lampR * 0.48, 0.22) * wake;
    float h = EDGE * 0.78 * halo(r, lampR * 3.8) * wake;

    // Shimmering wet concrete reflection streak extending downward across the shining apron.
    float streakLen = hy * (0.52 + 0.36 * clamp(p_gloss, 0.25, 1.9));
    float dy = ly - q.y;
    float inY = step(0.04, dy) * step(dy, streakLen);
    float taperW = mix(lampR * 0.76, lampR * 0.24, clamp(dy / max(streakLen, 0.1), 0.0, 1.0));
    float refl = fillw(abs(q.x - lx) - taperW, 0.28) * inY * (1.0 - dy / max(streakLen, 0.1)) * wake * (0.48 + 0.45 * clamp(p_gloss, 0.25, 1.8));

    lampCov = max(lampCov, body);
    coreCov = max(coreCov, hotC);
    reflCov = max(reflCov, refl);
    haloCov = max(haloCov, h);
  }

  vec3 col = mix(c1, c0, clamp(lampCov * 0.92 + reflCov * 0.86, 0.0, 1.0));
  col = mix(col, c2, clamp(coreCov * 0.72, 0.0, 1.0));
  float a = max(max(lampCov, reflCov * (EDGE < 0.2 ? 0.95 : 0.84)), haloCov);
  return vec4(col, a);
}`,
});
