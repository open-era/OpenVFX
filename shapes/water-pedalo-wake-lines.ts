// Shapes for water.pedalo-wake-lines: fanning V-wake ripple lines on the lake surface,
// glossy round-nosed candy pedalo hull, sliding sky-band clear-coat sheen, and stern paddle wheel.
import { defineShape } from '../core/define.ts';

const HELPERS = `
float sdBox(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}
float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - (b - r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
// Shared signed distance for the plump round-nosed pedalo hull body in local boat coordinates (bow at +x, stern at -x).
float sdHullBody(vec2 q) {
  // Generous curved fiberglass side panel sweeping up toward the plump rounded nose (+x).
  float bowLift = smoothstep(0.05, 0.84, q.x) * 0.14;
  float sternLift = (1.0 - smoothstep(-0.80, -0.18, q.x)) * 0.05;
  vec2 p = q - vec2(0.0, bowLift + sternLift - 0.14);
  float dMain = sdRoundBox(p, vec2(0.76, 0.34), 0.25);
  // Plump rounded bow prow bulb for unmistakable leisure pedalo silhouette.
  float dNose = length((q - vec2(0.54, -0.02)) * vec2(0.84, 1.05)) - 0.32;
  return min(dMain, dNose);
}
`;

/** Fanning V-shaped wake lines and trailing water ripples spreading behind the pedalo stern on the lake. */
export const pedaloWakeVee = defineShape({
  name: 'pedalo-wake-vee',
  about: 'Fanning V-shaped wake lines and rhythmic water ripples spreading behind a gliding pedalo.',
  params: {
    spread: 1.0, lines: 4, phase: 0, flat: 0,
  },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  // Boat bow sits around uv.x = +0.58; wake fans backward along -x toward uv.x = -0.92.
  float edgeSafe = 1.0 - smoothstep(0.76, 0.97, max(abs(uv.x), abs(uv.y)));
  vec2 p = uv - vec2(0.54, 0.0);
  float back = -p.x;
  float ay = abs(p.y);
  float minPx = PIXEL * 0.95;

  // V-fan opening slope driven by spread.
  float slope = 0.25 + 0.20 * clamp(p_spread, 0.4, 1.7);

  // Travelling chevron wake wave phase sliding backward smoothly from bow to tail.
  float flow = back * 4.0 - p_phase * 6.2831853;
  float rippleMod = 0.024 * sin(flow + ay * 5.0);

  // Multiple bold parallel V-wake lines fanning out on both sides of the stern.
  float count = clamp(p_lines, 2.0, 6.0);
  float dLines = 10.0;
  float lineId = 0.0;
  for (int i = 0; i < 6; i++) {
    if (float(i) < count - 0.5) {
      float f = float(i) / max(count - 1.0, 1.0);
      float armSlope = slope * mix(0.28, 1.0, f);
      float armStart = mix(0.16, 0.0, f);
      float armLen = mix(1.06, 1.38, f);
      vec2 a = vec2(-armStart, mix(0.06, 0.16, f));
      vec2 b = vec2(-armLen, a.y + (armLen - armStart) * armSlope);
      vec2 qMir = vec2(p.x, ay + rippleMod * (0.4 + 0.6 * f));
      float halfW = max(minPx, mix(0.036, 0.056, f) * (1.0 - 0.30 * clamp(back / 1.45, 0.0, 1.0)));
      float dArm = sdSeg(qMir, a, b) - halfW;
      if (dArm < dLines) {
        dLines = dArm;
        lineId = f;
      }
    }
  }

  // Sleek tapered stern foam trail + subtle bow waterline foam collar cradling the hull chine.
  float dFoam = sdSeg(vec2(p.x, ay * 1.65), vec2(-0.18, 0.0), vec2(-0.88, 0.0)) - mix(0.20, 0.05, clamp(back / 1.0, 0.0, 1.0));
  float dBowCollar = abs(length(vec2((p.x - 0.06) * 0.9, ay * 2.1)) - 0.24) - max(minPx, 0.028);
  dBowCollar = max(dBowCollar, -p.x - 0.16);
  dLines = min(dLines, dBowCollar);
  float tailFade = (1.0 - smoothstep(0.28, 1.45, back)) * smoothstep(-0.32, 0.02, back);
  float crest = 0.5 + 0.5 * sin(back * 10.0 - p_phase * 6.2831853);

  if (p_flat > 0.5 || EDGE <= 0.2) {
    float aLine = fillw(dLines, 0.16) * step(0.12, edgeSafe) * step(0.12, tailFade);
    float aFoam = fillw(dFoam, 0.20) * step(0.12, edgeSafe) * step(0.05, back);
    float cover = max(aLine, aFoam);
    vec3 lineCol = mix(c1, c2, clamp(lineId * 0.65 + crest * 0.35, 0.0, 1.0));
    vec3 col = mix(c0, lineCol, aLine);
    return vec4(col, cover);
  }

  float aLine = fillw(dLines, 0.22) * tailFade * edgeSafe;
  float lineGlow = halo(max(dLines, 0.0), 0.10) * 0.48 * tailFade * edgeSafe;
  float aFoam = halo(max(dFoam, 0.0), 0.28) * 0.42 * tailFade * edgeSafe;
  float cover = clamp(max(max(aLine * 0.90, lineGlow), aFoam), 0.0, 1.0);
  vec3 lineCol = mix(c0, c1, smoothstep(0.15, 0.75, aLine + lineGlow));
  lineCol = mix(lineCol, c2, clamp(crest * aLine * 0.72, 0.0, 1.0));
  vec3 col = mix(c0, lineCol, clamp((aLine + lineGlow) / max(cover, 1e-4), 0.0, 1.0));
  return vec4(col, cover);
}`,
});

/** Round-nosed candy-painted pedalo hull with sculpted lounge seats, sun canopy arch, and rub-rail bumper. */
export const pedaloHull = defineShape({
  name: 'pedalo-hull',
  about: 'A glossy round-nosed leisure pedalo hull with curved deck, sculpted lounge seats, canopy arch and rub-rail.',
  params: { hullHue: 0.35, gloss: 1.0 },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  float dHull = sdHullBody(uv);

  // Short stern transom mounting arm joining cleanly to the paddle wheel hub.
  float dMount = sdSeg(uv, vec2(-0.62, -0.14), vec2(-0.78, -0.16)) - 0.065;
  dHull = min(dHull, dMount);

  // Twin sculpted contoured pedalo lounge seats rising above the curved deck well.
  float dSeatBack = sdRoundBox(uv - vec2(-0.22, 0.28), vec2(0.17, 0.18), 0.08);
  float dSeatFront = sdRoundBox(uv - vec2(0.05, 0.23), vec2(0.15, 0.14), 0.07);

  // Striped sun-canopy shade & chrome rail arch framing the cockpit cleanly.
  float dPostL = sdSeg(uv, vec2(-0.36, 0.16), vec2(-0.30, 0.56)) - 0.030;
  float dPostR = sdSeg(uv, vec2(0.24, 0.18), vec2(0.18, 0.54)) - 0.028;
  float dAwning = sdRoundBox(uv - vec2(-0.06, 0.58), vec2(0.32, 0.065), 0.045);
  float dCanopy = min(min(dPostL, dPostR), dAwning);

  // Rubber bumper rub-rail curving smoothly along the upper waist of the hull.
  float bowLift = smoothstep(0.05, 0.84, uv.x) * 0.14;
  float sternLift = (1.0 - smoothstep(-0.80, -0.18, uv.x)) * 0.05;
  float railY = 0.05 + bowLift + sternLift;
  float dBumper = max(dHull - 0.012, abs(uv.y - railY) - 0.038);

  float dSeats = min(dSeatBack, dSeatFront);
  float dAll = min(min(dHull, dSeats), dCanopy);
  float a = fillw(dAll, 0.18);

  // Candy hull paint shading: hullHue shifts smoothly across primary lacquer (0) to accent-tinted candy (1).
  vec3 candyBase = mix(c0, c2, clamp(p_hullHue * 0.72, 0.0, 1.0));
  vec3 candyDeep = mix(c1, candyBase * 0.60, 0.44);

  // Rich cylindrical glossy curvature shading across the plump fiberglass side panel.
  float curveY = clamp((uv.y - (railY - 0.40)) / 0.52, 0.0, 1.0);
  float curveX = smoothstep(-0.75, 0.72, uv.x);
  vec3 hullCol = mix(candyDeep, candyBase, smoothstep(0.08, 0.72, curveY) * 0.86 + 0.14 * curveX);
  // Subtle lake bounce light under the rounded lower chine.
  float waterBounce = (1.0 - smoothstep(0.02, 0.26, curveY)) * 0.26;
  hullCol = mix(hullCol, c2, waterBounce);

  // Contrasting cockpit seats, sun canopy awning stripes, and deep rub-rail bumper.
  vec3 seatCol = mix(c2, c0, 0.34);
  float awningStripe = step(0.0, sin(uv.x * 26.0));
  vec3 canopyCol = mix(c2, c0, awningStripe * 0.55);
  vec3 bumperCol = mix(c1 * 0.52, c0 * 0.42, 0.30);

  vec3 col = hullCol;
  col = mix(col, seatCol, step(dSeats, dHull + 0.004));
  col = mix(col, canopyCol, step(dCanopy, min(dHull, dSeats) + 0.004));
  col = mix(col, bumperCol, fillw(dBumper, 0.16) * step(dHull, 0.01));

  col = inked(col, dAll * 1.65);
  return vec4(col, a);
}`,
});

