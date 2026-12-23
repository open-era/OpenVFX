// Custom shapes for earth.gravel-trap-runoff: a fanned tyre-churned gravel skid bed and a leaping gravel roost fan.
import { defineShape } from '../core/define.ts';

/**
 * A flared, ragged tyre-churned gravel bed furrow widening from the wheel bite at left out into a fanned stone skid
 * patch at right, with twin scooped grooves and scattered outer pebbles.
 * Strictly solid on flat themes (zero translucent paint) and comfortably inside [-0.74..0.74].
 */
export const gravelBed = defineShape({
  name: 'gravel-bed',
  about: 'A flared tyre-churned gravel skid bed widening along +x with scooped tread ruts and crushed-stone texture. c0 raised stone berms, c1 kerb-edge gravel highlights, c2 deep scooped rut.',
  params: { cut: 0.8, bloom: 0.65 },
  glsl: `float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec4 shape(vec2 uv) {
  float prog = clamp(p_cut, 0.15, 1.0);
  float x0 = -0.58;
  float x1 = mix(-0.10, 0.66, prog);
  float t = clamp((uv.x - x0) / max(x1 - x0, 0.1), 0.0, 1.0);

  // Widening fan-shaped churned gravel patch: narrow at wheel entry, flaring out as stones scatter.
  float midX = 0.5 * (x0 + x1);
  float halfL = max(0.5 * (x1 - x0) - 0.10, 0.02);
  float halfW = mix(0.16, 0.44, pow(t, 0.72));
  vec2 q = vec2(abs(uv.x - midX) - halfL, abs(uv.y) - max(halfW - 0.10, 0.02));
  float dFan = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.10;

  // Ragged crushed-rock perimeter grain so the bed reads as loose gravel, never a smooth geometric capsule.
  float grain = hash21(floor((uv + vec2(1.0)) * 20.0 + floor(SEED * 37.0)));
  float wave = 0.045 * sin(uv.x * 16.0 + uv.y * 12.0 + SEED * 6.2831853);
  float dBed = dFan + (grain - 0.5) * 0.075 + wave * 0.5;

  // Inner scooped twin tyre-tread grooves carved down the middle of the bed.
  float grooveY = abs(abs(uv.y) - mix(0.06, 0.16, t));
  float inGroove = (1.0 - smoothstep(0.02, 0.09, grooveY)) * smoothstep(0.0, 0.15, t) * (1.0 - smoothstep(0.72, 1.0, t));
  // Bright pushed-up outer gravel berms & scattered lip pebbles along the flared fan edge.
  float rimBerm = (1.0 - smoothstep(0.02, 0.18, abs(abs(uv.y) - halfW * 0.82))) * smoothstep(0.08, 0.35, t);
  float kerbLip = (1.0 - smoothstep(0.0, 0.18, t)) * step(0.5, fract((uv.y + 0.5) * 5.0));

  float isSoft = step(0.2, EDGE);
  float bodyA = fillw(dBed, 0.2);
  float haloA = EDGE * 0.36 * p_bloom * halo(max(dBed, 0.0), 0.10);
  float a = mix(bodyA, max(bodyA, haloA), isSoft);

  float pebbleLight = smoothstep(0.58, 0.92, grain);
  vec3 col = mix(c0, c2, clamp(inGroove * 0.85 + (1.0 - pebbleLight) * 0.25, 0.0, 0.9));
  col = mix(col, c1, clamp(rimBerm * pebbleLight * 0.85 + kerbLip * 0.78, 0.0, 0.95));
  return vec4(inked(col, dBed), a);
}`,
});

/**
 * A leaping arched fan of sprayed gravel grit kicking high and forward along +x off a biting wheel.
 * Strictly solid on flat themes (zero translucent ghosting) and comfortably inside [-0.74..0.74].
 */
export const roostArc = defineShape({
  name: 'roost-arc',
  about: 'A curved rooster-tail spray fan of gravel grit arcing upward and forward along +x. c0 roost body, c1 sunlit inner spray, c2 bright outer crest.',
  params: { lift: 0.65, thin: 0, bloom: 0.74 },
  glsl: `float segD(vec2 p, vec2 a, vec2 b, float r0, float r1) {
  vec2 ba = b - a;
  float h = clamp(dot(p - a, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(p - a - ba * h) - mix(r0, r1, h);
}

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec4 shape(vec2 uv) {
  float lf = clamp(p_lift, 0.15, 1.0);
  float shrink = clamp(1.0 - p_thin, 0.0, 1.0);
  float s = 0.28 + 0.72 * shrink;

  // Dynamic arched rooster-tail fan leaping high from (-0.58, -0.36) and cresting forward along +x.
  vec2 origin = vec2(-0.58, -0.36);
  vec2 midHi = vec2(-0.10, mix(0.04, 0.44, lf));
  vec2 tipHi = vec2(0.56, mix(-0.02, 0.34, lf));
  vec2 midLo = vec2(0.04, mix(-0.16, 0.12, lf));
  vec2 tipLo = vec2(0.64, mix(-0.24, -0.02, lf));

  float d1 = segD(uv, origin, midHi, 0.065 * s, 0.155 * s);
  d1 = smin(d1, segD(uv, midHi, tipHi, 0.155 * s, 0.03 * s), 0.06);
  float d2 = segD(uv, origin + vec2(0.06, 0.02), midLo, 0.058 * s, 0.12 * s);
  d2 = smin(d2, segD(uv, midLo, tipLo, 0.12 * s, 0.026 * s), 0.055);
  float d = smin(d1, d2, 0.065);

  float isSoft = step(0.2, EDGE);
  float bodyA = fillw(d, 0.2);
  float haloA = EDGE * 0.46 * p_bloom * halo(max(d, 0.0), 0.11);
  float flatCut = step(0.18, shrink);
  float a = mix(bodyA * flatCut, max(bodyA, haloA) * shrink, isSoft);

  float outerCrest = smoothstep(-0.22, 0.44, uv.x) * smoothstep(-0.2, 0.32, uv.y);
  float rootFlash = (1.0 - smoothstep(0.0, 0.42, length(uv - origin)));
  vec3 col = mix(c0, c2, outerCrest * 0.88);
  col = mix(col, c1, rootFlash * 0.78);
  return vec4(inked(col, d), a);
}`,
});
