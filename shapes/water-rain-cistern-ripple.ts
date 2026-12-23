// Shapes for water.rain-cistern-ripple: glazed terracotta rooftop rain jar, plump falling raindrop, and wet roof-tile ring.
// Pure WGSL-portable GLSL ES 3.00: no loops over 8 steps, no textures, no NaN/Inf, colours purely from c0, c1, c2.
import { defineShape } from '../core/define.ts';

/**
 * A round-bellied rooftop clay rain jar with a rolled glazed lip, dark interior mouth, horizontal wheel grooves,
 * and a curved ceramic glaze reflection that flashes brighter when the first drop strikes the lip.
 * c0: clay vessel body (secondary), c1: sunlit upper shoulder & ceramic lip (primary), c2: glossy wet glaze sheen & lip flash (accent).
 */
export const glazedClayJar = defineShape({
  name: 'glazed-clay-jar',
  about:
    'A classic round-bellied clay rooftop rain jar with a rolled glazed lip, potter wheel bands and glossy ceramic sheen. ' +
    'c0 is the clay body, c1 the sunlit rim and shoulder, c2 the wet glaze highlight and lip impact flash.',
  params: {
    /** Ceramic glaze sheen intensity and breadth (0.25..1.85). */
    glaze: 1,
    /** Momentary wet impact flash along the upper lip (0..1). */
    lipFlash: 0,
    /** Wet darkening creep down the outer belly as beads descend (0..1). */
    wetRun: 0,
    /** Clean scale-out progress 0..1 at the end of the effect. */
    close: 0,
    /** 1 for flat/solid themes (no translucent paint), 0 for soft themes. */
    solid: 0,
  },
  thin: '',
  glsl: `
// Half-width profile of the sculpted amphora-like rain jar as a function of normalized height y in -0.58..0.52.
float jarProfile(float y) {
  float t = clamp((y + 0.58) / 1.1, 0.0, 1.0);
  // Flat sturdy foot -> swelling rounded belly -> tapered neck -> flared rolled lip.
  float belly = 0.28 + 0.25 * sin(t * 3.14159265 * 0.92);
  float neckPinch = -0.14 * exp(-pow(abs((t - 0.84) / 0.12), 2.0));
  float lipFlare = 0.085 * exp(-pow(abs((t - 0.97) / 0.065), 2.0));
  return clamp(belly + neckPinch + lipFlare, 0.16, 0.56);
}

vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  float sc = clamp(1.0 - p_close, 0.0, 1.0);
  if (sc < mix(0.05, 0.14, S)) return vec4(c0, 0.0);
  // Anchor shrink to the jar foot (y = -0.58) so the vessel never floats off the roof tiles as it exits.
  vec2 foot = vec2(0.0, -0.58);
  vec2 p = (uv - foot) / max(sc, 0.05) + foot;

  float yBot = -0.58;
  float yTop = 0.52;
  float yc = clamp(p.y, yBot, yTop);
  float halfW = jarProfile(yc);
  float dx = abs(p.x) - halfW;
  float dy = max(yBot - p.y, p.y - yTop);
  float dBody = length(vec2(max(dx, 0.0), max(dy, 0.0))) + min(max(dx, dy), 0.0) - 0.025;

  // Rolled elliptical mouth rim sitting on top of the jar (y = yTop).
  vec2 mouthP = vec2(p.x / 0.34, (p.y - (yTop - 0.01)) / 0.095);
  float dMouthOuter = (length(mouthP) - 1.0) * 0.12;
  float dMouthInner = (length(mouthP / 0.74) - 1.0) * 0.11;

  float d = min(dBody, dMouthOuter);
  float body = fillw(d, 0.35);
  float glazeGlow = (1.0 - S) * EDGE * 0.22 * halo(max(d, 0.0), 0.07);
  float a = max(body, glazeGlow);
  if (a < 0.005) return vec4(c0, 0.0);

  float t = clamp((p.y - yBot) / (yTop - yBot), 0.0, 1.0);
  float xn = clamp(p.x / max(halfW, 0.1), -1.0, 1.0);

  // Subtle horizontal potter's wheel bands across the clay belly.
  float wheel = 0.5 + 0.5 * sin(t * 28.0);

  // Cylindrical 3D ceramic lighting: left/upper shoulder catches sky light (c1), lower-right curves into deep clay shade (c0).
  float sun = clamp(0.5 - 0.55 * xn + 0.25 * t, 0.0, 1.0);
  vec3 col = mix(c0 * 0.78, c0, 0.35 + 0.65 * sun);
  col = mix(col, c1, clamp(smoothstep(0.42, 0.92, sun) * 0.65 + wheel * 0.08, 0.0, 0.75));

  // Glazed upper collar dip band (upper 35% of the jar carries thicker glossy ceramic glaze).
  float glazeBand = smoothstep(0.54, 0.68, t);
  float glazeAmt = clamp(p_glaze, 0.25, 1.85);
  col = mix(col, mix(c1, c2, 0.35), glazeBand * clamp(0.28 * glazeAmt, 0.08, 0.55));

  // Crisp curved vertical window-light glaze reflection along the left shoulder & belly in c2 (accent).
  float reflCenter = -0.44 + 0.06 * sin(t * 3.14159265);
  float reflW = 0.08 + 0.065 * glazeAmt;
  float refl = (1.0 - smoothstep(reflW * 0.25, reflW, abs(xn - reflCenter))) * smoothstep(0.12, 0.28, t) * (1.0 - smoothstep(0.86, 0.96, t));
  float reflClean = mix(refl, step(0.45, refl), S);
  col = mix(col, c2, clamp(reflClean * clamp(0.55 * glazeAmt, 0.25, 0.92), 0.0, 0.95));

  // Subtle glossy wet trail sheen sliding down the front as the beads run down.
  float wetMask = smoothstep(1.0 - p_wetRun * 1.1, 1.0 - p_wetRun * 0.7 + 0.08, t) * step(0.02, p_wetRun);
  col = mix(col, mix(c0 * 0.85, c2, 0.35), wetMask * 0.22);

  // Rolled top mouth rim and recessed cistern water mirror peeking inside the mouth.
  float inMouth = fillw(dMouthInner, 0.3);
  float onLip = fillw(dMouthOuter, 0.3) * (1.0 - inMouth);
  vec3 lipCol = mix(c1, c2, clamp(0.35 + 0.65 * clamp(p_lipFlash, 0.0, 1.0), 0.0, 0.98));
  col = mix(col, lipCol, clamp(onLip * 0.96, 0.0, 0.98));
  // Recessed dark water inside the jar mouth catches a faint c2 sky glint on impact.
  vec3 mouthCol = mix(c0 * 0.45, c2, clamp(0.18 + 0.5 * clamp(p_lipFlash, 0.0, 1.0), 0.0, 0.72));
  col = mix(col, mouthCol, clamp(inMouth * 0.96, 0.0, 0.98));

  return vec4(inked(col, d), a);
}
`,
});

