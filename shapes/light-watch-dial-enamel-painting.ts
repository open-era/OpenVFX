// Shapes for light.watch-dial-enamel-painting: a jeweller's loupe lowering over a white enamel watch dial,
// swelling the view into a bright round magnified field and leaving a warm bench-lamp halo on the enamel.
import { defineShape } from '../core/define.ts';

/** Bright round enamel dial field viewed through the curved loupe glass. */
export const enamelLensField = defineShape({
  name: 'enamel-lens-field',
  about:
    'A bright round magnified enamel field: c0 enamel body, c1 luminous magnified centre, c2 warm inner rim glow. ' +
    'radius is the disc as a fraction of the quad half-size; solid draws opaque cel/pixel enamel without washes.',
  params: {
    radius: 0.72,
    /** Optical magnification dome curvature, 0 flat .. 1 full convex swell. */
    swell: 1,
    /** Warm inner rim illumination from the bench lamp, 0..1. */
    warmth: 1,
    /** 1 for flat/solid themes (toon, pixel), 0 for soft translucent themes (neon). */
    solid: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float R = max(p_radius, 0.001);
  float r = length(uv);
  float d = r - R;
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float on = step(mix(0.002, 1.5 * px, S), R);
  float body = fill(d) * on;

  // Normalised radial coordinate inside the enamel field.
  float rn = clamp(r / R, 0.0, 1.0);
  float dome = sqrt(max(0.0, 1.0 - rn * rn));
  float swell = clamp(p_swell, 0.0, 1.5);
  float warm = clamp(p_warmth, 0.0, 1.5);

  // Soft themes: luminous porcelain enamel dome with controlled core brightness so dial marks stay crisp on top.
  float centerHot = pow(dome, mix(1.9, 1.15, clamp(swell, 0.0, 1.0)));
  float rimCaustic = smoothstep(0.68, 0.95, rn) * (0.45 + 0.55 * clamp(warm, 0.0, 1.0));
  vec3 softCol = mix(c0, c1, clamp(centerHot * (0.36 + 0.24 * clamp(swell, 0.0, 1.0)), 0.0, 0.68));
  softCol = mix(softCol, c2, clamp(rimCaustic * 0.62, 0.0, 0.72));
  float softA = max(body * (0.58 + 0.22 * centerHot), EDGE * 0.34 * (0.4 + 0.6 * clamp(warm, 0.0, 1.0)) * halo(max(d, 0.0), 0.12) * on);

  // Flat themes: crisp graphic multi-tone enamel face — inner luminous disc, main enamel ring, warm outer lip.
  float innerCut = (1.0 - smoothstep(0.50, 0.56, rn));
  float outerLip = smoothstep(0.76, 0.82, rn);
  vec3 flatCol = mix(c0, c1, innerCut * (0.48 + 0.34 * clamp(swell, 0.0, 1.0)));
  flatCol = mix(flatCol, c2, outerLip * 0.68 * clamp(warm, 0.0, 1.0));
  float flatA = body;

  vec3 col = mix(softCol, flatCol, S);
  float a = mix(softA, flatA, S);
  return vec4(inked(col, d), clamp(a, 0.0, 1.0));
}`,
});

/** Magnified watch dial chapter ring, radial hour indices, fine sub-ticks and central arbor medallion. */
export const enamelDialMarks = defineShape({
  name: 'enamel-dial-marks',
  about:
    'Hand-painted watch dial chapter ring and radial hour indices under optical barrel magnification: ' +
    'c0 main chapter ring and ticks, c1 cardinal indices and inner filigree ring, c2 centre arbor dot.',
  params: {
    radius: 0.68,
    /** Barrel magnification strength, 0 normal view .. 1 strong loupe swell. */
    magnify: 1,
    /** Number of main radial index ticks around the chapter ring (rounded). */
    ticks: 12,
    /** Line thickness multiplier; pass chunk for hard-edged themes. */
    line: 1,
    /** Clean scale/reveal gate 0..1 for flat-theme open/close without dithering. */
    reveal: 1,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
  },
  glsl: `
vec4 dialOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float rev = clamp(p_reveal, 0.0, 1.0);
  float R = max(p_radius, 0.001);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float on = step(0.06, rev) * step(mix(0.004, 2.0 * px, S), R);

  // Barrel magnification: maps lens uv back to dial coordinates so ticks visibly swell outward under the loupe.
  float rLens = length(uv);
  float rn = clamp(rLens / R, 0.0, 1.4);
  float mag = clamp(p_magnify, 0.0, 1.5);
  float kWarp = 1.0 + 0.42 * mag * max(0.0, 1.0 - 0.54 * rn * rn);
  vec2 dUv = uv / kWarp;
  float r = length(dUv);
  float clip = 1.0 - smoothstep(R * 0.93, R * 0.985, rLens);
  float clipFlat = step(rLens, R * 0.95);
  float mask = mix(clip, clipFlat, S) * on;

  // Crisp stroke widths so indices stay razor-sharp in neon, toon, and pixel.
  float wBase = max(0.022 * p_line * rev, mix(0.006, 0.8 * PIXEL, S));
  float wFine = max(0.013 * p_line * rev, mix(0.004, 0.8 * PIXEL, S));

  // Outer chapter ring track in c0.
  float trackR = R * 0.78;
  float dTrack = abs(r - trackR) - wFine * 0.82;
  float trackA = max(fillw(dTrack, 0.12), (1.0 - S) * EDGE * 0.25 * halo(max(dTrack, 0.0), 0.025)) * step(mix(1e-4, 0.8 * px, S), wFine);
  vec4 col = vec4(c0, trackA * 0.96);

  // Inner enamel filigree hairline ring in c1.
  float innerR = R * 0.44;
  float dInner = abs(r - innerR) - wFine * 0.68;
  float innerA = max(fillw(dInner, 0.11), (1.0 - S) * EDGE * 0.25 * halo(max(dInner, 0.0), 0.022)) * step(mix(1e-4, 0.8 * px, S), wFine);
  col = dialOver(vec4(c1, innerA * 0.9), col);

  // Radial hand-painted index ticks around the chapter ring.
  float nTicks = max(4.0, floor(p_ticks + 0.5));
  float ang = atan(dUv.y, dUv.x);
  float sector = TURN / nTicks;
  float localA = mod(ang + sector * 0.5, sector) - sector * 0.5;
  vec2 tickP = vec2(cos(localA), sin(localA)) * r;

  // Cardinal 4 indices (12, 3, 6, 9) are bolder and painted in c1.
  float cardSector = TURN * 0.25;
  float cardA = abs(mod(ang + cardSector * 0.5, cardSector) - cardSector * 0.5);
  float isCard = 1.0 - step(sector * 0.35, cardA);

  float tIn = mix(R * 0.59, R * 0.51, isCard);
  float tOut = R * 0.76;
  float tMid = (tIn + tOut) * 0.5;
  float tHalf = (tOut - tIn) * 0.5;
  float tThick = wBase * mix(0.75, 1.25, isCard);
  vec2 qTick = abs(tickP - vec2(tMid, 0.0)) - vec2(tHalf, tThick);
  float dTick = length(max(qTick, 0.0)) + min(max(qTick.x, qTick.y), 0.0);
  float tickA = max(fillw(dTick, 0.11), (1.0 - S) * EDGE * 0.3 * halo(max(dTick, 0.0), 0.025));
  vec3 tickCol = mix(c0, c1, isCard);
  col = dialOver(vec4(tickCol, tickA), col);

  // Delicate horological spade hands on the dial face (10:10 classical watchmaker angle).
  vec2 hP = rot2(2.45) * dUv;
  vec2 qHand = abs(hP - vec2(R * 0.21, 0.0)) - vec2(R * 0.20, wBase * 0.62);
  float dHand = length(max(qHand, 0.0)) + min(max(qHand.x, qHand.y), 0.0);
  vec2 mP = rot2(0.55) * dUv;
  vec2 qMin = abs(mP - vec2(R * 0.28, 0.0)) - vec2(R * 0.27, wBase * 0.48);
  float dMin = length(max(qMin, 0.0)) + min(max(qMin.x, qMin.y), 0.0);
  float dHands = min(dHand, dMin);
  float handA = max(fillw(dHands, 0.11), (1.0 - S) * EDGE * 0.25 * halo(max(dHands, 0.0), 0.022));
  col = dialOver(vec4(c0, handA * 0.96), col);

  // Central dial arbor jewel dot in c2 framed by c1.
  float dotR = max(R * 0.095 * rev, mix(0.012, 1.15 * PIXEL, S));
  float dDot = r - dotR;
  float dotA = max(fillw(dDot, 0.11), (1.0 - S) * EDGE * 0.4 * halo(max(dDot, 0.0), 0.03));
  col = dialOver(vec4(mix(c2, c1, smoothstep(dotR * 0.45, dotR, r)), dotA), col);

  return vec4(col.rgb, clamp(col.a * mask, 0.0, 1.0));
}`,
});

/** Jeweller's loupe bevelled bezel ring with double rim and travelling optical specular highlight. */
export const loupeBezelRim = defineShape({
  name: 'loupe-bezel-rim',
  about:
    'A jeweller loupe bezel collar: c0 main bevel ring, c1 outer collar shadow lip, c2 specular rim arc. ' +
    'Thinning width cleanly removes the bezel in flat themes.',
  params: {
    radius: 0.74,
    /** Full bezel ring thickness in uv units. */
    width: 0.09,
    /** Specular highlight angle offset around the bezel, in turns 0..1. */
    phase: 0.18,
    /** Strength of the rim highlight arc, 0..1. */
    glint: 1,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
  },
  thin: 'width',
  glsl: `
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float w = p_width * 0.5;
  float on = step(mix(1e-4, 1.2 * px, S), w);

  float r = length(uv);
  float dr = r - p_radius;
  float d = abs(dr) - w;
  float drawW = max(w, 0.85 * PIXEL * S);
  float dDraw = abs(dr) - drawW;

  // Radial bevel position across the bezel from -1 (inner glass lip) to +1 (outer metal edge).
  float across = clamp(dr / max(drawW, 1e-4), -1.0, 1.0);
  float ang = atan(uv.y, uv.x);
  float hiArc = pow(max(0.0, cos(ang - p_phase * TURN)), 6.0);
  float hiOpp = pow(max(0.0, cos(ang - (p_phase + 0.5) * TURN)), 10.0) * 0.55;
  float spec = clamp((hiArc + hiOpp) * clamp(p_glint, 0.0, 1.5), 0.0, 1.0);

  // Subtle machined knurling modulation on the outer bevel (kept clean in pixel themes).
  float knurl = (1.0 - step(0.001, PIXEL)) * 0.14 * smoothstep(0.15, 0.82, across) * (0.5 + 0.5 * cos(ang * 36.0));

  // Main bezel body is c0, outer chamfer accent is c1, inner lip and travelling highlight catch bright c2.
  float innerHot = (1.0 - smoothstep(-0.88, 0.05, across));
  float outerLip = smoothstep(0.42, 0.92, across);
  vec3 baseCol = mix(c0, c1, clamp(outerLip * 0.58 + knurl, 0.0, 1.0));
  baseCol = mix(baseCol, c2, clamp(innerHot * 0.36 + spec * (0.52 - 0.18 * S), 0.0, 1.0));

  float aBody = fill(dDraw);
  float aGlow = (1.0 - S) * EDGE * 0.45 * halo(max(d, 0.0), w * 1.6 + 0.025) * (0.65 + 0.35 * spec);
  float a = max(aBody, aGlow) * on;

  // Scale ink distance so thin rings never collapse into solid dark ink in toon themes.
  float inkD = dDraw * max(1.0, 0.11 / max(drawW, 1e-4));
  return vec4(inked(baseCol, inkD), clamp(a, 0.0, 1.0));
}`,
});

/** Convex bench-lamp glass sheen: upper-left curved crescent reflection and sweeping diagonal specular band. */
export const loupeLampSheen = defineShape({
  name: 'loupe-lamp-sheen',
  about:
    'Bench-lamp specular reflection across a curved loupe lens: c0 bright highlight core, c1 sheen tint, c2 warm edge. ' +
    'Draws soft glass reflections in neon and crisp cel-shaded shine crescents in toon and pixel.',
  params: {
    radius: 0.72,
    /** Position of the diagonal light sweep across the lens, -1.5..1.5. */
    sweep: 0,
    /** Scale and presence of the curved upper-left lamp crescent, 0..1. */
    crescent: 1,
    /** Strength of the diagonal sweep band, 0..1. */
    band: 1,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float R = max(p_radius, 0.001);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  vec2 s = uv / R;
  float r = length(s);
  float inside = mix(1.0 - smoothstep(0.90, 0.98, r), step(r, 0.92), S);

  // Curved crescent reflection in upper-left quadrant of the convex glass.
  float cr = clamp(p_crescent, 0.0, 1.2);
  float crOn = step(mix(0.02, 0.18, S), cr);
  vec2 h = rot2(0.72) * (s - vec2(-0.36, 0.40));
  float sc = max(cr, 0.01);
  float dOval = (length(h / (vec2(0.27, 0.095) * sc)) - 1.0) * 0.11 * sc * R;
  float dDot = length(s - vec2(-0.06, 0.58)) * R - 0.044 * sc * R;
  float dCres = min(dOval, dDot);
  float cresA = max(fillw(dCres, 0.16), (1.0 - S) * EDGE * 0.38 * halo(max(dCres, 0.0), 0.06)) * crOn;

  // Sweeping diagonal bench-lamp light band crossing the lens.
  float bStr = clamp(p_band, 0.0, 1.2);
  float bOn = step(mix(0.02, 0.18, S), bStr);
  float along = dot(s, vec2(0.60, 0.80));
  float bw = mix(0.20, 0.11 * bStr, S);
  float dBand = (abs(along - p_sweep) - bw) * R;
  float bandSoft = (1.0 - smoothstep(0.0, max(bw, 0.05), abs(along - p_sweep))) * 0.40 * bStr;
  float bandFlat = fillw(dBand, 0.15) * step(1.1 * px, bw * R) * bOn;
  float bandA = mix(bandSoft * bOn, bandFlat, S);

  float a = clamp(max(cresA * mix(0.78, 1.0, S), bandA), 0.0, 1.0) * inside;
  float hi = clamp(cresA, 0.0, 1.0);
  vec3 col = mix(mix(c1, c2, 0.35), c0, clamp(0.35 + 0.65 * hi, 0.0, 1.0));
  return vec4(col, a);
}`,
});

