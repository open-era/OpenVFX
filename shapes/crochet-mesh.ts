import { defineShape } from '../core/define.ts';

/**
 * A crocheted openwork swatch: staggered rows of linked chain loops (c1 thread body, c0 lit thread, c2 crease and
 * under-shadow). Its centre can be dented and ripples travel outward from there: each loop flexes radially on the
 * wave front and the surface catches light on the crests and falls into shade in the troughs. `flex`, `dent` and
 * `phase` are driven by the effect; `span` is the half-size of the patch in uv.
 */
export const crochetMesh = defineShape({
  name: 'crochet-mesh',
  about: 'An open crochet net of linked oval loops that dents and flexes radially as ripples travel out from its centre.',
  params: {
    span: 0.64,
    loops: 10,
    yarn: 0.15,
    flex: 0,
    dent: 0,
    phase: 0,
    freq: 2.6,
    tilt: 0,
    salt: 0,
    shade: 1,
  },
  thin: 'yarn',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = rot2(p_tilt) * uv;
  float r = length(q);
  vec2 dir = r > 1e-5 ? q / r : vec2(1.0, 0.0);
  float env = exp(-r / max(p_span * 0.95, 0.05));
  float arg = 6.2831853 * p_freq * (r / max(p_span, 0.05)) - p_phase;
  float sd = p_span * 0.30;
  float dentS = exp(-(r * r) / (2.0 * sd * sd));
  // Wave front: loop flex (radial stretch/squash) and surface light.
  float strain = clamp(p_flex * sin(arg) * env, -1.6, 1.6);
  float waveSlope = -sin(arg) * env * p_flex * 1.5;
  float dentSlope = -p_dent * dentS * (r / (sd * sd)) * 0.08;
  vec2 L = vec2(-0.54, 0.84);
  float litSig = clamp(-dot(dir, L) * (waveSlope + dentSlope) * 1.25, -1.0, 1.0) * p_shade;
  float lv = clamp(0.5 + 0.5 * litSig, 0.0, 1.0);
  // The press gathers the lattice toward the centre, and the ripple nudges loops outward smoothly.
  float push = p_flex * env * sin(arg) * (0.038 / max(p_freq, 1.0));
  float rho = r * (1.0 - 0.3 * p_dent * dentS) + push;
  vec2 qs = dir * max(rho, 0.0);

  float cell = 2.0 * p_span / max(p_loops, 1.0);
  vec2 g = qs / cell;
  float rowF = floor(g.y);
  float bestD = 1e3;
  float otherD = 1e3;
  vec2 bestL = vec2(0.0);
  float bestA = 0.54 * cell;
  float bestB = 0.62 * cell;
  float bestH = 0.0;
  float fRad = 1.0 + 0.42 * strain;
  float fTan = 1.0 - 0.14 * strain;
  for (int k = 0; k < 2; k++) {
    float rj = rowF + float(k);
    float off = mod(rj, 2.0) * 0.5;
    float col = floor(g.x - off + 0.5);
    float h = hash21(vec2(col + 11.0, rj + 5.0) + p_salt * 17.0);
    vec2 jit = (vec2(hash21(vec2(h * 31.0 + 2.0, 1.0)), hash21(vec2(3.0, h * 23.0 + 4.0))) - 0.5) * cell * 0.05;
    vec2 c = vec2(col + off, rj) * cell + jit;
    vec2 l = qs - c;
    // Stretch each loop along its own radial line, so a loop flexes instead of the whole lattice folding.
    float cr = length(c);
    vec2 cdir = cr > cell * 0.5 ? c / cr : dir;
    vec2 cperp = vec2(-cdir.y, cdir.x);
    vec2 lf = cdir * (dot(l, cdir) / fRad) + cperp * (dot(l, cperp) / fTan);
    float a = (0.53 + 0.04 * h) * cell;
    float b = (0.61 + 0.04 * h) * cell;
    float ell = length(lf / vec2(a, b));
    float d = (ell - 1.0) * min(a, b);
    if (k == 0) {
      bestD = d; bestL = lf; bestA = a; bestB = b; bestH = h;
    } else if (abs(d) < abs(bestD)) {
      otherD = bestD; bestD = d; bestL = lf; bestA = a; bestB = b; bestH = h;
    } else {
      otherD = d;
    }
  }
  // Thread cross-section: a rounded tube around the loop centreline.
  float wHalf = 0.5 * p_yarn * cell;
  float t = clamp(bestD / max(wHalf, 1e-4), -1.0, 1.0);
  float tube = sqrt(max(1.0 - t * t, 0.0));
  vec2 qn = bestL / vec2(bestA, bestB);
  float ell = max(length(qn), 1e-4);
  vec2 nrm = qn / ell;
  float side = dot(nrm, L);
  float facing = 0.5 + 0.5 * side;
  float base = clamp(tube * (0.5 + 0.5 * facing), 0.0, 1.0);
  float ang = atan(qn.y, qn.x);
  float ply = 0.5 + 0.5 * sin(ang * 19.0 + t * 2.4 + bestH * 6.2831853);
  vec3 col = mix(c2, c1, smoothstep(0.0, 0.68, base + 0.22 * lv));
  // Lit crest of the thread, brighter on stretched loops and wave crests.
  float hi = smoothstep(0.52, 0.98, tube * (0.55 + 0.45 * facing)) * (0.5 + 0.5 * lv);
  hi += 0.36 * smoothstep(0.62, 1.0, lv) * tube;
  hi += 0.28 * smoothstep(0.25, 1.0, strain);
  col = mix(col, c0, clamp(hi, 0.0, 1.0) * 0.88);
  // Troughs fall into the deep role; crests lift toward c0.
  col = mix(col, c2, 0.66 * (1.0 - smoothstep(0.05, 0.48, lv)));
  col = mix(col, c0, 0.42 * smoothstep(0.55, 1.0, lv) * tube);
  // Where the loop of the other row passes close, a soft crease shadow under the crossing.
  float otherNear = smoothstep(wHalf * 2.7, wHalf * 0.9, abs(otherD));
  col = mix(col, c2, 0.56 * otherNear * (1.0 - 0.55 * tube));
  col *= 0.94 + 0.12 * ply;

  // Rounded-square swatch boundary, deformed along with the lattice.
  float rc = p_span * 0.14;
  vec2 bq = abs(qs) - vec2(p_span - rc);
  float dB = length(max(bq, 0.0)) + min(max(bq.x, bq.y), 0.0) - rc;
  // A stitched border cord rounds off the swatch edge.
  float wB = wHalf * 1.55;
  float tb = clamp(dB / max(wB, 1e-4), -1.0, 1.0);
  float tubeB = sqrt(max(1.0 - tb * tb, 0.0));
  float borderEdge = stroke(dB, wB);
  vec3 colB = mix(c2, c1, smoothstep(0.0, 0.7, tubeB * (0.45 + 0.55 * lv)));
  colB = mix(colB, c0, smoothstep(0.45, 0.95, tubeB * (0.55 + 0.45 * lv)) * 0.88);
  colB = mix(colB, c2, 0.4 * (1.0 - smoothstep(0.05, 0.45, lv)));
  col = mix(col, colB, clamp(borderEdge, 0.0, 1.0));
  float cover = max(stroke(bestD, wHalf) * fillw(dB, 0.12), borderEdge);
  return vec4(col, cover);
}`,
});
