// Floor shapes for nature.moss-rune-circle. Use with space: 'ground'.
// Three composable layers: the mossy circle, the band of carved runes around it, and the sprout sigil in the centre.
// Every animated term reads U (0..1 per layer period) with whole-number turns so a loop closes seamlessly.
import { defineShape } from '../core/define.ts';

const HELPERS = `
const float MR_TAU = 6.2831853;
vec4 mrOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
float mrLine(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}
`;

/**
 * A thick ragged ring of leafy moss. Its edges are lumpy periodic noise, its body mottled cushions in the three
 * colours, and `grow` creeps the moss outwards from the inner rim (1 is a full ring, 0 nothing).
 */
export const mossRing = defineShape({
  name: 'moss-ring',
  about: 'A thick ragged ring of mossy cushions with lumpy edges, growing outwards from its inner rim.',
  params: { outer: 0.82, band: 0.4, rough: 1, clumps: 1, grow: 1, phase: 0 },
  glsl: `
float mrPolar(float ang, float freq, float seed) {
  return vnoise(vec2(cos(ang), sin(ang)) * freq + vec2(seed, seed * 1.73));
}
vec4 shape(vec2 uv) {
  float grow = clamp(p_grow, 0.0, 1.0);
  if (grow <= 0.001) return vec4(0.0);
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float ph = p_phase * 37.0;
  float ro = p_outer;
  float ri = max(0.07, p_outer - p_band);
  float e1 = mrPolar(ang, 2.4, 5.1 + ph);
  float e2 = mrPolar(ang, 5.1, 19.3 + ph);
  float e3 = mrPolar(ang, 2.9, 31.7 + ph);
  float e4 = mrPolar(ang, 6.3, 47.9 + ph);
  float ga = 0.065 * p_rough;
  float rOut = ro * (1.0 + ga * (0.62 * (e1 - 0.5) + 0.55 * (e2 - 0.5)));
  float rIn = ri * (1.0 + ga * (0.7 * (e3 - 0.5) + 0.5 * (e4 - 0.5)));
  // The moss creeps outwards from its inner rim as grow goes 0 -> 1.
  float front = mix(rIn - 0.012, rOut + 0.06, grow);
  vec2 tp = uv * 4.6 + vec2(ph * 0.31, ph * 0.17);
  float n1 = vnoise(tp * 0.78 + 3.7);
  float n2 = vnoise(tp * 1.85 - 7.1);
  float n3 = vnoise(tp * 4.6 + 11.3);
  float lump = n2 * 0.6 + n3 * 0.4 - 0.5;
  float d = max(max(r - rOut, rIn - r), r - front);
  d += (n3 - 0.5) * 0.034 * p_rough;
  d -= lump * 0.05 * p_clumps;
  if (d > 0.16) return vec4(0.0);
  float cov = fillw(d, 0.45);
  if (cov <= 0.001) return vec4(0.0);
  float mossMix = clamp(0.55 * n1 + 0.45 * n2, 0.0, 1.0);
  float spot = smoothstep(0.5, 0.72, n2 * 0.6 + n3 * 0.4);
  vec3 moss = mix(c2, c0, smoothstep(0.22, 0.78, mossMix));
  moss = mix(moss, c1, spot * 0.36);
  moss *= 0.55 + 0.32 * n3;
  float ed = min(rOut - r, r - rIn);
  float rimShade = 1.0 - smoothstep(0.0, 0.075, ed);
  moss = mix(moss, c2, rimShade * 0.38) * (1.0 - 0.18 * rimShade);
  moss = inked(moss, d);
  return vec4(moss, cov);
}`,
});

/**
 * A band of eight original angular runes carved around the circle, a thin rim circle and small ticks between the
 * runes. A travelling highlight lights each rune in turn; `power` scales every line weight (0 draws nothing).
 */
