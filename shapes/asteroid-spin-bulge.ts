import { defineShape } from '../core/define.ts';

/**
 * A spinning, lumpy asteroid that flattens at the poles and swells at the equator as its spin builds.
 * Painted with c0 (lit stone), c1 (shadowed stone and crater bowls) and c2 (rim light, crater lips and equatorial heat).
 * Craters are mapped on the body sphere in longitude and latitude, so they foreshorten at the limb and travel across
 * the face as `turn` advances; as `bulge` grows they stretch along the equator.
 */
export const spinRock = defineShape({
  name: 'asteroid-spin-rock',
  about: 'A lumpy spinning asteroid that bulges at its equator, with lat-long craters that turn across its face.',
  params: { bulge: 0, turn: 0, roll: 0.3, seed: 0.5, craters: 24, heat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float b = clamp(p_bulge, 0.0, 1.0);
  float ax = 0.62 + 0.16 * b;
  float ay = 0.64 - 0.26 * b;
  float R = length(uv);
  float ang = atan(uv.y, uv.x);
  // Lumpy irregular outline that stays smooth in every theme.
  float lump = 1.0 + 0.050 * sin(ang * 3.0 + p_seed * 6.2831853)
                   + 0.030 * sin(ang * 5.0 - p_seed * 9.1 + 0.7)
                   + 0.018 * sin(ang * 8.0 + p_seed * 3.7);
  vec2 ea = vec2(ax, ay) * lump;
  float edgeScale = length(ea * vec2(cos(ang), sin(ang)));
  float d = R - edgeScale;
  if (d > 0.04) return vec4(0.0);
  vec2 q = uv / ea;
  float r = length(q);
  float z = sqrt(max(0.0, 1.0 - r * r));
  // Tilt the spin axis in the view plane, then turn the body about its own vertical axis.
  vec2 rp = rot2(p_roll) * q;
  vec3 P = vec3(rp, z);
  float cs = cos(p_turn), sn = sin(p_turn);
  vec3 B = vec3(cs * P.x - sn * P.z, P.y, sn * P.x + cs * P.z);
  float lon = atan(B.x, B.z);
  float lat = asin(clamp(B.y, -1.0, 1.0));
  float seam = 1.0 - smoothstep(2.72, 3.10, abs(lon));
  float nLon = max(3.0, floor(p_craters * 0.52));
  float nLat = max(2.0, floor(p_craters * 0.36));
  vec2 g = vec2((lon / 6.2831853 + 0.5) * nLon + p_seed * 13.0,
                (lat / 3.14159265 + 0.5) * nLat + p_seed * 7.0);
  vec2 cell = floor(g);
  vec2 jo = vec2(hash21(cell + 3.1), hash21(cell + 9.4)) - 0.5;
  vec2 local = fract(g) - 0.5 - jo * 0.45;
  local.x *= cos(lat) * mix(1.15, 0.70, b);
  float h = hash21(cell + 17.3);
  float rad = 0.16 + 0.17 * h;
  float cr = length(local) / rad;
  float present = step(0.22, h) * seam;
  float bowl = (1.0 - smoothstep(0.55, 0.92, cr)) * present;
  float lip = (1.0 - smoothstep(0.0, 0.22, abs(cr - 0.94))) * present * step(0.38, h);
  vec2 ldir = local / max(length(local), 1e-4);
  float side = dot(ldir, vec2(-0.58, 0.62)) + 0.28 * (1.0 - b);
  float shade = bowl * (0.32 + 0.46 * (1.0 - smoothstep(-0.55, 0.35, side)));
  float bright = lip * (0.22 + 0.62 * smoothstep(-0.15, 0.65, side));
  vec3 N = normalize(vec3(q.x / ax, q.y / ay, max(z, 0.02)));
  float sun = dot(N, normalize(vec3(-0.52, 0.60, 0.61)));
  float mott = vnoise(B.xy * 3.4 + vec2(B.z * 2.1, p_seed * 19.0));
  float mott2 = vnoise(B.yz * 9.0 + vec2(p_seed * 7.0, B.x * 5.0));
  float day = smoothstep(-0.12, 0.62, sun + 0.16 * (mott - 0.5));
  vec3 col = mix(c1, c0, day);
  col *= 0.76 + 0.36 * mott + 0.14 * mott2;
  col = mix(col, c1, clamp(shade, 0.0, 0.85) * 0.86);
  col = mix(col, c2, clamp(bright, 0.0, 0.9));
  float fres = pow(1.0 - z, 3.0) * smoothstep(-0.3, 0.6, sun);
  float ey = q.y / max(0.10 + 0.16 * b, 0.08);
  float equ = exp(-ey * ey);
  float hot = clamp(p_heat, 0.0, 1.0);
  col = mix(col, c2, clamp(fres * (0.38 + 0.32 * hot) + equ * hot * 0.36, 0.0, 0.88));
  return vec4(inked(col, d), fillw(d, 0.6));
}`,
});

/**
 * The equatorial belt around the asteroid: a tilted ring of glowing dust and streaks that rides the swelling equator.
 * c0 is the hot centre of the band, c1 its edges and c2 the travelling streaks.
 */
export const spinBelt = defineShape({
  name: 'asteroid-spin-belt',
  about: 'A tilted elliptical belt of dust and streaks around an equator, its dashes travelling as it spins.',
  params: { rx: 0.84, ry: 0.27, width: 0.12, turn: 0, seed: 0.5, flare: 0.6, ax: 0.62, ay: 0.64 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 axes = vec2(max(p_rx, 0.05), max(p_ry, 0.03));
  vec2 e = uv / axes;
  float er = length(e);
  vec2 grad = uv / (axes * axes) / max(er, 1e-3);
  float d = abs(er - 1.0) / max(length(grad), 1e-3) - p_width * 0.5;
  if (d > 0.3) return vec4(0.0);
  float halfW = max(p_width * 0.5, 1e-4);
  float t = clamp(-d / halfW, 0.0, 1.0);
  float theta = atan(e.y, e.x);
  float dash = 0.52 + 0.26 * sin(theta * 7.0 + p_turn + p_seed * 6.2831853)
                    + 0.22 * sin(theta * 13.0 + p_turn * 1.0 + 1.9 + p_seed * 4.0);
  float nearSide = 0.62 + 0.38 * (1.0 - smoothstep(-0.45, 0.45, e.y * 0.4));
  vec3 col = mix(c1, c0, smoothstep(0.0, 0.85, t));
  col = mix(col, c2, clamp(dash, 0.0, 1.0) * smoothstep(0.22, 0.9, t) * 0.75);
  col *= nearSide;
  float soft = EDGE * 0.55 * clamp(p_flare, 0.0, 1.5);
  float a = max(fill(d), soft * halo(max(d, 0.0), halfW * 2.4 + 0.04) * (0.4 + 0.6 * t));
  // The upper (far) arc passes behind the rock: hide it where it overlaps the rock's ellipse. The lower (near) arc
  // and the flanks beyond the silhouette stay in front.
  float rk = length(uv / (vec2(max(p_ax, 0.05), max(p_ay, 0.05)) * 1.05));
  a *= mix(1.0, fillw(1.0 - rk, 0.35), step(0.0, uv.y));
  float inkD = d * max(1.0, 0.12 / max(p_width, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});
