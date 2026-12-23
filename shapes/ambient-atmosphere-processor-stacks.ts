// Shapes for ambient.atmosphere-processor-stacks: a wide Corvane salt plain at dawn, a climbing
// low-horizon dawn sun with warm atmospheric shafts, long sliding shadows cast by tall fluted intake
// processor towers, and the stacked towers themselves with dawn-lit crowns. All motion uses U (0..1
// per period) with whole cycles so sustained loops join cleanly with zero seam.
import { defineShape } from '../core/define.ts';

// Shared salt-plain horizon silhouette and tower-row layout helpers (1..5 towers, loop <= 5 steps).
const STACKS_GLSL = `
float apsBox(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}
float apsPlainSdf(vec2 uv, float rx, float ry, float yOff) {
  vec2 p = vec2(uv.x / max(rx, 1e-4), (uv.y - yOff) / max(ry, 1e-4));
  // Wide rounded-lozenge desert salt flat plateau.
  vec2 q = abs(p) - vec2(0.54, 0.22);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.44;
  return d * min(rx, ry);
}
// Deterministic per-tower x position and relative height factor for index fi out of n (1..5).
vec2 apsTowerPos(float fi, float n, float span, float phase) {
  float frac = n <= 1.0 ? 0.0 : (fi / max(n - 1.0, 1.0)) * 2.0 - 1.0;
  float jitter = (hash21(vec2(fi + 1.3, floor(phase * 37.0) + 2.1)) - 0.5) * 0.07 * (n > 1.0 ? 1.0 : 0.0);
  float x = frac * span + jitter;
  // Center tower slightly tallest for a commanding architectural silhouette.
  float hScale = 1.0 - 0.24 * abs(frac) + 0.09 * (hash21(vec2(fi + 5.7, floor(phase * 29.0) + 1.4)) - 0.5);
  return vec2(x, clamp(hScale, 0.7, 1.08));
}
vec4 apsOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}`;

/**
 * Low dawn sun & warm horizon sky fan rising cleanly behind the intake towers above the salt plain.
 * As the sun climbs over U, the sun disc lifts and warms in exact optical sync with the shortening shadows.
 */
