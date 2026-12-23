// Shapes for amber-lit smoke forming a silhouette: a hooded/cloaked standing figure condensing out of swirling smoke
// with crisp backlit rim lighting, and a billowing backlit smoke aura / ground light pool behind it.
import { defineShape } from '../core/define.ts';

/**
 * A standing figure silhouette that condenses upward from billowing smoke (`form` 0..1) and unravels back into smoke
 * (`dissolve` 0..1). c0 is the dark smoky body, c1 the bright backlit rim along the contour, and c2 the lit smoke fringe.
 */
export const smokeSilhouette = defineShape({
  name: 'smoke-silhouette',
  about: 'A standing figure silhouette condensing from swirling smoke with a sharp backlit rim. c0 body, c1 rim, c2 fringe.',
  params: {
    form: 1,
    dissolve: 0,
    breadth: 1,
    rim: 0.095,
    rimGlow: 1,
    sway: 0.032,
    scroll: 1,
  },
  glsl: `float silSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float silCap(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
vec4 shape(vec2 uv) {
  float on = step(0.015, p_form) * step(p_dissolve, 0.985);
  vec2 q = uv * 1.38 + vec2(0.0, -0.02);
  float tWrap = mod(T, 24.0);
  vec2 seedOff = vec2(fract(PLAY * 7.13) * 17.0, fract(PLAY * 3.71) * 11.0);
  float swayX = p_sway * sin(tWrap * 1.9 + q.y * 2.2 + PLAY * 6.2831853) * smoothstep(-0.85, 0.58, q.y);
  q.x -= swayX;

  float flow = fbm(vec2(q.x * 2.5, q.y * 2.2 - tWrap * 0.78 * p_scroll) + seedOff);
  float detail = vnoise(vec2(q.x * 5.2 + 1.4, q.y * 4.4 - tWrap * 1.25 * p_scroll) + seedOff * 1.3);
  float hem = (1.0 - smoothstep(-0.82, -0.08, q.y));
  float chaos = (1.0 - p_form) * 0.22 + p_dissolve * 0.25;
  // Keep head and shoulders crisp once formed; let the lower smoky cloak billow richly.
  vec2 p = q + vec2(
    (flow - 0.5) * (0.032 + 0.14 * hem + chaos),
    (detail - 0.5) * (0.018 + 0.07 * hem + chaos * 0.45)
  );

  float bw = clamp(p_breadth, 0.72, 1.35);
  float headR = 0.175 * (0.9 + 0.1 * bw);

  // Distinct human head, clear neck notch, broad sculpted shoulders, draped arms, and billowing smoky lower cloak.
  float dHead = length(p - vec2(0.0, 0.58)) - headR;
  float dNeck = silCap(p, vec2(0.0, 0.35), vec2(0.0, 0.46), 0.068 * bw, 0.062);
  float dShoulders = silCap(p, vec2(-0.34 * bw, 0.26), vec2(0.34 * bw, 0.26), 0.122, 0.122);
  float dChest = silCap(p, vec2(0.0, 0.25), vec2(0.0, -0.10), 0.25 * bw, 0.19 * bw);
  float dCloak = silCap(p, vec2(0.0, -0.08), vec2(0.0, -0.58), 0.21 * bw, 0.32 * bw);
  float dArmL = silCap(p, vec2(-0.33 * bw, 0.23), vec2(-0.43 * bw, -0.20), 0.090 * bw, 0.072 * bw);
  float dArmR = silCap(p, vec2(0.33 * bw, 0.23), vec2(0.43 * bw, -0.20), 0.090 * bw, 0.072 * bw);

  float d = silSmin(dHead, dNeck, 0.045);
  d = silSmin(d, dShoulders, 0.085);
  d = silSmin(d, dChest, 0.09);
  d = silSmin(d, dCloak, 0.13);
  d = silSmin(d, dArmL, 0.075);
  d = silSmin(d, dArmR, 0.075);

  // Wispy rising smoke curls along the lower cloak hem and outer contour.
  d -= (flow - 0.46) * (0.03 + 0.18 * hem);

  // Condense upward out of swirling smoke as form goes 0 -> 1.
  float formLine = mix(-1.05, 1.05, p_form);
  float formLack = clamp((q.y - formLine) * 0.85 + (1.0 - p_form) * (0.24 + 0.34 * detail), 0.0, 1.2);
  d += formLack;

  // Unravel into swirling smoke wisps across the figure as dissolve goes 0 -> 1 (no lingering bottom stub).
  float dissMask = p_dissolve * (0.48 + 0.46 * (1.0 - flow) + 0.14 * abs(q.y + 0.05));
  d += dissMask;

  d = mix(1.0, d, on);

  float body = fill(d);
  float rimW = max(p_rim, PIXEL * 1.9);
  // Keep rim razor-crisp on the contour so the head, torso, and arms stay a bold dark smoky silhouette.
  float innerRim = smoothstep(-rimW * 0.48, -rimW * 0.04, d);
  float midRim = smoothstep(-rimW * 1.02, -rimW * 0.24, d);
  float topLight = 0.78 + 0.22 * smoothstep(-0.65, 0.60, q.y);
  float eddy = smoothstep(0.52, 0.88, flow * 0.65 + detail * 0.35) * (0.12 + 0.24 * hem);

  vec3 bodyRgb = mix(c0, c2, clamp(midRim * 0.66 + eddy * 0.52, 0.0, 1.0));
  bodyRgb = mix(bodyRgb, c1, clamp(innerRim * topLight, 0.0, 1.0));

  float softFlag = step(0.2, EDGE);
  // Keep halo strictly inside the quad border with a gentle edge taper so it never clips.
  float quadSafe = (1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y))));
  float outerHalo = softFlag * EDGE * 0.82 * p_rimGlow * halo(max(d, 0.0), 0.13 + 0.42 * p_rim) * quadSafe * on;
  vec3 haloRgb = mix(c1, c2, smoothstep(0.0, 0.20, max(d, 0.0)));
  vec3 finalRgb = mix(haloRgb, inked(bodyRgb, d), body);
  float a = max(body * quadSafe, outerHalo);
  return vec4(finalRgb, a * on);
}`,
});

