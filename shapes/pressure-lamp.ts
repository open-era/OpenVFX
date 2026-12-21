// Pressure lamp shapes: a fading halo pool, a hot sputtering core and an expanding pressure ripple.
// Every shape paints only with c0, c1 and c2 (theme roles), shrinks and fades to nothing as `level` reaches 0,
// and draws solid cel shapes in flat themes (EDGE <= 0.2) without see-through paint or ink outlines.
import { defineShape } from '../core/define.ts';

/**
 * An expanding pressure crest ring. Its outer leading rim is bright and crisp, the trailing edge nearest the source
 * melts into the second colour, and a soft wake trails behind it in soft themes. In flat themes the band is solid
 * cel colour with no soft wake; in pixel themes it is never thinner than two art pixels, so it never breaks into dots.
 * `width` is its thickness as a share of the quad (the flat-theme thinning input).
 */
export const pressureRipple = defineShape({
  name: 'pressure-ripple',
  about: 'An expanding pressure crest ring with a crisp leading rim and a soft trailing wake.',
  params: { radius: 0.5, width: 0.08, bloom: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float w = max(p_width, 0.0);
  float pix = PIXEL;
  float halfW = max(w * 0.5, pix * 1.0);
  float d = abs(r - p_radius) - halfW;
  float softTheme = step(0.2, EDGE);
  float on = mix(step(0.0005, w), smoothstep(0.0, 0.010, w), softTheme);
  float across = clamp(0.5 + (r - p_radius) / max(halfW * 2.0, 1e-4), 0.0, 1.0);

  // Soft light wake: a wide halo behind the band, only in soft themes, kept inside the quad's edge.
  float room = max(0.0, 0.985 - (p_radius + halfW));
  float wakeR = min(halfW * 1.7 + 0.03, room);
  float wake = softTheme * EDGE * clamp(p_bloom, 0.0, 1.5) * 0.55 * step(0.005, room)
    * halo(max(d, 0.0), max(wakeR, 1e-4)) * on;
  // Solid body of the crest: accent leading rim, second-colour trailing edge.
  vec3 rgb = mix(c1, c0, smoothstep(0.12, 0.82, across));
  float cover = fillw(d, 0.22) * on;
  vec3 outRgb = mix(c0, rgb, clamp(cover / max(cover + wake * (1.0 - cover), 1e-4), 0.0, 1.0));
  return vec4(outRgb, clamp(max(cover, wake), 0.0, 1.0));
}`,
});

/**
 * The soft halo of a pressure lamp. Shrinks and cools as its pressure (`level`) falls; the thin `band` near the rim
 * keeps a faint accent ring visible on the cooling glass. Use with a size that matches `radius`.
 */
export const pressureHalo = defineShape({
  name: 'pressure-halo',
  about: 'A lamp halo that shrinks and cools as pressure drops, with a faint accent rim band.',
  params: { radius: 0.78, level: 0.8, band: 0.7, wobble: 0.6, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float lvl = clamp(p_level, 0.0, 1.0);
  float t = 6.2831853 * (U + p_phase);
  float wob = p_wobble * (0.036 * sin(ang * 2.0 + t) + 0.024 * cos(ang * 3.0 - t * 1.3));
  float rimMask = 1.0 - smoothstep(0.84, 0.96, r);
  float lit = smoothstep(0.0, 0.07, lvl);
  float alive = step(0.03, lvl);

  // Soft themes: smooth pool whose radius and warmth fall with pressure.
  float radSoft = max(0.05, p_radius * (0.40 + 0.60 * lvl) * (1.0 + wob));
  float rn = r / radSoft;
  float body = pow(clamp(1.0 - rn, 0.0, 1.0), 1.55) * rimMask;
  float bd = (rn - 0.60) / 0.11;
  float band = exp(-bd * bd) * clamp(p_band, 0.0, 1.5) * rimMask;
  float softA = clamp(body * (0.12 + 0.80 * lvl) + band * (0.10 + 0.30 * lvl), 0.0, 0.94) * lit;
  vec3 softCol = mix(c0, c1, smoothstep(0.10, 0.74, rn));
  softCol = mix(softCol, c2, clamp(band * 0.85, 0.0, 0.85));

  // Flat themes: solid cel pool: outer penumbra c1, inner pool c0, accent pressure ring c2.
  float px = max(PIXEL, 0.004);
  float radHard = max(0.05, p_radius * (0.34 + 0.62 * lvl) * (1.0 + wob));
  float outerCov = fillw(r - radHard, 0.34) * rimMask * alive;
  float innerCov = fillw(r - radHard * 0.60, 0.28) * outerCov;
  float ringHalf = max(0.050 * clamp(p_band, 0.0, 1.4), px * 1.05);
  float ringCov = fillw(abs(r - radHard * 0.76 * (1.0 + 0.5 * wob)) - ringHalf, 0.22) * step(0.06, p_band) * outerCov;
  vec3 hardCol = mix(c1, c0, innerCov);
  hardCol = mix(hardCol, c2, ringCov);

  float useSoft = step(0.2, EDGE);
  return vec4(mix(hardCol, softCol, useSoft), mix(max(outerCov, ringCov), softA, useSoft));
}`,
});