/** Warm bench-lamp halo pooling around and lingering on the enamel dial. */
export const enamelWarmHalo = defineShape({
  name: 'enamel-warm-halo',
  about:
    'Warm bench-lamp halo around and lingering on the watch dial: c0 warm outer halo, c1 inner enamel warmth, c2 outer ring accent. ' +
    'Draws a silky light pool in soft themes and a crisp graphic halo ring that thins cleanly away in flat themes.',
  params: {
    radius: 0.72,
    /** Inner ring radius for the lingering enamel edge glow, in uv units. */
    inner: 0.44,
    /** Ring thickness in uv units (thinned to 0 in flat themes for clean ghost-free ending). */
    width: 0.14,
    /** Soft halo intensity multiplier, 0..1.5. */
    warmth: 1,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
  },
  thin: 'width',
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float w = p_width * 0.5;
  // Generous cutoff in toon so a thinning ring never fragments into 1px specks; pixel keeps a clean 1-block minimum.
  float cutoff = mix(1.45 * px, 0.92 * PIXEL, step(0.001, PIXEL));
  float on = step(mix(1e-4, cutoff, S), w);
  float r = length(uv);
  float warm = clamp(p_warmth, 0.0, 1.6);

  // Soft themes: silky Gaussian warm ring on the enamel rim plus a smooth surrounding lamp pool with soft-knee roll-off.
  float ringDist = abs(r - p_inner);
  float edgeFade = 1.0 - smoothstep(p_radius * 0.72, p_radius, r);
  float softRing = exp(-pow(ringDist / max(p_width * 1.45, 0.05), 2.0)) * 0.78 * edgeFade;
  float softPool = pow(clamp(1.0 - r / max(p_radius, 0.01), 0.0, 1.0), 2.2) * 0.36;
  float rawSoft = (softRing + softPool) * warm;
  float softA = (rawSoft / (1.0 + rawSoft * 0.85)) * step(0.002, p_width);
  vec3 softCol = mix(c0, c1, clamp(softPool / max(softRing + softPool, 0.001) + 0.24, 0.0, 1.0));

  // Flat themes: one clean opaque double-toned warm halo ring that thins smoothly away to 0 with zero specks.
  float drawW = max(w, 0.9 * PIXEL * S);
  float dr = r - p_inner;
  float dRing = abs(dr) - drawW;
  float flatA = fill(dRing) * on;
  float across = clamp(dr / max(drawW, 1e-4), -1.0, 1.0);
  vec3 flatCol = mix(c1, c0, smoothstep(-0.6, 0.3, across));
  flatCol = mix(flatCol, c2, smoothstep(0.35, 0.9, across) * 0.65);

  vec3 col = mix(softCol, flatCol, S);
  float a = mix(softA, flatA, S);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/** Convex optical lens magnification warp for hosts that provide a scene image. */
export const loupeLensWarp = defineShape({
  name: 'loupe-lens-warp',
  about: 'Magnifies the scene behind a circular jeweller loupe aperture with smooth convex barrel refraction.',
  params: {
    /** Aperture radius in effect units. */
    radius: 1.0,
    /** Magnification pull strength in effect units. */
    strength: 0.18,
  },
  warp: true,
  glsl: `
vec2 warp(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0) / max(UNIT, 0.00001);
  float R = max(p_radius, 0.001);
  float r = length(q);
  float rn = r / R;
  if (rn >= 1.0) return vec2(0.0);
  // Smooth radial magnification: pulls sample points inward toward the centre so the view swells outward.
  float bulge = (1.0 - rn * rn);
  float pull = bulge * bulge * p_strength;
  return -q / max(R, 0.001) * pull * UNIT * 0.5;
}`,
});
