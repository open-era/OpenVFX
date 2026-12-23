// Custom WGSL-portable fragment shapes for tech.dial-up-handshake-waves:
//   - modemDeskBox: nostalgic 1990s external desktop modem box with beveled casing, front LED panel,
//     sequentially blinking TX/RX/CD/HS status lights, and a phone-cord jack stub.
//   - quartzToneLadder: ascending dual-column pure-tone handshake ladder (local outbound left rungs +
//     far-end answering right rungs) that climb step by step until both sides lock on the top agreed rung.
//
// All colours derive solely from c0, c1, c2 and inked(). Fixed <= 8 step loops; zero break/continue; 100% WGSL-portable.
import { defineShape } from '../core/define.ts';

const MODEM_HELPERS = `
float mdBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + vec2(r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 mdOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
`;

/** Retro desktop modem box with beveled shell and sequentially blinking handshake status LEDs. */
export const modemDeskBox = defineShape({
  name: 'modem-desk-box',
  about:
    'A compact 1990s desktop modem box with a recessed front status faceplate and blinking TX/RX/CD/HS LED pips: ' +
    'c0 desktop casing, c1 status faceplate trim and lit LED pips, c2 top bevel highlight and active LED gleam.',
  params: {
    /** Handshake progress 0..1 illuminating status LEDs left-to-right. */
    progress: 0.5,
    /** Blink clock 0..10 for TX/RX activity flicker (held steady in reduced motion). */
    blink: 0,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
  },
  thin: '',
  glsl: `${MODEM_HELPERS}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float prog = clamp(p_progress, 0.0, 1.0);
  vec2 p = uv * 1.24;

  // Compact horizontal desktop modem wedge (bold chunky casing framing the front LED strip)
  float dCase = mdBox(p, vec2(0.86, 0.42), 0.10);
  // Subtle rear phone-jack cord terminal block on upper right
  float dJack = mdBox(p - vec2(0.56, 0.45), vec2(0.11, 0.075), 0.025);
  float dAll = min(dCase, dJack) / 1.24;

  float jackMask = fillw(dJack / 1.24, 0.25);
  vec4 col = vec4(mix(c0 * 0.78, c1, 0.35), jackMask * mix(0.95, 1.0, S));

  float caseMask = fill(dCase / 1.24);
  float topBevel = smoothstep(0.14, 0.40, p.y);
  float botBevel = (1.0 - smoothstep(-0.41, -0.22, p.y));
  vec3 bodyCol = mix(c0, mix(c0, c2, 0.38), topBevel);
  bodyCol = mix(bodyCol, c0 * 0.62, botBevel * 0.55);

  // Recessed front bezel status strip across lower-middle of the modem (leaves wide c0 upper & lower casing)
  float dFace = mdBox(p - vec2(0.0, -0.05), vec2(0.68, 0.13), 0.035);
  float faceMask = fillw(dFace / 1.24, 0.26) * caseMask;
  bodyCol = mix(bodyCol, c0 * 0.44, faceMask * 0.80);
  float faceRim = fillw((abs(dFace) - max(0.014, 0.72 * PIXEL)) / 1.24, 0.22) * caseMask;
  bodyCol = mix(bodyCol, c1, faceRim * 0.68);

  // 5 status LED pips (PWR, TX, RX, CD, HS) lighting up sequentially across the faceplate
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float lx = -0.52 + fi * 0.24;
    vec2 lp = p - vec2(lx, -0.04);
    float dLed = (length(lp) - 0.056) / 1.24;
    float ledMask = fillw(dLed, 0.22) * faceMask;
    float threshold = fi * 0.19;
    float isOn = step(threshold, prog);
    float flicker = (i == 1 || i == 2) && prog < 0.82 ? (0.55 + 0.45 * step(0.0, sin(p_blink * 6.2831853 + fi * 2.1))) : 1.0;
    float lit = isOn * flicker;
    vec3 ledCol = mix(c0 * 0.52, mix(c1, c2, 0.45 * (1.0 - S * 0.5)), lit);
    bodyCol = mix(bodyCol, ledCol, ledMask);
    // Soft LED glow bleed on faceplate in soft themes
    float ledGlow = (1.0 - S) * EDGE * 0.55 * lit * halo(max(dLed, 0.0), 0.11);
    bodyCol = mix(bodyCol, c1, ledGlow * faceMask);
  }

  col = mdOver(vec4(bodyCol, caseMask * mix(0.96, 1.0, S)), col);

  float outerHalo = (1.0 - S) * EDGE * 0.28 * halo(max(dAll, 0.0), 0.13);
  if (col.a < 0.01 && outerHalo > 0.005) {
    col = vec4(c0, outerHalo);
  } else {
    col.a = max(col.a, outerHalo);
  }

  return vec4(inked(col.rgb, dAll), col.a);
}`,
});

