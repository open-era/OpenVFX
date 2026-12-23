// Shapes for ambient.cuckoo-clock-hour-figures: a painted Black Forest cuckoo-clock chalet and wooden parade stage,
// a carved villager procession with stretching overhead lamp shadows, and a swinging brass pendulum.
import { defineShape } from '../core/define.ts';

const CUCKOO_GLSL = `
float ckRBoxSd(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float ckSegSd(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
float ckTriSd(vec2 p, float w, float h) {
  vec2 q = vec2(abs(p.x), p.y);
  vec2 e = vec2(w, -h);
  vec2 a = q - e * clamp(dot(q, e) / max(dot(e, e), 1e-5), 0.0, 1.0);
  vec2 b = q - vec2(clamp(q.x, 0.0, w), -h);
  float s = -sign(e.y);
  vec2 d = min(
    vec2(dot(a, a), s * (q.x * e.y - q.y * e.x)),
    vec2(dot(b, b), s * (q.y + h))
  );
  return -sqrt(d.x) * sign(d.y);
}
vec4 ckOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}`;

/**
 * Carved painted cuckoo-clock chalet cabinet, twin arched parade doorways, wide wooden balcony stage deck,
 * decorative clock dial medallion, and overhead brass stage lamp casting a warm cone behind the figures.
 * c0: carved chalet timber & roof eaves (secondary), c1: lit wooden floorboards & clock dial (primary), c2: brass lamp, chalet roof trim & balcony apron (accent).
 */
