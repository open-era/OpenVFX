// Curse shapes: a tilted overhead crown of turning arcane glyphs that cracks on stop, and a dark sunken floor stain
// where smoke chains drain into the ground.
import { defineShape } from '../core/define.ts';

/**
 * An overhead crown of arcane runes turning slowly around a tilted ellipse. `c0` is the glyphs and inner ring
 * (`bad`), `c1` the dim tighten-pulse and crack highlight (`core`/`bad`), `c2` the shadow backing (`dark`).
 * Turning by a whole number of glyph steps (`turn`) per period keeps the loop seamless for any glyph count.
 */
export const curseCrown = defineShape({
  name: 'curse-crown',
  about:
    'A tilted overhead ring of upright arcane glyphs that turns smoothly, tightens with a dim flash, and cracks apart on stop.',
  params: {
    /** Horizontal radius of the crown ellipse, in quad half-size units. */
    radius: 0.74,
    /** Vertical squash of the ellipse (0.44 reads as a horizontal halo over a head). */
    tilt: 0.44,
    /** Number of glyphs evenly spaced round the ring; rounded to a whole number. */
    glyphs: 6,
    /** Glyph steps the ring turns by per loop period (read from U). Keep whole for a seamless loop. */
    turn: 1,
    /** Extra angular turn in glyph steps, for smooth intro/close continuity. */
    offset: 0,
    /** Half-width of the thin ring connecting the glyphs, in uv units. */
    band: 0.026,
    /** Half-height of each upright glyph, in uv units. */
    glyphSize: 0.16,
    /** Dim tighten flash intensity, 0..1. */
    flash: 0,
    /** Fracture progress on stop, 0 intact .. 1 cracked and eroded away. Values < 0.01 act as 0. */
    crack: 0,
    /** Constant per-play seed (0..1) picking the rune silhouette and fracture pattern. */
    phase: 0,
    /** 1 on flat themes (solid erosion on crack, no alpha fade), 0 on soft themes. */
    flat: 0,
  },
  glsl: `
float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

// Three crisp, angular occult curse runes built from exact line segments so every theme draws them sharply.
float sdRune(vec2 p, float s, float style) {
  float d = 1e5;
  if (style < 0.5) {
    // Downward hex spear: tall spine, inverted chevron and upper cross-cap.
    d = min(d, sdSeg(p, vec2(0.0, -s), vec2(0.0, s)));
    d = min(d, sdSeg(p, vec2(-0.58 * s, 0.28 * s), vec2(0.0, -0.35 * s)));
    d = min(d, sdSeg(p, vec2(0.58 * s, 0.28 * s), vec2(0.0, -0.35 * s)));
    d = min(d, sdSeg(p, vec2(-0.46 * s, 0.78 * s), vec2(0.46 * s, 0.78 * s)));
  } else if (style < 1.5) {
    // Bound eye sigil: narrow diamond pierced by a vertical spike and crossbar.
    d = min(d, sdSeg(p, vec2(0.0, -s), vec2(0.0, s)));
    d = min(d, sdSeg(p, vec2(-0.62 * s, 0.0), vec2(0.62 * s, 0.0)));
    d = min(d, sdSeg(p, vec2(0.0, 0.72 * s), vec2(0.48 * s, 0.0)));
    d = min(d, sdSeg(p, vec2(0.48 * s, 0.0), vec2(0.0, -0.72 * s)));
    d = min(d, sdSeg(p, vec2(0.0, -0.72 * s), vec2(-0.48 * s, 0.0)));
    d = min(d, sdSeg(p, vec2(-0.48 * s, 0.0), vec2(0.0, 0.72 * s)));
  } else {
    // Horned dread rune: spine, sharp twin horns and slashing diagonal bar.
    d = min(d, sdSeg(p, vec2(0.0, -s), vec2(0.0, 0.58 * s)));
    d = min(d, sdSeg(p, vec2(-0.6 * s, s), vec2(-0.14 * s, 0.22 * s)));
    d = min(d, sdSeg(p, vec2(0.6 * s, s), vec2(0.14 * s, 0.22 * s)));
    d = min(d, sdSeg(p, vec2(-0.54 * s, -0.45 * s), vec2(0.54 * s, 0.05 * s)));
  }
  return d;
}

vec4 curseOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}

vec4 shape(vec2 uv) {
  float rx = max(p_radius, 0.05);
  float ry = max(p_radius * p_tilt, 0.03);
  vec2 e = vec2(rx, ry);

  // Smooth Euclidean distance to the crown ellipse.
  vec2 q = uv / e;
  float qLen = length(q);
  float grad = max(length(uv / (e * e)), 1.0 / rx);
  float dRing = (qLen - 1.0) * qLen / grad;

  float n = max(1.0, floor(p_glyphs + 0.5));
  float cell = 6.2831853 / n;
  float spin = (U * p_turn + p_offset) * cell;
  float ang = atan(uv.y / ry, uv.x / rx);
  float ringFront = 0.5 - 0.5 * sin(ang);

  // Values below 0.01 act as 0 so a tiny standing value (0.001) can be scaled up to 1 by close.p.
  float crack = p_crack < 0.01 ? 0.0 : clamp(p_crack, 0.0, 1.0);
  float bandNoise = vnoise(vec2(mod(ang, 6.2831853) * 4.0 + p_phase * 11.0, p_phase * 7.0));
  // Hard cut on flat themes so cracking never turns into grey patches or checkerboards.
  float bandMask = crack < 0.01 ? 1.0 : mix(smoothstep(crack * 1.15 - 0.05, crack * 1.15 + 0.03, bandNoise), step(crack * 1.15, bandNoise), p_flat);
  float crackEdge = crack < 0.01 ? 0.0 : (1.0 - smoothstep(0.0, 0.14, abs(bandNoise - crack * 1.15))) * bandMask;

  // Sleek dark shadow band (c2) lined with a sharp cursed inner rim (c0).
  float bw = max(p_band * (1.0 - 0.7 * crack), PIXEL * 0.6);
  float bandAlive = step(crack, 0.92);
  float shadowA = stroke(dRing, bw * 1.65) * bandMask * bandAlive;
  float bandA = max(stroke(dRing, bw * 0.7), EDGE * (0.4 + 0.45 * p_flash) * halo(abs(dRing), bw * 3.0 + 0.025)) * bandMask * bandAlive;
  vec3 bandCol = mix(mix(c2, c0, 0.62), c0, ringFront);
  bandCol = mix(bandCol, c1, clamp(p_flash * 0.34 + crackEdge * 0.55, 0.0, 1.0));

  vec4 col = vec4(c2, shadowA * mix(0.82, 1.0, p_flat));
  col = curseOver(vec4(bandCol, bandA * mix(0.88, 1.0, p_flat)), col);

  // Check nearest glyph and its two neighbors (3 steps total, handles up to 12 glyphs cleanly).
  float k0 = floor((ang - spin) / cell + 0.5);
  float style = floor(fract(p_phase * 7.31) * 3.0);
  float bestD = 1e5;
  float bestFront = 0.5;
  float bestSplit = 0.0;
  for (int j = -1; j <= 1; j++) {
    float k = k0 + float(j);
    float a = k * cell + spin;
    vec2 ctr = vec2(cos(a) * rx, sin(a) * ry);
    float front = 0.5 - 0.5 * sin(a);
    // On stop, glyphs fracture diagonally and blow slightly downwind while shrinking cleanly away.
    vec2 dir = ctr / max(length(ctr), 1e-4);
    vec2 p = uv - ctr - dir * (crack * 0.1) - vec2(0.22, 0.04) * crack * crack;
    float diag = p.y + p.x * 0.45;
    float halfSide = sign(diag);
    p -= vec2(halfSide * 0.045, halfSide * 0.075) * crack;
    float gs = p_glyphSize * (0.82 + 0.24 * front) * (1.0 - 0.72 * crack);
    float d = sdRune(p, max(gs, 0.015), style);
    // Hard fracture gap down the diagonal split so the rune visibly cracks in two.
    if (crack > 0.05) d = max(d, 0.032 * crack - abs(diag));
    if (d < bestD) {
      bestD = d;
      bestFront = front;
      bestSplit = (1.0 - smoothstep(0.0, 0.06, abs(diag))) * crack;
    }
  }

  // Sharp strokes that thin cleanly to nothing on crack (no translucent fade-out on flat themes).
  float glyphAlive = step(crack, 0.88);
  float sw = max(p_glyphSize * 0.145 * (1.0 - 0.65 * crack), PIXEL * 0.55);
  float glyphBackA = stroke(bestD, sw * 1.48) * glyphAlive;
  float glyphCoreA = max(stroke(bestD, sw), EDGE * (0.45 + 0.5 * p_flash) * halo(max(bestD - sw * 0.4, 0.0), sw * 2.8 + 0.02)) * glyphAlive;

  vec3 glyphCol = mix(mix(c2, c0, 0.72), c0, bestFront);
  glyphCol = mix(glyphCol, c1, clamp(p_flash * 0.34 + bestSplit * 0.55, 0.0, 1.0));

  col = curseOver(vec4(c2, glyphBackA * mix(0.92, 1.0, p_flat)), col);
  col = curseOver(vec4(glyphCol, glyphCoreA), col);

  // Subtle dark-red gloom halo only on glowing themes, fading to zero before the quad edge.
  float r = length(uv);
  float gloom = EDGE * (0.14 + 0.24 * p_flash) * halo(abs(dRing), 0.2) * (1.0 - smoothstep(0.84, 1.0, r)) * (1.0 - crack);
  col = curseOver(col, vec4(mix(c0, c1, p_flash * 0.25), gloom));

  return vec4(col.rgb, clamp(col.a, 0.0, 1.0));
}`,
});

