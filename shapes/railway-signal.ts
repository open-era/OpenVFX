// Railway signal shapes: a framed colour-light signal head with a hooded lit lens, its mast and foot,
// the lit lens glyph that changes colour, the halo around it and the pulse ring that carries the change.
// Soft themes (EDGE > 0.2) get glowing halos; flat themes draw crisp solid shapes with no see-through paint.
import { defineShape } from '../core/define.ts';

/** The signal head board: primary frame, secondary face, accent rivets, a hooded lit lens socket and an unlit lower lens. */
export const signalHead = defineShape({
  name: 'railway-signal-head',
  about: 'A colour-light railway signal head: framed board, hooded lit lens socket, unlit lower lens and rivets.',
  params: {
    /** Radius of the lit lens in quad uv (the quad half-size is 0.9 units at scale 1). */
    lens: 0.289,
    /** Colour change 0..1: the lens bezel and hood trim warm from primary toward accent. */
    change: 0,
  },
  glsl: `float sdRBox(vec2 p, vec2 c, vec2 h, float rr) {
  vec2 q = abs(p - c) - (h - vec2(rr));
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - rr;
}
vec4 shape(vec2 uv) {
  // Board centred at (0, -0.167), half-size (0.533, 0.789), corner radius 0.20.
  float dB = sdRBox(uv, vec2(0.0, -0.167), vec2(0.533, 0.789), 0.20);
  float ch = clamp(p_change, 0.0, 1.0);
  // c0 secondary frame, a deeper secondary face, c1 primary fittings, c2 accent rivets and trim.
  vec3 face = mix(c0, c0 * 0.45, 0.70);
  vec3 col = mix(c0, face, fillw(dB + 0.083, 0.8));
  col = inked(col, dB);

  // Lower unlit lens: centre (0, -0.622), lens radius 0.206, bezel to 0.289.
  vec2 lo = uv - vec2(0.0, -0.622);
  float rl = length(lo);
  float dLowBezel = max(rl - 0.289, 0.206 - rl);
  float dLowLens = rl - 0.206;
  vec3 lowBezel = inked(mix(c1, c2, 0.22 * ch), dLowBezel * 3.0);
  col = mix(col, lowBezel, fillw(dLowBezel, 0.16));
  vec3 socket = mix(c0 * 0.46, mix(c0, c1, 0.22), 1.0 - smoothstep(0.0, 0.206, rl));
  col = mix(col, inked(socket, dLowLens * 1.7), fillw(dLowLens, 0.4));

  // Four accent rivets on the frame corners.
  float dRiv = 1.0;
  dRiv = min(dRiv, length(uv - vec2(-0.491, 0.133)) - 0.027);
  dRiv = min(dRiv, length(uv - vec2(0.491, 0.133)) - 0.027);
  dRiv = min(dRiv, length(uv - vec2(-0.491, -0.467)) - 0.027);
  dRiv = min(dRiv, length(uv - vec2(0.491, -0.467)) - 0.027);
  col = mix(col, c2, fillw(dRiv, 0.05));

  // Lit lens bezel ring and its shaded socket, which shows when the lamp part is switched off.
  float r = length(uv);
  float pl = max(p_lens, 0.08);
  float dBezel = max(r - (pl + 0.0833), pl - r);
  vec3 bezel = inked(mix(c1, c2, 0.55 * ch), dBezel * 3.0);
  col = mix(col, bezel, fillw(dBezel, 0.16));
  float dSocket = r - pl;
  vec3 hollow = mix(c0 * 0.40, mix(c0, c1, 0.20), 1.0 - smoothstep(0.0, pl, r));
  col = mix(col, hollow, fillw(dSocket, 0.5));

  // Visor hood: an upper crescent band just outside the lit lens bezel.
  float dHood = abs(r - (pl + 0.140)) - 0.058;
  dHood = max(dHood, 0.015 - uv.y);
  vec3 hood = inked(mix(c1, c2, 0.25 * ch), dHood * 2.2);
  col = mix(col, hood, fillw(dHood, 0.2));

  return vec4(col, fillw(dB, 1.0));
}`,
});

