import { defineShape } from '../core/index.ts';

// A shore crab standing upright with a bioluminescent band and spots, raised pincers, stalked eyes and six
// walking legs. As `pulse` rises, its shell, spots and eyes flare and a spiky star of light blooms behind it.
export const shoreCrab = defineShape({
  name: 'shore-crab',
  about: 'An upright shore crab with glowing shell spots and raised pincers that flashes a spiky burst of light.',
  params: { pulse: 0, claw: 0.35, beat: 0 },
  glsl: `float shoreSeg(vec2 p, vec2 a, vec2 b, float wa, float wb) {
  vec2 v = b - a;
  float t = clamp(dot(p - a, v) / max(dot(v, v), 1e-5), 0.0, 1.0);
  return length(p - a - v * t) - mix(wa, wb, t);
}
vec4 shape(vec2 uv) {
  float pulse = clamp(p_pulse, 0.0, 1.0);
  float claw = clamp(p_claw, 0.0, 1.6);
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  float sway = 0.010 * sin(p_beat);
  vec2 q = vec2(uv.x, uv.y - sway - 0.012 * pulse);
  vec2 m = vec2(abs(q.x), q.y);

  // --- Flash burst behind the crab: a spiky star centred on the shell, plus a soft halo in soft themes.
  vec2 fc = q - vec2(0.0, 0.08);
  float fr = length(fc);
  float fa = atan(fc.y, fc.x);
  float star = 0.5 + 0.5 * cos(fa * 10.0 + 0.30 * sin(p_beat * 0.5));
  float burstR = pulse * (0.26 + 0.58 * star * star * star);
  float burstD = fr - burstR;
  float burstA = fillw(burstD, 0.22) * (soft > 0.0 ? 0.62 : 1.0);
  vec3 burstCol = mix(c2, c0, 0.30);
  float auraA = soft * (pulse * 0.65 * halo(max(fr - 0.12, 0.0), 0.74));

  // --- Carapace: a broad domed shell with a flat underside and a small lip beneath.
  float sr = length(vec2(q.x / 0.64, (q.y - 0.02) / 0.33));
  float shellD = max((sr - 1.0) * 0.28, -(q.y + 0.25));
  float lip = (length(vec2(q.x / 0.30, (q.y + 0.29) / 0.075)) - 1.0) * 0.075;

  // --- Stalked eyes on top of the shell.
  vec2 eye = vec2(0.19 + sway * 1.1, 0.41 + 0.012 * pulse);
  float stalk = shoreSeg(m, vec2(0.13, 0.28), eye + vec2(-0.01, -0.05), 0.050, 0.042);
  float eyeball = length(m - eye) - 0.070;

  // --- Chunky pincers held up at either side of the shell: shoulder, elbow, wrist, palm and two opening jaws.
  float open = 0.16 + 0.55 * claw + 0.05 * sin(p_beat);
  vec2 sh = vec2(0.44, -0.02);
  vec2 el = vec2(0.66, 0.02 + 0.02 * claw);
  vec2 wr = vec2(0.72, 0.13 + 0.04 * claw);
  vec2 pc = vec2(0.72, 0.24 + 0.05 * claw);
  float arm = min(shoreSeg(m, sh, el, 0.090, 0.080), shoreSeg(m, el, wr, 0.080, 0.088));
  float palm = shoreSeg(m, wr + vec2(0.01, 0.04), pc, 0.095, 0.140);
  float jawF = min(shoreSeg(m, pc + vec2(0.075, 0.05), pc + vec2(0.130, 0.19), 0.090, 0.062),
                   shoreSeg(m, pc + vec2(0.130, 0.19), pc + vec2(0.075, 0.28), 0.062, 0.034));
  vec2 jm1 = pc + vec2(-0.11 - 0.16 * open, 0.17);
  vec2 jt = pc + vec2(-0.06 - 0.30 * open, 0.26);
  float jawM = min(shoreSeg(m, pc + vec2(-0.070, 0.05), jm1, 0.086, 0.058),
                   shoreSeg(m, jm1, jt, 0.058, 0.030));
  float claws = min(min(arm, palm), min(jawF, jawM));

  // --- Three chunky walking legs each side, splayed under the shell, feet on the ground line at uv.y = -0.82.
  float legs = shoreSeg(m, vec2(0.38, -0.12), vec2(0.64, -0.22), 0.100, 0.078);
  legs = min(legs, shoreSeg(m, vec2(0.64, -0.22), vec2(0.60, -0.79), 0.078, 0.050));
  legs = min(legs, shoreSeg(m, vec2(0.48, -0.10), vec2(0.82, -0.24), 0.096, 0.076));
  legs = min(legs, shoreSeg(m, vec2(0.82, -0.24), vec2(0.78, -0.79), 0.076, 0.050));
  legs = min(legs, shoreSeg(m, vec2(0.54, -0.05), vec2(0.86, -0.16), 0.090, 0.070));
  legs = min(legs, shoreSeg(m, vec2(0.86, -0.16), vec2(0.88, -0.75), 0.070, 0.048));

  float d = min(min(shellD, lip), min(min(stalk, eyeball), min(claws, legs)));

  // --- Detail masks, all evaluated unconditionally so their derivatives stay well defined.
  float lit = 0.55 + 0.45 * pulse;
  float bandD = abs(q.y - (0.02 + 0.055 * sin(q.x * 7.5))) - 0.040;
  float spots = min(min(length(q - vec2(0.0, 0.20)), length(q - vec2(0.34, 0.09))),
                    length(q - vec2(-0.34, 0.09))) - 0.056;
  float bandM = fillw(bandD * 0.68, 0.06);
  float spotM = fillw(spots, 0.065);
  float rimD = abs(shellD + 0.032) - 0.019;
  float rimM = fillw(rimD, 0.055);
  float cov = fillw(d, 0.085);

  // --- Colours, painted only with the theme's roles.
  float edgeShade = smoothstep(0.52, 1.12, sr);
  vec3 carapace = mix(c0, c1, 0.08 + 0.36 * edgeShade);
  carapace = mix(carapace, c1, 0.26 * smoothstep(-0.02, -0.25, q.y));
  carapace = mix(carapace, mix(c2, c0, 0.18), 0.50 * pulse);
  carapace = mix(carapace, mix(c2, c0, 0.10), 0.88 * bandM * lit);
  carapace = mix(carapace, mix(c2, c0, 0.25), 0.96 * spotM * lit);
  carapace = mix(carapace, mix(c2, c0, 0.30), 0.48 * rimM * smoothstep(-0.06, 0.24, q.y) * (0.45 + 0.55 * pulse));

  vec3 limbCol = mix(c0, c1, 0.44);
  vec3 clawCol = mix(mix(c0, c1, 0.20), mix(c2, c1, 0.22), 0.28 + 0.58 * pulse * smoothstep(0.26, 0.70, q.y));
  vec3 eyeCol = mix(mix(c1, c2, 0.50), c2, 0.35 + 0.65 * pulse);
  vec3 col = limbCol;
  if (claws < 0.0) col = clawCol;
  if (lip < 0.0) col = mix(c1, c0, 0.35);
  if (shellD < 0.0) col = carapace;
  if (stalk < 0.0) col = mix(c0, c1, 0.40);
  if (eyeball < 0.0) col = eyeCol;
  vec3 body = inked(col, d * 1.6);

  // --- Compose: star burst, then soft aura, then the solid crab on top.
  vec3 acc = burstCol;
  float accA = burstA;
  acc = mix(acc, mix(c2, c0, 0.42), clamp(auraA, 0.0, 1.0));
  accA = max(accA, auraA);
  acc = mix(acc, body, clamp(cov, 0.0, 1.0));
  accA = max(accA, cov);
  // Glowing eyes halo for soft themes.
  float eyeHalo = soft * (0.20 + 0.42 * pulse) * halo(max(eyeball, 0.0), 0.13);
  acc = mix(acc, eyeCol, clamp(eyeHalo, 0.0, 1.0));
  accA = max(accA, eyeHalo);
  if (accA <= 0.003) return vec4(0.0);
  return vec4(clamp(acc, 0.0, 1.0), clamp(accA, 0.0, 1.0));
}`,
});

