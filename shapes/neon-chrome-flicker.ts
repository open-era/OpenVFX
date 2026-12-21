// Shapes for light.neon-chrome-flicker: a polished bowed chrome panel with horizon and reflected
// neon smear, the flickering neon tube, its soft halo, and the pink-tinted candle flame reflected in
// the chrome. All four shapes are WGSL-portable (no loops, no non-portable builtins) and keep a clean
// cel look in the flat themes with zero translucent ghosts.
import { defineShape } from '../core/define.ts';

/**
 * Polished chrome panel with a bowed horizon, bright specular bands, brushed horizontal grain, a
 * neon-lit wash around the tube and a wavy reflected neon smear below the horizon. In flat themes it
 * becomes bold cel bands with a crisp broken reflection.
 * Colours: c0 = deep chrome body (secondary), c1 = lit chrome bands and highlights (primary),
 * c2 = neon wash and reflected smear (accent).
 */
export const chromePanel = defineShape({
  name: 'chrome-panel',
  about: 'A polished chrome panel with a bowed horizon, specular bands and a wavy mirrored neon smear.',
  params: {
    flick: 0.8,
    wobble: 0.5,
    curve: 0.5,
    phase: 0.25,
    wash: 0.62,
    halfLen: 0.64,
    horizon: 0.02,
    tubeY: 0.56,
  },
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.4, EDGE);
  float asp = max(ASPECT, 0.5);

  // Rounded panel outline in quad units.
  vec2 q = vec2(abs(uv.x) * asp, abs(uv.y));
  vec2 hs = vec2(0.94 * asp, 0.90);
  float cr = 0.20;
  vec2 qq = q - (hs - vec2(cr));
  float d = length(max(qq, vec2(0.0))) + min(max(qq.x, qq.y), 0.0) - cr;
  float bodyA = fill(d);

  // Bowed chrome coordinates: the horizon arcs with the curvature parameter.
  float bow = 0.13 * p_curve * (1.0 - uv.x * uv.x);
  float yy = uv.y - bow * 0.55;
  float hy = p_horizon + bow * 0.35;
  float aboveT = clamp((yy - hy) / max(1.0 - hy, 0.08), 0.0, 1.0);
  float belowT = clamp((hy - yy) / max(hy + 1.0, 0.08), 0.0, 1.0);
  float above = step(hy, yy);

  // Environment reflection shading: bright sky band above, quieter mirror below.
  float sky = 0.32 + 0.55 * smoothstep(0.02, 0.60, aboveT) - 0.30 * smoothstep(0.70, 1.0, aboveT);
  float mir = 0.14 + 0.28 * smoothstep(0.02, 0.42, belowT) - 0.18 * smoothstep(0.55, 1.0, belowT);
  float env = mix(mir, sky, above);

  // Vertical specular environment streaks and brushed horizontal grain.
  float specWave = 0.5 + 0.5 * sin(uv.x * asp * 2.7 + 0.8 + p_phase * 6.283);
  float streak = smoothstep(0.62, 1.0, specWave) * (0.35 + 0.45 * smoothstep(0.05, 0.85, aboveT));
  env += streak * 0.16;
  float sa = (uv.x + 0.50) / 0.085;
  float sb = (uv.x - 0.68) / 0.060;
  float barA = exp(-sa * sa);
  float barB = exp(-sb * sb);
  env += (barA + 0.65 * barB) * 0.20 * smoothstep(0.02, 0.35, aboveT);
  float grain = vnoise(vec2(uv.x * asp * 2.2 + p_phase * 9.0, uv.y * 24.0 + p_phase * 3.0)) - 0.5;
  env += grain * 0.10;
  env = clamp(env, 0.0, 1.05);

  // Horizon catchlight and bevel rim.
  float hg = (yy - hy) / 0.038;
  float hl = exp(-hg * hg);
  float bg = (d + 0.045) / 0.035;
  float bevel = exp(-bg * bg);
  float rimLit = clamp(bevel * (0.45 + 0.55 * smoothstep(-0.6, 0.7, uv.y)), 0.0, 1.0);

  // Soft chrome colour.
  vec3 softCol = mix(c0 * 0.55, c1, clamp((env - 0.20) * 1.12, 0.0, 1.0));
  softCol = mix(softCol, c1, clamp(hl * 0.72, 0.0, 0.72));
  softCol = mix(softCol, c2, clamp(hl * 0.40 + streak * 0.40
    + (barA + 0.65 * barB) * (0.22 + 0.28 * smoothstep(0.10, 0.80, aboveT)), 0.0, 0.72));
  softCol = mix(softCol, c1, rimLit * 0.55);

  // Neon light wash above the horizon around the tube.
  float wxw = abs(uv.x) / max(p_halfLen + 0.24, 0.2);
  float washX = exp(-wxw * wxw * wxw * wxw);
  float wy = (uv.y - p_tubeY) / 0.46;
  float fl = clamp(p_flick, 0.0, 1.0);
  float fl2 = fl * fl;
  float wash = exp(-wy * wy) * washX * p_wash * (0.16 + 0.86 * fl2);
  softCol = mix(softCol, c2, clamp(wash, 0.0, 0.58));

  // Wavy reflected neon smear below the horizon.
  float lit = smoothstep(0.12, 0.86, p_flick);
  float lit2 = lit * lit;
  float wav = sin(uv.x * asp * 5.2 + p_phase * 6.283 + yy * 5.0) * 0.050 * p_wobble
            + sin(uv.x * asp * 11.0 - p_phase * 9.0) * 0.018 * p_wobble;
  float ry = hy - 0.26 + wav;
  float rdy = yy - ry;
  float rc = rdy / 0.098;
  float rb = rdy / 0.26;
  float rCore = exp(-rc * rc);
  float rBloom = exp(-rb * rb);
  float rEnds = (1.0 - smoothstep(p_halfLen - 0.14, p_halfLen + 0.12, abs(uv.x)))
              * (1.0 - smoothstep(hy - 0.02, hy + 0.10, yy));
  float rMott = 0.52 + 0.48 * vnoise(vec2(uv.x * asp * 6.5 + p_phase * 5.0, yy * 4.0));
  float refl = clamp((rCore * 1.10 + rBloom * 0.52) * rEnds * rMott * (0.12 + 0.88 * lit2), 0.0, 1.0);
  softCol = mix(softCol, c2, clamp(refl * 0.92, 0.0, 0.92));
  softCol = mix(softCol, c1, clamp(rCore * rEnds * lit2 * 0.55, 0.0, 0.55));

  // Flat cel chrome: bold cel bands over a deep chrome shade, crisp cyan horizon and bars.
  float la = 0.18;
  la += step(0.14, aboveT) * 0.30;
  la -= step(0.34, aboveT) * 0.26;
  la += step(0.58, aboveT) * 0.50;
  la -= step(0.84, aboveT) * 0.24;
  float lb = 0.10;
  lb += step(0.24, belowT) * 0.22;
  lb -= step(0.62, belowT) * 0.16;
  float lv = mix(lb, la, above);
  vec3 flatCol = c0 * 0.52;
  flatCol = mix(flatCol, c0, step(0.22, lv));
  flatCol = mix(flatCol, c1, step(0.56, lv));
  flatCol = mix(flatCol, c2, step(abs(uv.x + 0.50), 0.085) * step(0.10, uv.y) * 0.88);
  flatCol = mix(flatCol, c2, step(abs(uv.x - 0.68), 0.060) * step(0.10, uv.y) * 0.72);
  flatCol = mix(flatCol, c2, step(abs(yy - hy), 0.048) * 0.95);
  flatCol = mix(flatCol, c1, step(-0.055, d) * step(0.40, uv.y) * 0.60);
  float flatWash = step(abs(uv.y - p_tubeY), 0.30) * step(abs(uv.x), p_halfLen + 0.14)
                 * step(0.42, p_flick);
  flatCol = mix(flatCol, c1, flatWash * clamp(p_wash * 1.35, 0.0, 0.85));
  float fRefY = hy - 0.26 + sin(uv.x * asp * 5.2 + p_phase * 6.283) * 0.035 * p_wobble;
  float fBand = step(abs(yy - fRefY), 0.115) * step(abs(uv.x), p_halfLen) * (1.0 - above);
  float fBroken = step(0.28, hash21(vec2(floor(uv.x * asp * 7.0 + p_phase * 17.0 + yy * 4.0), 2.7)));
  flatCol = mix(flatCol, c2, fBand * fBroken * step(0.34, p_flick) * 0.95);
  float fCore = step(abs(yy - fRefY), 0.045) * step(abs(uv.x), p_halfLen * 0.96)
              * step(0.60, p_flick) * (1.0 - above);
  flatCol = mix(flatCol, c1, fCore * 0.90);

  vec3 col = mix(flatCol, softCol, soft);
  col = inked(col, d);

  // Soft spill outside the panel; zero bleed in flat themes.
  float edgeFade = (1.0 - smoothstep(0.86, 0.995, abs(uv.x))) * (1.0 - smoothstep(0.88, 0.995, abs(uv.y)));
  float spillA = soft * (0.03 + 0.08 * p_flick) * halo(max(d, 0.0), 0.06) * edgeFade;
  float cover = max(bodyA, spillA);
  vec3 outCol = mix(mix(c0, c2, 0.45), col, clamp(bodyA / max(cover, 1e-4), 0.0, 1.0));
  return vec4(outCol, cover);
}`,
});

/**
 * The neon tube itself: a glass capsule with a hot filament down its centre, a glass glint along its
 * top, and a level-driven dim state so flicker reads in every theme without fading to a ghost.
 * Colours: c0 = tube pink (accent), c1 = hot filament (core), c2 = dim glass (secondary).
 */
export const neonTube = defineShape({
  name: 'neon-tube',
  about: 'A horizontal neon glass tube with a hot filament that dims and catches with the flicker level.',
  params: { len: 5.8, rad: 0.42, level: 1, phase: 0.25 },
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.4, EDGE);
  float asp = max(ASPECT, 0.5);
  float wx = uv.x * asp;
  float wy = uv.y;
  vec2 seg = vec2(max(abs(wx) - p_len, 0.0), wy);
  float d = length(seg) - max(p_rad, 0.02);
  float wave = 0.5 + 0.5 * sin(wx * 2.2 + p_phase * 6.283);
  float hot = clamp(p_level * (0.82 + 0.18 * wave), 0.0, 1.0);
  float inside = fill(d);
  float crad = clamp(abs(wy) / max(p_rad, 0.02), 0.0, 1.0);
  float cent = 1.0 - smoothstep(0.0, 0.58, crad);
  float gg = (wy + p_rad * 0.46) / 0.14;
  float glint = exp(-gg * gg) * step(d, 0.0) * step(-p_rad * 0.2, wy);

  // Soft glow theme: pink glass shifting to a hot near-white filament.
  vec3 body = mix(c2 * 0.72, c0, smoothstep(0.05, 0.50, hot));
  vec3 coreCol = mix(c0, c1, smoothstep(0.35, 0.90, hot));
  vec3 softCol = mix(body, coreCol, clamp(cent * (0.25 + 0.75 * hot), 0.0, 0.95));
  softCol = mix(softCol, c1, clamp(glint * (0.15 + 0.55 * hot), 0.0, 0.70));

  // Flat themes: a bright tube that loses its white filament and dims to the secondary tone in dips.
  float on = step(0.54, p_level);
  float bright = step(0.74, p_level);
  vec3 flatCol = mix(c2, c0, on);
  flatCol = mix(flatCol, c1, bright * step(abs(wy), p_rad * 0.52));
  flatCol = mix(flatCol, c1, bright * glint * 0.70);

  vec3 col = mix(flatCol, softCol, soft);
  col = inked(col, d);
  float a = inside * mix(1.0, 0.58 + 0.42 * hot, soft);
  return vec4(col, a);
}`,
});

