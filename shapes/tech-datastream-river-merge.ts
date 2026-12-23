// Shapes for tech.datastream-river-merge: cybernetic grid floor with recessed seam & channel,
// pulsing spring head light well, sliding glowing datastream band, and swirling confluence node.
import { defineShape } from '../core/define.ts';

/** Cybernetic grid floor lattice carved with a dark seam slit, recessed tributary channel, and directional bank chevrons. */
export const gridChannelFloor = defineShape({
  name: 'grid-channel-floor',
  about: 'A cybernetic grid floor lattice carved with a dark seam and recessed tributary channel groove.',
  params: {
    len: 1.6,
    chanW: 0.24,
    gridDens: 3.5,
    glowAmt: 1,
    phase: 0,
    cycles: 2,
    open: 1,
    lightBg: 0,
  },
  glsl: `float sdFloorBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + vec2(r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  if (p_open < 0.08) return vec4(0.0);
  float ratio = SIZE.x / max(SIZE.y, 1e-4);
  vec2 q = vec2(uv.x * ratio, uv.y);

  float halfLen = 0.5 * p_len;
  float padW = halfLen + 0.44;
  float padH = max(p_chanW * 2.15, 0.56) * p_open;
  float dPad = sdFloorBox(q, vec2(padW, padH), min(0.14, padH * 0.4));
  float edgeFade = 1.0 - smoothstep(-0.20, 0.04, dPad);
  if (edgeFade < 0.002) return vec4(0.0);

  float edgeGuard = (1.0 - smoothstep(0.78, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.76, 1.0, abs(uv.y)));

  // Crisp etched floor grid lines around the channel (secondary colour c0).
  float gFreq = max(p_gridDens, 1.0);
  vec2 gUv = q * gFreq;
  vec2 gCell = abs(fract(gUv + 0.5) - 0.5) / gFreq;
  float gDist = min(gCell.x, gCell.y);
  float nodeDist = length(gCell);
  float isPix = step(0.001, PIXEL);
  float flatLineW = mix(0.044, 0.032, isPix);
  float lineW = max((EDGE > 0.2 ? 0.024 : flatLineW) * p_open, PIXEL * 0.65);
  float gridCov = fillw(gDist - lineW * 0.5, 0.16);
  float nodeCov = fillw(nodeDist - lineW * 1.15, 0.14);

  // Recessed channel groove running from spring (-halfLen) to meeting point (+halfLen).
  float chanHalfW = max(p_chanW * 0.5 * p_open, 0.03);
  float dChan = sdFloorBox(q, vec2(halfLen + 0.08, chanHalfW), chanHalfW * 0.75);
  float chanWallW = max((EDGE > 0.2 ? 0.032 : 0.052) * p_open, PIXEL * 0.72);
  float bankCov = stroke(dChan - chanWallW * 0.5, chanWallW * 0.5);
  float insideChan = fillw(dChan, 0.16);

  // Dark recessed spring seam slit at x = -halfLen.
  float dSeam = sdFloorBox(q - vec2(-halfLen, 0.0), vec2(0.042, chanHalfW * 1.5), 0.022);
  float seamCov = fillw(dSeam, 0.15);

  // Flowing directional bank-chevron routing markers along the channel rails (accent colour c2).
  float chevronZone = step(-halfLen * 0.86, q.x) * step(q.x, halfLen * 0.86);
  float chStep = max(p_len / 5.0, 0.22);
  float scrollX = q.x - p_phase * p_cycles * chStep;
  float chCell = fract(scrollX / chStep) - 0.5;
  float chY = abs(q.y) - (chanHalfW + chanWallW * 1.75);
  float dChev = length(vec2(chCell * chStep + abs(chY) * 0.65, chY)) - max(0.032 * p_open, PIXEL * 0.62);
  float chevCov = fillw(dChev, 0.16) * chevronZone * step(abs(chY), 0.12);

  if (EDGE > 0.2) {
    // Soft themes: crisp luminous floor grid lattice, dark channel trench, glowing banks, and directional chevrons.
    float floorTint = edgeFade * (0.20 - 0.08 * p_lightBg) * edgeGuard;
    float gridA = max(gridCov * 0.84, nodeCov * 0.94) * edgeFade * edgeGuard;
    float bankGlow = halo(max(abs(dChan), 0.0), 0.15 + 0.08 * p_glowAmt) * 0.42 * edgeGuard;

    vec3 baseCol = mix(c0 * (0.45 + 0.15 * p_lightBg), mix(c0, c1, 0.18), clamp(gridCov * 0.92, 0.0, 1.0));
    baseCol = mix(baseCol, c0 * 0.26, insideChan * 0.78);
    baseCol = mix(baseCol, mix(c0, c1, 0.42), clamp(bankCov, 0.0, 1.0));
    baseCol = mix(baseCol, c2, clamp(chevCov, 0.0, 1.0));
    baseCol = mix(baseCol, c1, seamCov * 0.65);

    float outA = max(max(floorTint, gridA), max(max(bankCov, chevCov), max(seamCov, bankGlow)));
    return vec4(baseCol, clamp(outA * edgeGuard, 0.0, 1.0));
  }

  // Flat themes (toon / pixel): open etched cybernetic floor grid + recessed channel bed + bold rails (never a heavy solid brick).
  float inPad = fillw(dPad, 0.18);
  float borderCov = stroke(dPad + lineW * 0.6, lineW * 0.65);
  float openGrid = max(gridCov, borderCov) * inPad;
  float trenchCov = max(insideChan, bankCov);
  float flatMask = max(max(openGrid, trenchCov), max(chevCov, seamCov));
  if (flatMask < 0.01) return vec4(0.0);

  vec3 flatCol = c0;
  if (insideChan > 0.5 && bankCov < 0.5) {
    flatCol = c0 * 0.52;
  } else if (bankCov > 0.5) {
    flatCol = mix(c0, c1, 0.35);
  }
  if (chevCov > 0.5) flatCol = c2;
  if (seamCov > 0.5) flatCol = mix(c0, c1, 0.55);

  // Only ink the outer channel rail perimeter; keep thin etched grid lines in pure c0 (secondary) so ink never swallows their colour.
  float railInkD = (abs(dChan) - chanWallW * 0.55) * max(1.0, 0.14 / max(chanWallW, 1e-4));
  vec3 finalFlatCol = bankCov > 0.5 ? inked(flatCol, railInkD) : flatCol;
  return vec4(finalFlatCol, clamp(flatMask, 0.0, 1.0));
}`,
});

