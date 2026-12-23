// Custom shapes for ui.quest-marker-waypoint:
// 1. waypointTag: a faceted pewter hanging pendant/crest tag with an eyelet, inner diamond emblem,
//    and looping metallic sheen band.
// 2. waypointShadow: a flagstone ground shadow and subtle compass-tick beacon ring that tightens as
//    the hanging tag climbs and softens as it drops back.
import { defineShape } from '../core/define.ts';

/**
 * Faceted hanging waypoint tag pointing downward toward the objective.
 * Sized well inside [-0.7, 0.7] with a smooth quad border mask so its soft halo never clips.
 * c0 = brushed metal tag body (primary), c1 = inner emblem & metallic sheen (core),
 * c2 = beveled outer rim & trim (accent).
 */
export const waypointTag = defineShape({
  name: 'waypoint-tag',
  about: 'A faceted hanging pewter waypoint tag with an eyelet notch, inner diamond pip, and animated metallic sheen.',
  params: {
    /** Diagonal metallic sheen sweep position, -1..1 (loops cleanly with the hover bob). */
    sheen: 0,
    /** Outer soft glow strength, 0..1. */
    halo: 0.75,
  },
  thin: '',
  glsl: `float sdKite(vec2 p, float w, float topH, float botH) {
  p.x = abs(p.x);
  // Symmetric pointed crest/tag: steeper bottom pointer (-botH), broader upper shoulders (+topH)
  vec2 a = vec2(0.0, topH);
  vec2 b = vec2(w, topH * 0.22);
  vec2 c = vec2(w * 0.78, -botH * 0.25);
  vec2 d = vec2(0.0, -botH);

  // Half-plane signed distances for each convex facet edge (outward normals for clockwise edges)
  vec2 e1 = b - a;
  vec2 n1 = normalize(vec2(-e1.y, e1.x));
  float d1 = dot(p - a, n1);

  vec2 e2 = c - b;
  vec2 n2 = normalize(vec2(-e2.y, e2.x));
  float d2 = dot(p - b, n2);

  vec2 e3 = d - c;
  vec2 n3 = normalize(vec2(-e3.y, e3.x));
  float d3 = dot(p - c, n3);

  return max(max(d1, d2), d3);
}

vec4 shape(vec2 uv) {
  // Tag outer silhouette (rounded slightly for crisp bevelled metal feel)
  float dOuter = sdKite(uv, 0.48, 0.56, 0.66) - 0.035;
  // Top hanging ring eyelet hole, kept crisp on soft themes via fillw()
  float dEyelet = length(uv - vec2(0.0, 0.37)) - 0.052;
  float dTag = max(dOuter, -dEyelet);

  // Faceted metallic bevel shading (left/right & top/bottom faces catch light differently)
  float bevelX = smoothstep(-0.35, 0.35, uv.x);
  float bevelY = smoothstep(-0.55, 0.45, uv.y);
  float shade = 0.8 + 0.24 * bevelY + (uv.x < 0.0 ? 0.08 : -0.06) * (0.5 + 0.5 * bevelX);

  // Brushed vertical pewter grain
  float grain = vnoise(vec2(uv.x * 16.0, uv.y * 4.5 + fract(PLAY * 7.1) * 5.0));
  vec3 metal = c0 * (shade + (grain - 0.5) * 0.12);

  // Bold beveled accent trim border (c2 = accent)
  float rimBand = smoothstep(-0.175, -0.065, dOuter);
  vec3 col = mix(metal, c2, clamp(rimBand * 0.94, 0.0, 1.0));

  // Inner embossed diamond emblem (c1 = core, collared by c2 = accent)
  vec2 q = uv - vec2(0.0, -0.07);
  float dDiamond = (abs(q.x) * 1.25 + abs(q.y) * 0.9) - 0.2;
  float inEmblem = fillw(dDiamond, 0.22);
  float emblemRim = stroke(dDiamond, max(0.048, PIXEL * 1.4));
  col = mix(col, c2, clamp(emblemRim * 0.92, 0.0, 1.0));
  col = mix(col, c1, clamp(inEmblem * 0.9, 0.0, 1.0));

  // Animated diagonal sheen sweeping across the pewter face
  float diag = uv.x * 0.72 + uv.y * 0.68 - p_sheen;
  float sheenBand = exp(-diag * diag * 32.0);
  col = mix(col, c1, clamp(sheenBand * 0.55, 0.0, 1.0));

  // Eyelet inner metallic highlight
  float eyeletRim = stroke(dEyelet, max(0.025, PIXEL * 1.1));
  col = mix(col, c1, clamp(eyeletRim * 0.75, 0.0, 1.0));

  float outerFill = fill(dOuter);
  float holeCut = fillw(dEyelet, 0.16);
  float bodyA = outerFill * (1.0 - holeCut);
  float quadMask = (1.0 - smoothstep(0.72, 0.96, max(abs(uv.x), abs(uv.y))));
  float haloA = EDGE * 0.45 * p_halo * halo(max(dOuter, 0.0), 0.16) * quadMask;
  float a = clamp(max(bodyA, haloA), 0.0, 1.0);

  vec3 outerGlow = mix(c0, c2, 0.52);
  vec3 finalCol = mix(outerGlow, inked(col, dTag), bodyA);
  return vec4(finalCol, a);
}`,
});