export const dawnSunShafts = defineShape({
  name: 'dawn-sun-shafts',
  about:
    'A low rising dawn sun disc of c1 and c0 with warm c2 horizon light rays lifting behind the Corvane intake stacks.',
  thin: '',
  params: {
    rx: 0.9,
    ry: 0.34,
    yOff: -0.38,
    /** Dawn warmth 0.05..1.0. */
    warmth: 0.6,
    /** Shadow cast direction (-1 left .. +1 right): the sun rises on the opposite horizon side. */
    sunDir: 0.55,
    /** 1 for cycling dawn climb, 0 for static/reduced. */
    cycles: 1,
    /** Intro scale progress 0..1. */
    rise: 1,
    /** Per-play phase 0..1. */
    phase: 0,
  },
  glsl: `${STACKS_GLSL}
vec4 shape(vec2 uv) {
  float flatMode = 1.0 - smoothstep(0.15, 0.3, EDGE);
  float climb = p_cycles > 0.5 ? (0.5 - 0.5 * cos(6.2831853 * U)) : 0.0;
  float warm = clamp(p_warmth * (0.72 + 0.36 * climb), 0.0, 1.0);

  // Horizon clip: dawn sky and rising sun live above the salt plain's back ridge, tapering gently before the quad edges.
  float horizonY = p_yOff + p_ry * 0.32;
  float aboveHorizon = fillw(horizonY - uv.y, 0.06);
  float edgeFade = (1.0 - smoothstep(0.68, 0.97, abs(uv.x))) * (1.0 - smoothstep(0.68, 0.97, abs(uv.y)));

  // Sun sits on the opposite side from the cast shadows and visibly climbs upward over the dawn cycle.
  float sunSide = p_sunDir >= 0.0 ? -1.0 : 1.0;
  float sunX = sunSide * (0.44 + 0.1 * abs(p_sunDir));
  float sunY = horizonY + (0.14 + 0.28 * climb) * p_rise;
  vec2 rel = uv - vec2(sunX, sunY);
  float r = length(rel);
  float ang = atan(rel.y, rel.x);

  // Crisp rising sun disc + outer stepped/soft solar corona.
  float rSun = (0.14 + 0.06 * warm) * (0.45 + 0.55 * p_rise);
  float dSun = r - rSun;
  float rHalo = rSun * (1.6 + 0.45 * warm);
  float dHalo = r - rHalo;

  // Gentle radiating dawn sky rays fanning upward from the rising sun (softly tapered inside quad).
  float rayWave = 0.5 + 0.5 * cos(ang * 5.0 - sunSide * (0.6 + 0.4 * climb) + p_phase * 3.14);
  float rayReach = smoothstep(rSun * 0.7, rSun * 1.35, r) * (1.0 - smoothstep(rSun * 1.9, 0.62, r));

  // Soft themes: glowing rising sun disc + atmospheric radial dawn sky wash + soft sunbeams.
  float softDisc = max(fillw(dSun, 0.16), EDGE * 0.72 * halo(max(dSun, 0.0), 0.2 + 0.1 * warm));
  float softRays = rayWave * rayReach * (0.28 + 0.38 * warm) * EDGE;
  float softHorizon = (1.0 - smoothstep(0.0, 0.36 + 0.14 * warm, abs(uv.y - horizonY)))
    * smoothstep(p_rx * 0.94, p_rx * 0.38, abs(uv.x)) * (0.24 + 0.3 * warm) * EDGE;
  float softA = clamp(max(softDisc, max(softRays, softHorizon)), 0.0, 1.0) * aboveHorizon * edgeFade;

  // Flat themes (toon & pixel): clean cel-shaded rising sun disc + concentric stepped dawn halo ring (zero dither!).
  float flatSun = fillw(dSun, 0.12);
  float flatRing = fillw(abs(r - (rSun + 0.075 + 0.04 * warm)) - (0.022 + 0.016 * warm), 0.1);
  // Subtle crisp horizon dawn arch behind the plain.
  float dArch = length(vec2((uv.x - sunX * 0.45) * 0.78, (uv.y - horizonY) * 1.35)) - (0.42 + 0.16 * warm);
  float flatArch = fillw(dArch, 0.14);
  float flatA = clamp(max(flatSun, max(flatRing, flatArch)), 0.0, 1.0) * aboveHorizon;

  float a = mix(softA, flatA, flatMode);

  // Colour layers: c2 (primary) outer dawn wash, c0 (accent) warm sunrise corona & rays, c1 (core) hot sun disc!
  vec3 softCol = mix(c2, c0, clamp(softRays * 1.4 + 0.55 * (1.0 - smoothstep(rSun, rHalo * 1.3, r)), 0.0, 1.0));
  softCol = mix(softCol, c1, clamp(fillw(dSun, 0.18) * 0.88 + 0.3 * halo(max(dSun, 0.0), 0.12), 0.0, 1.0));

  vec3 flatCol = mix(c2, c0, clamp(flatRing + 0.55 * fillw(dHalo, 0.14), 0.0, 1.0));
  flatCol = mix(flatCol, c1, flatSun);
  // Ink only the outer arch/sun rim subtly on toon.
  flatCol = mix(flatCol, inked(flatCol, min(dSun, dArch)), clamp(flatA, 0.0, 1.0));

  vec3 col = mix(softCol, flatCol, flatMode);
  return vec4(col, a);
}`,
});

