// Shapes for light.dancer-wood-reflection: a varnished hardwood dance floor with long staggered planks
// and flowing longitudinal wood grain, an inverted blurred dancer reflection sliced by plank seams and
// progressively softened along the wood grain, anisotropic varnish sheen streaks, and a foot-contact
// spotlight pool locked to the dancer's gliding pointe foot. All shapes are WGSL-portable (no loops,
// no non-portable builtins) and adapt cleanly between soft glowing themes and solid flat themes.
import { defineShape } from '../core/define.ts';

/**
 * Polished varnished hardwood studio floor with long horizontal floorboards, sparse staggered butt
 * joints, flowing longitudinal wood grain, subtle perspective taper and a moving bounce-light pool.
 * Colours: c0 = deep varnished hardwood planks (secondary), c1 = warm lit reflection wash (primary),
 * c2 = varnished plank bevel catchlights & wood-grain sheen (accent).
 */
export const polishedWoodFloor = defineShape({
  name: 'polished-wood-floor',
  about: 'A varnished hardwood floor patch with long staggered planks, longitudinal grain and glossy bounce light.',
  params: {
    /** Dancer horizontal glide position across the floor, -1..1. */
    glide: 0,
    /** Spin brightness pulse, 0..1. */
    pulse: 0.5,
    /** Number of horizontal wood planks across the floor (4..9). */
    planks: 6,
    /** Glossy varnish sheen strength (0.15..1.0). */
    sheen: 0.65,
    /** Reflection blur softness (0.15..1.0). */
    blur: 0.55,
    /** Half-width of the floor slab in uv. */
    halfW: 0.90,
    /** Half-height of the floor slab in uv. */
    halfH: 0.86,
    /** Per-play seed for plank grain and joint stagger, 0..1. */
    grainSeed: 0.3,
  },
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.4, EDGE);
  float asp = max(ASPECT, 0.5);

  // Subtle floor perspective trapezoid: narrower at the far footline edge, broader toward foreground.
  float ny = clamp(uv.y / max(p_halfH, 0.2), -1.2, 1.2);
  float persp = mix(1.06, 0.84, clamp(ny * 0.5 + 0.5, 0.0, 1.0));
  float localW = p_halfW * persp;
  float localH = p_halfH;

  float cornerR = min(localW * asp, localH) * 0.10;
  vec2 pw = vec2(abs(uv.x) * asp, abs(uv.y));
  vec2 bw = vec2(max(localW, 0.2) * asp, max(localH, 0.2)) - vec2(cornerR);
  vec2 q = pw - bw;
  float dFloor = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - cornerR;
  float bodyA = fill(dFloor);

  // Normalized floor coordinates (0 at far footline top, 1 at near foreground edge).
  float depth = clamp((localH - uv.y) / max(localH * 2.0, 0.2), 0.0, 1.0);
  float nx = uv.x / max(localW, 0.2);

  // Long horizontal hardwood floorboards with subtle perspective compression toward the top.
  float plankCoord = pow(depth, 0.88) * max(p_planks, 3.0);
  float plankId = floor(plankCoord);
  float plankFrac = fract(plankCoord);

  float seedOff = fract(p_grainSeed) * 11.0;
  float plankRand = hash21(vec2(plankId + 1.3, seedOff + 2.7));
  float plankRand2 = hash21(vec2(plankId + 5.1, seedOff + 7.9));

  // Fine horizontal board grooves and sparse staggered vertical end-joints (long planks, not bricks).
  float seamW = max(0.032, PIXEL * 1.05 * max(p_planks, 3.0) * 0.30);
  float hSeam = 1.0 - smoothstep(0.0, seamW, min(plankFrac, 1.0 - plankFrac));
  float buttPos = fract(nx * 0.30 + plankRand * 1.9 + 0.18);
  float vSeamW = max(0.012, PIXEL * 0.9);
  float vSeam = (1.0 - smoothstep(0.0, vSeamW, min(buttPos, 1.0 - buttPos))) * step(0.25, plankRand2);
  float seamMask = max(hSeam, vSeam * 0.42);

  // Plank bevel catchlight along the top lip of each board catching the warm overhead light.
  float bevelLip = smoothstep(0.02, 0.08, plankFrac) * (1.0 - smoothstep(0.08, 0.20, plankFrac));

  // Flowing longitudinal hardwood grain (long sweeping horizontal growth lines & subtle knots).
  float gx = nx * 2.1 + plankRand * 6.0 + seedOff;
  float gy = plankFrac * 5.2 + plankId * 3.7;
  float warp = vnoise(vec2(gx * 0.75, gy * 0.38)) * 1.85;
  float ringWave = 0.5 + 0.5 * sin(gy * 3.8 + warp * 3.1 + plankRand2 * 5.0);
  float fineGrain = vnoise(vec2(gx * 3.8, gy * 14.0 + seedOff));
  float woodGrain = clamp(ringWave * 0.62 + fineGrain * 0.38, 0.0, 1.0);

  // Warm plank-to-plank luminance variation (purely scaling c0 so any recolour works).
  float plankLuma = mix(0.74, 1.06, plankRand) * mix(0.80, 1.10, woodGrain);
  float frontVignette = mix(1.04, 0.66, smoothstep(0.18, 0.98, depth));
  float edgeVignette = mix(1.0, 0.74, pow(clamp(abs(nx), 0.0, 1.0), 2.1));

  // Warm diffuse stage reflection pool cast onto the wood under the gliding dancer.
  float poolX = (nx - p_glide * 0.55) / (0.48 + 0.16 * p_blur);
  float poolY = (depth - 0.34) / 0.46;
  float poolFalloff = exp(-(poolX * poolX + poolY * poolY * 0.95));
  float lit = 0.72 + 0.28 * p_pulse;
  float washMix = clamp(poolFalloff * (0.26 + 0.32 * p_sheen) * lit * (0.82 + 0.30 * woodGrain), 0.0, 0.62);

  // Glossy specular catch on plank bevels and grain ridges aligned with the dancer's light cone.
  float sheenBand = exp(-pow(abs((nx - p_glide * 0.55) / (0.50 + 0.20 * p_sheen)), 2.0)) * (1.0 - smoothstep(0.05, 0.95, depth));
  float specMix = clamp(
    bevelLip * sheenBand * (0.20 + 0.40 * p_sheen) * lit
    + smoothstep(0.66, 0.95, woodGrain) * sheenBand * 0.26 * p_sheen,
    0.0,
    0.68
  );

  // Soft theme shading: deep wood planks (c0) -> warm light bounce (c1) -> glossy bevel sheen (c2).
  vec3 softCol = c0 * clamp(plankLuma * frontVignette * edgeVignette, 0.34, 1.08);
  softCol = mix(softCol, c1, washMix);
  softCol = mix(softCol, c2, specMix);
  softCol *= mix(1.0, 0.40, seamMask * 0.85);

  // Flat themes (toon & pixel): crisp cel-shaded long hardwood planks, visible longitudinal grain streaks, restrained bounce pool.
  float celPlankAlt = mix(0.80, 1.04, step(0.45, plankRand));
  float celGrainStreak = step(0.66, woodGrain) * 0.14 - step(woodGrain, 0.28) * 0.09;
  float celPool = step(poolX * poolX * 1.15 + poolY * poolY * 0.95, 0.48 + 0.20 * p_sheen);
  float celBevel = step(0.55, bevelLip) * step(abs(nx - p_glide * 0.55), 0.62);
  vec3 flatCol = c0 * clamp(celPlankAlt + celGrainStreak, 0.65, 1.15);
  flatCol = mix(flatCol, c1, celPool * 0.24);
  flatCol = mix(flatCol, c2, clamp(celBevel * (0.42 + 0.36 * p_sheen), 0.0, 0.78));
  flatCol *= mix(1.0, 0.48, step(0.48, seamMask));

  vec3 surfaceCol = mix(flatCol, softCol, soft);
  surfaceCol = inked(surfaceCol, dFloor);

  // Tight soft rim glow on soft themes only; zero translucent bleed in flat themes.
  float edgeFade = (1.0 - smoothstep(0.88, 0.99, abs(uv.x))) * (1.0 - smoothstep(0.88, 0.99, abs(uv.y)));
  float spillA = soft * (0.04 + 0.08 * p_sheen) * halo(max(dFloor, 0.0), 0.045) * edgeFade;
  float cover = max(bodyA, spillA);
  vec3 outCol = mix(mix(c0, c1, 0.4), surfaceCol, clamp(bodyA / max(cover, 1e-4), 0.0, 1.0));
  return vec4(outCol, cover);
}`,
});

/**
 * Inverted blurred reflection of a gliding, turning ballet dancer stretched vertically down across
 * polished hardwood planks. Built with expressive readable dancer proportions (pointe foot at top
 * contact line, lifted arabesque leg, billowing flowing skirt with trailing flare, cinched waist,
 * sweeping arched ballet arms, tilted head with hair bun) and progressive optical wood-grain blur
 * plus crisp plank-seam offsets as the reflection deepens.
 * Colours: c0 = main blurred dancer silhouette & skirt (primary), c1 = luminous dress edge & blurred
 * horizontal smear echoes (accent), c2 = crisp foot-contact & inner bodice sheen (core, or primary if part-recoloured).
 */
export const dancerWoodReflection = defineShape({
  name: 'dancer-wood-reflection',
  about: 'An inverted blurred reflection of a gliding dancer broken by wood plank seams and softened along the grain.',
  params: {
    /** Dancer horizontal glide position across the floor, -1..1. */
    glide: 0,
    /** Cosine of the dancer turn angle, -1..1. */
    turnCos: 0.8,
    /** Sine of the dancer turn angle, -1..1. */
    turnSin: 0.4,
    /** Sway motion amplitude, 0.15..1.0. */
    swayAmp: 0.62,
    /** Optical blur and wood-grain horizontal smear strength, 0.15..1.0. */
    blur: 0.55,
    /** Number of wood planks slicing across the reflection, 4..9. */
    planks: 6,
    /** Per-play seed for plank misalignment and grain smear, 0..1. */
    grainSeed: 0.3,
  },
  glsl: `float sdSeg(vec2 p, vec2 a, vec2 b, float rA, float rB) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(rA, rB, h);
}

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float sdDancer(vec2 p, float glide, float tc, float ts, float amp) {
  // Translate figure smoothly with the dancer's waltz glide across the wooden floor.
  vec2 q = vec2(p.x - glide * 0.42, p.y);

  // Expressive leaning & turning sway: negative y extends deeper into the reflection.
  // y = +0.72 is the pointe foot touching the wood floor; y = -0.68 is the raised overhead hand tip!
  float lean = (tc * 0.10 + ts * 0.06) * amp;
  float trail = -glide * 0.16 * amp;

  // 1. Standing pointe leg anchored near y = +0.70 down to the hip at y = +0.28.
  vec2 foot = vec2(0.0, 0.70);
  vec2 knee = vec2(lean * 0.35 + 0.03 * ts, 0.48);
  vec2 hip = vec2(lean * 0.55, 0.25);
  float dStand = min(
    sdSeg(q, foot, knee, 0.034, 0.048),
    sdSeg(q, knee, hip, 0.048, 0.064)
  );

  // 2. Gracefully extended arabesque / attitude leg sweeping cleanly outward as she turns!
  float kickDir = tc * (0.42 + 0.18 * amp);
  vec2 knee2 = vec2(hip.x + kickDir * 0.58, 0.37 + 0.07 * ts * amp);
  vec2 toe2 = vec2(hip.x + kickDir * 1.15, 0.52 - 0.07 * ts * amp);
  float dKick = min(
    sdSeg(q, hip, knee2, 0.056, 0.044),
    sdSeg(q, knee2, toe2, 0.044, 0.030)
  );

  // 3. Flowing curved ballet skirt / dress: billowing arched hem (wide at +0.26) tapering smoothly to waist (-0.06).
  // Built from overlapping smooth elliptical/tapered wedges so it flows like fabric, never a rigid rectangle!
  vec2 waist = vec2(hip.x * 0.82 - lean * 0.15, -0.05);
  vec2 hemL = vec2(hip.x - 0.24 - 0.07 * abs(tc) * amp + trail, 0.24 + 0.03 * ts);
  vec2 hemR = vec2(hip.x + 0.24 + 0.07 * abs(tc) * amp + trail, 0.24 - 0.03 * ts);
  vec2 hemC = vec2(hip.x + trail * 0.8, 0.28);
  float dSkirtL = sdSeg(q, waist, hemL, 0.062, 0.088);
  float dSkirtR = sdSeg(q, waist, hemR, 0.062, 0.088);
  float dSkirtC = sdSeg(q, waist, hemC, 0.068, 0.135);
  float dSkirt = smin(smin(dSkirtL, dSkirtR, 0.09), dSkirtC, 0.08);

  // 4. Slender arched torso from cinched waist (-0.05) down to shoulders (-0.29).
  vec2 chest = vec2(waist.x - lean * 0.45, -0.28);
  float dTorso = sdSeg(q, waist, chest, 0.064, 0.086);

  // 5. Expressive sweeping ballet arms (port de bras) thick enough to read clearly in toon & pixel!
  // Arm 1: high overhead crown arch (reaches DOWN to -0.68 in the inverted reflection!).
  float armOpen = 0.30 + 0.14 * amp;
  vec2 shL = chest + vec2(-0.085, -0.01);
  vec2 elbL = chest + vec2(-armOpen * (0.72 + 0.38 * tc), -0.22 - 0.05 * ts * amp);
  vec2 tipL = chest + vec2(-armOpen * (0.20 + 0.32 * tc) + 0.10 * ts, -0.40 - 0.05 * tc * amp);
  float dArmL = min(
    sdSeg(q, shL, elbL, 0.044, 0.038),
    sdSeg(q, elbL, tipL, 0.038, 0.028)
  );

  // Arm 2: wide open lyrical sweep out to the side, counter-balancing the lifted leg!
  vec2 shR = chest + vec2(0.085, -0.01);
  vec2 elbR = chest + vec2(armOpen * (0.82 - 0.36 * ts), -0.04 + 0.09 * tc * amp);
  vec2 tipR = chest + vec2(armOpen * (1.38 - 0.30 * ts), 0.08 + 0.12 * tc * amp);
  float dArmR = min(
    sdSeg(q, shR, elbR, 0.044, 0.036),
    sdSeg(q, elbR, tipR, 0.036, 0.026)
  );

  // 6. Neck, tilted head and subtle ballet hair bun (chignon) for unmistakable dancer silhouette!
  vec2 headPos = chest + vec2(-lean * 0.55 + 0.035 * ts, -0.175);
  vec2 hp = (q - headPos) / vec2(0.088, 0.102);
  float dHead = (length(hp) - 1.0) * 0.088;
  vec2 bunPos = headPos + vec2(0.072 * (tc >= 0.0 ? -1.0 : 1.0), -0.068);
  float dBun = length(q - bunPos) - 0.046;
  float dNeck = sdSeg(q, chest, headPos, 0.040, 0.036);

  float dLegs = smin(dStand, dKick, 0.035);
  float dBody = smin(dLegs, dSkirt, 0.05);
  dBody = smin(dBody, dTorso, 0.045);
  dBody = smin(dBody, min(dArmL, dArmR), 0.04);
  dBody = smin(dBody, smin(dNeck, smin(dHead, dBun, 0.022), 0.028), 0.03);
  return dBody;
}

vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.4, EDGE);
  float seedOff = fract(p_grainSeed) * 13.0;

  // Depth down the reflection from the dancer's pointe foot at y = +0.72 (0 = feet, 1 = raised overhead hand).
  float depth = clamp((0.74 - uv.y) / 1.54, 0.0, 1.0);

  // Match the hardwood plank cadence so each board subtly shifts and slices the reflection!
  float floorDepth = clamp((0.86 - uv.y) / 1.72, 0.0, 1.0);
  float plankCoord = pow(floorDepth, 0.88) * max(p_planks, 3.0);
  float plankId = floor(plankCoord);
  float plankFrac = fract(plankCoord);
  float plankJitter = (hash21(vec2(plankId + 2.1, seedOff + 4.3)) - 0.5) * (0.028 + 0.052 * p_blur) * (0.20 + 0.80 * depth);

  // Fine horizontal wood-grain optical wobble that grows stronger deeper in the reflection.
  float grainWave = (vnoise(vec2(uv.y * 28.0 + seedOff, uv.x * 2.4 + p_turnSin * 0.5)) - 0.5) * 2.0;
  float grainShift = grainWave * (0.014 + 0.048 * p_blur) * (0.16 + 0.84 * depth);

  vec2 refP = vec2(uv.x + plankJitter + grainShift, uv.y);

  // Evaluate dancer SDF at centre and two horizontally smeared offsets for real anisotropic wood blur.
  float smearDx = (0.022 + 0.110 * p_blur) * (0.20 + 0.80 * depth);
  float dC = sdDancer(refP, p_glide, p_turnCos, p_turnSin, p_swayAmp);
  float dL = sdDancer(refP - vec2(smearDx, 0.0), p_glide, p_turnCos, p_turnSin, p_swayAmp);
  float dR = sdDancer(refP + vec2(smearDx, 0.0), p_glide, p_turnCos, p_turnSin, p_swayAmp);

  // Narrow plank seam break where wooden board grooves interrupt the reflection cleanly.
  float seamGap = 1.0 - smoothstep(0.0, max(0.036, PIXEL * 1.05), min(plankFrac, 1.0 - plankFrac));

  // ---- Soft themes (neon, mixed): genuine progressive optical blur along the varnished wood.
  float blurWidth = (0.016 + 0.068 * p_blur) + depth * (0.042 + 0.145 * p_blur);
  float cSoft = smoothstep(blurWidth, -blurWidth * 0.45, dC);
  float lSoft = smoothstep(blurWidth * 1.25, -blurWidth * 0.35, dL);
  float rSoft = smoothstep(blurWidth * 1.25, -blurWidth * 0.35, dR);
  float blurProfile = cSoft * 0.58 + (lSoft + rSoft) * 0.21;

  // Reflections soften as they stretch away from the feet, while keeping strong contrast on light & dark backdrops.
  float depthFade = mix(0.98, 0.60, pow(depth, 1.15));
  float seamCut = mix(1.0, 0.32, seamGap * (0.45 + 0.45 * depth));
  float woodStreaks = 0.82 + 0.18 * sin(uv.y * (36.0 + p_planks * 3.0) + seedOff * 5.0);
  float edgeFade = (1.0 - smoothstep(0.86, 0.99, abs(uv.x))) * (1.0 - smoothstep(0.86, 0.99, abs(uv.y)));
  float softA = clamp(blurProfile * depthFade * seamCut * edgeFade, 0.0, 1.0);

  // Soft colour grading: outer smeared skirt/halo (c1) -> rich dancer silhouette (c0) -> bright contact/bodice (c2).
  float coreInner = smoothstep(blurWidth * 0.32, -0.028, dC) * mix(1.0, 0.30, depth);
  float edgeRim = clamp((lSoft + rSoft) * 0.5 - cSoft * 0.35, 0.0, 1.0);
  vec3 softCol = mix(c0, c1, clamp(edgeRim * 0.88 + depth * 0.26, 0.0, 0.84));
  softCol = mix(softCol, c2, clamp(coreInner * (0.60 + 0.28 * (1.0 - depth)), 0.0, 0.84));
  softCol *= woodStreaks;

  // ---- Flat themes (toon & pixel): crisp solid stylized reflection with clean wood-blur echo & zero ghosts!
  float dFlatCore = dC - (0.005 + 0.010 * p_blur) * depth;
  // Clean horizontal wood-reflection smear echo (smoothly wider on deeper planks, no spiky high-freq teeth).
  float dSmear = min(dL, dR) + 0.018;
  float flatBodyA = fillw(dFlatCore, 0.14);
  float flatSmearA = fillw(dSmear, 0.14) * step(0.22, p_blur) * step(0.18, depth);
  float flatSeamCut = 1.0 - step(0.58, seamGap) * step(0.08, depth);
  float flatA = clamp(max(flatBodyA, flatSmearA) * flatSeamCut, 0.0, 1.0);

  // Bold cel shading on the flat dancer reflection: c1 horizontal blur echo -> c0 main dancer -> c2 upper contact highlight.
  float flatCoreMask = fillw(dC + 0.022, 0.10) * step(depth, 0.42);
  vec3 coreBodyCol = mix(c0, c2, flatCoreMask * 0.80);
  // Crisp thin ink outline on the main silhouette only, leaving the secondary blur echo light & airy.
  coreBodyCol = inked(coreBodyCol, dFlatCore * 1.95);
  vec3 flatCol = mix(c1, coreBodyCol, flatBodyA);

  float outA = mix(flatA, softA, soft);
  vec3 outCol = mix(flatCol, softCol, soft);
  return vec4(outCol, outA);
}`,
});

/**
 * Anisotropic glossy wood-varnish reflection sheen streaks running horizontally along the boards,
 * staggered across the floor to catch the dancer's movement without cluttering the waist silhouette.
 * Colours: c0 = glossy specular varnish streaks (accent), c1 = warm reflected bounce tint (primary),
 * c2 = razor specular grain catchlight (core, or primary if part-recoloured).
 */
export const woodGrainSheen = defineShape({
  name: 'wood-grain-sheen',
  about: 'Horizontal anisotropic varnish sheen streaks gliding along the wood grain under the dancer.',
  params: {
    /** Dancer horizontal glide position, -1..1. */
    glide: 0,
    /** Turn brightness pulse, 0..1. */
    pulse: 0.5,
    /** Varnish glossiness strength, 0.15..1.0. */
    sheen: 0.65,
    /** Horizontal smear/blur reach, 0.15..1.0. */
    blur: 0.55,
    /** Number of wood planks, 4..9. */
    planks: 6,
  },
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.4, EDGE);
  float lit = 0.52 + 0.48 * p_pulse;
  float reach = clamp(0.42 + 0.34 * p_sheen + 0.10 * p_blur, 0.32, 0.86);
  float thick = max((0.018 + 0.024 * p_sheen) * (0.85 + 0.20 * p_blur), PIXEL * 0.85);

  // Three staggered slender varnish ribbons along the wood boards, shifted smoothly with the dancer's glide.
  // Streak 1: upper-flank specular grain catchlight beside the standing leg.
  float x1 = uv.x - p_glide * 0.38 - 0.14;
  float ax1 = abs(x1);
  float len1 = reach * (0.76 + 0.16 * lit);
  float t1 = pow(clamp(1.0 - ax1 / max(len1, 0.1), 0.0, 1.0), 1.55);
  float h1 = max(thick * t1, PIXEL * 0.75 * step(0.18, t1));
  float d1 = max(abs(uv.y - 0.48) - h1, ax1 - len1);

  // Streak 2: mid-floor varnish sheen catching the lower skirt glow on the opposite flank.
  float x2 = uv.x - p_glide * 0.30 + 0.18;
  float ax2 = abs(x2);
  float len2 = reach * 0.68;
  float t2 = pow(clamp(1.0 - ax2 / max(len2, 0.1), 0.0, 1.0), 1.45);
  float h2 = max(thick * 0.80 * t2, PIXEL * 0.75 * step(0.20, t2));
  float d2 = max(abs(uv.y - (-0.06)) - h2, ax2 - len2);

  // Streak 3: foreground plank catchlight sweeping along the bottom board beneath the head & arm.
  float x3 = uv.x - p_glide * 0.44 - 0.06;
  float ax3 = abs(x3);
  float len3 = reach * 0.62;
  float t3 = pow(clamp(1.0 - ax3 / max(len3, 0.1), 0.0, 1.0), 1.45);
  float h3 = max(thick * 0.68 * t3, PIXEL * 0.75 * step(0.22, t3));
  float d3 = max(abs(uv.y - (-0.64)) - h3, ax3 - len3);

  float dAll = min(d1, min(d2, d3));
  float bodyA = fillw(dAll, max(thick * 1.4, 0.04));

  // Fine bright specular filament inside the top streak.
  float dSpine = max(abs(uv.y - 0.48) - max(h1 * 0.34, PIXEL * 0.5), ax1 - len1 * 0.68);
  float spineMask = fillw(dSpine, max(thick * 0.85, 0.035));

  // Restrained soft anisotropic varnish glow on soft themes only.
  float edgeFade = (1.0 - smoothstep(0.82, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.82, 0.98, abs(uv.y)));
  float g1 = soft * (0.12 + 0.22 * p_sheen) * lit * exp(-pow(abs((uv.y - 0.48) / max(thick * 2.0, 0.045)), 2.0)) * exp(-pow(ax1 / max(len1 * 0.76, 0.14), 2.0)) * edgeFade;
  float g2 = soft * (0.09 + 0.16 * p_sheen) * lit * exp(-pow(abs((uv.y + 0.06) / max(thick * 1.7, 0.04)), 2.0)) * exp(-pow(ax2 / max(len2 * 0.76, 0.14), 2.0)) * edgeFade;
  float g3 = soft * (0.08 + 0.14 * p_sheen) * lit * exp(-pow(abs((uv.y + 0.64) / max(thick * 1.6, 0.04)), 2.0)) * exp(-pow(ax3 / max(len3 * 0.76, 0.14), 2.0)) * edgeFade;
  float glowA = max(g1, max(g2, g3));

  float cover = max(bodyA, glowA);
  float isMid = step(min(d2, d3), d1);
  vec3 bodyCol = mix(mix(c0, c2, spineMask * (0.50 + 0.30 * p_pulse)), mix(c1, c0, 0.62), isMid);
  vec3 glowCol = mix(c1, c0, 0.55);
  vec3 outCol = mix(glowCol, bodyCol, clamp(bodyA / max(cover, 1e-4), 0.0, 1.0));
  return vec4(outCol, cover);
}`,
});

