import { defineShape } from '../core/index.ts';

// All shapes are drawn in the quad's uv coordinates (-1..1). Roles arrive as c0, c1 and c2 = layer color,
// color2 and color3. Flat themes have EDGE below 0.2, so each shape branches on EDGE to swap soft falloff for a
// solid, theme-edged silhouette.

export const basketBowl = defineShape({
  name: 'basket-bowl',
  about: 'A woven wicker basket seen from three quarters, its open mouth warming with light as lanterns drop in.',
  params: { lit: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x, y = uv.y;
  float lit = clamp(p_lit, 0.0, 1.0);
  // Rim ellipses: outer edge and inner opening, wider than tall.
  float eo = length(vec2(x / 0.82, (y - 0.44) / 0.22));
  float ei = length(vec2(x / 0.51, (y - 0.44) / 0.136));
  // The near lip curves down in front of the bowl.
  float arc = sqrt(max(0.0, 1.0 - (x / 0.82) * (x / 0.82)));
  float lip = 0.44 - 0.22 * arc;
  // Tapered wall from the base to the rim.
  float ty = clamp((y + 0.74) / 1.18, 0.0, 1.0);
  float hw = 0.36 + 0.44 * pow(ty, 0.56);
  float dBody = max(max(abs(x) - hw, -0.74 - y), (y - lip) * 2.4);
  float dInt = (ei - 1.0) * 0.14;
  float dRim = max(eo - 1.0, 1.0 - ei) * 0.34;
  // Woven wall: staggered horizontal coils and vertical stakes.
  float row = (y + 0.74) * 10.5;
  float frow = fract(row);
  float band = smoothstep(0.0, 0.2, frow) * (1.0 - smoothstep(0.8, 1.0, frow));
  float stake = fract(x * 11.0 + floor(row) * 0.5);
  float st = smoothstep(0.0, 0.18, stake) * (1.0 - smoothstep(0.82, 1.0, stake));
  float weave = clamp(0.55 * band + 0.55 * st, 0.0, 1.0);
  vec3 bcol = mix(c0 * 0.42, c0, 0.35 + 0.65 * weave);
  bcol = mix(bcol, c1, 0.44 * lit * (0.35 + 0.65 * ty));
  bcol = mix(bcol, mix(c1, c2, 0.45), (1.0 - weave) * lit * 0.5 * (0.3 + 0.7 * ty));
  // Warm glow inside the open mouth, hottest at the bottom where the lanterns sit.
  float core = clamp(1.0 - ei, 0.0, 1.0);
  vec3 icol = mix(c0 * 0.26, c2, 0.18 + 0.82 * lit);
  icol = mix(icol, c1, core * core * (0.3 + 0.55 * lit));
  // Braided rope rim.
  float ang = atan((y - 0.44) / 0.22, x / 0.82 + 0.00001);
  float braid = 0.5 + 0.5 * cos(ang * 14.0 + (ei + eo) * 4.0);
  float top0 = clamp((y - 0.44) / 0.22, 0.0, 1.0);
  vec3 rcol = mix(c0 * 0.58, c0, 0.35 + 0.65 * lit);
  rcol = mix(rcol, c1, braid * (0.32 + 0.48 * lit));
  rcol = mix(rcol, c1, 0.34 * lit * top0);
  float aInt = fillw(dInt, 0.08);
  float aBody = fillw(dBody, 0.03);
  float aRim = fillw(dRim, 0.03);
  vec3 col = mix(icol, bcol, aBody);
  col = mix(col, rcol, aRim);
  float a = max(max(aInt, aBody), aRim);
  // Ink only the outer silhouette, never the thin rim band.
  float dSil = min(max(abs(x) - hw, -0.74 - y) * 0.55, (eo - 1.0) * 0.16);
  col = inked(col, dSil);
  return vec4(col, a);
}`,
});

export const basketRim = defineShape({
  name: 'basket-rim',
  about: 'A braided rope rim seen as an ellipse, warming where the lantern light catches it.',
  params: { lit: 0.5, braid: 14 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 0.00001);
  float lit = clamp(p_lit, 0.0, 1.0);
  float d = max(r - 1.0, 0.62 - r) * 0.5;
  float strand = 0.5 + 0.5 * cos(ang * p_braid + r * 6.0);
  vec3 col = mix(c0 * 0.58, c0, 0.35 + 0.65 * lit);
  col = mix(col, c1, strand * (0.34 + 0.48 * lit));
  col = mix(col, c1, 0.34 * lit * clamp(uv.y * 0.5 + 0.5, 0.0, 1.0));
  float a = fillw(d, 0.07);
  col = inked(col, d);
  return vec4(col, a);
}`,
});