/**
 * A sleek dark curse stain on the floor where the wisps sink into the ground: a dark sunken pit (c2) ringed by
 * a corrupted outer band and creeping tendrils in c0 (`bad`), with c1 (`dark`) shading the transition.
 */
export const cursePool = defineShape({
  name: 'curse-pool',
  about: 'A dark cursed shadow stain on the floor with a sunken pit and creeping corrupted rim where wisps sink in.',
  params: {
    radius: 0.78,
    /** Surge strength on the 2 s tighten pulse, 0..1. */
    pulse: 0,
    /** Constant per-play angle offset, 0..1. */
    phase: 0,
    /** 1 on flat themes (crisp solid stain), 0 on soft themes (smoky edge). */
    flat: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float rot = U * 6.2831853 + p_phase * 6.2831853;

  // Subtle creeping lobes turning seamlessly once per period.
  float lobe = 0.055 * sin(ang * 3.0 - rot) + 0.035 * sin(ang * 5.0 + rot * 2.0);
  float rad = p_radius * (0.93 + 0.08 * p_pulse) + lobe;
  float d = r - rad;

  // Corrupted outer rim + thin inner swirl ring around the dark sunken pit.
  float rimW = mix(0.075, 0.095, p_flat);
  float dRim = abs(r - rad * 0.88) - rimW * 0.5;
  float dInner = abs(r - rad * 0.52) - rimW * 0.3;

  float pitA = fill(d) * mix(0.72, 1.0, p_flat);
  float rimA = max(fillw(dRim, 0.25), EDGE * (0.45 + 0.35 * p_pulse) * halo(max(dRim, 0.0), 0.14)) * (1.0 - smoothstep(0.9, 1.0, r));
  float innerA = fillw(dInner, 0.25) * 0.72;
  float cover = max(pitA, rimA);

  // Dark shadow pit inside, cursed rim & inner rune-trace in c0.
  vec3 pitCol = mix(c2, c1, smoothstep(0.15, rad * 0.85, r) * 0.45);
  float mark = clamp(fillw(dRim, 0.25) + innerA * (0.5 + 0.45 * p_pulse), 0.0, 1.0);
  vec3 rgb = mix(pitCol, c0, clamp(mark + (1.0 - pitA), 0.0, 1.0));

  return vec4(inked(rgb, d), clamp(cover, 0.0, 1.0));
}`,
});
