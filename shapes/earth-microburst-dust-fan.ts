// Shapes for earth.microburst-dust-fan:
// 1. tallgrassField: organic radial tallgrass stems pressed flat outward by the passing cold gust front, rising back in a slow wave behind it.
// 2. microburstRing: cold scalloped ring of air spreading outward from the downdraft impact and thinning out before the outer edge.
// 3. microburstDustFan: radial outflow dust-fan spokes stretching behind the advancing cold front.
// 4. microburstImpact: brief central downdraft burst where cold air strikes the flat field and kicks off the ring.
import { defineShape } from '../core/define.ts';

const MB_SHARED = `
vec4 mbOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
`;

export const tallgrassField = defineShape({
  name: 'tallgrass-field',
  about:
    'Radial tallgrass stems pressed flat outward as the microburst gust ring sweeps over a flat field, then rising back in a slow trailing wave: ' +
    'c0 shaded stem base, c1 sunlit flattened grass wave, c2 bright bent blade tips.',
  params: {
    /** Outer reach of the meadow field in uv units (default 0.80). */
    radius: 0.8,
    /** Current gust-front radius in uv units (sweeps outward 0 -> radius). */
    frontR: 0.35,
    /** Width of the pressing gust band in uv units. */
    ringW: 0.14,
    /** How flat and elongated the grass stems press outward under the ring (0.35..1.85). */
    lean: 1,
    /** Length of the slow recovery wave trailing behind the ring (0.45..1.85). */
    recovery: 1,
    /** Overall visibility / recovery finish 0..1. */
    vis: 1,
    /** 1 for flat themes. */
    solid: 0,
  },
  glsl: `${MB_SHARED}
// Evaluates one staggered layer of tapered radial grass blades without polar tile clipping.
// Returns vec3(coverage, tipCoord 0..1, pressAmount 0..1).
vec3 mbGrassLayer(vec2 uv, float R, float frontR, float ringW, float lean, float rec, float lanes, float phaseOff, float S) {
  const float TURN = 6.2831853;
  float len = length(uv);
  if (len < 0.04 || len > R) return vec3(0.0);

  float ang = atan(uv.y, uv.x);
  float aNorm = fract(ang / TURN + phaseOff + PLAY * 0.37 + 1.0);
  float laneIdx = floor(aNorm * lanes);
  float laneCenter = (laneIdx + 0.5) / lanes;
  float dAng = (aNorm - laneCenter) * TURN;
  float tanDist = dAng * len;

  // Deterministic per-lane radial stagger so blades feel organic and wild, never concentric rings.
  float h1 = hash21(vec2(mod(laneIdx, 64.0), phaseOff * 19.0 + 3.0));
  float h2 = hash21(vec2(mod(laneIdx, 64.0), phaseOff * 31.0 + 11.0));
  float stride = R * 0.24;
  float rShifted = len + h1 * stride;
  float segIdx = floor(rShifted / stride);
  float rLocal = fract(rShifted / stride); // 0..1 along radial stride
  float rootR = (segIdx + 0.12 - h1) * stride;

  // Gust press envelope at this stem's root: crisp press at frontR, slow trailing recovery wave behind frontR.
  float behind = frontR - rootR;
  float bW = max(ringW, 0.05);
  float pressAhead = exp(-pow(abs(max(0.0, -behind) / (bW * 0.55)), 2.0));
  float tailLen = bW * (0.95 + 1.35 * clamp(rec, 0.35, 2.0));
  float pressBehind = exp(-max(0.0, behind) / max(tailLen, 0.05));
  float press = behind < 0.0 ? pressAhead : pressBehind;
  // Smoothly fade before outer hedgerow and when front has not yet started.
  press *= smoothstep(R * 1.02, R * 0.68, rootR) * smoothstep(0.02, 0.14, frontR);

  // Only bent/recovering stems draw strongly; as they finish standing upright they tuck cleanly back into the field.
  float bend = press * clamp(lean, 0.25, 2.0);
  if (bend < 0.08) return vec3(0.0);

  // Tapered radial blade stays strictly inside rLocal in [0.08 .. 0.90] so it NEVER clips on radial boundaries!
  float bladeStart = 0.08;
  float bladeLen = clamp(0.16 + 0.66 * clamp(bend, 0.0, 1.35), 0.14, 0.82);
  float tipT = clamp((rLocal - bladeStart) / max(bladeLen, 0.05), 0.0, 1.0);
  float inLen = step(bladeStart, rLocal) * step(rLocal, bladeStart + bladeLen);

  // Gentle organic sideways curve along each pressed grass stem.
  float curve = (h2 - 0.5) * 0.026 * tipT * tipT;
  float maxW = max((0.014 + 0.016 * clamp(press, 0.0, 1.0)) * (1.0 + 0.55 * S), 0.95 * PIXEL);
  float bladeW = max(maxW * (1.0 - 0.62 * tipT) * clamp(bend * 1.45, 0.0, 1.0), S > 0.5 ? 0.0 : 0.004);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  if (S > 0.5 && bladeW < 0.5 * px) return vec3(0.0);

  float dBlade = abs(tanDist - curve) - max(bladeW, 0.85 * PIXEL);
  // Soft rounded ends along radial coordinate.
  float endCap = max(bladeStart - rLocal, rLocal - (bladeStart + bladeLen)) * stride;
  float dFull = max(dBlade, endCap);

  float cov = max(fillw(dFull, 0.16), (1.0 - S) * EDGE * 0.35 * halo(max(dFull, 0.0), maxW * 1.3)) * inLen;
  cov *= mix(smoothstep(0.08, 0.32, bend), step(0.18, bend), S);
  return vec3(clamp(cov, 0.0, 1.0), tipT, press);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float vis = clamp(p_vis, 0.0, 1.0);
  if (vis <= 0.01) return vec4(c0, 0.0);

  float R = max(p_radius, 0.1);
  float len = length(uv);
  if (len > R + 0.04) return vec4(c0, 0.0);

  // Two interleaved staggered grass layers give rich organic meadow density with zero grid artifacts.
  float l1 = S > 0.5 ? 18.0 : 26.0;
  float l2 = S > 0.5 ? 26.0 : 38.0;
  vec3 g1 = mbGrassLayer(uv, R, p_frontR, p_ringW, p_lean * vis, p_recovery, l1, 0.0, S);
  vec3 g2 = mbGrassLayer(uv, R, p_frontR, p_ringW, p_lean * vis, p_recovery, l2, 0.53, S);

  // Soft pressed-meadow ground wave band underneath the flattened stems (soft themes only).
  float behind = p_frontR - len;
  float bW = max(p_ringW, 0.05);
  float waveBand = behind < 0.0
    ? exp(-pow(abs(-behind / (bW * 0.55)), 2.0))
    : exp(-behind / max(bW * (0.9 + 1.2 * p_recovery), 0.06));
  waveBand *= smoothstep(R, R * 0.65, len) * smoothstep(0.02, 0.15, p_frontR) * vis;
  float underA = (1.0 - S) * 0.34 * waveBand * clamp(0.55 + 0.45 * p_lean, 0.4, 1.2);
  vec4 col = vec4(mix(c0, c1, 0.38 * waveBand), underA);

  // Composite back grass layer (g2) then hero foreground grass layer (g1).
  if (g2.x > 0.005) {
    float sh2 = clamp(g2.z * (0.45 + 0.55 * g2.y), 0.0, 1.0);
    vec3 rgb2 = mix(c0, c1, S > 0.5 ? step(0.4, sh2) : sh2);
    col = mbOver(vec4(rgb2, g2.x * mix(0.82, 1.0, S)), col);
  }
  if (g1.x > 0.005) {
    float sh1 = clamp(g1.z * (0.45 + 0.55 * g1.y), 0.0, 1.0);
    vec3 rgb1 = mix(c0, c1, S > 0.5 ? step(0.32, sh1) : sh1);
    rgb1 = mix(rgb1, c2, S > 0.5 ? step(0.76, sh1) : smoothstep(0.6, 1.0, sh1) * 0.85);
    col = mbOver(vec4(rgb1, g1.x * mix(0.95, 1.0, S)), col);
  }

  return vec4(col.rgb, clamp(col.a * mix(vis, 1.0, S), 0.0, 1.0));
}`,
});