/** Point of cyan light welling up from the dark seam in the grid floor, sending ripples into the channel. */
export const springSeamWell = defineShape({
  name: 'spring-seam-well',
  about: 'A glowing point of light welling up from a dark floor seam with periodic expanding data ripples.',
  params: {
    glowAmt: 1,
    phase: 0,
    cycles: 2,
    widthScale: 1,
    lightBg: 0,
  },
  glsl: `float sdSlit(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + vec2(r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float r = length(uv);
  float edgeGuard = (1.0 - smoothstep(0.74, 1.0, r));
  float pulsePhase = fract(p_phase * p_cycles);
  float breath = 0.88 + 0.12 * sin(p_phase * p_cycles * 6.2831853);

  // Vertical floor seam slit glowing brightly from within.
  float slitH = 0.32 * (0.78 + 0.22 * p_widthScale);
  float slitW = max(0.072 * (0.75 + 0.25 * p_widthScale), PIXEL * 0.65);
  float dSlit = sdSlit(uv, vec2(slitW, slitH), slitW * 0.65);

  // Central welling light point (core spring mouth).
  float wellR = (0.18 + 0.05 * clamp(p_glowAmt, 0.0, 2.2)) * breath;
  float dWell = r - wellR;
  float dCore = min(dSlit, dWell);

  // Expanding data ripple ring emitted from the spring each cycle.
  float ripR = mix(0.18, 0.64, pulsePhase);
  float ripW = max(0.052 * (1.0 - 0.60 * pulsePhase), PIXEL * 0.62);
  float dRip = abs(r - ripR) - ripW * 0.5;
  float ripFade = (1.0 - smoothstep(0.55, 0.96, pulsePhase)) * smoothstep(0.0, 0.10, pulsePhase);

  float coreCov = fillw(dCore, 0.26);
  float ripCov = fillw(dRip, 0.22) * (EDGE > 0.2 ? ripFade : step(0.08, pulsePhase) * step(pulsePhase, 0.82));

  // Inner bright point inside the cyan well.
  float hotMask = fillw(r - wellR * 0.48, 0.22);
  vec3 hiCol = mix(c2, vec3(1.0), 0.35 * (1.0 - p_lightBg));
  vec3 coreCol = mix(c0, hiCol, clamp(hotMask * 0.88 + 0.18, 0.0, 1.0));

  if (EDGE > 0.2) {
    float haloR = 0.34 + 0.22 * clamp(p_glowAmt, 0.0, 2.2);
    float wellHalo = EDGE * 0.72 * clamp(p_glowAmt, 0.0, 2.2) * breath * halo(max(dCore, 0.0), haloR) * edgeGuard;
    float ripHalo = EDGE * 0.45 * ripFade * halo(max(dRip, 0.0), 0.14) * edgeGuard;

    vec3 col = mix(c0, c1, clamp(r * 1.15, 0.0, 1.0) * 0.50);
    col = mix(col, c1, clamp(ripCov, 0.0, 1.0));
    col = mix(col, coreCol, clamp(coreCov, 0.0, 1.0));
    float outA = max(max(coreCov, ripCov), max(wellHalo, ripHalo));
    return vec4(col, clamp(outA * edgeGuard, 0.0, 1.0));
  }

  // Flat themes (toon / pixel): crisp solid spring seam + expanding accent ripple ring, zero dither.
  float dAll = ripCov > 0.5 ? min(dCore, dRip) : dCore;
  vec3 flatCol = coreCov > 0.5 ? coreCol : c1;
  float inkD = dAll * max(1.0, 0.14 / max(wellR, 1e-4));
  return vec4(inked(flatCol, inkD), clamp(max(coreCov, ripCov), 0.0, 1.0));
}`,
});

