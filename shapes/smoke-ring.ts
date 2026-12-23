// Rolling vortex smoke ring shapes: a foreshortened 3D-shaded billowy torus (`smokeTorus`) whose surface visibly rolls
// over itself, wobbles as it slows, and breaks apart into curling wisps, plus its bright leading vortex rim curls
// (`smokeSwirl`). Both share the exact same elliptical wobble and breakup geometry so they stay locked together.
import { defineShape } from '../core/define.ts';

const TORUS_PARAMS = {
  /** Ring centreline vertical radius, as a fraction of the quad half-size. */
  radius: 0.60,
  /** Horizontal foreshortening (width / height): 0.5 gives a clear 3/4 view through the hole. */
  tilt: 0.5,
  /** Tube half-thickness, as a fraction of the quad half-size. */
  tube: 0.175,
  /** Poloidal roll turns: rolls billow texture from the inner hole outward across the face. */
  roll: 0,
  /** Azimuthal Kelvin-wave wobble strength, 0..2.2. */
  wobble: 0.4,
  /** Animated wobble phase, in turns. */
  wobPhase: 0,
  /** Constant per-play angular offset, in turns. */
  phase: 0,
  /** Breakup progress 0..1: 0 is an intact torus, 1 erodes cleanly into zero. */
  breakup: 0,
};

const TORUS_GLSL = `
struct RingGeom {
  float ang;
  float signedDist;
  float billow;
  float remain;
  float localTube;
  float d;
  float front;
  float tubeT;
  float px;
};

RingGeom ringGeom(vec2 uv) {
  RingGeom g;
  float tiltSafe = max(p_tilt, 0.28);
  vec2 inv = vec2(1.0 / tiltSafe, 1.0);
  vec2 q = uv * inv;
  float r = length(q);
  vec2 qdir = q / max(r, 0.0001);
  // First-order Euclidean distance scale so edge softness and ink outlines stay uniform around the ellipse.
  float grad = max(length(qdir * inv), 1.0);
  g.ang = atan(q.y, q.x);
  vec2 ringDir = vec2(cos(g.ang), sin(g.ang));

  float ph = p_phase * 6.2831853;
  float wp = p_wobPhase * 6.2831853;
  float w2 = sin(2.0 * g.ang + ph + wp);
  float w3 = cos(3.0 * g.ang - ph * 1.4 - wp * 1.45);
  float wob = p_wobble * (0.62 * w2 + 0.38 * w3);
  float ringR = max(p_radius * 0.76, p_radius + wob * 0.085);

  g.signedDist = (r - ringR) / grad;
  // Cap tube thickness relative to the foreshortened inner radius so the central hole always stays clearly open.
  float maxTube = max(0.06, p_radius * tiltSafe * 0.56);
  float clampedTube = min(p_tube, maxTube);
  float baseTube = max(clampedTube, 0.01);
  g.tubeT = clamp(g.signedDist / baseTube, -1.0, 1.0);

  // Poloidal angle across the visible torus cross-section: rolling shifts billows from inner hole to outer rim.
  float phi = asin(g.tubeT * 0.94);
  float rollA = phi - p_roll * 6.2831853;
  vec2 rollC = vec2(cos(rollA), sin(rollA));
  vec2 seedOff = vec2(SEED * 4.7, fract(SEED * 7.3) * 4.7);

  // Seamless rolling smoke billows: multi-lobe puffs that turn over the tube surface as p_roll advances.
  float puffA = vnoise(ringDir * 2.8 + vec2(3.1, 1.7) + rollC * 0.85 + seedOff);
  float puffB = vnoise(ringDir * 5.8 + vec2(7.4, 4.9) - rollC * 1.25 + seedOff * 1.3);
  float lobes = 0.5 + 0.5 * sin(g.ang * 7.0 + rollA * 1.5 + ph * 2.0);
  g.billow = (puffA * 0.52 + puffB * 0.30 + lobes * 0.18) - 0.5;

  // Uneven angular breakup: pinches open 3-5 gaps around the ring and shrinks the remaining wisps cleanly to zero.
  float gapNoise = vnoise(ringDir * 2.1 + vec2(11.3, 2.7) + seedOff * 1.1) * 0.62
                 + vnoise(ringDir * 4.2 + vec2(5.1, 8.9) + seedOff * 1.7) * 0.38;
  float cut = p_breakup * 0.90;
  float keep = smoothstep(cut - 0.24, cut + 0.16, gapNoise);
  float endFade = 1.0 - smoothstep(0.76, 0.98, p_breakup);
  g.remain = clamp(keep * (1.0 - p_breakup * 0.20), 0.0, 1.0) * endFade;

  g.localTube = max(0.0, clampedTube * (0.84 + 0.54 * g.billow) * g.remain);
  g.d = abs(g.signedDist) - g.localTube;
  // Front-right leading face catches bright light; back-left trailing underside falls into shadow.
  g.front = clamp(0.54 + 0.44 * ringDir.x + 0.30 * ringDir.y - 0.36 * g.tubeT, 0.0, 1.0);
  g.px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  return g;
}`;

