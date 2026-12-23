// Custom SDF shapes for ice.fat-tyre-snow-bike: a rolling wide studded fat-bike tyre with carbide studs
// and turning spokes, a rhythmic stud-driven snow crystal spray fan, and a scrolling studded snow rut.
import { defineShape } from '../core/define.ts';

/**
 * Wide knobbly fat-bike tyre rolling smoothly with radial tread blocks, gleaming metal carbide studs,
 * wide alloy rim ring, and turning bicycle spokes.
 * c0: chunky knobbly tyre rubber & spokes (secondary), c1: wide alloy rim & hub (accent), c2: metal carbide studs & glint (core).
 */
export const fatTyre = defineShape({
  name: 'fat-tyre',
  about: 'A rolling wide studded fat-bike wheel with knobbly tread lugs, metal studs, alloy rim and turning spokes.',
  params: { radius: 0.78, studs: 14, turns: 2, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float rad = max(p_radius, 0.1);
  // Clockwise roll so the bike drives forward along +x; integer turns per period guarantees seamless wrap.
  float spin = -U * p_turns * 6.2831853 + p_phase * 6.2831853;
  float ang = atan(uv.y, uv.x + 1e-6) - spin;

  float studCnt = max(floor(p_studs + 0.5), 6.0);
  float lugCell = fract((ang / 6.2831853 + 2.0) * studCnt);
  float lugDist = abs(lugCell - 0.5) * 2.0;
  // Chunky protruding tread knobs around the fat tyre perimeter.
  float knobBump = (1.0 - smoothstep(0.25, 0.62, lugDist)) * rad * 0.11;
  float outerR = rad + knobBump;
  float innerTyreR = rad * 0.64;
  float rimInnerR = rad * 0.48;
  float hubR = rad * 0.17;

  float dOuter = r - outerR;
  float dTyre = max(dOuter, innerTyreR - r);
  float dRim = max(r - innerTyreR, rimInnerR - r);
  float dHub = r - hubR;

  // Eight rotating radial bicycle spokes spanning from hub to alloy rim.
  float spokeAng = mod(ang + 0.3926991, 0.7853982) - 0.3926991;
  float dSpokeLine = abs(r * sin(spokeAng)) - rad * 0.028;
  float dSpokes = max(dSpokeLine, max(r - rimInnerR - 0.01, hubR * 0.8 - r));

  // Crisp metal carbide studs seated on the tip of every tread knob.
  float studAng = (floor((ang / 6.2831853 + 2.0) * studCnt) + 0.5) * (6.2831853 / studCnt);
  vec2 studPos = (rad + rad * 0.095) * vec2(cos(studAng + spin), sin(studAng + spin));
  float studR = max(rad * 0.048, 0.72 * PIXEL);
  float dStud = length(uv - studPos) - studR;

  float dWheel = min(min(dTyre, dRim), min(dHub, dSpokes));
  float dAll = min(dWheel, dStud);

  float soft = step(0.2, EDGE);
  float tyreCov = fillw(dTyre, max(rad * 0.6, 0.08));
  float rimCov = fillw(dRim, max(rad * 0.4, 0.06));
  float hubCov = fillw(dHub, max(hubR * 1.4, 0.06));
  float spokeCov = fillw(dSpokes, max(rad * 0.25, 0.05));
  float studCov = fillw(dStud, max(studR * 1.6, 0.04));
  float bodyCov = max(max(tyreCov, rimCov), max(max(hubCov, spokeCov), studCov));

  // Subtle rim highlight & sidewall groove shading.
  float sidewallGroove = 1.0 - smoothstep(0.0, rad * 0.05, abs(r - rad * 0.82));
  vec3 tyreCol = mix(c0, c2, sidewallGroove * 0.2);
  vec3 rimCol = mix(c1, c2, 0.26 * (1.0 - smoothstep(0.0, rad * 0.06, abs(r - (innerTyreR + rimInnerR) * 0.5))));
  vec3 hubCol = mix(c1, c2, 0.35 * (1.0 - smoothstep(0.0, hubR * 0.6, r)));

  vec3 col = mix(tyreCol, c0, spokeCov);
  col = mix(col, rimCol, rimCov);
  col = mix(col, hubCol, hubCov);
  col = mix(col, c2, studCov);
  col = inked(col, dAll * max(1.0, 0.1 / max(rad * 0.3, 0.01)));

  float edgeFade = 1.0 - smoothstep(0.78, 0.98, r);
  float studGlow = EDGE * halo(max(dStud, 0.0), rad * 0.14) * 0.52 * edgeFade;
  float rimGlow = EDGE * halo(max(dRim, 0.0), rad * 0.12) * 0.28 * edgeFade;
  float aSoft = max(bodyCov, max(studGlow, rimGlow));
  vec3 softCol = mix(mix(c1, c2, step(rimGlow, studGlow)), col, clamp(bodyCov / max(aSoft, 0.001), 0.0, 1.0));

  return vec4(mix(col, softCol, soft), mix(bodyCov, aSoft, soft));
}`,
});

/**
 * Rhythmic rooster-tail fan of white snow crystals pushed rearward and upward by each metal stud.
 * c0: snow crystal fan body (primary), c1: prismatic icy shimmer streaks (accent), c2: bright crystal crest (core).
 */
export const studSnowFan = defineShape({
  name: 'stud-snow-fan',
  about: 'A rhythmic rooster-tail fan of snow crystals pulsing rearward and upward off a rolling studded tyre.',
  params: { arc: 0.72, reach: 1.45, studs: 14, turns: 2, power: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // Pivot near the lower-right contact patch of the quad so the snow fan sweeps boldly rearward (-x) and upward (+y).
  vec2 o = uv - vec2(0.68, -0.58);
  float len = length(o);
  // Base spray direction points back-and-up (~144 degrees = 2.51 rad).
  float baseDir = 2.51;
  float ang = atan(o.y, o.x + 1e-6);
  float diff = atan(sin(ang - baseDir), cos(ang - baseDir));

  float halfArc = max(p_arc * 0.5, 0.14);
  float reach = max(p_reach, 0.45);

  // Rhythmic stud impulse pulsing cleanly as each metal stud passes the snow contact patch (integer studs * turns wraps seamlessly).
  float pulses = max(floor(p_studs * p_turns + 0.5), 6.0);
  float wave = 0.5 + 0.5 * sin(U * pulses * 6.2831853 - len * 8.5 + p_phase * 6.2831853);
  float plumeReach = reach * (0.82 + 0.18 * wave);

  // Graceful gravity droop curving the outer tips of the snow fan back down toward the packed trail.
  float droop = 0.28 * pow(clamp(len / reach, 0.0, 1.0), 1.6);
  float curvedDiff = diff + droop;

  float radialStreaks = 0.5 + 0.5 * cos((curvedDiff / halfArc) * 9.5 - U * p_turns * 6.2831853);
  float angEnv = 1.0 - smoothstep(halfArc * 0.24, halfArc, abs(curvedDiff));
  float lenEnv = smoothstep(0.05, 0.22, len) * (1.0 - smoothstep(plumeReach * 0.48, plumeReach, len));

  float soft = step(0.2, EDGE);
  float quadFade = 1.0 - smoothstep(0.82, 0.99, max(abs(uv.x), abs(uv.y)));

  float aSoft = angEnv * lenEnv * (0.62 + 0.38 * radialStreaks * (0.65 + 0.35 * wave)) * clamp(p_power, 0.0, 1.4) * quadFade;
  vec3 softCol = mix(c1, c0, smoothstep(0.14, 0.72, angEnv * (0.68 + 0.32 * radialStreaks)));
  softCol = mix(softCol, c2, clamp(pow(clamp(1.0 - len / reach, 0.0, 1.0), 1.35) * (0.48 + 0.44 * wave) * angEnv, 0.0, 0.92));

  // Flat themes: bold three-plume stylized comic/pixel snow fan tapering cleanly to pointed spray tips.
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float pLen = clamp(len / plumeReach, 0.0, 1.0);
  float wBand = halfArc * 0.42 * clamp(p_power, 0.0, 1.35) * (0.35 + 0.85 * pLen) * (1.0 - 0.92 * pLen * pLen);
  float d0 = abs(curvedDiff) * max(len, 0.26) - max(wBand * 1.15 * max(len, 0.26), 0.76 * PIXEL);
  float d1 = abs(abs(curvedDiff) - halfArc * 0.58) * max(len, 0.26) - max(wBand * 0.78 * max(len, 0.26), 0.72 * PIXEL);
  float dFan = min(d0, d1);
  float mask = step(0.08, len) * step(len, plumeReach * 0.96);
  float aFlat = fillw(dFan, 0.08) * mask * step(max(0.015, 1.35 * px), wBand * max(len, 0.26));
  vec3 flatCol = mix(c1, c0, step(d0, d1));
  flatCol = mix(flatCol, c2, step(len, plumeReach * 0.52) * step(d0, 0.0));
  flatCol = inked(flatCol, dFan * max(1.0, 0.14 / max(wBand * max(len, 0.26), 0.001)));

  return vec4(mix(flatCol, softCol, soft), mix(aFlat, aSoft, soft));
}`,
});