export const microburstRing = defineShape({
  name: 'microburst-ring',
  about:
    'Cold scalloped ring of air spreading outward across the field and thinning out before the outer edge: ' +
    'c0 rolling air front, c1 crisp bright leading lip, c2 cool outer wake.',
  params: {
    /** Current ring radius in uv units. */
    radius: 0.45,
    /** Ring half-width in uv units (thins smoothly to 0 before reaching the far hedgerow). */
    width: 0.08,
    /** Scalloped billow amplitude around the circumference (0..1.5). */
    billow: 0.7,
    /** Ring presence 0..1. */
    strength: 1,
    /** 1 for flat themes. */
    solid: 0,
  },
  thin: 'width',
  glsl: `${MB_SHARED}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float str = clamp(p_strength, 0.0, 1.0);
  if (str <= 0.005) return vec4(c0, 0.0);

  float w = max(p_width, 0.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  if (step(mix(1e-4, 0.55 * px, S), w) < 0.5) return vec4(c0, 0.0);

  float R = max(p_radius, 0.02);
  float len = length(uv);
  float ang = atan(uv.y, uv.x);

  float bAmp = clamp(p_billow, 0.0, 1.8) * w * 0.44;
  float wave = sin(ang * 7.0 + PLAY * TURN) * 0.55 + cos(ang * 11.0 - PLAY * TURN * 1.7 + U * 3.0) * 0.45;
  float rMod = R + bAmp * wave;

  float wSafe = max(w, 0.9 * PIXEL);
  float dRing = abs(len - rMod) - wSafe;

  float bodyA = fill(dRing);
  float softHalo = (1.0 - S) * EDGE * 0.76 * halo(max(dRing, 0.0), wSafe * 2.6 + 0.05);

  float leadLip = stroke(len - (rMod + wSafe * 0.34), max(wSafe * 0.35, 0.75 * PIXEL));
  float trailEdge = stroke(len - (rMod - wSafe * 0.44), max(wSafe * 0.32, 0.7 * PIXEL));

  vec3 rgb = mix(c0, c2, clamp(trailEdge * 0.7 + (1.0 - bodyA) * 0.5, 0.0, 1.0));
  rgb = mix(rgb, c1, clamp(leadLip * (0.65 + 0.32 * str), 0.0, 1.0));

  float a = clamp(max(bodyA, softHalo) * mix(str, 1.0, S), 0.0, 1.0);
  float inkD = dRing * max(1.0, 0.085 / max(wSafe, 1e-4));
  return vec4(inked(rgb, inkD), a);
}`,
});

