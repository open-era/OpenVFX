import { defineShape } from '../core/define.ts';

/** The wooden board the shadow falls on: horizontal planks, wavy grain, knots, seams and a travelling sun sheen. */
export const woodBoard = defineShape({
  name: 'disc-shadow-wood',
  about: 'Wooden planks with seams, wavy grain, knots and a sun sheen that slides with the light.',
  params: { planks: 5, grain: 1, sunX: 0, back: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  // Rounded board outline in quad units.
  vec2 b = abs(uv) - vec2(0.885, 0.88);
  float d = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - 0.05;
  float P = max(p_planks, 1.0);
  float v = (uv.y + 1.0) * 0.5 * P;
  float row = floor(v);
  float fv = fract(v);
  float rowSeed = hash21(vec2(row * 3.17 + 1.0, 11.3 + floor(PLAY * 5.0)));
  // A slightly different tone on every plank, between the light and dark wood roles.
  vec3 col = mix(c0, c1, 0.08 + 0.26 * rowSeed);
  // Wavy grain streaks running along the board.
  float warp = vnoise(vec2(q.x * 0.42 + rowSeed * 7.0 + PLAY * 3.0, q.y * 1.5 + rowSeed * 4.0));
  float w = (q.y * 2.6 + warp * 1.35 + rowSeed * 2.2) * p_grain;
  float line = abs(fract(w * 1.9) - 0.5) * 2.0;
  float grainMask = smoothstep(0.58, 0.95, 1.0 - line);
  float fine = vnoise(vec2(q.x * 1.35 + rowSeed * 2.0, q.y * 21.0 * p_grain));
  float fibre = smoothstep(0.62, 0.95, fine) * 0.55;
  col = mix(col, c1, clamp(grainMask * (0.4 + 0.44 * warp) + fibre * 0.38, 0.0, 0.85));
  // A knot on some planks: tight concentric rings around a darker heart.
  vec2 kc = vec2((hash21(vec2(row + 5.0, 2.7 + floor(PLAY * 9.0))) * 1.9 - 0.95) * ASPECT,
    (rowSeed - 0.5) * 0.16);
  float kr = length((q - kc) * vec2(0.62, 1.0));
  float knotR = 0.24 * (0.55 + rowSeed);
  float knot = (1.0 - smoothstep(0.02, knotR, kr)) * step(0.42, rowSeed);
  float ring = 0.5 + 0.5 * sin(kr * 62.0 / max(knotR, 0.1));
  col = mix(col, c1, knot * (0.42 + 0.34 * ring));
  // Dark seams between planks and staggered butt joints.
  float seamUv = min(fv, 1.0 - fv) * (2.0 / P);
  float seam = 1.0 - smoothstep(0.0, 0.02, seamUv);
  float jx = (hash21(vec2(row * 1.7 + 4.0, 1.3 + floor(PLAY * 7.0))) * 1.6 - 0.8) * ASPECT;
  float joint = (1.0 - smoothstep(0.0, 0.022, abs(q.x - jx))) * step(0.5, rowSeed);
  col = mix(col, c1, clamp(seam * 0.85 + joint * 0.55, 0.0, 1.0));
  // A pale bevel along the lip of each plank.
  float lip = smoothstep(0.07, 0.13, fv) * (1.0 - smoothstep(0.13, 0.2, fv));
  col = mix(col, c2, lip * 0.24);
  // Raking sun sheen falling across the grain, travelling with the light.
  float sx = q.x - p_sunX;
  float sheen = exp(-sx * sx * 0.9) * (0.62 + 0.38 * cos(q.y * 1.4));
  col = mix(col, c2, clamp(sheen, 0.0, 1.0) * mix(0.3, 0.12, p_back));
  // Darker edge all round the board.
  col = mix(col, c1, smoothstep(-0.06, 0.0, d) * 0.5);
  return vec4(inked(col, d), fillw(d, 0.14));
}`,
});

/** The cast shadow of the disc: a deep umbra with a feathered penumbra, solid in flat styles. */
export const discShadow = defineShape({
  name: 'disc-shadow',
  about: 'An elliptical cast shadow: deep umbra, feathered penumbra that widens toward the far tip.',
  params: { core: 0.6, tint: 0.6, wobble: 0.035 },
  glsl: `vec4 shape(vec2 uv) {
  float hard = step(EDGE, 0.2001);
  float r = length(uv);
  // A slightly hand-drawn wobble around the rim.
  float ang = atan(uv.y, uv.x);
  r += p_wobble * sin(ang * 3.0 + PLAY * 6.0) * smoothstep(0.55, 1.0, r);
  // The umbra thins toward the far tip, where the penumbra grows.
  float farEnd = smoothstep(-0.3, 0.95, uv.x);
  float umbra = mix(0.95, 0.8, farEnd * (1.0 - hard));
  float softA = umbra * (1.0 - smoothstep(p_core, 1.0, r));
  float edgeA = fill(r - 0.9);
  float a = mix(edgeA, softA, 1.0 - hard);
  vec3 col = mix(c0, c1, smoothstep(p_core * 0.9, 1.0, r) * p_tint * (1.0 - hard));
  return vec4(col, a);
}`,
});

/** The round disc that hovers above the wood and casts the shadow. */
export const hoverDisc = defineShape({
  name: 'hover-disc',
  about: 'A round metal disc with a turned rim, brushed face, centre boss and a glint that follows the light.',
  params: { shineX: -0.4, shineY: 0.42, brush: 1, hub: 0.16 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - 0.9;
  vec3 col = c0;
  // Brushed concentric rings across the face.
  float rings = 0.5 + 0.5 * sin(r * 62.0 * p_brush + vnoise(uv * 4.0 + 3.0) * 3.0);
  col = mix(col, c1, 0.12 + 0.16 * rings);
  // Shaded bevel between face and rim.
  float rimMask = smoothstep(0.74, 0.79, r) * (1.0 - smoothstep(0.86, 0.89, r));
  col = mix(col, c1, rimMask * 0.75);
  // The rim catches the light on the side the sun is on.
  vec2 sdir = normalize(vec2(p_shineX, p_shineY) + vec2(0.0001));
  float facing = smoothstep(-0.15, 0.75, dot(uv / max(r, 0.001), sdir));
  float rimLight = smoothstep(0.79, 0.83, r) * (1.0 - smoothstep(0.87, 0.9, r)) * facing;
  col = mix(col, c2, rimLight * 0.9);
  // Centre boss with its own bevel.
  float boss = 1.0 - smoothstep(p_hub - 0.015, p_hub + 0.015, r);
  col = mix(col, mix(c1, c0, 0.35), boss * 0.85);
  float bossEdge = smoothstep(p_hub - 0.03, p_hub - 0.012, r) * (1.0 - smoothstep(p_hub + 0.012, p_hub + 0.03, r));
  col = mix(col, c1, bossEdge * 0.6);
  // Travelling glint on the lit face, and a small counter-glint.
  vec2 gp = uv - vec2(p_shineX, p_shineY);
  col = mix(col, c2, exp(-dot(gp, gp) * 9.0) * 0.9);
  vec2 gp2 = uv - vec2(-p_shineX * 0.55, -p_shineY * 0.55);
  col = mix(col, c2, exp(-dot(gp2, gp2) * 26.0) * 0.45);
  return vec4(inked(col, d), fillw(d, 0.5));
}`,
});

