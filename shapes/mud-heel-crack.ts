// The three shapes of a heel pressed into wet mud: the wet mud bed around it, the heel print with its raised lip,
// and the cracks that run inward from the outer rim of the mud to the lip of the print. All three read the same
// heel outline and play seed, so the print, its lip and the crack ends stay registered. Colours come only from c0,
// c1 and c2; darker shades are a colour times a factor, never a colour of its own.
import { defineShape } from '../core/define.ts';

/** Shared GLSL: the heel-and-arch outline and the breadth of the squeezed-up mud lip around it, in uv units. */
const HEEL = `float ellD(vec2 q, vec2 r) { return (length(q / r) - 1.0) * min(r.x, r.y); }
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float heelDist(vec2 uv, float ps) {
  float s = max(ps, 0.2);
  vec2 q = uv / s - vec2(0.02, 0.0);
  // A heel joined to the start of the arch: rounded at the back, narrowing and fading forward.
  float dA = ellD(q - vec2(-0.11, 0.0), vec2(0.32, 0.235 + 0.02 * smoothstep(-0.35, 0.15, q.x)));
  float dB = ellD(q - vec2(0.23, 0.05), vec2(0.24, 0.15));
  float d = smin(dA, dB, 0.15);
  // The mud squeezes back unevenly around the pressed edge.
  vec2 sd = vec2(PLAY * 19.0, PLAY * 11.0);
  d += 0.012 * (vnoise(q * 7.0 + sd) - 0.5) + 0.005 * (vnoise(q * 19.0 + sd) - 0.5);
  return d * s;
}
float heelLip(vec2 uv, float ps, float rim) {
  float s = max(ps, 0.2);
  vec2 q = uv - vec2(0.02 * s, 0.0);
  vec2 dir = normalize(q + vec2(1e-4, 0.0));
  // Thickest behind the heel where the mud is pushed back; thin around the arch.
  float back = 0.5 + 0.5 * max(-dir.x, 0.0);
  return rim * s * (0.026 + 0.095 * back * back * back);
}
`;

/**
 * The round patch of wet mud the print sits in: uneven lobes, damp hollows, sparse small stones and soft gritty
 * flecks, with a sheen of wet light on the lit side. `wave` (0 to 1) shoves a shallow press ripple out through the
 * wet surface, and `wet` scales the sheen (0 for dull dry mud). c0 is the mud, c1 its damp hollows and margin, c2
 * the wet sheen and ripple light.
 */