export const cuckooClockStage = defineShape({
  name: 'cuckoo-clock-stage',
  about: 'A painted wooden cuckoo-clock chalet facade, twin doorway huts, balcony stage and overhead brass lamp.',
  params: {
    /** Horizontal span scale of the wooden parade stage (0.65..1.25). */
    stageLen: 1,
    /** Warmth and intensity of the central overhead lamp cone (0.25..2.0). */
    lamp: 1,
    /** Clock dial hand progress over the loop (0..1). */
    phase: 0,
    /** 1 for flat themes (fx.look.solid > 0); 0 for soft themes. */
    solid: 0,
  },
  glsl: `${CUCKOO_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float edgeFade = 1.0 - smoothstep(0.86, 0.98, max(abs(uv.x), abs(uv.y)));
  float halfW = clamp(0.66 * p_stageLen, 0.42, 0.80);

  // Carved wooden chalet wall backing & peaked alpine gable roof with generous accent eaves.
  float dBackWall = ckRBoxSd(uv - vec2(0.0, 0.10), vec2(halfW * 0.93, 0.32), 0.022);
  float dRoof = ckTriSd(uv - vec2(0.0, 0.78), halfW * 1.06, 0.37);
  float dRoofTrim = abs(dRoof) - max(0.038, 1.15 * PIXEL);

  // Wide wooden parade floorboards & carved scalloped balcony apron below.
  float dStageDeck = ckRBoxSd(uv - vec2(0.0, -0.255), vec2(halfW, 0.062), 0.016);
  float dStageApron = ckRBoxSd(uv - vec2(0.0, -0.345), vec2(halfW * 0.88, 0.042), 0.016);
  float dStage = min(dStageDeck, dStageApron);

  // Tall twin arched doorway openings at left and right ends where carved villagers emerge and re-enter.
  float doorX = halfW * 0.78;
  float dDoorL = ckRBoxSd(uv - vec2(-doorX, 0.015), vec2(0.086, 0.210), 0.076);
  float dDoorR = ckRBoxSd(uv - vec2(doorX, 0.015), vec2(0.086, 0.210), 0.076);
  float dDoors = min(dDoorL, dDoorR);
  float dDoorFrames = min(
    ckRBoxSd(uv - vec2(-doorX, 0.018), vec2(0.114, 0.236), 0.092),
    ckRBoxSd(uv - vec2(doorX, 0.018), vec2(0.114, 0.236), 0.092)
  );

  // Decorative round cuckoo-clock dial medallion nestled under the carved gable peak.
  vec2 dialP = uv - vec2(0.0, 0.55);
  float dDial = length(dialP) - 0.112;
  float dDialRim = abs(dDial) - max(0.022, 0.95 * PIXEL);
  float angM = p_phase * 6.2831853;
  vec2 handM = vec2(sin(angM), cos(angM)) * 0.076;
  float dHandM = ckSegSd(dialP, vec2(0.0), handM) - max(0.012, 0.8 * PIXEL);
  float dHandH = ckSegSd(dialP, vec2(0.0), vec2(0.042, 0.038)) - max(0.014, 0.85 * PIXEL);
  float dHands = min(dHandM, dHandH);

  // Overhead hanging brass stage lamp centered high above the marching villagers.
  float dLampStem = ckSegSd(uv, vec2(0.0, 0.42), vec2(0.0, 0.34)) - max(0.014, 0.85 * PIXEL);
  float dLampHood = ckTriSd(uv - vec2(0.0, 0.365), 0.105, 0.062);
  float dLampBulb = length(uv - vec2(0.0, 0.295)) - 0.034;
  float dLamp = min(dLampStem, min(dLampHood, dLampBulb));

  // Complete architectural chalet silhouette.
  float dChalet = min(min(dBackWall, dRoof), min(dStage, dLamp));
  float inChaletSoft = fillw(dChalet, 0.12) * edgeFade;
  float inChaletFlat = fill(dChalet);

  // Warm overhead triangular lamp cone cast onto the back wall strictly behind the marching villagers.
  float coneY = clamp((0.295 - uv.y) / 0.50, 0.0, 1.0);
  float coneW = 0.055 + coneY * (0.34 + 0.10 * clamp(p_lamp, 0.25, 2.0));
  float inConeY = step(-0.20, uv.y) * step(uv.y, 0.295);
  float coneSoft = smoothstep(coneW, coneW * 0.16, abs(uv.x)) * inConeY * smoothstep(-0.22, -0.14, uv.y);

  // Horizontal wood plank grooves across the chalet wall.
  float plankLine = (1.0 - smoothstep(0.002, 0.014, abs(fract(uv.y * 10.0) - 0.5) * 0.08));

  // Soft-theme richly shaded wooden chalet with crisp contrast on both dark and light backdrops.
  float mWall = fillw(dBackWall, 0.12);
  float mRoof = fillw(dRoof, 0.12);
  float mRoofTrim = fillw(dRoofTrim, 0.12);
  float mDoorFrames = fillw(dDoorFrames, 0.12);
  float mDoors = fillw(dDoors, 0.10);
  float mDeck = fillw(dStageDeck, 0.12);
  float mApron = fillw(dStageApron, 0.12);

  vec3 wallRgb = mix(c0 * 0.44, c0 * 0.68, 0.35 + 0.55 * smoothstep(-0.20, 0.35, uv.y));
  wallRgb = mix(wallRgb, c0 * 0.26, plankLine * 0.48);
  vec3 bodyRgb = mix(wallRgb, mix(c0 * 0.52, c2 * 0.72, 0.24), mRoof);
  bodyRgb = mix(bodyRgb, mix(c2, c2 * 0.82, 0.2), mRoofTrim * 0.96);
  bodyRgb = mix(bodyRgb, mix(c2 * 0.85, c1 * 0.85, 0.28), mDoorFrames * 0.95);
  bodyRgb = mix(bodyRgb, c0 * 0.14, mDoors * 0.98);
  // Subtle warm lamp glow painted onto the chalet wall behind the marching troupe.
  float wallBeam = coneSoft * mWall * (1.0 - mDoors) * clamp(0.18 + 0.18 * p_lamp, 0.12, 0.46);
  bodyRgb = mix(bodyRgb, mix(c1, c2, 0.45), wallBeam);
  // Bright illuminated wooden floorboards directly under the lamp so dark stretching shadows pop sharply.
  float stageLit = (1.0 - smoothstep(0.0, 0.62, abs(uv.x))) * clamp(0.50 + 0.38 * p_lamp, 0.35, 1.0);
  vec3 deckRgb = mix(mix(c0 * 0.65, c1 * 0.82, 0.72), c1, stageLit);
  bodyRgb = mix(bodyRgb, deckRgb, mDeck);
  bodyRgb = mix(bodyRgb, c2 * 0.88, mApron * 0.95);
  // Clock dial medallion & crisp dark hands.
  bodyRgb = mix(bodyRgb, c1, fillw(dDial, 0.12));
  bodyRgb = mix(bodyRgb, c2 * 0.88, fillw(dDialRim, 0.12));
  bodyRgb = mix(bodyRgb, c0 * 0.16, fillw(dHands, 0.10));
  // Overhead brass lamp hood & warm bulb.
  bodyRgb = mix(bodyRgb, c2 * 0.9, fillw(min(dLampStem, dLampHood), 0.12));
  bodyRgb = mix(bodyRgb, mix(c1, c2, 0.25), fillw(dLampBulb, 0.14));
  // Crisp darkened architectural contour on soft themes so the chalet reads clearly on light backgrounds too.
  float softEdge = smoothstep(-0.024, 0.004, dChalet) * 0.62;
  bodyRgb = mix(bodyRgb, c0 * 0.18, softEdge);

  float rimHalo = (1.0 - S) * EDGE * 0.14 * halo(max(dChalet, 0.0), 0.048) * edgeFade;
  vec4 softCol = vec4(mix(c0 * 0.7, c2, 0.5), rimHalo);
  softCol = ckOver(vec4(bodyRgb, inChaletSoft * 0.98), softCol);

  // Flat-theme crisp cel-shaded chalet stage (lamp beam kept subtle behind the figures so pixel villagers never wash out).
  float flatCone = step(abs(uv.x), coneW * 0.72) * inConeY * fill(dBackWall) * (1.0 - fill(dDoors));
  vec3 flatRgb = c0 * 0.78;
  flatRgb = mix(flatRgb, mix(c0, c1, 0.45), flatCone * clamp(0.45 + 0.22 * p_lamp, 0.35, 0.85));
  flatRgb = mix(flatRgb, c0, fill(dRoof));
  flatRgb = mix(flatRgb, c2, fill(dRoofTrim));
  flatRgb = mix(flatRgb, c2, fill(dDoorFrames));
  flatRgb = mix(flatRgb, c0 * 0.34, fill(dDoors));
  flatRgb = mix(flatRgb, c1, fill(dStageDeck));
  flatRgb = mix(flatRgb, c2, fill(dStageApron));
  flatRgb = mix(flatRgb, c1, fill(dDial));
  flatRgb = mix(flatRgb, c2, fill(dDialRim));
  flatRgb = mix(flatRgb, c0 * 0.35, fill(dHands));
  flatRgb = mix(flatRgb, c2, fill(dLamp));
  vec4 flatCol = vec4(inked(flatRgb, dChalet), inChaletFlat);

  return mix(softCol, flatCol, S);
}`,
});