/** Ascending dual-column pure-tone handshake ladder climbing until both sides lock on the top step. */
export const quartzToneLadder = defineShape({
  name: 'quartz-tone-ladder',
  about:
    'A rising dual-column quartz tone ladder trading call-and-response rungs until both sides agree on the top step: ' +
    'c0 local outbound rungs, c1 far-end answering rungs, c2 agreed lock bridge and active step highlight.',
  params: {
    /** Number of ascending tone rungs (3..8). */
    rungs: 6,
    /** Normalized climbing progress 0..1 (reaches top agreed step near 0.78). */
    progress: 0.65,
    /** Agreement lock pulse 0..1 lighting the top agreed step brightly while lower rungs calm. */
    locked: 0,
    /** Overall thickness scale 0..1 (shrinks cleanly to 0 on exit). */
    weight: 1,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
  },
  thin: '',
  glsl: `${MODEM_HELPERS}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float wt = clamp(p_weight, 0.0, 1.5);
  if (wt < mix(0.025, 0.14, S)) return vec4(0.0);

  float nRungs = clamp(floor(p_rungs + 0.5), 3.0, 8.0);
  float prog = clamp(p_progress, 0.0, 1.0);
  float locked = clamp(p_locked, 0.0, 1.0);
  vec2 p = uv * 1.20;

  // Vertical ladder rails in c2 (secondary) climbing upward with prog on left & right
  float railX = 0.62;
  float railW = max(0.036 * wt, 1.0 * PIXEL);
  float climbTop = mix(-0.76, 0.78, clamp(prog / 0.72, 0.0, 1.0));
  float railHalfH = max(0.02, 0.5 * (climbTop - (-0.78)));
  float railMidY = 0.5 * (climbTop + (-0.78));
  float dRailL = mdBox(p - vec2(-railX, railMidY), vec2(railW, railHalfH), railW * 0.5) / 1.20;
  float dRailR = mdBox(p - vec2(railX, railMidY), vec2(railW, railHalfH), railW * 0.5) / 1.20;
  float dRails = min(dRailL, dRailR);
  float railMask = fillw(dRails, 0.25) * mix(0.72, 1.0, S) * step(0.04, prog);

  vec4 col = vec4(c2, railMask);
  float bestD = dRails;
  float bestW = railW;

  // Fixed 8-step loop (<= 8, WGSL-portable, zero break/continue)
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float isLive = step(fi, nRungs - 0.5);
    float frac = fi / max(nRungs - 1.0, 1.0);
    float ry = mix(-0.74, 0.74, frac);
    float isTop = step(nRungs - 1.5, fi);

    // Local left rung lights first; far-end right rung answers a short beat later
    float leftStart = frac * 0.68;
    float rightStart = leftStart + 0.07;
    float leftOn = clamp((prog - leftStart) / 0.09, 0.0, 1.0) * isLive;
    float rightOn = clamp((prog - rightStart) / 0.09, 0.0, 1.0) * isLive;
    float bothOn = leftOn * rightOn;

    // When locked on the top agreed step, lower rungs calm slightly while the top rung glows bold
    float calmLower = mix(1.0, 0.45 + 0.55 * isTop, locked);
    float rungH = max((0.058 + 0.022 * isTop * locked) * wt * calmLower, 0.88 * PIXEL * step(0.18, wt));

    // Left outbound bar (c0): grows from left rail inward toward center
    float leftSpan = mix(0.04, 0.27, leftOn);
    float dLeft = mdBox(p - vec2(-railX + leftSpan, ry), vec2(leftSpan, rungH), rungH * 0.6) / 1.20;
    float mLeft = fillw(dLeft, 0.24) * step(0.05, leftOn);

    // Right answering bar (c1): grows from right rail inward to meet the left bar
    float rightSpan = mix(0.04, 0.27, rightOn);
    float dRight = mdBox(p - vec2(railX - rightSpan, ry), vec2(rightSpan, rungH), rungH * 0.6) / 1.20;
    float mRight = fillw(dRight, 0.24) * step(0.05, rightOn);

    // Center lock bridge in c2 (secondary) joining left & right once both sides answer on this step
    float dBridge = mdBox(p - vec2(0.0, ry), vec2(0.16 * bothOn, rungH * 0.86), rungH * 0.5) / 1.20;
    float mBridge = fillw(dBridge, 0.22) * step(0.35, bothOn);

    float dStep = min(min(mLeft > 0.01 ? dLeft : 10.0, mRight > 0.01 ? dRight : 10.0), mBridge > 0.01 ? dBridge : 10.0);
    if (dStep < bestD) {
      bestD = dStep;
      bestW = rungH;
    }

    vec3 leftCol = mix(c0, mix(c0, c1, 0.35) * 1.22, isTop * locked * 0.65);
    vec3 rightCol = mix(c1, mix(c1, c0, 0.35) * 1.22, isTop * locked * 0.65);
    vec3 bridgeCol = mix(c2, mix(c2, c1, 0.35), 0.35 * isTop * locked);

    col = mdOver(vec4(leftCol, mLeft * mix(0.92, 1.0, S)), col);
    col = mdOver(vec4(rightCol, mRight * mix(0.92, 1.0, S)), col);
    col = mdOver(vec4(bridgeCol, mBridge * mix(0.94, 1.0, S)), col);

    // Soft glowing bloom around newly lit & top agreed rungs in soft themes
    float stepGlow = (1.0 - S) * EDGE * (0.28 + 0.45 * isTop * locked) * halo(max(dStep, 0.0), 0.09) * step(0.05, leftOn);
    if (stepGlow > 0.005) {
      col = mdOver(vec4(mix(c0, c1, 0.5), stepGlow), col);
    }
  }

  if (col.a < 0.002) return vec4(0.0);
  float inkD = bestD * max(1.0, 0.08 / max(bestW, 1e-4));
  return vec4(inked(col.rgb, inkD), col.a);
}`,
});
