// Custom shape for vehicle.jet-bridge-telescope: a 3-section telescoping airport jet bridge extending along +x.
import { defineShape } from '../core/define.ts';

/**
 * A 3-stage telescoping jet bridge sliding outward from a left terminal rotunda (-x) to a right rubber docking
 * bellows (+x): c0 metallic tunnel segments, c1 rotunda/joints/bellows/wheel bogie, c2 guidance lamps & rail sheen.
 */
export const jetBridgeTube = defineShape({
  name: 'jet-bridge-tube',
  about:
    'A 3-section telescoping jet bridge along +x: c0 corridor tubes, c1 rotunda/joints/bellows/bogie, c2 floor lamps and lock sweep.',
  params: {
    /** Extension progress 0..1 from retracted to docked. */
    extend: 1,
    /** Lock confirmation progress 0..1 after the nose bellows seats. */
    locked: 0,
    /** Number of spaced guidance lamps along the extended corridor (2..9). */
    lamps: 5,
    /** Brightness of rail sheen, guidance lamps and lock confirmation wave (0.3..2). */
    glow: 1,
    /** Soft glow strength on soft themes (0..1). */
    bloom: 1,
  },
  glsl: `float sdBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
float sdRoundBox(vec2 p, vec2 b, float r) {
  return sdBox(p, b - vec2(r)) - r;
}
vec4 shape(vec2 uv) {
  float minT = max(PIXEL * 0.85, 0.036);
  float ext = clamp(p_extend, 0.0, 1.05);
  float lockAmt = clamp(p_locked, 0.0, 1.0);

  // Left terminal rotunda hub anchored with generous margin inside uv.x = -1 so the rounded hub never clips.
  float leftX = -0.58;
  float reach = mix(0.38, 1.38, ext);
  float noseX = leftX + reach;

  // Three clearly stepped nested telescoping sections extending from leftX to noseX.
  float seg1End = leftX + reach * 0.42;
  float seg2End = leftX + reach * 0.74;
  float seg3End = noseX - 0.11;

  float dSeg1 = sdRoundBox(uv - vec2((leftX + seg1End) * 0.5, 0.08), vec2((seg1End - leftX) * 0.5 + 0.02, 0.29), 0.035);
  float dSeg2 = sdRoundBox(uv - vec2((seg1End + seg2End) * 0.5, 0.08), vec2((seg2End - seg1End) * 0.5 + 0.03, 0.245), 0.028);
  float dSeg3 = sdRoundBox(uv - vec2((seg2End + seg3End) * 0.5, 0.08), vec2((seg3End - seg2End) * 0.5 + 0.03, 0.20), 0.024);
  float dTubes = min(dSeg1, min(dSeg2, dSeg3));

  // Terminal rotunda cylinder (left), nested metallic joint collars, flared rubber docking bellows (nose), and wheel bogie!
  float dRotunda = length(uv - vec2(leftX - 0.02, 0.08)) - 0.30;
  float collarW = max(0.038, minT * 0.95);
  float dCollar1 = sdRoundBox(uv - vec2(seg1End, 0.08), vec2(collarW, 0.32), 0.016);
  float dCollar2 = sdRoundBox(uv - vec2(seg2End, 0.08), vec2(collarW, 0.275), 0.016);
  // Flared rubber accordion bellows canopy at the right aircraft docking nose (compresses on lock).
  float bellowsW = mix(0.125, 0.095, lockAmt);
  float dBellows = sdRoundBox(uv - vec2(noseX - bellowsW * 0.32, 0.08), vec2(bellowsW, 0.30), 0.035);
  // Tall wheeled drive bogie & twin hydraulic support struts rolling beneath the front cab.
  float bogieX = mix(leftX + 0.28, noseX - 0.24, 0.88);
  float dStrut = min(sdBox(uv - vec2(bogieX - 0.05, -0.26), vec2(max(0.036, minT * 0.85), 0.20)),
                     sdBox(uv - vec2(bogieX + 0.05, -0.26), vec2(max(0.036, minT * 0.85), 0.20)));
  float dAxle = sdRoundBox(uv - vec2(bogieX, -0.45), vec2(0.17, max(0.045, minT)), 0.018);
  float dWheels = min(length(uv - vec2(bogieX - 0.11, -0.48)) - max(0.082, minT * 1.6),
                      length(uv - vec2(bogieX + 0.11, -0.48)) - max(0.082, minT * 1.6));
  float dHardware = min(min(dRotunda, dBellows), min(min(dCollar1, dCollar2), min(dStrut, min(dAxle, dWheels))));

  // Top apron rail highlight strip + bold bottom floor guidance lamp strip inside the corridor.
  float railX0 = leftX + 0.08;
  float railX1 = seg3End - 0.04;
  float railMid = (railX0 + railX1) * 0.5;
  float railHalf = max(0.05, (railX1 - railX0) * 0.5);
  float dTopRail = sdBox(uv - vec2(railMid, 0.225), vec2(railHalf, max(0.026, minT * 0.68)));
  float dBotRail = sdBox(uv - vec2(railMid, -0.07), vec2(railHalf, max(0.034, minT * 0.82)));

  // Spaced illuminated corridor windows / guidance lamps along the corridor length.
  float nLamps = clamp(p_lamps, 2.0, 10.0);
  float along = (uv.x - railX0) / max(railX1 - railX0, 0.08);
  float inSpan = step(0.0, along) * step(along, 1.0);
  float cellF = fract(along * nLamps) - 0.5;
  float lampHalf = 0.28;
  float dLampX = (abs(cellF) - lampHalf) * ((railX1 - railX0) / nLamps);
  float dLampY = abs(uv.y - 0.08) - max(0.062, minT * 1.3);
  float dLamps = inSpan > 0.5 ? max(dLampX, dLampY) : 1.0;

  float dLights = min(min(dTopRail, dBotRail), dLamps);
  float dAll = min(dTubes, dHardware);

  // Crisp edge coverage across soft (via fillw) and flat themes (toon/pixel).
  float coverTubes = fillw(dTubes, max(0.18, PIXEL * 1.4));
  float coverHard = fillw(dHardware, max(0.18, PIXEL * 1.4));
  float coverLights = fillw(dLights, max(0.10, PIXEL * 1.3)) * coverTubes;
  float coverAll = max(coverTubes, coverHard);

  // Bellows fold ribs + apron-light sheen + lock confirmation sweep down the floor lamps.
  float rib = 0.5 + 0.5 * cos((uv.x - noseX) * 70.0);
  float gAmt = clamp(p_glow, 0.25, 2.2);
  float lockSweep = exp(-pow(abs((along - lockAmt * 1.15) * 4.0), 2.0)) * smoothstep(0.0, 0.15, lockAmt);
  float railSheen = exp(-pow(abs((along - ext * 0.85) * 3.8), 2.0)) * (1.0 - lockAmt * 0.5);

  // Colouring: c0 metallic corridor hull, c1 rotunda/collars/bellows/bogie, c2 guidance lamps & lock sweep.
  float hullShade = 0.84 + 0.24 * clamp((uv.y + 0.25) / 0.55, 0.0, 1.0);
  vec3 tubeCol = c0 * hullShade;
  vec3 hardCol = c1 * (0.86 + 0.20 * rib * step(seg3End - 0.04, uv.x));
  vec3 baseCol = mix(tubeCol, hardCol, smoothstep(-0.015, 0.015, dTubes - dHardware));

  // Illuminated floor strips & windows in c2 (accent), brightening cleanly when locked.
  float lampBoost = 0.88 + 0.36 * lockAmt + 0.50 * (lockSweep + railSheen * 0.5) * min(gAmt, 1.6);
  vec3 lightCol = c2 * lampBoost;
  float noseFlash = fillw(abs(uv.x - (noseX - 0.01)) - max(0.034, minT * 0.85), max(0.1, PIXEL * 1.3)) * coverHard * (0.35 + 0.65 * lockAmt);
  vec3 col = mix(baseCol, lightCol, clamp(coverLights * 0.94 + noseFlash * 0.88, 0.0, 1.0));

  float inkD = dAll * max(1.0, 0.075 / max(minT, 0.01));
  vec3 inkedCol = inked(col, inkD);

  // Soft apron-light aura on soft themes (tapered well inside quad edges).
  float haloA = EDGE * p_bloom * (0.28 + 0.18 * lockAmt + 0.12 * min(gAmt, 1.6)) * halo(max(dAll, 0.0), 0.16)
              * (1.0 - smoothstep(0.84, 1.0, max(abs(uv.x), abs(uv.y))));
  float a = max(coverAll, haloA);
  vec3 outRgb = mix(mix(c2, c0, 0.4), inkedCol, clamp(coverAll / max(a, 1e-4), 0.0, 1.0));
  return vec4(outRgb, a);
}`,
});
