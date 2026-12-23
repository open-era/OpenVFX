// A heavy charging compressed-air bow wave: a bold parabolic shock cone pushing forward along +x,
// blazing at its leading edge with rushing slipstream bands and a trailing secondary compression chevron.
// Every animated term reads U (layer time 0..1) with integer cycle counts, never T or SEED, so
// sustained loops close seamlessly without any jump at period boundaries.
import { defineShape } from '../core/define.ts';

export const chargeCone = defineShape({
  name: 'charge-cone',
  about:
    'A compressed-air bow-wave cone pointing along +x: c0 main body, c1 blazing leading edge, c2 deep wake and ' +
    'trailing pressure chevron. Keep nose, span and wide inside about 0.75 of the quad so soft glow never clips.',
  params: {
    /** Leading nose x position in uv units (-1..1). */
    nose: 0.68,
    /** Horizontal length from nose back to the swept wing tips, in uv units. */
    span: 1.32,
    /** Half-height across the swept wing tips, in uv units. */
    wide: 0.72,
    /** Horizontal thickness of the compressed-air wall at the nose, in uv units. */
    thick: 0.42,
    /** Strength of the trailing secondary compression chevron, 0..1. */
    chevron: 1,
    /** Whole slipstream wave cycles rushing backward per period; 0 holds still. */
    flow: 3,
    /** Whole stride-synced leading-edge pulses per period; 0 holds steady. */
    pulse: 3,
    /** 1 draws opaque cel/pixel bands with no soft translucent halo (for flat themes); 0 is soft glowing air. */
    solid: 0,
    /** Constant per-play phase offset, in turns. */
    phase: 0,
    /** 1 keeps the cone's own colours; toward 0 shifts everything toward c1 for an opening or closing flash. */
    tone: 1,
  },
  glsl: `
// Straight-alpha "top over under".
vec4 coneOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}

// Signed distance to a rounded-nose parabolic bow-wave shell pointing along +x, plus its outer-face distance.
vec2 bowShell(vec2 q, float noseX, float shellLen, float halfW, float wallT) {
  float hw = max(halfW, 0.08);
  float sl = max(shellLen, 0.14);
  float wt = clamp(wallT, 0.0, sl * 0.85);
  float ay = abs(q.y) / hw;
  // Slightly sharper wedge-cone profile (mix of cone |y|^1.5 and rounded prow y^2) for a heavy ram silhouette.
  float yPow = mix(ay * sqrt(ay + 0.02), ay * ay, 0.55);
  float xOut = noseX - sl * yPow;
  float xIn = (noseX - wt) - (sl - wt) * yPow;
  float dPow = mix(1.5 * sqrt(ay + 0.02), 2.0 * ay, 0.55) / hw;
  float slopeOut = sl * dPow;
  float gradOut = sqrt(1.0 + slopeOut * slopeOut);
  float dOut = (q.x - xOut) / gradOut;
  float slopeIn = (sl - wt) * dPow;
  float gradIn = sqrt(1.0 + slopeIn * slopeIn);
  float dIn = (xIn - q.x) / gradIn;
  return vec2(max(dOut, dIn), dOut);
}

vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float isSolid = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float halfW = max(p_wide, 0.08);
  float shellLen = max(p_span, 0.14);
  float wallT = clamp(p_thick, 0.0, shellLen * 0.82);
  float wallOn = step(mix(1e-4, 0.85 * px, isSolid), wallT);

  // Main compressed-air prow shell.
  vec2 mainS = bowShell(uv, p_nose, shellLen, halfW, wallT);
  float dMain = mainS.x;
  float dOut = mainS.y;

  // Coordinates along the cone: back (0 at nose, 1 at tips), across (0 at front face, 1 at inner face).
  float back = clamp((p_nose - uv.x) / shellLen, 0.0, 1.0);
  float ay = abs(uv.y) / halfW;
  float dPow = mix(1.5 * sqrt(ay + 0.02), 2.0 * ay, 0.55) / halfW;
  float gradOut = sqrt(1.0 + (shellLen * dPow) * (shellLen * dPow));
  float localThick = max(wallT * max(1.0 - ay * ay, 0.08) / gradOut, 0.02);
  float across = clamp(-dOut / localThick, 0.0, 1.0);

  // Seamless pressure waves rushing backward along -x and stride-synced pulse.
  float flowN = floor(p_flow + 0.5);
  float pulseN = floor(p_pulse + 0.5);
  float waveAng = TURN * (back * 2.5 + ay * 0.4 - flowN * U - p_phase);
  float wave = 0.5 + 0.5 * cos(waveAng);
  float ridge = smoothstep(0.52, 0.9, wave);
  float beat = pulseN > 0.5 ? (0.5 + 0.5 * cos(TURN * (pulseN * U + 0.5))) : 0.5;

  // Guard keeps soft glow strictly inside the quad border so it never clips into a hard box edge.
  float guard = (1.0 - smoothstep(0.76, 0.95, abs(uv.x))) * (1.0 - smoothstep(0.76, 0.95, abs(uv.y)));

  // Soft-theme outer shock halo plus subtle compressed-air wake fill inside the cone cradle.
  float haloA = (1.0 - isSolid) * EDGE * 0.65 * halo(max(dMain, 0.0), 0.14) * (0.86 + 0.24 * beat) * guard * wallOn;
  float innerAir = (1.0 - isSolid) * EDGE * 0.24 * (1.0 - smoothstep(-0.18, 0.08, dOut)) * (1.0 - smoothstep(0.05, 0.85, back)) * (1.0 - smoothstep(0.65, 1.02, ay)) * guard * wallOn;
  vec3 haloCol = mix(c0, c1, 0.35 * (1.0 - back));
  vec4 col = vec4(haloCol, clamp(max(haloA, innerAir), 0.0, 1.0));

  // Trailing secondary compression chevron nestled behind the main prow, strongly showing c2 (secondary).
  float chevT = wallT * 0.56 * clamp(p_chevron, 0.0, 1.4);
  float chevOn = step(mix(1e-3, 0.85 * px, isSolid), chevT) * step(0.05, p_chevron);
  float nose2 = p_nose - wallT * 1.18 - 0.04;
  float span2 = shellLen * 0.68;
  float wide2 = halfW * 0.84;
  vec2 chevS = bowShell(uv, nose2, span2, wide2, chevT);
  float dChev = chevS.x;
  float chevBack = clamp((nose2 - uv.x) / max(span2, 0.1), 0.0, 1.0);
  float chevFill = fill(dChev) * chevOn;
  float chevHalo = (1.0 - isSolid) * EDGE * 0.38 * halo(max(dChev, 0.0), 0.09) * guard * chevOn;
  float chevA = max(chevFill * mix(0.88, 1.0, isSolid), chevHalo);
  vec3 chevRgb = mix(c2, c0, 0.25 * (1.0 - chevBack) + 0.15 * ridge * (1.0 - isSolid));
  float chevInkD = dChev * max(1.0, 0.08 / max(chevT, 1e-4));
  col = coneOver(vec4(inked(chevRgb, chevInkD), clamp(chevA, 0.0, 1.0)), col);

  // Main prow body: deep c2 inner wake -> vibrant c0 compressed air -> blazing c1 leading shock edge.
  float bodyFill = fill(dMain) * wallOn;
  float rimSoft = (1.0 - smoothstep(0.02, 0.38, across)) * (0.76 + 0.24 * (1.0 - back)) * (0.88 + 0.18 * beat);
  float rimSolid = step(across, 0.28 + 0.09 * (1.0 - back) + 0.04 * beat) * step(back, 0.88);
  float rimMix = mix(rimSoft, rimSolid, isSolid);

  float wakeSoft = smoothstep(0.42, 0.94, across) * 0.78 + smoothstep(0.45, 0.98, back) * 0.45;
  float wakeSolid = step(0.52, across + 0.2 * back);
  float wakeMix = clamp(mix(wakeSoft, wakeSolid, isSolid), 0.0, 1.0);

  vec3 bodyRgb = mix(c0, c2, wakeMix * 0.85);
  bodyRgb = mix(bodyRgb, c1, clamp(rimMix + 0.22 * ridge * (1.0 - across) * (1.0 - isSolid), 0.0, 1.0));
  // Crisp pressure-wave chevron band on solid themes so air visibly rushes backward without alpha.
  float solidStripe = isSolid * step(0.72, wave) * step(0.24, across) * step(across, 0.56) * step(back, 0.84);
  bodyRgb = mix(bodyRgb, c1, 0.48 * solidStripe);

  float inkD = dMain * max(1.0, 0.08 / max(wallT, 1e-4));
  vec3 finalMain = inked(mix(c1, bodyRgb, clamp(p_tone, 0.0, 1.0)), inkD);
  col = coneOver(vec4(finalMain, bodyFill), col);

  return vec4(col.rgb, clamp(col.a, 0.0, 1.0));
}
`,
});
