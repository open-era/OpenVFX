// Screen shapes for screen.orchestral-colour-pulse: a looping full-frame colour wash that breathes and sweeps
// in time with an orchestra. Every shape is a screen-space fx.post layer (kind wash), so the whole picture is
// its 2D projection. uv spans -1..1 across the screen; q = (uv - ANCHOR) * vec2(ASPECT, 1.0) is round.
// Every moving term is a whole harmonic of U, so the wash closes seamlessly at the end of each loop.
import { defineShape } from '../core/define.ts';

/** The base colour tide: three broad flowing colour fields (primary, secondary, accent) breathing on the beat. */
export const orchestralWash = defineShape({
  name: 'orchestral-colour-pulse-wash',
  about: 'A full-frame wash of three flowing colour fields that breathe with the beat, crisp bands in flat themes.',
  params: { beats: 8, flow: 1, sway: 0.35, softness: 0.45, seed: 0, calm: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float t = U * 6.2831853;
  float beats = max(1.0, floor(p_beats + 0.5));
  float flow = floor(p_flow + 0.5);
  float ci = clamp(p_calm, 0.0, 1.0);
  float tt = t * (1.0 - ci);
  float pulse = mix(0.5 + 0.5 * cos(t * beats), 0.5, ci);
  float sa = p_seed * 6.2831853;
  float bend = 0.5 + p_sway;
  float x = q.x * 0.62 + q.y * 0.36;
  float y = q.y * 0.78 - q.x * 0.24;
  float w1 = sin(x * 1.55 + y * 0.75 * bend + tt * flow + sa)
           + 0.52 * sin(y * 2.15 - x * 0.7 * bend - tt * flow + sa * 2.0 + 1.3);
  float w2 = sin(x * -1.15 + y * 1.75 * bend - tt * flow + sa * 1.7 + 2.4)
           + 0.44 * sin(y * -1.45 + x * 0.62 * bend + tt * flow + sa * 0.6 + 4.1);
  float a = clamp(0.5 + 0.5 * w1 * 0.7, 0.0, 1.0);
  float b = clamp(0.5 + 0.5 * w2 * 0.7, 0.0, 1.0);
  float k = mix(2.8, 0.75, clamp(p_softness, 0.0, 1.0));
  a = pow(a, k);
  b = pow(b, k);
  float crisp = 1.0 - smoothstep(0.1, 0.3, EDGE);
  float m1S = smoothstep(0.16, 0.84, a);
  float m2S = smoothstep(0.22, 0.86, b) * 0.86;
  float m1H = step(0.46, a);
  float m2H = step(0.50, b) * 0.86;
  float m1 = mix(m1S, m1H, crisp);
  float m2 = mix(m2S, m2H, crisp);
  vec3 col = c1;
  col = mix(col, c0, m1);
  col = mix(col, c2, m2);
  float breath = 0.6 + 0.4 * pulse;
  float cov = clamp(0.76 + 0.24 * a, 0.0, 1.0) * breath;
  return vec4(col, cov);
}`,
});

/** Flowing curved bands of light that slide across the screen like orchestral sections entering in canon. */
export const orchestralBands = defineShape({
  name: 'orchestral-colour-pulse-bands',
  about: 'Curved colour bands drifting across the screen, each swelling in turn with a bright spine.',
  params: { bands: 3, travel: 2, beats: 8, sway: 0.35, softness: 0.45, seed: 0, calm: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float t = U * 6.2831853;
  float n = max(1.0, floor(p_bands + 0.5));
  float tr = floor(p_travel + 0.5);
  float beats = max(1.0, floor(p_beats + 0.5));
  float ci = clamp(p_calm, 0.0, 1.0);
  float tt = t * (1.0 - ci);
  float sa = p_seed * 6.2831853;
  float bend = sin(q.x * 1.35 + tt + sa) * 0.34 + sin(q.x * 2.45 - tt + sa * 1.7 + 1.4) * 0.15;
  float g = q.x * 0.42 + q.y * 0.62 + bend * p_sway;
  float across = g * n + U * tr * (1.0 - ci) + p_seed * 0.61;
  float f = fract(across);
  float d = abs(f - 0.5);
  float soft = clamp(p_softness, 0.0, 1.0);
  float halfW = mix(0.13, 0.46, soft);
  float ridgeS = 1.0 - smoothstep(0.0, halfW, d);
  float spineS = 1.0 - smoothstep(0.0, halfW * 0.24, d);
  float crisp = 1.0 - smoothstep(0.1, 0.3, EDGE);
  float ridgeH = 1.0 - smoothstep(halfW * 0.7, halfW * 0.88, d);
  float spineH = 1.0 - smoothstep(halfW * 0.15, halfW * 0.24, d);
  float ridge = mix(ridgeS, ridgeH, crisp);
  float spine = mix(spineS, spineH, crisp);
  float swell = mix(0.55 + 0.45 * cos(6.2831853 * (U * beats - g * n * 0.85)), 0.55, ci);
  vec3 col = c0;
  col = mix(col, c2, clamp(ridge * 0.95, 0.0, 1.0));
  col = mix(col, c1, clamp(spine, 0.0, 1.0));
  float cov = clamp(ridge * 0.78 + spine * 0.22, 0.0, 1.0) * (0.55 + 0.45 * swell);
  return vec4(col, cov);
}`,
});

