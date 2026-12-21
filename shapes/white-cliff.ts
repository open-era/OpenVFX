import { defineShape } from '../core/index.ts';

/** A stacked cliff face of pale rock beds: stepped ledges, partial block joints and a ragged bite that eats the wall. */
export const whiteCliff = defineShape({
  name: 'white-cliff',
  about: 'A stratified cliff of pale beds with stepped ledges, block joints and a ragged crumbling front.',
  params: { beds: 6, progress: 0, crumble: 0.6, split: 0.55, salt: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float salt = p_salt;
  float base = -0.88;
  float top = 0.88;
  float span = top - base;
  float beds = max(2.0, floor(p_beds + 0.5));
  float bh = span / beds;
  float tNorm = clamp((y - base) / span, 0.0, 1.0);

  // Wavy bedding planes rising to the right; each bed steps in or out to make a ledge.
  float wave = 0.04 * sin(x * 3.1 + salt * 14.0) + 0.06 * (vnoise(vec2(x * 2.6, salt * 9.0)) - 0.5);
  float bedY = (y + 0.07 * x + wave - base) / bh;
  float bi = floor(bedY);
  float bf = clamp(bedY - bi, 0.0, 1.0);
  float r0 = hash21(vec2(bi + 3.0, salt * 37.0 + 1.7));
  float r1 = hash21(vec2(bi + 4.0, salt * 37.0 + 1.7));
  float wA = 0.56 + 0.38 * r0;
  float wB = 0.56 + 0.38 * r1;
  float halfW = mix(wA, wB, smoothstep(0.88, 0.995, bf));
  halfW *= 1.06 - 0.14 * tNorm;

  // Ragged weathered sides and a crest that slopes down to the right where the break starts.
  float edgeN = vnoise(vec2(y * 4.4 + salt * 19.0, bi * 2.7)) - 0.5;
  float edgeF = vnoise(vec2(y * 19.0 + salt * 7.0, salt * 3.0)) - 0.5;
  halfW += 0.085 * edgeN + 0.03 * edgeF + 0.05 * (vnoise(vec2(y * 2.4 + salt * 5.0, bi * 1.9)) - 0.5);
  float capN = vnoise(vec2(x * 4.2 + salt * 11.0, salt * 2.0)) - 0.5;
  float topY = top - 0.3 * smoothstep(-0.92, 0.95, x) + 0.085 * capN;
  float crestLip = 1.0 - smoothstep(0.0, 0.09, topY - y);
  float dTop = y - topY;
  float dSide = abs(x) - halfW;
  float dBot = base - y + 0.03 * (vnoise(vec2(x * 4.0 + salt * 3.0, 1.7)) - 0.5);
  float dFace = max(max(dSide, dTop), dBot);

  // Block joints: only some columns in each bed crack, and bed partings open in patches. Both widen with p_split.
  float cols = 3.0 + floor(1.8 * hash21(vec2(salt * 13.0, 5.0)));
  float jx = (x + 1.0) * 0.5 * cols + 0.85 * r0;
  float jp = 0.5 - abs(fract(jx) - 0.5);
  float jDist = jp * (2.0 / cols);
  float jcol = floor(jx);
  float jr = hash21(vec2(jcol + 5.0, bi * 2.3 + salt * 11.0));
  float jointOn = smoothstep(0.5, 0.66, jr);
  float jo = 0.5 + 0.5 * hash21(vec2(jcol + 2.0, bi * 1.7 + salt * 9.0));
  float gapV = (0.005 + 0.085 * p_split * jo) * jointOn;
  float hDist = min(bf, 1.0 - bf) * bh;
  float hOn = smoothstep(0.3, 0.55, vnoise(vec2(x * 2.2 + salt * 6.0, bi * 1.9 + salt * 2.0)));
  float gapH = (0.004 + 0.038 * p_split * (0.35 + 0.65 * r1)) * max(0.35, hOn);
  float dCrack = max(gapV - jDist, gapH - hDist);

  // The crumble front enters at the top right; noise bites ragged chunks out along its path.
  float gx = clamp((x + 1.0) * 0.5, 0.0, 1.0);
  float gy = tNorm;
  float n1 = fbm(vec2(x * 2.4 + salt * 13.0, y * 2.4 + salt * 7.0)) - 0.5;
  float n2 = vnoise(vec2(x * 7.0 + salt * 4.0, y * 7.0 + salt * 3.0)) - 0.5;
  float bite = 0.55 * (1.0 - gx) + 0.45 * (1.0 - gy) + p_crumble * (0.62 * n1 + 0.22 * n2);
  float adv = -0.5 + 2.05 * p_progress;
  float dCrum = (adv - bite) * 0.95;

  float d = max(dFace, max(dCrack, dCrum));
  if (d > 0.25) return vec4(0.0);

  // Ledges catch light on their top lip, protruding beds are bright and set-back beds are shaded.
  float lip = smoothstep(0.74, 0.90, bf) * (1.0 - smoothstep(0.95, 0.995, bf));
  float lipLine = 1.0 - smoothstep(0.0, 0.075, abs(bf - 0.78));
  float over = clamp((wB - wA) * 2.6, 0.0, 1.0);
  float under = (1.0 - smoothstep(0.0, 0.30, bf)) * over;
  float recess = clamp((0.75 - wA) * 2.4, 0.0, 1.0);
  float protrude = clamp((wA - 0.75) * 2.4, 0.0, 1.0);
  float lam = abs(fract(bf * 3.0 + 0.4 + 0.35 * (vnoise(vec2(x * 4.0 + salt * 9.0, bi * 2.1)) - 0.5)) - 0.5);
  float seam = 1.0 - smoothstep(0.012, 0.08, lam);
  float grain = vnoise(vec2(x * 20.0 + salt * 31.0, y * 20.0 + salt * 17.0));
  float fleck = vnoise(vec2(x * 45.0, y * 45.0) + vec2(salt * 9.0, salt * 5.0));

  float tone = clamp(0.10 + 0.78 * r0 + 0.12 * tNorm, 0.0, 1.0);
  vec3 rock = mix(c1, c0, tone);
  float marker = smoothstep(0.64, 0.78, hash21(vec2(bi + 11.0, salt * 23.0)));
  rock = mix(rock, mix(c2, c0, 0.22), marker * 0.68);
  rock = mix(rock, mix(c1, c2, 0.55), seam * 0.6);
  rock = mix(rock, c2, 0.20 * (1.0 - smoothstep(0.0, 0.14, bf)) * (0.4 + 0.6 * r1));
  rock = mix(rock, c0, lip * 0.55 + protrude * 0.12);
  rock *= 1.0 - 0.42 * under;
  rock *= 1.0 - 0.34 * recess;
  rock *= 1.05 - 0.17 * smoothstep(-0.6, 0.95, x) - 0.06 * smoothstep(0.2, 0.9, -y);
  rock *= 0.87 + 0.23 * grain + 0.09 * step(0.78, fleck);
  float jointDark = (1.0 - smoothstep(gapV, gapV + 0.04, jDist)) * jointOn;
  rock *= 1.0 - 0.38 * jointDark;
  rock = mix(rock, c0, crestLip * 0.45);

  // Freshly broken chalk along the crumbling edge: a pale cut face with an accent rim.
  float live = smoothstep(0.02, 0.2, p_progress);
  float fresh = (1.0 - smoothstep(0.0, 0.20, bite - adv)) * live;
  rock = mix(rock, mix(c2, c0, 0.55), fresh * 0.72);
  float rim = (1.0 - smoothstep(0.0, 0.045, abs(bite - adv))) * live;
  rock = mix(rock, c0, rim * 0.45);
  rock = mix(rock, c0, lipLine * 0.38);

  return vec4(inked(rock, d), fillw(d, 0.55));
}`,
});
