// Custom WGSL-portable shapes for screen.grainy-viewfinder-focus ("Grainy viewfinder coming into focus"):
// 1) viewfinderBezel: dark rounded viewfinder surround with rim highlight and accent pinstripe
// 2) viewfinderPicture: a coastal viewfinder image (striped lighthouse, sea, sun) that resolves from soft defocus
// 3) viewfinderGrain: coarse sensor grain settling into fine grain as focus locks
// 4) viewfinderBrackets: viewfinder corner brackets, hunting autofocus box and centre reticle
// 5) viewfinderGauge: bottom focus-distance scale with sliding marker and top status pips
import { defineShape } from '../core/define.ts';

const VF_COMMON = `
float sdBoxVf(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float vfPlate(float d, float b) {
  return 1.0 - smoothstep(-b, b, d);
}
vec2 vfRound(vec2 uv) {
  return (uv - ANCHOR) * vec2(ASPECT, 1.0);
}
vec2 vfView(float margin) {
  float mg = 0.085 * clamp(margin, 0.35, 2.2);
  return vec2(max(0.35, ASPECT - mg), max(0.35, 1.0 - mg));
}
float vfCover(float d) {
  if (PIXEL > 0.0) return step(d, 0.0);
  float w = max(fwidth(d) * 0.75 + 0.0005, 0.0022);
  return 1.0 - smoothstep(-2.0 * w, 0.0, d);
}
float vfLine(float d, float w) {
  if (PIXEL > 0.0) return step(abs(d), max(w, 0.5 * PIXEL));
  float aa = max(fwidth(d) * 0.75 + 0.0005, 0.002);
  return 1.0 - smoothstep(-2.0 * aa, 0.0, abs(d) - w);
}
vec4 vfOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
`;

/** Dark rounded viewfinder surround: c0 deep body, c1 rim line, c2 thin accent pinstripe. */
export const viewfinderBezel = defineShape({
  name: 'grainy-viewfinder-bezel',
  about: 'Dark rounded viewfinder surround outside the picture window with a highlight rim and thin accent pinstripe.',
  params: { margin: 1, line: 1 },
  glsl: VF_COMMON + `
vec4 shape(vec2 uv) {
  vec2 r = vfRound(uv);
  vec2 vb = vfView(p_margin);
  float d = sdBoxVf(r, vb, 0.055);
  float a = vfCover(-d + 0.002);
  if (a <= 0.001) return vec4(0.0);
  float lw = max(0.004 * clamp(p_line, 0.2, 2.4), max(PIXEL * 0.55, 0.0025));
  vec3 col = mix(c0 * 0.58, c0, (1.0 - smoothstep(0.0, 0.28, d)));
  float rim = vfLine(d - 0.014, lw * 1.5);
  float pin = vfLine(d - 0.044 * clamp(p_margin, 0.55, 1.8), lw * 0.8);
  col = mix(col, c1, rim * 0.92);
  col = mix(col, c2, pin * 0.8);
  return vec4(col, a);
}`,
});

