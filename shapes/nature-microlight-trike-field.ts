// Shapes for Microlight Trike Field: a sunlit hay meadow strip whose lush grass tufts press down into
// a shallow parting fan beneath two rolling wheels and spring back upright after liftoff, plus twin
// spoked microlight trike tyres on a tubular landing-gear V-strut.
// All GLSL is WGSL-portable (no break/continue/while/switch/discard, loops <= 8 steps, guarded math).
import { defineShape } from '../core/define.ts';

/** Flat hay meadow strip with lush hay stalks that part into a shallow fan under the wheels and rebound after liftoff. */
export const microlightMeadow = defineShape({
  name: 'microlight-meadow',
  about:
    'A hay meadow strip whose grass stems part into a shallow fan around two rolling tyres and spring back upright once the tyres lift: c0 sunlit hay blades, c1 meadow clover blossoms and pressed-fan sheen, c2 warm sunlit blade tips.',
  params: {
    halfW: 2.35,
    halfH: 1.35,
    span: 3.4,
    /** Current x position of the wheels along the strip, in effect units. */
    wheelX: -1.5,
    /** Ground contact strength 0..1 (1 while rolling on the meadow, 0 once lifted). */
    contact: 1,
    /** Time elapsed since liftoff, scaled by reboundSpeed (0 while on ground, grows after liftoff). */
    rebound: 0,
    /** Height scale of standing grass blades (0.55..1.55). */
    grassH: 1,
    /** Track width scale from wheelWidth (0.6..1.6). */
    trackW: 1,
    /** 1 for flat themes, 0 for soft themes. */
    solid: 0,
  },
  thin: '',
  glsl: `
float sdMeadowBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - (b - vec2(r));
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

// Tapered curved grass blade tuft in one horizontal cell: returns signed distance in effect units and height fraction bt.
float sdBladeRow(vec2 pos, float baseLineY, float halfSpan, float freq, float tallScale, float bendDown, float splayLean, float seedRow, float px, out float outBt) {
  float xShift = pos.x + 12.0 + seedRow * 0.37;
  float cell = floor(xShift * freq);
  float localX = (fract(xShift * freq) - 0.5) / freq;
  float hRand = hash21(vec2(cell, seedRow));
  float leanRand = (hash21(vec2(cell, seedRow + 5.3)) - 0.5) * 0.24;
  float fullH = (0.36 + 0.28 * hRand) * tallScale;
  float curH = max(0.09, fullH * bendDown);
  float by = pos.y - baseLineY;
  float bt = clamp(by / curH, 0.0, 1.0);
  outBt = bt;

  // Bold tapered grass stem curving smoothly outward when flattened into a fan.
  float curveX = (splayLean + leanRand) * bt * bt * 0.55;
  float halfW = mix(max(0.088, 1.35 * px), max(0.020, 0.7 * px), bt);
  float dx = abs(localX - curveX) - halfW;
  float dy = max(-by, by - curH);
  float dSpan = abs(pos.x) - (halfSpan - 0.08);
  return max(max(dx, dy), dSpan);
}

vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  vec2 halfSize = max(vec2(p_halfW, p_halfH), vec2(0.2));
  float scaleU = max(halfSize.x, halfSize.y);
  vec2 pos = uv * halfSize;
  float px = max(PIXEL, 0.7071 * length(fwidth(uv))) * scaleU;

  float halfStrip = p_span * 0.52;
  float stripH = 0.44 + 0.14 * clamp(p_trackW, 0.6, 1.6);
  float baseLineY = -0.44;
  vec2 mp = pos - vec2(0.0, baseLineY);

  // Softly rounded flat meadow strip bed.
  float dBed = sdMeadowBox(mp, vec2(halfStrip, stripH), min(0.24, stripH * 0.65));

  // Two parallel tyre tracks along y = trackOff (far wheel) and y = -trackOff (near wheel).
  float trackOff = 0.16 * clamp(p_trackW, 0.6, 1.6);
  float rutHalf = 0.08 * clamp(p_trackW, 0.6, 1.6);
  float fanReach = 0.34 * clamp(p_trackW, 0.6, 1.6);

  // Where the tyres have rolled and how strongly stems are currently flattened vs springing back upright!
  float passed = smoothstep(p_wheelX + 0.18, p_wheelX - 0.14, pos.x);
  float trailAge = max(0.0, (p_wheelX - pos.x) / max(p_span, 1.0));
  float springWave = clamp(p_rebound * 1.45 - (1.0 - trailAge) * 0.32, 0.0, 1.0);
  float liftBack = 1.0 - (1.0 - springWave) * (1.0 - springWave);
  float underWheel = passed * (1.0 - liftBack);
  float livePress = p_contact * exp(-pow(abs((pos.x - p_wheelX) / max(0.36 * p_trackW, 0.14)), 2.0));
  float flatAmt = clamp(max(underWheel * 0.92, livePress), 0.0, 1.0);

  // Nearest of the two parallel tyre tracks.
  float dyNear = mp.y + trackOff;
  float dyFar = mp.y - trackOff;
  float dyTrack = abs(dyNear) < abs(dyFar) ? dyNear : dyFar;
  float distTrack = abs(dyTrack);
  float sideSign = dyTrack >= 0.0 ? 1.0 : -1.0;

  // Shallow fan splay on either side of each tyre track.
  float inRut = 1.0 - smoothstep(rutHalf * 0.55, rutHalf * 1.35, distTrack);
  float inFan = smoothstep(rutHalf * 0.35, rutHalf * 1.15, distTrack) * (1.0 - smoothstep(rutHalf * 1.15, fanReach, distTrack));
  float fanPress = flatAmt * (inRut + inFan * 0.95);

  // Elastic spring-back wobble as stems snap upright after liftoff.
  float wobble = sin(p_rebound * 12.0 + pos.x * 4.5) * exp(-p_rebound * 2.0) * step(0.01, p_rebound) * passed * 0.22;

  // Two bold staggered rows of lush hay grass blades along the meadow:
  // Back fringe (behind far track): presses down & fans upward/back when tyres pass, then springs tall!
  float btBack = 0.0;
  float dBack = sdBladeRow(
    pos, baseLineY + stripH * 0.58, halfStrip, 5.2, clamp(p_grassH, 0.55, 1.55),
    1.0 - 0.62 * flatAmt, -0.45 * flatAmt + wobble, 3.1, px, btBack
  );
  // Mid/front meadow blades right along the parting line: dramatically fold down into a shallow fan!
  float btFront = 0.0;
  float dFront = sdBladeRow(
    pos, baseLineY + stripH * 0.22, halfStrip, 5.8, clamp(p_grassH, 0.55, 1.55) * 0.92,
    1.0 - 0.72 * flatAmt, 0.52 * flatAmt - wobble, 9.7, px, btFront
  );

  float dBlades = min(dBack, dFront);
  float dAll = min(dBed, dBlades);
  float dUv = dAll / scaleU;
  float body = fillw(dUv, 0.1);

  // Base sunlit hay meadow shading: rich c1 soil/turf lower bank transitioning smoothly into sunlit c0 hay top!
  float yNorm = clamp((mp.y + stripH) / max(stripH * 2.0, 0.1), 0.0, 1.0);
  float tuftNoise = vnoise(vec2(pos.x * 4.8, mp.y * 8.5));
  float soilBand = 1.0 - smoothstep(0.18, 0.52, yNorm + (tuftNoise - 0.5) * 0.16);
  vec3 hayCol = mix(c0 * 0.72, mix(c0, c2, 0.28), yNorm * 0.75 + tuftNoise * 0.25);
  vec3 soilCol = mix(c1 * 0.52, c1 * 0.88, yNorm * 1.4 + tuftNoise * 0.2);
  vec3 meadowCol = mix(hayCol, soilCol, soilBand * 0.88);

  // Diagonal splayed hay-stem fan texture inside the flattened wake on either side of each tyre track!
  float fanGrain = sin((pos.x * 14.0 - sideSign * mp.y * 16.0 * fanPress) + tuftNoise * 2.8);
  meadowCol *= 0.92 + 0.08 * fanGrain;

  // Pressed tyre ruts in deep c1 soil/shadow + bright sunlit splayed fan ridges on either side in c2/c0.
  meadowCol = mix(meadowCol, c1 * 0.42, inRut * flatAmt * 0.86);
  float fanSheen = inFan * flatAmt * (0.58 + 0.42 * abs(fanGrain));
  meadowCol = mix(meadowCol, mix(c0, c2, 0.55), fanSheen * 0.74);

  // Layer bold back blades then front parting blades cleanly on top of the meadow strip.
  float backM = fillw(dBack / scaleU, 0.1);
  vec3 backCol = mix(mix(c0, c1, 0.25), mix(c0, c2, 0.52), btBack);
  backCol = mix(backCol, mix(c0, c2, 0.65), flatAmt * 0.42);
  vec3 col = mix(meadowCol, backCol, backM);

  float frontM = fillw(dFront / scaleU, 0.1);
  vec3 frontCol = mix(c0 * 0.90, mix(c0, c2, 0.60), btFront);
  frontCol = mix(frontCol, mix(c0, c2, 0.72), flatAmt * 0.55);
  col = mix(col, frontCol, frontM);

  float a = max(body, (1.0 - S) * EDGE * 0.12 * halo(max(dUv, 0.0), 0.045));
  // Crisp delicate outline on the meadow contour so hay tufts stay sunlit golden in toon themes.
  float inkD = dUv * max(1.0, scaleU / 0.65);
  return vec4(inked(col, inkD), a);
}`,
});

