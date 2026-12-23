// The embroidered horse for ambient.embroidered-horse-unravel: a side-on horse silhouette as a signed distance field,
// outlined by a chain of satin stitches placed on the cells the contour crosses. Every stitch has its own floss colour,
// twist highlight and lift-off; as `unravel` goes from 0 to 1 they loosen and pop away from the muzzle back to the tail,
// while a sheen (driven by `pulse`) runs along the chain. All colours come from c0 (primary floss), c1 (accent floss)
// and c2 (secondary shading), so a game's palette reaches every stitch.
import { defineShape } from '../core/define.ts';

// The horse profile, y up and facing +x, its hooves just above -0.99 and its ear tips just under 1.0.
const HORSE_SDF = `
float ehSmin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / max(k, 1e-4);
  return min(a, b) - h * h * k * 0.25;
}
float ehTaper(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float ehHorse(vec2 p) {
  // barrel, rump and chest
  float d = ehTaper(p, vec2(-0.44, 0.09), vec2(0.36, 0.11), 0.33, 0.28);
  // arched neck, then the long head sloping down to the muzzle
  float neck = ehTaper(p, vec2(0.31, 0.22), vec2(0.62, 0.72), 0.22, 0.115);
  d = ehSmin(d, neck, 0.11);
  float head = ehTaper(p, vec2(0.63, 0.78), vec2(0.98, 0.52), 0.15, 0.075);
  d = ehSmin(d, head, 0.055);
  // two pricked ears
  float earA = ehTaper(p, vec2(0.57, 0.86), vec2(0.53, 1.02), 0.058, 0.016);
  float earB = ehTaper(p, vec2(0.68, 0.85), vec2(0.71, 1.01), 0.058, 0.016);
  d = min(d, min(earA, earB));
  // flowing tail
  float tail = ehTaper(p, vec2(-0.70, 0.28), vec2(-0.92, 0.19), 0.10, 0.07);
  tail = ehSmin(tail, ehTaper(p, vec2(-0.92, 0.19), vec2(-1.04, -0.02), 0.07, 0.045), 0.05);
  tail = ehSmin(tail, ehTaper(p, vec2(-1.04, -0.02), vec2(-1.02, -0.36), 0.045, 0.016), 0.05);
  d = ehSmin(d, tail, 0.06);
  // near foreleg, planted
  float l1 = ehTaper(p, vec2(0.42, -0.10), vec2(0.47, -0.55), 0.085, 0.055);
  l1 = ehSmin(l1, ehTaper(p, vec2(0.47, -0.55), vec2(0.43, -0.94), 0.052, 0.042), 0.035);
  l1 = ehSmin(l1, ehTaper(p, vec2(0.42, -0.955), vec2(0.50, -0.955), 0.04, 0.04), 0.02);
  // far foreleg, lifted and bent at the knee
  float l2 = ehTaper(p, vec2(0.28, -0.10), vec2(0.30, -0.50), 0.08, 0.05);
  l2 = ehSmin(l2, ehTaper(p, vec2(0.30, -0.50), vec2(0.50, -0.62), 0.048, 0.034), 0.03);
  l2 = ehSmin(l2, ehTaper(p, vec2(0.50, -0.62), vec2(0.57, -0.60), 0.04, 0.034), 0.02);
  // near hind leg with a broad thigh and a hock
  float l3 = ehTaper(p, vec2(-0.46, -0.08), vec2(-0.58, -0.48), 0.13, 0.065);
  l3 = ehSmin(l3, ehTaper(p, vec2(-0.58, -0.48), vec2(-0.48, -0.94), 0.055, 0.04), 0.035);
  l3 = ehSmin(l3, ehTaper(p, vec2(-0.49, -0.955), vec2(-0.41, -0.955), 0.04, 0.04), 0.02);
  // far hind leg
  float l4 = ehTaper(p, vec2(-0.30, -0.10), vec2(-0.34, -0.48), 0.11, 0.058);
  l4 = ehSmin(l4, ehTaper(p, vec2(-0.34, -0.48), vec2(-0.37, -0.94), 0.052, 0.038), 0.035);
  l4 = ehSmin(l4, ehTaper(p, vec2(-0.38, -0.955), vec2(-0.30, -0.955), 0.04, 0.04), 0.02);
  d = ehSmin(d, l1, 0.045);
  d = ehSmin(d, l2, 0.045);
  d = ehSmin(d, l3, 0.045);
  d = ehSmin(d, l4, 0.045);
  return d;
}
`;