export const paperLantern = defineShape({
  name: 'paper-lantern',
  about: 'A round ribbed paper lantern with a top hoop, end caps and a hanging tassel, glowing from inside.',
  params: { lit: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x, y = uv.y;
  float lit = clamp(p_lit, 0.0, 1.0);
  // Oval paper body.
  float e = length(vec2(x / 0.62, (y - 0.02) / 0.52));
  float dBody = (e - 1.0) * 0.5;
  float core = clamp(1.0 - e, 0.0, 1.0);
  vec3 col = mix(c2, c0, smoothstep(0.0, 0.66, e));
  col = mix(col, c1, core * core * (0.45 + 0.55 * lit));
  // Paper ribs along the meridians and two hoops.
  float mer = abs(fract(x * 4.5 + 0.5) - 0.5) * 2.0;
  float hoop = min(abs(y - 0.2), abs(y + 0.22));
  float rib = (1.0 - smoothstep(0.0, 0.18, mer)) + (1.0 - smoothstep(0.0, 0.035, hoop));
  col = mix(col, c2 * 0.86, clamp(rib, 0.0, 1.0) * 0.42);
  // Bright seam around the equator.
  col = mix(col, c1, (1.0 - smoothstep(0.0, 0.12, abs(y - 0.02))) * 0.3 * lit);
  // Metal caps, carry hoop, knot and tassel.
  float dCapT = max(abs(x) - 0.21, abs(y - 0.60) - 0.052);
  float dCapB = max(abs(x) - 0.18, abs(y + 0.565) - 0.04);
  float dHoop = abs(length(vec2(x, y - 0.74)) - 0.075) - 0.022;
  float dKnot = length(vec2(x, y + 0.63)) - 0.05;
  float dTassel = max(abs(x) - 0.022, abs(y + 0.77) - 0.13);
  vec3 metal = mix(c2 * 0.6, c0, 0.22 + 0.3 * lit);
  metal = mix(metal, c1, core * 0.2 * lit);
  float aBody = fillw(dBody, 0.08);
  float aCapT = fillw(dCapT, 0.05);
  float aCapB = fillw(dCapB, 0.05);
  float aHoop = fillw(dHoop, 0.04);
  float aKnot = fillw(dKnot, 0.05);
  float aTassel = fillw(dTassel, 0.04);
  float aMetal = max(max(aCapT, aCapB), max(max(aHoop, aKnot), aTassel));
  vec3 outCol = mix(col, metal, aMetal);
  float a = max(aBody, aMetal);
  float dSil = min(min(dBody, dCapT), dCapB);
  outCol = inked(outCol, dSil);
  return vec4(outCol, a);
}`,
});

export const lightPool = defineShape({
  name: 'light-pool',
  about: 'A warm pool of lantern light spilled on the floor with a woven dapple and a soft scalloped rim.',
  params: { lit: 0.6, pulse: 0, rays: 12, turn: 0, dapple: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 0.00001) + p_turn;
  float lobe = pow(0.5 + 0.5 * cos(a * p_rays), 4.0);
  float lit = clamp(p_lit, 0.0, 1.0);
  // Woven crosshatch breaks the light into dappled cells.
  float dapple = 0.5 + 0.5 * cos(uv.x * 15.0) * cos(uv.y * 15.0);
  float dip = 1.0 - 0.2 * p_dapple * (1.0 - dapple);
  vec3 col;
  float alpha;
  if (EDGE < 0.2) {
    float edge = 0.78 + 0.14 * lobe;
    float body = fillw((r - edge) * 0.9, 0.08);
    col = mix(c0, c1, 1.0 - smoothstep(0.26, 0.48, r));
    col = mix(col, c2, 1.0 - smoothstep(0.08, 0.26, r));
    float rim = fillw(max(r - 0.87, 0.76 - r) * 1.1, 0.06);
    col = mix(col, c1, rim * 0.55);
    float hit = pow(clamp(1.0 - abs(r - 0.6) / 0.22, 0.0, 1.0), 2.0) * p_pulse;
    col = mix(col, c1, hit * 0.6);
    col *= dip;
    alpha = body;
  } else {
    float edge = 0.72 + 0.12 * lobe;
    float fall = 1.0 - smoothstep(0.1, edge, r);
    col = mix(c2, c1, smoothstep(0.0, 0.3, r));
    col = mix(col, c0, smoothstep(0.26, 0.68, r));
    float hit = pow(clamp(1.0 - abs(r - 0.6) / 0.24, 0.0, 1.0), 2.0) * p_pulse;
    col = mix(col, c1, hit * 0.55);
    col *= dip;
    alpha = clamp(fall * (0.55 + 0.45 * lit) + hit * 0.22, 0.0, 1.0);
  }
  col *= 0.55 + 0.45 * lit;
  return vec4(col, alpha);
}`,
});

export const warmAura = defineShape({
  name: 'warm-aura',
  about: 'A soft upright plume of warm light welling up and out of the lit basket.',
  params: { lit: 0.5, turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float q = clamp((uv.y + 1.0) * 0.5, 0.0, 1.0);
  float lit = clamp(p_lit, 0.0, 1.0);
  float w = (0.34 + 0.46 * sin(3.14159 * pow(q, 0.68))) * (1.0 - smoothstep(0.76, 1.0, q));
  float wob = 0.06 * sin(q * 9.0 + p_turn) + 0.035 * sin(q * 15.0 - p_turn * 1.3);
  float xx = abs(uv.x + wob) / max(w, 0.02);
  vec3 col = mix(c0, c1, smoothstep(0.0, 0.55, xx));
  col = mix(col, c2, smoothstep(0.4, 0.98, xx));
  col *= 0.6 + 0.4 * lit;
  float alpha;
  if (EDGE < 0.2) {
    // Keep a clean margin at the base, top and sides of the quad so flat themes never clip it.
    float d = max(max((xx - 0.94) * 0.5, (0.12 - q) * 0.9), (abs(uv.x) - 0.9) * 0.6);
    alpha = fillw(d, 0.06);
  } else {
    float fall = pow(clamp(1.0 - xx, 0.0, 1.0), 1.5);
    alpha = fall * smoothstep(0.0, 0.16, q) * (1.0 - smoothstep(0.88, 0.99, abs(uv.x))) * (0.35 + 0.65 * lit);
  }
  return vec4(col, alpha);
}`,
});
