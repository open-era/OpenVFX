// Ground heel-skid streak shape for footstep.slide-dust.
import { defineShape } from '../core/define.ts';

/**
 * A pale feathered skid streak lying on the floor behind sliding feet (+x is forward, -x is trailing behind).
 * Uses quad ASPECT for isotropic distance so the rounded heel cap and cartoon ink outline stay even on all sides.
 * Scuff texture scrolls backward by whole cycles per period (U) so loops have no seam.
 * c0: main dust tone (primary), c1: pale heel highlight (core), c2: deeper floor scuff (secondary).
 */
export const slideSkid = defineShape({
  name: 'slide-skid',
  about: 'A pale feathered floor skid streak with twin heel scuffs, rounded at the heels and tapering at its far end.',
  params: {
    /** Active share of the streak length, 0..1; animate up on open or down to retract into the heel. */
    reach: 1,
    /** Effective slide speed 0..1.5, scaling visibility and scuff contrast. */
    speed: 1,
    /** Whole scuff cycles scrolled per period along -x; 0 holds still (reduced motion). */
    scroll: 3,
  },
  glsl: `vec4 shape(vec2 uv) {
  float reach = clamp(p_reach, 0.0, 1.0);
  float spd = clamp(p_speed, 0.0, 1.5);
  float asp = max(ASPECT, 0.5);
  float headX = 0.82;
  float len = max(0.08, 1.66 * reach);
  float tailX = headX - len;
  float s = clamp((headX - uv.x) / len, 0.0, 1.0);

  // Subtle periodic scuff scrolling along -x: exact integer cycles per U guarantees a seamless loop.
  float cycles = floor(p_scroll + 0.5);
  float phase = 6.2831853 * (uv.x * 1.8 + cycles * U);
  float wave = 0.04 * sin(phase + PLAY * 6.2831853) * (0.25 + 0.75 * s);

  // Rounded heel nose + tapered scuffed body, measured in isotropic height units so ink and bevels stay even.
  float swell = sin(min(s * 2.6, 1.0) * 3.14159265);
  float baseW = (0.42 + 0.16 * swell) * (1.0 - 0.76 * s * s);
  float capR = 0.42;
  float capStart = headX - capR / asp;
  float y = uv.y + wave;

  // Segment SDF from tailX to capStart (tapered capsule) gives a smooth round heel front with no chopped corner.
  float cx = clamp(uv.x, tailX, max(tailX, capStart));
  float dxIso = (uv.x - cx) * asp;
  float d = length(vec2(dxIso, y)) - baseW;

  // Twin heel tracks plus longitudinal grit texture.
  float track = exp(-pow(abs((abs(y) - baseW * 0.44) / max(0.1, baseW * 0.34)), 2.0));
  float grain = 0.62 + 0.38 * sin(phase * 1.5 + PLAY * 6.2831853) * cos(y * 7.0 + phase * 0.5);
  float speedVis = smoothstep(0.02, 0.35, spd);

  if (EDGE > 0.2) {
    float body = fillw(d, 0.45);
    float feather = pow(max(1.0 - s, 0.0), 1.2);
    float heel = clamp(1.0 - s * 2.5, 0.0, 1.0);
    float pattern = 0.58 + 0.42 * track * grain;
    vec3 col = mix(c2, c0, 0.42 + 0.58 * (1.0 - s));
    col = mix(col, c1, clamp(heel * 0.74 + track * 0.32 * (1.0 - s * 0.7), 0.0, 1.0));
    float a = body * feather * pattern * speedVis * 0.86;
    return vec4(col, clamp(a, 0.0, 0.88));
  }

  // Flat & pixel themes: solid scuffed track that feathers at its far tail via crisp broken scuff cuts.
  float notchA = 0.5 + 0.5 * sin(6.2831853 * (uv.x * 2.6 + cycles * U) + PLAY * 6.2831853);
  float notchB = 0.5 + 0.5 * cos(y * 8.5 + phase * 0.5);
  float tailBreak = smoothstep(0.42, 0.94, s) * (0.55 * (1.0 - notchA) + 0.45 * (1.0 - notchB));
  float flatD = d + tailBreak * 0.32;
  float body = fillw(flatD, 0.32) * step(0.06, reach) * step(0.05, spd);
  float inner = fillw(flatD + 0.1 + s * 0.2, 0.28);
  vec3 baseCol = mix(c0, c1, clamp(inner * 0.8 + track * 0.25 * (1.0 - s), 0.0, 1.0));
  return vec4(inked(baseCol, flatD), body);
}`,
});