/**
 * Single-file procession of 2 to 6 large carved wooden villagers stepping out of the left doorway,
 * marching cleanly across the lit balcony stage with distinct gaps, and entering the right doorway.
 * c0: lit villager cloak (primary), c1: carved face & lantern/rim highlight (core), c2: painted alternate tunic & cap (accent).
 */
export const cuckooMarchFigures = defineShape({
  name: 'cuckoo-march-figures',
  about: 'A marching single-file parade of carved wooden villagers with stretching overhead lamp shadows.',
  params: {
    /** Number of marching carved figures (2..6). */
    count: 4,
    /** Normalized procession loop progress (0..1). */
    phase: 0,
    /** Horizontal span scale matching the wooden stage (0.65..1.25). */
    stageLen: 1,
    /** Length of each figure shadow stretching away from the centre lamp (0.25..1.85). */
    shadow: 1,
    /** Rhythmic vertical marching step bob amplitude (0.0..1.5). */
    bob: 1,
    /** 1 for flat themes; 0 for soft themes. */
    solid: 0,
  },
  glsl: `${CUCKOO_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float edgeFade = 1.0 - smoothstep(0.86, 0.98, max(abs(uv.x), abs(uv.y)));
  float halfW = clamp(0.66 * p_stageLen, 0.42, 0.80);
  float doorX = halfW * 0.78;
  float span = doorX + 0.075;
  float cnt = clamp(floor(p_count + 0.5), 2.0, 6.0);
  float floorY = -0.195;
  float minW = max(0.020, 0.95 * PIXEL);

  // Gently slender figures when 5-6 march together so visible gaps always remain between every villager.
  float wScale = mix(1.0, 0.82, clamp((cnt - 4.0) / 2.0, 0.0, 1.0));

  // Clip figures cleanly at the outer doorway jambs so each villager steps out of the left door and into the right door.
  float doorClipSoft = smoothstep(doorX + 0.048, doorX - 0.012, abs(uv.x));
  float doorClipFlat = step(abs(uv.x), doorX + 0.028);
  float doorClip = mix(doorClipSoft, doorClipFlat, S);

  vec4 shadowAccum = vec4(0.0);
  vec4 figAccum = vec4(0.0);

  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float isOn = step(fi + 0.5, cnt);
    float prog = fract(p_phase + fi / cnt);
    float fx = mix(-span, span, prog);

    // Gate cleanly right inside the left and right doorways so figures never pop outside the jambs.
    float doorGate = smoothstep(0.0, 0.055, prog) * (1.0 - smoothstep(0.945, 1.0, prog));
    float flatDoor = step(0.015, prog) * step(prog, 0.985);
    float vis = isOn * mix(doorGate, flatDoor, S);

    // Rhythmic wooden marching step bob and alternating foot stride.
    float stride = sin(prog * 16.0 * 3.14159265);
    float stepBob = abs(stride) * 0.028 * clamp(p_bob, 0.0, 1.5);

    // Bold stretching shadow sweeping along the lit wooden floorboards away from the central overhead lamp (x = 0).
    float shLen = (0.072 + abs(fx) * 0.45 * clamp(p_shadow, 0.2, 2.0));
    float shCenter = fx + sign(fx) * shLen * 0.52;
    float dSh = ckRBoxSd(uv - vec2(shCenter, floorY - 0.036), vec2(shLen * 0.56 + minW, max(0.024, 1.0 * PIXEL)), 0.014);
    float onDeck = smoothstep(halfW - 0.01, halfW - 0.04, abs(uv.x));
    float onDeckFlat = step(abs(uv.x), halfW - 0.025);
    float shSoftA = fillw(dSh, 0.14) * onDeck * vis * 0.86 * edgeFade;
    float shFlatA = fill(dSh) * onDeckFlat * vis * edgeFade;
    vec3 shRgb = mix(c0 * 0.15, c0 * 0.28, S);
    shadowAccum = ckOver(vec4(shRgb, mix(shSoftA, shFlatA, S)), shadowAccum);

    // Large, readable carved wooden villager (~1/3 of chalet height): striding boots, flared folk cloak, clear round head, alpine hat & forward prop.
    float alt = mod(fi, 2.0);
    vec2 fp = uv - vec2(fx, floorY + stepBob);
    fp.x /= wScale;

    float dFootL = ckRBoxSd(fp - vec2(-0.024 + stride * 0.014, 0.024), vec2(max(0.024, minW * 0.95), 0.024), 0.008);
    float dFootR = ckRBoxSd(fp - vec2(0.024 - stride * 0.014, 0.024), vec2(max(0.024, minW * 0.95), 0.024), 0.008);
    float dFeet = min(dFootL, dFootR);

    float flare = clamp((0.20 - fp.y) * 0.15, 0.0, 0.026);
    float dTunic = ckRBoxSd(fp - vec2(0.0, 0.122), vec2(max(0.048, minW * 1.45) + flare, 0.084), 0.022);
    float dHead = length(fp - vec2(0.006, 0.254)) - max(0.056, minW * 1.55);
    float dBrim = ckRBoxSd(fp - vec2(0.0, 0.306), vec2(mix(0.070, 0.060, alt), max(0.016, minW * 0.65)), 0.006);
    float dCrown = ckTriSd(fp - vec2(-0.004, mix(0.398, 0.378, alt)), mix(0.050, 0.058, alt), mix(0.092, 0.074, alt));
    float dHat = min(dBrim, dCrown);

    // Forward-facing held prop so villagers visibly face right as they march: even carries a lantern, odd carries an alpine staff.
    float dLanternArm = ckSegSd(fp, vec2(0.036, 0.152), vec2(0.080, 0.172)) - max(0.016, minW * 0.62);
    float dLantern = length(fp - vec2(0.086, 0.152)) - max(0.026, minW * 0.95);
    float dStaff = ckSegSd(fp, vec2(0.066, 0.025), vec2(0.078, 0.295)) - max(0.016, minW * 0.62);
    float dProp = mix(min(dLanternArm, dLantern), dStaff, alt);

    float dFig = min(min(dFeet, dTunic), min(min(dHead, dHat), dProp));
    float inFig = mix(fillw(dFig, 0.09), fill(dFig), S) * vis * doorClip * edgeFade;

    // Distinct alternating painted folk cloaks (primary vs accent) + bright carved face (core, lifted off dark chalet walls on light backdrops too).
    vec3 cloakRgb = mix(c0, c2, alt);
    vec3 hatRgb = mix(c2, c0, alt);
    vec3 faceBright = clamp(max(c1, mix(c0, c2, 0.5) * 1.18 + c1 * 0.28), 0.0, 1.0);
    vec3 softFaceRgb = mix(c1, faceBright, 0.72);
    vec3 softHatRgb = mix(hatRgb, max(hatRgb, c1), 0.25);
    float underLamp = (1.0 - smoothstep(0.0, 0.38, abs(fx)));

    float mHead = mix(fillw(dHead, 0.09), fill(dHead), S);
    float mHat = mix(fillw(dHat, 0.09), fill(dHat), S);
    float mProp = mix(fillw(dProp, 0.09), fill(dProp), S);
    float mFeet = mix(fillw(dFeet, 0.09), fill(dFeet), S);
    float mTunic = mix(fillw(dTunic, 0.09), fill(dTunic), S);

    vec3 figRgb = cloakRgb;
    figRgb = mix(figRgb, c0 * 0.42, mFeet * (1.0 - mTunic));
    figRgb = mix(figRgb, mix(mix(softFaceRgb, c1, S), hatRgb, alt * 0.45), mProp);
    figRgb = mix(figRgb, mix(softFaceRgb, c1, S), mHead);
    figRgb = mix(figRgb, mix(softHatRgb, hatRgb, S), mHat);

    // Gentle shadow darkening right inside the arched doorway recesses as a villager emerges or exits.
    float inArchShade = smoothstep(doorX - 0.09, doorX + 0.03, abs(uv.x));
    figRgb = mix(figRgb, figRgb * 0.58, inArchShade * 0.6);

    // Crisp dark carved contour in soft themes (kept off the inner face so bright carved heads pop clearly on light & dark!).
    float headCoreMask = fillw(dHead + 0.014, 0.08);
    float softContour = (1.0 - S) * smoothstep(-0.013, 0.003, dFig) * 0.58 * (1.0 - 0.7 * headCoreMask);
    figRgb = mix(figRgb, c0 * 0.16, softContour);
    // Subtle overhead lamp highlight on soft themes only (brightens without darkening on light backdrops).
    float lampRim = smoothstep(0.14, 0.34, fp.y) * (0.14 + 0.28 * underLamp) * (1.0 - S);
    figRgb = mix(figRgb, max(figRgb, softFaceRgb), lampRim);

    vec3 finalFigRgb = mix(figRgb, inked(figRgb, dFig), S);
    figAccum = ckOver(vec4(finalFigRgb, inFig), figAccum);
  }

  // Layer carved wooden villagers cleanly over their stretching stage shadows.
  return ckOver(figAccum, shadowAccum);
}`,
});

