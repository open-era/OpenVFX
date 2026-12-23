import { defineShape } from '../core/index.ts';

/**
 * One-point perspective school corridor whose surfaces and ceiling lamps are brought up by a wavefront that
 * sweeps outward from the vanishing point. `layer` picks the pass: 0 the corridor shell (painted secondary ->
 * primary with accent lockers, doors, trim and grout), 1 the glowing ceiling panels, exit sign and their floor
 * pools (primary, core, accent), 2 the moving band of light that traces the flood (primary, accent, core).
 * c0/c1/c2 are the layer's three roles.
 */
export const hallwayFlood = defineShape({
  name: 'hallway-flood',
  about: 'Receding school corridor with lockers, classroom doors, ceiling panels and a sweeping light front.',
  params: {
    layer: 0,
    depth: 1.25,
    wallW: 1.02,
    front: 0,
    wake: 0.42,
    wash: 0.85,
    lamps: 3,
    flat: 0,
    seed: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  const float OUT = 0.86;
  float W = max(p_wallW, 0.5);
  float ax = abs(uv.x);
  float ay = abs(uv.y);
  float z = max(max(ax / W, ay), 0.0005);
  if (z > OUT) return vec4(0.0);
  float inner = OUT * exp(-p_depth);
  float rFrag = length(uv);
  float angF = atan(uv.y, uv.x);
  float wob3 = 0.045 * sin(angF * 3.0 + T * 2.4 + p_seed * 1.3);
  float waveOn = smoothstep(0.02, 0.085, p_front);
  float since = p_front - (rFrag + wob3);
  float lit = waveOn * smoothstep(-0.025, 0.055, since);
  float crest = waveOn * exp(-pow(abs((since - 0.02) / 0.12), 2.0));
  float isFlat = step(0.5, p_flat);
  vec3 col = vec3(0.0);
  float alpha = 0.0;

  if (p_layer < 0.5) {
    // ---- corridor shell: c0 secondary, c1 primary, c2 accent
    alpha = 1.0;
    if (z <= inner) {
      // End wall with double doors, push bars, windows and a wainscot rail. Sizes are in uv.
      float iw = W * inner;
      float ih = inner;
      col = mix(c0 * 0.66, mix(c0, c1, 0.55) * 0.86, lit);
      float trimY = abs(uv.y + 0.58 * ih) - 0.008;
      col = mix(col, mix(c0 * 0.55, c2, 0.82 * lit), fillw(trimY, 0.2));
      float dxD = ax - 0.47 * iw;
      float dyD = max(-0.98 * ih - uv.y, uv.y - 0.30 * ih);
      float dD = max(dxD, dyD);
      float doorM = fillw(dD, 0.25);
      vec3 leaf = mix(c2 * 0.56, c2, 0.28 + 0.72 * lit);
      float split = fillw(ax - 0.008, 0.2);
      leaf = mix(leaf, mix(c0 * 0.35, c2 * 0.40, lit), split);
      float dxP = ax - 0.35 * iw;
      float dyP = max(-0.86 * ih - uv.y, uv.y + 0.02 * ih);
      float panelLine = fillw(max(dxP, dyP) + 0.007, 0.15) * fillw(max(dxP, dyP), 0.2);
      leaf = mix(leaf, mix(c0 * 0.42, c2 * 0.55, lit), panelLine);
      float dxW = abs(ax - 0.24 * iw) - 0.115 * iw;
      float dyW = abs(uv.y - 0.11 * ih) - 0.105 * ih;
      vec3 glass = mix(c0 * 0.66, mix(c1, c2, 0.18), 0.25 + 0.75 * lit);
      if (isFlat < 0.5) glass = mix(glass, mix(c2, c1, 0.75), (1.0 - smoothstep(0.0, 0.06, abs(uv.y - 0.14 * ih))) * 0.3);
      leaf = mix(leaf, glass, fillw(max(dxW, dyW), 0.2));
      leaf = mix(leaf, mix(c0 * 0.85, c2 * 0.8, lit), fillw(abs(uv.y - 0.11 * ih) - 0.004, 0.15) * fillw(max(dxW - 0.012, dyW - 0.012), 0.2));
      float dxB = abs(uv.y + 0.10 * ih) - 0.011;
      float dyB = max(0.05 * iw - ax, ax - 0.41 * iw);
      leaf = mix(leaf, mix(c0 * 0.78, c1, 0.55 + 0.45 * lit), fillw(max(dxB, dyB), 0.2));
      float dxK = max(-0.93 * ih - uv.y, uv.y + 0.84 * ih);
      float dyK = max(0.05 * iw - ax, ax - 0.41 * iw);
      leaf = mix(leaf, mix(c0 * 0.45, c2 * 0.62, lit), fillw(max(dxK, dyK), 0.2));
      leaf = mix(leaf, mix(c0 * 0.75, c1, 0.82 * lit), fillw(abs(dD) - 0.007, 0.2));
      col = mix(col, leaf, doorM);
      float dxS = ax - 0.30 * iw;
      float dyS = abs(uv.y - 0.50 * ih) - 0.045;
      col = mix(col, mix(c0 * 0.62, c2 * 0.85, lit), fillw(max(dxS, dyS), 0.2));
    } else if (ax / W > ay) {
      // Side wall: painted upper wall, bulletin boards, locker banks and classroom doors.
      float zw = OUT / z;
      float wy = uv.y / z;
      float sideSel = step(0.0, uv.x);
      float bayLen = 0.42;
      float bw = (zw - 1.0) / bayLen;
      float bi = floor(bw);
      float bf = fract(bw);
      float sxZ = W * z * z / OUT;
      float syW = 0.70 * z;
      float farK = smoothstep(inner, inner * 1.75, z);
      col = mix(c0 * 0.58, mix(c0, c1, 0.68) * 0.84, lit);
      float dCorn = (wy - 0.93) * syW;
      col = mix(col, mix(c0 * 0.50, c2, 0.72 * lit), fillw(abs(dCorn) - 0.014, 0.2));
      float pat = mod(bi + sideSel * 2.0 + 2.0, 5.0);
      if (pat < 0.5) {
        // Classroom door
        float dxL = (abs(bf - 0.5) - 0.40) * bayLen * sxZ;
        float dyL = max(-0.97 - wy, wy - 0.24) * syW;
        float dLeaf = max(dxL, dyL);
        vec3 leaf = mix(c2 * 0.52, mix(c2, c1, 0.20), 0.24 + 0.76 * lit);
        float dxP2 = (abs(bf - 0.5) - 0.29) * bayLen * sxZ;
        float dyP2 = max(-0.88 - wy, wy + 0.04) * syW;
        float panelM2 = fillw(max(dxP2, dyP2), 0.22);
        float panelRim = fillw(abs(max(dxP2, dyP2)) - 0.014, 0.18);
        leaf = mix(leaf, mix(c2 * 0.42, mix(c2 * 0.7, c1, 0.15), lit), panelRim * 0.8);
        leaf = mix(leaf, mix(c2 * 0.46, mix(c2 * 0.8, c1, 0.1), lit), panelM2 * 0.55);
        float dxW2 = (abs(bf - 0.5) - 0.19) * bayLen * sxZ;
        float dyW2 = max(0.02 - wy, wy - 0.19) * syW;
        vec3 glass2 = mix(c0 * 0.68, mix(c1, c2, 0.18), 0.22 + 0.78 * lit);
        if (isFlat < 0.5) glass2 = mix(glass2, mix(c2, c1, 0.75), (1.0 - smoothstep(0.0, 0.03, abs(wy - 0.14))) * 0.3);
        leaf = mix(leaf, glass2, fillw(max(dxW2, dyW2), 0.2));
        float dxH = (abs(bf - 0.86) - 0.035) * bayLen * sxZ;
        float dyH = (abs(wy + 0.28) - 0.065) * syW;
        leaf = mix(leaf, mix(c0 * 0.8, c1, 0.45 + 0.55 * lit), fillw(max(dxH, dyH), 0.18));
        leaf = mix(leaf, mix(c0 * 0.72, c1, 0.85 * lit), fillw(abs(dLeaf) - 0.016, 0.2));
        col = mix(col, leaf, fillw(dLeaf, 0.25));
        float dxS = (abs(bf - 0.5) - 0.12) * bayLen * sxZ;
        float dyS = max(0.33 - wy, wy - 0.43) * syW;
        col = mix(col, mix(c0 * 0.62, c2 * 0.9, lit), fillw(max(dxS, dyS), 0.18));
      } else {
        // Bulletin boards on some bays of the upper wall
        float bh = hash21(vec2(bi + sideSel * 11.0 + p_seed, 5.0));
        if (bh > 0.52 && wy > -0.12) {
          float dxB = (abs(bf - 0.5) - 0.37) * bayLen * sxZ;
          float dyB = max(-0.08 - wy, wy - 0.40) * syW;
          float dB = max(dxB, dyB);
          col = mix(col, mix(c2 * 0.62, c2, 0.4 * lit), fillw(abs(dB) - 0.016, 0.2) * farK);
          vec3 cork = mix(c0 * 0.54, mix(c0 * 0.85, c1, 0.30), lit);
          col = mix(col, cork, fillw(dB, 0.2));
          float dxN1 = (abs(bf - 0.34) - 0.10) * bayLen * sxZ;
          float dyN1 = (abs(wy - 0.24) - 0.07) * syW;
          col = mix(col, mix(c1 * 0.85, c2, 0.35), fillw(max(dxN1, dyN1), 0.18) * farK);
          float dxN2 = (abs(bf - 0.64) - 0.12) * bayLen * sxZ;
          float dyN2 = (abs(wy - 0.12) - 0.055) * syW;
          col = mix(col, mix(c0 * 0.85, c1, 0.72), fillw(max(dxN2, dyN2), 0.18) * farK);
        }
        float dRail = (wy + 0.16) * syW;
        col = mix(col, mix(c0 * 0.48, c2, 0.82 * lit), fillw(abs(dRail) - 0.016, 0.2));
        // Locker bank: band between wy -0.98 and -0.20
        float bandY = max(-0.98 - wy, wy + 0.20) * syW;
        float bandM = fillw(bandY, 0.25);
        float lh = hash21(vec2(bi + 3.0 + sideSel * 7.0, 1.0 + p_seed * 0.37));
        vec3 lockC = mix(c2 * 0.50, mix(c2, c1, 0.14), 0.22 + 0.78 * lit);
        lockC *= 0.86 + 0.26 * lh;
        col = mix(col, lockC, bandM);
        float dxG = min(bf, 1.0 - bf) * bayLen * sxZ;
        col = mix(col, mix(c0 * 0.22, c2 * 0.24, lit), fillw(max(dxG - 0.015, bandY), 0.2) * farK);
        float dTop = (wy + 0.20) * syW;
        col = mix(col, mix(c0 * 0.72, c1, 0.78 * lit), fillw(abs(dTop) - 0.013, 0.2) * farK);
        float dBot = (wy + 0.96) * syW;
        col = mix(col, mix(c0 * 0.42, c2 * 0.5, lit), fillw(abs(dBot) - 0.016, 0.2));
        float wv = abs(fract((wy + 0.29) / 0.06 + 0.5) - 0.5) * 0.06;
        float dxV = max(0.23 - bf, bf - 0.77) * bayLen * sxZ;
        float dyV = (wv - 0.011) * syW;
        col = mix(col, mix(c0 * 0.26, c2 * 0.28, lit), fillw(max(dxV, dyV), 0.18) * bandM * farK);
        float dxH2 = (abs(bf - 0.80) - 0.025) * bayLen * sxZ;
        float dyH2 = (abs(wy + 0.64) - 0.072) * syW;
        col = mix(col, mix(c0 * 0.82, c1, 0.82 * lit), fillw(max(dxH2, dyH2), 0.18) * bandM);
        float dxN = (abs(bf - 0.42) - 0.075) * bayLen * sxZ;
        float dyN = (abs(wy + 0.47) - 0.032) * syW;
        col = mix(col, mix(c0 * 0.74, c1, 0.85 * lit), fillw(max(dxN, dyN), 0.18) * bandM * farK);
      }
    } else if (uv.y > 0.0) {
      // Ceiling panels and recessed light housings
      float zc = uv.y;
      float q = uv.x / (W * zc);
      float Zw = OUT / zc;
      float nC = 4.0;
      float cf = fract((q * 0.5 + 0.5) * nC);
      float ix = floor((q * 0.5 + 0.5) * nC);
      float cz = 0.55;
      float zfr = fract((Zw - 1.0) / cz);
      float iz = floor((Zw - 1.0) / cz);
      float dxG = min(cf, 1.0 - cf) * (2.0 * W * zc / nC);
      float dyG = min(zfr, 1.0 - zfr) * (cz * zc * zc / OUT);
      float alt = mod(ix + iz, 2.0);
      vec3 ceilL = mix(c0, c1, 0.50);
      col = mix(mix(c0 * 0.44, c0 * 0.54, alt), mix(ceilL * 0.62, ceilL * 0.76, alt), lit);
      col = mix(col, mix(c0 * 0.34, c2 * 0.55, lit * 0.7), fillw(min(dxG - 0.010 * zc, dyG - 0.010 * zc * zc / OUT), 0.2));
      float n = max(round(p_lamps), 1.0);
      float span = (exp(p_depth) - 1.12) / n;
      float kf = clamp(floor((Zw - 1.06) / span), 0.0, n - 1.0);
      float zk = 1.06 + (kf + 0.5) * span;
      float dz = Zw - zk;
      float zL = OUT / zk;
      float on = smoothstep(zL, zL + 0.12, p_front) * waveOn;
      float dxL = (abs(q) - 0.56) * W * zc;
      float dyL = (abs(dz) - 0.16) * zc * zc / OUT;
      float dL = max(dxL, dyL);
      vec3 hcol = mix(mix(c0 * 0.40, c2 * 0.52, lit * 0.7), mix(c2, c1, 0.45), on);
      col = mix(col, hcol, fillw(dL, 0.22));
      col = mix(col, mix(c0 * 0.62, c2, 0.70 * lit), fillw(abs(dL) - 0.016 * zc, 0.2));
    } else {
      // Tiled linoleum floor with grout lines and a glossy sheen under the flood
      float zf = -uv.y;
      float q = uv.x / (W * zf);
      float Zw = OUT / zf;
      float nT = 6.0;
      float qf = fract((q * 0.5 + 0.5) * nT);
      float ix = floor((q * 0.5 + 0.5) * nT);
      float tz = 0.36;
      float zfr = fract((Zw - 1.0) / tz);
      float iz = floor((Zw - 1.0) / tz);
      float dxG = min(qf, 1.0 - qf) * (2.0 * W * zf / nT);
      float dyG = min(zfr, 1.0 - zfr) * (tz * zf * zf / OUT);
      float alt = mod(ix + iz, 2.0);
      vec3 lid = mix(c0, c1, 0.55);
      col = mix(mix(c0 * 0.38, c0 * 0.50, alt), mix(lid * 0.60, lid * 0.78, alt), lit);
      if (isFlat < 0.5) col += (c1 * 0.22 + c2 * 0.10) * crest * lit;
      float sheen = exp(-q * q * 2.5) * lit * (0.18 + 0.5 * crest);
      if (isFlat < 0.5) col += c1 * sheen * 0.20;
      float sg = min(dxG - 0.012 * zf, dyG - 0.012 * zf * zf / OUT);
      col = mix(col, mix(c0 * 0.34, c2 * 0.80, lit), fillw(sg, 0.2));
    }
    if (isFlat < 0.5) col *= 1.0 + 0.20 * crest;
    else col = mix(col, mix(col, c1, 0.5), crest * 0.7);
  } else if (p_layer < 1.5) {
    // ---- lamps: c0 primary, c1 core, c2 accent
    if (z <= inner) {
      // Glowing exit sign above the far double doors
      float iw = W * inner;
      float ih = inner;
      float dx = ax - 0.24 * iw;
      float dy = abs(uv.y - 0.53 * ih) - 0.052;
      float dSign = max(dx, dy);
      float panel = fillw(dSign, 0.25);
      float signOn = 0.55 + 0.45 * smoothstep(inner * 0.2, inner * 1.1, p_front) * waveOn;
      vec3 sc = mix(c0 * 0.7, c1, 0.4 + 0.6 * signOn);
      col = sc;
      alpha = panel;
    } else if (uv.y > 0.0) {
      // Ceiling luminaires
      float zc = uv.y;
      float q = uv.x / (W * zc);
      float Zw = OUT / zc;
      float n = max(round(p_lamps), 1.0);
      float span = (exp(p_depth) - 1.12) / n;
      float kf = clamp(floor((Zw - 1.06) / span), 0.0, n - 1.0);
      float zk = 1.06 + (kf + 0.5) * span;
      float dz = Zw - zk;
      float zL = OUT / zk;
      float on = smoothstep(zL, zL + 0.12, p_front) * waveOn;
      float flare = exp(-max(p_front - zL, 0.0) * 7.0) * on;
      float lseed = hash21(vec2(kf + 1.0, p_seed + 2.0));
      float power = on * (0.88 + 0.30 * lseed) * (1.0 + 0.60 * flare);
      float dL = max((abs(q) - 0.56) * W * zc, (abs(dz) - 0.16) * zc * zc / OUT);
      float panel = fillw(dL, 0.25);
      float tx = (abs(abs(q) - 0.25) - 0.062) * W * zc;
      float ty = (abs(dz) - 0.128) * zc * zc / OUT;
      float tube = fillw(max(tx, ty), 0.12);
      vec3 panelC = mix(c0 * 0.85, mix(c0, c1, 0.55), clamp(power, 0.0, 1.2) * 0.85);
      vec3 tubeC = mix(mix(c0, c1, 0.5), c1, clamp(power, 0.0, 1.0));
      vec3 lampC = mix(panelC, tubeC, tube);
      float lampA = panel * clamp(power, 0.0, 1.0);
      if (isFlat < 0.5) {
        float g = halo(max(dL, 0.0), 0.26 * zc + 0.02) * clamp(power, 0.0, 1.3) * 0.45;
        lampA = max(lampA, g);
        lampC = mix(c0, c1, clamp(max(tube, g * 1.5), 0.0, 1.0));
      }
      col = lampC;
      alpha = lampA;
    } else {
      // Light pools thrown on the floor under each ceiling luminaire
      float zf = -uv.y;
      float q = uv.x / (W * zf);
      float Zw = OUT / zf;
      float n = max(round(p_lamps), 1.0);
      float span = (exp(p_depth) - 1.12) / n;
      float kf = clamp(floor((Zw - 1.06) / span), 0.0, n - 1.0);
      float zk = 1.06 + (kf + 0.5) * span;
      float dz = Zw - zk;
      float zL = OUT / zk;
      float on = smoothstep(zL, zL + 0.12, p_front) * waveOn;
      float lseed = hash21(vec2(kf + 1.0, p_seed + 2.0));
      float power = on * (0.88 + 0.30 * lseed);
      float e = length(vec2(q / 0.68, dz / 0.36));
      vec3 poolC = mix(c2, c0, 0.40);
      poolC = mix(poolC, c1, (1.0 - smoothstep(0.0, 0.55, e)) * 0.35);
      if (isFlat < 0.5) {
        float pool = (1.0 - smoothstep(0.05, 1.0, e)) * power;
        col = poolC;
        alpha = clamp(pool * 0.55, 0.0, 1.0);
      } else {
        float pool = fillw((e - 1.0) * 0.3 * zf, 0.25) * clamp(power, 0.0, 1.0);
        col = poolC;
        alpha = pool;
      }
    }
  } else {
    // ---- wash: c0 primary, c1 accent, c2 core
    float r = rFrag;
    float ang = atan(uv.y, uv.x);
    float waveGate = smoothstep(0.02, 0.09, p_front);
    float wob = wob3 + 0.014 * sin(ang * 7.0 - T * 3.6 + p_seed * 1.7);
    float sn = p_front - (r + wob);
    float trail = 0.14 + 0.34 * p_wash * (0.5 + 0.75 * p_wake);
    if (isFlat < 0.5) {
      float lead = smoothstep(-0.01, 0.04, sn);
      float wide = exp(-max(sn, 0.0) / max(trail * 0.5, 0.05)) * lead;
      float rim = exp(-pow(abs((sn - 0.02) / 0.055), 2.0));
      col = mix(c0, c1, clamp(wide * 0.55 + rim * 0.50, 0.0, 1.0));
      col = mix(col, c2, clamp(rim * 0.18, 0.0, 1.0));
      alpha = clamp((wide * 0.18 + rim * 0.15) * p_wash, 0.0, 1.0) * waveGate;
    } else {
      float ringW = 0.055 + 0.045 * p_wash;
      float outer = fillw(abs(sn - ringW * 0.5) - ringW * 0.5, 0.35) * waveGate;
      col = mix(c0, c1, outer * 0.85);
      alpha = outer;
    }
  }
  return vec4(col, clamp(alpha, 0.0, 1.0));
}`,
});

/**
 * A wave of glowing dots streaming outward from the vanishing point. Dots live on a log-polar lattice around the
 * corridor's vanishing point, so their spacing and size grow toward the viewer like perspective; the wavefront
 * lights them in a rising ring, the crest swells and heats them, and the wake trails behind and shrinks away.
 * c0/c1 are the dot body roles, c2 the hot lit core.
 */
export const dotFlood = defineShape({
  name: 'dot-flood',
  about: 'Glowing dots on a perspective lattice flooding outward in a travelling wave.',
  params: {
    front: 0,
    wake: 0.30,
    count: 12,
    size: 1,
    lift: 0.85,
    flow: 0.62,
    wallW: 1.02,
    flat: 0,
    seed: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  const float OUT = 0.86;
  const float TAU = 6.2831853;
  float r = length(uv);
  if (r < 0.035 || r > 0.99) return vec4(0.0);
  float W = max(p_wallW, 0.5);
  float z = max(max(abs(uv.x) / W, abs(uv.y)), 0.0005);
  if (z > OUT) return vec4(0.0);
  float isFlat = step(0.5, p_flat);
  float M = clamp(round(p_count), 6.0, 40.0);
  float DELTA = 0.30;
  float s = (log(r) - p_flow * T) / DELTA;
  float ring = floor(s);
  float sec = (atan(uv.y, uv.x) / TAU + 0.5) * M + 0.5 * ring;
  float sect = floor(sec);
  float h1 = hash21(vec2(sect * 1.37 + p_seed * 3.1, ring * 2.23 + p_seed * 0.7));
  float h2 = hash21(vec2(sect * 3.11 + 17.0 + p_seed, ring * 1.57 + 5.0 + p_seed));
  float h3 = hash21(vec2(sect * 5.03 + 29.0 + p_seed, ring * 4.17 + 11.0 + p_seed * 1.9));
  float frc = 0.5 + (h1 - 0.5) * 0.15;
  float fsc = 0.5 + (h2 - 0.5) * 0.15;
  float rd = exp((ring + frc) * DELTA + p_flow * T);
  float angD = ((sect - 0.5 * ring + fsc) / M - 0.5) * TAU;
  float waveGate = smoothstep(0.03, 0.10, p_front);
  float lobe = 1.0 - 0.06 * sin(angD * 3.0 + T * 2.4 + p_seed * 1.3);
  float since = p_front * lobe - rd;
  float litE = smoothstep(-0.012, 0.05, since);
  float trail = exp(-max(since, 0.0) / max(p_wake * 0.85, 0.05));
  float crest = exp(-pow(abs((since - 0.035) / 0.085), 2.0)) * waveGate;
  float edgeE = (1.0 - smoothstep(0.88, 0.985, rd)) * smoothstep(0.035, 0.075, rd);
  float energy = litE * trail * edgeE * waveGate;
  if (energy <= 0.004) return vec4(0.0);
  vec2 uvD = rd * vec2(cos(angD), sin(angD));
  float dd = length(uv - uvD);
  float capR = min(rd * 0.12, 0.14);
  float minR = min(max(0.010, 0.6 * PIXEL), capR);
  float rad = rd * (0.044 + 0.058 * h3) * p_size * (1.0 + 0.62 * p_lift * crest);
  rad = clamp(rad, minR, capR);
  vec3 body = mix(c0, c1, step(0.28, h3));
  if (isFlat < 0.5) {
    float disc = fillw(dd - rad, 0.08);
    float core = fillw(dd - rad * 0.5, 0.12);
    float glowH = halo(max(dd - rad, 0.0), rad * 1.4 + 0.007);
    vec3 rgb = mix(body, c2, clamp(core * 0.9 + crest * 0.14, 0.0, 1.0));
    float a = max(disc, glowH * 0.22) * energy;
    return vec4(rgb, clamp(a, 0.0, 1.0));
  }
  float eF = clamp(energy * 1.35, 0.0, 1.0);
  float radF = clamp(rad * (0.35 + 0.65 * eF), minR, capR);
  float bodyM = fillw(dd - radF, 0.1) * step(0.03, eF);
  float coreM = fillw(dd - radF * 0.55, 0.1);
  return vec4(mix(body, c2, clamp(coreM * 0.9 + crest * 0.15, 0.0, 1.0)), bodyM);
}`,
});