/** Broad, soft band of sky reflection sliding along the curved glossy side of the pedalo hull. */
export const pedaloSkySheen = defineShape({
  name: 'pedalo-sky-sheen',
  about: 'A broad sky reflection band sliding along the curved glossy side of a pedalo hull.',
  params: {
    gloss: 1.0, slide: 0.0, sweep: 0.65, flat: 0,
  },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  // Mask strictly inside the rounded glossy fiberglass side panel.
  float dHull = sdHullBody(uv) + 0.032;
  float inHull = fillw(dHull, 0.16);

  float bowLift = smoothstep(0.05, 0.84, uv.x) * 0.14;
  float sternLift = (1.0 - smoothstep(-0.80, -0.18, uv.x)) * 0.05;
  float curveCenterY = -0.09 + bowLift + sternLift;

  // Broad sky-reflection horizon band hugging the curved hull side.
  float bandThick = 0.11 + 0.065 * clamp(p_gloss, 0.3, 1.8);
  // Slides smoothly along the curved side and rounded bow nose as light drifts over the deck.
  float driftX = p_slide * 0.52 * clamp(p_sweep, 0.1, 1.3);
  float curveArch = -0.06 * (uv.x - driftX) * (uv.x - driftX);
  float dy = uv.y - (curveCenterY + curveArch);
  float lx = (uv.x - (0.12 + driftX)) / (0.60 + 0.14 * p_gloss);
  float along = clamp(1.0 - lx * lx, 0.0, 1.0);
  along = smoothstep(0.0, 0.62, along);

  // Broad sky reflection band + luminous upper clear-coat specular ridge.
  float skyBand = clamp(1.0 - abs(dy) / bandThick, 0.0, 1.0);
  skyBand = skyBand * skyBand * (3.0 - 2.0 * skyBand) * along;
  float hotLine = exp(-pow(abs((dy - bandThick * 0.24) / max(bandThick * 0.24, 0.01)), 2.0)) * along;

  // Crisp 4-point star glint riding the rounded bow shoulder where the light settles.
  vec2 gp = vec2(clamp(0.42 + driftX * 0.55, -0.35, 0.68), curveCenterY + 0.08);
  vec2 gq = abs(uv - gp);
  float gSz = 0.14 + 0.06 * p_gloss;
  float armX = max(gq.x - gSz * 1.15, gq.y - gSz * 0.18 * (1.0 - clamp(gq.x / max(gSz * 1.15, 0.01), 0.0, 0.86)));
  float armY = max(gq.y - gSz * 0.98, gq.x - gSz * 0.18 * (1.0 - clamp(gq.y / max(gSz * 0.98, 0.01), 0.0, 0.86)));
  float dStar = min(armX, armY);
  float aStar = fillw(dStar, 0.14);
  float starHalo = EDGE * 0.58 * halo(max(length(uv - gp) - gSz * 0.1, 0.0), gSz * 1.35);

  vec3 col = mix(c2, c0, clamp(skyBand * 1.15, 0.0, 1.0));
  col = mix(col, c1, clamp(hotLine * 0.88 + aStar * 0.92, 0.0, 1.0));

  if (p_flat > 0.5 || EDGE <= 0.2) {
    // Crisp curved cel-shaded lacquer reflection ribbon + solid star glint, zero semi-transparent fringe.
    float flatBand = step(0.30, skyBand) * inHull;
    float flatA = max(flatBand, step(0.34, aStar));
    return vec4(col, flatA);
  }

  float glossA = clamp(skyBand * (0.72 + 0.22 * clamp(p_gloss, 0.3, 1.8)) * inHull, 0.0, 1.0);
  float cover = clamp(max(glossA, max(aStar, starHalo)), 0.0, 1.0);
  return vec4(col, cover);
}`,
});

/** Rotating stern paddle wheel driving the pedalo forward with radial float blades and solid hub. */
export const pedaloPaddleWheel = defineShape({
  name: 'pedalo-paddle-wheel',
  about: 'A rotating six-blade pedalo paddle wheel with central hub and circular outer rim.',
  params: { spin: 0 },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  vec2 q = rot2(p_spin * 6.2831853) * uv;
  float r = length(q);

  // Sturdy outer rim ring and solid central crank hub.
  float dRim = abs(r - 0.64) - 0.09;
  float dHub = r - 0.28;

  // Six radial paddle blades with crisp float paddles (polar fold, zero loops!).
  float ang = atan(q.y, q.x);
  float sector = 6.2831853 / 6.0;
  float aFold = mod(ang + sector * 0.5, sector) - sector * 0.5;
  vec2 qp = vec2(cos(aFold), abs(sin(aFold))) * r;
  float dSpoke = sdRoundBox(qp - vec2(0.42, 0.0), vec2(0.24, 0.075), 0.025);
  float dFloat = sdRoundBox(qp - vec2(0.76, 0.0), vec2(0.11, 0.145), 0.03);
  float dBlade = min(dSpoke, dFloat);

  float dAll = min(min(dRim, dHub), dBlade);
  float a = fillw(dAll, 0.20);

  vec3 col = mix(c0, c1, smoothstep(0.45, 0.82, r));
  col = mix(col, c2, step(dHub, min(dRim, dBlade) + 0.01));
  col = inked(col, dAll * 1.45);
  return vec4(col, a);
}`,
});