/** The beat bloom: a bright core swell and an expanding soft ring struck on every beat. */
export const orchestralPulse = defineShape({
  name: 'orchestral-colour-pulse-bloom',
  about: 'A beat-struck bloom from the centre: a bright core and an expanding ring fading over each beat.',
  params: { beats: 8, softness: 0.45, seed: 0, calm: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float beats = max(1.0, floor(p_beats + 0.5));
  float b = mix(fract(U * beats), 0.28, clamp(p_calm, 0.0, 1.0));
  float env = pow(max(1.0 - b, 0.0), 2.0);
  float grow = 1.0 - pow(1.0 - b, 2.4);
  float sa = p_seed * 6.2831853;
  vec2 off = vec2(cos(sa), sin(sa)) * 0.07;
  float r = length(q - off);
  float soft = clamp(p_softness, 0.0, 1.0);
  float ringR = 0.06 + 1.32 * grow;
  float ringW = 0.035 + 0.14 * soft;
  float ringS = exp(-((r - ringR) * (r - ringR)) / max(ringW * ringW * 0.5, 0.0004));
  float coreR = 0.11 + 0.25 * soft;
  float coreS = exp(-(r * r) / max(coreR * coreR, 0.001));
  float crisp = 1.0 - smoothstep(0.1, 0.3, EDGE);
  float ringH = 1.0 - smoothstep(ringW * 0.55, ringW * 0.8, abs(r - ringR));
  float coreH = 1.0 - smoothstep(coreR * 0.55, coreR * 0.8, r);
  float ring = mix(ringS, ringH, crisp);
  float core = mix(coreS, coreH, crisp);
  vec3 col = mix(c2, c1, clamp(ring * 0.85, 0.0, 1.0));
  col = mix(col, c0, clamp(core + ring * ring * 0.4, 0.0, 1.0));
  float cov = clamp(ring * 0.85 + core, 0.0, 1.0) * env;
  return vec4(col, cov);
}`,
});

/** The stage rim: a glowing coloured frame at the screen edges that swells with the beat and with the music. */
export const orchestralRim = defineShape({
  name: 'orchestral-colour-pulse-rim',
  about: 'A coloured edge glow rising from the screen corners and sides, pulsing with the beat.',
  params: { beats: 8, softness: 0.45, sway: 0.35, seed: 0, calm: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float t = U * 6.2831853;
  float beats = max(1.0, floor(p_beats + 0.5));
  float ci = clamp(p_calm, 0.0, 1.0);
  float tt = t * (1.0 - ci);
  float pulse = mix(0.5 + 0.5 * cos(t * beats), 0.5, ci);
  float sa = p_seed * 6.2831853;
  vec2 e = 1.0 - abs(uv);
  float edge = min(e.x, e.y);
  float soft = clamp(p_softness, 0.0, 1.0);
  float reach = 0.2 + 0.27 * soft;
  float glowS = 1.0 - smoothstep(0.0, reach, edge);
  float crisp = 1.0 - smoothstep(0.1, 0.3, EDGE);
  float glowH = 1.0 - smoothstep(reach * 0.34, reach * 0.48, edge);
  float glow = mix(glowS, glowH, crisp);
  float sides = pow(clamp(abs(uv.x), 0.0, 1.0), 2.3);
  float low = pow(clamp(uv.y * 0.5 + 0.5, 0.0, 1.0), 2.4);
  float rise = 0.5 + 0.5 * sin(tt + sa + uv.x * 1.6 * (0.4 + p_sway));
  float lobes = clamp(0.32 + 0.86 * sides + 0.72 * low * rise, 0.0, 1.35);
  float along = 0.5 + 0.5 * cos(tt - (uv.x * 1.25 + uv.y * 0.75) * (1.4 + 2.2 * p_sway) + sa);
  vec3 col = mix(c1, c2, clamp(sides * 0.8 + low * 0.4, 0.0, 1.0));
  col = mix(col, c0, clamp(glow * glow * along * (0.35 + 0.65 * pulse), 0.0, 1.0) * 0.72);
  float cov = clamp(glow * lobes * (0.66 + 0.34 * pulse), 0.0, 1.0);
  return vec4(col, cov);
}`,
});
