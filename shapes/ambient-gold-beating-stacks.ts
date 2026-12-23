// Custom shapes for ambient.gold-beating-stacks: a stitched leather pouch on a wooden bench,
// hinged unfolding ox-gut membrane leaves with pearly sheen, and a slanted workshop window-light shaft.
import { defineShape } from '../core/define.ts';

const SDF_HELPERS = `
float gbsRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}

float gbsSegment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

float gbsCross(vec2 a, vec2 b) {
  return a.x * b.y - a.y * b.x;
}

// Signed distance to a convex 4-vertex quad, winding-independent so a hinged flap can pass edge-on smoothly.
float gbsQuad(vec2 p, vec2 v0, vec2 v1, vec2 v2, vec2 v3) {
  float d0 = gbsSegment(p, v0, v1);
  float d1 = gbsSegment(p, v1, v2);
  float d2 = gbsSegment(p, v2, v3);
  float d3 = gbsSegment(p, v3, v0);
  float d = min(min(d0, d1), min(d2, d3));
  float k0 = gbsCross(v1 - v0, p - v0);
  float k1 = gbsCross(v2 - v1, p - v1);
  float k2 = gbsCross(v3 - v2, p - v2);
  float k3 = gbsCross(v0 - v3, p - v3);
  bool pos = (k0 >= 0.0) && (k1 >= 0.0) && (k2 >= 0.0) && (k3 >= 0.0);
  bool neg = (k0 <= 0.0) && (k1 <= 0.0) && (k2 <= 0.0) && (k3 <= 0.0);
  return (pos || neg) ? -d : d;
}

vec4 gbsOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
`;

