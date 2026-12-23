import { defineShape } from '../core/define.ts';

/**
 * A lumpy hovering cloud of algae: spiral arms wound through a dense green heart, ragged outer lobes and fine
 * granular cells. c0 is the main body, c1 the deeper shade toward the rim and between the arms, c2 the crests of the
 * arms, the hot heart and the grain specks. Rotate the layer over time (ShapeSpec.rot) to turn the whole mass
 * rigidly, or pass `phase` from fx.rand so two plays of the same effect never share one lump pattern.
 */
export const algaeCloud = defineShape({
  name: 'algae-cloud',
  about: 'A lumpy algae cloud with winding spiral arms, a dense bright heart and fine granular cells: c0 body, c1 deep shade, c2 crests and specks.',
  params: { lump: 0.75, swirl: 1, arms: 4, grain: 0.55, heart: 0.6, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float ph = p_phase;
  float t = U * 6.2831853;
  // Gentle breathing, closed over one loop.
  float breath = 1.0 + 0.028 * sin(t + ph);
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  // Ragged outline: low harmonics plus a slow travelling noise warp.
  float lobes = 0.5 * cos(2.0 * ang + ph * 1.3) + 0.3 * cos(3.0 * ang - ph * 0.7 + 1.7)
    + 0.2 * cos(5.0 * ang + ph * 2.1 + 0.6);
  vec2 drift = 0.24 * vec2(cos(t), sin(t));
  float n = vnoise(uv * 1.7 + vec2(ph * 3.1 + 2.0, ph * 1.7 + 5.0) + drift);
  float n2 = fbm(uv * 2.4 + vec2(ph * 4.3, 1.5) - drift);
  float edgeR = 0.63 * breath * (1.0 + p_lump * (0.3 * lobes + 0.68 * (n - 0.5) + 0.34 * (n2 - 0.5)));
  edgeR = clamp(edgeR, 0.2, 0.82);
  float rr = clamp(r / max(edgeR, 0.05), 0.0, 1.4);
  float d = (r - edgeR) * 0.86;

  // Spiral arms wound through the cloud; whole arm counts so the pattern closes round the centre.
  float armN = max(2.0, floor(p_arms + 0.5));
  float twist = ang + p_swirl * 1.45 * rr + 0.55 * (n2 - 0.5);
  float arm = cos(armN * twist + ph * 2.0 + 1.2 * rr);
  float ridge = smoothstep(0.30, 0.92, 0.5 + 0.5 * arm);
  float trough = smoothstep(0.15, 0.85, 0.5 - 0.5 * arm);
  float heart = (1.0 - smoothstep(0.06, 0.62, rr)) * mix(0.45, 1.0, p_heart);

  // Fine granular algae cells scattered through the body.
  vec2 gq = rot2(0.6 * ph + 0.35 * rr) * uv * 7.0;
  vec2 gc = floor(gq);
  vec2 gf = fract(gq) - 0.5;
  float gh = hash21(gc + vec2(floor(ph * 13.0), 3.0));
  float dotR = 0.18 + 0.1 * (1.0 - p_grain);
  float speckRaw = smoothstep(dotR, dotR * 0.45, length(gf - 0.18 * vec2(cos(gh * 6.2832), sin(gh * 6.2832)))) * step(0.5, gh);
  speckRaw *= (1.0 - smoothstep(0.55, 1.0, rr));
  float speck = speckRaw * p_grain;

  float edgeFade = (1.0 - smoothstep(0.74, 0.9, abs(uv.x))) * (1.0 - smoothstep(0.74, 0.9, abs(uv.y)));
  d = max(d, (max(abs(uv.x), abs(uv.y)) - 0.88) * 0.86);

  if (EDGE < 0.2) {
    // Flat themes: solid lumpy body with banded shade, bright arm crests and an ink outline.
    float shade = rr * 0.8 + 0.24 * (n - 0.5) + 0.2 * (n2 - 0.5);
    vec3 deep = mix(c1, INK, 0.4);
    vec3 deeper = mix(c1, INK, 0.68);
    vec3 fc = mix(c0, deep, step(0.44, shade));
    fc = mix(fc, deeper, step(0.76, shade));
    fc = mix(fc, c2, step(0.84, ridge * 0.85 + heart * 0.55) * step(rr, 1.0));
    fc = mix(fc, c2, step(0.88, speckRaw) * step(0.2, p_grain));
    return vec4(inked(fc, d), fillw(d, 0.32));
  }

  // Soft themes: translucent body shading deeper to the rim and troughs, bright crests, heart and grains.
  float cover = (1.0 - smoothstep(-0.05, 0.16, d)) * edgeFade;
  float dens = clamp(0.58 + 0.55 * max(n, n2), 0.0, 1.0);
  vec3 col = mix(c0, c1 * 0.62, clamp(0.18 + 0.62 * smoothstep(0.35, 1.05, rr) + 0.25 * trough, 0.0, 1.0));
  col = mix(col, c1 * 0.48, smoothstep(0.55, 1.0, trough) * 0.45);
  col = mix(col, c2, clamp(0.34 * ridge + 0.26 * heart + 0.42 * speck, 0.0, 1.0));
  float mist = EDGE * 0.34 * halo(max(d, 0.0), 0.18) * edgeFade;
  return vec4(col, clamp(max(cover * dens, mist), 0.0, 1.0));
}`,
});
