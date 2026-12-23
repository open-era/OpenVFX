// Custom shapes for smoke.fog-cloak-unbind: an ornate twin-leaf pewter shoulder clasp that snaps apart on release,
// and a layered mist-cloth cloak mantle that parts from the collar, billows outward and unravels at the hem.
import { defineShape } from '../core/define.ts';

/**
 * Twin-leaf penannular pewter cloak clasp seated at the shoulder collar.
 * At p_open = 0 the two curved clasp halves lock around the central pin; as p_open advances 0 -> 1, the halves
 * spring apart horizontally and tilt outward while the latch pin slips free with a bright metallic glint.
 * c0 is the pewter body & outer ring, c1 the metallic bevel sheen, c2 the central pin & latch glint.
 */
export const pewterClasp = defineShape({
  name: 'pewter-clasp',
  about: 'A twin-leaf pewter cloak clasp with a central pin that snaps cleanly apart on release.',
  params: { open: 0, thin: 1, scale: 1 },
  glsl: `float sdSegC(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h);
}

vec2 rotC(vec2 p, float a) {
  float c = cos(a);
  float s = sin(a);
  return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float sc = clamp(p_scale, 0.0, 1.5);
  float th = clamp(p_thin, 0.0, 1.0);
  if (sc <= 0.001 || th <= 0.001) return vec4(0.0);

  vec2 p = uv / sc;
  float op = clamp(p_open, 0.0, 1.0);
  // Symmetric left/right clasp halves parting outward and tilting slightly upward as the latch releases.
  float sep = mix(0.03, 0.44, op);
  float tilt = op * 0.48;
  vec2 q = vec2(abs(p.x) - sep, p.y - op * 0.05);
  vec2 qr = rotC(q, -tilt);

  float pixFloor = PIXEL > 0.0 ? PIXEL * 0.85 * smoothstep(0.0, 0.2, th) : 0.0;
  float ringW = max(0.095 * th, pixFloor);

  // Curved pewter clasp arc & flared leaf finial on each half.
  float arcR = 0.25;
  float dRing = abs(length(qr - vec2(0.05, 0.0)) - arcR) - ringW;
  // Clip the inner opening of the penannular ring so it reads as two interlocking C-halves.
  float dHalf = max(dRing, -qr.x - 0.06);
  // Sculpted twin-leaf clasp finial tapering outward on each half.
  float dLeaf = sdSegC(qr, vec2(0.24, 0.0), vec2(0.46, 0.04)) - max(0.105 * th, pixFloor);
  float dCollar = sdSegC(qr, vec2(0.04, -0.24), vec2(0.04, 0.24)) - max(0.054 * th, pixFloor * 0.8);
  float dBody = min(min(dHalf, dLeaf), dCollar);

  // Central pewter latch pin that slips slightly upward and glints as the clasp opens.
  vec2 pinP = vec2(p.x, p.y - op * 0.16);
  float pinW = max(0.058 * th * (1.0 - 0.45 * op), pixFloor * 0.75);
  float dPin = sdSegC(pinP, vec2(-0.20 * (1.0 - 0.35 * op), 0.0), vec2(0.20 * (1.0 - 0.35 * op), 0.0)) - pinW;
  float dGem = length(pinP) - max(0.105 * th * (1.0 - 0.3 * op), pixFloor * 0.85);
  float dLatch = min(dPin, dGem);

  float edgeSafe = 1.0 - smoothstep(0.86, 0.96, max(abs(uv.x), abs(uv.y)));
  float dAll = min(dBody, dLatch);
  float soft = step(0.2, EDGE);
  float bodyA = fill(dAll);
  float glowA = soft * EDGE * 0.58 * halo(max(dAll, 0.0), 0.12);
  float minVis = soft > 0.5 ? 1.0 : step(0.75 * px, 0.28 * sc);
  float a = clamp(max(bodyA, glowA), 0.0, 1.0) * minVis * edgeSafe;

  float sheen = (1.0 - smoothstep(-0.18, 0.18, qr.y)) * 0.75;
  vec3 col = mix(c0, c1, clamp(sheen, 0.0, 1.0));
  float latchSel = (1.0 - smoothstep(-0.015, 0.015, dLatch));
  col = mix(col, c2, clamp(latchSel * 0.95, 0.0, 1.0));

  float inkD = dAll * max(1.0, 0.11 / max(ringW, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});

/**
 * Draped grey-mist cloak mantle that parts cleanly down its front seam from the shoulder clasp, billows outward
 * over both arms, and unravels along its scalloped hem into drifting fog.
 * c0 is the deep misty cloak cloth body, c1 the luminous inner shoulder lining & cold sheen, c2 the pale billowing hem.
 */
export const fogCloakDrape = defineShape({
  name: 'fog-cloak-drape',
  about: 'A layered mist-cloth cloak mantle that parts at the shoulders, billows outward and unravels at its hem.',
  params: { unbind: 0, curl: 1, thin: 1, scale: 1 },
  glsl: `float sdSegF(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float sc = clamp(p_scale, 0.0, 1.5);
  float th = clamp(p_thin, 0.0, 1.0);
  if (sc <= 0.001 || th <= 0.001) return vec4(0.0);

  vec2 p = uv / sc;
  float ub = clamp(p_unbind, 0.0, 1.0);
  float cl = clamp(p_curl, 0.35, 1.8);
  // Symmetric left & right cloak wings parting outward from the central clasp seam.
  vec2 m = vec2(abs(p.x), p.y);

  // Vertical coordinate running 0 at shoulder collar (topY) down to 1 at the frayed hem (botY).
  float topY = mix(0.46, 0.56, ub);
  float botY = mix(-0.56, -0.66, ub);
  float yT = clamp((topY - m.y) / max(topY - botY, 0.25), 0.0, 1.0);

  // Inner parting seam widens dramatically as ub advances 0 -> 1, curving outward like lifted cloth.
  float billow = sin(yT * 3.14159) * (0.09 + 0.16 * ub) * (0.7 + 0.3 * cl);
  float innerX = mix(0.025, 0.38, ub) + yT * mix(0.05, 0.22, ub) - billow * 0.32;
  // Outer sweeping shoulder & sleeve silhouette flaring wide toward the hem.
  float outerX = mix(0.32, 0.60, ub) + pow(yT, 0.72) * mix(0.28, 0.20, ub) + billow * 0.58;
  outerX = min(outerX, 0.80);

  // Scalloped, frayed fog hem that curls upward in soft waves as the fabric unbinds.
  float wave = sin(m.x * (11.0 + 3.5 * cl) - ub * 4.5) * (0.045 + 0.055 * ub);
  float hemY = botY + wave + pow(max(m.x - innerX, 0.0), 1.35) * 0.20;

  // Signed distance to the draped cloak wing band (innerX..outerX, hemY..topY), thinned by th on flat exit.
  float midX = 0.5 * (innerX + outerX);
  float halfW = max(0.5 * (outerX - innerX) * th, PIXEL > 0.0 ? PIXEL * 0.85 * smoothstep(0.0, 0.2, th) : 0.0);
  float dx = abs(m.x - midX) - halfW;
  float shoulderSlope = topY - pow(max(m.x - innerX, 0.0), 1.45) * 0.38;
  float dy = max(m.y - shoulderSlope, hemY - m.y);
  float dCloak = length(max(vec2(dx, dy), 0.0)) + min(max(dx, dy), 0.0) - 0.045 * th;

  // Draped curved shoulder cowl ridge sweeping diagonally from the collar down across the upper mantle.
  float cowlW = max(0.032 * th, PIXEL > 0.0 ? PIXEL * 0.75 * smoothstep(0.0, 0.2, th) : 0.0);
  vec2 cA = vec2(innerX + 0.03, topY - 0.04);
  vec2 cB = vec2(min(0.76, mix(innerX, outerX, 0.78)), topY - 0.26 - 0.05 * ub);
  float dCowl = sdSegF(m, cA, cB) - cowlW;

  float edgeSafe = 1.0 - smoothstep(0.86, 0.96, max(abs(uv.x), abs(uv.y)));
  float soft = step(0.2, EDGE);
  float bodyA = fill(dCloak);
  float glowA = soft * EDGE * 0.44 * halo(max(dCloak, 0.0), 0.14);
  float minVis = soft > 0.5 ? 1.0 : step(0.75 * px, 0.28 * sc);
  float a = clamp(max(bodyA, glowA), 0.0, 1.0) * minVis * edgeSafe;

  // Radial drapery pleats fanning organically from the collar pivot instead of rigid vertical stripes.
  vec2 rel = vec2(m.x - innerX * 0.7, max(0.18, topY + 0.18 - m.y));
  float fan = atan(rel.x, rel.y);
  float pleat = 0.5 + 0.5 * sin(fan * 11.0 - ub * 2.2);
  float innerGlow = smoothstep(innerX + 0.24, innerX - 0.03, m.x);
  float hemBand = smoothstep(hemY + 0.24, hemY - 0.02, m.y);
  float cowlHighlight = (1.0 - smoothstep(-0.02, 0.03, dCowl)) * 0.72;

  vec3 col = mix(c0, c1, clamp(innerGlow * 0.78 + pleat * 0.24 * (1.0 - 0.4 * yT), 0.0, 1.0));
  col = mix(col, c2, clamp(max(hemBand * 0.85, cowlHighlight), 0.0, 1.0));

  float inkD = dCloak * max(1.0, 0.11 / max(halfW * 0.7, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});
