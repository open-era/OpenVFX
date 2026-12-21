import { defineShape } from '../core/define.ts';

// A cake tier seen slightly from above: a solid cylinder wall, a wide top face and piped
// icing that drapes over the rim. The geometry is given in effect units so the effect can
// project a stack of tiers posed in 3D world space (right, up, away) onto its quads.
export const cakeTier = defineShape({
  name: 'cake-tier',
  about: 'A frosted cake tier cylinder with piped trim, a scalloped border and draping icing.',
  params: { r: 0.8, h: 0.34, open: 0.5, frost: 0.42, twist: 0, lobes: 3.4, gloss: -0.36 },
  glsl: `vec4 shape(vec2 uv) {
  float sx = max(SIZE.x, 1e-4);
  float sy = max(SIZE.y, 1e-4);
  float rx = max(p_r / sx, 1e-3);
  float ry = max(p_r * clamp(p_open, 0.05, 0.85) / sy, 1e-3);
  float hh = 0.5 * p_h / sy;
  float nx = clamp(uv.x / rx, -1.0, 1.0);
  float arc = ry * sqrt(max(0.0, 1.0 - nx * nx));
  float sideD = max(abs(uv.x) - rx, max(-(uv.y + hh + arc), uv.y - (hh - arc)));
  vec2 ec = vec2(uv.x / rx, (uv.y - hh) / ry);
  float topD = (length(ec) - 1.0) * min(rx, ry) * 0.9;
  float body = min(sideD, topD);

  float vy = 2.0 * hh;
  float v = clamp((uv.y + hh + arc) / max(vy, 1e-3), 0.0, 1.0);
  float theta = asin(clamp(uv.x / rx, -1.0, 1.0)) + p_twist;
  float zf = sqrt(max(0.0, 1.0 - nx * nx));
  float lit = clamp(0.40 + 0.56 * zf - 0.34 * nx + 0.12 * (v - 0.5), 0.0, 1.0);

  // sponge wall, shaded from secondary on the shadow side to primary in the light
  vec3 wall = mix(c1, c0, smoothstep(0.08, 0.94, lit));
  wall = mix(wall, c1, 0.30 * (1.0 - smoothstep(0.0, 0.18, v)));
  float stripe = (abs(v - 0.54) - 0.024) * vy;
  wall = mix(wall, mix(c1, c0, 0.40), fillw(stripe, 0.14) * 0.7);

  // scalloped piped border around the foot
  float scallop = 0.24 + 0.085 * abs(sin(theta * p_lobes));
  float border = fillw((v - scallop) * vy, 0.26);
  vec3 trim = mix(c1, mix(c1, c0, 0.60), smoothstep(0.15, 0.95, lit));
  wall = mix(wall, trim, border);

  // icing draped down the wall in rounded lobes
  float bump = pow(0.5 + 0.5 * cos(theta * p_lobes * 0.85 + 0.9), 1.4);
  float dripV = clamp(p_frost, 0.0, 0.85) * (0.30 + 0.70 * bump);
  float icing = fillw(((1.0 - dripV) - v) * vy, 0.30);
  vec3 iceCol = mix(mix(c2, c1, 0.28), c2, smoothstep(0.12, 0.96, lit));
  float sheen = pow(zf, 5.0) * smoothstep(0.42, 0.86, v) * (1.0 - smoothstep(0.0, 0.55, abs(nx - p_gloss)));
  iceCol = mix(iceCol, mix(c2, c0, 0.68), 0.55 * sheen);
  float crease = abs(v - (1.0 - dripV) + 0.025) * vy - 0.016;
  wall = mix(wall, mix(c2, c1, 0.85), fillw(crease, 0.14) * 0.65 * (1.0 - icing));
  wall = mix(wall, iceCol, icing);

  // top face: frosting with piped rings, a centre dollop and a gloss
  float rho = length(ec);
  vec3 top = mix(c2, c0, 0.16 * (0.55 - 0.45 * ec.x));
  top = mix(top, c1, 0.28 * smoothstep(0.85, 1.0, rho));
  float ring1 = abs(rho - 0.78) - 0.075;
  top = mix(top, mix(c1, c0, 0.20), fillw(ring1, 0.22) * 0.9);
  float ring2 = abs(rho - 0.48) - 0.05;
  top = mix(top, mix(c1, c2, 0.22), fillw(ring2, 0.20) * 0.85);
  top = mix(top, mix(c2, c0, 0.42), fillw(rho - 0.22, 0.18));
  float glint = length(vec2((ec.x + 0.38) / 0.32, (ec.y - 0.44) / 0.19)) - 1.0;
  top = mix(top, mix(c2, c0, 0.62), fillw(glint, 0.16) * 0.5);

  vec3 col = mix(wall, top, fillw(topD, 0.9));
  col = inked(col, body);
  return vec4(col, fill(body));
}`,
});

// The cake board: a scalloped doily disc under the stack, drawn on a ground layer.
export const cakeBoard = defineShape({
  name: 'cake-board',
  about: 'A round scalloped cake board with a piped rim and a pale centre.',
  params: { lobes: 18, radius: 0.9 },
  glsl: `vec4 shape(vec2 uv) {
  float ang = atan(uv.y, uv.x);
  float r = length(uv);
  float edge = p_radius * (0.90 + 0.10 * cos(ang * p_lobes));
  float d = r - edge;
  float well = r - edge * 0.80;
  vec3 col = mix(c0, c1, smoothstep(0.0, edge, r) * 0.62);
  col = mix(col, c2, fillw(well, 0.25) * 0.55);
  float rim = abs(r - edge * 0.90) - 0.035;
  col = mix(col, mix(c2, c0, 0.25), fillw(rim, 0.20));
  col = inked(col, d);
  return vec4(col, fillw(d, 0.75));
}`,
});

// A small candle flame: a rounded base tapering to a flickering tip with a hot core.
export const cakeFlame = defineShape({
  name: 'cake-flame',
  about: 'A small candle flame with a bright core and a swaying tip.',
  params: { sway: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y;
  float hN = clamp((y + 0.10) / 0.92, 0.0, 1.0);
  float x = uv.x - p_sway * hN * hN;
  float w = 0.44 * pow(max(0.0, 1.0 - hN), 1.15) + 0.03;
  float tipD = max(abs(x - p_sway * 0.35 * hN * hN) - w, max(-(y + 0.10), y - 0.85));
  vec2 bc = vec2(x / 0.44, (y + 0.05) / 0.42);
  float ballD = (length(bc) - 1.0) * 0.42;
  float d = min(tipD, ballD);
  vec3 col = mix(c1, mix(c1, c0, 0.42), smoothstep(0.32, 0.95, y));
  float coreD = max(abs(x) - w * 0.48, max(-(y - 0.02), y - 0.46));
  col = mix(col, c0, fillw(coreD, 0.35));
  col = mix(col, c2, 0.25 * fillw(-(y + 0.24) * 1.2, 0.20));
  col = inked(col, d);
  return vec4(col, fillw(d, 0.55));
}`,
});
