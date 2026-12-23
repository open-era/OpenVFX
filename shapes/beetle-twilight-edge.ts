// Beetle twilight edge shapes: a domed beetle carapace silhouette catching low grazing twilight,
// and a matching curved twilight rim crescent that hugs the carapace contour even when the object is hidden.
import { defineShape } from '../core/define.ts';

/**
 * Shared smooth signed distance to a dorsal beetle silhouette (elytra, pronotum, head and curved mandibles).
 * Centered near origin; head points toward +y. `wid` is the half-width of the elytra in uv units (0.38..0.68).
 */
const BEETLE_SDF = `float beetleSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float beetleSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

float beetleBodySdf(vec2 uv, float wid) {
  float sx = abs(uv.x);

  // Main domed elytra (wing-case): broad rounded shoulders tapering gently toward the rear (-y).
  float elyY = uv.y + 0.14;
  float rear = clamp(-elyY / 0.62, 0.0, 1.0);
  float ew = wid * (1.0 - 0.18 * rear * rear);
  vec2 qE = vec2(sx / max(ew, 0.08), elyY / 0.62);
  float dElytra = (length(qE) - 1.0) * min(ew, 0.62);

  // Pronotum (thoracic shield) crowning the upper shoulder.
  float proY = uv.y - 0.43;
  float proTaper = clamp(proY / 0.22, 0.0, 1.0);
  float pw = wid * (0.82 - 0.18 * proTaper);
  vec2 qP = vec2(sx / max(pw, 0.08), proY / 0.22);
  float dPronotum = (length(qP) - 1.0) * min(pw, 0.22);

  // Small rounded head cap at the top (+y).
  float hw = wid * 0.40;
  vec2 qH = vec2(sx / max(hw, 0.06), (uv.y - 0.64) / 0.13);
  float dHead = (length(qH) - 1.0) * min(hw, 0.13);

  float body = beetleSmin(dElytra, dPronotum, 0.055);
  return beetleSmin(body, dHead, 0.035);
}

float beetleSdf(vec2 uv, float wid) {
  float sx = abs(uv.x);
  float body = beetleBodySdf(uv, wid);

  // Twin short curved mandibles / horn tips so the silhouette reads unmistakably as a beetle at any size.
  vec2 mA = vec2(wid * 0.22, 0.72);
  vec2 mB = vec2(wid * 0.30, 0.80);
  vec2 mC = vec2(wid * 0.17, 0.85);
  float dMand = min(
    beetleSeg(vec2(sx, uv.y), mA, mB),
    beetleSeg(vec2(sx, uv.y), mB, mC)
  ) - max(0.028 * (wid / 0.54), PIXEL * 0.6);

  return beetleSmin(body, dMand, 0.025);
}`;

/**
 * The domed beetle carapace object catching grazing twilight across its curved chitin shell.
 * c0: shadow carapace (secondary), c1: iridescent lit dome (primary), c2: specular twilight catch (accent).
 */