export const mudBed = defineShape({
  name: 'mud-bed',
  about: 'A round, uneven patch of wet mud with damp hollows, grit and a sheen of wet light; wave sends a shallow press ripple outward.',
  params: { wave: 0, wet: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 sd = vec2(PLAY * 13.0, PLAY * 7.0);
  vec2 q = uv * vec2(1.0, 1.05);
  float r = length(q);
  float lumps = vnoise(q * 2.3 + sd) - 0.5;
  float mid = vnoise(q * 5.1 + sd * 1.7) - 0.5;
  float grit = vnoise(q * 13.0 + sd * 0.7) - 0.5;
  float fleck = vnoise(q * 25.0 + sd * 2.3) - 0.5;
  // An organic lobed edge, smooth enough to read as a splat of mud in every theme.
  float edge = r - (0.885 + 0.09 * lumps + 0.03 * mid + 0.01 * grit);
  float bodyT = clamp(0.5 + 0.72 * mid + 0.5 * lumps + 0.12 * grit, 0.0, 1.0);
  vec3 mud = mix(c1, c0, bodyT);
  // Damp hollows of darker mud.
  mud = mix(mud, c1 * 0.68, 0.42 * smoothstep(0.08, 0.40, lumps + 0.45 * mid));
  // Soft grit and a few small stones set in the mud.
  mud *= 0.95 + 0.10 * grit + 0.06 * fleck;
  mud = mix(mud, c1 * 0.78, 0.32 * smoothstep(0.68, 0.84, vnoise(q * 14.0 + sd * 3.1)));
  // The press shoves a shallow ripple out through the wet mud.
  float wv = clamp(p_wave, 0.0, 1.0);
  float wr = 0.34 + 0.5 * wv;
  float dx = (r - wr) / (0.075 + 0.05 * wv);
  float ring = exp(-dx * dx) * (1.0 - wv);
  vec2 dir = normalize(q + vec2(1e-4, 0.0));
  float lightSide = clamp(0.5 + 0.7 * dot(dir, vec2(-0.55, 0.83)), 0.0, 1.0);
  mud = mix(mud, c0, 0.36 * ring);
  mud = mix(mud, c2, 0.42 * ring * lightSide);
  // Wet sheen: broad glossy patches catching the light, stronger on the lit side.
  float sheen = smoothstep(0.10, 0.62, mid * 0.8 + lumps * 0.55 + fleck * 0.12);
  float gloss = sheen * (0.35 + 0.65 * lightSide) * clamp(p_wet, 0.0, 1.6);
  mud = mix(mud, c2, clamp(0.58 * gloss, 0.0, 0.8));
  // A wet darker margin round the edge of the patch.
  mud = mix(mud, c1 * 0.64, 0.6 * smoothstep(-0.075, -0.006, edge));
  return vec4(inked(mud, edge), fillw(edge, 0.15));
}`,
});

/**
 * A heel pressed into wet mud, pointing along +x: a deep dark pit with a small wet glint in its hollow, and a lip of
 * mud squeezed up around it, thickest behind the heel. `press` (0 to 1) brings the print in, `sink` deepens the
 * pit, `rim` thickens the lip, `gloss` lights the wet pool and glint (0 for dull dry mud), `psize` its scale in the
 * mud patch. c0 is the wet pit mud and lip base, c1 the lit lip and wet sheen, c2 the brightest wet glint.
 */
export const heelPrint = defineShape({
  name: 'heel-print',
  about: 'A heel pressed into wet mud pointing along +x: a deep dark pit with a wet glint and a raised lip of squeezed mud around it.',
  params: { press: 1, sink: 1, rim: 1, psize: 1, gloss: 1 },
  glsl: `${HEEL}
vec4 shape(vec2 uv) {
  float ps = max(p_psize, 0.2);
  vec2 sd = vec2(PLAY * 17.0, PLAY * 5.0);
  float d = heelDist(uv, ps);
  float lipW = heelLip(uv, ps, p_rim);
  vec2 q = uv - vec2(0.02 * ps, 0.0);
  vec2 dir = normalize(q + vec2(1e-4, 0.0));
  float sink = clamp(p_sink, 0.0, 1.7) * smoothstep(0.0, 0.55, p_press);
  // The pit: deepest in the middle, shading from dark wet mud at its floor up the wall.
  float wall = smoothstep(-0.125 * ps, 0.0, d);
  float heelPart = 1.0 - smoothstep(-0.06 * ps, 0.26 * ps, q.x);
  vec3 pit = mix(c0 * 0.36, c0 * 1.04, wall);
  pit = mix(pit, c0 * 0.2, 0.55 * (1.0 - smoothstep(-0.17 * ps, -0.03 * ps, d)) * sink * (0.55 + 0.45 * heelPart));
  // The inner wall facing the light is brighter; the far wall stays in shadow.
  float wallLight = clamp(0.5 - 0.55 * dot(dir, vec2(-0.55, 0.83)), 0.05, 1.1);
  pit *= 0.76 + 0.38 * wallLight;
  pit *= 0.9 + 0.16 * vnoise(q * 9.0 + sd) + 0.08 * (vnoise(q * 21.0 + sd) - 0.5);
  // A smooth dark wet pool in the hollow of the heel, with a small glint of light on it.
  vec2 pv = (q - vec2(-0.07, 0.0) * ps) / vec2(0.27 * ps, 0.185 * ps);
  float pool = 1.0 - smoothstep(0.15, 1.0, length(pv));
  pit = mix(pit, c0 * 0.46, clamp(0.42 * pool, 0.0, 0.55));
  float gloss = clamp(p_gloss, 0.0, 1.6);
  float sheen = halo(length((q - vec2(-0.15, 0.08) * ps) / vec2(1.0, 0.62)), 0.18 * ps);
  pit = mix(pit, c1, clamp(0.42 * sheen * gloss * sink, 0.0, 0.7));
  float glint = halo(length(q - vec2(-0.18, 0.095) * ps), 0.068 * ps);
  pit = mix(pit, c2, clamp(0.8 * glint * gloss * sink, 0.0, 0.85));
  // The raised lip of mud squeezed up around the print, mostly the lit mud colour, brightest along its crest.
  float cx = (d - lipW * 0.45) / max(lipW * 0.52, 1e-4);
  float crest = exp(-cx * cx);
  float side = clamp(0.55 + 0.55 * dot(dir, vec2(-0.55, 0.83)), 0.0, 1.0);
  vec3 lip = mix(c0, c1, clamp(0.34 + 0.56 * crest * side, 0.0, 1.0));
  lip = mix(lip, c2, 0.34 * crest * side * side * clamp(gloss, 0.0, 1.0));
  lip *= 0.9 + 0.16 * vnoise(uv * 13.0 + sd);
  // The foot of the lip where it meets the print falls into shadow.
  lip *= 0.72 + 0.28 * smoothstep(0.0, lipW * 0.55, d);
  // A soft shadow where the lip meets the mud beside it.
  vec3 shade = c0 * 0.52;
  float inPit = fill(d);
  float inLip = fill(d - lipW);
  float inAll = fill(d - lipW - 0.026);
  vec3 col = mix(inked(lip, d - lipW), inked(pit, d), inPit);
  col = mix(shade, col, inLip);
  return vec4(col, inAll);
}`,
});

/**
 * Jagged cracks that start at the outer rim of the mud patch and run inward, stopping at the raised lip of the heel
 * print, forking on the way and joined by short cross cracks as the front passes. `front` (0 to 1) advances the
 * inward tips, `cracks` how many radiate, `thickness` their half-width, `branch` the share that fork (0 for none),
 * `jagged` how sharply they wander, `psize` the print scale and `rim` the lip width they stop at.
 * c0 is the dark fissure and lip base, c1 the fresh torn lip and c2 its wet glint.
 */
export const heelCracks = defineShape({
  name: 'heel-cracks',
  about: 'Jagged cracks that start at the outer mud rim and run inward to the lip of the heel print, forking and joining as they go.',
  params: { front: 0, cracks: 8, thickness: 0.026, branch: 0.6, jagged: 1, psize: 1, rim: 1 },
  glsl: `${HEEL}
float wrapA(float x) { return x - 6.2831853 * floor(x / 6.2831853 + 0.5); }
float zig(float x, float h, float off) {
  float t = x + off;
  float i = floor(t);
  float u = fract(t);
  return mix(hash21(vec2(i, h)), hash21(vec2(i + 1.0, h)), u) - 0.5;
}
vec2 crackSector(float kf, float f, float rr, float a, float front, float sd) {
  float N = max(floor(p_cracks + 0.5), 1.0);
  float acell = 6.2831853 / N;
  float kw = mod(kf, N);
  float h1 = hash21(vec2(kw + 0.5, sd + 1.0));
  float h2 = hash21(vec2(kw + 0.5, sd + 2.0));
  float h3 = hash21(vec2(kw + 0.5, sd + 3.0));
  float h4 = hash21(vec2(kw + 0.5, sd + 4.0));
  float h5 = hash21(vec2(kw + 0.5, sd + 5.0));
  float h6 = hash21(vec2(kw + 0.5, sd + 6.0));
  float base = (kf + 0.5 + 0.26 * (h1 - 0.5)) * acell;
  float wav = zig(rr * 9.5, kw + 0.7, 2.0) + 0.55 * zig(rr * 21.0, kw + 1.9, 5.0);
  float ang = base + acell * 0.21 * p_jagged * wav;
  float tang = abs(rr * wrapA(a - ang));
  float rOut = 0.79 + 0.015 * h6;
  // Each crack starts at the outer rim and its tip runs inward, with its own head start.
  float dly = 0.42 * h2;
  float g = clamp((front - dly) / max(1.0 - dly, 0.15), 0.0, 1.0);
  float gi = g * g * (3.0 - 2.0 * g);
  float rEnd = 0.18 + 0.26 * h3;
  float rTip = mix(rOut, rEnd, gi);
  float dt = rr - rTip;
  float span = max(rOut - rEnd, 0.05);
  float wFull = p_thickness * (0.2 + 1.05 * clamp((rr - rEnd) / span, 0.0, 1.0));
  float wMain = max(wFull * smoothstep(0.0, 0.09, dt), 0.55 * PIXEL * step(0.001, dt));
  float dMain = max(tang - wMain, max(-dt, rr - (rOut + 0.012)));
  // A fork splits from the main crack and runs inward at an angle.
  float hasFork = step(h4, p_branch) * step(0.002, p_branch);
  float side = mix(-1.0, 1.0, step(0.5, h5));
  float rFork = 0.50 + 0.24 * h6;
  float wavF = zig(rFork * 9.5, kw + 0.7, 2.0) + 0.55 * zig(rFork * 21.0, kw + 1.9, 5.0);
  float ang0 = base + acell * 0.21 * p_jagged * wavF;
  float spread = 0.42 + 0.34 * hash21(vec2(kw + 2.1, sd + 8.0));
  float fAng = ang0 + side * spread * log(max(rFork, 0.06) / max(rr, 0.06))
             + acell * 0.12 * p_jagged * zig(rr * 13.0, kw + 4.4, 9.0);
  float fTang = abs(rr * wrapA(a - fAng));
  float rEndF = max(rFork - (0.15 + 0.22 * hash21(vec2(kw + 3.3, sd + 9.0))), 0.16);
  float gf = clamp((rFork - rTip) / max(rFork - rEndF, 0.05), 0.0, 1.0);
  float gfi = gf * gf * (3.0 - 2.0 * gf);
  float rTipF = mix(rFork, rEndF, gfi);
  float dtF = rr - rTipF;
  float wFork = max(0.58 * p_thickness * (0.3 + 0.7 * clamp((rr - rEndF) / max(rFork - rEndF, 0.05), 0.0, 1.0)) * smoothstep(0.0, 0.075, dtF), 0.45 * PIXEL * step(0.001, dtF));
  float dFork = max(fTang - wFork, max(max(-dtF, rr - rFork), rr - (rOut + 0.012)));
  dFork = mix(9.0, dFork, hasFork);
  // Short cross cracks joining neighbouring cracks once the front has passed, like plates drying.
  float stepR = 0.15;
  float ph = 0.7 * h1;
  float ringF = (rr - 0.34) / stepR + ph;
  float jf = floor(ringF);
  float rj = 0.34 + (jf + 0.5 - ph) * stepR;
  float hR = hash21(vec2(kw + jf * 5.7 + 1.3, sd + 12.0));
  float appear = clamp((rj - rTip) / 0.07, 0.0, 1.0);
  float wX = max(p_thickness * 0.42 * (0.5 + 0.5 * hash21(vec2(kw + jf * 2.3 + 0.7, sd + 15.0))) * appear, 0.42 * PIXEL * step(0.35, appear));
  float gapE = 0.08 + 0.20 * hash21(vec2(kw + jf * 3.1 + 0.2, sd + 15.0));
  float edgeD = -(min(f, 1.0 - f) - gapE) * rr * acell;
  float wig = 0.010 * zig(a * 2.6 + kw, jf + 3.3, 4.0);
  float dX = max(max(abs(rr - rj + wig) - wX, edgeD), max(rr - 0.77, 0.33 - rr));
  dX = mix(9.0, dX, step(0.30, hR) * step(0.35, appear));
  return vec2(min(dMain, dFork), dX);
}
float crackField(vec2 uv, float front, float lipGap) {
  float N = max(floor(p_cracks + 0.5), 1.0);
  float acell = 6.2831853 / N;
  float rr = length(uv);
  float a = atan(uv.y, uv.x);
  float turn = a / acell;
  float kf = floor(turn);
  float f = turn - kf;
  float sd = floor(PLAY * 97.0);
  float lines = 9.0;
  float own = 9.0;
  for (int i = 0; i < 3; i++) {
    vec2 c = crackSector(kf + float(i - 1), f, rr, a, front, sd);
    lines = min(lines, c.x);
    if (i == 1) own = c.y;
  }
  float d = min(lines, own);
  float dP = heelDist(uv, p_psize);
  return max(d, lipGap - dP);
}
vec4 shape(vec2 uv) {
  float front = clamp(p_front, 0.0, 1.0);
  vec2 L = vec2(-0.58, 0.81);
  float gap0 = heelLip(uv, p_psize, p_rim) * 0.92 + 0.006;
  float d = crackField(uv, front, gap0);
  vec2 u2 = uv + L * 0.02;
  float gap2 = heelLip(u2, p_psize, p_rim) * 0.92 + 0.006;
  float d2 = crackField(u2, front, gap2);
  float lipW = max(0.018 + 0.42 * p_thickness, 0.65 * PIXEL);
  float cut = fillw(d, 0.09);
  float out0 = fillw(d - lipW, 0.14);
  // The fissure: dark wet mud, darkest at its bottom.
  vec3 fiss = mix(c0 * 0.62, c0 * 0.12, 1.0 - smoothstep(-0.016, 0.0, d));
  fiss *= 0.84 + 0.28 * vnoise(uv * 21.0 + PLAY * 9.0);
  // The torn lip of mud beside the cut, lit on the side facing the light.
  float side = clamp(0.5 + (d2 - d) * 24.0, 0.0, 1.0);
  float cx = (d - lipW * 0.45) / max(lipW * 0.5, 1e-4);
  float crest = exp(-cx * cx);
  vec3 lip = mix(c0, c1, clamp(0.16 + 0.72 * crest * (0.25 + 0.75 * side), 0.0, 1.0));
  lip = mix(lip, c2, 0.45 * crest * side * side);
  lip *= 0.88 + 0.2 * vnoise(uv * 17.0 + PLAY * 3.0);
  vec3 col = mix(lip, fiss, cut);
  return vec4(col, out0);
}`,
});