/** The viewfinder image: a coastal scene with a striped lighthouse and low sun that sharpens into focus. */
export const viewfinderPicture = defineShape({
  name: 'grainy-viewfinder-picture',
  about: 'A coastal viewfinder image with sea, low sun and a striped lighthouse that resolves from soft blur into crisp detail.',
  params: { defocus: 0, margin: 1, shift: 0.5, fringe: 1 },
  glsl: VF_COMMON + `
vec4 shape(vec2 uv) {
  vec2 r = vfRound(uv);
  vec2 vb = vfView(p_margin);
  float dView = sdBoxVf(r, vb, 0.055);
  float inside = vfCover(dView);
  if (inside <= 0.001) return vec4(0.0);
  float df = clamp(p_defocus, 0.0, 2.4);
  float sharp = clamp(1.0 - df, 0.0, 1.0);
  float fine = smoothstep(0.25, 0.88, sharp);
  float b = max(0.004 + 0.088 * df, max(PIXEL * 0.7, 0.0025));
  float x = r.x;
  float y = r.y;
  float sh = clamp(p_shift, 0.0, 1.0) - 0.5;
  float sx = -0.24 + sh * 0.22;
  float sunx = 0.50 - sh * 0.18;
  vec2 sunP = vec2(sunx, 0.34);
  float hor = -0.17;

  // Sky: warm near the horizon, main colour overhead.
  vec3 sky = mix(mix(c0, c2, 0.46), c0, smoothstep(hor, 0.95, y));

  // Low sun with a soft bokeh halo and ring that shrink away as focus locks.
  float dH = length(r - sunP);
  float haloR = 0.13 + 0.15 * df;
  float bokeh = halo(max(dH - 0.02, 0.0), haloR) * (0.16 + 0.30 * df);
  sky = mix(sky, c2, bokeh * 0.8);
  float sunCover = vfPlate(dH - 0.125, b * 1.5);
  vec3 col = mix(sky, mix(c2, c0, 0.22), sunCover);
  float ring = vfLine(dH - haloR * 0.86, 0.012 + 0.02 * df) * smoothstep(0.08, 0.5, df);
  col = mix(col, mix(c2, c0, 0.35), ring * 0.45);

  // Distant ridge along the horizon.
  float ridge = -0.11 + 0.15 * exp(-abs(x + 0.58) * 2.4) + 0.085 * exp(-abs(x - 0.66) * 3.2) + 0.018 * sin(x * 9.0 + 0.7);
  float ridgeCover = vfPlate(y - ridge, b);
  col = mix(col, c1 * 0.88, ridgeCover);

  // Sea with fine wave lines and a sun glitter path.
  float seaCover = vfPlate(y - hor, b);
  float wavePhase = (y - hor) * 96.0 + sin(x * 3.5 + 0.8) * 0.9;
  float wave = smoothstep(0.42, 0.9, 0.5 + 0.5 * sin(wavePhase));
  vec3 seaCol = mix(c1 * 0.74, mix(c1, c0, 0.42), wave * (0.28 + 0.6 * fine));
  float glitBand = vfPlate(abs(x - sunx) - (0.045 + 0.14 * (hor - y)), max(b * 0.6, 0.012));
  float glitLine = smoothstep(0.45, 0.92, 0.5 + 0.5 * sin((y - hor) * 150.0 + 0.5));
  seaCol = mix(seaCol, c2, glitBand * glitLine * (0.25 + 0.65 * fine));
  col = mix(col, seaCol, seaCover);

  // Rocky headland under the lighthouse.
  float mound = -0.105 - 1.05 * (x - sx) * (x - sx) + 0.028 * sin(x * 7.5 + 0.4) * smoothstep(-0.6, 0.3, x);
  float moundCover = vfPlate(y - mound, b);
  vec3 landCol = c1 * 0.62;
  float tuft = smoothstep(0.55, 0.95, 0.5 + 0.5 * sin(x * 42.0 + y * 11.0)) * fine;
  landCol = mix(landCol, mix(c1, c0, 0.34), tuft * 0.5);
  col = mix(col, landCol, moundCover);

  // Striped lighthouse tower.
  float baseY = -0.10;
  float topY = 0.40;
  float ty = clamp((y - baseY) / (topY - baseY), 0.0, 1.0);
  float halfT = mix(0.088, 0.054, ty);
  float dTower = max(abs(x - sx) - halfT, max(baseY - y, y - topY));
  float towerCover = vfPlate(dTower, b);
  float stripeRaw = 0.5 + 0.5 * sin((y - baseY) * 50.0);
  float stripe = mix(0.5, smoothstep(0.38, 0.62, stripeRaw), fine);
  vec3 towerCol = mix(c2, mix(c2, c0, 0.84), stripe);
  float side = clamp((x - sx) / max(halfT, 0.01), 0.0, 1.0);
  towerCol = mix(towerCol, mix(towerCol, c1, 0.50), side * 0.62);
  col = mix(col, towerCol, towerCover);

  // Gallery, lamp room, roof and finial.
  float galY = 0.405;
  float dGal = sdBoxVf(vec2(x - sx, y - galY), vec2(0.092, 0.022), 0.008);
  float galCover = vfPlate(dGal, b);
  col = mix(col, mix(c1, c0, 0.18), galCover);
  float lampY = 0.472;
  float dLamp = sdBoxVf(vec2(x - sx, y - lampY), vec2(0.052, 0.044), 0.008);
  float lampCover = vfPlate(dLamp, b);
  col = mix(col, mix(c2, c0, 0.3), lampCover);
  vec2 lampP = vec2(sx, lampY + 0.01);
  float dLp = length(r - lampP);
  float bloom = halo(max(dLp - 0.02, 0.0), 0.07 + 0.17 * df) * (0.3 + 0.55 * df);
  col = mix(col, mix(c0, c2, 0.35), bloom * 0.85);
  float apexY = 0.575;
  float dRoof = max(y - apexY, max(galY + 0.024 - y, abs(x - sx) - (apexY - y) * 0.78));
  float roofCover = vfPlate(dRoof, b);
  col = mix(col, mix(c1, c0, 0.12), roofCover);
  float dFin = sdBoxVf(vec2(x - sx, y - (apexY + 0.075)), vec2(0.006, 0.07), 0.004);
  float finCover = vfPlate(dFin, max(b * 0.7, 0.003)) * (0.25 + 0.75 * fine);
  col = mix(col, c1, finCover * 0.9);

  // A few distant birds, only visible when the image is sharp.
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    vec2 bq = r - vec2(0.20 + fi * 0.095 - sh * 0.05, 0.50 + mod(fi, 2.0) * 0.085 - fi * 0.03);
    float dBird = max(abs(bq.y + abs(bq.x) * 0.8) - 0.007, abs(bq.x) - 0.036);
    float birdCover = vfPlate(dBird, max(b * 0.55, 0.006)) * fine;
    col = mix(col, c1, birdCover * 0.85);
  }

  // Chromatic ghost fringes on the highlights while defocused.
  float fr = 0.045 * clamp(p_fringe, 0.0, 1.6) * df;
  if (fr > 0.001) {
    float gt = smoothstep(0.0, 0.12, fr);
    float gL = vfPlate(length(r - sunP - vec2(-fr, 0.0)) - 0.14, b * 1.8) * gt;
    float gR = vfPlate(length(r - sunP - vec2(fr, 0.0)) - 0.14, b * 1.8) * gt;
    col = mix(col, c0, gL * 0.32);
    col = mix(col, c1, gR * 0.28);
  }

  // Soft corner vignette.
  vec2 nq = r / vec2(max(vb.x, 0.1), max(vb.y, 0.1));
  col *= 1.0 - 0.20 * clamp(dot(nq, nq) - 0.25, 0.0, 1.0);
  return vec4(col, inside);
}`,
});

