// Custom WGSL-portable shapes for water.salt-leaching-flush-channels:
// 1. saltCrustBed: an organic cracked-earth salt pan whose dry crystalline plates soften, darken and gloss as a wet front crosses.
// 2. wettingFrontFilm: the thin creeping skin of fresh water with a glossy leading meniscus, capillary fingers and a darkened saturation band.
import { defineShape } from '../core/define.ts';

export const saltCrustBed = defineShape({
  name: 'salt-leaching-crust-bed',
  about: 'A cracked salt-crust field patch whose dry plates darken and gloss as an advancing wet front crosses it.',
  thin: '',
  params: {
    front: -0.2,
    drain: -1.4,
    cracks: 4.5,
    wave: 0.45,
    channels: 4,
    darken: 0.7,
    gloss: 0.7,
    open: 1,
  },
  glsl: `vec2 hexSaltPlate(vec2 p) {
  vec2 r = vec2(1.0, 1.7320508);
  vec2 h = r * 0.5;
  vec2 a = mod(p, r) - h;
  vec2 b = mod(p - h, r) - h;
  vec2 gv = dot(a, a) < dot(b, b) ? a : b;
  vec2 id = p - gv;
  vec2 q = abs(gv);
  float edgeDist = 0.5 - max(dot(q, vec2(0.5, 0.8660254)), q.x);
  float rnd = hash21(mod(floor(id * 2.0 + 0.5), 97.0));
  return vec2(edgeDist, rnd);
}

vec4 shape(vec2 uv) {
  float s = fract(PLAY * 13.73) * 19.0;
  vec2 seedOff = vec2(s, fract(PLAY * 29.17) * 19.0);

  // Domain-warped hexagonal plates read as natural sun-baked cracked earth and salt crust.
  vec2 warp = vec2(
    vnoise(uv * 3.0 + seedOff) - 0.5,
    vnoise(uv * 3.0 + seedOff + vec2(7.3, 4.1)) - 0.5
  ) * 0.25;
  vec2 hp = hexSaltPlate((uv + warp) * p_cracks);
  float edgeDist = hp.x;
  float cellRnd = hp.y;

  // Natural field-pan silhouette with generous margin inside the quad so glow and noise never clip at uv = +/-1.
  float ditchWeight = (1.0 - smoothstep(-0.72, -0.32, uv.x));
  float organicEdge = (vnoise(uv * 2.6 + seedOff) - 0.5) * 0.14
    + (vnoise(uv * 5.8 - seedOff) - 0.5) * 0.05
    + (cellRnd - 0.5) * 0.11;
  float borderN = mix(organicEdge, (vnoise(vec2(uv.y * 4.0, s)) - 0.5) * 0.04, ditchWeight);
  // Slight organic oval taper on the far right side so it reads as a salt pan rather than a box.
  vec2 panUv = vec2(uv.x, uv.y * (1.0 + 0.14 * max(0.0, uv.x + 0.18)));
  vec2 qBox = abs(panUv) - vec2(0.62, 0.46);
  float bedD = length(max(qBox, 0.0)) + min(max(qBox.x, qBox.y), 0.0) - 0.14 + borderN;
  bedD += (1.0 - p_open) * 0.85;

  // Trailing drain sweeps plates away plate-by-plate geometrically at the end so flat themes leave zero ghost.
  float drainLine = p_drain + (vnoise(vec2(uv.y * 3.2, s * 0.5)) - 0.5) * 0.22 + (cellRnd - 0.5) * 0.2;
  float drainD = drainLine - uv.x;
  float d = max(bedD, drainD);

  // Advancing wetting front curve matching the water skin above it.
  float waveY = sin(uv.y * p_channels * 3.14159 + s) * 0.13
    + (vnoise(vec2(uv.y * 3.8 + s * 0.3, s)) - 0.5) * 0.26;
  float fxLine = p_front + waveY * p_wave;
  float behind = fxLine - uv.x;
  float wet = EDGE > 0.2
    ? smoothstep(-0.07, 0.13, behind)
    : smoothstep(-0.02, 0.05, behind);

  // Dry crust has crisp deep fissures; water swells and softens the crust so fissures narrow.
  float crackW = mix(0.088, 0.034, wet);
  float crackAA = EDGE > 0.2 ? 0.032 : max(0.012, PIXEL * p_cracks * 0.6);
  float plate = smoothstep(crackW - crackAA, crackW + crackAA, edgeDist);
  float bevel = smoothstep(crackW, crackW + 0.14, edgeDist);
  float grain = vnoise(uv * p_cracks * 2.6 + seedOff);

  // Dry crust: bright crystalline plates (c0/c1) with raised inner bevel over deep earth fissures (c2).
  vec3 dryPlate = mix(c1, c0, 0.62 + 0.24 * bevel) * (0.9 + 0.14 * cellRnd + 0.06 * grain);
  vec3 dryFissure = c2 * (0.5 + 0.16 * cellRnd);
  vec3 dryCol = mix(dryFissure, dryPlate, plate);

  // Wetted crust: turns visibly darker and richer right behind the wet front, then catches glossy diagonal reflections.
  float darkMul = 1.0 - p_darken * 0.44;
  float soakWave = exp(-max(behind, 0.0) * 1.35);
  vec3 wetBase = mix(c2, c1, 0.14 + 0.12 * cellRnd);
  // Subtle dampness shift while preserving chroma so the game's secondary colour reads cleanly in every theme.
  float luma = dot(wetBase, VFX_LUMA);
  vec3 dampBase = mix(wetBase, vec3(luma), p_darken * 0.14);
  vec3 wetPlate = dampBase * mix(darkMul * 0.96, darkMul * 0.78, soakWave);
  vec3 wetFissure = c2 * (0.44 + 0.12 * (1.0 - p_darken));

  // Specular gloss reflections sliding across the newly wetted plates.
  float sheenPhase = uv.x * 5.4 + uv.y * 3.8 - U * 5.2 + cellRnd * 3.4;
  float sheenRaw = 0.5 + 0.5 * sin(sheenPhase);
  float sheenBand = EDGE > 0.2 ? pow(sheenRaw, 3.4) : step(0.74, sheenRaw);
  float glossAmt = clamp(p_gloss * 0.66, 0.0, 0.92) * sheenBand * plate;
  vec3 wetCol = mix(wetFissure, wetPlate, plate);
  wetCol = mix(wetCol, mix(c1, c0, 0.58), glossAmt);

  // Crisp moist darkening lip right along the advancing wetting boundary.
  float rimDark = (1.0 - smoothstep(0.0, 0.16, abs(behind))) * p_darken * 0.26;
  vec3 col = mix(dryCol, wetCol, wet) * (1.0 - rimDark);

  float a = fill(d);
  return vec4(inked(col, d), a);
}`,
});

