// Shapes for ui.paused-match-clock: a scoreboard-style match clock that counts down, freezes on pause and
// drains its colour to grey across the panel as a scan front passes.
// - clockPanel: rounded scoreboard housing with bezel, header pips, divider, corner bolts and a local grey-drain front.
// - clockDigits: four analytical 7-segment digits with a colon and faint unlit segments, drained locally by the front.
// - pauseBadge: the rounded square pause seal with two bold bars that stamps onto the top rim.
// - clockBar: the remaining-time bar in the panel's lower slot, filled from the left with a bright leading edge.
// - drainSweep: the bright scan band that travels across the panel while the colour drains out of it.
import { defineShape } from '../core/define.ts';

/** Rounded scoreboard housing for the match clock. c0 frames the rim, c1 shades the face, c2 paints trim and pips. */
export const clockPanel = defineShape({
  name: 'paused-match-panel',
  about: 'A rounded scoreboard clock panel with a bright rim, header pips, divider line and corner bolts; pixels left of the drain front turn grey.',
  params: { corner: 0.12, bezel: 0.055, front: -3 },
  glsl: `float pmPanelBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float pmPanelBar(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float corner = clamp(p_corner, 0.02, 0.42);
  float bezel = clamp(p_bezel, 0.022, 0.10);
  vec2 halfP = vec2(0.88, 0.50);
  float dBody = pmPanelBox(q, halfP, corner);
  float dFace = pmPanelBox(q, halfP - vec2(bezel), max(corner - bezel * 0.8, 0.015));

  float mBody = fillw(dBody, 0.55);
  float mFace = fillw(dFace, 0.5);
  float mRim = clamp(mBody - mFace, 0.0, 1.0);

  // Accent trim line running inside the bezel.
  float dTrim = abs(dFace + 0.042) - 0.011;
  float mTrim = fillw(dTrim, 0.1) * mFace;

  // Header pips: two small blocks flanking the badge slot, each with a bright highlight strip.
  vec2 pipP = abs(q) - vec2(0.66, 0.315);
  float dPip = pmPanelBox(pipP, vec2(0.085, 0.05), 0.022);
  float mPip = fillw(dPip, 0.12) * mFace;
  vec2 pipHiP = abs(q) - vec2(0.66, 0.338);
  float dPipHi = pmPanelBox(pipHiP, vec2(0.05, 0.011), 0.008);
  float mPipHi = fillw(dPipHi, 0.08) * mPip;

  // Divider under the header row.
  float dDiv = pmPanelBar(q - vec2(0.0, 0.245), vec2(0.74, 0.007));
  float mDiv = fillw(dDiv, 0.1) * mFace;

  // Corner bolts on the face.
  vec2 boltP = abs(q) - vec2(0.755, 0.395);
  float dBolt = length(boltP) - 0.021;
  float mBolt = fillw(dBolt, 0.09) * mFace;

  vec3 faceCol = c1 * mix(0.60, 0.86, smoothstep(-0.46, 0.46, q.y));
  faceCol = mix(faceCol, c1, 0.3 * smoothstep(0.12, 0.46, q.y));
  vec3 rimCol = c0 * mix(0.78, 1.0, smoothstep(-0.5, 0.5, q.y));
  vec3 trimCol = c2 * 0.72;
  vec3 pipCol = c2;
  vec3 pipHiCol = c0;
  vec3 divCol = c2 * 0.62;
  vec3 boltCol = mix(c0, c1, 0.4);

  vec3 col = faceCol;
  col = mix(col, trimCol, mTrim);
  col = mix(col, divCol, mDiv);
  col = mix(col, pipCol, mPip);
  col = mix(col, pipHiCol, mPipHi);
  col = mix(col, boltCol, mBolt);
  col = mix(col, rimCol, mRim);
  col = inked(col, dBody * 2.0);

  // Local grey drain: pixels left of the passing front lose their colour.
  float drained = 1.0 - smoothstep(p_front - 0.16, p_front + 0.04, q.x);
  float luma = col.r * 0.2126 + col.g * 0.7152 + col.b * 0.0722;
  col = mix(col, vec3(luma), clamp(drained, 0.0, 1.0));

  float soft = step(0.2, EDGE);
  float glow = soft * EDGE * 0.22 * halo(max(dBody, 0.0), 0.12) * (1.0 - mBody);
  return vec4(col, max(mBody, glow));
}`,
});

