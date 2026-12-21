// Shapes for ash settling into snow: a soft snowbank patch on the ground and a dark, ragged soot stain that spreads
// into it. Use both with space: 'ground'. Colours come only from c0, c1 and c2.
import { defineShape } from '../core/define.ts';

/** A soft bank of packed snow lying on the ground, with wind-scoured drift bands and a cool shaded hollow. */
export const snowPatch = defineShape({
  name: 'snow-patch',
  about: 'A soft bank of packed white snow lying on the ground with wind-scoured drift bands and a shaded rim.',
  params: {
    /** 0..1 presence: the bank grows in and shrinks away cleanly, without an alpha fade. */
    presence: 1,
    /** 0..1 strength of the drift bands and cool shadow lip. */
    pack: 0.55,
  },
  glsl: `vec4 shape(vec2 uv) {
  float present = clamp(p_presence, 0.0, 1.0);
  float r = length(uv);
  vec2 dir = uv / max(r, 1e-4);
  // ragged snowbank outline sampled on the unit circle, so it wraps seamlessly
  float lobe = vnoise(dir * 2.4 + vec2(1.7, 4.3)) - 0.5;
  float lobe2 = vnoise(dir * 5.3 + vec2(6.1, 2.2) + PLAY * 5.0) - 0.5;
  float edge = 0.86 + lobe * 0.15 + lobe2 * 0.06;
  float rad = edge * mix(0.2, 1.0, present);
  float d = r - rad;
  // wind-scoured drift bands and fine pack grain inside the bank
  float drift = 0.5 + 0.5 * sin(uv.x * 5.4 + sin(uv.y * 3.1 + 0.7) * 1.1 + PLAY * 3.0);
  float grain = fbm(uv * 3.6 + vec2(12.3, 4.7) + PLAY * 7.0);
  float hollow = smoothstep(0.18, 0.95, r / max(rad, 0.001));
  float shade = clamp(hollow * 0.36 + (1.0 - drift) * 0.28 * p_pack + (grain - 0.5) * 0.18, 0.0, 1.0);
  vec3 col = mix(c0, c1, shade);
  // cool shadow lip along the bank's edge
  float rim = smoothstep(-0.26, -0.02, d) * (0.5 + 0.5 * p_pack);
  col = mix(col, c2, rim * 0.45);
  col = inked(col, d);
  float a = fill(d) * smoothstep(0.0, 0.08, present);
  return vec4(col, a);
}`,
});

/** A dark, ragged soot stain spreading into snow with flung droplets and a powdery ash dusting round it. */
export const ashStain = defineShape({
  name: 'ash-stain',
  about: 'A dark, ragged soot stain spreading into snow with satellite droplets and powdery ash speckles.',
  params: {
    /** 0..1 how far the stain has soaked outward: 0 draws nothing, 1 the full ragged blot. */
    grow: 1,
    /** 0..1 erodes the stain away to nothing. */
    erase: 0,
    /** 0..1 varies the blot's lobes, droplets and mottling shape. */
    seed: 0.5,
    /** Strength of the powdery ash speckles dusted around the stain: 0 for none. */
    speckles: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float grow = pow(clamp(p_grow, 0.0, 1.0), 0.7);
  float alive = 1.0 - clamp(p_erase, 0.0, 1.0);
  float spread = grow * alive;
  float s = fract(p_seed * 5.37 + 0.19);
  float r = length(uv);
  vec2 dir = uv / max(r, 1e-4);
  // ragged soot boundary sampled on the unit circle (seamless)
  float lobe = vnoise(dir * 2.7 + vec2(s * 8.3, s * 3.1)) - 0.5;
  float fine = vnoise(dir * 6.1 + vec2(s * 14.7, 5.9)) - 0.5;
  float coreR = (0.46 + 0.14 * p_seed) * spread * (1.0 + lobe * 0.98 + fine * 0.26);
  float d = r - coreR;
  // droplets flung out around the blot
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float a = (fi + hash21(vec2(fi + 2.3, s * 17.0))) * 6.2831853 / 6.0 + s * 6.2831853;
    float dist = (0.48 + 0.3 * hash21(vec2(fi + 5.7, s * 9.0))) * (0.35 + 0.65 * spread);
    float rad = (0.032 + 0.055 * hash21(vec2(fi + 8.1, s * 5.0))) * spread;
    vec2 c = vec2(cos(a), sin(a)) * dist;
    d = min(d, length(uv - c) - rad);
  }
  // dead guard: at zero spread nothing at all is drawn
  float dead = 1.0 - smoothstep(0.0, 0.04, spread);
  d = max(d, -0.5 + dead * 2.0);
  // powdery ash speckles dusted round the stain, gone before the quad edge
  float grain = fbm(uv * 7.5 + vec2(s * 23.0, s * 11.0));
  float thr = 0.8 - 0.115 * clamp(p_speckles, 0.0, 2.0);
  float dDust = (thr - grain) * 0.5 + max(0.0, r - 0.92) * 1.4;
  dDust += (1.0 - smoothstep(0.15, 0.66, spread)) * 1.2 + (1.0 - step(0.01, p_speckles)) * 1.5;
  float bodyA = fillw(d, 0.3);
  float dustA = fillw(dDust, 0.1);
  // soot shading: dense core c0, lighter mottled c1, feathered rim and specks c2
  float mottle = fbm(uv * 4.4 + vec2(s * 18.0, s * 7.0));
  float feather = smoothstep(-0.2, 0.0, d);
  vec3 bodyCol = mix(c0, c1, 0.5 * smoothstep(0.3, 0.78, mottle) * (1.0 - 0.45 * feather));
  bodyCol = mix(bodyCol, c2, 0.32 * feather * (0.3 + 0.7 * mottle));
  bodyCol = inked(bodyCol, d);
  vec3 col = mix(c2, bodyCol, smoothstep(0.0, 0.45, bodyA));
  float a = max(bodyA, dustA);
  return vec4(col, a);
}`,
});
