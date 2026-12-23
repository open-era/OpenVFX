// Shapes for a trembling sphere of liquid hanging in weightlessness: the sphere itself, ripples running across its
// surface from a tap on the rim, and a small bubble drifting through it.
//
// The sphere's outline is wobbled by two low modes (2 lobes and 3 lobes). Their phase comes in as the parameter `phase`
// in turns of the effect's period and each mode turns a whole number of times per period, so a looping effect closes
// without a jump. The ripple shape repeats the same outline, so a ripple is always cut off by the live edge.
import { defineShape } from '../core/define.ts';

/** The wobbled outline, shared by the sphere and the ripple so both cut at the same edge. */
const OUTLINE = `
// Blended integer-harmonic angular wave so wrinkleFreq is continuous with no seam at +/-pi.
float teaWave(float a, float ph, float wf) {
  float m0 = 0.65 * sin(1.0 * a + 1.0 * ph + 6.2831853 * PLAY) + 0.35 * sin(2.0 * a - 2.0 * ph + 12.566371 * PLAY);
  float m1 = 0.60 * sin(2.0 * a + 3.0 * ph + 6.2831853 * PLAY) + 0.40 * sin(3.0 * a - 2.0 * ph + 12.566371 * PLAY);
  float m2 = 0.55 * sin(5.0 * a + 3.0 * ph + 6.2831853 * PLAY) + 0.45 * sin(7.0 * a - 2.0 * ph + 12.566371 * PLAY);
  float m3 = 0.50 * sin(8.0 * a + 3.0 * ph + 6.2831853 * PLAY) + 0.50 * sin(11.0 * a - 2.0 * ph + 12.566371 * PLAY);
  float t0 = clamp((wf - 0.5) * 2.0, 0.0, 1.0);
  float t1 = clamp(wf - 1.0, 0.0, 1.0);
  float t2 = clamp(wf - 2.0, 0.0, 1.0);
  float w = mix(m0, m1, t0);
  w = mix(w, m2, t1);
  w = mix(w, m3, t2);
  return w;
}

// Radius of the outline in the direction of uv, as a share of the quad half-size.
float teaEdge(vec2 uv) {
  float a = atan(uv.y, uv.x);
  float ph = p_phase * 6.2831853;
  float w = teaWave(a, ph, p_wrinkleFreq);
  float inflate = 1.0 + (p_spring - 1.0) * 0.11;
  float breath = 0.036 * (p_spring - 0.15) * sin(ph + 6.2831853 * PLAY);
  float amp = 0.045 * p_wobble * (0.85 + 0.15 * p_spring);
  return p_radius * (inflate + breath + amp * w);
}
`;

/** The sphere of tea: shaded body, a window highlight, a rim light and a slow swirl inside. */
export const teaSphere = defineShape({
  name: 'tea-sphere',
  about:
    'A wobbling sphere of liquid: c0 the body, c1 the highlight and rim light, c2 the deeper edge. radius is the sphere as ' +
    'a share of the quad half-size (leave room for the wobble); phase is the wobble in turns of the period.',
  params: {
    radius: 0.74,
    /** 0 is a perfect circle; 1 the usual tremble. */
    wobble: 1,
    /** Turns of the effect's period; whole turns of each wobble mode make the loop close. */
    phase: 0,
    /** How much darker the edge is than the middle. */
    shade: 1,
    /** 1 draws with no see-through paint and banded shading, for flat themes. */
    solid: 0,
    /** Size and strength of the highlights. 0 is none. */
    shine: 1,
    /** Elastic stiffness and inflation/deflation tension; 1 is neutral. */
    spring: 1,
    /** Spatial frequency of surface wrinkles and lobes; 1 is the classic 2/3-lobe wobble. */
    wrinkleFreq: 1,
  },
  glsl: `${OUTLINE}
vec4 shape(vec2 uv) {
  float re = teaEdge(uv);
  float len = length(uv);
  float d = len - re;
  float rr = clamp(len / max(re, 0.001), 0.0, 1.0);
  float a = atan(uv.y, uv.x);
  float ph = p_phase * 6.2831853;
  // Shading: the middle is the body colour, the rim the deeper one.
  float sh = clamp(p_shade * pow(rr, 2.2), 0.0, 1.0);
  // A slow swirl of deeper colour, periodic in phase so the loop closes.
  float sw = vnoise(uv * (3.2 * p_wrinkleFreq) + vec2(cos(ph), sin(ph)) * 0.7 + PLAY * 9.0) - 0.5;
  // Surface wrinkle creases across the body when wrinkleFreq rises above default.
  float wrAmp = clamp((p_wrinkleFreq - 0.9) * 0.45, 0.0, 1.0) * (0.4 + 0.6 * clamp(p_wobble, 0.0, 2.0));
  float wrW = teaWave(a, ph, p_wrinkleFreq);
  float wrCrease = sin((rr * (3.5 + 4.8 * p_wrinkleFreq) + 0.3 * wrW - p_phase * 2.0) * 3.14159265);
  wrCrease *= smoothstep(0.08, 0.42, rr) * (1.0 - 0.25 * rr);
  float shCont = sh + 0.22 * sw * (1.0 - rr * 0.6) + 0.26 * wrAmp * wrCrease * (0.55 + 0.45 * p_shade);
  float shFlat = floor(clamp(sh + 0.28 * wrAmp * wrCrease, 0.0, 1.0) * 3.0 + 0.5) / 3.0;
  sh = clamp(mix(shCont, shFlat, p_solid), 0.0, 1.0);
  vec3 col = mix(c0, c2, sh);
  // Window highlight, upper left, and a small second one beside it.
  // Use a softly damped local radius so high-frequency wrinkles ripple the highlight gently without pinching it.
  float rH = mix(p_radius * (1.0 + (p_spring - 1.0) * 0.11), re, 0.35);
  vec2 h = (uv - vec2(-0.3, 0.34) * rH) / max(rH, 0.001);
  float hd = length(vec2(h.x * 0.8, h.y * 1.4)) - 0.2 * p_shine;
  float hl = fillw(hd * rH, 0.2);
  vec2 g = (uv - vec2(-0.45, 0.12) * rH) / max(rH, 0.001);
  float gd = length(g) - 0.06 * p_shine;
  float gl = fillw(gd * rH, 0.1);
  // Rim light along the lower right edge, where light passing through the drop leaves it.
  vec2 dir = uv / max(len, 0.001);
  float side = dot(dir, vec2(0.72, -0.69));
  float band = fillw(abs(rr - 0.86) * re - 0.045 * re, 0.15) * smoothstep(0.35, 0.75, side);
  float wrGlint = max(0.0, wrCrease) * wrAmp * 0.32 * min(p_shine, 1.2) * (1.0 - p_solid * 0.5);
  float tint = max(hl, max(gl, max(band * 0.8 * min(p_shine, 1.0), wrGlint)));
  col = mix(col, c1, tint * mix(0.75, 1.0, p_solid));
  // See-through paint in soft themes: clearer in the middle, denser at the rim.
  float body = mix(mix(0.6, 0.95, rr * rr), 1.0, p_solid);
  float alphaOut = fill(d) * max(body, tint);
  return vec4(inked(col, d), alphaOut);
}`,
});

