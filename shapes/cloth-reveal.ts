// Shapes for arcane.cloth-lift-circles: a draped cloth whose wavy hem lifts and curls upward to uncover a
// floor of concentric rings beneath it.
import { defineShape } from '../core/define.ts';

/**
 * The lifting cloth. A square of fabric with soft rippling edges and vertical pleats; its lower hem rises and
 * curls over in a rolled lip as progress goes 0 to 1, narrowing upward until nothing is left.
 *
 * Paint with color 'primary', color2 'secondary', color3 'accent': c0 fills the deep pleat valleys, c1 the lit
 * fold ridges, c2 the rolled hem. `solid` 1 selects stepped shading for flat themes; otherwise it is smooth.
 */
export const clothLift = defineShape({
  name: 'cloth-lift',
  about: 'A draped square of cloth with pleats and a rolled hem that lifts upward and curls away to uncover what lies beneath.',
  params: { progress: 0, folds: 5.5, billow: 0.55, curl: 0.6, solid: 0, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float p = clamp(p_progress, 0.0, 1.0);
  float x = uv.x;
  float y = uv.y;
  float sd = p_seed * 6.2831853;
  // Wavy cloth bounds: a square sheet that gathers inward a little as it is drawn up.
  float span = (0.925 - 0.085 * p * p) + 0.034 * sin(3.3 * y + sd + 1.2 * p) + 0.014 * sin(5.9 * y - sd * 0.6);
  float topY = 0.925 + 0.028 * sin(2.7 * x + sd * 0.8 + 0.9 * p) + 0.012 * sin(5.1 * x - sd);
  // Lifting hem: one side leads, the middle bows up, the edges trail and flutter as it rises.
  float base = mix(-0.96, 1.14, p);
  float g = 0.35 + 0.65 * p;
  float lead = (0.23 * (1.0 - x * x) + 0.075 * sin(sd + 1.1) * x) * p_billow;
  float fl = (0.065 * sin(4.5 * x + sd + 6.6 * p) + 0.032 * sin(7.8 * x - 1.7 * sd + 11.0 * p)) * p_billow;
  float hem = base + (lead + fl) * g;
  float dEdge = max(max(abs(x) - span, hem - y), y - topY);
  float body = fillw(dEdge, 0.12);
  if (body <= 0.0) return vec4(0.0);

  float dh = y - hem;
  // Rolled hem lip along the lifting edge, with a darker crease just above it.
  float rollW = (0.07 + 0.155 * p_curl) * (0.8 + 0.2 * sin(3.3 * x + sd + 4.0 * p));
  float inRoll = 1.0 - smoothstep(rollW * 0.72, rollW, dh);
  float crease = smoothstep(rollW, rollW * 1.3, dh) * (1.0 - smoothstep(rollW * 1.3, rollW * 1.9, dh));

  // Vertical pleats, swaying gently and bunching as the cloth gathers upward.
  float v = clamp(dh / max(0.08, topY - hem), 0.0, 1.0);
  float sn = (x + 0.075 * p_billow * p * sin(2.4 * y + sd + 1.4 * p)) / max(span, 0.35);
  float phase = 3.14159265 * p_folds * sn + (0.45 + 1.25 * p) * sin(2.7 * y + sd + 2.2 * p * p_billow) + sd;
  float pinch = 1.0 - 0.22 * sn * sn * (0.4 + 0.6 * p);
  float wv = 0.5 + 0.5 * sin(phase * pinch) + 0.12 * sin(2.0 * phase + 0.8);
  float lit = smoothstep(0.08, 0.94, wv);
  float band = 0.5 + 0.5 * cos(4.2 * v + 2.3 * sn * p_billow - 1.7 * p);
  float cel = max(step(0.5, p_solid), 1.0 - smoothstep(0.1, 0.4, EDGE));
  lit = mix(0.48, lit, 0.86);
  if (cel > 0.5) lit = floor(lit * 3.0 + 0.5) / 3.0;
  float weave = 0.5 + 0.5 * sin(44.0 * sn + 15.0 * v) * sin(27.0 * v - 11.0 * sn);
  float light = clamp(0.12 + 0.72 * lit + 0.14 * band + 0.03 * weave * (1.0 - cel), 0.0, 1.0);
  if (cel > 0.5) light = floor(light * 3.0 + 0.5) / 3.0;

  vec3 dye = mix(c0, c1, light);
  float rollHi = 1.0 - smoothstep(0.0, rollW * 0.62, dh);
  dye = mix(dye, c2, clamp(inRoll * 0.86, 0.0, 1.0));
  dye = mix(dye, c1, rollHi * 0.36);
  dye *= (1.0 - 0.26 * crease) * (0.74 + 0.26 * light);
  return vec4(inked(dye, dEdge), body);
}`,
});

/**
 * The circle pattern revealed underneath: evenly spaced concentric rings, a ring of radial ticks between the
 * outer rings, a bead ring of small dots and a small center ring. It grows radially from the center and thins
 * away cleanly so flat themes never leave a ghost.
 *
 * Paint with color 'primary', color2 'accent', color3 'secondary': c0 and c1 alternate on the rings, c1 on the
 * beads, c2 on the ticks and the outer glow mix.
 */
export const indigoRings = defineShape({
  name: 'indigo-rings',
  about: 'Concentric circular rings with radial ticks, a bead ring and a center ring, growing outward and thinning cleanly away.',
  params: { radius: 0.82, inner: 0.3, rings: 4, width: 0.04, ticks: 16, turn: 0, draw: 1, fade: 0, pulse: 0, solid: 0, bloom: 1, seed: 0 },
  glsl: `float irLine(float d, float w, float aa) {
  float on = step(max(0.002, aa * 1.05), w);
  if (PIXEL > 0.0) return step(abs(d), max(w, 0.5 * PIXEL)) * on;
  return (1.0 - smoothstep(w - aa, w + aa, abs(d))) * on;
}
float irDot(float d, float aa) {
  if (PIXEL > 0.0) return step(d, 0.0);
  return 1.0 - smoothstep(-aa, aa, d);
}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float wf = 1.0 - clamp(p_fade, 0.0, 1.0);
  if (p_width * wf < 0.001 || p_draw <= 0.001 || p_fade >= 0.999) return vec4(0.0);

  float r = length(uv);
  float rot = TURN * (p_turn + p_seed);
  vec2 q = rot2(-rot) * uv;
  float qa = atan(q.y, q.x);

  float R = max(p_radius, 0.2);
  float Rin = clamp(p_inner, 0.07, R * 0.7);
  float N = max(2.0, floor(p_rings + 0.5));
  float sp = (R - Rin) / max(N - 1.0, 1.0);

  float uvPx = max(length(fwidth(uv)) * 0.55, 0.0018);
  float revR = p_draw * (R + 0.05);
  float rev = mix(1.0 - smoothstep(revR - 0.05, revR + 0.02, r), step(r, revR), S);
  if (rev <= 0.0) return vec4(0.0);

  float pulseAmt = clamp(p_pulse, 0.0, 1.0);
  float pulse = 1.0 + 0.35 * pulseAmt;

  // Evenly spaced concentric rings from inner to outer. Outer and inner rings are heavier.
  float t = (r - Rin) / sp;
  float idx = clamp(floor(t + 0.5), 0.0, N - 1.0);
  float rRing = Rin + idx * sp;
  float dRing = abs(r - rRing);
  float heavy = max(step(N - 1.5, idx), 1.0 - step(0.5, idx));
  float ringW = p_width * mix(0.74, 1.32, heavy) * wf * (1.0 + 0.12 * pulseAmt);
  float cRing = irLine(dRing, ringW, uvPx) * rev;
  float alt = step(0.5, mod(idx + 1.0, 2.0));
  vec3 ringCol = mix(c0, c1, alt);

  // Radial ticks between the outer rings.
  float tn = max(4.0, floor(p_ticks + 0.5));
  float tcell = TURN / tn;
  float tk = floor(qa / tcell + 0.5);
  float tca = tk * tcell;
  vec2 trad = vec2(cos(tca), sin(tca));
  vec2 ttan = vec2(-trad.y, trad.x);
  vec2 tq = vec2(dot(q, ttan), dot(q, trad));
  float rTickHi = R - p_width * 1.12;
  float rTickLo = max(Rin, R - max(sp * 0.62, p_width * 2.6));
  float hasTick = step(p_width * 1.15, rTickHi - rTickLo);
  float along = clamp(tq.y, rTickLo, rTickHi);
  float dTick = length(vec2(tq.x, tq.y - along));
  float tickW = p_width * 0.55 * wf;
  float cTick = irLine(dTick, tickW, uvPx) * rev * hasTick;

  // Bead ring of small dots just inside the innermost ring.
  float beadR = Rin * 0.58;
  float bn = max(3.0, floor(p_ticks * 0.5 + 0.5));
  float bcell = TURN / bn;
  float bk = floor(qa / bcell + 0.5);
  float bca = bk * bcell;
  vec2 bc = beadR * vec2(cos(bca), sin(bca));
  float dotR = p_width * 1.05 * wf;
  float dBead = length(q - bc) - dotR;
  float cBead = irDot(dBead, uvPx) * step(0.004, dotR) * rev;

  // Small central ring.
  float rCore = Rin * 0.24;
  float coreW = p_width * 1.0 * wf;
  float cCore = irLine(abs(r - rCore), coreW, uvPx) * rev;

  float cov = max(max(cRing, cTick), max(cBead, cCore));
  vec3 fg = ringCol;
  fg = mix(fg, c2, clamp(cTick, 0.0, 1.0));
  fg = mix(fg, c1, clamp(cBead, 0.0, 1.0));
  fg = mix(fg, c0, clamp(cCore, 0.0, 1.0));

  // Soft bloom on themes with soft edges; flat themes draw solid strokes only.
  float gl = (1.0 - S) * EDGE * p_bloom * wf;
  float bloomW = 0.05 * wf + p_width * 2.4;
  float gRing = halo(max(dRing - ringW, 0.0), bloomW + ringW) * (1.0 - smoothstep(0.3, 0.85, max(0.0, r - R)));
  float gTick = halo(max(dTick - tickW, 0.0), bloomW * 0.8 + tickW) * hasTick;
  float gBead = halo(max(dBead, 0.0), bloomW * 0.7 + dotR);
  float gCore = halo(max(abs(r - rCore) - coreW, 0.0), bloomW * 0.8 + coreW);
  float quadFade = 1.0 - smoothstep(0.88, 0.99, r);
  float bloomA = gl * 0.55 * (0.72 + 0.5 * pulseAmt) * max(max(gRing, gTick), max(gBead, gCore)) * rev * quadFade * pulse;

  vec3 glowCol = mix(c0, c1, 0.35);
  vec3 col = mix(glowCol, fg, clamp(cov, 0.0, 1.0)) * pulse;
  return vec4(col, max(cov, clamp(bloomA, 0.0, 1.0)));
}`,
});
