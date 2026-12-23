// Shapes for ice.ski-cross-bumping-pack: an open steel ski-cross start gate over a packed snow launch pad,
// and a bunched line of crouched skiers jostling shoulder to shoulder with visible skis and knocking poles.
import { defineShape } from '../core/define.ts';

/**
 * Open steel alpine start gate frame with twin end posts, slim drop bar, lane paddles and low packed-snow launch strip.
 * c0: steel gate posts & cross-bar (secondary), c1: packed snow start mat & ski tracks (primary),
 * c2: frosty rail specular sheen, gate drop paddles & travelling shove highlight (accent).
 */
export const skiStartGate = defineShape({
  name: 'ski-start-gate',
  about: 'An open steel ski-cross start gate frame with lane paddles over a low packed-snow launch strip.',
  params: { span: 0.72, slots: 6, phase: 0, jostle: 1, scale: 1 },
  thin: 'scale',
  glsl: `float sdBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float cut = PIXEL > 0.0 ? 0.6 * PIXEL : 0.85 * px;
  float sc = clamp(p_scale, 0.0, 1.2);
  if (sc < 0.12) return vec4(c0, 0.0);

  float halfW = p_span * mix(0.65, 1.0, smoothstep(0.0, 0.35, sc));
  float barH = max(0.036 * sc, cut * 1.15);
  float postW = max(0.044 * sc, cut * 1.2);
  float postH = 0.44 * sc;
  if (barH < cut * 1.05) return vec4(c0, 0.0);

  // Travelling shove pulse across the gate bar (periodic in p_phase 0..1)
  float wavePos = -halfW + (halfW * 2.0) * fract(p_phase);
  float wavePulse = exp(-pow(abs((uv.x - wavePos) / max(halfW * 0.28, 0.08)), 2.0)) * clamp(p_jostle, 0.0, 2.0);
  float barFlex = sin(p_phase * 6.2831853 - uv.x * 4.0) * 0.015 * clamp(p_jostle, 0.0, 1.8) * sc;

  // Low packed-snow launch pad strip at the base under the skis (keeps skis & poles cleanly visible!)
  float padY = -0.54 * sc;
  float padH = 0.085 * sc;
  float dPad = sdBox(vec2(uv.x, uv.y - padY), vec2(halfW * 1.05, padH)) - 0.032 * sc;

  // Sleek open horizontal steel drop bar & twin alpine gate stanchions
  float barY = -0.15 * sc + barFlex;
  float dBar = sdBox(vec2(uv.x, uv.y - barY), vec2(halfW, barH)) - barH * 0.38;
  float postMidY = padY + postH * 0.82;
  float dPosts = sdBox(vec2(abs(uv.x) - (halfW + postW * 0.65), uv.y - postMidY), vec2(postW, postH)) - 0.016 * sc;
  // Upper start-hut gate header bar (thin overhead crossbar framing the pack)
  float dFoot = sdBox(vec2(abs(uv.x) - (halfW + postW * 0.65), uv.y - (padY + 0.02 * sc)), vec2(postW * 1.65, 0.045 * sc)) - 0.012 * sc;

  // Mechanical start-gate paddles along the bar (up to 6 lanes, 6 loop steps, branchless active mask)
  float nSlots = clamp(floor(p_slots + 0.5), 3.0, 6.0);
  float dPaddles = 1e6;
  for (int i = 0; i < 6; i++) {
    float on = step(float(i) + 0.5, nSlots);
    float u = (float(i) + 0.5) / nSlots;
    float sx = mix(-halfW * 0.86, halfW * 0.86, u);
    float tilt = sin(p_phase * 6.2831853 - u * 4.4) * 0.024 * clamp(p_jostle, 0.0, 1.8);
    float dp = sdBox(vec2(uv.x - (sx + tilt), uv.y - (barY - 0.075 * sc)), vec2(0.032 * sc, 0.062 * sc)) - 0.008 * sc;
    dPaddles = min(dPaddles, dp + (1.0 - on) * 1e6);
  }

  float dSteel = min(min(dBar, dPosts), dFoot);
  float dAll = min(min(dPad, dSteel), dPaddles);

  float softOnly = step(0.2, EDGE);
  float padCov = fillw(dPad, 0.36) * step(cut, padH);
  float steelCov = fillw(dSteel, 0.32) * step(cut, barH);
  float paddleCov = fillw(dPaddles, 0.30) * step(cut, barH);
  float solidCov = max(padCov, max(steelCov, paddleCov));
  float glowCov = softOnly * EDGE * 0.32 * halo(max(dAll, 0.0), 0.13)
    * (1.0 - smoothstep(0.82, 1.0, max(abs(uv.x), abs(uv.y))));
  float cover = max(solidCov, glowCov);

  // Packed snow pad shading: crisp corduroy grooves + bright top snow crest + shove-kick glint
  float groove = 0.5 + 0.5 * sin(uv.x * 42.0);
  float padTop = smoothstep(padY - padH, padY + padH, uv.y);
  vec3 padCol = mix(c0, c1, 0.42 + 0.52 * padTop);
  padCol = mix(padCol, c2, clamp(0.16 * groove + 0.38 * wavePulse * padTop, 0.0, 0.88));
  padCol = inked(padCol, dPad);

  // Steel bar & stanchion posts: bright top beacon caps + specular rail gleam + travelling shove flash
  float barSpec = exp(-pow(abs((uv.y - (barY + barH * 0.35)) / max(barH, 0.014)), 2.0));
  float postCap = step(postMidY + postH * 0.52, uv.y);
  vec3 steelCol = mix(c0, c2, clamp(0.32 * barSpec + 0.48 * wavePulse + 0.72 * postCap, 0.0, 0.94));
  steelCol = inked(steelCol, dSteel);

  // Mechanical lane paddles painted prominently in accent with steel core
  vec3 paddleCol = mix(c2, c1, 0.22 + 0.28 * wavePulse);
  paddleCol = inked(paddleCol, dPaddles);

  vec3 solidRgb = padCol;
  solidRgb = mix(solidRgb, paddleCol, paddleCov);
  solidRgb = mix(solidRgb, steelCol, steelCov);

  vec3 rgb = mix(c2, solidRgb, clamp(solidCov / max(cover, 0.0001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});

/**
 * Bunched row of crouched ski-cross racers packed shoulder to shoulder behind the gate,
 * with expressive leaning shoulders, visible skis shifting on packed snow, and poles knocking together.
 * c0: skier jackets & ski bodies (primary), c1: race bibs, boots & shadows (secondary),
 * c2: goggle visors, knocking ski poles, ski edges & shoulder-bump impact highlight (accent).
 */
export const skiCrossPack = defineShape({
  name: 'ski-cross-pack',
  about: 'A row of bunched ski-cross racers crouched behind a start gate, jostling shoulder to shoulder with visible skis and knocking poles.',
  params: { span: 0.68, count: 6, phase: 0, jostle: 1, density: 1, poleTilt: 1, scale: 1 },
  thin: 'scale',
  glsl: `float sdBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

float sdSegment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float cut = PIXEL > 0.0 ? 0.6 * PIXEL : 0.85 * px;
  float sc = clamp(p_scale, 0.0, 1.2);
  if (sc < 0.12) return vec4(c0, 0.0);

  float n = clamp(floor(p_count + 0.5), 3.0, 6.0);
  // Keep every skier cleanly inside the twin start-gate posts even at minimum packDensity
  float spreadScale = clamp(1.0 / clamp(p_density, 0.65, 1.45), 0.68, 1.0);
  float halfSpan = p_span * 0.86 * spreadScale * mix(0.65, 1.0, smoothstep(0.0, 0.35, sc));
  float jostle = clamp(p_jostle, 0.0, 2.0);
  float tiltAmt = clamp(p_poleTilt, 0.15, 2.0);

  float dJacket = 1e6;
  float dBib = 1e6;
  float dVisor = 1e6;
  float dSkis = 1e6;
  float dPoles = 1e6;
  float bumpGlow = 0.0;

  // Fixed 6-slot racer pack loop (<= 8 steps, WGSL-portable, branchless active mask)
  for (int i = 0; i < 6; i++) {
    float on = step(float(i) + 0.5, n);
    float off = (1.0 - on) * 1e6;
    float u = n > 1.5 ? float(i) / (n - 1.0) : 0.5;
    float cx = mix(-halfSpan, halfSpan, u);

    // Periodic travelling shove wave down the packed line
    float ang = p_phase * 6.2831853 - u * 4.6;
    float shove = sin(ang) + 0.32 * sin(ang * 2.0 + 0.8);
    float hit = pow(max(0.0, sin(ang)), 2.0);

    float dx = shove * 0.056 * jostle * sc;
    float dy = abs(shove) * 0.03 * jostle * sc;
    vec2 q = uv - vec2(cx + dx, dy);

    // Athletic crouched alpine ski-racer proportions: rounded hunched shoulders & tucked racing helmet
    float rw = mix(0.118, 0.088, (n - 3.0) / 3.0) * sc;
    float rh = 0.14 * sc;
    float lean = shove * 0.036 * jostle * sc;

    // Rounded crouched shoulders & torso leaning into the neighbour during shoves
    float dTorso = sdBox(q - vec2(lean * 0.45, 0.11 * sc), vec2(rw * 0.72, rh * 0.75)) - rw * 0.58;
    // Sleek rounded alpine racing helmet tucked low into the hunched shoulders
    float dHelm = length(q - vec2(lean * 0.95, 0.32 * sc)) - rw * 0.92;
    float dBody = min(dTorso, dHelm);
    dJacket = min(dJacket, dBody + off);

    // Contrasting chest race bib + crouched alpine ski boots
    float dChestBib = sdBox(q - vec2(lean * 0.48, 0.09 * sc), vec2(rw * 0.74, rh * 0.52)) - 0.018 * sc;
    float dBoots = sdBox(vec2(abs(q.x) - rw * 0.48, q.y + 0.18 * sc), vec2(rw * 0.3, 0.072 * sc)) - 0.014 * sc;
    dBib = min(dBib, min(dChestBib, dBoots) + off);

    // Wide reflective alpine goggle visor tucked cleanly across the racing helmet
    float dGog = sdBox(q - vec2(lean * 1.0, 0.31 * sc), vec2(rw * 0.72, rw * 0.34)) - 0.012 * sc;
    dVisor = min(dVisor, dGog + off);

    // Twin parallel curved skis jutting forward onto the snow pad, biting & splaying during shoves
    float skiShift = shove * 0.042 * jostle * sc;
    float skiW = max(0.025 * sc, cut * 1.1);
    float dLeftSki = sdSegment(q, vec2(-rw * 0.48 + skiShift * 0.4, -0.18 * sc), vec2(-rw * 0.86 - skiShift * 0.7, -0.56 * sc)) - skiW;
    float dRightSki = sdSegment(q, vec2(rw * 0.48 + skiShift * 0.4, -0.18 * sc), vec2(rw * 0.86 - skiShift * 0.7, -0.56 * sc)) - skiW;
    dSkis = min(dSkis, min(dLeftSki, dRightSki) + off);

    // Twin prominent angled ski poles extending past the shoulders and knocking inward toward neighbours
    float knock = shove * 0.078 * tiltAmt * jostle * sc;
    vec2 lGrip = vec2(-rw * 1.02 + lean * 0.3, 0.10 * sc);
    vec2 lTip = vec2(-rw * 1.48 - knock, -0.46 * sc);
    vec2 rGrip = vec2(rw * 1.02 + lean * 0.3, 0.10 * sc);
    vec2 rTip = vec2(rw * 1.48 - knock, -0.46 * sc);
    float poleW = max(0.018 * sc, cut * 1.0);
    float dPL = sdSegment(q, lGrip, lTip) - poleW;
    float dPR = sdSegment(q, rGrip, rTip) - poleW;
    // Circular alpine snow baskets near pole tips
    float dBaskL = length(q - mix(lGrip, lTip, 0.82)) - 0.036 * sc;
    float dBaskR = length(q - mix(rGrip, rTip, 0.82)) - 0.036 * sc;
    dPoles = min(dPoles, min(min(dPL, dPR), min(dBaskL, dBaskR)) + off);

    bumpGlow = max(bumpGlow, on * hit * exp(-dot(q * 3.4, q * 3.4)));
  }

  float dAll = min(min(dJacket, dSkis), min(dBib, dPoles));
  float softOnly = step(0.2, EDGE);

  float skiCov = fillw(dSkis, 0.34) * step(cut, 0.035 * sc);
  float poleCov = fillw(dPoles, 0.30) * step(cut, 0.025 * sc);
  float jacketCov = fillw(dJacket, 0.36) * step(cut, 0.055 * sc);
  float bibCov = fillw(dBib, 0.32) * step(cut, 0.04 * sc);
  float visorCov = fillw(dVisor, 0.28) * step(cut, 0.03 * sc);

  float solidCov = max(max(skiCov, poleCov), max(jacketCov, max(bibCov, visorCov)));
  float glowCov = softOnly * EDGE * (0.30 + 0.30 * bumpGlow) * halo(max(dAll, 0.0), 0.13)
    * (1.0 - smoothstep(0.82, 1.0, max(abs(uv.x), abs(uv.y))));
  float cover = max(solidCov, glowCov);

  // Crisp role separation: primary jackets/skis (c0), secondary bibs/boots (c1), accent poles/visors/edges (c2)
  vec3 skiCol = mix(c0, c2, 0.52 + 0.30 * bumpGlow);
  skiCol = inked(skiCol, dSkis);

  vec3 poleCol = mix(c2, c1, 0.18);
  poleCol = inked(poleCol, dPoles);

  vec3 jacketCol = mix(c0, c2, clamp(0.12 + 0.44 * bumpGlow, 0.0, 0.72));
  jacketCol = inked(jacketCol, dJacket);

  vec3 bibCol = mix(c1, c0, 0.12);
  bibCol = inked(bibCol, dBib);

  vec3 visorCol = mix(c2, c0, 0.12);
  visorCol = inked(visorCol, dVisor);

  vec3 solidRgb = skiCol;
  solidRgb = mix(solidRgb, poleCol, poleCov);
  solidRgb = mix(solidRgb, jacketCol, jacketCov);
  solidRgb = mix(solidRgb, bibCol, bibCov);
  solidRgb = mix(solidRgb, visorCol, visorCov);

  vec3 rgb = mix(c2, solidRgb, clamp(solidCov / max(cover, 0.0001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});