/** The wide salt plain beneath the Corvane intake stacks, luminous so long cast shadows read crisply. */
export const saltPlainBase = defineShape({
  name: 'salt-plain-base',
  about:
    'A broad terraced salt plain plateau shading from c1 cool foreground salt to c0 and c2 sunlit dawn horizon.',
  thin: '',
  params: {
    rx: 0.9,
    ry: 0.34,
    yOff: -0.38,
    /** 0.05 cool pre-dawn .. 1.0 bright warm dawn horizon. */
    warmth: 0.6,
    /** Shadow cast direction (-1 left .. +1 right). */
    sunDir: 0.55,
    /** 1 for cycling dawn breath, 0 for static/intro. */
    cycles: 1,
    /** Per-play phase 0..1. */
    phase: 0,
  },
  glsl: `${STACKS_GLSL}
vec4 shape(vec2 uv) {
  float d = apsPlainSdf(uv, p_rx, p_ry, p_yOff);
  float inside = fill(d);
  float flatMode = 1.0 - smoothstep(0.15, 0.3, EDGE);

  float climb = p_cycles > 0.5 ? (0.5 - 0.5 * cos(6.2831853 * U)) : 0.0;
  float warm = clamp(p_warmth * (0.76 + 0.34 * climb), 0.0, 1.0);

  float sunSide = p_sunDir >= 0.0 ? -1.0 : 1.0;
  float across = clamp(0.5 + sunSide * (uv.x / max(p_rx * 1.4, 0.1)), 0.0, 1.0);
  float backEdge = clamp((uv.y - (p_yOff - p_ry)) / max(p_ry * 1.85, 0.1), 0.0, 1.0);

  // Subtle salt-crust ridge texture across the desert flat.
  float ridge = smoothstep(0.42, 0.84, vnoise(vec2(uv.x * 5.0 + p_phase * 4.0, uv.y * 13.0)));
  float bandStep = mix(backEdge, floor(backEdge * 2.99 + 0.12) / 2.0, flatMode * 0.78);

  // Bright, luminous salt flat surface (c0 primary + c2 accent dawn wash) so the dark shadows pop sharply!
  vec3 plain = mix(c1, c0, clamp(0.45 + 0.45 * bandStep + 0.25 * across * warm, 0.0, 1.0));
  plain = mix(plain, c2, clamp(pow(backEdge, 1.4) * (0.28 + 0.52 * warm) * (0.48 + 0.52 * across), 0.0, 0.82));
  plain *= 0.9 + 0.16 * ridge;

  // Crisp bright salt-crust terrace rim along the plateau edge.
  float lipD = abs(d + 0.03) - 0.014;
  float lipMask = fillw(lipD, 0.14) * inside;
  plain = mix(plain, c0, lipMask * mix(0.45, 0.65, flatMode));

  float outerGlow = EDGE * 0.3 * halo(max(d, 0.0), 0.12) * smoothstep(-0.02, 0.01, d) * (0.45 + 0.55 * warm);
  float alpha = max(inside, outerGlow);
  vec3 col = mix(c2, inked(plain, d), clamp(inside * 1.2, 0.0, 1.0));
  return vec4(col, alpha);
}`,
});

/**
 * Long dawn shadows cast by the Corvane intake towers across the salt plain.
 * As the sun climbs over the sustained cycle, the shadows visibly shorten and slide toward the stack bases.
 */
