import { defineShape } from '../core/define.ts';

// The street opposite, mirrored in old rippled shop glass: bays of facades and warm windows, signboards and
// lamps, their light smeared down the wet kerb; two crossing wave trains bend the whole picture.
export const streetReflection = defineShape({
  name: 'wavy-street-reflection',
  about: 'A reflected street of facades, lit windows, signs and lamps, smeared across a wet kerb and bent by crossing ripples.',
  params: {
    waveAmp: 0.05, waveFreq: 5.2, waveSpeed: 1.5, bays: 5, storeys: 3,
    streakLength: 0.7, reflectStrength: 0.85, glitter: 0.55,
  },
  glsl: `vec2 lampOrb(vec2 q, vec2 at, float core, float reach) {
  float r = length(q - at);
  float orb = 1.0 - smoothstep(core * 0.45, core, r);
  float halo = pow(clamp(1.0 - r / reach, 0.0, 1.0), 2.0);
  return vec2(orb, halo);
}
float bandMask(float y, float centre, float halfH, float aa) {
  return 1.0 - smoothstep(-aa, aa, abs(y - centre) - halfH);
}
float lampStreak(float lx, float y, float ph, float x0) {
  float d = abs(lx - x0);
  float col = 1.0 - smoothstep(0.02, 0.14, d);
  return col * (0.42 + 0.58 * sin(y * 42.0 + lx * 9.0 + ph * 3.2 + x0 * 9.0));
}
vec4 shape(vec2 uv) {
  float ph = T * p_waveSpeed + PLAY * 6.2831853;
  // Old rippled glass: two crossing wave trains shift the whole reflection.
  float w1 = sin(uv.y * p_waveFreq + ph + 1.25 * sin(uv.x * 2.4 - ph * 0.5 + 0.7));
  float w2 = sin(uv.x * p_waveFreq * 0.7 + ph * 0.8 + 1.8 * sin(uv.y * 1.7 + ph * 0.4));
  vec2 q = uv + vec2(p_waveAmp * w1, p_waveAmp * 1.15 * w2);
  float aa = 0.004 + 0.016 * EDGE + PIXEL * 0.55;

  float hw = 1.05;
  float bcount = max(1.0, floor(p_bays + 0.5));
  float bw = 2.0 * hw / bcount;
  float kerb = -0.3;

  // Reflected sky: the city's glow at the roofline, deep toward the top of the glass.
  float skyT = smoothstep(0.08, 0.86, q.y);
  vec3 col = mix(c2, mix(c1, c2, 0.28), skyT);
  float cl1 = bandMask(q.y + 0.05 * sin(q.x * 2.2 + ph * 0.4), 0.68, 0.032, aa);
  float cl2 = bandMask(q.y + 0.04 * sin(q.x * 1.9 - ph * 0.3 + 1.7), 0.48, 0.024, aa);
  col = mix(col, mix(c2, c1, 0.4), 0.6 * max(cl1, cl2) * smoothstep(0.3, 0.62, q.y));

  // Bays of facades with roofs of differing heights.
  float bx = (q.x + hw) / bw;
  float bi = floor(bx);
  float fx = fract(bx);
  float hb = hash21(vec2(bi + 3.0, 7.1));
  float roof = mix(0.12, 0.58, hash21(vec2(bi * 1.7 + 1.0, 4.3)));
  float gap = 0.026 + 0.02 * hb;
  float seam = smoothstep(gap, gap + 0.03, min(fx, 1.0 - fx));
  float wallMask = step(q.y, roof) * seam;

  // Wall in deep secondary with a lit accent cornice.
  vec3 wall = mix(c1, c2, 0.08 + 0.1 * hb);
  wall = mix(wall, c2, 0.85 * (1.0 - smoothstep(0.0, 0.018 + aa, abs(q.y - roof + 0.014))));

  // Rows of windows: two per bay, dark frames, some lit.
  float rowH = 0.62 / max(1.0, floor(p_storeys + 0.5));
  float rowBase = -0.05;
  float wy = (q.y - rowBase) / rowH;
  float wi = floor(wy);
  float fy = fract(wy);
  float wx2 = fx * 2.0;
  float wix = floor(wx2);
  float ox = (fract(wx2) - 0.5) * bw * 0.5;
  float oy = (fy - 0.5) * rowH;
  float halfW = bw * 0.175;
  float halfH = rowH * 0.35;
  float wd = max(abs(ox) - halfW, abs(oy) - halfH);
  float inRows = step(0.0, wy) * step(q.y, roof - 0.07);
  float wMask = (1.0 - smoothstep(-aa, aa, wd)) * inRows;
  float litH = hash21(vec2(bi * 3.1 + wix + 1.5, wi * 2.3 + 1.0 + floor(PLAY * 17.0)));
  float lit = step(0.55 - 0.12 * p_reflectStrength, litH);
  vec3 winLit = mix(c0, c2, 0.16 * smoothstep(-halfH, halfH, oy));
  vec3 winDark = mix(c1, c2, 0.32);
  vec3 winCol = mix(winDark, winLit, lit);
  float mull = max(1.0 - smoothstep(0.005, 0.008 + aa, abs(ox)), 1.0 - smoothstep(0.005, 0.008 + aa, abs(oy)));
  winCol = mix(winCol, mix(c1, c2, 0.22), 0.85 * mull);
  wall = mix(wall, winCol, wMask);
  wall = mix(wall, c0, 0.34 * EDGE * p_reflectStrength * halo(max(wd, 0.0) + 0.02, 0.38) * lit * inRows);
  col = mix(col, wall, wallMask);

  // Ground floor: lit shop windows under a signboard in each bay.
  float ground = step(kerb, q.y) * step(q.y, -0.055) * seam;
  col = mix(col, mix(c1, c2, 0.16), ground);
  float signH = hash21(vec2(bi * 2.3 + 4.0, 3.7));
  float signOn = bandMask(q.y, -0.11, 0.048, aa) * seam;
  vec3 signCol = mix(c2, c0, 0.35 + 0.55 * step(0.45, signH));
  float letter = step(0.44, hash21(vec2(floor((q.x + hw) * 18.0), bi * 3.3 + floor(PLAY * 7.0))));
  signCol = mix(signCol, mix(c1, c2, 0.15), 0.68 * letter);
  col = mix(col, signCol, signOn);
  float shopH = hash21(vec2(bi * 1.9 + 2.0, 6.6 + PLAY));
  float shopOn = bandMask(q.y, -0.23, 0.058, aa) * seam * (0.5 + 0.5 * shopH);
  vec3 shopCol = mix(c0, c2, 0.18 * smoothstep(-0.29, -0.17, q.y));
  shopCol = mix(shopCol, mix(c1, c2, 0.25), 0.8 * (1.0 - smoothstep(0.006, 0.008 + aa, abs(fx - 0.5))));
  col = mix(col, shopCol, shopOn);
  col = mix(col, c2, 0.9 * bandMask(q.y, kerb, 0.011, aa));

  // Wet kerb below the street line: mirrored light smeared into wavy streaks.
  float t = clamp((kerb - q.y) / 0.57, 0.0, 1.0);
  float rip = sin(q.y * 22.0 + ph * 1.4 + 2.0 * sin(q.x * 4.6 - ph * 0.8));
  float lx = q.x + (0.022 + 0.036 * t) * rip + 0.014 * sin(q.y * 38.0 - ph * 2.1);
  vec3 road = mix(c1, c2, 0.08 + 0.08 * (1.0 - t));
  float sbx = (lx + hw) / bw;
  float sbi = floor(sbx);
  float sbf = fract(sbx) - 0.5;
  float sl = hash21(vec2(sbi * 1.3 + 8.0, 2.7));
  float colMask = 1.0 - smoothstep(0.05, 0.13 + 0.07 * sl, abs(sbf));
  float bands = 0.5 + 0.5 * sin(q.y * (80.0 + 34.0 * sl) + ph * 2.4 + sl * 6.0);
  float reach = max(0.16, p_streakLength * (0.45 + 0.55 * sl));
  float fall = 1.0 - smoothstep(reach * 0.3, reach, t);
  float streak = colMask * mix(0.2, 1.0, bands) * fall * (0.5 + 0.5 * sl);
  road = mix(road, mix(c2, c0, 0.5 + 0.45 * sl), clamp(streak * 1.65 * p_reflectStrength, 0.0, 1.0));
  // Wet sparkle: small drifting glints on the kerb.
  vec2 gc = vec2(fract(lx * 26.0), fract(q.y * 38.0 + ph * 3.0)) - 0.5;
  float gh = hash21(vec2(floor(lx * 26.0), floor(q.y * 38.0 + ph * 3.0)) + vec2(3.1, 1.7));
  float gl = step(0.93 - 0.06 * p_glitter, gh) * (1.0 - smoothstep(0.16, 0.3 + 0.1 * p_glitter, length(gc)));
  road = mix(road, c0, gl * p_glitter * 0.85 * (1.0 - 0.4 * t));
  col = mix(col, road, step(q.y, kerb));

  // Street lamps in front of the facades, with their long reflection in the wet kerb.
  vec2 l1 = lampOrb(q, vec2(-0.72, 0.06), 0.065, 0.36);
  vec2 l2 = lampOrb(q, vec2(0.0, 0.06), 0.065, 0.36);
  vec2 l3 = lampOrb(q, vec2(0.72, 0.06), 0.065, 0.36);
  vec2 lg = max(l1, max(l2, l3));
  float poleW = 0.016 + 0.3 * aa;
  float pole = (1.0 - smoothstep(poleW, poleW + 0.008, abs(q.x + 0.72))) * step(kerb, q.y) * step(q.y, 0.01);
  pole = max(pole, (1.0 - smoothstep(poleW, poleW + 0.008, abs(q.x))) * step(kerb, q.y) * step(q.y, 0.01));
  pole = max(pole, (1.0 - smoothstep(poleW, poleW + 0.008, abs(q.x - 0.72))) * step(kerb, q.y) * step(q.y, 0.01));
  col = mix(col, mix(c1, c2, 0.6), pole * 0.9);
  col = mix(col, c2, 0.62 * lg.y * (0.5 + 0.5 * p_reflectStrength));
  col = mix(col, c0, clamp(lg.x * 1.25, 0.0, 1.0));
  float ls = max(max(lampStreak(lx, q.y, ph, -0.72), lampStreak(lx, q.y, ph, 0.0)), lampStreak(lx, q.y, ph, 0.72));
  float lampFall = (1.0 - smoothstep(0.12, 0.82, t)) * p_streakLength;
  col = mix(col, c0, clamp(ls * lampFall * 1.5 * p_reflectStrength, 0.0, 1.0) * step(q.y, kerb));

  float mask = fillw(max(abs(uv.x) - 0.9, abs(uv.y) - 0.872), 0.14);
  return vec4(col, mask);
}`,
});