/**
 * Plump, glossy falling raindrop with a teardrop tail stretched by fall speed and a bright specular glint.
 * c0: clear water body (primary), c1: crisp specular highlight (core), c2: luminous wet edge (accent).
 */
export const fallingRaindrop = defineShape({
  name: 'falling-raindrop',
  about:
    'A plump glossy falling teardrop stretched gently along its fall path. ' +
    'c0 is the clear water body, c1 the specular highlight, c2 the luminous wet rim.',
  params: {
    /** Drop radius inside quad (kept <= 0.55 for generous quad margin). */
    radius: 0.42,
    /** Vertical stretch multiplier from fall speed (1..1.6). */
    stretch: 1.25,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
  },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float R = p_radius;
  // Classic teardrop profile: plump round bottom, softly tapering upward point.
  vec2 q = vec2(uv.x, uv.y / max(p_stretch, 0.8));
  float pinch = clamp(1.0 - 0.58 * clamp((q.y + R * 0.2) / max(R * 1.45, 0.1), 0.0, 1.0), 0.25, 1.25);
  vec2 tp = vec2(q.x / pinch, q.y);
  float d = length(tp) - R;

  float body = fillw(d, 0.35);
  float glowA = (1.0 - S) * EDGE * 0.45 * halo(max(d, 0.0), 0.14);
  float a = max(body, glowA);
  if (a < 0.005) return vec4(c0, 0.0);

  vec2 n = tp / max(R, 0.1);
  float rim = smoothstep(0.45, 0.96, length(n));
  vec3 col = mix(c0, c2, clamp(rim * 0.65, 0.0, 0.78));
  float dSpec = length(n - vec2(-0.32, -0.18)) - 0.24;
  col = mix(col, c1, clamp(fillw(dSpec, 0.35) * 0.94, 0.0, 0.98));

  return vec4(inked(col, d), a);
}
`,
});

/**
 * Dark wet gathering ring spreading across flat roof tiles around the foot of the clay jar,
 * with a bright outer meniscus edge and expanding water ripple that dries cleanly inward to nothing.
 * c0: dark damp tile pool (secondary), c1: expanding ripple ring crest (primary), c2: bright outer wet meniscus edge (accent).
 */
export const wetTileRing = defineShape({
  name: 'wet-tile-ring',
  about:
    'A dark wet ring gathering on flat roof tiles around the base of a clay jar with a crisp ripple crest and drying retreat. ' +
    'c0 is the damp tile ring, c1 the water ripple crest, c2 the glistening wet meniscus rim.',
  params: {
    /** Outer pool radius in uv units (0..0.88). */
    radius: 0.8,
    /** Inner dry cutout radius around the jar foot, rising as the ring dries (0..0.88). */
    inner: 0.28,
    /** Ripple crest position 0..1 across the wet ring band. */
    ripple: 0.5,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
  },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  float span = p_radius - p_inner;
  float minSpan = mix(0.01, max(0.035, 1.5 * px), S);
  if (span < minSpan || p_radius < 0.04) return vec4(c0, 0.0);

  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  // Subtle organic puddle waviness where water hugs clay roof-tile seams.
  float wav = 0.94 + 0.04 * sin(3.0 * ang + 1.1) + 0.025 * cos(5.0 * ang - 0.7);
  float outR = p_radius * wav;
  float inR = p_inner * wav;

  float d = max(r - outR, inR - r);
  float body = fillw(d, 0.38);
  float glowA = (1.0 - S) * EDGE * 0.28 * halo(max(d, 0.0), 0.065);
  float a = max(body, glowA);
  if (a < 0.005) return vec4(c0, 0.0);

  // Faint flat roof-tile seam grid beneath the damp ring.
  vec2 tileGrid = abs(fract(uv * 3.4 + vec2(0.5)) - 0.5);
  float seam = 1.0 - smoothstep(0.0, max(0.05, 1.2 * px * 3.4), min(tileGrid.x, tileGrid.y));

  // Expanding concentric water ripple crest running outward across the dark wet ring.
  float ripR = mix(inR + 0.04, outR - 0.03, clamp(p_ripple, 0.0, 1.0));
  float ripW = max(0.042, 1.35 * px);
  float ripLine = (1.0 - smoothstep(0.0, ripW, abs(r - ripR))) * sin(clamp(p_ripple, 0.0, 1.0) * 3.14159265);

  // Crisp bright wet meniscus rim along the outer edge of the puddle ring.
  float menW = max(0.048, 1.45 * px);
  float meniscus = 1.0 - smoothstep(0.0, menW, abs(r - outR + menW * 0.4));

  // Dark damp tile pool in c0 (secondary) with tile joints, ripple crest in c1 (primary), and glossy edge in c2 (accent).
  vec3 col = mix(c0 * 0.76, c0, 0.55 - 0.35 * seam);
  col = mix(col, c1, clamp(ripLine * 0.88, 0.0, 0.94));
  col = mix(col, c2, clamp(meniscus * 0.9, 0.0, 0.95));

  float inkD = d * max(1.0, 0.1 / max(span, 0.05));
  return vec4(inked(col, inkD), a);
}
`,
});
