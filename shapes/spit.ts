// Shapes for poison.spit: a wobbly flying glob of liquid venom, an organic liquid starburst splat, and a fizzing
// ground puddle with popping surface bubbles that dries/erodes cleanly to nothing without fading into ghosts.
import { defineShape } from '../core/define.ts';

export const spitGlob = defineShape({
  name: 'spit-glob',
  about:
    'A wobbly, glossy liquid glob pointing along +x: plump teardrop head with an undulating tail, wet c2 specular ' +
    'highlight, vivid c0 body and deeper c1 underside.',
  params: {
    /** Strength of the mid-air jiggle and deformation (0..2.2). */
    wobble: 1,
    /** Elongation along the travel axis. */
    stretch: 1.35,
    /** Overall scale inside the quad (0..1). */
    scale: 1,
    /** Per-play random phase 0..1. */
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  if (p_scale <= 0.02) return vec4(0.0);
  // Teardrop-blob pointing along +x: plump rounded nose at +x, tapering undulating tail toward -x.
  vec2 q = uv / max(p_scale, 0.05);
  q.x /= max(p_stretch, 0.5);
  float ph = fract(p_phase * 7.13) * 6.2831853;
  // Mid-air jelly wobble: lateral wag along the tail and harmonic surface ripples.
  float wag = p_wobble * 0.14 * sin(T * 22.0 - q.x * 4.5 + ph) * (1.0 - smoothstep(-0.8, 0.4, q.x));
  q.y -= wag;

  // Taper slightly toward the tail (-x) while keeping the leading nose (+x) plump and bulbous.
  float pinch = mix(0.62, 1.04, smoothstep(-0.75, 0.35, q.x));
  vec2 qp = vec2(q.x, q.y / pinch);
  float r = length(qp);
  float a = atan(qp.y, qp.x);

  float wig = p_wobble * (0.055 * sin(a * 3.0 + T * 19.0 + ph) + 0.032 * cos(a * 5.0 - T * 27.0 + ph * 1.6));
  float d = (r - (0.42 + wig)) * p_scale;

  float bodyA = fill(d);
  float haloA = EDGE * 0.55 * halo(max(d, 0.0), 0.12 * p_scale);
  float alpha = clamp(max(bodyA, haloA), 0.0, 1.0);

  // Deep c1 lower belly, vivid c0 liquid body, bright c2 glossy wet highlight on the upper-front shoulder.
  float shade = smoothstep(-0.35, 0.28, qp.y + 0.22 * qp.x);
  vec3 col = mix(c1 * 0.72, c0, shade);
  float specD = length((qp - vec2(0.13, 0.13)) * vec2(1.1, 1.7));
  float spec = (1.0 - smoothstep(0.045, 0.18, specD));
  col = mix(col, c2, 0.82 * spec + 0.22 * (1.0 - smoothstep(-0.24, -0.06, d)));
  col = mix(col, c0, smoothstep(-0.01, 0.02, d));
  return vec4(inked(col, d * 1.8), alpha);
}`,
});

export const spitSplat = defineShape({
  name: 'spit-splat',
  about:
    'A starburst of liquid splashing outward on impact: organic radial fingers with bulbous droplet tips in c0, ' +
    'bright c2 wet centre and c1 rim, breaking up cleanly by distance erosion.',
  params: {
    /** Radial expansion 0..1. */
    spread: 0.7,
    /** 0 = intact splash starburst, 1 = broken into vanishing droplets. */
    breakup: 0,
    /** Number of main liquid fingers (6..12). */
    fingers: 9,
    /** Per-play random phase 0..1. */
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  if (p_spread <= 0.02 || p_breakup >= 0.99) return vec4(0.0);
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float ph = fract(p_phase * 13.7) * 6.2831853;
  float nF = max(5.0, floor(p_fingers + 0.5));

  // Irregular organic liquid splash fingers with bulbous droplet tips (authentic splatter, never a uniform daisy).
  float aWarp = a + 0.18 * sin(a * 3.0 + ph) + 0.11 * cos(a * 5.0 - ph * 1.3);
  float seg = (aWarp + ph) / 6.2831853 * nF;
  float cell = floor(seg);
  float f = abs(fract(seg) - 0.5) * 2.0;
  float h1 = hash21(vec2(mod(cell, nF), floor(p_phase * 53.0)));
  float jitter = 0.52 + 0.48 * h1;
  float lobe = smoothstep(0.04, 0.86, 1.0 - f);
  float finger = pow(lobe, 1.2) * jitter;
  float tipR = p_spread * (0.44 + 0.44 * jitter);
  float tipBulb = 0.15 * exp(-pow(abs((r - tipR) / 0.13), 2.0)) * lobe;
  float edge = p_spread * (0.32 + 0.54 * finger) + tipBulb;

  // Break up from the centre outward into retreating droplets so flat themes vanish cleanly with no grey ghost.
  float hole = max(0.0, p_breakup * 0.88 - 0.10) * p_spread;
  float n = fbm(uv * 3.8 + vec2(ph, ph * 0.7));
  float dOuter = r - edge + p_breakup * (0.24 + 0.36 * n);
  float dInner = hole - r + p_breakup * 0.14 * (n - 0.4);
  float d = max(dOuter, dInner);

  float bodyA = fill(d);
  float haloA = EDGE * 0.52 * halo(max(d, 0.0), 0.11) * (1.0 - p_breakup);
  float alpha = clamp(max(bodyA, haloA), 0.0, 1.0);

  vec3 col = mix(c2, c0, smoothstep(0.12, max(0.28, p_spread * 0.52), r));
  col = mix(col, c1, 0.38 * smoothstep(-0.08, 0.0, d));
  col = mix(col, c0, smoothstep(-0.01, 0.02, d));
  return vec4(inked(col, d * 1.5), alpha);
}`,
});

