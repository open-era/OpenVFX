import { defineShape } from '../core/define.ts';

/**
 * A lit planet sphere drawn as the projection of a rotating globe: glowing molten lava and crust plates while `form`
 * is low, cooling into shaded seas, continents and polar caps as `form` rises to 1. `turn` rotates the surface about
 * the vertical axis, `heat` drives the molten glow and `atmo` the rim glow and outer halo.
 */
export const planetGlobe = defineShape({
  name: 'planet-globe',
  about: 'A lit planet sphere: molten lava veins at form 0, cooling into seas, continents and polar caps by form 1.',
  params: { radius: 0.58, form: 0, heat: 1, turn: 0, detail: 1, atmo: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float rad = max(p_radius, 0.05);
  vec2 q = uv / rad;
  float rr = length(q);
  float d = (rr - 1.0) * rad;
  float zz = sqrt(max(0.0, 1.0 - rr * rr));
  vec3 n = vec3(q.x, q.y, zz);
  float cs = cos(p_turn), sn = sin(p_turn);
  vec3 w = vec3(n.x * cs - n.z * sn, n.y, n.x * sn + n.z * cs);
  // Continents and cloud belts wrapped on the turning sphere.
  float cont = fbm(w.xz * (1.5 * p_detail) + vec2(w.y * 2.1, 5.3));
  float belt = 0.5 + 0.5 * sin(w.y * 6.5 + (cont - 0.5) * 4.0);
  float land = smoothstep(0.42, 0.6, 0.68 * cont + 0.32 * belt);
  float ridge = fbm(w.xy * (2.8 * p_detail) + w.z * 1.7 + 13.1);
  float vein = pow(clamp(1.0 - abs(ridge * 2.0 - 1.0), 0.0, 1.0), 5.0);
  // Key light fixed to the viewer, upper left.
  vec3 lgt = normalize(vec3(-0.46, 0.56, 0.69));
  float lit = clamp(dot(n, lgt) * 1.06 + 0.07, 0.0, 1.0);
  float shade = 0.22 + 0.78 * lit;
  // Solid stage: continents c0 over seas c1, bright polar caps and a warm inner limb toward c2.
  vec3 solid = mix(c1, c0, land) * shade;
  float cap = smoothstep(0.7, 0.9, abs(w.y));
  solid = mix(solid, mix(c0, c2, 0.4) * (0.7 + 0.3 * lit), 0.6 * cap);
  // Molten stage: a hot c0 body burning toward c2, under cooling crust plates c1, cracked with bright veins.
  float crust = smoothstep(0.22, 0.7, p_form * 1.5 + (cont - 0.5) * 1.2 - 0.1);
  vec3 lava = mix(c1 * 0.78, mix(c0, c2, 0.16 + 0.16 * p_heat), clamp(0.22 + 0.78 * lit, 0.0, 1.0));
  lava = mix(lava, mix(c0, c1, 0.4) * (0.55 + 0.45 * lit), 0.6 * crust);
  lava += c2 * vein * (0.3 + 0.5 * p_heat) * (0.3 + 0.7 * lit);
  float melt = clamp(1.0 - p_form, 0.0, 1.0);
  vec3 rgb = mix(solid, lava, melt);
  // Atmosphere: inner limb glow that widens with atmo, and a soft halo outside the limb in soft themes.
  float limb = smoothstep(0.72, 1.0, rr) * (0.25 + 0.65 * p_atmo);
  rgb = mix(rgb, mix(rgb, c2, 0.55), limb * (0.35 + 0.65 * melt));
  float haloW = rad * (0.08 + 0.34 * p_atmo);
  float a = max(fill(d), EDGE * 0.7 * halo(max(d, 0.0), haloW));
  return vec4(inked(rgb, d), a);
}`,
});

/**
 * A turning ring of lit gas and dust around a forming world: dim c2 wisps, c1 highlights where the folds are dense,
 * and c0 only in the hottest inner crests. `hole` cuts the clear middle the planet occupies, `torn` opens gaps and
 * breaks the veil into sparse wisps until it is gone, and `swirl` turns it. Crisp solid art in flat themes, soft
 * see-through haze in soft ones.
 */
export const natalVeil = defineShape({
  name: 'natal-veil',
  about: 'A swirling gas veil around a forming world: torn 0 is whole, torn 1 breaks it into sparse wisps.',
  params: { swirl: 0, torn: 0, relief: 1, hole: 0.06 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  vec2 q = vec2(cos(ang + r * 2.0 + p_swirl), sin(ang + r * 2.0 + p_swirl));
  float n = fbm(q * 1.3 + vec2(r * 1.6, 4.7));
  float fine = vnoise(q * 3.5 + vec2(2.3, -r * 2.6) + p_swirl);
  float dens = clamp(0.55 * n + 0.45 * fine + (p_relief - 1.0) * (n - 0.5), 0.0, 1.0);
  float edgeR = mix(0.9, 0.72, p_torn) * (0.58 + 0.46 * dens);
  float hole = max(0.0, p_hole - 0.06 * p_torn);
  float d = max(r - edgeR, hole - r);
  float fieldD = dens + (0.3 - 0.45 * p_torn) * (0.55 - r) * 0.7;
  float cut = mix(0.2, 0.68, p_torn * p_torn);
  float cover = EDGE > 0.2 ? smoothstep(cut, cut + 0.14, fieldD) : step(cut, fieldD);
  float a = fillw(d, 0.85) * cover;
  if (EDGE > 0.2) a *= mix(1.0, 0.55, p_torn);
  float hot = clamp((0.78 - r) * 0.8 + (dens - 0.45) * 1.1, 0.0, 1.0);
  vec3 rgb = mix(c2 * 0.86, c1, smoothstep(0.45, 0.95, dens) * 0.7);
  rgb = mix(rgb, c0, smoothstep(0.68, 0.95, hot) * (0.8 - 0.5 * p_torn));
  return vec4(inked(rgb, d), clamp(a, 0.0, 1.0));
}`,
});