/**
 * The stitched horse outline. `pitch` is the stitch spacing in units, `yarn` the half-thickness of the floss, `seed`
 * varies the floss colours and the order stitches loosen, `unravel` 0 to 1 unzips the chain from head to tail, and
 * `pulse` 0 to 2 sends a sheen from the muzzle (0) back to the tail (1) and beyond. `bloom` scales the soft halo.
 */
export const embroideredHorse = defineShape({
  name: 'embroidered-horse',
  about: 'A stitched horse silhouette: satin stitches of twisted floss on a cell lattice following the horse contour, with a travelling sheen; unravel 0 to 1 unzips them from head to tail.',
  params: { seed: 0, pitch: 0.24, yarn: 0.058, unravel: 0, pulse: 0, bloom: 1 },
  glsl: `${HORSE_SDF}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float yw = max(p_yarn, 0.016);
  float pitch = max(p_pitch, 0.09);
  float d = ehHorse(q);
  // Soft themes only: a gentle halo hugging the thread, bowed by the sheen. Flat themes skip it (no see-through paint).
  float soft = step(0.2, EDGE) * EDGE;
  float quadFade = (1.0 - smoothstep(0.84, 0.995, abs(uv.x))) * (1.0 - smoothstep(0.84, 0.995, abs(uv.y)));
  float waveX = 1.10 - p_pulse * 2.6;
  float wxt = (q.x - waveX) / 0.26;
  float pulse = exp(-wxt * wxt);
  float hRad = yw * 3.1 + 0.15;
  // The halo follows the unzip front: it leaves each stretch of the contour as the wave that pops its stitches passes.
  float hord = 0.14 + 0.72 * (1.0 - clamp((q.x + 1.10) / 2.20, 0.0, 1.0));
  float haloVis = 1.0 - smoothstep(hord - 0.06, hord + 0.07, p_unravel);
  float haloA = soft * p_bloom * 0.34 * halo(abs(d), hRad) * (0.75 + 0.35 * pulse) * quadFade * haloVis;
  vec3 haloCol = mix(c0, c2, 0.55 * clamp(abs(d) / hRad, 0.0, 1.0));
  haloCol = mix(haloCol, c1, 0.50 * pulse);
  vec4 only = vec4(haloCol, clamp(haloA, 0.0, 1.0));
  float reach = pitch * 0.95 + yw * 2.2 + 0.05;
  if (abs(d) > reach) return only;

  // One stitch per grid cell the contour crosses: project the cell centre onto the contour and keep it only when the
  // projected point lies in the same cell, so the chain has no doubles or gaps.
  vec2 cell = floor(q / pitch);
  vec2 c = (cell + 0.5) * pitch;
  float dc = ehHorse(c);
  if (abs(dc) > 0.74 * pitch) return only;
  float e = 0.016;
  vec2 grad = vec2(ehHorse(c + vec2(e, 0.0)) - ehHorse(c - vec2(e, 0.0)),
                   ehHorse(c + vec2(0.0, e)) - ehHorse(c - vec2(0.0, e)));
  float gm = length(grad);
  if (gm < 1e-6) return only;
  vec2 nml = grad / gm;
  vec2 tan = vec2(-nml.y, nml.x);
  vec2 pc = c - dc * nml;
  if (abs(pc.x - c.x) > 0.52 * pitch || abs(pc.y - c.y) > 0.52 * pitch) return only;

  float r1 = hash21(cell + vec2(p_seed * 41.0 + 2.3, p_seed * 23.0 + 5.1));
  float r2 = hash21(cell + vec2(13.7, p_seed * 31.0 + 8.9));
  float r3 = hash21(cell * vec2(1.3, 2.1) + vec2(p_seed * 67.0, 17.0));
  // Release order: the muzzle unwinds first and the wave travels back along the neck and body to the tail.
  float sx = clamp((pc.x + 1.10) / 2.20, 0.0, 1.0);
  float ord = 0.14 + 0.72 * (1.0 - sx) + 0.10 * r1;
  float alive = 1.0 - smoothstep(ord - 0.03, ord + 0.015, p_unravel);
  float loose = smoothstep(ord - 0.11, ord - 0.01, p_unravel);
  float ang = loose * (r2 - 0.5) * 1.8;
  vec2 drift = nml * (loose * loose * (0.045 + 0.12 * r3)) + vec2(0.0, loose * loose * 0.05 * r2);
  vec2 rel = q - pc - drift;
  float ca = cos(ang);
  float sa = sin(ang);
  vec2 ta = vec2(ca * tan.x - sa * tan.y, sa * tan.x + ca * tan.y);
  float al = dot(rel, ta);
  float ac = dot(rel, vec2(-ta.y, ta.x));
  float wxh = (pc.x - waveX) / 0.26;
  float hot = exp(-wxh * wxh);
  float halfLen = pitch * 0.37 * (1.0 - 0.30 * loose) * (1.0 + 0.12 * hot);
  float thick = yw * (1.0 + 0.30 * hot) * mix(1.0, 0.66, loose);
  float ex = max(abs(al) - halfLen, 0.0);
  float dist = length(vec2(ex, ac)) - thick;
  float cov = fillw(dist, 0.22) * alive;
  vec3 col = c0;
  if (cov > 0.001) {
    // Three floss colours: mostly primary, now and then accent, shaded toward secondary along the lower side of the
    // twist, with a ply highlight on the upper side and a warm sheen where the pulse passes.
    float accentCell = step(mod(cell.x - cell.y * 2.0 + 512.0, 4.0), 0.5);
    float secondCell = step(mod(cell.x * 2.0 + cell.y + 512.0, 4.0), 0.5) * (1.0 - accentCell);
    vec3 yarn = mix(c0, c2, secondCell);
    yarn = mix(yarn, c1, accentCell);
    float across = clamp(ac / max(thick, 1e-4), -1.0, 1.0);
    float ply = sin(al * 26.0 + across * 19.0 + r2 * 6.2831853);
    col = mix(yarn, c2, 0.68 * smoothstep(-0.05, 0.80, across));
    col = mix(col, mix(yarn, c1, 0.65), 0.40 * smoothstep(0.0, 0.9, -across) * (0.55 + 0.45 * ply));
    col = mix(col, mix(c1, c0, 0.45), 0.55 * hot);
  }
  // The eye: a small knot stitch of secondary floss, gone with the head.
  vec2 eq = q - vec2(0.775, 0.700);
  float eyeD = length(eq * vec2(1.0, 1.12)) - 0.030;
  float eyeCov = fillw(eyeD, 0.10) * (1.0 - smoothstep(0.16, 0.20, p_unravel));
  if (eyeCov > cov) {
    cov = eyeCov;
    col = mix(c2, c1, 0.45 * (1.0 - smoothstep(-0.020, 0.004, eyeD)));
  }
  float a = max(cov, haloA * (1.0 - cov));
  vec3 rgb = a > 1e-5 ? mix(haloCol, col, clamp(cov / a, 0.0, 1.0)) : col;
  return vec4(rgb, clamp(a, 0.0, 1.0));
}`,
});