export const towerDawnShadows = defineShape({
  name: 'tower-dawn-shadows',
  about:
    'Long tapering shadows cast by up to 5 intake towers across the salt plain, shortening and sliding toward the stacks as the dawn sun climbs.',
  thin: '',
  params: {
    rx: 0.9,
    ry: 0.34,
    yOff: -0.38,
    /** Number of towers (1..5). */
    count: 3,
    /** Horizontal span of the tower row inside the quad. */
    span: 0.48,
    /** Shadow length multiplier (0.35..1.8). */
    shadowLen: 1.0,
    /** Direction shadows stretch (-1 left .. +1 right). */
    sunDir: 0.55,
    /** Base tower height in uv units (sets shadow proportions). */
    towerH: 0.62,
    /** 1 for cycling sun climb, 0 for static/reduced. */
    cycles: 1,
    /** Opening progress 0..1 (scales shadow unfurl on intro). */
    unfurl: 1,
    /** Per-play phase 0..1. */
    phase: 0,
  },
  glsl: `${STACKS_GLSL}
vec4 shape(vec2 uv) {
  float dPlain = apsPlainSdf(uv, p_rx, p_ry, p_yOff);
  float plainClip = fill(dPlain + 0.022);
  float flatMode = 1.0 - smoothstep(0.15, 0.3, EDGE);

  float n = clamp(floor(p_count + 0.5), 1.0, 5.0);
  // Sun climb 0 (low dawn, longest stretched shadow) -> 1 (higher sun, shortened shadow pulled close to stack base) -> 0.
  float climb = p_cycles > 0.5 ? (0.5 - 0.5 * cos(6.2831853 * U)) : 0.0;
  float lenNow = p_shadowLen * p_unfurl * (1.0 - 0.58 * climb);

  // Direction along the salt plain that each shadow stretches.
  float dirSign = p_sunDir >= 0.0 ? 1.0 : -1.0;
  float dirMag = 0.45 + 0.55 * abs(p_sunDir);
  // Azimuth slides slightly closer to the foot as the sun climbs higher.
  float tiltY = -0.32 - 0.22 * climb;
  vec2 shDir = normalize(vec2(dirSign * dirMag * 1.4, tiltY));
  vec2 shPerp = vec2(-shDir.y, shDir.x);

  float minD = 9.0;
  float alongBest = 0.0;

  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    if (fi < n) {
      vec2 tp = apsTowerPos(fi, n, p_span, p_phase);
      float footY = p_yOff + p_ry * (0.28 - 0.1 * mod(fi, 2.0));
      vec2 foot = vec2(tp.x, footY);

      float maxL = max(0.16, p_towerH * tp.y * lenNow * 1.12);
      vec2 rel = uv - foot;
      float sAlong = dot(rel, shDir);
      float sAcross = abs(dot(rel, shPerp));

      // Long tapering shadow with a subtly flared intake-crown head near the shadow tip.
      float t = clamp(sAlong / max(maxL, 1e-4), 0.0, 1.0);
      float halfW = (0.076 + 0.024 * smoothstep(0.68, 0.94, t)) * (1.0 - 0.16 * t);
      float dAlong = max(-sAlong, sAlong - maxL);
      float dBox = max(dAlong, sAcross - halfW);
      if (dBox < minD) {
        minD = dBox;
        alongBest = t;
      }
    }
  }

  // Deep role-preserving shadow (darkened c0 = secondary) so it cuts high-contrast bands across the bright salt flat!
  float shMask = fillw(minD, 0.1) * plainClip;
  float rimLine = fillw(abs(minD) - 0.01, 0.09) * plainClip;

  vec3 shCol = c0 * mix(0.24, 0.42, alongBest);
  // Crisp faint penumbra rim along the sunlit shadow border.
  shCol = mix(shCol, c1, rimLine * mix(0.32, 0.2, flatMode));

  float tipFade = mix(1.0 - 0.18 * alongBest, 1.0, flatMode);
  float a = shMask * tipFade;
  return vec4(shCol, a);
}`,
});

/**
 * The tall grey Corvane atmosphere intake processor towers: fluted steel shafts, louvred vents,
 * heavy buttress bases, and broad slatted intake crowns that warm into a pale dust colour as the sun climbs.
 */