/**
 * Swinging carved wooden pendulum rod and polished brass bob disc hanging beneath the cuckoo-clock balcony.
 * c0: carved pendulum stem (secondary), c1: polished brass pendulum bob disc (accent), c2: specular highlight glint (core).
 */
export const cuckooPendulum = defineShape({
  name: 'cuckoo-pendulum',
  about: 'A swinging brass cuckoo-clock pendulum hanging beneath the carved balcony stage.',
  params: {
    /** Signed pendulum swing angle in radians (-0.8..+0.8). */
    angle: 0,
    /** 1 for flat themes; 0 for soft themes. */
    solid: 0,
  },
  glsl: `${CUCKOO_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float edgeFade = 1.0 - smoothstep(0.86, 0.98, max(abs(uv.x), abs(uv.y)));

  vec2 pivot = vec2(0.0, -0.34);
  float len = 0.39;
  vec2 dir = vec2(sin(p_angle), -cos(p_angle));
  vec2 bobPos = pivot + dir * len;

  float rodW = max(0.026, 1.15 * PIXEL);
  float dRod = ckSegSd(uv, pivot, bobPos) - rodW;
  float dBob = length(uv - bobPos) - 0.108;
  float dInner = length(uv - bobPos) - 0.058;
  float dAll = min(dRod, dBob);

  float inside = mix(fillw(dAll, 0.10), fill(dAll), S) * edgeFade;
  if (inside <= 0.001 && S > 0.5) return vec4(0.0);

  // Soft-theme high-contrast carved pendulum rod + metallic bob with crisp contour for light and dark backdrops.
  float rodCore = fillw(ckSegSd(uv, pivot, bobPos) - rodW * 0.48, 0.08);
  vec3 rodRgb = mix(c0 * 0.45, mix(c1, c2, 0.45), rodCore * 0.82);
  float sheen = (1.0 - smoothstep(-0.02, 0.098, length(uv - (bobPos + vec2(-0.026, 0.032)))));
  vec3 bobRgb = mix(c1 * 0.85, c2, 0.22 + 0.68 * sheen);
  vec3 softRgb = mix(rodRgb, bobRgb, fillw(dBob, 0.10));
  float softContour = smoothstep(-0.020, 0.004, dAll) * 0.68;
  softRgb = mix(softRgb, c0 * 0.16, softContour);
  float rimHalo = (1.0 - S) * EDGE * 0.20 * halo(max(dBob, 0.0), 0.065) * edgeFade;
  vec4 softCol = vec4(mix(c1, c2, 0.45), rimHalo);
  softCol = ckOver(vec4(softRgb, inside * 0.98), softCol);

  // Flat-theme crisp inked pendulum rod + bold brass bob disc with sunlit core crescent.
  vec3 flatRgb = mix(c0, c1, fill(dBob));
  flatRgb = mix(flatRgb, c2, fill(dInner) * step(-0.01, (uv.y - bobPos.y) - (uv.x - bobPos.x) * 0.5));
  vec4 flatCol = vec4(inked(flatRgb, dAll), inside);

  return mix(softCol, flatCol, S);
}`,
});