/**
 * A billowing backlit smoke aura / ground light pool behind the silhouette. Soft styles draw a luminous volumetric
 * smoke glow; flat styles draw a ragged multi-lobed backlit cloud that shrinks cleanly to zero via `open`.
 */
export const amberBacklight = defineShape({
  name: 'smoke-silhouette-backlight',
  about: 'A billowing backlit smoke aura and light pool shading from hot c1 core through c0 glow to c2 smoke edge.',
  thin: 'open',
  params: {
    open: 1,
    swirl: 0.75,
    scroll: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float on = step(0.02, p_open);
  float tWrap = mod(T, 24.0);
  vec2 seedOff = vec2(fract(PLAY * 5.17) * 13.0, fract(PLAY * 9.31) * 19.0);
  float n1 = fbm(vec2(uv.x * 2.4, uv.y * 2.1 - tWrap * 0.6 * p_scroll) + seedOff);
  float n2 = vnoise(vec2(uv.x * 4.4 + 2.1, uv.y * 3.8 - tWrap * 0.9 * p_scroll) + seedOff * 0.7);
  float r = length(uv * vec2(1.05, 0.96));
  float billow = (n1 - 0.48) * 0.36 + (n2 - 0.5) * 0.18;
  float rad = max(0.0, p_open * (0.76 + billow * p_swirl));
  float d = mix(1.0, r - rad, on);

  float normR = clamp(r / max(rad, 0.05), 0.0, 1.0);
  vec3 rgb = mix(c1, c0, smoothstep(0.12, 0.58, normR));
  rgb = mix(rgb, c2, smoothstep(0.62, 0.96, normR));

  float softFlag = step(0.2, EDGE);
  float softA = pow(clamp(1.0 - normR, 0.0, 1.0), 1.55) * (0.68 + 0.32 * n1) * (1.0 - smoothstep(0.80, 1.0, r)) * on;
  // Flat styles draw a tighter, organic cloud glow behind the silhouette without a heavy oval outline.
  float flatD = mix(1.0, r - rad * 0.78, on);
  float flatA = fill(flatD) * on;
  float a = mix(flatA, softA, softFlag);
  vec3 col = mix(inked(rgb, flatD), rgb, softFlag);
  return vec4(col, a);
}`,
});
