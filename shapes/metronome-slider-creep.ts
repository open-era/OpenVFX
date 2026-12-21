import { defineShape } from '../core/index.ts';

// The metronome cabinet: tapered wooden body, plinth, stepped cornice and a recessed front scale panel.
// Drawn in a square quad whose half-size matches the effect's case radius (1.35 units), so every part of
// the prop shares one coordinate frame.
export const metronomeCase = defineShape({
  name: 'metronome-case',
  about: 'Upright metronome cabinet with a tapered wooden body, plinth, cornice and recessed front panel.',
  params: {},
  glsl: `vec4 shape(vec2 s) {
  vec2 uv = s * 1.07;
  float yB = -0.926;
  float yT = 0.741;
  float wB = 0.652;
  float wT = 0.415;
  float h = yT - yB;
  float dw = wB - wT;
  float dSide = (h * (abs(uv.x) - wB) + dw * (uv.y - yB)) / length(vec2(h, dw));
  float dBody = max(dSide, max(yB - uv.y, uv.y - yT));

  // Plinth (rounded foot).
  vec2 qp = abs(uv - vec2(0.0, -0.911)) - vec2(0.681, 0.022);
  float dPlinth = length(max(qp, vec2(0.0))) + min(max(qp.x, qp.y), 0.0) - 0.030;

  // Cornice under the cap.
  vec2 qc = abs(uv - vec2(0.0, 0.766)) - vec2(0.424, 0.020);
  float dCornice = length(max(qc, vec2(0.0))) + min(max(qc.x, qc.y), 0.0) - 0.020;

  // Peaked roof cap.
  float yRoof = 0.935;
  float yEave = 0.807;
  float roofW = 0.311 * clamp((yRoof - uv.y) / (yRoof - yEave), 0.0, 1.0);
  float dCap = max(abs(uv.x) - roofW, max(yEave - uv.y, uv.y - yRoof));

  float dCase = min(min(dBody, dPlinth), min(dCornice, dCap));

  // Recessed face panel (a narrower trapezoid inside the body).
  float yPb = -0.807;
  float yPt = 0.637;
  float wPb = 0.545;
  float wPt = 0.330;
  float hP = yPt - yPb;
  float dwP = wPb - wPt;
  float dPSide = (hP * (abs(uv.x) - wPb) + dwP * (uv.y - yPb)) / length(vec2(hP, dwP));
  float dPanel = max(dPSide, max(yPb - uv.y, uv.y - yPt));

  float l = clamp(0.5 - s.x * 0.85 + s.y * 0.35, 0.0, 1.0);
  vec3 outer = mix(c1, c0, 0.16 + 0.32 * l);
  vec3 trim = mix(c1, c0, 0.06 + 0.18 * l);
  vec3 face = mix(c1, c2, 0.80 + 0.20 * l);
  float isTrim = max(fillw(dPlinth * 1.4, 0.25), fillw(dCornice * 1.4, 0.25));
  isTrim = max(isTrim, fillw(dCap * 1.4, 0.25));
  vec3 col = mix(outer, trim, isTrim);
  col = mix(col, face, fillw(dPanel, 0.35));

  // Recessed vertical channel that the rod and slider travel in.
  float dChan = max(abs(uv.x) - 0.118, max(-0.190 - uv.y, uv.y - 0.600));
  col = mix(col, mix(c1, c0, 0.12), 0.45 * fillw(dChan, 0.25) * fillw(dPanel, 0.35));

  // Thin accent inlay running round the recessed panel.
  float inlay = abs(dPanel + 0.048) - 0.012;
  col = mix(col, mix(c0, c1, 0.4), 0.85 * fillw(inlay, 0.12) * step(dPanel, -0.003));

  // Bevel highlight on the lit left edge of the cabinet.
  float edge = fillw(max(dCase + 0.052, -(dCase + 0.014)), 0.15);
  float high = clamp(0.55 - s.x * 1.3 + s.y * 0.7, 0.0, 1.0);
  col = mix(col, mix(c0, c2, 0.4), 0.55 * edge * high);

  // Two brass pins at the lower corners of the panel.
  vec2 pq = vec2(abs(uv.x) - 0.44, uv.y + 0.72);
  float dPin = length(pq) - 0.022;
  col = mix(col, mix(c0, c1, 0.3), fillw(dPin, 0.1));

  return vec4(inked(col, dCase * 1.15), fillw(dCase, 0.4));
}`,
});

// Scale ticks along the slider's travel, lit from the bottom as the weight climbs.
export const metronomeScale = defineShape({
  name: 'metronome-scale',
  about: 'Horizontal scale ticks on the metronome panel that light up from the bottom as the slider climbs.',
  params: { divisions: 6, lit: 1, low: -0.095, high: 0.44 },
  glsl: `vec4 shape(vec2 s) {
  vec2 uv = s * 1.07;
  float span = max(p_high - p_low, 0.001);
  float divs = max(p_divisions, 1.0);
  float f = (uv.y - p_low) / span * divs;
  float k = clamp(floor(f + 0.5), 0.0, divs);
  float yk = p_low + k / divs * span;
  float valid = step(-0.5, f) * step(f, divs + 0.5);
  float isLit = step(k, p_lit - 0.5);
  float ax = abs(uv.x);
  float inner = mix(0.202, 0.160, isLit);
  float outer = 0.316;
  float halfT = mix(0.010, 0.020, isLit);
  float dy = abs(uv.y - yk);
  float dTick = max(max(dy - halfT, inner - ax), ax - outer);
  float dDot = length(vec2(ax - (inner - 0.022), dy)) - 0.022;
  dDot = mix(1.0, dDot, isLit);
  float d = min(dTick, dDot);
  d = mix(1.0, d, valid);
  float dotMask = fillw(dDot, 0.2);
  vec3 col = mix(mix(c1, c0, 0.06), mix(c0, c2, 0.82), isLit);
  col = mix(col, c2, dotMask * 0.85);
  return vec4(col, fillw(d, 0.25));
}`,
});