// A light pool cast on the ground under one crab: a pressed contact shadow, a pool that swells with the flash
// and a ripple ring that runs outward across the wet ground as the flash fades.
export const shorePool = defineShape({
  name: 'shore-pool',
  about: 'A ground glow pool under a flashing crab with a contact shadow and an outward ripple ring.',
  params: { pulse: 0, ripple: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float pulse = clamp(p_pulse, 0.0, 1.0);
  float rip = clamp(p_ripple, 0.0, 1.0);
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  float r = length(uv);

  // Contact shadow under the feet, wider than the pool.
  float shD = length(vec2(uv.x, uv.y * 1.32)) - 0.46;
  // The pool of light, swelling with the flash.
  float poolR = 0.30 + 0.44 * pulse;
  float poolD = r - poolR;
  float hotR = poolR * (0.38 + 0.27 * pulse);
  // The ripple ring, only while the flash is travelling outward.
  float ringOn = step(0.002, p_ripple);
  float ringR = 0.22 + 0.58 * rip;
  float ringW = 0.060 * (1.0 - rip) + 0.010;
  float ringD = abs(r - ringR) - ringW;

  float shCov = fillw(shD, 0.55);
  float poolCov = fillw(poolD, 0.50);
  float hotCov = fillw(r - hotR, 0.35);
  float ringCov = fillw(ringD, 0.35) * ringOn * step(0.006, 0.060 * (1.0 - rip));
  float haloA = soft * (0.24 + 0.46 * pulse) * halo(max(poolD, 0.0), 0.22);

  vec3 shCol = mix(c2, c0, 0.12);
  vec3 poolCol = mix(c1, c0, smoothstep(0.0, 0.92, r / max(poolR, 1e-3)));
  vec3 hotCol = mix(c1, c0, 0.10);
  vec3 ringCol = mix(c1, c0, 0.30);

  float shA = soft > 0.0 ? 0.42 * shCov : shCov;
  vec3 acc = shCol;
  float accA = shA;
  float pMix = soft > 0.0 ? poolCov * (0.70 + 0.30 * pulse) : poolCov;
  acc = mix(acc, poolCol, clamp(pMix, 0.0, 1.0));
  accA = max(accA, max(pMix, haloA));
  float hMix = soft > 0.0 ? hotCov * (0.60 + 0.40 * pulse) : hotCov;
  acc = mix(acc, hotCol, clamp(hMix, 0.0, 1.0));
  accA = max(accA, hMix);
  float rMix = soft > 0.0 ? 0.82 * ringCov : ringCov;
  acc = mix(acc, ringCol, clamp(rMix, 0.0, 1.0));
  accA = max(accA, rMix);
  if (accA <= 0.003) return vec4(0.0);
  return vec4(clamp(acc, 0.0, 1.0), clamp(accA, 0.0, 1.0));
}`,
});

// A shallow wet-sand sheen lying on the floor under the row of crabs. A bright reflection of the flash wave
// travels along its length, with a few small glints twinkling in the film.
export const wetSand = defineShape({
  name: 'wet-sand',
  about: 'A shallow wet-sand sheen on the floor with a travelling bright reflection and small twinkling glints.',
  params: { wave: 0, charge: 0, shimmer: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  float shPh = p_shimmer;

  // Irregular shallow puddle footprint under the row.
  float rimY = 0.76 + 0.060 * sin(uv.x * 6.5 + shPh) + 0.032 * sin(uv.x * 13.0 - 1.7 * shPh);
  float rimX = 0.88 + 0.026 * sin(uv.y * 7.0 + shPh * 0.8);
  float puddleD = max(abs(uv.y) - rimY, abs(uv.x) - rimX);
  float puddleCov = fillw(puddleD * 0.85, 0.70);

  // Travelling reflection of the flash wave.
  float near = max(0.0, 1.0 - abs(uv.x - p_wave) / 0.42);
  float lit = near * p_charge;
  float streakY = 0.16 * sin((uv.x - p_wave) * 11.0 + shPh * 1.5);
  float streakD = abs(uv.y - streakY) - (0.14 + 0.36 * lit);
  float streakShape = fillw(streakD * 0.80, 0.50);
  float streakA = soft > 0.0 ? streakShape * clamp(lit * 1.7, 0.0, 1.0) * puddleCov : streakShape * step(0.16, lit);

  // A couple of glints twinkling in the film.
  vec2 g1 = vec2(0.34 * sin(shPh), 0.16 * cos(shPh * 1.3));
  vec2 g2 = vec2(-0.46 * sin(shPh * 0.8), -0.13 * cos(shPh * 1.1));
  float gl = max(fillw(length(uv - g1) - 0.034, 0.40), fillw(length(uv - g2) - 0.028, 0.40));
  float glFlick = 0.55 + 0.45 * sin(shPh * 2.3 + 1.0);
  float glA = gl * (soft > 0.0 ? 0.55 * glFlick * puddleCov : step(0.45, glFlick));

  vec3 film = mix(c0, c2, 0.20 + 0.12 * sin(uv.x * 9.0 + shPh * 0.7));
  vec3 streakCol = soft > 0.0 ? mix(c1, c2, 0.24 + 0.26 * near) : mix(c1, c2, 0.10 + 0.15 * near);
  vec3 glintCol = mix(c1, c2, 0.20);

  float filmA = soft * 0.28 * puddleCov;
  vec3 acc = film;
  float accA = filmA;
  acc = mix(acc, streakCol, clamp(streakA, 0.0, 1.0));
  accA = max(accA, streakA);
  acc = mix(acc, glintCol, clamp(glA, 0.0, 1.0));
  accA = max(accA, glA);
  if (accA <= 0.003) return vec4(0.0);
  return vec4(clamp(acc, 0.0, 1.0), clamp(accA, 0.0, 1.0));
}`,
});