/** Four 7-segment countdown digits with a colon. c0 lights the segments, c1 warms them and dims the resting colon. */
export const clockDigits = defineShape({
  name: 'paused-match-digits',
  about: 'Four seven-segment timer digits with a colon and local grey drain behind the front.',
  params: { m0: 63, m1: 6, m2: 63, m3: 6, colon: 1, stroke: 0.052, front: -3 },
  glsl: `float pmDigitBox(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}
float pmDigitSeg(vec2 p, float w, float h, float t, float sel) {
  float d = 1e3;
  float hx = w - t;
  float hy = h - t;
  float vh = h * 0.5 - t;
  if (mod(floor(sel / 1.0), 2.0) > 0.5) d = min(d, pmDigitBox(p - vec2(0.0, hy), vec2(hx, t)));
  if (mod(floor(sel / 2.0), 2.0) > 0.5) d = min(d, pmDigitBox(p - vec2(hx, h * 0.5), vec2(t, vh)));
  if (mod(floor(sel / 4.0), 2.0) > 0.5) d = min(d, pmDigitBox(p - vec2(hx, -h * 0.5), vec2(t, vh)));
  if (mod(floor(sel / 8.0), 2.0) > 0.5) d = min(d, pmDigitBox(p - vec2(0.0, -hy), vec2(hx, t)));
  if (mod(floor(sel / 16.0), 2.0) > 0.5) d = min(d, pmDigitBox(p - vec2(-hx, -h * 0.5), vec2(t, vh)));
  if (mod(floor(sel / 32.0), 2.0) > 0.5) d = min(d, pmDigitBox(p - vec2(-hx, h * 0.5), vec2(t, vh)));
  if (mod(floor(sel / 64.0), 2.0) > 0.5) d = min(d, pmDigitBox(p, vec2(hx, t)));
  return d;
}
vec4 shape(vec2 uv) {
  float t = clamp(p_stroke, 0.03, 0.08) * 0.5;
  float w = 0.105;
  float h = 0.185;
  vec2 q = uv - vec2(0.0, 0.025);
  float m0 = clamp(floor(p_m0 + 0.5), 0.0, 127.0);
  float m1 = clamp(floor(p_m1 + 0.5), 0.0, 127.0);
  float m2 = clamp(floor(p_m2 + 0.5), 0.0, 127.0);
  float m3 = clamp(floor(p_m3 + 0.5), 0.0, 127.0);
  vec2 p0 = q - vec2(-0.60, 0.0);
  vec2 p1 = q - vec2(-0.36, 0.0);
  vec2 p2 = q - vec2(0.36, 0.0);
  vec2 p3 = q - vec2(0.60, 0.0);

  float dLit = min(min(pmDigitSeg(p0, w, h, t, m0), pmDigitSeg(p1, w, h, t, m1)),
                   min(pmDigitSeg(p2, w, h, t, m2), pmDigitSeg(p3, w, h, t, m3)));

  float mLit = fillw(dLit, 0.15);

  // Colon dots at the middle of the panel.
  vec2 cp = abs(q) - vec2(0.0, 0.062);
  float dColon = length(cp) - 0.028;
  float mColon = fillw(dColon, 0.12);
  float colonOn = clamp(p_colon, 0.0, 1.0);

  vec3 litCol = mix(c0, c1, 0.12);
  vec3 colonCol = mix(c1 * 0.45, litCol, colonOn);

  vec3 col = litCol;
  col = mix(col, colonCol, mColon);

  // Local grey drain: digits left of the passing front lose their colour.
  float drained = 1.0 - smoothstep(p_front - 0.16, p_front + 0.04, uv.x);
  float luma = col.r * 0.2126 + col.g * 0.7152 + col.b * 0.0722;
  col = mix(col, vec3(luma), clamp(drained, 0.0, 1.0));

  float soft = step(0.2, EDGE);
  float glow = soft * EDGE * 0.3 * halo(max(dLit, 0.0), 0.075) * (1.0 - mLit);
  return vec4(col, max(max(mLit, mColon), glow));
}`,
});