export const beetleCarapace = defineShape({
  name: 'beetle-carapace',
  about: 'A domed beetle carapace with pronotum, central elytra seam and grazing twilight chitin shading.',
  params: { wid: 0.54, angle: 0.55, sweep: 0.5, sheen: 0.8 },
  thin: '',
  glsl: `${BEETLE_SDF}
vec4 shape(vec2 uv) {
  float d = beetleSdf(uv, p_wid);

  // Outward 2D contour gradient for smooth dome normal and edge Fresnel.
  float eps = 0.012;
  vec2 g2 = vec2(
    beetleSdf(uv + vec2(eps, 0.0), p_wid) - beetleSdf(uv - vec2(eps, 0.0), p_wid),
    beetleSdf(uv + vec2(0.0, eps), p_wid) - beetleSdf(uv - vec2(0.0, eps), p_wid)
  );
  vec2 n2 = g2 / max(length(g2), 1e-4);

  // Approximate 3D domed carapace normal: flatter on the crown, steep near the outer margin.
  float edgeProx = clamp(1.0 + d / max(p_wid * 0.82, 0.12), 0.0, 1.0);
  float nz = sqrt(max(0.06, 1.0 - edgeProx * edgeProx * 0.88));
  vec3 N3 = normalize(vec3(n2 * (0.28 + 0.72 * edgeProx), nz));

  // Low grazing twilight vector from angle p_angle.
  vec2 l2 = vec2(cos(p_angle), sin(p_angle));
  vec3 L3 = normalize(vec3(l2 * 0.93, 0.37));
  float ndl = clamp(dot(N3, L3), 0.0, 1.0);
  float fresnel = pow(edgeProx, 2.2) * smoothstep(-0.15, 0.65, dot(n2, l2));

  // Travelling twilight crest angle sweeping boldly across the lit flank.
  vec2 tang = vec2(-l2.y, l2.x);
  float along = atan(dot(n2, tang), dot(n2, l2));
  float crestPos = mix(1.15, -1.15, p_sweep);
  float crest = exp(-pow(abs((along - crestPos) / 0.42), 2.0));

  // Cel-stepped shading in flat themes, smooth chitin gradient in soft themes.
  float litBand = mix(smoothstep(0.26, 0.33, ndl), smoothstep(0.06, 0.76, ndl), EDGE);
  float deepShadow = smoothstep(0.18, 0.92, edgeProx) * (1.0 - smoothstep(-0.3, 0.35, dot(n2, l2)));
  vec3 shadowCol = c0 * (1.0 - 0.30 * deepShadow);
  vec3 shell = mix(shadowCol, c1, litBand * (0.72 + 0.22 * crest));

  // Specular shoulder highlight + grazing twilight rim reflection along the outer bevel.
  vec3 H3 = normalize(vec3(L3.xy, L3.z + 1.0));
  float rawSpec = pow(clamp(dot(N3, H3), 0.0, 1.0), 11.0) * (0.48 + 0.85 * crest);
  float spec = mix(smoothstep(0.30, 0.40, rawSpec) * 0.68, rawSpec * 0.92, EDGE) * p_sheen;
  float bevelCatch = mix(smoothstep(0.34, 0.46, fresnel), fresnel, EDGE) * (0.44 + 0.68 * crest) * p_sheen;
  shell = mix(shell, c2, clamp(spec * 0.75 + bevelCatch * 0.9, 0.0, 0.95));

  // Fine longitudinal elytra grooves (soft themes) + central suture & curved thoracic seam.
  float sx = abs(uv.x);
  float seamY = 0.29 - 0.08 * (sx / max(p_wid, 0.1)) * (sx / max(p_wid, 0.1));
  float onElytra = smoothstep(seamY + 0.02, seamY - 0.04, uv.y);

  float grooves = 0.5 + 0.5 * sin(sx * 24.0 / max(p_wid, 0.15));
  shell *= 1.0 - 0.09 * EDGE * grooves * onElytra * smoothstep(0.03, 0.14, sx);

  // Central elytra suture crease + tiny bright catch on its twilight-facing lip.
  float sutureW = max(0.022, PIXEL * 0.95);
  float suture = (1.0 - smoothstep(sutureW * 0.35, sutureW, sx)) * onElytra * smoothstep(-0.76, -0.62, uv.y);
  shell = mix(shell, c0 * 0.42, suture * 0.8);

  // Curved thoracic seam between pronotum and elytra.
  float thorD = abs(uv.y - seamY);
  float thorW = max(0.022, PIXEL * 0.95);
  float thorMask = (1.0 - smoothstep(thorW * 0.35, thorW, thorD)) * (1.0 - smoothstep(p_wid * 0.72, p_wid * 0.9, sx));
  shell = mix(shell, c0 * 0.46, thorMask * 0.78);

  // Small triangular scutellum notch at the top of the central suture.
  float scutT = clamp((seamY - uv.y) / 0.14, 0.0, 1.0);
  float scut = step(uv.y, seamY) * step(seamY - 0.14, uv.y) * (1.0 - smoothstep(0.07 * (1.0 - scutT), 0.095 * (1.0 - scutT) + 0.01, sx));
  shell = mix(shell, c0 * 0.52, scut * 0.72);

  // Subtle twilight bevel glint right beside the thoracic seam on the lit side.
  float thorCatch = (1.0 - smoothstep(thorW * 0.5, thorW * 2.2, abs(uv.y - seamY + 0.02)))
    * smoothstep(-0.05, 0.5, dot(vec2(uv.x, uv.y - seamY), l2))
    * (1.0 - smoothstep(p_wid * 0.65, p_wid * 0.85, sx)) * (0.45 + 0.55 * crest);
  shell = mix(shell, c2, clamp(thorCatch * 0.48 * p_sheen, 0.0, 0.6));

  return vec4(inked(shell, d), fill(d));
}`,
});

/**
 * The grazing twilight crescent rim catching the beetle carapace's outer edge.
 * Hugs the exact same beetle contour so it reads cleanly both over the carapace and alone (`objects: false`).
 * c0: twilight rim glow (primary), c1: bright edge catch (accent), c2: specular sweep crest (core/primary).
 */
