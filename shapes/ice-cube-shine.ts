import { defineShape } from '../core/define.ts';

// Orthographic view of one ice cube: a diamond cap over two shaded walls that meet
// along the front ridge. Shared by the body, the travelling reflection and its stars.
const cube = `
  float w = 0.76;
  float mid = 0.42;
  float h = 0.78;
  float slope = p_pitch / w;
  float centerY = mid - p_pitch;
  float topY = mid + p_pitch;
  float botY = centerY - h;
  float norm = inversesqrt(1.0 + slope * slope);
  float ax = abs(uv.x);
  float hull = max(max(ax - w, (uv.y - topY + slope * ax) * norm), (botY + slope * ax - uv.y) * norm);
  float cap = (centerY + slope * ax - uv.y) * norm;
  float edge = min(min(-hull, abs(cap)), ax + (uv.y > centerY ? 4.0 : 0.0));
`;

export const iceCube = defineShape({
  name: 'ice-cube',
  about: 'A faceted ice cube: bright diamond cap, two shaded walls, frosted bevels and inner frost veins.',
  params: { pitch: 0.34, bevel: 0.07, crackle: 0.5 },
  glsl: `vec4 shape(vec2 uv) {${cube}
  vec3 top = mix(c0, c2, 0.46 + 0.14 * uv.y / max(topY, 0.2));
  vec3 left = mix(c1, c0, 0.2);
  vec3 right = mix(c1, c2, 0.42);
  vec3 face = cap < 0.0 ? top : (uv.x < 0.0 ? left : right);
  float facet = step(0.5, fract((uv.x < 0.0 ? -uv.x : uv.x) * 2.1 + uv.y * 1.6 + 0.3 + PLAY));
  face = mix(face, face * 1.16 + c0 * 0.05, 0.4 * facet);
  float vx = uv.x * 3.1 + uv.y * 1.7 + 0.8 * PLAY + 0.2 * sin(uv.y * 4.1 + PLAY * 6.0);
  float vy = uv.y * 3.6 - uv.x * 1.3 + 0.9 * fract(PLAY * 7.3) + 0.24 * sin(uv.x * 5.0 + PLAY * 4.0);
  float vein = max(
    fillw(abs(fract(vx) - 0.5) - 0.028, 0.045),
    fillw(abs(fract(vy) - 0.5) - 0.022, 0.04) * (0.4 + 0.6 * step(0.5, fract(PLAY * 3.7 + uv.y * 2.0)))
  );
  vein *= fillw(edge - p_bevel, 0.08);
  face = mix(face, mix(c2, c0, 0.5), 0.55 * p_crackle * vein);
  float rim = 1.0 - smoothstep(p_bevel * 0.3, p_bevel, edge);
  face = mix(face, mix(c0, c2, 0.35 + 0.3 * fract(PLAY * 5.1)), 0.8 * rim);
  float frost = fillw(edge - p_bevel * 2.4, 0.12);
  face = mix(face, c0, 0.22 * frost * (0.5 + 0.5 * PLAY));
  return vec4(inked(face, hull), fillw(hull, 0.18));
}`,
});

export const cubeShine = defineShape({
  name: 'cube-shine',
  about: 'A band of reflected light that travels around the cube edges, sheathing the faces and edges it passes.',
  params: { pitch: 0.34, bevel: 0.07, focus: 0.55, sweep: 0 },
  glsl: `vec4 shape(vec2 uv) {${cube}
  float ang = atan(uv.y, uv.x);
  float target = -1.5707963 + 6.2831853 * p_sweep;
  float delta = abs(atan(sin(ang - target), cos(ang - target)));
  float band = 1.0 - smoothstep(0.0, max(0.05, p_focus), delta);
  float hot = band * band * band;
  float soft = band * band;
  vec2 rd = vec2(cos(target), sin(target));
  float tSide = w / max(abs(rd.x), 0.001);
  float topDen = rd.y + slope * abs(rd.x);
  float tTop = topDen > 0.001 ? topY / topDen : 99.0;
  float botDen = rd.y - slope * abs(rd.x);
  float tBot = botDen < -0.001 ? botY / botDen : 99.0;
  vec2 hit = rd * min(tSide, min(tTop, tBot));
  float line = fillw(abs(edge - p_bevel * 0.42) - p_bevel * 0.34, 0.05);
  float rimGlow = halo(edge, 0.2) * fillw(hull, 0.1);
  float across = uv.x * -rd.y + uv.y * rd.x;
  float streak = fillw(abs(across - 0.1) - 0.028, 0.05) * hot * fillw(hull, 0.1);
  float body = fillw(hull, 0.14);
  float sparkD = length(uv - hit);
  float spark = max(fillw(sparkD - 0.075, 0.06), EDGE * 0.7 * halo(sparkD, 0.34));
  float alpha = max(line * (0.16 + 1.1 * soft), max(rimGlow * hot * 0.95, streak * 0.9));
  alpha *= body;
  float lead = fillw(abs(edge - p_bevel * 0.42) - p_bevel * 0.18, 0.04) * hot * body;
  alpha = max(max(alpha, lead), 0.3 * hot * body);
  alpha = max(alpha, spark * (0.75 + 0.25 * hot));
  vec3 tint = mix(c0, c1, clamp(hot * 1.1 + spark * 1.2 + lead, 0.0, 1.0));
  return vec4(tint, clamp(alpha, 0.0, 1.0));
}`,
});

export const cubeGlint = defineShape({
  name: 'cube-glint',
  about: 'A star reflection with one long horizontal streak, a shorter upright ray, diagonal tips and a hot diamond core.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float r = length(uv);
  float rayH = max(q.y - max(0.028, 0.4 * PIXEL) * max(0.0, 1.0 - r / 0.98), q.x - 0.98);
  float rayV = max(q.x - max(0.024, 0.36 * PIXEL) * max(0.0, 1.0 - r / 0.74), q.y - 0.74);
  float diagonal = 0.7071 * abs(q.x - q.y) - 0.085 * max(0.0, 1.0 - r / 0.46);
  float diamond = (q.x + q.y) * 0.7071 - 0.17;
  float d = min(min(rayH, rayV), min(max(diagonal, r - 0.46), diamond));
  vec3 tint = mix(c1, c0, smoothstep(0.08, 0.55, r));
  return vec4(tint, max(fillw(d, 0.14), EDGE * 0.55 * halo(r, 0.7)));
}`,
});