/** Sensor grain: coarse animated speckles that settle into fine grain as focus locks. */
export const viewfinderGrain = defineShape({
  name: 'grainy-viewfinder-grain',
  about: 'Animated sensor grain: chunky speckles across the viewfinder picture that shrink to fine grain as focus locks.',
  params: { pitch: 110, density: 0.62, amount: 1, frame: 0, margin: 1 },
  glsl: VF_COMMON + `
vec4 shape(vec2 uv) {
  vec2 r = vfRound(uv);
  float dView = sdBoxVf(r, vfView(p_margin), 0.055);
  float inside = vfCover(dView);
  if (inside <= 0.001) return vec4(0.0);
  float pitch = max(8.0, p_pitch);
  vec2 site = mod(floor(r * pitch), 191.0);
  float f = floor(p_frame + 0.5);
  vec2 shift = vec2(mod(f * 37.0, 131.0), mod(f * 71.0, 149.0));
  float h = hash21(site + shift + vec2(PLAY * 97.0, PLAY * 41.0));
  float h2 = hash21(mod(site * 1.37, 181.0) + vec2(11.0, 5.0) + PLAY * 53.0);
  float dens = clamp(p_density, 0.05, 0.98);
  float speck = smoothstep(1.0 - dens, 1.0, h);
  float hot = smoothstep(0.955, 1.0, h2);
  vec3 tint = h2 < 0.46 ? c0 : (h2 < 0.78 ? c1 : c2);
  tint = mix(tint, c2, hot * 0.75);
  float bright = 0.62 + 0.38 * fract(h * 13.7);
  float a = clamp((speck * 0.62 + hot * 0.55) * bright * clamp(p_amount, 0.0, 1.9), 0.0, 1.0);
  return vec4(tint, a * inside);
}`,
});