export const smokeTorus = defineShape({
  name: 'smoke-torus',
  about:
    'A foreshortened rolling torus of smoke: c0 sunlit rolling billows, c1 shadowed rear/outer belly, c2 sunlit rim crest. ' +
    'Surface rolls over itself with roll, wobbles with wobble, and breaks into shrinking wisps with breakup.',
  params: TORUS_PARAMS,
  glsl: `${TORUS_GLSL}
vec4 shape(vec2 uv) {
  RingGeom g = ringGeom(uv);
  // Cut cleanly to zero once a wisp narrows below ~1.2 pixels so flat and pixel themes leave no hairline or checker.
  float vis = step(0.95 * g.px, g.localTube);
  float bodyA = fill(g.d) * vis;
  float holeClear = smoothstep(0.14, 0.34, length(uv * vec2(1.0 / max(p_tilt, 0.28), 1.0)));
  float softHalo = EDGE * 0.42 * halo(max(g.d, 0.0), g.localTube * 0.85 + 0.03) * g.remain * vis * holeClear;
  float a = max(bodyA, softHalo);

  // Clean volumetric body shading: c1 (secondary) on trailing/outer belly & deep folds,
  // c0 (primary) across the sunlit rolling billows; c2 (core) adds a bright crest on the leading edge.
  float lit = clamp(g.front + g.billow * 0.62, 0.0, 1.0);
  float shadeStep = mix(smoothstep(0.24, 0.60, lit), smoothstep(0.40, 0.46, lit), step(EDGE, 0.2));
  vec3 col = mix(c1, c0, shadeStep);

  float crest = smoothstep(0.70, 0.94, lit) * (1.0 - smoothstep(-0.45, 0.30, g.tubeT));
  float crestMask = mix(crest * 0.50, smoothstep(0.48, 0.55, crest) * 0.55, step(EDGE, 0.2));
  col = mix(col, c2, crestMask);

  // Keep toon ink outlines slim when wisps narrow during breakup.
  float inkD = g.d * max(1.0, 0.11 / max(g.localTube, 0.0001));
  return vec4(inked(col, inkD), a);
}`,
});

export const smokeSwirl = defineShape({
  name: 'smoke-swirl',
  about:
    'Rolling vortex rib-curls hugging the inner leading rim of smokeTorus: pure c0 accent bands with c1 hot crests so flat themes never muddy.',
  params: {
    ...TORUS_PARAMS,
    /** Strength/width of the rolling rib-curls, 0.3..1.5. */
    curl: 1,
  },
  glsl: `${TORUS_GLSL}
vec4 shape(vec2 uv) {
  RingGeom g = ringGeom(uv);
  float vis = step(1.15 * g.px, g.localTube);

  // Rolling poloidal rib-stripes sweeping from the inner hole outward across the torus face.
  float stripe = sin(g.tubeT * 4.8 - p_roll * 6.2831853 + g.ang * 3.0 + g.billow * 3.4);
  float band = smoothstep(0.14 - 0.14 * p_curl, 0.64 - 0.1 * p_curl, stripe);

  // Crisp inner vortex lip + rolling curl bands nestled inside the torus silhouette.
  float inside = fill(g.d + g.localTube * 0.16);
  float innerRim = (1.0 - smoothstep(-0.58, 0.18, g.tubeT)) * smoothstep(0.26, 0.70, g.front);
  float curlMask = inside * max(band * (0.52 + 0.48 * g.front), innerRim * 0.88) * vis;

  // Hard cut on flat/pixel themes so curl bands draw as crisp cel highlights, zero checkerboard dithering.
  float crisp = step(0.42, curlMask);
  float a = mix(curlMask * 0.92, crisp, step(EDGE, 0.2));
  float holeClear = smoothstep(0.14, 0.34, length(uv * vec2(1.0 / max(p_tilt, 0.28), 1.0)));
  a = max(a, EDGE * 0.36 * halo(max(g.d, 0.0), g.localTube * 0.55 + 0.02) * band * g.remain * vis * holeClear);

  // Pure c0 (accent) with subtle c1 (core) hot highlights, never blending primary+accent into muddy mid-tones.
  float hot = smoothstep(0.68, 0.96, stripe) * smoothstep(0.48, 0.85, g.front);
  vec3 col = mix(c0, c1, mix(hot * 0.50, step(0.60, hot) * 0.55, step(EDGE, 0.2)));
  return vec4(col, a);
}`,
});