// The swinging pendulum rod, drawn along local +y so the layer can rotate it about the pivot.
export const metronomeRod = defineShape({
  name: 'metronome-rod',
  about: 'Slender tapered pendulum rod with a rounded tip and a bright highlight stripe.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float t = clamp(uv.y * 0.5 + 0.5, 0.0, 1.0);
  float hw = mix(0.44, 0.32, t);
  float dBar = max(abs(uv.x) - hw, abs(uv.y) - 0.900);
  float dTip = length(uv - vec2(0.0, 0.750)) - 0.145;
  float d = min(dBar, dTip);
  float l = clamp(0.5 - uv.x * 1.6, 0.0, 1.0);
  vec3 col = mix(c1, c0, 0.38 + 0.62 * l);
  float stripe = abs(uv.x + 0.16) - 0.085;
  col = mix(col, c2, 0.72 * fillw(max(stripe, d + 0.018), 0.15));
  col = mix(col, c2, 0.5 * fillw(dTip, 0.25));
  return vec4(inked(col, d * 0.6), fillw(d, 0.3));
}`,
});

// The sliding weight block clamped on the rod, with a slotted thumb screw on its face.
export const metronomeWeight = defineShape({
  name: 'metronome-weight',
  about: 'Rounded brass weight block with a slotted thumb screw and a bright pulse rim.',
  params: { pulse: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv) - vec2(0.58, 0.31);
  float d = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - 0.14;
  float l = clamp(0.5 - uv.x * 0.7 + uv.y * 0.9, 0.0, 1.0);
  vec3 body = mix(c1, c0, 0.30 + 0.70 * l);
  float rim = smoothstep(-0.16, -0.045, d);
  body = mix(body, c2, rim * (0.26 + 0.48 * l));
  float groove = abs(uv.y - 0.17) - 0.042;
  body = mix(body, c1, 0.55 * fillw(max(groove, d), 0.15));

  // Slotted screw knob on the right side.
  vec2 sc = uv - vec2(0.40, 0.0);
  float dScrew = length(sc) - 0.215;
  float slot = abs(dot(sc, vec2(0.7071, 0.7071))) - 0.040;
  vec3 screw = mix(c1, c0, 0.45 + 0.45 * clamp(0.5 - sc.x * 1.2 + sc.y * 1.2, 0.0, 1.0));
  screw = mix(screw, c2, 0.7 * smoothstep(-0.10, 0.0, dScrew) * clamp(0.6 - sc.x - sc.y, 0.0, 1.0));
  screw = mix(screw, c1, fillw(max(slot, dScrew), 0.1));
  body = mix(body, screw, fillw(dScrew, 0.2));

  body = mix(body, c2, 0.35 * p_pulse * rim);
  return vec4(inked(body, d * 0.32), fillw(d, 0.5));
}`,
});

// The pivot boss: a compact round axle cap kept well inside a roomy quad, so even at thumbnail size
// the drawing fades to nothing long before the edge of its own quad.
export const metronomeHub = defineShape({
  name: 'metronome-hub',
  about: 'Round pivot boss with a bright slotted axle cap, drawn small inside a roomy quad.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float dOuter = r - 0.24;
  float dInner = r - 0.125;
  float dSlot = abs(uv.y + uv.x * 0.35) - 0.022;
  vec3 rim = mix(c1, c0, clamp(0.55 - uv.x * 0.9 + uv.y * 0.8, 0.0, 1.0));
  vec3 col = mix(rim, c2, fillw(dInner, 0.15));
  col = mix(col, c1, 0.85 * fillw(max(dSlot, dInner), 0.08));
  return vec4(inked(col, dOuter * 1.2), fillw(dOuter, 0.3));
}`,
});

// A four-point tick sparkle with a hot core and a small ring: one beat of the metronome.
export const metronomePulse = defineShape({
  name: 'metronome-pulse',
  about: 'Four-point sparkle with a hot centre and a thin ring, for each metronome tick.',
  params: {},
  glsl: `vec4 shape(vec2 s) {
  vec2 uv = s * 1.12;
  vec2 q = abs(uv);
  float w = 0.20;
  float dStar = min(q.x - w * (1.0 - q.y), q.y - w * (1.0 - q.x));
  float dRing = abs(length(uv) - 0.70) - 0.075;
  float dCore = length(uv) - 0.26;
  float starA = fillw(dStar, 0.2);
  float ringA = fillw(dRing, 0.15);
  float coreA = fillw(dCore, 0.2);
  vec3 star = mix(c1, c0, clamp(0.7 - dStar * 1.6, 0.0, 1.0));
  vec3 ring = mix(c2, c1, 0.35);
  vec3 col = mix(ring, star, starA);
  col = mix(col, c0, coreA);
  return vec4(col, max(max(starA, ringA), coreA));
}`,
});