export const runeBand = defineShape({
  name: 'moss-rune-band',
  about: 'A band of angular carved runes around the circle, lit in turn by a travelling glow, with a rim and ticks.',
  params: { outer: 0.86, band: 0.62, room: 0.13, glyphs: 10, stroke: 0.017, rim: 0.012, sweep: 1, phase: 0, scale: 1, power: 1, solid: 0 },
  glsl: `${HELPERS}
float mrGlyph(vec2 q, float w, float h, int g) {
  float d = 1e3;
  if (g == 0) {
    d = min(d, mrLine(q, vec2(0.0, -h), vec2(0.0, 0.34 * h)));
    d = min(d, mrLine(q, vec2(0.0, 0.1 * h), vec2(-w, 0.94 * h)));
    d = min(d, mrLine(q, vec2(0.0, 0.1 * h), vec2(w, 0.94 * h)));
  } else if (g == 1) {
    d = min(d, mrLine(q, vec2(0.0, 0.92 * h), vec2(0.0, -0.34 * h)));
    d = min(d, mrLine(q, vec2(0.0, -0.08 * h), vec2(-w, -0.94 * h)));
    d = min(d, mrLine(q, vec2(0.0, -0.08 * h), vec2(w, -0.94 * h)));
  } else if (g == 2) {
    d = min(d, mrLine(q, vec2(0.0, h), vec2(w, 0.0)));
    d = min(d, mrLine(q, vec2(w, 0.0), vec2(0.0, -h)));
    d = min(d, mrLine(q, vec2(0.0, -h), vec2(-w, 0.0)));
    d = min(d, mrLine(q, vec2(-w, 0.0), vec2(0.0, h)));
  } else if (g == 3) {
    d = min(d, mrLine(q, vec2(-w, 0.0), vec2(-0.38 * w, 0.8 * h)));
    d = min(d, mrLine(q, vec2(-0.38 * w, 0.8 * h), vec2(0.38 * w, 0.8 * h)));
    d = min(d, mrLine(q, vec2(0.38 * w, 0.8 * h), vec2(w, 0.0)));
    d = min(d, mrLine(q, vec2(w, 0.0), vec2(0.38 * w, -0.8 * h)));
    d = min(d, mrLine(q, vec2(0.38 * w, -0.8 * h), vec2(-0.38 * w, -0.8 * h)));
    d = min(d, mrLine(q, vec2(-0.38 * w, -0.8 * h), vec2(-w, 0.0)));
    d = min(d, mrLine(q, vec2(0.0, -0.52 * h), vec2(0.0, 0.52 * h)));
  } else if (g == 4) {
    d = min(d, mrLine(q, vec2(0.0, -h), vec2(0.0, h)));
    d = min(d, mrLine(q, vec2(0.0, 0.04 * h), vec2(-w, 0.62 * h)));
    d = min(d, mrLine(q, vec2(0.0, -0.44 * h), vec2(w, 0.06 * h)));
  } else if (g == 5) {
    d = min(d, mrLine(q, vec2(-0.64 * w, -h), vec2(-0.64 * w, h)));
    d = min(d, mrLine(q, vec2(0.64 * w, -h), vec2(0.64 * w, h)));
    d = min(d, mrLine(q, vec2(-0.64 * w, 0.16 * h), vec2(0.64 * w, -0.16 * h)));
  } else if (g == 6) {
    d = min(d, mrLine(q, vec2(0.72 * w, -h), vec2(0.72 * w, h)));
    d = min(d, mrLine(q, vec2(0.72 * w, h), vec2(-0.72 * w, h)));
    d = min(d, mrLine(q, vec2(-0.72 * w, h), vec2(-0.72 * w, -0.24 * h)));
    d = min(d, mrLine(q, vec2(-0.72 * w, -0.24 * h), vec2(0.3 * w, -0.24 * h)));
    d = min(d, mrLine(q, vec2(0.3 * w, -0.24 * h), vec2(0.3 * w, 0.4 * h)));
  } else {
    d = min(d, mrLine(q, vec2(-0.74 * w, -h), vec2(0.74 * w, h)));
    d = min(d, mrLine(q, vec2(0.74 * w, -h), vec2(-0.74 * w, h)));
    d = min(d, mrLine(q, vec2(-w, 0.0), vec2(w, 0.0)));
  }
  return d;
}
vec4 shape(vec2 uv) {
  float power = clamp(p_power, 0.0, 1.0);
  if (power <= 0.002) return vec4(0.0);
  float S = clamp(p_solid, 0.0, 1.0);
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float rOut = p_outer;
  float rMid = p_band;
  float cutW = PIXEL > 0.0 ? 0.0035 : 0.55 * 0.7071 * length(fwidth(uv)) + 1e-5;
  float edgeFade = 1.0 - smoothstep(0.9, 0.99, r);

  float n = max(3.0, floor(p_glyphs + 0.5));
  float cell = MR_TAU / n;
  float rot = MR_TAU * p_phase;
  float sweepAng = MR_TAU * (p_sweep * U + p_phase * 1.37) + rot;
  float sweepOn = step(0.5, abs(p_sweep));

  // Outer rim circle and a tick on the inner side of the band at each glyph boundary.
  float rimRaw = p_rim * power;
  float rimLit = sweepOn * pow(0.5 + 0.5 * cos(ang - sweepAng), 4.0);
  float wr = rimRaw * (0.9 + 0.3 * rimLit);
  float dRim = abs(r - rOut);
  float rel = ang - rot;
  float boundary = floor(rel / cell + 0.5) * cell + rot;
  vec2 brad = vec2(cos(boundary), sin(boundary));
  vec2 btan = vec2(-brad.y, brad.x);
  vec2 bd = uv - (rOut - 0.055) * brad;
  vec2 bq = vec2(dot(bd, btan), dot(bd, brad));
  float dTick = mrLine(bq, vec2(0.0, -0.03), vec2(0.0, 0.03));
  float tickW = rimRaw * 0.6;
  float tickLit = sweepOn * pow(0.5 + 0.5 * cos(boundary - sweepAng), 4.0);

  // Glyph in its own cell on the band, turned to face outwards.
  float idx = floor((ang - rot) / cell + 0.5);
  float id = mod(idx, n);
  float ca = idx * cell + rot;
  vec2 rad = vec2(cos(ca), sin(ca));
  vec2 tanv = vec2(-rad.y, rad.x);
  vec2 delta = uv - rMid * rad;
  vec2 q = vec2(dot(delta, tanv), dot(delta, rad));
  float gh = min(p_room, rMid * cell * 0.35) * p_scale;
  float gw = gh * 0.72;
  int g = int(mod(id, 8.0) + 0.001);
  float dLine = mrGlyph(q, gw, gh, g);
  float lit = sweepOn * pow(0.5 + 0.5 * cos(ca - sweepAng), 4.0);
  float rawW = p_stroke * (1.0 + 0.26 * lit) * power;
  float w = rawW;

  float onG = step(mix(1e-5, cutW, S), rawW);
  float onR = step(mix(1e-5, cutW, S), rimRaw);
  float onT = step(mix(1e-5, cutW, S), tickW * 0.6);

  float dG = dLine - w;
  float aaG = 0.65 * fwidth(dG) + 1e-4;
  float solidG = PIXEL > 0.0 ? step(dG, 0.0) : (1.0 - smoothstep(-aaG, aaG, dG));
  float softG = max(stroke(dLine, w), EDGE * (0.24 + 0.44 * lit) * halo(max(dG, 0.0), w * 2.6 + 0.025) * edgeFade);
  float covG = mix(softG, solidG, S) * onG;

  float dR = dRim - wr;
  float aaR = 0.65 * fwidth(dR) + 1e-4;
  float solidR = PIXEL > 0.0 ? step(dR, 0.0) : (1.0 - smoothstep(-aaR, aaR, dR));
  float softR = max(stroke(dRim, wr), EDGE * (0.32 + 0.55 * rimLit) * halo(max(dR, 0.0), wr * 3.4 + 0.028) * edgeFade);
  float covR = mix(softR, solidR, S) * onR;

  float dT = dTick - tickW;
  float aaT = 0.65 * fwidth(dT) + 1e-4;
  float solidT = PIXEL > 0.0 ? step(dT, 0.0) : (1.0 - smoothstep(-aaT, aaT, dT));
  float softT = max(stroke(dTick, tickW), EDGE * (0.25 + 0.5 * tickLit) * halo(max(dT, 0.0), tickW * 3.0 + 0.02) * edgeFade);
  float covT = mix(softT, solidT, S) * onT;

  float alt = step(0.5, mod(id, 2.0));
  vec3 rest = mix(c0, c2, 0.25 + 0.55 * alt);
  vec3 rgbG = mix(rest, c1, clamp(lit * 0.88 + 0.12 * EDGE, 0.0, 1.0));
  if (S > 0.5 && PIXEL < 0.5) {
    float inkD = dG * clamp(0.16 / max(w, 0.001), 1.0, 9.0);
    rgbG = inked(rgbG, inkD);
  }
  vec3 rgbR = mix(mix(c0, c1, 0.35), c1, clamp(rimLit * 0.85, 0.0, 1.0));
  if (S > 0.5 && PIXEL < 0.5) {
    float inkD = dR * clamp(0.14 / max(wr, 0.001), 1.0, 9.0);
    rgbR = inked(rgbR, inkD);
  }
  vec3 rgbT = mix(c0, c1, 0.3 + 0.5 * tickLit);
  vec4 col = mrOver(vec4(rgbT, covT), vec4(rgbR, covR));
  col = mrOver(vec4(rgbG, covG), col);
  return col;
}`,
});