/** Thin glowing data band spreading outward along the recessed channel with sliding packet pulses. */
export const datastreamBand = defineShape({
  name: 'datastream-band',
  about: 'A thin glowing band of cyan light sliding outward along a channel with rhythmic packet pulses.',
  params: {
    len: 1.6,
    bandH: 0.14,
    phase: 0,
    cycles: 2,
    glowAmt: 1,
    open: 1,
    lightBg: 0,
  },
  glsl: `float sdBandBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + vec2(r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  if (p_open < 0.08) return vec4(0.0);
  float ratio = SIZE.x / max(SIZE.y, 1e-4);
  vec2 q = vec2(uv.x * ratio, uv.y);

  float halfLen = 0.5 * p_len;
  float tAlong = clamp((q.x + halfLen) / max(p_len, 1e-4), 0.0, 1.0);
  float edgeGuard = (1.0 - smoothstep(0.80, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.76, 1.0, abs(uv.y)));

  // Sliding bright packet crests travelling outward along +x (strictly periodic in p_phase * p_cycles).
  float packetCoord = tAlong * 2.0 - p_phase * p_cycles;
  float packetWave = pow(0.5 + 0.5 * cos(packetCoord * 6.2831853), 2.8);
  float packetCore = smoothstep(0.42, 0.90, packetWave);

  // Swell slightly at each sliding packet crest so motion reads unmistakably in every frame.
  float profile = (0.72 + 0.28 * sin(tAlong * 3.14159)) * (0.88 + 0.26 * packetWave);
  float waveY = sin(packetCoord * 6.2831853) * p_bandH * 0.14;
  float bh = max(p_bandH * 0.55 * profile * p_open, PIXEL * 0.65);

  float dBand = sdBandBox(q - vec2(0.0, waveY), vec2(halfLen, bh), bh * 0.8);
  float bandCov = fillw(dBand, 0.22);

  // Thin bright inner filament down the centre of the band.
  float innerFil = fillw(abs(q.y - waveY) - bh * 0.34, 0.14) * bandCov;

  // Colour: c0 (primary) main cyan flow, c1 (accent) sliding packet crests, c2 (core/bright) hot centreline.
  vec3 hiCol = mix(c2, vec3(1.0), 0.25 * (1.0 - p_lightBg));
  vec3 streamCol = mix(c0, c1, packetWave * 0.78);
  streamCol = mix(streamCol, hiCol, innerFil * (0.45 + 0.42 * packetCore));

  if (EDGE > 0.2) {
    float haloR = bh * (1.7 + 1.35 * clamp(p_glowAmt, 0.0, 2.2));
    float bandHalo = EDGE * 0.54 * clamp(p_glowAmt, 0.0, 2.2) * (0.72 + 0.28 * packetWave) * halo(max(dBand, 0.0), max(haloR, 0.08)) * edgeGuard;
    vec3 outCol = mix(mix(c0, c1, packetWave * 0.55), streamCol, clamp(bandCov, 0.0, 1.0));
    float outA = max(bandCov, bandHalo);
    return vec4(outCol, clamp(outA * edgeGuard, 0.0, 1.0));
  }

  // Flat themes (toon / pixel): bold glowing band with vivid sliding accent packet segments.
  float dashCol = step(0.42, packetWave);
  vec3 flatCol = mix(c0, c1, dashCol * 0.88);
  flatCol = mix(flatCol, hiCol, innerFil * 0.42);
  float inkD = dBand * max(1.0, 0.14 / max(bh, 1e-4));
  return vec4(inked(flatCol, inkD), bandCov);
}`,
});