/**
 * Soft neon bloom hugging the tube in the glow themes; in flat themes it is a crisp coloured capsule
 * ring behind the tube that pops in and out with the flicker.
 * Colours: c0 = near-tube pink (accent), c1 = outer bloom (primary).
 */
export const neonHalo = defineShape({
  name: 'neon-halo',
  about: 'A bloom of neon light around the tube that pulses with the flicker level.',
  params: { len: 4.6, rad: 0.34, reach: 0.8, level: 1, phase: 0.25 },
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.4, EDGE);
  float asp = max(ASPECT, 0.5);
  float wx = uv.x * asp;
  float wy = uv.y;
  float d = length(vec2(max(abs(wx) - p_len, 0.0), max(abs(wy), 0.0))) - max(p_rad, 0.02);
  float dOut = max(d, 0.06);
  float mott = 0.86 + 0.14 * sin(wx * 2.6 + p_phase * 6.283);
  float lvl = clamp(p_level, 0.0, 1.0);
  float glow = clamp(halo(dOut, max(p_reach, 0.12)) * (0.08 + 0.98 * lvl * lvl) * mott, 0.0, 1.0);
  float gt = clamp(dOut / max(p_reach, 0.12), 0.0, 1.0);
  vec3 softCol = mix(c0, c1, gt * gt);

  // Flat themes: a solid capsule ring that is present while the tube is lit.
  float flatA = fill(d - 0.15) * step(0.52, p_level);
  vec3 flatCol = c2;

  vec3 col = mix(flatCol, softCol, soft);
  float a = mix(flatA, glow, soft);
  return vec4(col, a);
}`,
});

/**
 * The candle flame reflected upside down in the chrome: a teardrop with a rounded base near the
 * horizon and a tapering tip, swaying gently and tinted by the pink neon.
 * Colours: c0 = pink flame body (accent), c1 = hot core (core), c2 = dim base tint (primary).
 */
export const reflectedFlame = defineShape({
  name: 'reflected-flame',
  about: 'An upside-down candle flame reflection with a hot core, a soft halo and a gentle sway.',
  params: { sway: 0, flutter: 0.8, level: 0.8, belly: 0.60 },
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.4, EDGE);
  float s = clamp((uv.y + 0.88) / 1.70, 0.0, 1.0);
  float cx = p_sway * 0.26 * pow(max(1.0 - s, 0.0), 1.25);
  float belly = p_belly * pow(s, 0.42) * (1.0 - smoothstep(0.66, 1.0, s) * 0.94);
  float d = max(abs(uv.x - cx) - belly, max(-uv.y - 0.88, uv.y - 0.84));
  float cov = fill(d);
  float cxN = abs(uv.x - cx) / max(belly, 0.02);
  float coreF = clamp(1.0 - cxN, 0.0, 1.0);
  coreF = coreF * coreF * smoothstep(0.05, 0.55, s);
  float lit = clamp(p_level * (0.62 + 0.38 * p_flutter), 0.0, 1.0);

  vec3 body = mix(c2, c0, 0.15 + 0.85 * lit);
  vec3 softCol = mix(body, c1, clamp(coreF * (0.40 + 0.60 * lit), 0.0, 0.95));
  float outer = soft * halo(max(d, 0.0), 0.10) * (0.25 + 0.35 * lit);
  float softA = clamp(cov * (0.32 + 0.68 * lit) + outer, 0.0, 1.0);

  float on = step(0.34, p_level * (0.70 + 0.30 * p_flutter));
  vec3 flatCol = mix(c2, c0, on);
  flatCol = mix(flatCol, c1, step(0.62, p_level * (0.70 + 0.30 * p_flutter)) * step(cxN, 0.52) * step(0.25, s));

  vec3 col = mix(flatCol, softCol, soft);
  col = inked(col, d);
  float a = mix(cov, softA, soft);
  return vec4(col, a);
}`,
});