/**
 * Packed snow trail surface beneath the fat tyre with scrolling dashed carbide-stud tracks.
 * c0: packed snow surface ridge (primary), c1: carved rut trough & stud notches (secondary), c2: snow frost glint (core).
 */
export const snowRut = defineShape({
  name: 'snow-rut',
  about: 'A packed snow trail surface with scrolling dashed stud tracks carved behind a rolling tyre.',
  params: { hx: 0.85, hy: 0.16, studs: 14, turns: 2, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float hx = max(p_hx, 0.15);
  float hy = max(p_hy, 0.04);
  float r = hy * 0.85;
  vec2 q = abs(uv) - vec2(max(hx - r, 0.02), max(hy - r, 0.005));
  float dBar = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;

  // Stud track notches scroll smoothly rearward (-x) at exact whole cycles per period for seamless looping.
  float cycles = max(floor(p_turns * 3.0 + 0.5), 3.0);
  float trackU = uv.x * 3.8 + U * cycles + p_phase;
  float notch = step(0.45, fract(trackU)) * step(abs(uv.y), hy * 0.45) * step(uv.x, hx * 0.45);
  float crest = 1.0 - smoothstep(0.0, hy * 0.55, abs(uv.y - hy * 0.45));

  float cov = fillw(dBar, max(hy * 1.4, 0.05));
  float soft = step(0.2, EDGE);
  float edgeFade = 1.0 - smoothstep(0.74, 0.98, abs(uv.x));
  float glowSoft = EDGE * halo(max(dBar, 0.0), hy * 1.35) * 0.35 * edgeFade;

  vec3 baseCol = mix(c0, c1, clamp(notch * 0.72 + step(uv.y, -hy * 0.18) * 0.42, 0.0, 0.9));
  baseCol = mix(baseCol, c2, crest * 0.48 * (1.0 - notch));
  baseCol = inked(baseCol, dBar * max(1.0, 0.14 / max(hy, 0.005)));

  float aSoft = max(cov, glowSoft);
  vec3 softCol = mix(c0, baseCol, clamp(cov / max(aSoft, 0.001), 0.0, 1.0));
  return vec4(mix(baseCol, softCol, soft), mix(cov, aSoft, soft));
}`,
});
