// Custom shapes for shadow.square-dent-shift: a square dent pressed into a floor panel,
// the cast shadow it throws on the surrounding ground, and the small glint on its lit rim.
import { defineShape } from '../core/define.ts';

/**
 * A square panel with a square recess pressed into it: raised outer slab, beveled rim, sloping inner walls and a
 * recessed floor. A virtual light at azimuth `light` slides a soft cast shadow of the rim across the floor, lights
 * the far wall and shades the near one. c0 is the lit surface, c1 the shade, c2 the hot rim and lit-wall accent.
 */
export const squareDent = defineShape({
  name: 'square-dent',
  about: 'A square dent pressed into a panel with beveled rim, sloping walls and a cast shadow that slides across the floor.',
  params: {
    size: 0.82,
    lip: 0.18,
    wall: 0.20,
    depth: 0.62,
    light: 0,
    cast: 0.55,
    feather: 0.5,
    shine: 0.72,
  },
  glsl: `vec4 shape(vec2 uv) {
  float sOut = max(p_size, 0.12);
  float lip = max(p_lip, 0.02);
  float wall = max(p_wall, 0.03);
  float sLip = sOut - lip;
  float sFloor = max(0.04, sLip - wall);
  vec2 q = uv;
  float ax = abs(q.x);
  float ay = abs(q.y);
  float t = max(ax, ay);
  // Outward side normal of the square, rounded through the corners.
  vec2 n = vec2(sign(q.x) * pow(ax, 6.0), sign(q.y) * pow(ay, 6.0)) + vec2(1e-4);
  n = n / max(length(n), 1e-4);
  vec2 L = vec2(cos(p_light), sin(p_light));
  float ndl = dot(n, L);
  // 1 on the side away from the light (the lit wall face), 0 on the side facing it (in shade).
  float far = clamp(0.5 - 0.5 * ndl, 0.0, 1.0);
  float soft = mix(0.007, 0.012 + 0.085 * p_feather, smoothstep(0.10, 0.30, EDGE));
  soft = max(soft, PIXEL * 0.8);
  float depthK = clamp(p_depth, 0.0, 1.0);

  vec3 deep = c1 * (0.40 + 0.14 * depthK);
  vec3 midShade = mix(c1, c0, 0.16) * (0.58 + 0.16 * depthK);
  vec3 lit = mix(c0, c1, 0.18);
  vec3 sideFace = mix(c0, c1, 0.20);
  vec3 litFace = mix(c0, c2, 0.55 + 0.35 * p_shine);
  // Discrete side lighting: only corners blend, so flat styles stay clean.
  float litSide = smoothstep(0.55, 0.70, far);
  float darkSide = 1.0 - smoothstep(0.30, 0.45, far);
  // Diagonal corner creases where two walls meet.
  float corner = smoothstep(0.80, 0.995, min(ax, ay) / max(t, 1e-3));

  // Flat slab top around the pit.
  vec3 col = mix(lit, midShade, 0.20);
  col *= mix(1.0, 0.84, smoothstep(sOut - 0.09, sOut, t));

  // Raised lip bevel just outside the pit mouth, with a margin of flat panel around it.
  float bevelW = max(lip * 0.62, 0.03);
  float rimIn = smoothstep(sOut - lip - soft, sOut - lip + soft, t);
  float bevel = rimIn * (1.0 - smoothstep(sLip + bevelW, sLip + bevelW + soft, t));
  vec3 bevelCol = mix(sideFace, litFace, litSide);
  bevelCol = mix(bevelCol, deep, darkSide * 0.9);
  bevelCol *= mix(0.84, 1.0, smoothstep(sLip, sLip + bevelW, t));
  col = mix(col, bevelCol, bevel);

  // Sloping inner walls, with darker corner creases.
  float wallBand = smoothstep(sFloor - soft, sFloor + soft, t) * (1.0 - smoothstep(sLip - soft, sLip + soft, t));
  float wallT = clamp((t - sFloor) / max(wall, 1e-3), 0.0, 1.0);
  vec3 wallCol = mix(sideFace, litFace, litSide);
  wallCol = mix(wallCol, deep, darkSide * 0.92);
  wallCol *= mix(0.66, 1.0, wallT);
  wallCol *= mix(1.0, 0.62, corner);
  col = mix(col, wallCol, wallBand);

  // Recessed floor, with the cast shadow of the rim sliding across it.
  float floorMask = 1.0 - smoothstep(sFloor - soft, sFloor + soft, t);
  vec3 floorCol = mix(lit, midShade, 0.10);
  floorCol *= 1.0 - 0.24 * smoothstep(sFloor - 0.14, sFloor, t);
  float floorCorner = corner * smoothstep(sFloor - 0.30, sFloor, t);
  floorCol *= mix(1.0, 0.80, floorCorner * 0.8);
  float disp = min((0.30 + 1.05 * p_cast) * (0.62 + 0.38 * depthK), sLip + sFloor - 0.08);
  vec2 pL = q + L * disp;
  float shD = max(abs(pL.x), abs(pL.y)) - sLip;
  float sh = smoothstep(-soft * 1.3, soft * 1.3, shD);
  floorCol = mix(floorCol, deep * 0.82, sh);
  col = mix(col, floorCol, floorMask);

  // Crisp crease lines at the pit mouth and the wall foot.
  float lineW = 0.012 + 0.05 * p_feather * (0.30 + 0.70 * smoothstep(0.10, 0.30, EDGE));
  float mouthLine = 1.0 - smoothstep(0.0, lineW, abs(t - sLip));
  float footLine = 1.0 - smoothstep(0.0, lineW, abs(t - sFloor));
  col = mix(col, deep * 0.45, clamp(mouthLine * 0.72 + footLine * 0.55, 0.0, 1.0));

  float d = t - sOut;
  return vec4(inked(col, d), fill(d));
}`,
});

