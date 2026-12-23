// Shapes for `signature.liquid-gold-star`:
// - `moltenCoin`: gleaming coin disc that softens into a wobbling molten bead.
// - `liquidCrown`: sculptural molten splash chalice with scalloped cusps and surface-tension tip beads that rises and coalesces.
// - `moltenStar`: glossy liquid glob that crystallises into a crisp bevelled N-pointed star with metallic sheen.
// - `starGlint`: razor-crisp four-point metallic specular glint flare.
import { defineShape } from '../core/define.ts';

/**
 * A collected coin softening into a molten liquid bead.
 * c0 is main liquid body, c1 burnished bevel shadow (scaled by p_shadeDim), c2 bright specular crescent.
 */
export const moltenCoin = defineShape({
  name: 'molten-coin',
  about: 'A gleaming coin disc that softens and squashes into a molten liquid bead.',
  params: {
    /** Bead radius in uv units (keep <= 0.72 for border margin). */
    radius: 0.56,
    /** 0 = crisp embossed coin, 1 = wobbling liquid bead. */
    melt: 0,
    /** Vertical stretch ratio (1 = round, <1 = squashed wide, >1 = tall). */
    squash: 1,
    /** Brightness scale on c1 for burnished shading when c1 shares c0's role (0.62 plain, 1.0 recoloured). */
    shadeDim: 0.62,
    /** Soft glow strength on glowing themes (0 on flat themes). */
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float show = step(0.02, p_radius);
  float sq = clamp(p_squash, 0.45, 1.8);
  vec2 q = vec2(uv.x * sqrt(sq), uv.y / sqrt(sq));
  float r = length(q);
  float ang = atan(q.y, q.x);

  // Subtle organic liquid wobble as the coin melts.
  float wob = p_melt * (0.08 * sin(ang * 3.0 + SEED * 6.283) + 0.05 * cos(ang * 5.0 - U * 6.283));
  float rad = p_radius * (1.0 + wob);
  float d = r - rad;

  float border = (1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y))));
  float body = fill(d) * show * border;
  float glowA = EDGE * 0.55 * p_bloom * halo(max(d, 0.0), 0.16) * show * border;
  float a = max(body, glowA);

  // Coin rim ridge softens away as it melts into smooth liquid.
  float nr = r / max(rad, 0.001);
  float rim = (1.0 - p_melt) * (1.0 - smoothstep(0.02, 0.09, abs(nr - 0.74)));
  vec2 nrm = q / max(rad, 0.001);
  float shade = smoothstep(-0.12, 0.82, nrm.x * 0.65 - nrm.y * 0.75);
  float spec = smoothstep(0.35, 0.92, -nrm.x * 0.65 + nrm.y * 0.75) * (1.0 - smoothstep(0.18, 0.92, nr));
  // Smooth glossy crescent highlight along the upper-left curve of the coin/bead.
  float crescent = (1.0 - smoothstep(0.03, 0.14, abs(nr - 0.56))) * smoothstep(0.2, 0.78, -nrm.x * 0.72 + nrm.y * 0.7);

  vec3 deepCol = c1 * p_shadeDim;
  vec3 col = mix(c0, deepCol, clamp(shade * 0.72 + rim * 0.34, 0.0, 0.88));
  col = mix(col, c2, clamp(spec * 0.52 + crescent * 0.82 + rim * 0.28, 0.0, 1.0));

  return vec4(inked(col, d), a);
}`,
});

/**
 * A molten splash crown rising from a liquid pool into scalloped cusps with surface-tension beads,
 * then drawing back together into a compact liquid core.
 * c0 is molten body, c1 deep shaded inner bowl / underside (scaled by p_shadeDim), c2 bright cusp crests and beads.
 */
export const liquidCrown = defineShape({
  name: 'liquid-crown',
  about: 'A scalloped molten liquid crown with surface-tension tip beads that splashes upward and coalesces.',
  params: {
    /** Height of the liquid crown in uv units (keep <= 1.25). */
    height: 0.95,
    /** Half-width at the base pool in uv units. */
    baseW: 0.26,
    /** Half-width at the flared crown rim in uv units. */
    topW: 0.62,
    /** Number of scalloped cusps across the crown rim (3..7). */
    cusps: 5,
    /** Vertical lift of the surface-tension tip beads above the cusps. */
    beadLift: 0.08,
    /** Radius of the cusp tip beads in uv units. */
    beadR: 0.085,
    /** 0 = splashing upward from low base, 1 = coalescing inward toward center. */
    gather: 0,
    /** Brightness scale on c1 for burnished shading (0.62 plain, 1.0 recoloured). */
    shadeDim: 0.62,
    /** Soft glow strength on glowing themes (0 on flat themes). */
    bloom: 1,
  },
  glsl: `float sminGold(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / max(k, 1e-4);
  return min(a, b) - h * h * k * 0.25;
}

