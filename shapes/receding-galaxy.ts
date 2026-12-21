import { defineShape } from '../core/define.ts';

/**
 * A face-on spiral galaxy with a hot nucleus and a wake trailing behind it along local -x.
 * The quad's local +x is the outward radial direction; the disc sits at local x = dx, and `tail` stretches
 * the wake back from the disc's trailing edge as the galaxy speeds up. `red` shifts the whole body from c0 toward c2
 * as it recedes. c0 is the arm and outer body colour, c1 the hot nucleus and arm ridge, c2 the deep shade of the
 * redshift.
 */
export const galaxySpiral = defineShape({
  name: 'galaxy-spiral',
  about: 'A spiral galaxy disc with a bright core, star specks, a soft halo and a tapering wake; reddens toward c2 as it recedes.',
  params: {
    arms: 3, pitch: 0.5, radius: 0.65, dx: 0.5, tail: 0, wakeW: 0.68, turn: 0, armW: 1, red: 0, halo: 1, stars: 0.35, seed: 0.5,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 P = uv * SIZE;
  vec2 q = P - vec2(p_dx, 0.0);
  float r = length(q);
  float R = max(p_radius, 1e-4);
  float rn = r / R;
  float ang = atan(q.y, q.x);
  float red = clamp(p_red, 0.0, 1.0);
  // ---- spiral arms
  float N = max(1.0, floor(p_arms + 0.5));
  float sp = 6.2831853 / N;
  float lr = log(max(rn, 0.07));
  float aa = ang - lr / max(p_pitch, 0.12) - p_turn;
  float qq = aa / sp;
  float kk = floor(qq + 0.5);
  float dth = (qq - kk) * sp;
  float perp = abs(dth) * rn;
  float armWN = p_armW * (0.105 + 0.23 * clamp(rn, 0.0, 1.0));
  float dArm = (perp - armWN) * R;
  float armIn = smoothstep(0.10, 0.30, rn);
  float env = 1.0 - smoothstep(0.86, 1.02, rn);
  float ridge = exp(-(perp * perp) / max(armWN * armWN, 1e-6) * 5.0);
  vec3 armCol = mix(c0, c1, clamp(0.07 + 0.58 * ridge, 0.0, 1.0));
  armCol = mix(armCol, c2, red * 0.72) * (1.0 - 0.24 * red);
  // ---- core
  float coreR = 0.26;
  float dCore = (rn - coreR) * R;
  vec3 coreCol = mix(c1, c0, 0.22);
  coreCol = mix(coreCol, c2, red * 0.45) * (1.0 - 0.18 * red);
  vec3 coreFlat = mix(c0, c1, clamp(1.0 - rn / 0.36, 0.0, 1.0));
  coreFlat = mix(coreFlat, c2, red * 0.45);
  // ---- wake trailing behind the disc along local -x
  float s = ((p_dx - 0.5 * R) - P.x) / max(p_tail + 0.5 * R, 1e-4);
  float sc = clamp(s, 0.0, 1.0);
  float wmask = step(0.0, s) * step(s, 1.0);
  float wy = P.y - sin(sc * 5.0 + p_seed * 6.2831853) * 0.16 * R * sc;
  float wh = R * p_wakeW * (0.55 * pow(1.0 - sc, 1.1) + 0.035) * step(0.0, p_tail);
  float wdy = abs(wy);
  float wfade = pow(max(1.0 - sc, 0.0), 1.1);
  vec3 wakeCol = mix(c0, c2, 0.30 + 0.45 * red);
  wakeCol = mix(wakeCol, c1, 0.34 * pow(max(1.0 - sc, 0.0), 3.0));
  wakeCol *= (1.0 - 0.16 * red);
  // ---- star specks turning with the disc (soft styles only)
  vec2 gp = rot2(-p_turn) * q * (10.0 / R);
  vec2 cell = floor(gp);
  vec2 hh = vec2(hash21(cell + 3.1), hash21(cell + 7.7));
  float lit = step(hash21(cell + 13.0 + p_seed * 9.0), p_stars * 0.6);
  float tw = 0.65 + 0.35 * sin(6.2831853 * (p_seed * 3.0 + hh.x));
  float dStar = length(fract(gp) - (0.25 + 0.5 * hh)) * (R / 10.0) - 0.055 * R * (0.65 + 0.55 * tw);
  vec3 starCol = mix(c1, c0, hh.x * 0.45);
  starCol = mix(starCol, c2, red * 0.5);
  vec3 pm = vec3(0.0);
  float tr = 1.0;
  if (EDGE < 0.2) {
    // ---- flat styles: solid colour with ink outlines, no soft halo or specks
    float whF = R * p_wakeW * (0.72 * (1.0 - sc) + 0.02);
    float wakeCov = fillw((wdy - whF) / SIZE.x, 0.35) * wmask * step(0.09 * R, whF);
    float wakeInk = ((wdy - whF) / SIZE.x) * max(1.0, 0.06 / max(whF / SIZE.x, 1e-3)) * 0.7;
    vec3 wakeFlat = mix(wakeCol, c2, 0.3 * sc);
    pm += tr * wakeCov * inked(wakeFlat, wakeInk); tr *= 1.0 - wakeCov;
    float armCov = fillw(dArm / SIZE.x, 0.55) * armIn * env * step(rn, 1.0);
    float armInk = (dArm / SIZE.x) * max(1.0, 0.07 / max(armWN * R / SIZE.x, 1e-3));
    pm += tr * armCov * inked(armCol, armInk); tr *= 1.0 - armCov;
    float coreCov = fillw(dCore / SIZE.x, 0.45);
    pm += tr * coreCov * inked(coreFlat, (dCore / SIZE.x) * 1.2); tr *= 1.0 - coreCov;
  } else {
    // ---- soft styles: glowing arms, halo and wake
    float haloA = clamp(p_halo, 0.0, 1.5) * 0.55 * halo(max(r - 0.28 * R, 0.0), 1.62 * R) * (1.0 - 0.35 * red);
    vec3 haloCol = mix(mix(c0, c2, red * 0.85), c1, 0.25);
    pm += tr * haloA * haloCol; tr *= 1.0 - haloA;
    float wakeA = clamp(fillw((wdy - wh) / SIZE.x, 0.38) + EDGE * 0.5 * halo(max(wdy - wh, 0.0), 0.18 * R), 0.0, 1.0) * wmask * wfade;
    pm += tr * wakeA * wakeCol; tr *= 1.0 - wakeA;
    float armCov = clamp(fillw(dArm / SIZE.x, 0.42) + EDGE * 0.55 * halo(max(dArm, 0.0), 0.24 * R), 0.0, 1.0) * armIn * env;
    pm += tr * armCov * armCol; tr *= 1.0 - armCov;
    float starCov = clamp(fillw(dStar / SIZE.x, 0.25) + EDGE * 0.4 * halo(max(dStar, 0.0), 0.06 * R), 0.0, 1.0) * lit * env;
    pm += tr * starCov * starCol; tr *= 1.0 - starCov;
    float coreCov = clamp(fillw(dCore / SIZE.x, 0.35) + EDGE * 0.5 * halo(max(dCore, 0.0), 0.28 * R), 0.0, 1.0);
    pm += tr * coreCov * coreCol; tr *= 1.0 - coreCov;
  }
  float alpha = 1.0 - tr;
  return vec4(pm / max(alpha, 1e-4), alpha);
}`,
});

/**
 * The ignition point at the middle where the cluster starts: a hot core with uneven rays in all directions.
 * Soft styles bloom into light; flat styles draw a solid star with an ink outline. c0 is the outer ray colour,
 * c1 the hot centre, c2 the inner body.
 */
export const ignitionBurst = defineShape({
  name: 'ignition-burst',
  about: 'A hot central flash with lopsided rays; a soft bloom in glowing styles and an inked star in flat ones.',
  params: { rays: 9, reach: 0.8, seed: 0.5, power: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float N = max(1.0, floor(p_rays + 0.5));
  float t = (ang / 6.2831853 + 0.5) * N;
  float cell = floor(t);
  float s = abs(fract(t) - 0.5) * 2.0;
  float h = hash21(vec2(cell + 2.0, floor(p_seed * 89.0) + 7.0));
  float reach = p_reach * (0.52 + 0.48 * h);
  float coreR = 0.24 * p_reach;
  float rayEdge = mix(coreR * 0.45, reach, pow(max(1.0 - s, 0.0), 2.4));
  float dRay = r - rayEdge;
  float dCore = r - coreR;
  float d = min(dRay, dCore);
  float spike = pow(max(1.0 - s, 0.0), 2.0);
  vec3 tint = mix(c2, c0, clamp(spike * 1.3, 0.0, 1.0));
  tint = mix(tint, c1, clamp(1.0 - r / max(coreR * 1.3, 1e-3), 0.0, 1.0) * 0.9);
  if (EDGE < 0.2) {
    float cov = max(fillw(dCore, 0.45), fillw(dRay, 0.3));
    return vec4(inked(tint, d * 1.7), cov);
  }
  float a = max(fillw(dCore, 0.40), fillw(dRay, 0.30) * 0.92);
  float bloom = EDGE * 0.5 * max(halo(max(dCore, 0.0), 0.36), halo(max(dRay, 0.0), 0.14) * spike);
  return vec4(tint, clamp(max(a, bloom) * p_power, 0.0, 1.0));
}`,
});