/** A wooden workshop bench top with a stitched leather pouch resting on its left side, flap opening to release leaves. */
export const leatherPouch = defineShape({
  name: 'gbs-leather-pouch',
  about:
    'A wooden workshop bench edge with a stitched leather pouch on the left: c0 leather body and bench shadow, c1 warm wood grain and stitching, c2 brass clasp and lit edge.',
  params: {
    /** How wide the top leather flap has lifted open, 0 closed to 1 open. */
    open: 0.85,
    /** Strength of the brass clasp and bench catch-light. */
    clasp: 1.0,
    /** 1 for flat themes (opaque inked style), 0 for soft themes. */
    solid: 0,
  },
  glsl: `${SDF_HELPERS}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Wooden bench top spanning across the lower half in 3/4 isometric perspective.
  vec2 b0 = vec2(-0.92, -0.62);
  vec2 b1 = vec2(0.88, -0.78);
  vec2 b2 = vec2(0.95, -0.22);
  vec2 b3 = vec2(-0.78, -0.08);
  float dBench = gbsQuad(uv, b0, b1, b2, b3) - 0.032;
  float benchA = fillw(dBench, 0.22);
  float grain = 0.5 + 0.5 * sin(((uv.y + uv.x * 0.09) * 28.0 + vnoise(uv * vec2(4.0, 14.0)) * 1.6) * 3.14159);
  vec3 benchCol = mix(c0, c1, 0.42 + 0.28 * grain * (1.0 - 0.35 * S));
  // Subtle warm light catch where the window beam lands on the right bench surface.
  float benchPool = smoothstep(-0.30, 0.55, uv.x) * smoothstep(-0.76, -0.16, uv.y);
  benchCol = mix(benchCol, c2, benchPool * 0.30 * p_clasp);
  vec4 outCol = vec4(inked(benchCol, dBench), benchA * mix(0.92, 1.0, S));

  // Front bevel edge of the wooden bench catching light.
  float dEdge = gbsSegment(uv, vec2(-0.88, -0.61), vec2(0.84, -0.76));
  float edgeA = stroke(dEdge, max(0.020, 0.85 * PIXEL)) * benchA;
  outCol = gbsOver(vec4(mix(c1, c2, 0.45), edgeA * mix(0.68, 0.88, S)), outCol);

  // Stitched leather pouch standing cleanly on the left side of the bench.
  vec2 pUv = (uv - vec2(-0.46, -0.04)) * 1.46;
  vec2 bodyP = pUv - vec2(0.0, -0.08);
  bodyP.x *= 1.0 + 0.14 * bodyP.y;
  float dBody = gbsRoundBox(bodyP, vec2(0.56, 0.34), 0.10) / 1.46;
  float bodyA = fillw(dBody, 0.20);
  float leatherTex = vnoise(bodyP * 10.0 + 3.7);
  float belly = clamp(0.45 + 0.45 * (bodyP.y + 0.25) - 0.24 * abs(bodyP.x), 0.0, 1.0);
  vec3 bodyCol = mix(c0, c1, 0.08 + 0.18 * belly + 0.10 * leatherTex * (1.0 - 0.4 * S));

  // Stitched border seam along the leather pouch.
  float stitchRing = abs(dBody + 0.056);
  float stitchDash = 0.5 + 0.5 * cos((bodyP.x + bodyP.y) * 30.0);
  float stitchA = stroke(stitchRing, max(0.014, 0.75 * PIXEL)) * step(0.32, stitchDash) * bodyA;
  bodyCol = mix(bodyCol, mix(c1, c2, 0.35), stitchA * 0.90);
  outCol = gbsOver(vec4(inked(bodyCol, dBody), bodyA), outCol);

  // Open mouth cavity at the top of the pouch where the membrane bundle lifts out.
  float openAmt = clamp(p_open, 0.0, 1.0);
  vec2 mouthP = pUv - vec2(0.0, 0.22);
  float mouthH = 0.035 + 0.115 * openAmt;
  float dMouth = gbsRoundBox(mouthP, vec2(0.49, mouthH), 0.04) / 1.46;
  float mouthA = fillw(dMouth, 0.18) * step(0.06, openAmt);
  vec3 mouthCol = mix(c0, c2, 0.42 + 0.45 * smoothstep(-0.08, 0.08, mouthP.y));
  outCol = gbsOver(vec4(inked(mouthCol, dMouth), mouthA), outCol);

  // Hinged leather flap opening upward/back to reveal the mouth.
  float flapY = mix(-0.16, 0.62, openAmt);
  vec2 f0 = vec2(-0.52, 0.23);
  vec2 f1 = vec2(0.52, 0.23);
  vec2 f2 = vec2(0.40, flapY);
  vec2 f3 = vec2(-0.40, flapY);
  float dFlap = (gbsQuad(pUv, f0, f1, f2, f3) - 0.045) / 1.46;
  float flapA = fillw(dFlap, 0.20);
  vec3 flapCol = mix(c0, c1, 0.20 + 0.24 * openAmt);
  float flapTrim = stroke(abs(dFlap + 0.028), max(0.012, 0.75 * PIXEL)) * flapA;
  flapCol = mix(flapCol, c2, flapTrim * 0.62 * p_clasp);
  outCol = gbsOver(vec4(inked(flapCol, dFlap), flapA), outCol);

  // Brass clasp stud near the flap tip.
  vec2 claspP = pUv - vec2(0.0, mix(-0.05, 0.49, openAmt));
  float dClasp = (length(claspP) - max(0.082, 1.4 * px)) / 1.46;
  float claspA = max(fillw(dClasp, 0.16), (1.0 - S) * EDGE * 0.55 * halo(max(dClasp, 0.0), 0.09)) * step(0.05, p_clasp);
  outCol = gbsOver(vec4(inked(c2, dClasp), claspA), outCol);

  return outCol;
}`,
});

