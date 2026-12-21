import { defineShape } from '../core/define.ts';

// A strip of tree bark lying along x, with long furrowed plates running with its grain, broken raised lips, a knot and
// lichen flecks. The furrow formula is mirrored in the effect so each fungal light sits in a groove. p_flat simplifies
// the plates and sharpens the masks for the flat themes, where a half-mixed complementary colour would read as grey.
export const barkBand = defineShape({
  name: 'fungal-bark-band',
  about: 'A rough strip of tree bark with long furrowed plates, broken raised lips, lichen flecks and a knot.',
  params: { grain: 6, phase: 0, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float seed = PLAY * 6.2831853;
  float flatM = p_flat;
  float rough = vnoise(uv * vec2(5.2, 3.8) + seed);
  float rough2 = vnoise(uv * vec2(13.0, 8.0) - seed);
  // A gentle bow and taper so the limb does not read as a straight rectangle.
  float bow = 0.055 * sin(2.3 * uv.x + p_phase * 4.0) - 0.04 * uv.x * uv.x;
  float y = uv.y - bow;
  float taper = 1.0 - 0.12 * smoothstep(0.55, 1.0, abs(uv.x));
  float edgeY = 0.70 * taper + 0.06 * (rough - 0.5) + 0.025 * (rough2 - 0.5);
  float edgeX = 0.87 - 0.05 * y * y + 0.05 * (rough - 0.5);
  float dEdge = max(abs(uv.x) - edgeX, abs(y) - edgeY);
  // Furrows that follow the grain of the bark, calmer in flat themes so they read as clean plates.
  float waveScale = mix(1.0, 0.4, flatM);
  float wave = 0.066 * sin(4.4 * uv.x + p_phase * 6.2831853) + 0.033 * sin(9.3 * uv.x - p_phase * 4.2) + 0.018 * sin(17.2 * uv.x + p_phase * 2.3);
  float flow = y + wave * waveScale;
  float band = flow * p_grain;
  float cell = floor(band);
  float t = fract(band);
  float facetSoft = vnoise(vec2(cell * 2.7 + 0.3 * uv.x, cell * 1.9 + seed));
  float facet = mix(facetSoft, 0.45 + 0.4 * hash21(vec2(cell, 3.0) + seed), flatM);
  // Each plate breaks into chunks along the length; flat themes take whole chunks.
  float chunk = hash21(vec2(floor(uv.x * 4.4 + 0.6 * cell), cell * 1.7) + seed);
  float seg = mix(vnoise(vec2(uv.x * 2.8 + cell * 1.3, cell * 2.7 + seed)), chunk, flatM);
  float lipT = abs(t - 0.5) * 2.0;
  float s = mix(0.14, 0.02, flatM);
  float groove = smoothstep(0.74 - s, 0.94 + s, lipT);
  groove *= mix(0.55 + 0.45 * vnoise(vec2(uv.x * 3.4 + cell * 2.1, cell * 1.4 + seed)), 0.55 + 0.45 * chunk, flatM);
  float lip = smoothstep(0.64 - s, 0.66 + s, lipT) * (1.0 - smoothstep(0.80 - s, 0.82 + s, lipT));
  float lipMask = smoothstep(0.60 - s * 1.2, 0.60 + s * 1.2, vnoise(vec2(uv.x * 3.6 + cell * 1.7, cell * 2.3 + seed)));
  float lichen = smoothstep(0.66 - s, 0.66 + s, vnoise(uv * vec2(2.6, 3.6) + seed * 1.7)) * smoothstep(0.48 - s * 0.8, 0.48 + s * 0.8, vnoise(uv * vec2(6.5, 5.0) - seed));
  float fine = 0.5 + 0.5 * sin(band * 9.0 + 3.0 * rough2);
  fine = mix(fine, 0.5, flatM);
  // One knot bending the plates into rings.
  vec2 kp = vec2(0.42 * sin(p_phase * 5.3 + 0.4), 0.15 * cos(p_phase * 3.1));
  float kd = length((uv - kp) * vec2(1.0, 1.7));
  float knot = 1.0 - smoothstep(0.03, 0.20, kd);
  float rings = 0.5 + 0.5 * sin(kd * 44.0 + 3.0 * rough);
  // Shade the plates against the deep grooves.
  float shade = 0.60 + 0.36 * (1.0 - groove) * (0.55 + 0.45 * facet);
  float bodyMix = clamp(0.28 + 0.38 * (1.0 - groove) * facet + 0.34 * (seg - 0.5), 0.0, 1.0);
  bodyMix = mix(bodyMix, floor(bodyMix * 3.0 + 0.5) / 3.0, flatM);
  vec3 wood = mix(c1, c0, bodyMix);
  // Flat themes take whole masks so a complementary accent never mixes down to grey.
  float lipW = lip * lipMask;
  float lichW = lichen * (0.45 + 0.55 * (1.0 - groove));
  float accentW = max(lipW, lichW);
  accentW = mix(accentW, step(0.45, accentW), flatM);
  wood = mix(wood, c2, mix(0.92, 1.0, flatM) * accentW);
  wood *= shade * (0.94 + 0.12 * fine);
  wood *= 1.0 - 0.72 * groove;
  float knotW = knot * 0.8;
  knotW = mix(knotW, step(0.35, knot) * 0.85, flatM);
  wood = mix(wood, mix(c1 * 0.35, c0, 0.35 + 0.45 * rings) * (0.5 + 0.55 * rings), knotW);
  float rim = (1.0 - smoothstep(0.0, 0.045, abs(dEdge + 0.05))) * smoothstep(0.05, 0.55, y + 0.15);
  float rimW = rim * smoothstep(0.35, 0.7, rough);
  rimW = mix(rimW, step(0.45, rimW), flatM);
  wood = mix(wood, c0, 0.55 * rimW);
  return vec4(inked(wood, dEdge), fillw(dEdge, 0.3));
}`,
});

// A small glowing fungal cap on a short stalk with a soft halo where the theme draws soft light.
export const fungalLight = defineShape({
  name: 'fungal-bark-light',
  about: 'A small glowing mushroom cap on a stubby stalk with a soft halo.',
  params: { halo: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 c = uv - vec2(0.0, 0.10);
  float cap = length(c * vec2(1.0, 1.32)) - 0.54;
  float stalk = max(abs(uv.x - 0.05 * sin(uv.y * 6.0)) - 0.13, abs(uv.y + 0.40) - 0.24);
  float body = min(cap, stalk);
  float cover = fillw(body, 0.45);
  float r = length(c * vec2(1.0, 1.26));
  vec3 col = mix(c1, c0, 1.0 - smoothstep(0.14, 0.50, r));
  col = mix(col, c1 * 0.55, smoothstep(-0.03, 0.09, stalk));
  // The halo is added light only in soft themes; flat themes draw the solid cap and stalk.
  float hd = max(length((uv - vec2(0.0, 0.07)) * vec2(1.0, 0.94)) - 0.30, 0.0);
  float glowA = EDGE * p_halo * halo(hd, 0.68);
  vec3 glowC = mix(c1, c0, 0.2);
  col = mix(col, glowC, (1.0 - cover) * smoothstep(0.25, 0.85, glowA));
  float a = max(cover, glowA);
  return vec4(inked(col, body), a);
}`,
});
