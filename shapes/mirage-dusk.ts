// Shapes for arcane.mirage-dusk: a wavering hooded traveler rendered as a heat mirage that erodes grain by grain,
// and a low ragged dusk cloud bank that blooms behind it and breaks up the same way.
import { defineShape } from '../core/define.ts';

/** A standing hooded traveler rendered as a heat mirage: refraction curtain bands ripple up through the silhouette,
 *  and a grain-dithered front climbs from hem to hood. `front` 0 is whole, 1 is completely gone. */
export const mirageFigure = defineShape({
  name: 'mirage-dusk-figure',
  about: 'A heat-shimmer hooded traveler silhouette with a staff lantern, eroding into grain from hem to hood.',
  params: {
    /** Dissolve progress: 0 whole, 1 completely shed into grain. */
    front: 0,
    /** Sideways heat waver of the whole silhouette in uv units (0 is a still outline). */
    shimmer: 0.06,
    /** Number of refraction bands rippling up through the mirage. */
    waves: 5,
    /** Size of the grain specks the silhouette breaks into, in cells per unit. */
    grit: 16,
    /** Fixed per-play offset for waves, hem flutter and grain pattern. */
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 sd = vec2(PLAY * 7.3, SEED * 5.1);
  float time = T;

  // Heat-shimmer: sideways waver of the whole silhouette plus a slow sway.
  float sway = 0.028 * sin(time * 1.15 + p_phase) * (uv.y + 0.9);
  float wob = p_shimmer * (0.62 * sin(uv.y * 8.0 + time * 2.7 + p_phase)
            + 0.38 * sin(uv.y * 15.0 - time * 4.2 + p_phase * 1.7));
  vec2 q = vec2(uv.x - sway - wob, uv.y);
  float x = q.x;
  float y = q.y;

  // Standing hooded traveler: hooded head with a small peak, broad shoulders into a flared cloak with a
  // fluttering hem, and a slender staff topped by a lantern orb.
  float hem = -0.86 + 0.022 * sin(x * 11.0 + p_phase + time * 0.9);
  float w = 0.215
    + 0.16 * (1.0 - smoothstep(0.36, 0.50, y))
    + 0.04 * (1.0 - smoothstep(-0.25, 0.10, y))
    + 0.23 * (1.0 - smoothstep(-0.87, -0.15, y));
  float dCloak = max(abs(x) - w, max(y - 0.50, hem - y));
  float dHead = length(vec2(x, (y - 0.65) * 1.05)) - 0.175;
  float dPeak = length(vec2((x - 0.01) * 1.45, y - 0.805)) - 0.078;
  float sx = x - 0.54 - 0.04 * (y + 0.35);
  float dRod = max(abs(sx) - 0.036, max(y - 0.56, -0.83 - y));
  float dOrb = length(vec2(sx - 0.02, y - 0.655)) - 0.105;
  float d = min(min(dCloak, dHead), min(dPeak, min(dRod, dOrb)));

  // Grain dissolve: cells drop out along a ragged climbing front, from hem (yN 0) to hood (yN 1).
  vec2 cell = floor(q * SIZE * p_grit + sd * 3.0);
  float cellN = hash21(mod(cell, 64.0) + sd);
  float rag = fbm(vec2(x * 2.6 + p_phase, y * 2.1 + 0.7) + sd * 0.4);
  float yN = (uv.y + 1.0) * 0.5;
  float threshold = p_front * (1.24 + (rag - 0.5) * 0.26 + (cellN - 0.5) * 0.16);
  float edgeVal = yN - threshold;
  float alive = step(0.0, edgeVal);
  float glowAlive = smoothstep(-0.03, 0.05, edgeVal);

  // Refraction curtain bands ripple up through the mirage, bright streaks on their crests.
  float band = 0.5 + 0.5 * sin(x * (2.4 + p_waves * 1.15) + y * 1.6
            + 1.25 * sin(y * 4.2 - time * 2.6 + p_phase) + p_phase);
  float held = smoothstep(0.30, 0.72, band);
  float streak = smoothstep(0.84, 0.98, band);
  vec3 body = mix(c0, c1, 0.58 * held);
  body = mix(body, c2, 0.56 * streak);

  // The staff's lantern orb is pure light with a soft halo on soft themes.
  float orbMask = fillw(dOrb, 0.16);
  vec3 orbCol = mix(c2, c0, 0.35 * smoothstep(-0.10, -0.02, dOrb));
  body = mix(body, orbCol, orbMask);
  float orbHalo = EDGE * 0.52 * halo(max(dOrb, 0.0), 0.2);

  // Bright inner rim and grain sparks right at the eroding front.
  float rim = smoothstep(-0.07, -0.012, d);
  body = mix(body, c2, 0.62 * rim * (1.0 - orbMask) * (1.0 - 0.45 * p_front));
  float frontGlow = smoothstep(-0.004, 0.015, edgeVal) * (1.0 - smoothstep(0.02, 0.11, edgeVal));
  body = mix(body, c2, 0.5 * frontGlow * (0.4 + 0.6 * cellN));

  float soft = smoothstep(0.2, 0.45, EDGE);
  float bodyA = fillw(d, 0.55) * alive * mix(1.0, 0.9, soft);
  float haloA = EDGE * 0.3 * halo(max(d, 0.0), 0.14) * glowAlive;
  float a = max(bodyA, max(haloA, orbHalo * glowAlive));
  return vec4(inked(body, d), a);
}`,
});

/** Low ragged dusk cloud bank with a low sun heart and grain stipple, breaking up cell by cell as `erode` climbs
 *  from 0 to 1. */
export const duskVeil = defineShape({
  name: 'mirage-dusk-veil',
  about: 'A low ragged dusk cloud bank with a warm sun heart and grain stipple that erodes away cell by cell.',
  params: {
    /** Grain dissolve progress of the dusk bank: 0 whole, 1 gone. */
    erode: 0,
    /** Grain cell density across the quad. */
    grain: 18,
    /** Fixed per-play offset for the cloud edge and grain pattern. */
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 sd = vec2(PLAY * 6.1, SEED * 3.7);
  float x = uv.x;
  float y = uv.y;
  float time = T;
  vec2 cell = floor(uv * p_grain + sd * 2.0);
  float grit = hash21(mod(cell, 64.0) + sd);
  float cloud = fbm(vec2(x * 2.3 + p_phase + time * 0.08, y * 1.6 + 0.9) + sd * 0.3);

  // Low ragged dusk cloud bank: a wide rounded bank with a rolling, noisy crest.
  float lobes = (cloud - 0.5) * 0.30 + 0.055 * sin(x * 5.2 + p_phase) + 0.035 * sin(x * 9.5 - p_phase * 2.0);
  float topRag = 0.3 + 0.7 * smoothstep(-0.55, 0.22, y);
  float rr = length(vec2(x / 0.94, (y + 0.30) / 0.64));
  float boundary = 0.82 + lobes * topRag;
  float d = rr - boundary;
  // Crumbly grain fringe around the rim and a grain-cell dissolve at the end.
  float inside = smoothstep(0.0, 0.22, -d);
  float crumb = step(0.78 * (1.0 - inside), hash21(mod(cell * 1.63 + sd * 1.7, 64.0)));
  float cut = p_erode * 1.45;
  float survive = step(cut, grit + 0.35 * cloud) * crumb;

  // Three dusk strata: warm primary low, deep secondary dusk mid, clean accent twilight across the top.
  float heightMix = smoothstep(-0.56, -0.26, y - 0.18 * (cloud - 0.5));
  vec3 col = mix(c0, c1, heightMix);
  float twilight = smoothstep(-0.30, -0.10, y + 0.14 * (cloud - 0.5));
  col = mix(col, c2, twilight);
  // Grain cells stipple the bank with secondary and accent flecks.
  col = mix(col, c1, 0.22 * step(0.72, grit));
  float speck = smoothstep(0.68, 0.94, grit * (0.68 + 0.44 * vnoise(vec2(x * 13.0 + sd.x, y * 11.0 - time * 0.5))));
  col = mix(col, c2, 0.45 * speck);

  float soft = smoothstep(0.2, 0.45, EDGE);
  float bodyA = fillw(d, 0.7) * survive * mix(1.0, 0.74, soft);
  float haloA = EDGE * 0.46 * halo(max(d, 0.0), 0.2) * survive;
  float a = max(bodyA, haloA);
  return vec4(inked(col, d), a);
}`,
});