export const spitPuddle = defineShape({
  name: 'spit-puddle',
  about:
    'A small uneven puddle of fizzing acid on the ground: undulating blobby rim in c0/c1 with bright c2 popping ' +
    'fizz bubbles across its surface, shrinking and breaking up cleanly to nothing as dry reaches 1.',
  params: {
    /** Spread radius as a fraction of the quad half-size. */
    radius: 0.74,
    /** 0 = fresh puddle, 1 = dried and eroded cleanly to nothing. */
    dry: 0,
    /** Fizzing bubble activity speed. */
    fizz: 1,
    /** Per-play random phase 0..1. */
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  if (p_radius <= 0.02 || p_dry >= 0.99) return vec4(0.0);
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float ph = fract(p_phase * 9.31) * 6.2831853;

  // Uneven, organic blobby puddle outline that creeps subtly as it fizzes.
  float lobe = 0.085 * sin(a * 3.0 + ph)
    + 0.06 * cos(a * 5.0 - ph * 1.4 + T * 1.8)
    + 0.035 * sin(a * 8.0 + ph * 2.1 - T * 2.4);
  float n = fbm(uv * 3.2 + vec2(ph, ph * 0.5) + vec2(0.0, -T * 0.35));
  float edge = p_radius * (0.94 + lobe + 0.10 * (n - 0.5)) * (1.0 - 0.35 * p_dry);
  // As dry rises toward 1, acid breaks into small shrinking droplets and vanishes cleanly with no alpha ghost.
  float erode = p_dry * (0.28 + 0.62 * n);
  float d = r - edge + erode;

  float bodyA = fill(d);
  float haloA = EDGE * 0.45 * halo(max(d, 0.0), 0.12) * (1.0 - p_dry);
  float alpha = clamp(max(bodyA, haloA), 0.0, 1.0);

  // Corrosive bright rim around a deeper liquid heart, dotted with bright fizzing bubbles that swell and pop.
  float rim = smoothstep(-0.24, -0.02, d);
  vec3 col = mix(c1 * 0.72, c0, 0.45 + 0.55 * rim);
  col = mix(col, c2, 0.25 * smoothstep(-0.10, -0.02, d));

  // Surface fizz: 6 small bubble spots popping out of phase inside the puddle.
  float fizzSpot = 0.0;
  for (int i = 0; i < 6; i += 1) {
    float fi = float(i);
    float ba = fi * 1.0472 + ph + hash21(vec2(fi, floor(p_phase * 41.0))) * 0.8;
    float br = (0.18 + 0.42 * hash21(vec2(fi + 7.0, floor(p_phase * 37.0)))) * p_radius;
    vec2 bp = vec2(cos(ba), sin(ba)) * br;
    float cyc = fract(T * (1.6 + 0.45 * hash21(vec2(fi, 3.1))) * max(p_fizz, 0.2) + fi * 0.19);
    float rad = (0.045 + 0.095 * cyc) * p_radius;
    float bd = abs(length(uv - bp) - rad);
    float ringB = (1.0 - smoothstep(0.008, 0.032, bd)) * sin(cyc * 3.14159265);
    float dotB = smoothstep(rad, rad * 0.2, length(uv - bp)) * (1.0 - cyc) * 0.65;
    fizzSpot = max(fizzSpot, max(ringB, dotB));
  }
  col = mix(col, c2, clamp(fizzSpot * (1.0 - 0.7 * p_dry) * (1.0 - smoothstep(-0.04, 0.02, d)), 0.0, 1.0));
  col = mix(col, c0, smoothstep(-0.01, 0.02, d));
  return vec4(inked(col, d * 1.65), alpha);
}`,
});
