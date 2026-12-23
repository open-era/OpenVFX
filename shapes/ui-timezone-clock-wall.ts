// Time Zone Clock Wall shapes:
// - lobbyDawnSweep: angled tall-window morning light washing left-to-right across a deep architectural lobby wall.
// - clockWallFaces: an isotropic grid of round time-zone clock faces with gleaming brass bezels, thin amber dawn rims,
//   crisp high-contrast clock hands set to distinct time zones, sweeping second hands and brass city name plates.
import { defineShape } from '../core/define.ts';

const DAWN_GLSL = `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float warmth = clamp(p_warmth, 0.1, 1.6);
  float sweep = p_sweep;
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Architectural lobby wall plaque with softly rounded corners.
  vec2 q = abs(uv) - vec2(0.86, 0.78);
  float dBox = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.06;
  float plaqueSoft = 1.0 - smoothstep(-0.08, 0.08, dBox);
  float plaqueFlat = fill(dBox);

  // Angled shaft of tall-window morning light sweeping left-to-right seamlessly over U in 0..1.
  float diag = uv.x * 0.72 + uv.y * 0.28;
  float wavePos = -1.15 + 2.30 * fract(U * sweep + p_phase);
  float shaft1 = exp(-pow(abs((diag - wavePos) / 0.34), 2.0));
  float shaft2 = exp(-pow(abs((diag - (wavePos - 2.30)) / 0.34), 2.0));
  float shaft3 = exp(-pow(abs((diag - (wavePos + 2.30)) / 0.34), 2.0));
  float shaft = clamp(shaft1 + shaft2 + shaft3, 0.0, 1.0);

  // Deepen the wall backing (c0 * 0.44) so the gleaming brass bezels and bright glass dials pop with crisp contrast
  // while preserving 100% of any game recolour on the secondary role.
  vec3 wallBase = c0 * 0.44;
  vec3 warmCol = mix(c1, c2, clamp(0.35 + 0.38 * warmth, 0.0, 1.0));

  // --- Soft themes: deep architectural lobby wall warmed by a sweeping morning window shaft ---
  float softA = clamp(plaqueSoft * (0.42 + 0.44 * shaft * (0.55 + 0.35 * warmth)), 0.0, 0.90);
  vec3 softRgb = mix(wallBase, warmCol, clamp(shaft * (0.64 + 0.26 * warmth), 0.0, 1.0));

  // --- Flat themes (toon / pixel): deep solid lobby panel with crisp diagonal dawn light band ---
  float dStripe1 = abs(diag - wavePos) - 0.20;
  float dStripe2 = abs(diag - (wavePos - 2.30)) - 0.20;
  float dStripe3 = abs(diag - (wavePos + 2.30)) - 0.20;
  float dStripe = min(dStripe1, min(dStripe2, dStripe3));
  float inStripe = fill(dStripe) * step(1.5 * px, 0.16);
  vec3 flatWall = mix(wallBase, mix(c0, warmCol, 0.55), inStripe * (0.65 + 0.25 * clamp(warmth, 0.0, 1.0)));
  vec3 flatRgb = inked(flatWall, dBox);

  return mix(vec4(softRgb, softA), vec4(flatRgb, plaqueFlat), S);
}
`;

export const lobbyDawnSweep = defineShape({
  name: 'lobby-dawn-sweep',
  about:
    'A deep architectural lobby wall caught by a sweeping shaft of morning window light: c0 shaded wall, c1 warm light, c2 amber dawn accent.',
  params: {
    warmth: 0.7,
    sweep: 1,
    solid: 0,
    phase: 0,
  },
  glsl: DAWN_GLSL,
});

