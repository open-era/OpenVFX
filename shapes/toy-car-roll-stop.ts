// A chunky side-view toy car (body, cabin, window, bumper, lights), its spoked wheel, and the twin rubber scuff
// marks and dust flecks its wheels press into the floor as it rolls up and stops. Colours come only from c0, c1
// and c2; tones are mixed from those roles inside the shader.
import { defineShape } from '../core/define.ts';

const sdf = `float bevel(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}
float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
float sdCap(vec2 p, vec2 a, vec2 b, float r) {
  return sdSeg(p, a, b) - r;
}`;

/**
 * Side profile of a chunky toy car facing right, drawn in design units with (0, 0) at the middle of its ground
 * contact and y up. The quad covers the body box x -0.76..0.76, y -0.06..1.06. The body, cabin, front and rear
 * bumpers and a little roof knob make the silhouette; the paint shades from c0 on top to c1 underneath, with dark
 * wheel wells, a c2 side stripe, window glass, roof knob, lights and door handle. Wheels are drawn by toyWheel.
 */
export const toyCarBody = defineShape({
  name: 'toy-car-roll-stop-body',
  about: 'A chunky toy car in side view: rounded body and cabin, window with a pillar, side stripe, bumpers, lights and a roof knob.',
  params: { shine: 1 },
  glsl: `${sdf}
vec4 shape(vec2 uv) {
  vec2 q = vec2(0.0, 0.50) + uv * vec2(0.76, 0.56);
  float chassis = bevel(q - vec2(0.010, 0.355), vec2(0.610, 0.135), 0.105);
  float cabin = bevel(q - vec2(-0.060, 0.615), vec2(0.350, 0.225), 0.128);
  float bumpF = sdCap(q, vec2(0.580, 0.265), vec2(0.648, 0.265), 0.046);
  float bumpR = sdCap(q, vec2(-0.580, 0.275), vec2(-0.640, 0.275), 0.046);
  float knob = bevel(q - vec2(-0.240, 0.862), vec2(0.068, 0.034), 0.030);
  float d = min(min(chassis, cabin), min(min(bumpF, bumpR), knob));

  float rise = smoothstep(0.18, 0.86, q.y);
  vec3 paint = mix(c1, c0, 0.30 + 0.66 * rise);
  paint = mix(paint, c1 * 0.78, 0.30 * (1.0 - smoothstep(-0.55, 0.12, q.x)));
  paint = mix(paint, mix(c1, c0, 0.16), 0.34 * (1.0 - smoothstep(0.21, 0.36, q.y)));
  paint = mix(paint, mix(c0, c2, 0.16), 0.42 * p_shine * smoothstep(0.70, 0.86, q.y));
  vec3 col = paint;

  // Dark wheel wells behind where the wheels are drawn.
  float arch = min(length(q - vec2(-0.40, 0.21)), length(q - vec2(0.42, 0.21))) - 0.262;
  col = mix(col, mix(c1 * 0.62, c0, 0.16), 0.88 * fillw(arch, 0.26));

  // Side racing stripe along the chassis.
  float stripe = bevel(q - vec2(0.020, 0.340), vec2(0.545, 0.025), 0.023);
  vec3 stripeCol = mix(c2, c0, 0.14 + 0.26 * smoothstep(0.320, 0.362, q.y));
  col = mix(col, stripeCol, fillw(stripe, 0.07));

  // Cabin window with a frame, diagonal sheen and centre pillar.
  float frame = bevel(q - vec2(-0.060, 0.635), vec2(0.272, 0.152), 0.072);
  float win = bevel(q - vec2(-0.060, 0.635), vec2(0.242, 0.125), 0.058);
  col = mix(col, mix(c1, c0, 0.18), fillw(frame, 0.08));
  vec3 glass = mix(mix(c2, c1, 0.30), c2, smoothstep(0.55, 0.79, q.y));
  glass = mix(glass, mix(c2, c0, 0.58), 0.70 * fillw(abs(q.x + (q.y - 0.635) * 0.55 - 0.050) - 0.022, 0.06));
  col = mix(col, glass, fillw(win, 0.07));
  float pillar = max(max(abs(q.x + 0.035) - 0.016, abs(q.y - 0.635) - 0.152), -(win + 0.006));
  col = mix(col, mix(c0, c1, 0.30), fillw(pillar, 0.05));

  // Roof knob painted in the accent colour with a highlight.
  col = mix(col, mix(c2, c1, 0.30), fillw(knob, 0.06));
  col = mix(col, mix(c2, c0, 0.50), 0.65 * fillw(length(q - vec2(-0.252, 0.874)) - 0.024, 0.04));

  // Door seam and handle.
  float seam = max(abs(q.x - 0.095) - 0.009, abs(q.y - 0.370) - 0.100);
  col = mix(col, mix(c1, c0, 0.12), 0.60 * fillw(seam, 0.04));
  float handle = bevel(q - vec2(0.165, 0.428), vec2(0.030, 0.013), 0.011);
  col = mix(col, mix(c2, c0, 0.40), fillw(handle, 0.04));

  // Headlight lens and bezel at the nose.
  vec2 hq = q - vec2(0.575, 0.390);
  col = mix(col, mix(c1, c0, 0.25), fillw(length(hq) - 0.058, 0.06));
  col = mix(col, mix(c2, c0, 0.62 + 0.26 * (1.0 - smoothstep(-0.04, 0.03, hq.y))), fillw(length(hq) - 0.045, 0.05));
  col = mix(col, mix(c0, c2, 0.10), 0.60 * fillw(length(hq + vec2(0.010, 0.013)) - 0.019, 0.03));

  // Tail light at the back.
  vec2 tq = q - vec2(-0.575, 0.390);
  col = mix(col, mix(c1, c0, 0.20), fillw(length(tq) - 0.050, 0.06));
  col = mix(col, mix(c2, c0, 0.16), fillw(length(tq) - 0.037, 0.05));

  return vec4(inked(col, d * 1.22), fill(d));
}`,
});

