// Bee-vision shapes: a flickering targeting reticle, a UV nectar-guide flower bloom with lobed petals and a
// bullseye guide, and a ground pool of concentric UV guide rings. Every colour comes from the role slots c0, c1, c2.
import { defineShape } from '../core/define.ts';

/**
 * A flickering segmented targeting reticle: outer arcs with gaps, tick marks in the gaps, an inner dashed ring
 * that drifts against the arcs and a bright centre pip. `lit` drives the flicker (shorter, thinner, dimmer lines),
 * `pulse` the lock flash (longer ticks, wider arcs, hot core colour). Flat themes keep full alpha and shrink, so
 * there are no grey ghosts or checkerboards.
 */
export const beeReticle = defineShape({
  name: 'bee-reticle',
  about: 'A flickering segmented targeting reticle with gap ticks, a drifting inner dashed ring and a centre pip.',
  params: {
    radius: 0.70,
    band: 0.1,
    arcs: 4,
    span: 0.72,
    tickLen: 0.20,
    tickWidth: 0.072,
    ticks: 4,
    inner: 0.52,
    innerBand: 0.062,
    turn: 0,
    lit: 1,
    pulse: 0,
    solid: 0,
  },
  glsl: `float brSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  return length(pa - ba * clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0));
}
vec4 shape(vec2 uv) {
  float TAU = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float L = clamp(p_lit, 0.0, 1.0);
  float pulse = clamp(p_pulse, 0.0, 1.0);
  // Scale the drawing in from the quad border so the glow halo is never cut off by the edge of the quad.
  vec2 q = uv * 1.17647;
  float r = length(q);
  float ang = atan(q.y, q.x + 1e-5);
  float px = PIXEL;
  float guard = 1.0 - smoothstep(0.92, 0.99, length(uv));

  // Outer arcs with gaps.
  float n = clamp(floor(p_arcs + 0.5), 2.0, 8.0);
  float sector = TAU / n;
  float fa = mod(ang + sector * 0.5, sector) - sector * 0.5;
  float halfArc = sector * 0.5 * clamp(p_span * mix(0.38, 1.0, L), 0.08, 0.92);
  float w = max(p_band * mix(0.3, 1.0, L) * (1.0 + 0.32 * pulse), 1.25 * px);
  vec2 fp = vec2(cos(fa), sin(fa)) * r;
  float ca = clamp(fa, -halfArc, halfArc);
  float dArc = length(fp - vec2(cos(ca), sin(ca)) * p_radius);

  // Tick marks centred in the gaps of the arcs.
  float m = clamp(floor(p_ticks + 0.5), 2.0, 8.0);
  float secT = TAU / m;
  float ft = mod(ang + secT * 0.5, secT) - secT * 0.5;
  vec2 fpt = vec2(cos(ft), sin(ft)) * r;
  float tickA = p_radius - p_tickLen * 0.30;
  float tickB = p_radius + p_tickLen * mix(0.25, 1.0, L) * (1.0 + 0.22 * pulse);
  float tw = max(p_tickWidth * mix(0.35, 1.0, L), 1.2 * px);
  float dTick = brSeg(fpt, vec2(tickA, 0.0), vec2(tickB, 0.0));

  // Inner dashed ring drifting against the outer arcs.
  float dashes = 8.0;
  float secI = TAU / dashes;
  float angI = ang + TAU * (p_turn + U * 2.0 / dashes);
  float fi = mod(angI + secI * 0.5, secI) - secI * 0.5;
  float halfI = secI * 0.5 * clamp(0.58 * mix(0.35, 1.0, L), 0.08, 0.9);
  vec2 fpi = vec2(cos(fi), sin(fi)) * r;
  float ci = clamp(fi, -halfI, halfI);
  float wi = max(p_innerBand * mix(0.3, 1.0, L), 1.1 * px);
  float dInner = length(fpi - vec2(cos(ci), sin(ci)) * p_inner);

  // Centre pip.
  float pipR = max(0.045, 1.6 * px) * (1.0 + 0.35 * pulse);
  float dPip = r - pipR;

  float aArc = stroke(dArc, w * 0.5) * guard;
  float aTick = stroke(dTick, tw * 0.5) * guard;
  float aInner = stroke(dInner, wi * 0.5) * guard;
  float aPip = fillw(dPip, 0.1) * guard;

  // Lay the parts over each other in premultiplied colour.
  vec3 prem = c0 * aArc;
  float a = aArc;
  prem = prem * (1.0 - aTick) + c1 * aTick;
  a = a + aTick * (1.0 - a);
  prem = prem * (1.0 - aInner) + c2 * aInner;
  a = a + aInner * (1.0 - a);
  prem = prem * (1.0 - aPip) + c1 * aPip;
  a = a + aPip * (1.0 - a);

  // Soft glow halo in soft themes only.
  float dNear = min(min(dArc, dTick), min(dInner, max(dPip, 0.0)));
  float h = (1.0 - S) * EDGE * 0.55 * halo(dNear, 0.09) * guard;
  prem = prem + c0 * h * (1.0 - a);
  a = a + h * (1.0 - a);

  vec3 rgb = a > 1e-4 ? prem / a : c0;
  // Flicker dims the colour; a lock pulse pushes it toward the hot core.
  rgb *= 0.35 + 0.65 * L;
  rgb = mix(rgb, c1, 0.6 * pulse);
  // Soft themes also fade alpha as the flicker dips; flat themes stay opaque and shrink instead.
  a *= mix(0.55 + 0.45 * L, 1.0, S);
  return vec4(rgb, clamp(a, 0.0, 1.0));
}`,
});

