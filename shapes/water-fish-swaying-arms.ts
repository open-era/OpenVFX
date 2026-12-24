import { defineShape } from '../core/define.ts';

export const swayFish = defineShape({
  name: 'sway-fish',
  about: 'A plump fish seen side-on with a flexing veiled tail, tall wavy dorsal crest, scales, gill and a round eye.',
  params: { flex: 0, shine: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  // Rear body and veiled tail bend when the fish swishes.
  float bend = p_flex * 0.38 * max(0.0, -0.12 - x) * max(0.0, -0.12 - x);
  float ty = y - bend;
  // Plump body.
  float bodyD = length(vec2((x - 0.16) * 0.60, ty + 0.02)) - 0.36;
  // Forked pair of veiled tail lobes swept back and curling up and down.
  vec2 q = vec2(x + 0.58, abs(ty + 0.02) - 0.27);
  vec2 r = vec2(q.x * -0.90 + q.y * 0.44, q.x * 0.44 + q.y * 0.90);
  float rn = length(vec2(r.x / 0.48, r.y / 0.185));
  float tailD = (rn - 1.0) * 0.185;
  // Tall wavy dorsal crest along the back.
  float cx = clamp((x + 0.30) / 0.72, 0.0, 1.0);
  float crest = 0.40 + 0.36 * sin(cx * 3.14159265) + 0.045 * sin(x * 13.0 - p_flex * 3.2);
  float dorsalD = max(max(-x - 0.31, x - 0.46), max(y - crest, 0.10 - y));
  // Small pelvic fin below the belly.
  float px = clamp((x + 0.14) / 0.30, 0.0, 1.0);
  float belly = 0.40 + 0.20 * sin(px * 3.14159265);
  float pelvicD = max(max(-x - 0.16, x - 0.20), max(-(ty + 0.02) - belly, ty + 0.18));

  float finD = min(tailD, min(dorsalD, pelvicD));
  float d = min(bodyD, finD);

  // Body paint: main flank colour, deeper belly, brighter back, soft scale arcs.
  vec3 flank = c0;
  flank = mix(flank, c2, 0.34 * smoothstep(0.20, 0.42, ty));
  flank = mix(flank, c1, 0.60 * (1.0 - smoothstep(-0.34, 0.02, ty)));
  vec2 cell = vec2((x - 0.16) * 7.5 + 0.5 * floor((ty + 0.02) * 7.5), (ty + 0.02) * 7.5);
  float scaleArc = abs(length(fract(cell) - 0.5) - 0.42) - 0.075;
  flank = mix(flank, c1 * 0.86, 0.45 * fillw(scaleArc, 0.16) * (1.0 - smoothstep(0.26, 0.40, abs(ty + 0.02))));
  // Travelling sheen band and lateral stripe.
  float sheen = 1.0 - smoothstep(0.0, 0.14, abs(x + 0.05 - 0.5 * p_shine + ty * 0.35));
  flank = mix(flank, mix(c0, c2, 0.55), 0.42 * sheen);
  float stripeD = abs(ty - 0.05) - 0.030;
  flank = mix(flank, c2, 0.62 * fillw(stripeD, 0.10) * (1.0 - smoothstep(0.28, 0.42, abs(x - 0.14))));
  // Gill arc.
  float gillD = abs(length(vec2((x - 0.49) * 1.35, ty + 0.03)) - 0.30) - 0.022;
  flank = mix(flank, c1 * 0.55, fillw(gillD, 0.08) * step(x, 0.45));
  // Eye: pale ring, dark pupil, bright glint.
  float eye = length(vec2(x - 0.54, ty - 0.105));
  flank = mix(flank, c2, fillw(eye - 0.112, 0.12));
  flank = mix(flank, c1 * 0.20, fillw(eye - 0.064, 0.06));
  float glint = length(vec2(x - 0.565, ty - 0.140)) - (0.022 + 0.008 * p_shine);
  flank = mix(flank, c0, fillw(glint, 0.03));
  // Mouth crease.
  float mouthD = abs(length(vec2((x - 0.80) * 0.7, (ty + 0.11) * 1.5)) - 0.14) - 0.017;
  flank = mix(flank, c1 * 0.45, fillw(mouthD, 0.05) * step(x, 0.79));

  // Fin paint: bright membrane between rays, shaded rim.
  vec3 fin = mix(c2, c0, 0.28 + 0.32 * smoothstep(-0.62, -0.10, x));
  float rays = abs(fract(r.y * 30.0 + 0.5) - 0.5) - 0.17;
  fin = mix(fin, c1 * 0.82, 0.55 * fillw(rays, 0.12));
  fin = mix(fin, c1, 0.50 * smoothstep(-0.10, 0.01, finD));

  vec3 col = mix(fin, flank, fillw(bodyD - finD, 0.12));
  return vec4(inked(col, d), fillw(d, 0.45));
}`,
});