/**
 * Ground shadow and compass-tick waypoint base beneath the hovering tag.
 * As p_lift rises (0 = lowest bob, 1 = highest bob), the shadow core tightens and sharpens;
 * as p_lift falls back to 0, the shadow widens and softens across the flagstones.
 * c0 = cast shadow core (secondary), c1 = ground beacon ring (primary), c2 = cardinal compass ticks (accent).
 */
export const waypointShadow = defineShape({
  name: 'waypoint-shadow',
  about: 'A ground shadow and compass-ticked waypoint ring that tightens as the hovering tag climbs and softens as it drops.',
  params: {
    /** Normalized tag height 0..1 (0 = tag closest to floor, 1 = tag highest). */
    lift: 0.5,
    /** Overall shadow & ring scale inside the quad, 0.4..1.0. */
    spread: 0.72,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float lift = clamp(p_lift, 0.0, 1.0);
  float sp = clamp(p_spread, 0.35, 0.8);

  // Shadow core tightens as the tag climbs (smaller radius, crisper edge) and softens as it drops.
  // Flat themes (EDGE < 0.2) keep full solid alpha (0.0 or 1.0) so there is never a translucent ghost.
  float coreR = sp * mix(0.56, 0.34, lift);
  float dCore = r - coreR;
  float softSpan = mix(0.22, 0.09, lift);
  float coreFill = fill(dCore);
  float softMode = smoothstep(0.1, 0.3, EDGE);
  float coreOpacity = mix(1.0, mix(0.82, 0.94, lift), softMode);
  float corePenumbra = softMode * EDGE * mix(0.68, 0.42, lift) * halo(max(dCore, 0.0), softSpan);
  float coreA = clamp(max(coreFill * coreOpacity, corePenumbra), 0.0, 1.0);

  // Outer ground beacon ring subtly tightens in sympathy with the shadow
  float ringR = sp * mix(0.86, 0.74, lift);
  float ringW = max(0.055, PIXEL * 1.4);
  float dRing = abs(r - ringR) - ringW * 0.5;
  float ringA = max(fillw(dRing, 0.35), EDGE * 0.4 * halo(max(dRing, 0.0), 0.08));

  // Four crisp cardinal compass notches on the outer ring (c2 = accent)
  vec2 ap = abs(uv);
  float axisDist = min(ap.x, ap.y);
  float radialBand = abs(r - ringR) - 0.12;
  float dTick = max(axisDist - max(0.045, PIXEL * 1.2), radialBand);
  float tickA = fillw(dTick, 0.28);

  // Quad edge mask prevents any soft penumbra from clipping the quad border
  float quadMask = (1.0 - smoothstep(0.74, 0.96, max(ap.x, ap.y)));
  coreA *= quadMask;
  ringA *= quadMask;
  tickA *= quadMask;

  // Composite: shadow core (c0) under beacon ring (c1) under cardinal compass ticks (c2)
  vec3 shadowTone = c0 * (0.68 + 0.24 * (1.0 - smoothstep(0.0, coreR, r)));
  vec3 col = shadowTone;
  float a = coreA;

  float a2 = ringA + a * (1.0 - ringA);
  col = (c1 * ringA + col * a * (1.0 - ringA)) / max(a2, 1e-4);
  a = a2;

  float a3 = tickA + a * (1.0 - tickA);
  col = (c2 * tickA + col * a * (1.0 - tickA)) / max(a3, 1e-4);
  a = a3;

  // Subtle ink outline on the outer ring and ticks in toon mode
  float dOutline = min(min(dCore, dRing), dTick);
  return vec4(inked(col, dOutline * 1.25), clamp(a, 0.0, 1.0));
}`,
});