/** Viewfinder corner brackets, hunting autofocus box and small centre reticle. */
export const viewfinderBrackets = defineShape({
  name: 'grainy-viewfinder-brackets',
  about: 'Viewfinder corner brackets, a hunting autofocus box that closes onto the subject and a small centre reticle.',
  params: { margin: 1, boxX: -0.24, boxY: 0.15, boxHalf: 0.36, lock: 0, thick: 1 },
  glsl: VF_COMMON + `
vec4 shape(vec2 uv) {
  vec2 r = vfRound(uv);
  vec2 vb = vfView(p_margin);
  float dView = sdBoxVf(r, vb, 0.055);
  float inside = vfCover(dView);
  if (inside <= 0.001) return vec4(0.0);
  float th = clamp(p_thick, 0.2, 2.4);
  float lock = clamp(p_lock, 0.0, 1.0);

  // 1. Four corner L brackets inside the viewport corners.
  float lwF = max(0.022 * th, max(PIXEL * 0.85, 0.009));
  vec2 corner = vec2(vb.x - 0.062, vb.y - 0.062);
  float arm = min(0.16, min(vb.x, vb.y) * 0.24);
  vec2 m = abs(r);
  float dFH = sdBoxVf(m - vec2(corner.x - arm * 0.5, corner.y), vec2(arm * 0.5, lwF), lwF * 0.22);
  float dFV = sdBoxVf(m - vec2(corner.x, corner.y - arm * 0.5), vec2(lwF, arm * 0.5), lwF * 0.22);
  float aFrame = vfCover(min(dFH, dFV));
  // Short inner accent ticks inside each corner bracket (secondary).
  float lwT = max(0.007 * th, max(PIXEL * 0.55, 0.004));
  vec2 icorner = corner - vec2(0.048, 0.048);
  float iarm = arm * 0.42;
  float dIH = sdBoxVf(m - vec2(icorner.x - iarm * 0.5, icorner.y), vec2(iarm * 0.5, lwT), lwT * 0.22);
  float dIV = sdBoxVf(m - vec2(icorner.x, icorner.y - iarm * 0.5), vec2(lwT, iarm * 0.5), lwT * 0.22);
  float aFrameTicks = vfCover(min(dIH, dIV));

  // 2. Autofocus box corner ticks centred on the subject.
  vec2 c = vec2(p_boxX, p_boxY);
  float bh = max(0.10, p_boxHalf);
  vec2 bq = abs(r - c);
  float lwB = max(0.018 * th, max(PIXEL * 0.8, 0.007));
  float bArm = min(0.13, bh * 0.45);
  float dH = sdBoxVf(bq - vec2(bh - bArm * 0.5, bh - lwB), vec2(bArm * 0.5, lwB), lwB * 0.24);
  float dV = sdBoxVf(bq - vec2(bh - lwB, bh - bArm * 0.5), vec2(lwB, bArm * 0.5), lwB * 0.24);
  float dBox = min(dH, dV);
  float aBox = vfCover(dBox);
  float glow = halo(max(dBox, 0.0), 0.12) * lock;

  // 3. Small centre reticle: four ticks around the centre dot.
  vec2 ar = abs(r - c);
  float lwC = max(0.009 * th, max(PIXEL * 0.6, 0.004));
  float gap = 0.018;
  float cArm = 0.050;
  float dCR = sdBoxVf(vec2(ar.x - (gap + cArm * 0.5), ar.y), vec2(cArm * 0.5, lwC), lwC * 0.2);
  float dCV = sdBoxVf(vec2(ar.x, ar.y - (gap + cArm * 0.5)), vec2(lwC, cArm * 0.5), lwC * 0.2);
  float aCross = vfCover(min(dCR, dCV));
  float aDot = vfCover(length(r - c) - max(0.013, PIXEL * 0.55));

  vec4 o = vec4(0.0);
  o = vfOver(vec4(c1, clamp(glow * 0.55, 0.0, 0.55)), o);
  o = vfOver(vec4(mix(c0, c1, lock * 0.32), aFrame * 0.95), o);
  o = vfOver(vec4(mix(c2, c1, lock * 0.25), aFrameTicks * 0.85), o);
  o = vfOver(vec4(mix(c0, c1, clamp(0.12 + 0.88 * lock, 0.0, 1.0)), aBox), o);
  o = vfOver(vec4(c0, aCross * 0.95), o);
  o = vfOver(vec4(c1, aDot), o);
  return vec4(o.rgb, o.a * inside);
}`,
});