vec4 shape(vec2 uv) {
  float show = step(0.03, p_height) * step(0.03, p_topW);
  float baseY = mix(-0.56, -0.18, clamp(p_gather, 0.0, 1.0));
  float h = max(p_height, 0.05);
  float hy = clamp((uv.y - baseY) / h, 0.0, 1.0);

  // Flared molten chalice walls widening upward from baseW to topW with a rounded liquid base.
  float flare = pow(hy, 0.68);
  float halfW = mix(p_baseW, p_topW, flare);
  float nx = clamp(uv.x / max(halfW, 0.04), -1.4, 1.4);

  // Scalloped crown rim with pointed peaks aligned identically for odd and even cusp counts (3..7).
  float cusps = max(3.0, floor(p_cusps + 0.5));
  float spans = cusps - 1.0;
  float wave = 0.5 + 0.5 * cos((nx * 0.5 + 0.5) * 6.2831853 * spans);
  float arch = 1.0 - 0.14 * nx * nx;
  float rimY = baseY + h * (0.58 + 0.42 * pow(wave, 1.45)) * arch;
  // Gently curved upward bottom corners so the chalice base is a smooth liquid drop with no nubs.
  float bowlY = baseY + 0.22 * p_baseW * min(nx * nx, 1.2) - 0.14 * p_baseW;

  float dSide = abs(uv.x) - halfW;
  float dTop = uv.y - rimY;
  float dBot = bowlY - uv.y;
  float dCup = max(dSide, max(dTop, dBot));

  // Seamless cusp tip beads indexed 0..spans so both odd and even cusp counts have zero seams.
  float topNx = uv.x / max(p_topW, 0.04);
  float idx = clamp(floor((topNx * 0.5 + 0.5) * spans + 0.5), 0.0, spans);
  float fracX = (idx / max(spans, 1.0)) * 2.0 - 1.0;
  float cx = fracX * p_topW;
  float cy = baseY + h * (1.0 - 0.14 * fracX * fracX) + p_beadLift;
  float maxBeadR = (p_topW / max(spans, 1.0)) * 0.54;
  float br = min(p_beadR, maxBeadR) * (0.86 + 0.14 * cos(idx * 1.9 + SEED * 6.283));
  float dBead = length(uv - vec2(cx, cy)) - br;

  float d = sminGold(dCup, dBead, 0.072);

  float border = (1.0 - smoothstep(0.85, 0.98, max(abs(uv.x), abs(uv.y))));
  float body = fill(d) * show * border;
  float glowA = EDGE * 0.52 * p_bloom * halo(max(d, 0.0), 0.15) * show * border;
  float a = max(body, glowA);

  float innerBowl = (1.0 - smoothstep(0.08, 0.75, abs(nx))) * smoothstep(0.1, 0.68, hy) * (1.0 - smoothstep(0.6, 0.98, hy));
  float rightShade = smoothstep(-0.1, 0.85, nx) * 0.48;
  float rimCrest = smoothstep(0.54, 0.96, hy) * (0.35 + 0.65 * wave);
  float beadHit = (1.0 - smoothstep(-0.02, 0.08, dBead));

  vec3 deepCol = c1 * p_shadeDim;
  vec3 col = mix(c0, deepCol, clamp(innerBowl * 0.7 + rightShade, 0.0, 0.84));
  col = mix(col, c2, clamp(rimCrest * 0.54 + beadHit * 0.68, 0.0, 0.9));

  return vec4(inked(col, d), a);
}`,
});

/**
 * A molten liquid glob that crystallises into a crisp bevelled N-pointed star with a sweeping specular glint.
 * c0 is main star body, c1 deeper bevel facets (scaled by p_shadeDim), c2 lit facets and sweeping metallic glint.
 */
export const moltenStar = defineShape({
  name: 'molten-star',
  about: 'A molten bead that sets into a bevelled N-pointed star with facet shading and a sweeping glint.',
  params: {
    /** Outer tip radius in uv units (keep <= 0.76 for border margin). */
    radius: 0.68,
    /** 0 = soft molten liquid bead, 1 = razor-crisp bevelled star. */
    morph: 1,
    /** Number of star points (4..7). */
    points: 5,
    /** Vertical squash/stretch on floor landing (1 = normal). */
    squash: 1,
    /** Glint sweep progress (-1..1 across the star; 0 at peak glint). */
    sheen: -2,
    /** Glint brightness multiplier 0..1. */
    glint: 0,
    /** Brightness scale on c1 for burnished bevel shading (0.62 plain, 1.0 recoloured). */
    shadeDim: 0.62,
    /** Soft glow strength on glowing themes (0 on flat themes). */
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float show = step(0.02, p_radius);
  float sq = clamp(p_squash, 0.55, 1.5);
  vec2 q = vec2(uv.x * sqrt(sq), uv.y / sqrt(sq));
  float r = length(q);

  // Exact N-pointed star SDF via angular sector folding (point 0 straight up along +y).
  float n = max(4.0, floor(p_points + 0.5));
  float seg = 6.2831853 / n;
  float halfSeg = seg * 0.5;
  float ang = atan(q.y, q.x) - 1.5707963;
  float rawSector = mod(ang + 6.2831853 + halfSeg, seg) - halfSeg;
  float sideSign = step(0.0, rawSector);
  float localA = abs(rawSector);

  vec2 p = vec2(cos(localA), sin(localA)) * r;
  vec2 tip = vec2(p_radius, 0.0);
  float innerR = p_radius * mix(0.42, 0.48, clamp((n - 4.0) / 3.0, 0.0, 1.0));
  vec2 valley = vec2(cos(halfSeg), sin(halfSeg)) * innerR;
  vec2 edgeVec = valley - tip;
  vec2 rel = p - tip;
  float t = clamp(dot(rel, edgeVec) / max(dot(edgeVec, edgeVec), 1e-5), 0.0, 1.0);
  vec2 closest = tip + edgeVec * t;
  vec2 outN = normalize(vec2(edgeVec.y, -edgeVec.x));
  float sgn = dot(p - closest, outN) >= 0.0 ? 1.0 : -1.0;
  float dStar = length(p - closest) * sgn;

  float dBlob = r - p_radius * 0.66;
  float d = mix(dBlob, dStar, clamp(p_morph, 0.0, 1.0));

  float border = (1.0 - smoothstep(0.85, 0.98, max(abs(uv.x), abs(uv.y))));
  float body = fill(d) * show * border;
  float glowA = EDGE * 0.55 * p_bloom * halo(max(d, 0.0), 0.16) * show * border;
  float a = max(body, glowA);

  float centerRidge = smoothstep(p_radius * 0.85, 0.0, r);
  float facetDark = sideSign * (0.58 + 0.34 * (1.0 - centerRidge)) * clamp(p_morph, 0.0, 1.0);
  float facetLit = (1.0 - sideSign) * (0.4 + 0.38 * centerRidge) * clamp(p_morph, 0.0, 1.0);

  float diag = (q.x * 0.72 + q.y * 0.69) / max(p_radius, 0.01);
  float sweep = p_glint * (1.0 - smoothstep(0.0, 0.42, abs(diag - p_sheen)));

  vec3 deepCol = c1 * p_shadeDim;
  vec3 col = mix(c0, deepCol, clamp(facetDark * 0.74 + (1.0 - p_morph) * smoothstep(-0.1, 0.7, q.x - q.y) * 0.45, 0.0, 0.84));
  col = mix(col, c2, clamp(facetLit * 0.62 + sweep * 0.96, 0.0, 1.0));

  return vec4(inked(col, d), a);
}`,
});