/**
 * The hot core of a pressure lamp with short sputtering ticks around it. `level` shrinks the core, `sputter` makes
 * the ticks flare unevenly, and both die away when the pressure is gone.
 */
export const pressureCore = defineShape({
  name: 'pressure-core',
  about: 'A hot lamp core orb with short flickering pressure ticks that shrink as the lamp fades.',
  params: { radius: 0.5, level: 0.8, rays: 5, sputter: 0.6, phase: 0, tilt: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float lvl = clamp(p_level, 0.0, 1.0);
  float ang = atan(uv.y, uv.x) - p_tilt;
  float nRays = max(3.0, floor(p_rays + 0.5));
  float sector = 6.2831853 / nRays;
  float idx = floor(ang / sector + 0.5);
  float aLocal = abs(ang - idx * sector);
  float hsel = hash21(vec2(idx + 9.0, floor(p_phase * 31.0) + 2.0));
  float flick = 0.5 + 0.5 * sin(6.2831853 * (U * (1.0 + 2.0 * hsel) + hsel * 2.0 + p_phase));
  float softTheme = step(0.2, EDGE);
  float dirMask = mix(1.0 - step(0.80, r), 1.0 - smoothstep(0.80, 0.96, r), softTheme);
  float lit = smoothstep(0.0, 0.07, lvl);
  float alive = step(0.03, lvl);
  float sput = clamp(p_sputter, 0.0, 1.0);

  // Soft themes: hot heart, warm body glow and short flickering pressure ticks.
  float bodyR = max(0.04, p_radius * (0.26 + 0.74 * lvl));
  float hot = exp(-(r * r) / max(0.0008, bodyR * bodyR * 0.18));
  float glowBody = pow(clamp(1.0 - r / max(bodyR * 1.18, 0.06), 0.0, 1.0), 1.8) * dirMask;
  float perp = r * sin(min(aLocal, 1.5707963));
  float rayLen = min(0.78, bodyR * (1.35 + 1.15 * sput * flick * (0.4 + 0.6 * hsel)) * (0.55 + 0.45 * lvl));
  float t = clamp(r / max(rayLen, 0.04), 0.0, 1.0);
  float halfW = bodyR * (0.16 + 0.10 * lvl) * (0.45 + 0.55 * sput) * pow(1.0 - t, 1.35);
  float ray = exp(-(perp * perp) / max(0.00035, halfW * halfW)) * (1.0 - smoothstep(0.52, 1.0, t)) * dirMask * step(0.12, sput) * step(0.04, lvl);
  float softA = clamp(max(max(hot * (0.35 + 0.65 * lvl), glowBody * (0.18 + 0.80 * lvl)), ray * (0.30 + 0.55 * lvl)), 0.0, 1.0) * lit;
  vec3 softCol = mix(c2, c1, clamp(glowBody * 1.2 + ray * 0.8, 0.0, 1.0));
  softCol = mix(softCol, c0, clamp(hot * (0.35 + 0.65 * lvl) + ray * 0.3, 0.0, 1.0));

  // Flat themes: crisp orb (c2 rim, c1 body, c0 hot centre) with short solid ticks outside it.
  float orbR = max(0.05, p_radius * (0.26 + 0.68 * lvl));
  float rimCov = fillw(r - orbR, 0.32) * alive;
  float bodyCov = fillw(r - orbR * 0.70, 0.28) * rimCov;
  float coreCov = fillw(r - orbR * (0.36 + 0.22 * lvl), 0.24) * bodyCov;
  float tickLen = min(0.78, orbR * (1.3 + 0.95 * sput * (0.45 + 0.55 * hsel)) * (0.6 + 0.4 * lvl));
  float tickW = max(orbR * 0.15, max(PIXEL, 0.004) * 1.1);
  float tickD = max(perp - tickW * (1.0 - clamp(r / max(tickLen, 0.05), 0.0, 1.0)), r - tickLen);
  float tickCov = fillw(tickD, 0.22) * step(0.12, sput) * alive * dirMask * (1.0 - rimCov);
  vec3 hardCol = mix(c2, c1, bodyCov);
  hardCol = mix(hardCol, c0, coreCov);
  hardCol = mix(hardCol, c1, clamp(tickCov * 0.85, 0.0, 1.0));

  float useSoft = step(0.2, EDGE);
  return vec4(mix(hardCol, softCol, useSoft), mix(max(rimCov, tickCov), softA, useSoft));
}`,
});