/** Bottom focus-distance scale with sliding marker, centre notch and top status pips. */
export const viewfinderGauge = defineShape({
  name: 'grainy-viewfinder-gauge',
  about: 'Bottom focus-distance scale with ticks, a sliding focus marker, centre lock notch and three top status pips.',
  params: { margin: 1, progress: 0, lock: 0, thick: 1 },
  glsl: VF_COMMON + `
vec4 shape(vec2 uv) {
  vec2 r = vfRound(uv);
  vec2 vb = vfView(p_margin);
  float dView = sdBoxVf(r, vb, 0.055);
  float inside = vfCover(dView);
  if (inside <= 0.001) return vec4(0.0);
  float th = clamp(p_thick, 0.2, 2.4);
  float lock = clamp(p_lock, 0.0, 1.0);
  float px = PIXEL;

  float y0 = -vb.y + 0.155;
  float lw = max(0.010 * th, max(px * 0.6, 0.005));
  float halfW = min(0.46, vb.x * 0.55);
  float dUnder = sdBoxVf(r - vec2(0.0, y0 - lw * 1.15), vec2(halfW + 0.018, lw * 1.15), lw * 0.35);
  float aUnder = vfCover(dUnder);
  float dLine = sdBoxVf(r - vec2(0.0, y0), vec2(halfW, lw), lw * 0.3);
  float aLine = vfCover(dLine);

  // Centre tick and four symmetric pairs of shorter ticks above the line.
  float dTicks = sdBoxVf(r - vec2(0.0, y0 + 0.030), vec2(lw * 1.2, 0.024), lw * 0.3);
  for (int i = 0; i < 4; i++) {
    float fi = float(i) + 1.0;
    float tx = halfW * (0.22 + fi * 0.195);
    float ht = 0.030 - fi * 0.005;
    vec2 mq = vec2(abs(r.x) - tx, r.y - (y0 + 0.004 + ht * 0.5));
    dTicks = min(dTicks, sdBoxVf(mq, vec2(lw * 0.9, ht * 0.5), lw * 0.25));
  }
  float aTicks = vfCover(dTicks);

  // Sliding diamond marker above the scale line.
  float mx = -halfW * 0.82 + clamp(p_progress, 0.0, 1.0) * halfW * 1.64;
  vec2 mp = r - vec2(mx, y0 + 0.076);
  float dMark = abs(mp.x) + abs(mp.y) - max(0.040, px * 1.4);
  float aMark = vfCover(dMark);

  // Centre lock notch below the line.
  float dNotch = sdBoxVf(r - vec2(0.0, y0 - 0.036), vec2(lw * 1.4, 0.026), lw * 0.3);
  float aNotch = vfCover(dNotch);

  // Three top status pips; the middle one lights up on lock.
  float pipY = vb.y - 0.085;
  float pipR = max(0.019, px * 0.9);
  float aPipOut = 0.0;
  for (int i = 0; i < 2; i++) {
    float sx2 = (float(i) * 2.0 - 1.0) * 0.062;
    aPipOut = max(aPipOut, vfCover(length(r - vec2(sx2, pipY)) - pipR * 0.82));
  }
  float aPipMid = vfCover(length(r - vec2(0.0, pipY)) - pipR * (0.82 + 0.30 * lock));

  vec4 o = vec4(0.0);
  o = vfOver(vec4(c2, aUnder * 0.78), o);
  o = vfOver(vec4(c0, aLine * 0.95), o);
  o = vfOver(vec4(c0, aTicks * 0.9), o);
  o = vfOver(vec4(c1, aNotch * 0.95), o);
  o = vfOver(vec4(c0, aPipOut * 0.85), o);
  o = vfOver(vec4(mix(mix(c0, c1, 0.4), c1, lock), aMark), o);
  o = vfOver(vec4(mix(c0, c1, lock), aPipMid), o);
  return vec4(o.rgb, o.a * inside);
}`,
});