/**
 * A razor-crisp four-point metallic specular glint flare that snaps open and pinches cleanly to zero.
 * c0 is main glint colour, c1 hot specular core, c2 outer halo tint (subtle rim accent).
 */
export const starGlint = defineShape({
  name: 'star-glint',
  about: 'A sharp four-point metallic specular glint that opens cleanly and pinches to zero.',
  params: {
    /** Arm reach in uv units (keep <= 0.82 for border margin). */
    reach: 0.78,
    /** Pinch tightness of the four needles (0.05..0.2); thins to 0 cleanly. */
    pinch: 0.12,
    /** Weight of c2 on the outer arm tips (0.12 plain, 0.85 recoloured). */
    rimTint: 0.12,
    /** Soft glow strength on glowing themes (0 on flat themes). */
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float show = step(0.02, p_reach) * step(0.55 * px, p_pinch);

  vec2 q = abs(uv) / max(p_reach, 0.01);
  float pinch = max(p_pinch, 0.65 * PIXEL);
  float arms = min(
    max(q.x - 1.0, q.y - pinch * (1.0 - q.x) * (1.0 - q.x)),
    max(q.y - 1.0, q.x - pinch * (1.0 - q.y) * (1.0 - q.y))
  );
  float coreDiamond = (q.x + q.y) * 0.7071 - pinch * 1.35;
  float d = min(arms, coreDiamond) * p_reach;

  float border = (1.0 - smoothstep(0.85, 0.98, max(abs(uv.x), abs(uv.y))));
  float body = fill(d) * show * border;
  float glowA = EDGE * 0.65 * p_bloom * halo(max(d, 0.0), 0.16) * show * border;
  float a = max(body, glowA);

  float r = length(uv) / max(p_reach, 0.01);
  vec3 col = mix(c1, c0, smoothstep(0.12, 0.68, r));
  col = mix(col, c2, smoothstep(0.55, 1.0, r) * p_rimTint);

  float inkD = d * max(1.0, 0.14 / max(pinch * p_reach, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});