/** The signal mast: tapered post, collar under the head and a bolted foot plate. */
export const signalMast = defineShape({
  name: 'railway-signal-mast',
  about: 'A tapered signal post with a collar under the head and a bolted foot plate.',
  params: {},
  glsl: `float sdRBoxM(vec2 p, vec2 c, vec2 h, float rr) {
  vec2 q = abs(p - c) - (h - vec2(rr));
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - rr;
}
vec4 shape(vec2 uv) {
  // Tapered post from uv.y -0.767 to 0.90, foot plate at -0.81, collar at 0.77.
  float postW = mix(0.15, 0.105, clamp((uv.y + 0.767) / 1.667, 0.0, 1.0));
  float dPost = max(abs(uv.x) - postW, max(-0.767 - uv.y, uv.y - 0.90));
  float dBase = sdRBoxM(uv, vec2(0.0, -0.81), vec2(0.50, 0.095), 0.06);
  float dCollar = sdRBoxM(uv, vec2(0.0, 0.77), vec2(0.28, 0.10), 0.05);
  float dAll = min(dPost, min(dBase, dCollar));

  // c0 secondary body, c1 primary fittings and shaft light, c2 accent foot studs.
  vec3 col = mix(c0, c1, 0.30 * clamp((uv.y + 0.8) / 1.7, 0.0, 1.0));
  col = mix(col, mix(c0, c1, 0.65), fillw(dBase, 0.4));
  col = mix(col, mix(c0, c1, 0.55), fillw(dCollar, 0.25));
  col = inked(col, dAll);
  float dStud = min(length(uv - vec2(-0.34, -0.81)), length(uv - vec2(0.34, -0.81))) - 0.045;
  col = mix(col, c2, fillw(dStud, 0.06));
  return vec4(col, fillw(dAll, 0.3));
}`,
});

/** The lit lens glyph: a round signal lens that shifts from c0 primary to c2 accent with a hot c1 core and star glint. */
export const signalLamp = defineShape({
  name: 'railway-signal-lamp',
  about: 'A lit signal lens shading from a hot core to its rim, with a four-point glint and a soft bloom.',
  params: {
    /** Lens radius in quad uv (the quad half-size is 0.50 units at scale 1). */
    lens: 0.52,
    /** Colour change 0..1: 0 keeps c0 primary, 1 turns c2 accent. */
    change: 0,
    /** Power 0..1: dips darker during a blink without turning see-through. */
    power: 1,
    /** Glint strength 0..1: swells the star glint at the colour change. */
    glint: 0,
    /** Star glint rotation in radians. */
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.18, 0.35, EDGE);
  float r = length(uv);
  float pl = max(p_lens, 0.08);
  float x = clamp(r / pl, 0.0, 1.0);
  float pw = clamp(p_power, 0.0, 1.0);
  // c0 primary before the change, c2 accent after, c1 core in the hot centre.
  vec3 lit = mix(c0, c2, clamp(p_change, 0.0, 1.0));
  float coreT = 1.0 - smoothstep(0.0, 0.62, x);
  float rimT = smoothstep(0.70, 1.0, x);
  vec3 col = mix(lit, c1, 0.88 * coreT * coreT);
  col = mix(col, mix(lit, c1, 0.16), 0.75 * rimT);
  // Faint inner lens ring.
  float ringM = 1.0 - smoothstep(0.0, max(fwidth(r) * 1.6, 0.012), abs(r - pl * 0.66));
  col = mix(col, mix(lit, c1, 0.45), 0.40 * ringM);
  // Four-point glint star in the core, turned by phase.
  vec2 q = rot2(p_phase) * (uv / pl);
  float s = max(abs(q.x) * 2.4 + abs(q.y) * 0.30, abs(q.y) * 2.4 + abs(q.x) * 0.30);
  float starM = (1.0 - smoothstep(0.15, 0.55, s)) * clamp(p_glint, 0.0, 1.0);
  col = mix(col, c1, clamp(0.65 * starM, 0.0, 1.0));
  // Blink dims the colour; the lens stays opaque solid in flat themes.
  col *= mix(0.22, 1.0, pw);

  float dLens = r - pl;
  float body = fillw(dLens, 0.6);
  vec3 bodyCol = inked(col, dLens * 1.4);
  float edgeFade = 1.0 - smoothstep(0.80, 0.985, r);
  float glowA = soft * pw * (0.55 + 0.45 * clamp(p_glint, 0.0, 1.0)) * halo(max(dLens, 0.0), 0.36) * edgeFade;
  vec3 glowCol = mix(lit, c1, 0.35) * mix(0.55, 1.0, pw);
  float cover = max(body, glowA);
  vec3 outCol = mix(glowCol, bodyCol, clamp(body / max(cover, 1e-4), 0.0, 1.0));
  return vec4(outCol, clamp(cover, 0.0, 1.0));
}`,
});

/** The halo around the lit lens: a soft radial bloom on glowing themes, a crisp ring and ray burst on flat themes. */
export const signalHalo = defineShape({
  name: 'railway-signal-halo',
  about: 'A halo around the signal lens: soft bloom on glowing themes, crisp rays and ring on flat themes.',
  params: {
    /** Strength 0..1 of the halo. */
    energy: 1,
    /** Colour change 0..1: c0 primary before, c2 accent after, with c1 core highlights. */
    change: 0,
    /** Number of rays in flat themes. */
    rays: 8,
    /** Rotation of the flat rays in radians. */
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.18, 0.35, EDGE);
  float r = length(uv);
  float ang = atan(uv.y, uv.x) - p_phase;
  float energy = clamp(p_energy, 0.0, 1.0);
  vec3 lit = mix(c0, c2, clamp(p_change, 0.0, 1.0));

  // Soft radial bloom, tapered to nothing before the quad edge.
  float edgeFade = 1.0 - smoothstep(0.86, 0.995, r);
  float glowA = energy * halo(max(r - 0.14, 0.0), 0.64) * edgeFade;
  vec3 glowCol = mix(lit, c1, clamp(1.0 - r / 0.78, 0.0, 1.0) * 0.55);

  // Flat styles: tapered rays outside an inner ring, fully solid.
  float n = max(4.0, floor(p_rays + 0.5));
  float cell = 6.2831853 / n;
  float fold = abs(mod(ang + cell * 0.5 + 6.2831853, cell) - cell * 0.5);
  float r0 = 0.34;
  float r1 = 0.86;
  float taper = clamp((r1 - r) / (r1 - r0), 0.0, 1.0);
  float dSpike = max(max(r0 - r, r - r1), fold * r - 0.100 * taper);
  float dRing = abs(r - 0.33) - 0.045;
  float flatOn = step(0.02, energy);
  float flatA = max(fillw(dSpike, 0.18), fillw(dRing, 0.12)) * flatOn;
  vec3 flatCol = mix(lit, c1, clamp((r - r0) / (r1 - r0), 0.0, 1.0) * 0.65);

  float cover = mix(flatA, clamp(glowA, 0.0, 1.0), soft);
  vec3 col = mix(flatCol, glowCol, soft);
  return vec4(col, clamp(cover, 0.0, 1.0));
}`,
});