/**
 * A bee-vision UV blossom: lobed petals around a bright nectar-guide bullseye with a dark guide band and radial UV
 * streaks. `lit` opens and closes the petals with the flicker, `pulse` flares the lock.
 */
export const beeFlower = defineShape({
  name: 'bee-flower',
  about: 'A UV nymphaea blossom: lobed petals, a bright nectar-guide bullseye ring and radial ultraviolet streaks.',
  params: { petals: 6, open: 1, spin: 0, guide: 0.38, lit: 1, pulse: 0, solid: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float L = clamp(p_lit, 0.0, 1.0);
  float pulse = clamp(p_pulse, 0.0, 1.0);
  float openA = clamp(p_open, 0.2, 1.4);
  vec2 p = rot2(-p_spin) * uv;
  // Scale the drawing in from the quad border so its glow halo is never cut off by the edge of the quad.
  vec2 q = p * 1.2;
  float r = length(q);
  float ang = atan(q.y, q.x + 1e-5);
  float n = clamp(floor(p_petals + 0.5), 3.0, 10.0);
  float lobe = abs(cos(ang * n * 0.5));
  float petalR = (0.42 + 0.44 * pow(lobe, 0.55)) * openA * mix(0.72, 1.0, L) * (1.0 + 0.1 * pulse);
  float dPet = r - petalR;
  float guard = 1.0 - smoothstep(0.92, 0.99, length(p));

  // Petal colour: secondary shade toward the heart, main petal colour at the rim, bright UV streaks on the midribs.
  float tEdge = clamp(r / max(petalR, 1e-3), 0.0, 1.0);
  vec3 col = mix(c2, c0, smoothstep(0.12, 0.78, tEdge));
  float streak = pow(lobe, 10.0) * (1.0 - smoothstep(0.2, petalR, r));
  col = mix(col, c1, 0.45 * streak);
  col = mix(col, c0, 0.35 * smoothstep(0.82, 1.0, tEdge));

  // Nectar-guide bullseye: dark band, bright guide ring, bright core.
  float g = p_guide * openA * mix(0.8, 1.0, L) * (1.0 + 0.08 * pulse);
  col = mix(col, c2 * 0.7, 1.0 - smoothstep(g * 0.62, g * 0.76, r));
  col = mix(col, c1, stroke(r - g, 0.075 * mix(0.7, 1.0, L)));
  col = mix(col, c1, fillw(r - 0.16 * openA * mix(0.75, 1.0, L), 0.2));

  float aBody = fillw(dPet, 0.85) * guard;
  float h = (1.0 - S) * EDGE * 0.45 * halo(max(dPet, 0.0), 0.11) * guard;
  float a = clamp(aBody + h * (1.0 - aBody), 0.0, 1.0);
  vec3 outCol = col * (0.45 + 0.55 * L);
  outCol = mix(outCol, c1, 0.45 * pulse);
  vec3 glowCol = mix(outCol, c1, 0.3);
  outCol = a > 1e-4 ? (outCol * aBody + glowCol * h * (1.0 - aBody)) / a : outCol;
  a *= mix(0.55 + 0.45 * L, 1.0, S);
  return vec4(outCol, clamp(a, 0.0, 1.0));
}`,
});

/**
 * A ground pool of ultraviolet nectar-guide light: a disc of color with concentric bright guide rings and a pip,
 * shrinking and dimming as the flicker dips and flaring on the lock pulse.
 */
export const beePool = defineShape({
  name: 'bee-pool',
  about: 'A floor pool of UV nectar-guide light: concentric guide rings and a pip on a soft disc.',
  params: { open: 1, lit: 1, pulse: 0, solid: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float L = clamp(p_lit, 0.0, 1.0);
  float pulse = clamp(p_pulse, 0.0, 1.0);
  // Scale the drawing in from the quad border so its glow halo is never cut off by the edge of the quad.
  vec2 q = uv * 1.22;
  float r = length(q);
  float guard = 1.0 - smoothstep(0.92, 0.99, length(uv));
  float R = 0.88 * clamp(p_open, 0.2, 1.4) * mix(0.72, 1.0, L) * (1.0 + 0.08 * pulse);
  float dBody = r - R;
  float aBody = fillw(dBody, 0.9) * guard;

  float t = clamp(r / max(R, 1e-3), 0.0, 1.0);
  vec3 col = mix(c0, c1, 0.22 * smoothstep(0.3, 0.95, t));
  float ringOuter = stroke(r - R * 0.86, 0.07 * mix(0.7, 1.0, L));
  float ringMid = stroke(r - R * 0.58, 0.1 * mix(0.7, 1.0, L));
  float ringInner = stroke(r - R * 0.30, 0.085 * mix(0.7, 1.0, L));
  float pip = fillw(r - R * 0.12 * mix(0.8, 1.0, L), 0.2);
  col = mix(col, c1, ringOuter);
  col = mix(col, c1, ringMid);
  col = mix(col, c2, ringInner);
  col = mix(col, c2, pip);

  float h = (1.0 - S) * EDGE * 0.6 * halo(max(dBody, 0.0), 0.12) * guard;
  vec3 outCol = col * (0.45 + 0.55 * L);
  outCol = mix(outCol, c1, 0.35 * pulse);
  vec3 glowCol = mix(outCol, c1, 0.3);
  float a = clamp(aBody + h * (1.0 - aBody), 0.0, 1.0);
  outCol = a > 1e-4 ? (outCol * aBody + glowCol * h * (1.0 - aBody)) / a : outCol;
  a *= mix(0.55 + 0.45 * L, 1.0, S);
  return vec4(outCol, clamp(a, 0.0, 1.0));
}`,
});
