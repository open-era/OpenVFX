import { defineShape } from '../core/define.ts';

/**
 * The halo row above a line of buoys: each lamp has a steady glow and, at its turn in the sequence, a hot core flash, an
 * expanding ring and a soft aura. It is one quad spanning the row; pulse age is `fract(U - start) / pulse`, so every
 * buoy repeats once per loop, staggered by `sweep` across the row. `fade` closes the row on stop.
 */
export const buoyHaloRow = defineShape({
  name: 'buoy-halo-row',
  about: 'A row of lamp halos chasing in sequence along buoys: each a steady glow, a hot flash and an expanding ring.',
  params: {
    count: 5, spacing: 1.65, reach: 0.92, sweep: 0.5, pulse: 0.58, phase: 0,
    bob: 0.055, bobPhase: 0, width: 1, fade: 1, motion: 1,
  },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float span = max(p_count - 1.0, 1.0);
  float soft = step(0.2, EDGE);
  float fade = clamp(p_fade, 0.0, 1.0);
  vec3 premul = vec3(0.0);
  float cover = 0.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    if (fi < p_count) {
      float cx = (fi - 0.5 * span) * p_spacing;
      float cy = p_bob * sin(6.2831853 * (U + 0.27 * fi) + p_bobPhase);
      float d = length(q - vec2(cx, cy));
      float R = p_reach * (0.93 + 0.14 * hash21(vec2(fi, SEED * 41.0)));
      float start = p_phase + fi * p_sweep / span;
      float raw = fract(U - start + 1.0) / max(p_pulse, 0.001);
      float live = 1.0 - step(1.0, raw);
      float a = clamp(raw, 0.0, 1.0);
      float fall = (1.0 - a) * (1.0 - a);
      // Soft aura: soft themes only.
      float auraA = soft * halo(d, R) * 0.62 * live * fall * fade;
      // Steady lamp glow: a soft pool in soft themes, a solid disc in flat ones.
      float baseR = R * mix(0.15, 0.36, soft) * fade;
      float baseA = soft > 0.5 ? halo(d, baseR) * 0.72 : fill(d - baseR);
      vec3 baseC = mix(c0, c1, 0.5 * soft);
      // Expanding ring.
      float grow = (1.0 - (1.0 - a) * (1.0 - a)) * p_motion;
      float rr = R * (0.14 + 0.82 * grow);
      float w = R * 0.15 * p_width * (0.25 + 0.75 * fall);
      float ringVis = mix(step(0.18, fade), fade, soft);
      float ringA = stroke(d - rr, w) * live * mix(step(0.1, fall), fall, soft) * ringVis;
      vec3 ringC = mix(c1, c0, 0.55 * (1.0 - a));
      // Hot core flash shrinking as the ring leaves.
      float coreR = R * 0.32 * pow(1.0 - a, mix(1.0, 0.75, soft)) * fade;
      float coreA = fill(d - coreR) * live * mix(1.0, fall, soft);
      // Composite this buoy over the ones behind it.
      vec3 bu = c2 * auraA;
      float ba = auraA;
      bu = baseC * baseA + bu * (1.0 - baseA);
      ba = baseA + ba * (1.0 - baseA);
      bu = ringC * ringA + bu * (1.0 - ringA);
      ba = ringA + ba * (1.0 - ringA);
      bu = c0 * coreA + bu * (1.0 - coreA);
      ba = coreA + ba * (1.0 - coreA);
      premul = bu + premul * (1.0 - ba);
      cover = ba + cover * (1.0 - ba);
    }
  }
  vec3 rgb = cover > 0.001 ? premul / cover : vec3(0.0);
  return vec4(rgb, clamp(cover, 0.0, 1.0));
}`,
});

/**
 * The water marks under the row: under each buoy a pool of reflected light, a bright leading ripple ring and a thinner
 * trailing echo, spreading in the same staggered sequence as the halos. It lies on the floor (`space: 'ground'`).
 */
export const buoyRippleRow = defineShape({
  name: 'buoy-ripple-row',
  about: 'A row of water ripples on the floor spreading under each buoy in sequence: a light pool, a leading ring and a trailing echo.',
  params: {
    count: 5, spacing: 1.65, reach: 1.45, sweep: 0.5, pulse: 0.58, phase: 0, width: 1, fade: 1, motion: 1,
  },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float span = max(p_count - 1.0, 1.0);
  float soft = step(0.2, EDGE);
  float fade = clamp(p_fade, 0.0, 1.0);
  vec3 premul = vec3(0.0);
  float cover = 0.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    if (fi < p_count) {
      float cx = (fi - 0.5 * span) * p_spacing;
      float d = length(q - vec2(cx, 0.0));
      float R = p_reach * (0.94 + 0.12 * hash21(vec2(fi, SEED * 37.0)));
      float start = p_phase + fi * p_sweep / span;
      float raw = fract(U - start + 1.0) / max(p_pulse, 0.001);
      float live = 1.0 - step(1.0, raw);
      float a = clamp(raw, 0.0, 1.0);
      float fall = (1.0 - a) * (1.0 - a);
      // Pool of light reflected on the water.
      float swell = 0.62 + 0.38 * live * (1.0 - 0.5 * a);
      float poolR = R * 0.3 * swell * fade;
      float poolA = soft > 0.5 ? halo(d, poolR * 1.6) * 0.78 * fade : fill(d - poolR);
      // Leading ripple ring.
      float grow = (1.0 - (1.0 - a) * (1.0 - a)) * p_motion;
      float r1 = R * (0.16 + 0.84 * grow);
      float w1 = R * 0.135 * p_width * (0.2 + 0.8 * fall);
      float ringVis = mix(step(0.15, fade), fade, soft);
      float ring1 = stroke(d - r1, w1) * live * mix(step(0.1, fall), fall, soft) * ringVis;
      vec3 col1 = mix(c1, c0, 0.25 + 0.75 * (1.0 - a));
      // Trailing echo ring.
      float r2 = r1 * 0.58;
      float w2 = w1 * 0.78;
      float ring2 = stroke(d - r2, w2) * live * mix(step(0.1, 0.85 * fall), 0.85 * fall, soft) * ringVis;
      vec3 col2 = c2;
      vec3 bu = c1 * poolA;
      float ba = poolA;
      bu = col2 * ring2 + bu * (1.0 - ring2);
      ba = ring2 + ba * (1.0 - ring2);
      bu = col1 * ring1 + bu * (1.0 - ring1);
      ba = ring1 + ba * (1.0 - ring1);
      premul = bu + premul * (1.0 - ba);
      cover = ba + cover * (1.0 - ba);
    }
  }
  vec3 rgb = cover > 0.001 ? premul / cover : vec3(0.0);
  return vec4(rgb, clamp(cover, 0.0, 1.0));
}`,
});
