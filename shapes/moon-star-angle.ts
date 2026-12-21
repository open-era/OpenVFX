// Shapes for cosmic.moon-star-angle: a crescent moon marker, a four-point star marker, and a protractor arc with
// graduation ticks, a moving head dot and an observer mark at the centre of the arc.
import { defineShape } from '../core/define.ts';

/** A crescent moon: a lit body with soft maria patches and a brighter rim along the outer edge. */
export const crescentMoon = defineShape({
  name: 'moon-star-angle-moon',
  about: 'A crescent moon with soft maria patches and a brighter lit outer rim.',
  params: {
    radius: 0.78,
    cutX: -0.27,
    cutY: 0.1,
    cutR: 0.7,
    maria: 0.32,
    rim: 0.7,
    halo: 0.22,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float dBody = r - p_radius;
  float dCut = length(uv - vec2(p_cutX, p_cutY)) - p_cutR;
  float d = max(dBody, -dCut);
  float rim = smoothstep(p_radius - 0.15, p_radius, r) * step(0.0, dCut);
  float n = fbm(uv * 4.2 + vec2(1.7, 4.3) + PLAY * 29.0);
  float maria = p_maria * smoothstep(0.4, 0.72, n);
  vec3 body = mix(c0, c1, maria);
  vec3 col = mix(body, c2, p_rim * rim);
  float a = fillw(d, 0.4);
  float glow = EDGE * p_halo * halo(max(d, 0.0), 0.24);
  col = mix(col, c2, glow);
  a = max(a, glow);
  return vec4(col, a);
}`,
});

/** A four-point sparkle star with a hot core and a soft halo. */
export const sparkStar = defineShape({
  name: 'moon-star-angle-star',
  about: 'A four-point sparkle star with a hot core and a soft halo.',
  params: {
    radius: 0.86,
    point: 0.55,
    core: 0.24,
    halo: 0.3,
  },
  glsl: `vec4 shape(vec2 uv) {
  float a = atan(uv.y, uv.x + 1e-5);
  float ca = max(abs(cos(a)), 1e-4);
  float sa = max(abs(sin(a)), 1e-4);
  float edge = p_radius * pow(pow(ca, p_point) + pow(sa, p_point), -1.0 / p_point);
  float r = length(uv);
  float d = r - edge;
  float k = smoothstep(0.0, max(edge, 1e-4) * 0.8, r);
  vec3 col = mix(c0, c1, k);
  float cdm = r - p_core;
  float coreA = fillw(cdm, 0.28);
  col = mix(col, c0, coreA * 0.6);
  float a2 = max(fill(d), coreA);
  float glow = EDGE * p_halo * halo(max(d, 0.0), 0.22);
  col = mix(col, c2, glow);
  a2 = max(a2, glow);
  return vec4(col, a2);
}`,
});

/** A protractor arc centred on the observer: band, graduation ticks, moving head dot and origin mark. */
export const measureArc = defineShape({
  name: 'moon-star-angle-arc',
  about: 'A protractor arc around the observer with graduation ticks, a head dot at the sweep end and an origin mark.',
  params: {
    radius: 0.645,
    width: 0.06,
    start: 1.0,
    span: 0.8,
    sweep: 1,
    ticks: 9,
    majorEvery: 2,
    tickLen: 0.07,
    majorLen: 0.12,
    tickWidth: 0.035,
    tickGap: 0.03,
    headSize: 0.06,
    originR: 0.045,
    originRing: 0.09,
    ox: 0,
    oy: 0,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(p_ox, p_oy);
  float r = length(q);
  float a = atan(q.y, q.x + 1e-5);
  float delta = a - p_start;
  delta = mod(delta + 3.14159265, 6.2831853) - 3.14159265;
  float sgn = p_span < 0.0 ? -1.0 : 1.0;
  float spanA = max(abs(p_span), 1e-4);
  float ddir = delta * sgn;
  float t = ddir / spanA;
  float halfW = p_width * 0.5;

  // The arc band, capped at the start ray and at the sweeping head.
  float along = ddir * p_radius;
  float totalArc = p_sweep * spanA * p_radius;
  float dArc = max(abs(r - p_radius) - halfW, max(-along, along - totalArc));
  float arcA = fillw(dArc, p_width);
  vec3 arcCol = mix(c0, c1, clamp(t, 0.0, 1.0));

  // Graduation ticks outside the band, each popping in as the head sweeps past it.
  float stepA = spanA / max(p_ticks, 1.0);
  float ti = clamp(floor(ddir / stepA + 0.5), 0.0, p_ticks);
  float ta = ti * stepA;
  float isEnd = max(step(ti, 0.5), step(p_ticks - 0.5, ti));
  float m = mod(ti, max(p_majorEvery, 1.0));
  float isMajor = max(isEnd, max(step(m, 0.01), step(max(p_majorEvery, 1.0) - 0.01, m)));
  float vis = clamp((p_sweep * (p_ticks + 1.0) - ti) / 0.8, 0.0, 1.0);
  float len = mix(p_tickLen, p_majorLen, isMajor) * vis;
  float tw = p_tickWidth * (1.0 + 0.35 * isMajor);
  float ang = p_start + sgn * ta;
  vec2 dir = vec2(cos(ang), sin(ang));
  float alongT = dot(q, dir);
  float perpT = abs(q.x * dir.y - q.y * dir.x);
  float r0 = p_radius + halfW + p_tickGap;
  float dTick = max(perpT - tw * 0.5, max(r0 - alongT, alongT - (r0 + len)));
  float tickA = fillw(dTick, tw) * step(0.02, vis);
  vec3 tickCol = mix(c0, c2, isMajor);

  // Bright head dot riding the end of the swept arc.
  float headA = p_start + sgn * p_sweep * spanA;
  vec2 hp = vec2(cos(headA), sin(headA)) * p_radius;
  float dHead = length(q - hp) - p_headSize;
  float headFill = fillw(dHead, p_headSize * 2.0);
  float headHalo = EDGE * 0.28 * halo(max(dHead, 0.0), p_headSize * 1.5);

  // Origin mark: a small dot with a ring around it.
  float dDot = r - p_originR;
  float dRing = abs(r - p_originRing) - p_tickWidth * 0.7;
  float ringA = fillw(dRing, p_tickWidth * 1.6);
  float dotA = fillw(dDot, p_originR * 2.0);

  float arcHalo = EDGE * 0.1 * halo(max(dArc, 0.0), halfW * 1.8);
  float aOut = max(arcA, arcHalo);
  vec3 rgb = mix(arcCol, c1, arcHalo / max(aOut, 1e-4));
  rgb = mix(rgb, tickCol, tickA);
  aOut = max(aOut, tickA);
  rgb = mix(rgb, c2, max(headFill, headHalo));
  aOut = max(aOut, max(headFill, headHalo));
  rgb = mix(rgb, c0, ringA);
  aOut = max(aOut, ringA);
  rgb = mix(rgb, c2, dotA);
  aOut = max(aOut, dotA);
  return vec4(rgb, aOut);
}`,
});