/** A hinged ox-gut membrane sheet that unfolds along its crease and catches a pearly sheen wave. */
export const membraneLeaf = defineShape({
  name: 'gbs-membrane-leaf',
  about:
    'A thin unfolding ox-gut membrane leaf in 3/4 bench perspective: c0 membrane face, c1 shaded underside and rim, c2 pearly window-light sheen.',
  params: {
    /** Unfold progress: 0 folded shut, 0.5 raised mid-turn, 1 settled flat open. */
    fold: 0.75,
    /** Strength of the pearly window-light sheen band. */
    sheen: 1.0,
    /** Position of the sweeping light sheen across the leaf (-1.2 to 1.4). */
    sweep: 0.15,
    /** Gentle lift camber of the outer flap tip while unfolding, 0 flat to 1 arched. */
    curl: 0.3,
    /** 1 for flat themes (crisp opaque cel shading), 0 for translucent soft pearly look. */
    solid: 0,
  },
  glsl: `${SDF_HELPERS}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float fold = clamp(p_fold, 0.0, 1.0);
  float ang = (1.0 - fold) * 2.86; // ~164 deg folded shut -> 0 deg flat open

  // Isometric bench basis: scaled cleanly inside uv (-1..1) with generous margin for the soft glow halo.
  vec2 hinge = vec2(0.17, 0.24);
  vec2 openDir = vec2(0.45, -0.10);
  vec2 baseDir = -openDir;

  // Settled left half-sheet lying on the bench.
  vec2 b0 = -hinge;
  vec2 b1 = hinge;
  vec2 b2 = hinge + baseDir;
  vec2 b3 = -hinge + baseDir;
  float dBase = gbsQuad(uv, b0, b1, b2, b3) - 0.016;
  float baseFill = fillw(dBase, 0.16);

  // Soft cast shadow on the settled half while the flap is folded or rising over it.
  float baseShadow = smoothstep(0.0, 0.85, 1.0 - fold) * 0.44;
  float baseGrain = vnoise(uv * 11.5 + SEED * 7.3);
  vec3 baseCol = mix(c0, c1, 0.22 + baseShadow + 0.10 * baseGrain * (1.0 - 0.5 * S));

  // Diagonal pearly sheen wave sweeping across the settled half with a crisp specular ridge.
  float diag = dot(uv, vec2(0.76, 0.65)) * 1.38;
  float sheenBand = 1.0 - smoothstep(0.0, mix(0.36, 0.24, S), abs(diag - p_sweep));
  float sheenRidge = pow(sheenBand, 3.0);
  float sheenAmt = clamp(p_sheen * (sheenBand * 0.65 + sheenRidge * 0.45), 0.0, 1.35);
  baseCol = mix(baseCol, c2, clamp(sheenAmt * 0.68, 0.0, 0.92));

  // Fine border highlight along the settled membrane rim.
  float baseRim = stroke(abs(dBase + 0.019), max(0.011, 0.8 * PIXEL)) * baseFill;
  baseCol = mix(baseCol, c2, baseRim * 0.55);
  float baseAlpha = baseFill * mix(0.86, 1.0, S);
  vec4 outCol = vec4(inked(baseCol, dBase), baseAlpha);

  // Unfolding flap: hinges from (-hinge .. +hinge) along a 3D arc up and over to +openDir.
  float liftSin = sin(ang);
  float flapCos = cos(ang);
  vec2 flapVec = openDir * flapCos + vec2(-0.035 * liftSin, 0.43 * liftSin);
  vec2 flare = vec2(0.0, 0.05 * liftSin * p_curl);
  vec2 f0 = -hinge;
  vec2 f1 = hinge;
  vec2 f2 = hinge + flapVec + flare;
  vec2 f3 = -hinge + flapVec - flare * 0.35;
  float dFlap = gbsQuad(uv, f0, f1, f2, f3) - 0.016;
  float flapFill = fillw(dFlap, 0.16);

  // Underside (before vertical) vs luminous inner pearly face (after opening past vertical).
  float faceSide = smoothstep(-0.22, 0.35, flapCos);
  float catchLight = pow(max(0.0, sin(fold * 3.14159)), 1.25) * 0.62 + 0.38 * faceSide;
  vec3 flapBase = mix(mix(c1, c0, 0.36), c0, faceSide);
  float flapTex = vnoise((uv - flapVec * 0.45) * 12.5 + 2.1);
  flapBase = mix(flapBase, c1, 0.12 * flapTex * (1.0 - 0.5 * S));

  // Pearly iridescent window-light sheen peaks as the flap sweeps through the window light.
  float flapSheen = clamp(p_sheen * ((sheenBand * 0.72 + sheenRidge * 0.45) * (0.65 + 0.55 * catchLight) + 0.26 * pow(max(0.0, liftSin), 1.3)), 0.0, 1.0);
  vec3 flapCol = mix(flapBase, c2, flapSheen * mix(0.84, 0.74, S));

  // Crisp luminous rim along the outer membrane edge.
  float flapRim = stroke(abs(dFlap + 0.018), max(0.012, 0.8 * PIXEL)) * flapFill;
  flapCol = mix(flapCol, c2, flapRim * (0.50 + 0.45 * catchLight));

  // Soft translucent pearly glow outside the lit leaf in soft themes only (kept well clear of quad border).
  float edgeFade = (1.0 - smoothstep(0.76, 0.98, max(abs(uv.x), abs(uv.y))));
  float flapHalo = (1.0 - S) * EDGE * 0.38 * p_sheen * (0.45 + 0.55 * catchLight) * halo(max(dFlap, 0.0), 0.10) * edgeFade;
  float flapAlpha = max(flapFill * mix(0.88, 1.0, S), flapHalo);
  vec3 flapRgb = flapFill > 0.02 ? inked(flapCol, dFlap) : c2;
  outCol = gbsOver(vec4(flapRgb, clamp(flapAlpha, 0.0, 1.0)), outCol);

  // Luminous central fold crease line where the two halves meet.
  float dCrease = gbsSegment(uv, -hinge * 0.94, hinge * 0.94);
  float creaseW = max(0.013, 0.85 * PIXEL);
  float creaseA = max(stroke(dCrease, creaseW), (1.0 - S) * EDGE * 0.52 * halo(dCrease, 0.045)) * (0.55 + 0.45 * p_sheen);
  vec3 creaseCol = mix(c1, c2, 0.70 + 0.30 * faceSide);
  outCol = gbsOver(vec4(creaseCol, clamp(creaseA * mix(0.80, 0.95, S), 0.0, 1.0)), outCol);

  return outCol;
}`,
});