/**
 * The soft cast shadow the dented panel throws on the surrounding floor. A dark square silhouette slid by dx/dy,
 * feathered in soft styles and crisp in flat ones. c0 is the lit role, c1 the shade role.
 */
export const squareDentShadow = defineShape({
  name: 'square-dent-shadow',
  about: 'A soft square cast shadow that slides across the ground behind a square dented panel.',
  params: {
    size: 0.60,
    dx: 0,
    dy: 0,
    soft: 0.5,
    dark: 0.7,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(p_dx, p_dy);
  float t = max(abs(q.x), abs(q.y));
  float d = t - p_size;
  float solid = 1.0 - smoothstep(0.12, 0.30, EDGE);
  float edge = max(0.012 + 0.13 * p_soft, PIXEL * 0.9);
  float softA = 1.0 - smoothstep(-edge, edge, d);
  float hardA = fill(d);
  float a = mix(softA, hardA, solid);
  vec3 col = mix(c1, c0, 0.16) * mix(0.72, 0.26, clamp(p_dark, 0.0, 1.0));
  col *= mix(0.76, 1.0, smoothstep(0.0, 0.24, d));
  return vec4(col, a);
}`,
});

/**
 * A small bright diamond glint that slides along the lit edge of the square rim. c0 is the hot centre, c1 the tinted
 * edge; it has a soft halo only where the theme is soft.
 */
export const dentGlint = defineShape({
  name: 'dent-glint',
  about: 'A small bright diamond glint with a soft halo, used to mark the lit edge of a rim.',
  params: {
    size: 0.44,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float d = (q.x + q.y) * 0.7071 - p_size;
  float a = max(fill(d), EDGE * 0.7 * halo(max(d, 0.0), 0.22));
  vec3 col = mix(c1, c0, smoothstep(-p_size, 0.0, d));
  return vec4(col, a);
}`,
});