export const beetleTwilightRim = defineShape({
  name: 'beetle-twilight-rim',
  about: 'A luminous twilight crescent hugging a beetle carapace contour with a travelling specular crest.',
  params: { wid: 0.54, angle: 0.55, span: 0.58, thickness: 0.11, sweep: 0.5, bloom: 1, pad: 1.34 },
  thin: '',
  glsl: `${BEETLE_SDF}
vec4 shape(vec2 uv) {
  // Pad the quad around the beetle contour so even wide soft twilight halos fade cleanly to zero before uv = +-1.
  float pad = max(p_pad, 1.0);
  vec2 buv = uv * pad;

  // Trace the clean carapace body contour (elytra + pronotum + head) so the rim sweeps smoothly without snaking around mandible tips.
  float dBody = beetleBodySdf(buv, p_wid);
  float d = dBody / pad;

  float eps = 0.012;
  vec2 g2 = vec2(
    beetleBodySdf(buv + vec2(eps, 0.0), p_wid) - beetleBodySdf(buv - vec2(eps, 0.0), p_wid),
    beetleBodySdf(buv + vec2(0.0, eps), p_wid) - beetleBodySdf(buv - vec2(0.0, eps), p_wid)
  );
  vec2 n2 = g2 / max(length(g2), 1e-4);

  vec2 l2 = vec2(cos(p_angle), sin(p_angle));
  vec2 tang = vec2(-l2.y, l2.x);
  float facing = dot(n2, l2);

  // Lit twilight arc wrapping smoothly along the facing edge; tapers cleanly to zero at both crescent tips.
  float lo = cos(clamp(p_span, 0.15, 0.96) * 3.14159265);
  float arcMask = smoothstep(lo - 0.10, min(0.96, lo + 0.48), facing);

  // Travelling specular crest gliding crisply from upper shoulder down the curved carapace flank.
  float along = atan(dot(n2, tang), facing);
  float spanRad = clamp(p_span, 0.2, 0.95) * 2.35;
  float crestPos = mix(spanRad * 0.68, -spanRad * 0.68, p_sweep);
  float crest = exp(-pow(abs((along - crestPos) / 0.30), 2.0));
  float wideCrest = exp(-pow(abs((along - crestPos) / 0.62), 2.0));

  // Tapered crescent thickness in quad uv units: sleek along the arc, swelling dramatically at the travelling catch jewel.
  float minW = PIXEL > 0.0 ? PIXEL * 1.15 : 0.0;
  float thickUv = p_thickness / pad;
  float rawW = thickUv * arcMask * (0.48 + 0.88 * crest + 0.22 * wideCrest);
  float bandW = rawW > 0.006 ? max(rawW, minW * step(0.18, arcMask)) : 0.0;

  // Offset slightly outward onto the carapace rim edge so it wraps cleanly over the shell outline.
  float dRim = abs(d - thickUv * 0.14) - bandW * 0.5;
  float coreCov = bandW > 0.003 ? fillw(dRim, max(bandW, 0.04)) : 0.0;

  // Soft grazing twilight bloom + intense specular flare around the travelling crest in soft themes only.
  float edgeGuard = (1.0 - smoothstep(0.72, 0.98, max(abs(uv.x), abs(uv.y))));
  float haloR = min(0.24, thickUv * (1.45 + 0.85 * crest) + 0.03);
  float haloCov = EDGE * 0.64 * p_bloom * arcMask * edgeGuard * halo(max(dRim, 0.0), haloR) * (0.62 + 0.72 * crest);
  float a = max(coreCov, haloCov);

  // Multi-role twilight colour: c0 outer iridescent fringe -> c1 bright twilight rim -> c2 blazing travelling crest.
  float centerFrac = clamp(1.0 - abs(d - thickUv * 0.14) / max(bandW * 0.65, 0.012), 0.0, 1.0);
  vec3 col = mix(c0, c1, smoothstep(0.12, 0.78, centerFrac * 0.7 + arcMask * 0.35 + wideCrest * 0.25));
  float hotMask = smoothstep(0.28, 0.86, crest) * smoothstep(0.18, 0.78, centerFrac);
  col = mix(col, c2, mix(step(0.36, hotMask) * 0.94, hotMask * 0.96, EDGE));

  // Keep thin rim bright in toon/pixel instead of turning all-ink: only lightly outline wide crescents.
  float inkD = dRim * max(1.0, 0.14 / max(bandW, 0.004));
  return vec4(inked(col, inkD), a);
}`,
});