/** The pulse ring thrown out by the signal: a band that expands and thins, shifting from c2 primary to c0 accent. */
export const signalPulse = defineShape({
  name: 'railway-signal-pulse',
  about: 'An expanding signal pulse ring with a hot inner edge, fading or thinning away cleanly.',
  params: {
    /** Ring midpoint radius in quad uv. */
    radius: 0.3,
    /** Ring band width in quad uv. */
    width: 0.16,
    /** Colour change 0..1: c2 primary before, c0 accent after, c1 core on the inner edge. */
    change: 1,
    /** Soft-theme alpha fade 0..1. */
    fade: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.18, 0.35, EDGE);
  float r = length(uv);
  float mid = max(p_radius, 0.001);
  float w = max(p_width, 0.001);
  float d = abs(r - mid) - w * 0.5;
  vec3 base = mix(c2, c0, clamp(p_change, 0.0, 1.0));
  float t = clamp((r - (mid - w * 0.5)) / w, 0.0, 1.0);
  vec3 bandCol = mix(c1, base, 0.35 + 0.65 * t);
  float band = fillw(d, max(w * 0.8, 0.08));
  float edgeFade = 1.0 - smoothstep(0.88, 0.995, r);
  float glowA = soft * 0.60 * halo(max(d, 0.0), w * 1.6 + 0.03) * edgeFade;
  float fade = clamp(p_fade, 0.0, 1.0);
  float flatOn = step(0.025, p_width);
  float coverSoft = max(band, glowA) * fade;
  float cover = mix(band * flatOn, coverSoft, soft);
  return vec4(bandCol, clamp(cover, 0.0, 1.0));
}`,
});