export const wavyPane = defineShape({
  name: 'wavy-street-pane',
  about: 'A beveled shop-window frame with an ink rim and rippling diagonal sheen bands across the glazing.',
  params: { rim: 0.045, sheen: 0.5, waveAmp: 0.05, waveFreq: 5.2, waveSpeed: 1.5 },
  glsl: `vec4 shape(vec2 uv) {
  float ph = T * p_waveSpeed + PLAY * 6.2831853;
  float soft = smoothstep(0.2, 0.9, EDGE);
  vec2 o = abs(uv) - vec2(0.945, 0.89);
  float outerD = length(max(o, vec2(0.0))) + min(max(o.x, o.y), 0.0) - 0.02;
  vec2 i = abs(uv) - vec2(0.885 - p_rim, 0.855 - p_rim);
  float innerD = length(max(i, vec2(0.0))) + min(max(i.x, i.y), 0.0) - 0.02;
  float frameD = max(outerD, -innerD);
  float frame = fillw(frameD, 0.16);
  float bevel = smoothstep(-0.3, 0.6, uv.y * 0.65 + uv.x * 0.35);
  vec3 frameCol = mix(c0, c1, 0.22 + 0.55 * bevel);
  frameCol = mix(frameCol, c2, 0.45 * bevel * (1.0 - smoothstep(0.0, p_rim * 0.7, abs(innerD + p_rim * 0.42))));
  frameCol = inked(frameCol, frameD);

  // Rippling diagonal sheen across the glazing, bent by the same wave as the glass.
  float wob = p_waveAmp * sin(uv.y * p_waveFreq + ph + 1.25 * sin(uv.x * 2.4 - ph * 0.5 + 0.7));
  float sraw = (uv.x * 0.72 + uv.y * 0.66 + wob * 0.9) * 1.15 + 0.2;
  float inside = fillw(max(abs(uv.x) - 0.885, abs(uv.y) - 0.855), 0.14);
  float wBand = mix(0.018, 0.048, soft) * (0.5 + 0.7 * p_sheen);
  float band = (1.0 - smoothstep(wBand, wBand + 0.024, abs(fract(sraw) - 0.5))) * inside;
  float wGlint = mix(0.004, 0.009, soft) * (0.4 + 0.6 * p_sheen);
  float glint = (1.0 - smoothstep(wGlint, wGlint + 0.008, abs(fract(sraw * 0.58 + 0.58) - 0.5))) * inside;
  vec3 sheenCol = mix(c1, c2, 0.4);
  float bandA = band * mix(1.0, 0.22, soft) * min(1.0, 0.3 + 0.7 * p_sheen);
  float glintA = glint * mix(0.85, 0.42, soft);
  vec3 col = mix(frameCol, sheenCol, band * (1.0 - frame));
  col = mix(col, c2, glint * (1.0 - frame));
  float a = max(frame, max(bandA, glintA));
  return vec4(col, a);
}`,
});