export const intakeProcessorStacks = defineShape({
  name: 'intake-processor-stacks',
  about:
    'A row of 1 to 5 tall fluted Corvane atmosphere intake towers with louvred shafts and broad slatted crowns lit by c0, c1 and c2 dawn light.',
  thin: '',
  params: {
    ry: 0.34,
    yOff: -0.38,
    /** Number of towers (1..5). */
    count: 3,
    /** Horizontal span of the tower row inside the quad. */
    span: 0.48,
    /** Tower height in uv units. */
    towerH: 0.62,
    /** Dawn warmth 0.05..1.0: lights the crowns and sunlit flanks. */
    warmth: 0.6,
    /** Sun side (-1..+1): positive means sun illuminates the left flank and crown lip. */
    sunDir: 0.55,
    /** 1 for cycling dawn climb, 0 for static/reduced. */
    cycles: 1,
    /** Intro growth progress 0..1. */
    rise: 1,
    /** Per-play phase 0..1. */
    phase: 0,
  },
  glsl: `${STACKS_GLSL}
vec4 shape(vec2 uv) {
  float n = clamp(floor(p_count + 0.5), 1.0, 5.0);
  float flatMode = 1.0 - smoothstep(0.15, 0.3, EDGE);
  float climb = p_cycles > 0.5 ? (0.5 - 0.5 * cos(6.2831853 * U)) : 0.0;
  float warm = clamp(p_warmth * (0.7 + 0.4 * climb), 0.0, 1.0);
  float sunSide = p_sunDir >= 0.0 ? -1.0 : 1.0;

  vec4 outCol = vec4(0.0);

  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    if (fi < n) {
      vec2 tp = apsTowerPos(fi, n, p_span, p_phase);
      float footY = p_yOff + p_ry * (0.28 - 0.1 * mod(fi, 2.0));
      float h = max(0.12, p_towerH * tp.y * p_rise);
      float wBase = 0.095;
      float wTop = 0.068;

      vec2 q = uv - vec2(tp.x, footY);
      float yNorm = clamp(q.y / max(h, 1e-4), 0.0, 1.0);

      // Tapering main intake shaft + flared base plinth + broad slatted collector crown.
      float shaftW = mix(wBase, wTop, yNorm);
      float dShaft = apsBox(q - vec2(0.0, h * 0.5), vec2(shaftW, h * 0.5));
      float dPlinth = apsBox(q - vec2(0.0, h * 0.07), vec2(wBase * 1.24, h * 0.08));
      float dCrown = apsBox(q - vec2(0.0, h * 0.94), vec2(wTop * 1.5, max(h * 0.095, 0.042)));
      float dCapRim = apsBox(q - vec2(0.0, h * 1.03), vec2(wTop * 1.22, max(h * 0.028, 0.018)));
      float d = min(min(dShaft, dPlinth), min(dCrown, dCapRim));

      float inkD = d * 1.25;
      float bodyA = fillw(d, 0.09);

      // Sunlit flank vs shaded flank across each tower shaft.
      float litSide = smoothstep(-0.35, 0.55, (q.x * sunSide) / max(shaftW, 0.02));
      float litStep = mix(litSide, step(0.46, litSide), flatMode * 0.85);

      // Vertical fluting ribs + horizontal intake vent louvre slits along the upper shaft.
      float rib = 0.5 + 0.5 * cos(q.x * 95.0);
      float louvreBand = smoothstep(0.32, 0.38, yNorm) * (1.0 - smoothstep(0.8, 0.86, yNorm));
      float louvreSlit = step(0.58, fract(yNorm * 14.0)) * louvreBand * step(abs(q.x), shaftW * 0.72);

      // Lit crown collar turning pale dawn-dust colour as the sun climbs!
      float crownMask = smoothstep(0.82, 0.9, yNorm);
      float crownSlit = fillw(apsBox(q - vec2(0.0, h * 0.94), vec2(wTop * 1.15, max(h * 0.032, 0.015))), 0.06);

      // Base structural colour: shaded flank in c1 (secondary), sunlit flank in c0 (primary).
      vec3 towerCol = mix(c1 * 0.72, c0, litStep * (0.64 + 0.28 * warm));
      towerCol *= 0.9 + 0.14 * rib;
      towerCol *= 1.0 - 0.38 * louvreSlit;

      // Warm lit crown + glowing intake grille mouth turning pale dust colour with dawnWarmth & climb.
      vec3 crownTint = mix(c0, c2, 0.48 + 0.48 * warm);
      towerCol = mix(towerCol, crownTint, crownMask * (0.52 + 0.46 * warm));
      float sunEdge = smoothstep(0.55, 0.92, litSide) * (0.35 + 0.65 * crownMask);
      towerCol = mix(towerCol, c2, clamp(crownSlit * (0.58 + 0.4 * warm) + sunEdge * 0.45 * warm, 0.0, 0.95));

      float crownGlow = EDGE * 0.44 * (0.35 + 0.65 * warm) * halo(max(dCrown, 0.0), 0.1);
      float a = clamp(max(bodyA, crownGlow), 0.0, 1.0);
      vec3 finalCol = mix(c2, inked(towerCol, inkD), bodyA);

      outCol = apsOver(vec4(finalCol, a), outCol);
    }
  }
  return outCol;
}`,
});