/**
 * A toy wheel drawn face-on in uv -1..1: a dark rubber tire ringed with twelve lighter tread lugs, a bright rim
 * with a lip and shadow ring, five lug dots and a hub cap. Rotating the layer turns the lugs and tread, so the roll
 * reads at a glance. c0 is the bright rim, c1 the dark tire and c2 the lug dots and hub.
 */
export const toyWheel = defineShape({
  name: 'toy-car-roll-stop-wheel',
  about: 'A toy car wheel: dark rubber tire with tread lugs, bright rim, five lug dots and a hub cap.',
  params: { tread: 1 },
  glsl: `${sdf}
vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float sky = 0.5 + 0.5 * uv.y;

  float tire = r - 0.860;
  vec3 tireCol = mix(c1 * 0.40, c1 * 0.64, sky);
  vec3 col = tireCol;

  // Twelve tread lugs around the outer rubber.
  float step12 = 6.2831853 / 12.0;
  float a12 = (fract(ang / step12 + 0.5) - 0.5) * step12;
  vec2 p12 = vec2(r * cos(a12), r * sin(a12));
  float lug = bevel(p12 - vec2(0.765, 0.0), vec2(0.048, 0.030), 0.020);
  col = mix(col, mix(tireCol, c0 * 0.92, 0.55), p_tread * fillw(lug, 0.06));

  // Bright rim disc, shadowed groove and light lip.
  float rim = r - 0.565;
  col = mix(col, mix(c0, c1, 0.10 + 0.20 * (1.0 - sky)), fillw(rim, 0.10));
  col = mix(col, c1 * 0.55, 0.80 * fillw(abs(r - 0.615) - 0.020, 0.06));
  col = mix(col, mix(c0, c2, 0.34), fillw(abs(r - 0.520) - 0.022, 0.07));

  // Five lug dots around the rim.
  float step5 = 6.2831853 / 5.0;
  float a5 = (fract((ang - 0.18) / step5 + 0.5) - 0.5) * step5;
  vec2 p5 = vec2(r * cos(a5), r * sin(a5));
  float dotLug = length(p5 - vec2(0.345, 0.0)) - 0.090;
  col = mix(col, c2, fillw(dotLug, 0.08));
  col = mix(col, mix(c2, c0, 0.46), fillw(length(p5 - vec2(0.345, -0.028)) - 0.034, 0.05));

  // Hub cap.
  col = mix(col, mix(c1 * 0.60, c0 * 0.55, 0.30), fillw(r - 0.165, 0.08));
  col = mix(col, c2, fillw(r - 0.090, 0.05));
  col = mix(col, mix(c2, c0, 0.55), fillw(length(uv - vec2(-0.022, 0.024)) - 0.028, 0.04));

  return vec4(inked(col, tire), fill(tire));
}`,
});

/**
 * Twin tire scuff marks and scattered dust flecks pressed into the floor along uv.x (-1..1 from the rear wheel's
 * first touch to the front wheel's last), across uv.y. reach (0..1) is the share laid down so far, len the strip
 * length in wheel-size units, band the half thickness of each scuff line, shift a seeded phase for the tread
 * dashes and waviness.
 */
export const rollTrack = defineShape({
  name: 'toy-car-roll-stop-track',
  about: 'Twin rubber scuff marks and scattered dust flecks on the floor behind a rolling toy car.',
  params: { reach: 1, len: 3, band: 0.145, shift: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float front = clamp(p_reach, 0.0, 1.0);
  float xs = (uv.x + 1.0) * 0.5;
  float frontEdge = -0.94 + 1.88 * front;
  float wob = 0.030 * sin(uv.x * 19.0 + p_shift * 6.2831853) + 0.017 * sin(uv.x * 43.0 + p_shift * 9.0);
  float y = uv.y - wob;
  float cut = max(-0.94 - uv.x, uv.x - frontEdge);

  // Twin rubber scuff lines with tread dashes.
  float dScuff = max(abs(abs(y) - 0.560) - p_band, cut);
  float tread = 0.5 + 0.5 * sin((xs * p_len * 9.0 + p_shift) * 6.2831853);
  vec3 scuffCol = mix(c0 * 0.46, c0 * 0.72, clamp(0.25 + 0.55 * tread, 0.0, 1.0));
  scuffCol = mix(scuffCol, c2 * 0.60, 0.22 * smoothstep(0.65, 0.95, tread));

  // Sparse dust flecks scattered across the wake.
  vec2 fc = vec2(xs * p_len * 30.0 + p_shift * 13.0, (uv.y + 1.0) * 5.5 + p_shift * 3.0);
  vec2 ci = floor(fc);
  vec2 cf = fract(fc) - 0.5;
  float h = hash21(ci);
  float rad = 0.14 + 0.22 * hash21(ci + vec2(3.7, 1.9));
  float dSpeck = max(length(cf * vec2(1.0, 0.86)) - rad, cut);
  dSpeck = mix(3.0, dSpeck, step(0.50, h) * step(abs(y), 0.92));
  vec3 speckCol = mix(c0, c1, 0.34) * (0.62 + 0.30 * hash21(ci + vec2(7.3, 0.4)));

  vec3 col = mix(speckCol, scuffCol, fillw(dScuff, 0.22));
  return vec4(col, max(fillw(dScuff, 0.20), fillw(dSpeck, 0.20)));
}`,
});