export const microburstDustFan = defineShape({
  name: 'microburst-dust-fan',
  about:
    'Radial wind-shear dust fan spokes streaming outward behind the advancing cold ring: ' +
    'c0 main dust fan streaks, c1 deeper inner dust trails, c2 bright sunlit spoke tips.',
  params: {
    /** Outer reach of the dust fan spokes in uv units (rides just behind the cold front). */
    outerR: 0.5,
    /** Inner clearing radius in uv units as the centre clears behind the gust. */
    innerR: 0.1,
    /** Number of radial spokes (4..14). */
    spokes: 9,
    /** Overall presence 0..1 (thins to 0 in flat themes). */
    strength: 1,
    /** 1 for flat themes. */
    solid: 0,
  },
  glsl: `${MB_SHARED}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float str = clamp(p_strength, 0.0, 1.0);
  if (str <= 0.01) return vec4(c0, 0.0);

  float rOut = max(p_outerR, 0.05);
  float rIn = clamp(p_innerR, 0.0, rOut - 0.02);
  float span = rOut - rIn;
  if (span <= 0.015) return vec4(c0, 0.0);

  float len = length(uv);
  float ang = atan(uv.y, uv.x);
  float n = max(4.0, floor(p_spokes + 0.5));
  float aTurn = fract(ang / TURN + PLAY + 1.0);
  float idx = floor(aTurn * n);
  float localA = (fract(aTurn * n) - 0.5) * (TURN / n);

  float rnd = hash21(vec2(idx + 3.0, floor(PLAY * 41.0)));
  float spokeOut = rOut * (0.84 + 0.18 * rnd);
  float spokeIn = rIn * (0.85 + 0.3 * (1.0 - rnd));
  float s = clamp((len - spokeIn) / max(spokeOut - spokeIn, 0.03), 0.0, 1.0);

  float arcDist = abs(localA) * max(len, 0.05);
  float maxW = (0.030 + 0.025 * rnd) * str;
  float w = maxW * sin(s * 3.1415926);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  if (S > 0.5 && w < 0.55 * px) return vec4(c0, 0.0);

  float wSafe = max(w, 0.75 * PIXEL);
  float dSpoke = max(arcDist - wSafe, max(spokeIn - len, len - spokeOut));
  float spokeA = max(fillw(dSpoke, 0.2), (1.0 - S) * EDGE * 0.55 * halo(max(dSpoke, 0.0), 0.04));

  vec3 rgb = mix(c1, c0, smoothstep(0.0, 0.65, s));
  rgb = mix(rgb, c2, smoothstep(0.65, 1.0, s) * 0.85);
  float a = clamp(spokeA * mix(str * 0.82, 1.0, S), 0.0, 1.0);
  return vec4(rgb, a);
}`,
});

export const microburstImpact = defineShape({
  name: 'microburst-impact',
  about:
    'Brief cold downdraft impact burst at the centre of the field that launches the radial gust front: ' +
    'c0 bright cold-air core, c1 pressure splash ring, c2 outer air-curl accent.',
  params: {
    /** Current impact radius in uv units. */
    radius: 0.35,
    /** Lifecycle strength 0..1. */
    strength: 1,
    /** 1 for flat themes. */
    solid: 0,
  },
  glsl: `${MB_SHARED}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float str = clamp(p_strength, 0.0, 1.0);
  if (str <= 0.01) return vec4(c0, 0.0);

  float R = max(p_radius * mix(1.0, str, S), 0.01);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  if (S > 0.5 && R < 0.8 * px) return vec4(c0, 0.0);

  float len = length(uv);
  float ang = atan(uv.y, uv.x);
  float petal = 1.0 + 0.14 * sin(ang * 5.0 + PLAY * 6.2831);
  float dDisc = len - R * petal;

  float discA = max(fillw(dDisc, 0.25), (1.0 - S) * EDGE * 0.7 * halo(max(dDisc, 0.0), R * 0.65));
  float inner = smoothstep(R, 0.0, len);
  vec3 rgb = mix(c2, c1, smoothstep(0.15, 0.7, inner));
  rgb = mix(rgb, c0, smoothstep(0.55, 1.0, inner));

  float a = clamp(discA * mix(str * 0.88, 1.0, S), 0.0, 1.0);
  float inkD = dDisc * max(1.0, 0.09 / max(R, 1e-4));
  return vec4(inked(rgb, inkD), a);
}`,
});