const FACES_GLSL = `
float clockSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

float clockBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float cols = max(2.0, floor(p_cols + 0.5));
  float rows = max(1.0, floor(p_rows + 0.5));
  float total = max(1.0, floor(p_count + 0.5));
  float warmth = clamp(p_warmth, 0.1, 1.6);
  float gloss = clamp(p_gloss, 0.2, 2.0);
  float faceScale = clamp(p_faceScale, 0.5, 1.0);
  float bezelW = clamp(p_bezelW, 0.5, 1.8);
  float sweep = p_sweep;
  float asp = max(ASPECT, 0.5);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Map uv into the centred grid box [-0.88, 0.88] x [-0.76, 0.76].
  vec2 gridMin = vec2(-0.88, -0.76);
  vec2 gridSpan = vec2(1.76, 1.52);
  vec2 g = (uv - gridMin) / gridSpan;

  if (g.x < 0.0 || g.x >= 1.0 || g.y < 0.0 || g.y >= 1.0) {
    return vec4(0.0);
  }

  float col = floor(g.x * cols);
  float row = floor((1.0 - g.y) * rows);
  float idx = row * cols + col;
  if (idx >= total) {
    return vec4(0.0);
  }

  // Local cell coordinates in [-0.5, 0.5], isotropic circles using cell aspect ratio.
  vec2 cellUv = vec2(fract(g.x * cols) - 0.5, fract(g.y * rows) - 0.5);
  float cellW = (gridSpan.x / cols) * asp;
  float cellH = gridSpan.y / rows;
  float cellMin = min(cellW, cellH);
  vec2 lp = vec2(cellUv.x * cellW, cellUv.y * cellH) / max(cellMin, 1e-4);

  // Shift dial slightly upward (+0.05) to leave room for a crisp brass city name plate beneath each face.
  vec2 dialP = lp - vec2(0.0, 0.05);
  float R = 0.39 * faceScale;
  float r = length(dialP);
  float dOuter = r - R;
  float bThick = R * 0.19 * bezelW;
  float dInner = r - (R - bThick);

  // Brass city name-plate bar neatly centred below each clock face.
  float plateH = max(0.036 * faceScale, 0.75 * PIXEL / max(cellMin, 1e-4));
  float dPlate = clockBox(lp - vec2(0.0, -0.415), vec2(R * 0.72, plateH), plateH * 0.45);

  float uvScale = cellMin;
  float dOuterUv = dOuter * uvScale;
  float dInnerUv = dInner * uvScale;
  float dPlateUv = dPlate * uvScale;

  // Dawn wave catching each face in turn across the wall (left-to-right cascade, wrapping seamlessly).
  float colFrac = (col + 0.5) / cols;
  float dawnPhase = 0.5 + 0.5 * cos(TURN * (U * sweep - colFrac * 0.75 + p_phase));
  float dawnLit = pow(dawnPhase, 1.7) * clamp(0.45 + 0.48 * warmth, 0.0, 1.3);

  // Metallic brass bezel specular gleam sweeping around each bezel as dawn reaches it.
  float ang = atan(dialP.y, dialP.x);
  float gleamAng = -0.85 + TURN * (U * sweep + colFrac * 0.35);
  float bezelSpec = pow(max(0.0, cos(ang - gleamAng)), 5.0) * gloss * (0.45 + 0.55 * dawnPhase);
  float rimArc = exp(-pow(abs((r - (R - bThick * 1.15)) / max(R * 0.13, 0.02)), 2.0)) * clamp(0.48 + 0.52 * dawnLit, 0.0, 1.0);

  // Distinct time-zone hour & minute hands per clock face + crisp cardinal ticks + seamless 1-rev second hand.
  float tzSeed = hash21(vec2(idx + 7.0, floor(p_phase * 89.0)));
  float hourAng = (idx * 0.5235988) + p_phase * TURN;
  float minAng = (idx * 1.745329) + tzSeed * TURN;
  float secAng = p_calm > 0.5 ? (idx * 1.1) : (TURN * U + idx * 0.65);

  vec2 hTip = vec2(sin(hourAng), cos(hourAng)) * (R * 0.46);
  vec2 mTip = vec2(sin(minAng), cos(minAng)) * (R * 0.66);
  vec2 sTip = vec2(sin(secAng), cos(secAng)) * (R * 0.68);

  float handW = max(R * 0.105, 0.85 * PIXEL / max(uvScale, 1e-4));
  float dHour = clockSeg(dialP, vec2(0.0), hTip) - handW;
  float dMin = clockSeg(dialP, vec2(0.0), mTip) - handW * 0.82;
  float dSec = clockSeg(dialP, vec2(0.0), sTip) - handW * 0.58;
  float dHub = r - R * 0.13;

  // Four crisp cardinal hour ticks at 12, 3, 6, 9 o'clock.
  vec2 ap = abs(dialP);
  float dTickV = clockSeg(ap, vec2(0.0, R * 0.65), vec2(0.0, R * 0.77)) - handW * 0.58;
  float dTickH = clockSeg(ap, vec2(R * 0.65, 0.0), vec2(R * 0.77, 0.0)) - handW * 0.58;
  float dTicks = min(dTickV, dTickH);

  float dHands = min(min(dHour, dMin), min(dHub, dTicks));

  float clockCov = fillw(dOuterUv, 0.18);
  float plateCov = fillw(dPlateUv, 0.14);
  float inGlass = fillw(dInnerUv, 0.18);
  float handsCov = fillw(dHands * uvScale, 0.12) * inGlass;
  float secCov = fillw(dSec * uvScale, 0.12) * inGlass;

  // High-contrast dial palette:
  // - Bright pale glass face (c1 lightened + warm c2 amber inner rim when dawn sweeps across)
  // - Bold dark contrasting hour/minute hands (c1 * 0.24) + vibrant c2 accent second hand
  // - Gleaming c0 primary brass bezel with bright specular highlight & thin amber inner rim
  vec3 paleGlass = clamp(mix(c1, c2, 0.18) * 1.18 + mix(c0, c2, 0.5) * 0.18, 0.0, 1.0);
  vec3 glassRgb = mix(paleGlass, c2, clamp(0.14 * dawnLit + rimArc * 0.68, 0.0, 0.90));
  float glassSheen = (1.0 - S) * smoothstep(0.12, 0.55, (dialP.y - dialP.x) / max(R, 0.05)) * 0.24 * (0.5 + 0.5 * dawnPhase);
  glassRgb = mix(glassRgb, clamp(mix(c0, c2, 0.5) * 1.35, 0.0, 1.0), glassSheen);

  vec3 glossRgb = clamp(mix(c0, c2, 0.58) * 1.35, 0.0, 1.0);
  vec3 bezelRgb = mix(c0, c2, clamp(0.18 + 0.42 * dawnLit, 0.0, 0.85));
  bezelRgb = mix(bezelRgb, glossRgb, clamp(bezelSpec * 0.82, 0.0, 0.92));

  vec3 handDark = c1 * 0.26;
  vec3 faceRgb = mix(bezelRgb, glassRgb, inGlass);
  faceRgb = mix(faceRgb, handDark, handsCov);
  faceRgb = mix(faceRgb, c2, secCov * 0.94);

  vec3 plateRgb = mix(c0, glossRgb, 0.30 + 0.45 * dawnPhase);

  // Soft outer amber bezel glow on soft themes when dawn illuminates this face.
  float haloA = (1.0 - S) * EDGE * (0.26 + 0.46 * dawnLit) * gloss * halo(max(dOuterUv, 0.0), 0.068);
  float solidPart = max(clockCov, plateCov);
  float cov = max(solidPart, haloA);
  float on = step(mix(1e-4, 1.6 * px, S), R * uvScale);
  cov *= on;

  float inkClock = dOuterUv * max(1.0, 0.08 / max(bThick * uvScale, 1e-4));
  vec3 inkedClock = inked(faceRgb, inkClock);
  vec3 inkedPlate = inked(plateRgb, dPlateUv);
  vec3 solidRgb = mix(inkedPlate, inkedClock, clamp(clockCov / max(solidPart, 1e-4), 0.0, 1.0));
  vec3 finalRgb = mix(mix(c0, c2, 0.55), solidRgb, clamp(solidPart / max(cov, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, cov);
}
`;

export const clockWallFaces = defineShape({
  name: 'clock-wall-faces',
  about:
    'A wall grid of round time-zone clock faces and brass city name plates: c0 brass bezels, c1 light glass & dark hands, c2 warm amber rim & second hands.',
  params: {
    cols: 4,
    rows: 3,
    count: 12,
    warmth: 0.7,
    gloss: 1,
    faceScale: 0.84,
    bezelW: 1,
    sweep: 1,
    calm: 0,
    solid: 0,
    phase: 0,
  },
  glsl: FACES_GLSL,
});
