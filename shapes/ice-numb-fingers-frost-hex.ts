// Custom shapes for ice.numb-fingers-frost-hex: a frosted splayed hand with glowing
// numb fingertips, a six-pointed frost-hex sigil ring, and a crystalline fingertip rime star.
import { defineShape } from '../core/define.ts';

/** Stylized frost-cursed hand with spreading icy pallor and 2..5 glowing numb fingertips. */
export const frostHand = defineShape({
  name: 'frost-hand',
  about: 'A frost-hexed hand silhouette: c0 chilled palm and wrist, c1 creeping icy pallor, c2 glowing fingertip core.',
  params: {
    /** Radiance and size of the frost glow gathering at the lit fingertips (0.3..1.9). */
    glow: 1,
    /** How far the icy c1 pallor creeps down from the fingertips toward the wrist (0.08..1). */
    pallor: 0.62,
    /** Number of fingertips lit with the active frost-hex tip glow (2..5). */
    tips: 5,
    /** Subtle chilled finger-curl stiffness flex (0..1). */
    curl: 0.3,
  },
  glsl: `float sdSeg(vec2 p, vec2 a, vec2 b, float r0, float r1) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  float r = mix(r0, r1, h);
  return length(pa - ba * h) - r;
}

float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  // Generous 1.44x quad margin so soft fingertip glows never touch the quad border.
  vec2 q = uv * 1.44;
  float gl = clamp(p_glow, 0.25, 1.9);
  float pallor = clamp(p_pallor, 0.08, 1.0);
  float tips = clamp(floor(p_tips + 0.5), 2.0, 5.0);
  float curl = clamp(p_curl, 0.0, 1.0) * 0.045;

  // Palm & gently tapered wrist base anchored below the knuckles.
  float dPalm = sdRoundBox(q - vec2(0.0, -0.22), vec2(0.28, 0.24), 0.13);
  float dWrist = sdSeg(q, vec2(0.0, -0.40), vec2(0.0, -0.66), 0.17, 0.13);

  // Five well-spaced fingers fanning upward so each finger reads cleanly even in pixel art.
  // Tip order by priority: 0=middle, 1=index, 2=ring, 3=pinky, 4=thumb.
  vec2 tMid   = vec2(0.00, 0.65 - curl);
  vec2 tIdx   = vec2(-0.24, 0.57 - curl * 0.9);
  vec2 tRing  = vec2(0.24, 0.55 - curl * 0.9);
  vec2 tPinky = vec2(0.44, 0.35 - curl * 0.7);
  vec2 tThumb = vec2(-0.48, 0.08 - curl * 0.5);

  float dMid   = sdSeg(q, vec2(0.00, -0.02), tMid,   0.072, 0.056);
  float dIdx   = sdSeg(q, vec2(-0.18, -0.04), tIdx,   0.070, 0.054);
  float dRing  = sdSeg(q, vec2(0.18, -0.05), tRing,  0.068, 0.052);
  float dPinky = sdSeg(q, vec2(0.28, -0.13), tPinky, 0.060, 0.046);
  float dThumb1 = sdSeg(q, vec2(-0.22, -0.24), vec2(-0.36, -0.08), 0.088, 0.070);
  float dThumb2 = sdSeg(q, vec2(-0.36, -0.08), tThumb, 0.070, 0.054);
  float dThumb = min(dThumb1, dThumb2);

  float dHand = min(min(dPalm, dWrist), min(min(dMid, dIdx), min(dRing, min(dPinky, dThumb))));

  // Active fingertip glow orbs (always middle + index for tips>=2, then ring, pinky, thumb).
  float tipR = 0.062 + 0.042 * gl;
  float dTips = min(length(q - tMid) - tipR, length(q - tIdx) - tipR);
  if (tips >= 2.5) dTips = min(dTips, length(q - tRing) - tipR);
  if (tips >= 3.5) dTips = min(dTips, length(q - tPinky) - tipR * 0.92);
  if (tips >= 4.5) dTips = min(dTips, length(q - tThumb) - tipR * 0.95);

  float dHandUv = dHand / 1.44;
  float dTipsUv = dTips / 1.44;
  float dAllUv = min(dHandUv, dTipsUv);

  // Crisp soft edge so the palm and fingers stay uniformly lit without a medial-axis hotspot in soft themes.
  float bodyA = fillw(dAllUv, 0.35);
  float haloR = clamp(0.09 + 0.11 * gl, 0.07, 0.27);
  float tipHalo = EDGE * (0.48 + 0.38 * clamp(gl * 0.7, 0.25, 1.1)) * halo(max(dTipsUv, 0.0), haloR);
  float handHalo = EDGE * 0.40 * halo(max(dHandUv, 0.0), 0.085);
  float a = clamp(max(bodyA, max(tipHalo, handHalo)), 0.0, 1.0);
  if (a <= 0.003) return vec4(0.0);

  // c0 deep chilled palm/wrist -> c1 icy pallor creeping down from fingertips by p_pallor -> c2 hot frost tip bead.
  float along = clamp((q.y + 0.66) / 1.30, 0.0, 1.0);
  float cut = 1.0 - pallor * 0.88;
  float iceWash = (EDGE < 0.2) ? step(cut, along) : smoothstep(cut - 0.14, cut + 0.14, along);
  vec3 col = mix(c0, c1, iceWash);

  float tipFill = fillw(dTipsUv, 0.07);
  float coreDot = fillw((dTips + tipR * 0.48) / 1.44, 0.08);
  float isTipGlow = clamp((1.0 - bodyA) * step(handHalo, tipHalo), 0.0, 1.0);
  col = mix(col, c1, clamp(tipFill * 0.52 + isTipGlow * 0.82, 0.0, 1.0));
  col = mix(col, c2, clamp(coreDot * 0.92 + tipFill * 0.36, 0.0, 1.0));

  float inkD = dAllUv * 1.12;
  return vec4(inked(col, inkD), a);
}`,
});