/** Swirling confluence meeting node at the far end of the tributary channel. */
export const confluenceNode = defineShape({
  name: 'confluence-node',
  about: 'A swirling three-vane confluence junction node where sliding datastream bands meet.',
  params: {
    glowAmt: 1,
    phase: 0,
    cycles: 2,
    spin: 1,
    lightBg: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float edgeGuard = (1.0 - smoothstep(0.76, 1.0, r));
  float angle = atan(uv.y, uv.x);
  float rotAng = angle - p_phase * p_spin * 6.2831853;
  float arrival = 0.82 + 0.18 * cos(p_phase * p_cycles * 6.2831853);

  // Outer recessed junction ring (secondary colour c1).
  float outerR = 0.54;
  float outerW = max(EDGE > 0.2 ? 0.072 : 0.105, PIXEL * 0.72);
  float dOuter = abs(r - outerR) - outerW * 0.5;

  // Three swirling tributary guide arcs around the confluence throat (accent colour c2).
  float innerR = 0.34 * (0.94 + 0.06 * arrival);
  float innerW = max(EDGE > 0.2 ? 0.060 : 0.088, PIXEL * 0.68);
  float arcSector = cos(rotAng * 3.0);
  float dArcs = max(abs(r - innerR) - innerW * 0.5, -arcSector * 0.18);

  // Luminous confluence eye at the centre (primary colour c0 + bright heart).
  float eyeR = 0.17 * arrival;
  float dEye = r - eyeR;

  float outerCov = fillw(dOuter, 0.24);
  float arcCov = fillw(dArcs, 0.22);
  float eyeCov = fillw(dEye, 0.22);

  vec3 eyeCol = mix(c0, vec3(1.0), 0.45 * (1.0 - p_lightBg) * smoothstep(eyeR, 0.0, r));
  vec3 col = c1;
  col = mix(col, c2, arcCov);
  col = mix(col, eyeCol, eyeCov);

  float solidCov = max(max(outerCov, arcCov), eyeCov);
  float dAll = min(min(dOuter, dArcs), dEye);

  if (EDGE > 0.2) {
    float haloA = EDGE * 0.52 * clamp(p_glowAmt, 0.0, 2.2) * arrival * halo(max(dAll, 0.0), 0.24 + 0.12 * clamp(p_glowAmt, 0.0, 2.0)) * edgeGuard;
    vec3 outCol = mix(mix(c0, c2, 0.48), col, clamp(solidCov, 0.0, 1.0));
    return vec4(outCol, clamp(max(solidCov, haloA) * edgeGuard, 0.0, 1.0));
  }

  float inkD = dAll * max(1.0, 0.14 / max(outerW, 1e-4));
  return vec4(inked(col, inkD), solidCov);
}`,
});