/** A slanted shaft of workshop window light with soft mullion bands falling onto the bench. */
export const windowShaft = defineShape({
  name: 'gbs-window-shaft',
  about:
    'A slanted shaft of workshop window light: c0 main beam, c1 bright central mullion rays, c2 outer warm edge.',
  params: {
    /** Width of the light shaft as a fraction of the quad half-size; 0 draws nothing. */
    width: 0.46,
    /** Slant angle in radians. */
    angle: -0.44,
    /** Brightness of the mullion light ribs and pearly shimmer. */
    sheen: 1.0,
    /** 1 for flat themes (clean un-inked stylized light bands), 0 for soft volumetric shaft. */
    solid: 0,
  },
  thin: 'width',
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float w = max(p_width, 0.0);
  float on = step(mix(0.005, 1.5 * px, S), w);

  vec2 q = rot2(p_angle) * uv;
  float spread = 1.0 + 0.22 * clamp(-q.y, -0.8, 0.9);
  float hw = w * spread;

  // Longitudinal fade so no quad border ever clips.
  float lenMask = smoothstep(-0.95, -0.38, q.y) * (1.0 - smoothstep(0.30, 0.95, q.y));

  // Three window-pane shafts separated by soft mullion gaps.
  float rib1 = 1.0 - smoothstep(0.0, hw * 0.38, abs(q.x));
  float rib2 = 1.0 - smoothstep(0.0, hw * 0.28, abs(abs(q.x) - hw * 0.56));
  float ribs = clamp(rib1 * 0.88 + rib2 * 0.60, 0.0, 1.0);

  // Soft volumetric mode (neon / soft themes).
  float softEnv = (1.0 - smoothstep(hw * 0.18, hw * 1.18, abs(q.x))) * lenMask;
  float softA = softEnv * (0.24 + 0.44 * ribs * clamp(p_sheen, 0.2, 2.0));
  vec3 softCol = mix(c2, mix(c0, c1, rib1 * 0.65), clamp(0.35 + 0.65 * ribs, 0.0, 1.0));

  // Flat mode (toon / pixel): crisp un-inked stylized light rays (light never gets black ink outlines!).
  float mainW = max(hw * 0.22, 1.1 * PIXEL);
  float sideW = max(hw * 0.12, 0.9 * PIXEL);
  float dMain = abs(q.x) - mainW;
  float dSide = abs(abs(q.x) - hw * 0.54) - sideW;
  float dCut = max(min(dMain, dSide), abs(q.y) - 0.78);
  float flatA = fill(dCut) * step(0.085, w);
  float isMain = step(dMain, dSide);
  vec3 flatCol = mix(c0, c1, isMain * (0.35 + 0.35 * clamp(p_sheen * 0.6, 0.0, 1.0)));

  float a = mix(softA, flatA, S) * on;
  vec3 rgb = mix(softCol, flatCol, S);
  return vec4(rgb, clamp(a, 0.0, 1.0));
}`,
});