/** Twin small spoked microlight trike tyres connected by a lightweight tubular V-strut landing gear axle. */
export const microlightWheels = defineShape({
  name: 'microlight-wheels',
  about:
    'Two small microlight trike wheels on a tubular landing-gear V-strut: c0 rubber tyres, c1 anodized wheel hubs and tubular struts, c2 spinning spoke glint and axle bolts.',
  params: {
    /** Wheel roll spin angle in radians. */
    spin: 0,
    /** Tyre width/thickness multiplier (0.6..1.6). */
    tyreW: 1,
    /** 1 for flat themes, 0 for soft themes. */
    solid: 0,
  },
  thin: '',
  glsl: `
float sdSeg2(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h) - r;
}

vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float tw = clamp(p_tyreW, 0.6, 1.6);

  // Two small wheels in 3/4 staggered perspective: far wheel upper-left, near wheel lower-right.
  vec2 cFar = vec2(-0.26, 0.04);
  vec2 cNear = vec2(0.18, -0.20);
  vec2 apex = vec2(-0.04, 0.52);
  float rFar = 0.27 + 0.048 * tw;
  float rNear = 0.31 + 0.056 * tw;
  float rimFar = rFar * 0.56;
  float rimNear = rNear * 0.56;
  float tubeR = max(0.048, 0.95 * px);

  // Lightweight tubular landing-gear V-struts + axle crossbar + trike keel tube + compact nose pod fairing.
  float dStrutF = sdSeg2(uv, cFar, apex, tubeR);
  float dStrutN = sdSeg2(uv, cNear, apex, tubeR * 1.1);
  float dAxle = sdSeg2(uv, cFar, cNear, tubeR * 0.95);
  float dKeel = sdSeg2(uv, apex + vec2(-0.36, 0.04), apex + vec2(0.38, -0.02), tubeR * 1.25);
  float dPod = length((uv - (apex + vec2(0.16, 0.05))) / vec2(0.24, 0.11)) * 0.11 - 0.11;
  float dFrame = min(min(min(dStrutF, dStrutN), min(dAxle, dKeel)), dPod);

  float dFar = length(uv - cFar) - rFar;
  float dNear = length(uv - cNear) - rNear;
  float dAll = min(min(dFar, dNear), dFrame);
  float body = fillw(dAll, 0.18);

  // Frame strut and nose fairing shading in anodized c1 with c2 specular sheen.
  vec3 col = mix(c1 * 0.76, mix(c1, c2, 0.48), smoothstep(-0.2, 0.55, uv.y));

  // Far wheel:
  vec2 pf = uv - cFar;
  float rf = length(pf);
  float farMask = fillw(dFar, 0.16);
  float af = atan(pf.y, pf.x) + p_spin;
  float treadF = 0.88 + 0.12 * cos(af * 12.0);
  vec3 farTyre = mix(c0 * 0.45, c0 * 0.74, 0.5 + 0.5 * (pf.y / max(rFar, 0.05))) * treadF;
  float farHubMask = fillw(rf - rimFar, 0.15);
  float spokeF = pow(max(0.0, cos(af * 3.0)), 6.0);
  vec3 farHub = mix(c1 * 0.84, c2, 0.30 + 0.54 * spokeF);
  float farBolt = fillw(rf - rimFar * 0.34, 0.12);
  farHub = mix(farHub, c2, farBolt * 0.88);
  col = mix(col, mix(farTyre, farHub, farHubMask), farMask);

  // Draw near-side strut & fairing cleanly over the axle and far wheel.
  float nearStrutM = fillw(min(min(dStrutN, dKeel), dPod), 0.16);
  col = mix(col, mix(c1 * 0.85, c2, 0.42), nearStrutM);

  // Near wheel on top:
  vec2 pn = uv - cNear;
  float rn = length(pn);
  float nearMask = fillw(dNear, 0.16);
  float an = atan(pn.y, pn.x) + p_spin;
  float treadN = 0.88 + 0.12 * cos(an * 12.0);
  vec3 nearTyre = mix(c0 * 0.52, c0 * 0.86, 0.5 + 0.5 * (pn.y / max(rNear, 0.05))) * treadN;
  float swN = stroke(rn - (rimNear + (rNear - rimNear) * 0.26), max(0.02, 0.75 * PIXEL));
  nearTyre = mix(nearTyre, mix(c1, c2, 0.38), swN * 0.6);
  float nearHubMask = fillw(rn - rimNear, 0.15);
  float spokeN = pow(max(0.0, cos(an * 3.0)), 6.0);
  vec3 nearHub = mix(c1 * 0.92, c2, 0.34 + 0.56 * spokeN);
  float nearBolt = fillw(rn - rimNear * 0.34, 0.12);
  nearHub = mix(nearHub, c2, nearBolt * 0.92);
  col = mix(col, mix(nearTyre, nearHub, nearHubMask), nearMask);

  float a = max(body, (1.0 - S) * EDGE * 0.16 * halo(max(dAll, 0.0), 0.08));
  return vec4(inked(col, dAll), a);
}`,
});