/** Slanted shafts of low sunlight falling across the planks. */
export const sunShafts = defineShape({
  name: 'sun-shafts',
  about: 'Thin tapered rays of sunlight crossing the planks, soft in glow styles and crisp in flat ones.',
  params: { dx: 1, dy: 0, slide: 0, spread: 0, back: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float hard = step(EDGE, 0.2001);
  vec2 q = uv * vec2(ASPECT, 1.0);
  vec2 b = abs(uv) - vec2(0.885, 0.88);
  float d = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - 0.05;
  float mask = fillw(d + 0.02, 0.14);
  // Rays run along the shadow axis so the sunlight and the cast shadow agree.
  float along = q.x * p_dx + q.y * p_dy;
  float across = -q.x * p_dy + q.y * p_dx;
  float ph = (across + p_slide) * 1.72;
  float cell = fract(ph);
  float seed = hash21(vec2(floor(ph) * 2.7 + 3.1, 1.7 + PLAY * 2.0));
  float centre = 0.5 + (seed - 0.5) * 0.3;
  float dist = abs(cell - centre);
  // Each ray tapers and softens toward its far end.
  float far = smoothstep(-0.3, 1.3, along);
  float width = (0.038 + 0.055 * seed) * (1.0 + 0.3 * p_spread) * mix(1.0, 0.45, far);
  float lit = step(0.3, seed);
  float ray = max(1.0 - smoothstep(0.0, width * 1.9, dist), 0.0) * lit;
  float softA = pow(ray, 1.3) * 0.44 * mix(1.0, 0.35, far) * step(0.3, seed);
  float hardWidth = (0.04 + 0.055 * seed) * (1.0 + 0.3 * p_spread) * mix(1.0, 0.45, far);
  float hardA = (1.0 - step(hardWidth, dist)) * lit;
  float a = mix(hardA, softA, 1.0 - hard) * mask;
  float core = clamp(1.0 - dist / max(width, 0.001), 0.0, 1.0);
  vec3 col = mix(c1, c0, core);
  col = mix(col, c1, p_back * (1.0 - hard));
  col = mix(col, c1, hard);
  return vec4(col, a);
}`,
});
