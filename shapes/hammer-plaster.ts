import { defineShape } from '../core/define.ts';

export const plasterWall = defineShape({
  name: 'plaster-wall',
  about: 'A chipped plaster panel with a jagged hole exposing staggered brick courses.',
  params: { hole: 0.4, jag: 0.85, rows: 7 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  // Irregular broken edge shared with the crack shape.
  float wob = 0.10 * sin(ang * 5.0 + SEED * 6.2831 + 1.3)
            + 0.065 * sin(ang * 9.0 - SEED * 4.0 + 0.7)
            + 0.06 * (abs(fract(ang / 6.2831853 * 7.0 + SEED * 2.0) - 0.5) * 2.0 - 0.5)
            + 0.10 * (vnoise(vec2(cos(ang), sin(ang)) * 2.6 + PLAY * 7.0) - 0.5);
  float holeK = smoothstep(0.0, 0.02, p_hole);
  float bound = p_hole * (1.0 + p_jag * wob);
  float dHole = mix(1.0, r - bound, holeK);

  // Chipped square plaster panel.
  vec2 a = abs(uv) - vec2(0.935);
  float chip = 0.04 * (vnoise(uv * 7.0 + PLAY * 5.0) - 0.5);
  float dPanel = max(a.x, a.y) + chip;

  // Staggered brick courses inside the hole.
  vec2 q = uv * p_rows * vec2(0.25, 0.5) + vec2(0.31, 0.37);
  q.x += 0.5 * mod(floor(q.y), 2.0);
  vec2 cell = floor(q);
  vec2 f = fract(q);
  float grit = hash21(cell + floor(PLAY * 61.0));
  float joint = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
  float mortar = 1.0 - smoothstep(0.045, 0.085, joint);
  float bevel = smoothstep(0.70, 0.95, f.y);
  vec3 brick = mix(c2, c1, 0.12 + 0.16 * grit);
  brick *= 0.84 + 0.14 * grit + 0.10 * bevel;
  vec3 mortarCol = mix(c2, c0, 0.5) * (0.82 + 0.10 * grit);
  vec3 brickCol = mix(brick, mortarCol, mortar * 0.92);
  float shade = 1.0 - smoothstep(-0.09, 0.0, dHole);
  brickCol *= 1.0 - 0.45 * shade * holeK;

  // Plaster face: lit from the upper left, darker trowelled patches toward the lower right, fine speckle.
  float trowel = fbm(uv * 3.2 + PLAY * 9.0);
  float spec = hash21(floor(uv * 46.0) + PLAY * 17.0);
  float form = smoothstep(-0.7, 0.9, 0.55 * uv.x + 0.8 * uv.y);
  float mixS = 0.66 * smoothstep(0.26, 0.72, 0.58 * trowel + 0.42 * form);
  vec3 plaster = mix(c0, c1, mixS);
  plaster *= 0.93 + 0.12 * trowel + 0.08 * spec;
  float rim = (1.0 - smoothstep(0.0, 0.065, dHole)) * step(0.0, dHole) * holeK;
  plaster = mix(plaster, c2, 0.5 * rim);
  float aa = fwidth(dHole) * 0.75 + 0.003;
  float crease = (1.0 - smoothstep(0.014 - aa, 0.014 + aa, abs(dHole))) * holeK;
  vec3 face = mix(inked(plaster, dPanel), mix(c0, c1, 0.5) * 0.18, crease * 0.85);
  vec3 col = mix(face, brickCol, 1.0 - smoothstep(-aa, aa, dHole));
  return vec4(col, fill(dPanel));
}`,
});

export const plasterCracks = defineShape({
  name: 'plaster-cracks',
  about: 'Fracture lines spreading outward from the edge of a struck plaster hole.',
  params: { hole: 0.4, jag: 0.85, count: 8, reach: 0.46, grow: 1, thick: 0.034 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_grow <= 0.001 || p_thick <= 0.0001) return vec4(0.0);
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float wob = 0.10 * sin(ang * 5.0 + SEED * 6.2831 + 1.3)
            + 0.065 * sin(ang * 9.0 - SEED * 4.0 + 0.7)
            + 0.06 * (abs(fract(ang / 6.2831853 * 7.0 + SEED * 2.0) - 0.5) * 2.0 - 0.5)
            + 0.10 * (vnoise(vec2(cos(ang), sin(ang)) * 2.6 + PLAY * 7.0) - 0.5);
  float bound = p_hole * (1.0 + p_jag * wob);
  float dHole = r - bound;

  float n = max(1.0, floor(p_count + 0.5));
  float sector = ang / 6.2831853 * n + floor(SEED * 23.0);
  float idx = floor(sector);
  float local = fract(sector) - 0.5;
  float h = hash21(vec2(idx, floor(SEED * 41.0)));
  float h2 = hash21(vec2(idx + 7.0, floor(PLAY * 53.0)));
  float len = p_reach * (0.55 + 0.45 * h) * p_grow;
  float t = clamp(dHole / max(len, 1e-3), 0.0, 1.0);
  float offRad = p_jag * 0.11 * (vnoise(vec2(t * 5.0 + h * 17.0, idx * 3.7 + PLAY * 11.0)) - 0.5);
  float arc = abs(local - offRad / 6.2831853 * n) / n * 6.2831853 * max(r, 0.08);
  float thick = p_thick * (0.4 + 0.6 * h2) * (1.0 - 0.8 * t) * p_grow;
  float dCrack = max(arc - thick, max(-dHole, dHole - len));
  vec3 col = mix(c0 * 0.40, c1 * 0.55, 0.24);
  return vec4(col, fillw(dCrack, 0.06));
}`,
});

export const sledgeHammer = defineShape({
  name: 'sledge-hammer',
  about: 'A sledgehammer with a wooden handle and a steel head, head pointing along +x.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float dHandle = max(abs(uv.y) - 0.115, max(-0.98 - uv.x, uv.x - 0.48));
  vec2 hq = abs(uv - vec2(0.62, 0.0)) - vec2(0.27, 0.66);
  float dHead = length(max(hq, 0.0)) + min(max(hq.x, hq.y), 0.0) - 0.04;
  float d = min(dHandle, dHead);
  float onHandle = step(dHandle, dHead);

  float grain = 0.5 + 0.5 * sin(uv.y * 90.0 + 3.0 * vnoise(vec2(uv.x * 4.0, uv.y * 18.0) + PLAY * 5.0));
  vec3 wood = mix(c0, c0 * 0.66, 0.35 * grain) * (0.94 + 0.16 * (1.0 - smoothstep(-0.115, 0.115, uv.y)));

  float lit = smoothstep(-0.5, 0.5, 0.25 * uv.x - uv.y);
  vec3 steel = mix(c1, c2, 0.14 + 0.26 * lit);
  float glint = 1.0 - smoothstep(0.0, 0.07, abs(uv.y - 0.42));
  steel = mix(steel, c2, 0.55 * glint * smoothstep(0.40, 0.52, uv.x));
  float collar = smoothstep(0.42, 0.46, uv.x) * (1.0 - smoothstep(0.48, 0.52, uv.x))
               * (1.0 - smoothstep(0.10, 0.14, abs(uv.y)));
  steel = mix(steel, wood * 0.55, 0.6 * collar);

  vec3 col = mix(steel, wood, onHandle);
  return vec4(inked(col, d), fill(d));
}`,
});