/** Rounded square pause seal with two bold bars. c0 is the plate, c1 the two bars, c2 the inner bevel. */
export const pauseBadge = defineShape({
  name: 'paused-match-badge',
  about: 'A rounded square pause seal with two bold vertical bars, a bright inner bevel and a grey drain parameter.',
  params: { grey: 0 },
  glsl: `float pmBadgeBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float dPlate = pmBadgeBox(q, vec2(0.84, 0.84), 0.30);
  float mPlate = fillw(dPlate, 0.6);
  float dBevel = abs(dPlate + 0.11) - 0.032;
  float mBevel = fillw(dBevel, 0.12) * mPlate;
  float dBar = min(pmBadgeBox(q - vec2(-0.235, 0.0), vec2(0.125, 0.40), 0.045),
                   pmBadgeBox(q - vec2(0.235, 0.0), vec2(0.125, 0.40), 0.045));
  float mBar = fillw(dBar, 0.2) * mPlate;

  vec3 plateCol = c0 * mix(0.84, 1.0, smoothstep(-0.7, 0.7, q.y));
  vec3 bevelCol = mix(c2, c1, 0.35);
  vec3 barCol = c1;
  vec3 col = plateCol;
  col = mix(col, bevelCol, mBevel);
  col = mix(col, barCol, mBar);
  col = inked(col, dPlate * 2.6);

  float luma = col.r * 0.2126 + col.g * 0.7152 + col.b * 0.0722;
  col = mix(col, vec3(luma), clamp(p_grey, 0.0, 1.0));

  float soft = step(0.2, EDGE);
  float glow = soft * EDGE * 0.4 * halo(max(dPlate, 0.0), 0.2) * (1.0 - mPlate);
  return vec4(col, max(mPlate, glow));
}`,
});

/** Remaining-time bar in a recessed slot. c0 is the track, c1 the fill, c2 the bright leading edge. */
export const clockBar = defineShape({
  name: 'paused-match-bar',
  about: 'A slim rounded remaining-time bar filled from the left with a bright leading edge, drained to grey behind the front.',
  params: { level: 1, front: -3 },
  glsl: `float pmBarBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float lv = clamp(p_level, 0.0, 1.0);
  vec2 ctr = vec2(0.0, -0.335);
  float dTrack = pmBarBox(q - ctr, vec2(0.72, 0.045), 0.045);
  float mTrack = fillw(dTrack, 0.14);
  float dIn = pmBarBox(q - ctr, vec2(0.708, 0.033), 0.033);
  float mIn = fillw(dIn, 0.12);
  float edge = -0.72 + 1.44 * lv;
  float mFill = mIn * fillw(q.x - edge, 0.08);
  float cap = mFill * (1.0 - smoothstep(0.0, 0.15, edge - q.x));

  vec3 trackCol = c0 * mix(0.36, 0.56, smoothstep(-0.38, -0.28, q.y));
  vec3 fillCol = mix(c1, c2, cap);
  vec3 col = trackCol;
  col = mix(col, fillCol, mFill);
  col = inked(col, dTrack * 2.4);

  float drained = 1.0 - smoothstep(p_front - 0.16, p_front + 0.04, q.x);
  float luma = col.r * 0.2126 + col.g * 0.7152 + col.b * 0.0722;
  col = mix(col, vec3(luma), clamp(drained, 0.0, 1.0));

  float soft = step(0.2, EDGE);
  float glow = soft * EDGE * 0.3 * halo(max(dTrack, 0.0), 0.09) * (1.0 - mTrack);
  return vec4(col, max(mTrack, glow));
}`,
});

/** Bright scan band travelling across the clock face as the colour drains. c0 is the front line, c1 the band, c2 its streaks. */
export const drainSweep = defineShape({
  name: 'paused-match-sweep',
  about: 'A bright scan band with a hot front line and noisy streaks clipped to the clock face, travelling while colour drains.',
  params: { front: -5, band: 0.16, corner: 0.12, bezel: 0.055 },
  glsl: `float pmSweepBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float corner = clamp(p_corner, 0.02, 0.42);
  float bezel = clamp(p_bezel, 0.022, 0.10);
  vec2 halfP = vec2(0.88, 0.50) - vec2(bezel);
  float dPanel = pmSweepBox(q, halfP, max(corner - bezel * 0.8, 0.015));
  float mPanel = fillw(dPanel, 0.45);
  float front = p_front;
  float band = clamp(p_band, 0.04, 0.4);
  float dx = front - q.x;
  float dRegion = max(max(q.x - front, (front - band) - q.x), dPanel);
  float mBand = fillw(dRegion, 0.3);
  float dLine = max(abs(q.x - front) - 0.022, dPanel);
  float mLine = fillw(dLine, 0.12);
  float streak = vnoise(vec2(floor(q.y * 16.0), floor((front - q.x) * 3.0 + 2.0)));
  vec3 bandCol = mix(c2, c1, 0.35 + 0.5 * streak);
  vec3 col = mix(bandCol, c0, mLine);
  float soft = step(0.2, EDGE);
  float ahead = step(0.0, dx);
  float glow = soft * EDGE * 0.55 * halo(max(dx, 0.0), band * 1.5) * ahead * mPanel * (1.0 - mBand);
  glow += soft * EDGE * 0.45 * halo(abs(q.x - front), 0.12) * mPanel;
  return vec4(col, max(max(mBand, mLine), glow));
}`,
});