export const wettingFrontFilm = defineShape({
  name: 'salt-leaching-wetting-front',
  about: 'A thin advancing skin of fresh water with capillary fingers, a darkened saturation band and a glossy leading meniscus.',
  thin: '',
  params: {
    front: -0.2,
    tail: -0.95,
    wave: 0.45,
    channels: 4,
    darken: 0.7,
    gloss: 0.7,
    cracks: 4.5,
  },
  glsl: `vec4 shape(vec2 uv) {
  float s = fract(PLAY * 13.73) * 19.0;
  vec2 seedOff = vec2(s, fract(PLAY * 29.17) * 19.0);

  // Matches the organic pan silhouette of saltCrustBed, inset with ample quad margin so rim glow never clips.
  float ditchWeight = (1.0 - smoothstep(-0.72, -0.32, uv.x));
  float organicEdge = (vnoise(uv * 2.6 + seedOff) - 0.5) * 0.13 + (vnoise(uv * 5.8 - seedOff) - 0.5) * 0.04;
  float borderN = mix(organicEdge, (vnoise(vec2(uv.y * 4.0, s)) - 0.5) * 0.035, ditchWeight);
  vec2 panUv = vec2(uv.x, uv.y * (1.0 + 0.14 * max(0.0, uv.x + 0.18)));
  vec2 qBox = abs(panUv) - vec2(0.6, 0.44);
  float bedD = length(max(qBox, 0.0)) + min(max(qBox.x, qBox.y), 0.0) - 0.13 + borderN;

  // Sinuous advancing front with capillary rill fingers creeping along cracks.
  float baseWave = sin(uv.y * p_channels * 3.14159 + s) * 0.12
    + (vnoise(vec2(uv.y * 3.8 + s * 0.3, s)) - 0.5) * 0.22;
  float finger = pow(0.5 + 0.5 * sin(uv.y * p_channels * 6.28318 + s * 1.7), 3.0) * 0.14;
  float fxLine = p_front + (baseWave + finger) * p_wave;

  float tailWave = sin(uv.y * p_channels * 3.14159 + s + 1.1) * 0.08
    + (vnoise(vec2(uv.y * 3.2 - s * 0.4, s)) - 0.5) * 0.16;
  float txLine = p_tail + tailWave * p_wave;

  float dFront = uv.x - fxLine;
  float dTail = txLine - uv.x;
  float sheetD = max(bedD, max(dFront, dTail));

  float behind = max(0.0, -dFront);
  float bandSpan = max(0.12, fxLine - txLine);
  float tAlong = clamp(behind / bandSpan, 0.0, 1.0);

  // Leading glossy meniscus crest (vivid c1 accent), mid water film (c0 primary), trailing darkened soak band (c2 secondary).
  float crestW = mix(0.16, 0.3, clamp(p_gloss * 0.75, 0.0, 1.0));
  float crest = EDGE > 0.2
    ? smoothstep(crestW, 0.0, behind)
    : step(behind, crestW * 0.9);

  float soakZone = smoothstep(crestW * 0.45, crestW * 1.65, behind) * (1.0 - smoothstep(0.78, 1.0, tAlong));
  float darkMul = 1.0 - p_darken * 0.38;

  // Flowing water sheen ripples behind the meniscus.
  float flowRipple = sin(uv.y * (10.0 + p_cracks * 1.4) + vnoise(uv * 4.5 + seedOff) * 3.6)
    * sin((uv.x - U * 2.4) * 9.5);
  float sheen = EDGE > 0.2
    ? smoothstep(0.1, 0.78, flowRipple) * clamp(0.25 + p_gloss * 0.85, 0.0, 1.0)
    : step(0.45, flowRipple) * step(0.24, p_gloss);

  vec3 waterBody = mix(c0, c2 * darkMul, soakZone * (0.64 + 0.34 * p_darken));
  waterBody = mix(waterBody, c1, sheen * 0.88);
  vec3 crestCol = mix(c1, c0, 0.04);
  vec3 col = mix(waterBody, crestCol, crest);

  // Soft themes: crisp vivid glossy meniscus over translucent soaking film; flat themes: solid cel band with ink outline.
  float bodyAlpha = fill(sheetD);
  if (EDGE > 0.2) {
    float filmA = mix(0.72, 0.98, crest) * (0.78 + 0.22 * clamp(p_gloss, 0.0, 1.0));
    float rimGlow = halo(max(sheetD, 0.0), 0.07 + 0.03 * p_gloss) * EDGE * 0.36 * clamp(p_gloss, 0.2, 1.4);
    float a = max(bodyAlpha * filmA, rimGlow * (1.0 - smoothstep(0.0, 0.24, abs(dFront))));
    return vec4(col, clamp(a, 0.0, 1.0));
  }
  return vec4(inked(col, sheetD), bodyAlpha);
}`,
});