/** A ripple running across the sphere from a tap on its rim, with fainter rings behind it. */
export const teaRipple = defineShape({
  name: 'tea-ripple',
  about:
    'Rings spreading from the point (tapX, tapY) over a wobbling sphere, cut off at its edge: c0 the outer part of each ' +
    'ring, c1 its crest. front is how far the first ring has travelled; the others trail it by gap.',
  params: {
    radius: 0.74,
    wobble: 1,
    phase: 0,
    tapX: 0,
    tapY: 0,
    /** Distance the first ring has travelled from the tap, in quad half-sizes. */
    front: 0,
    /** Line width of the first ring. */
    width: 0.05,
    /** Rings drawn, 1 to 4. */
    rings: 3,
    /** Distance between rings. */
    gap: 0.28,
    /** 1 for flat themes: fainter rings are thinner instead of see-through. */
    solid: 0,
    /** Size of the dimple the tap leaves, which closes as the ripple leaves. */
    dimple: 0.06,
    /** Elastic stiffness matching the sphere outline. */
    spring: 1,
    /** Wrinkle frequency matching the sphere outline. */
    wrinkleFreq: 1,
    /** Attenuation of trailing rings and distance decay; 1 is standard. */
    damping: 1,
  },
  thin: 'width',
  glsl: `${OUTLINE}
vec4 shape(vec2 uv) {
  float re = teaEdge(uv);
  float inside = fill(length(uv) - re);
  vec2 tap = vec2(p_tapX, p_tapY);
  float dist = length(uv - tap);
  float cover = 0.0;
  float crest = 0.0;
  float ringFall = clamp(0.84 - 0.22 * p_damping, 0.2, 0.92);
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    if (fi < p_rings - 0.5) {
      float ri = p_front - fi * p_gap;
      float fall = pow(ringFall, fi);
      float dampW = mix(1.0, 0.52, clamp(ri * 0.42 * p_damping, 0.0, 1.0));
      float wi = p_width * (1.0 - 0.14 * fi) * dampW * mix(1.0, 0.45 + 0.55 * fall, p_solid);
      float cv = stroke(dist - ri, wi * 0.5) * mix(fall, 1.0, p_solid) * step(0.0, ri);
      // Higher damping weakens the wave faster as it travels away from the tap.
      float travelDecay = exp(-max(p_damping - 0.15, 0.0) * 0.52 * max(ri, 0.0));
      cv *= mix(1.0 - 0.45 * smoothstep(0.3, 1.6, ri), travelDecay, clamp(abs(p_damping - 1.0) * 1.4, 0.0, 1.0));
      crest = max(crest, cv * (1.0 - clamp(abs(dist - ri) / max(wi * 0.5, 0.001), 0.0, 1.0)));
      cover = max(cover, cv);
    }
  }
  float dimple = fill(dist - p_dimple);
  float dimpleOn = step(0.001, p_dimple);
  cover = max(cover, dimple * dimpleOn);
  vec3 col = mix(c0, c1, clamp(crest * 1.2 + dimple * dimpleOn, 0.0, 1.0));
  return vec4(col, cover * inside);
}`,
});

/** A small bubble: a thin ring, a faint inside and a glint. */
export const teaBubble = defineShape({
  name: 'tea-bubble',
  about: 'A small bubble: c0 its wall, c1 its glint and faint inside. radius is a share of the quad half-size.',
  params: {
    radius: 0.62,
    /** Strength of the faint inside; 0 for a hollow ring (flat themes). */
    inside: 0.3,
  },
  glsl: `vec4 shape(vec2 uv) {
  float d = length(uv) - p_radius;
  float wall = stroke(d, 0.13);
  float inner = fill(d + 0.1) * p_inside;
  vec2 g = uv - vec2(-0.22, 0.24);
  float glint = fillw(length(g) - 0.13, 0.2);
  float a = max(max(wall, inner), glint);
  vec3 col = mix(c0, c1, max(glint, inner * 0.8));
  return vec4(inked(col, d), a);
}`,
});
