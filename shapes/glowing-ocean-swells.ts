// A patch of slow glowing ocean for water.glowing-ocean-swells. `swellSea` is the body of water seen on the ground
// plane, its long swells and troughs painted in two roles; `swellCrests` lays the luminous crest bands over the
// same swell field, so both shapes always line up. The field is drawn in the quad's uv space, so wave count and
// heading come from the effect's parameters and the same look holds at any size.
import { defineShape } from '../core/define.ts';

/** Shared GLSL: the rumpled shore distance (negative inside the sea) and the crest field (0 trough .. 1 crest line). */
const SEA = `
float seaEdge(vec2 uv) {
  float shore = 0.93 + 0.032 * sin(uv.x * 2.6 + PLAY * 6.2831853) * cos(uv.y * 2.1 - PLAY * 4.7)
              + 0.022 * sin(uv.y * 3.9 + PLAY * 3.1);
  return length(uv * vec2(1.0, 1.14)) - shore;
}
float swellCrest(vec2 uv, float t, float freq, float roll, float wander, float dir) {
  float ca = cos(dir), sa = sin(dir);
  float x = uv.x * ca + uv.y * sa;
  float y = -uv.x * sa + uv.y * ca;
  float bend = wander * (0.42 * sin(y * 2.4 + PLAY * 6.2831853 + t * 0.16)
                       + 0.22 * sin(y * 4.6 - PLAY * 4.1 - t * 0.11)
                       + 0.12 * sin(uv.x * 2.9 + uv.y * 1.7 - PLAY * 3.0 - t * 0.07));
  float k = max(freq, 0.5) * 3.14159265;
  float ph1 = x * k + bend - t * roll + PLAY * 2.0;
  float ph2 = (uv.x * cos(dir + 0.72) + uv.y * sin(dir + 0.72)) * k * 1.55
            + 0.32 * sin(y * 2.2 - t * 0.1) - t * roll * 0.76 + PLAY * 5.0;
  float ph3 = (uv.x * cos(dir - 0.86) + uv.y * sin(dir - 0.86)) * k * 2.7
            + 0.38 * sin(y * 3.1 + t * 0.18) + PLAY * 7.0;
  float a1 = pow(0.5 + 0.5 * cos(ph1), 2.4);
  float a2 = pow(0.5 + 0.5 * cos(ph2), 3.0);
  float a3 = pow(0.5 + 0.5 * cos(ph3), 4.0);
  return clamp(max(a1, a2 * 0.8) + 0.12 * a1 * a2 + 0.28 * a3, 0.0, 1.0);
}`;

/** The wave parameters both shapes share. `dir` is the swell heading in radians. */
const WAVE = { freq: 2.4, amp: 0.58, roll: 0.85, wander: 0.55, dir: 0.28 };

export const swellSea = defineShape({
  name: 'swell-sea',
  about:
    'A rumpled pool of slow rolling sea seen from above: c0 the lit swell, c1 the deep trough, c2 a fine ripple ' +
    'brightening. amp is the swell strength, freq the crest count, roll the travel, wander the bend and dir the heading.',
  params: WAVE,
  glsl: `${SEA}
vec4 shape(vec2 uv) {
  float e = seaEdge(uv);
  float body = fillw(e, 1.0);
  if (body < 0.002) return vec4(c0, 0.0);
  float h = swellCrest(uv, T, p_freq, p_roll, p_wander, p_dir);
  float amp = clamp(p_amp, 0.12, 1.2);
  float lit = smoothstep(0.05, 0.82, h * (0.78 + 0.4 * amp));
  vec3 rgb = mix(c1 * 0.6, c0, lit);
  // A little of the deep tone closes the shore edge so the sea sits in the scene.
  rgb = mix(rgb, c1 * 0.55, 0.3 * (1.0 - smoothstep(-0.14, 0.0, e)));
  return vec4(inked(rgb, e), body);
}`,
});

export const swellCrests = defineShape({
  name: 'swell-crests',
  about:
    'Luminous crest bands laid over the rolling sea: c0 the wide accent glow, c1 the hot core crest line, c2 a soft ' +
    'secondary haze. foam is the band width, amp its strength, freq the crest count, roll the travel, wander the bend and dir the heading.',
  params: { ...WAVE, foam: 0.42 },
  glsl: `${SEA}
vec4 shape(vec2 uv) {
  float e = seaEdge(uv);
  float body = fillw(e, 1.0);
  if (body < 0.002) return vec4(c0, 0.0);
  float amp = clamp(p_amp, 0.12, 1.2);
  float h = swellCrest(uv, T, p_freq, p_roll, p_wander, p_dir);
  float wamp = clamp(p_foam, 0.08, 1.0) * (0.45 + 0.55 * amp);
  float dOut = min(wamp * 0.95, 0.52);
  float dIn = max(dOut * 0.10, 0.03);
  float outer = 1.0 - dOut;
  float inner = 1.0 - dIn;
  float band = fillw((outer - h) * 2.0, 0.35);
  float core = fillw((inner - h) * 4.0, 0.16);
  float soft = smoothstep(0.15, 0.35, EDGE);
  // The crest is a gradient in soft themes (accent at the band edge, core at the ridge) and two solid bands flat.
  vec3 rgb = mix(c0, c1, core);
  rgb = mix(rgb, c2, 0.28 * band * (1.0 - core) * soft);
  // A slow breath runs along the swells so the glow is never a static stripe.
  float breath = 0.68 + 0.32 * sin(dot(uv, vec2(2.3, 1.7)) * 2.4 + T * 0.55 + PLAY * 6.2831853);
  float strength = 0.5 + 0.5 * amp;
  float glow = halo(max(0.0, outer - h), min(0.6, max(0.24, clamp(p_foam, 0.08, 1.0)))) * soft * strength * breath;
  float a = soft > 0.0 ? max(band * strength, glow * 0.8) : band;
  return vec4(rgb, clamp(a * body, 0.0, 1.0));
}`,
});