/** Six-pointed crystalline frost-hex sigil ring framing the cursed hand. */
export const frostHexRing = defineShape({
  name: 'frost-hex-ring',
  about: 'A six-pointed frost-hex sigil ring: c0 hex band and crystal spines, c1 inner frost breath ring, c2 vertex glints.',
  params: {
    /** Outer hex radius in uv units. */
    radius: 0.72,
    /** Ring thickness in uv units; 0 draws nothing. */
    width: 0.11,
    /** Slow breath expansion of the inner hex wave, 0..1. */
    breath: 0.5,
    /** Rotation in radians. */
    spin: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float minW = (EDGE < 0.2) ? 0.036 : 0.005;
  if (p_width < minW || p_radius <= 0.06) return vec4(0.0);

  vec2 q = rot2(p_spin) * (uv * 1.38);
  float r = length(q);
  float ang = atan(q.y, q.x);
  float w = min(max(p_width, 1.2 * px), 0.18);

  // Hexagonal frost crystal profile: six crisp crystal vertices around the outer sigil.
  float hexWave = pow(0.5 + 0.5 * cos(ang * 6.0), 3.0);
  float outerR = p_radius + 0.085 * hexWave;
  float dOuter = (abs(r - outerR) - w * 0.5) / 1.38;

  // Inner concentric hexagonal chill band breathing gently with the curse.
  float b = clamp(p_breath, 0.0, 1.0);
  float innerR = p_radius * (0.64 + 0.10 * b);
  float innerW = w * 0.62;
  float dInner = (abs(r - innerR) - innerW * 0.5) / 1.38;

  float haloR = min(w * 0.85 + 0.015, 0.09);
  float outerA = max(fill(dOuter), EDGE * 0.44 * halo(max(dOuter, 0.0), haloR));
  float innerA = max(fill(dInner), EDGE * 0.42 * halo(max(dInner, 0.0), haloR * 0.8));

  float innerScale = (EDGE < 0.2) ? 1.0 : 0.9;
  float a = clamp(max(outerA, innerA * innerScale), 0.0, 1.0);
  if (a <= 0.003) return vec4(0.0);

  // c0 accent outer hex band -> c1 primary inner frost ring & vertex crests -> c2 crisp crystal point tips.
  float isInner = (1.0 - smoothstep(-0.03, 0.03, dInner - dOuter));
  float crest = (EDGE < 0.2) ? step(0.48, hexWave) : smoothstep(0.35, 0.75, hexWave);
  vec3 col = mix(c0, c1, clamp(max(isInner, crest * 0.7), 0.0, 1.0));
  col = mix(col, c2, clamp(crest * fill(dOuter) * 0.48, 0.0, 1.0));

  float dAll = min(dOuter, dInner);
  float inkD = dAll * max(1.0, 0.22 / max(innerW / 1.38, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});

/** Crisp six-pointed miniature rime star hovering over each cursed fingertip. */
export const frostStar = defineShape({
  name: 'frost-star',
  about: 'A six-pointed rime crystal star: c0 icy crystal arms, c1 outer frost sheen, c2 bright star heart.',
  params: {
    /** Star arm reach in uv units. */
    size: 0.72,
    /** Rotation in radians. */
    spin: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  if (p_size <= 0.08) return vec4(0.0);
  vec2 q = rot2(p_spin) * (uv * 1.44);
  float r = length(q);
  float ang = atan(q.y, q.x);

  // Six crisp snowflake spikes tapering to fine points.
  float spike = pow(0.5 + 0.5 * cos(ang * 6.0), 4.0);
  float rr = p_size * (0.28 + 0.72 * spike);
  float d = (r - rr) / 1.44;

  float bodyA = fill(d);
  float glowA = EDGE * 0.62 * halo(max(d, 0.0), 0.16);
  float a = clamp(max(bodyA, glowA), 0.0, 1.0);
  if (a <= 0.003) return vec4(0.0);

  vec3 col = mix(c1, c0, clamp(bodyA + 0.2, 0.0, 1.0));
  float heart = fillw((r - p_size * 0.28) / 1.44, 0.12);
  col = mix(col, c2, clamp(heart * 0.92, 0.0, 1.0));

  float inkD = d * 1.25;
  return vec4(inked(col, inkD), a);
}`,
});
