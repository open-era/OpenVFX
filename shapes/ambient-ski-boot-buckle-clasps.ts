// Shapes for ambient.ski-boot-buckle-clasps: a stylized ski-boot cuff shell with toothed ratchet rack, wire bail
// tongue, and swinging contoured plastic buckle lever that snaps shut with a spring bounce, plus a sharp lock glint.
import { defineShape } from '../core/define.ts';

/**
 * Side-profile ski-boot buckle clasp mechanism:
 * - Curved plastic boot cuff shell strip & seam (`c1` = secondary)
 * - Angled metallic ratchet catch rack (`teeth` 3..6, `c2` = accent)
 * - Left hinge barrel & pivot rivet (`c2`)
 * - Swinging ergonomic plastic buckle lever (`c0` = primary) + wire bail tongue (`c2`) rotated around the hinge by
 *   `angle` (positive = cocked open upward, 0 = locked flush, slightly negative = spring overshoot compression)
 * - Travelling specular snap sheen (`sheen` 0..1) zipping across the buckle once `locked` > 0.5.
 * Fits strictly inside [-0.86, 0.86] x [-0.68, 0.72] so halo never clips quad borders.
 * Paint with color 'primary', color2 'secondary', color3 'accent'.
 */
export const skiBuckleClasp = defineShape({
  name: 'ambient-ski-buckle-clasp',
  about: 'A stylized ski-boot cuff shell, toothed ratchet rack, and hinged plastic buckle lever that snaps down into the notch.',
  params: { angle: 0.85, locked: 0, sheen: 0, teeth: 4, shrink: 1, px: 0, layer: 0 },
  thin: 'shrink',
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}

float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  if (p_shrink <= 0.04) return vec4(c0, 0.0);
  float sc = 1.0 / max(p_shrink, 0.15);
  vec2 p = uv * sc;
  float hard = step(0.5, p_px);
  float soft = smoothstep(0.15, 0.4, EDGE);

  // 1. Curved plastic ski-boot cuff shell base running across the lower half.
  float cuffCurve = -0.08 * p.x * p.x;
  vec2 sp = vec2(p.x, p.y - cuffCurve);
  float dShell = sdRoundBox(sp - vec2(0.0, -0.24), vec2(0.76, 0.18), 0.09);
  float fShell = mix(fillw(dShell / sc, 0.1), step(dShell, 0.0), hard);
  // Moulded cuff seam line and glossy lower shell bevel.
  float dSeam = abs(sp.y + 0.24) - 0.015;
  float fSeam = mix(fillw(dSeam / sc, 0.1), step(dSeam, 0.0), hard) * fShell;
  float shellHi = smoothstep(-0.22, -0.07, sp.y) * fShell;

  // 2. Metallic toothed ratchet catch rack bolted on the right side of the cuff.
  float dRackBase = sdRoundBox(sp - vec2(0.32, -0.045), vec2(0.38, 0.045), 0.018);
  float dTeeth = 1.0;
  float cnt = clamp(floor(p_teeth + 0.5), 3.0, 6.0);
  float span = 0.56;
  float stepX = span / cnt;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float on = step(fi + 0.5, cnt);
    float tx = 0.06 + (fi + 0.5) * stepX;
    vec2 tp = sp - vec2(tx, 0.015);
    // Angled ratchet tooth profile (sloped front ramp, crisp vertical lock notch facing left).
    float skewX = tp.x - tp.y * 0.42;
    float dt = sdRoundBox(vec2(skewX, tp.y), vec2(stepX * 0.34, 0.055), 0.014);
    if (on > 0.5) {
      dTeeth = min(dTeeth, dt);
    }
  }
  float dRack = min(dRackBase, dTeeth);
  float fRack = mix(fillw(dRack / sc, 0.1), step(dRack, 0.0), hard);

  // 3. Left hinge mount bracket and circular pivot barrel.
  vec2 pivot = vec2(-0.48, -0.04);
  float dHinge = min(
    sdRoundBox(p - (pivot + vec2(0.0, -0.04)), vec2(0.11, 0.075), 0.03),
    length(p - pivot) - 0.088
  );
  float fHinge = mix(fillw(dHinge / sc, 0.1), step(dHinge, 0.0), hard);
  float dRivet = length(p - pivot) - 0.038;
  float fRivet = mix(fillw(dRivet / sc, 0.1), step(dRivet, 0.0), hard);

  // 4. Swinging plastic buckle lever and metallic wire bail loop pivoted around the left hinge.
  float ang = clamp(p_angle, -0.18, 1.35);
  float ca = cos(-ang);
  float sa = sin(-ang);
  vec2 q = p - pivot;
  vec2 lp = vec2(ca * q.x - sa * q.y, sa * q.x + ca * q.y);

  // Metallic wire bail loop extending forward from the lever into the toothed catch notch.
  float dBailOuter = sdRoundBox(lp - vec2(0.68, 0.045), vec2(0.24, 0.055), 0.032);
  float dBailInner = sdRoundBox(lp - vec2(0.68, 0.045), vec2(0.17, 0.018), 0.012);
  float dBail = max(dBailOuter, -dBailInner);
  // Hook catch bar at the tip of the bail that drops right into the ratchet notch.
  float dHook = sdSeg(lp, vec2(0.86, 0.01), vec2(0.90, 0.08)) - 0.028;
  dBail = min(dBail, dHook);
  float fBail = mix(fillw(dBail / sc, 0.1), step(dBail, 0.0), hard);

  // Contoured ergonomic moulded plastic buckle lever body with upturned thumb tab at the left rear.
  float dBody = sdRoundBox(lp - vec2(0.22, 0.075), vec2(0.36, 0.095), 0.055);
  float dThumb = sdRoundBox(lp - vec2(-0.12, 0.125), vec2(0.10, 0.068), 0.042);
  float dLever = min(dBody, dThumb);
  float fLever = mix(fillw(dLever / sc, 0.1), step(dLever, 0.0), hard);

  // Recessed ergonomic finger groove & crisp glossy top bevel ridge along the plastic lever.
  float dGroove = sdRoundBox(lp - vec2(0.22, 0.068), vec2(0.24, 0.032), 0.018);
  float fGroove = mix(fillw(dGroove / sc, 0.1), step(dGroove, 0.0), hard) * fLever;
  float dBevel = sdSeg(lp, vec2(-0.14, 0.155), vec2(0.50, 0.135)) - 0.016;
  float fBevel = mix(fillw(dBevel / sc, 0.1), step(dBevel, 0.0), hard) * fLever;

  // Travelling bright specular highlight sweep along the lever + bail when locked.
  float sheenX = mix(-0.22, 1.02, clamp(p_sheen, 0.0, 1.0));
  float sheenDist = abs((lp.x - lp.y * 0.45) - sheenX);
  float sheenBand = (1.0 - smoothstep(0.02, 0.16, sheenDist)) * step(0.02, p_sheen) * step(p_sheen, 0.98);
  float sheenMask = max(fLever, fBail) * sheenBand;

  // Frost rime glinting along the cold shell top seam before impact shakes it loose.
  float frostStay = 1.0 - 0.72 * clamp(p_locked, 0.0, 1.0);
  float dFrost = abs(sp.y + 0.08) - 0.018;
  float fFrost = mix(fillw(dFrost / sc, 0.12), step(dFrost, 0.0), hard) * fShell * frostStay;

  // Composite silhouette & rich role-balanced colours (primary lever, secondary shell, accent ratchet/bail/sheen).
  float dAll = p_layer < 0.5 ? min(dShell, dRack) : (p_layer < 1.5 ? min(dBail, dLever) : dHinge);
  vec3 shellCol = mix(c1 * 0.82, c1 * 1.12, shellHi);
  shellCol = mix(shellCol, c1 * 0.65, fSeam * 0.6);
  shellCol = mix(shellCol, mix(c2, c0, 0.35), fFrost * 0.65);

  vec3 rackCol = mix(c2 * 0.85, c2 * 1.12, smoothstep(-0.04, 0.06, sp.y));
  rackCol = mix(rackCol, c2 * 1.25, p_locked * 0.35 * (1.0 - smoothstep(0.1, 0.45, abs(sp.x - 0.42))));

  vec3 leverCol = mix(c0 * 0.88, c0 * 1.14, smoothstep(-0.02, 0.16, lp.y));
  leverCol = mix(leverCol, mix(c1, c0 * 0.65, 0.4), fGroove * 0.65);
  leverCol = mix(leverCol, c2, fBevel * 0.82);

  vec3 bailCol = mix(c2 * 0.92, c2 * 1.18, smoothstep(0.0, 0.09, lp.y));
  vec3 hingeCol = mix(c1 * 0.9, c2, 0.55);

  vec3 col = mix(shellCol, rackCol, fRack);
  float a = max(fShell, fRack);
  if (p_layer > 1.5) {
    col = mix(hingeCol, c0 * 0.72, fRivet * 0.85);
    a = max(fHinge, fRivet);
  } else if (p_layer > 0.5) {
    col = mix(bailCol, leverCol, fLever);
    a = max(fBail, fLever);
  }

  // Crisp bright metallic snap highlight sweep across the locked buckle.
  col = mix(col, mix(c2, c0, 0.2) * 1.28, sheenMask * 0.88);
  col = inked(col, dAll / sc);

  float edgeGuard = (1.0 - smoothstep(0.78, 0.96, max(abs(uv.x), abs(uv.y))));
  float glowA = soft * EDGE * 0.42 * p_shrink * edgeGuard * halo(max(dAll / sc, 0.0), 0.09);
  vec3 outCol = mix(mix(c0, c2, 0.5), col, a);
  return vec4(outCol, max(a, glowA));
}`,
});

/**
 * Sharp mechanical lock glint & crisp expanding click ring bursting right on the ratchet notch when the clasp locks.
 * Strictly bounded inside [-0.86, 0.86] with edgeGuard so halo never clips quad borders.
 * Paint with color 'accent', color2 'core' (or 'accent' when own-recoloured), color3 'primary'.
 */
export const buckleSnapGlint = defineShape({
  name: 'ambient-buckle-snap-glint',
  about: 'A razor-sharp 4-point specular snap highlight and thin click-lock ring right at the buckle catch notch.',
  params: { prog: 0.25, glint: 1, ring: 0.75, shrink: 1, px: 0 },
  thin: 'shrink',
  glsl: `vec4 shape(vec2 uv) {
  if (p_shrink <= 0.04) return vec4(c0, 0.0);
  float sc = 1.0 / max(p_shrink, 0.15);
  vec2 p = uv * sc;
  float hard = step(0.5, p_px);
  float soft = smoothstep(0.15, 0.4, EDGE);

  float g = clamp(p_glint, 0.4, 1.32);
  float t = clamp(p_prog, 0.0, 1.0);
  float r = length(p);

  // 1. Sharp 4-point diamond star flash peaking at snap impact and tapering cleanly inside [-0.78, 0.78].
  float starR = 0.48 * g * (0.45 + 0.55 * sin(min(1.0, t * 1.35) * 3.14159));
  float starSharp = 0.072 * g;
  float dx = abs(p.x);
  float dy = abs(p.y);
  float dH = max(dx - starR, dy - starSharp * max(0.0, 1.0 - dx / max(starR, 1e-4)));
  float dV = max(dy - starR * 0.84, dx - starSharp * max(0.0, 1.0 - dy / max(starR * 0.84, 1e-4)));
  // Diagonal secondary glint cross at 45 degrees.
  vec2 dp = vec2(p.x + p.y, p.x - p.y) * 0.7071;
  float diagR = starR * 0.5;
  float dD1 = max(abs(dp.x) - diagR, abs(dp.y) - starSharp * 0.65 * max(0.0, 1.0 - abs(dp.x) / max(diagR, 1e-4)));
  float dD2 = max(abs(dp.y) - diagR, abs(dp.x) - starSharp * 0.65 * max(0.0, 1.0 - abs(dp.y) / max(diagR, 1e-4)));
  float dCore = r - 0.105 * g * (1.0 - 0.55 * t);
  float dStar = min(min(min(dH, dV), min(dD1, dD2)), dCore);
  float fStar = mix(fillw(dStar / sc, 0.12), step(dStar, 0.0), hard);

  // 2. Crisp mechanical click-lock ring expanding outward; outer rebound ring scales with springBounce (ring).
  float ringRad = mix(0.14, 0.64, t) * (0.74 + 0.22 * g);
  float ringW = mix(mix(0.052, 0.022, t), mix(0.04, 0.015, t), soft);
  float dRing = abs(r - ringRad) - ringW;
  float ringFade = 1.0 - smoothstep(0.52, 0.88, t);
  float fRing = mix(fillw(dRing / sc, 0.1), step(dRing, 0.0), hard) * ringFade;

  // Secondary subtle spring-rebound echo ring driven by p_ring (0..1).
  float echoRad = mix(0.1, 0.48, clamp(t * 1.15 - 0.12, 0.0, 1.0)) * (0.68 + 0.28 * g);
  float echoW = (soft > 0.5 ? 0.024 : 0.032) * clamp(p_ring, 0.0, 1.0) * (1.0 - t);
  float dEcho = abs(r - echoRad) - max(echoW, 0.001);
  float fEcho = mix(fillw(dEcho / sc, 0.1), step(dEcho, 0.0), hard) * step(0.08, p_ring) * step(0.12, t) * (1.0 - smoothstep(0.58, 0.9, t));

  float edgeGuard = (1.0 - smoothstep(0.74, 0.96, max(abs(uv.x), abs(uv.y))));
  float glowFade = 1.0 - smoothstep(0.48, 0.86, t);
  float glowA = soft * EDGE * 0.52 * p_shrink * edgeGuard * glowFade * halo(max(min(dStar, dRing) / sc, 0.0), 0.16);

  vec3 starCol = mix(c1, c0, smoothstep(0.04, 0.34 * g, r));
  vec3 col = mix(c2, c0, 0.55);
  float a = fEcho * 0.85;
  col = mix(col, inked(mix(c0, c2, 0.3), dRing / sc), fRing);
  a = max(a, fRing);
  col = mix(col, inked(starCol, dStar / sc), fStar);
  a = max(a, fStar);

  vec3 outCol = mix(mix(c0, c1, 0.5), col, clamp(a, 0.0, 1.0));
  return vec4(outCol, max(clamp(a, 0.0, 1.0), glowA));
}`,
});