/**
 * The inner glowing ring with four cardinal pips around a three-leaf sprout emblem. It breathes once per loop.
 */
export const mossSigil = defineShape({
  name: 'moss-sigil',
  about: 'A thin glowing inner ring with four pips around a three-leaf sprout emblem.',
  params: { ring: 0.36, stroke: 0.014, size: 1, power: 1, phase: 0, solid: 0 },
  glsl: `${HELPERS}
float mrLeaf(vec2 p, vec2 c, float a, float rx, float ry) {
  vec2 q = rot2(-a) * (p - c);
  return (length(q / vec2(rx, ry)) - 1.0) * min(rx, ry);
}
vec4 shape(vec2 uv) {
  float power = clamp(p_power, 0.0, 1.0);
  if (power <= 0.002) return vec4(0.0);
  float S = clamp(p_solid, 0.0, 1.0);
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float glow = pow(0.5 + 0.5 * cos(MR_TAU * (U + p_phase)), 2.0);
  float cutW = PIXEL > 0.0 ? 0.0035 : 0.55 * 0.7071 * length(fwidth(uv)) + 1e-5;
  float edgeFade = 1.0 - smoothstep(0.9, 0.99, r);
  float rawW = p_stroke * power * (0.92 + 0.22 * glow);
  float on = step(mix(1e-5, cutW, S), rawW);

  // Inner ring.
  float dRing = abs(r - p_ring);
  float aaR = 0.65 * fwidth(dRing) + 1e-4;
  float solidRing = PIXEL > 0.0 ? step(dRing - rawW, 0.0) : (1.0 - smoothstep(-aaR, aaR, dRing - rawW));
  float softRing = max(stroke(dRing, rawW), EDGE * (0.26 + 0.34 * glow) * halo(max(dRing - rawW, 0.0), rawW * 3.0 + 0.03) * edgeFade);
  float covRing = mix(softRing, solidRing, S) * on;
  vec3 rgbRing = mix(mix(c0, c2, 0.35), c1, glow * 0.45);
  if (S > 0.5 && PIXEL < 0.5) {
    float inkD = (dRing - rawW) * clamp(0.12 / max(rawW, 0.001), 1.0, 9.0);
    rgbRing = inked(rgbRing, inkD);
  }

  // Four cardinal pips on the ring.
  float per = MR_TAU / 4.0;
  float pidx = floor(ang / per + 0.5);
  float pa = pidx * per;
  vec2 prad = vec2(cos(pa), sin(pa));
  float dPip = length(uv - p_ring * prad) - 0.026 * power * (0.8 + 0.3 * glow);
  float aaP = 0.65 * fwidth(dPip) + 1e-4;
  float solidP = PIXEL > 0.0 ? step(dPip, 0.0) : (1.0 - smoothstep(-aaP, aaP, dPip));
  float softP = max(fillw(dPip, 0.06), EDGE * (0.3 + 0.4 * glow) * halo(max(dPip, 0.0), 0.05) * edgeFade);
  float covPip = mix(softP, solidP, S) * on;
  vec3 rgbPip = mix(c0, c1, 0.3 + 0.5 * glow);

  // Sprout emblem: a short stem, two side leaves and a top bud, scaled by size.
  float es = max(p_size, 0.05);
  vec2 e = uv / es;
  float dStem = (mrLine(e, vec2(0.0, -0.25), vec2(0.0, 0.14)) - 0.017) * es;
  float dL = mrLeaf(e, vec2(-0.095, 0.085), 2.45, 0.112, 0.045) * es;
  float dR = mrLeaf(e, vec2(0.095, 0.085), 0.69, 0.112, 0.045) * es;
  float dBud = mrLeaf(e, vec2(0.0, 0.215), 1.57, 0.088, 0.044) * es;
  float bodyD = min(min(dStem, dL), min(dR, dBud));
  float aaB = 0.65 * fwidth(bodyD) + 1e-4;
  float solidB = PIXEL > 0.0 ? step(bodyD, 0.0) : (1.0 - smoothstep(-aaB, aaB, bodyD));
  float softB = max(fillw(bodyD, 0.1), EDGE * (0.22 + 0.4 * glow) * halo(max(bodyD, 0.0), 0.075) * edgeFade);
  float covBody = mix(softB, solidB, S) * on;
  vec3 rgbBody = mix(c0, c1, clamp(0.06 + 0.32 * glow, 0.0, 1.0));
  if (S > 0.5 && PIXEL < 0.5) {
    float inkD = bodyD * clamp(0.11 / max(0.05 * es, 0.001), 1.0, 7.0);
    rgbBody = inked(rgbBody, inkD);
  }

  vec4 col = mrOver(vec4(rgbPip, covPip), vec4(rgbRing, covRing));
  col = mrOver(vec4(rgbBody, covBody), col);
  return col;
}`,
});