/**
 * Illuminated foot-contact reflection pool and pivot glint anchored in the same quad space as the
 * wood floor & reflection so it glides in exact lockstep with the dancer's pointe foot and shrinks
 * cleanly into the floor on stop() without detaching.
 * Colours: c0 = elliptical spotlight rim (accent), c1 = warm wood bounce pool (primary),
 * c2 = bright foot-contact pinpoint glint (core, or primary if part-recoloured).
 */
export const dancerContactPool = defineShape({
  name: 'dancer-contact-pool',
  about: 'A glossy elliptical foot-contact spotlight pool and pivot glint anchored at the dancer reflection footline.',
  params: {
    /** Dancer horizontal glide position, -1..1. */
    glide: 0,
    /** Turn shimmer pulse, 0..1. */
    pulse: 0.5,
    /** Varnish glossiness strength, 0.15..1.0. */
    sheen: 0.65,
    /** Optical blur softness, 0.15..1.0. */
    blur: 0.55,
  },
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.4, EDGE);
  float lit = 0.62 + 0.38 * p_pulse;
  // Exact match to the pointe foot location (x = glide * 0.42, y = +0.70) inside the reflection quad!
  vec2 p = uv - vec2(p_glide * 0.42, 0.69);

  // Perspective elliptical stage-light contact pool right around the pointe foot.
  float rx = clamp(0.32 + 0.14 * p_sheen, 0.24, 0.46);
  float ry = clamp(0.044 + 0.020 * p_blur, 0.036, 0.072);
  float dPool = (length(vec2(p.x / rx, p.y / ry)) - 1.0) * min(rx, ry);

  // Crisp bright foot-pivot glint at the exact point of reflection contact.
  float crx = clamp(0.13 + 0.05 * lit, 0.09, 0.20);
  float cry = clamp(0.024 + 0.010 * lit, 0.020, 0.042);
  float dPivot = (length(vec2(p.x / crx, p.y / cry)) - 1.0) * min(crx, cry);

  float edgeFade = (1.0 - smoothstep(0.86, 0.99, abs(uv.x))) * (1.0 - smoothstep(0.86, 0.99, abs(uv.y)));

  // Soft theme: smooth elliptical contact reflection pool + bright pointe glint.
  float softPool = exp(-pow(length(vec2(p.x / (rx * 0.95), p.y / (ry * 1.25))), 2.1)) * (0.46 + 0.36 * p_sheen) * lit;
  float softPivot = (1.0 - smoothstep(-0.008, 0.032, dPivot)) * (0.82 + 0.18 * p_pulse);
  float softA = clamp(max(softPool, softPivot) * edgeFade, 0.0, 1.0);
  vec3 softCol = mix(c1, c0, clamp(softPool * 1.2, 0.0, 1.0));
  softCol = mix(softCol, c2, clamp(softPivot * 0.90, 0.0, 1.0));

  // Flat theme (toon & pixel): un-inked glossy light pad & pinpoint glint so it reads as light sheen, not a plate.
  float flatPoolA = fillw(dPool, 0.08);
  float flatPivotA = fillw(dPivot, 0.06);
  float flatA = clamp(max(flatPoolA, flatPivotA), 0.0, 1.0);
  vec3 flatCol = mix(c1, c0, 0.65);
  flatCol = mix(flatCol, c2, flatPivotA * 0.92);

  return vec4(mix(flatCol, softCol, soft), mix(flatA, softA, soft));
}`,
});
