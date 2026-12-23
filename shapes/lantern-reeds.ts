import { defineShape } from '../core/define.ts';

/**
 * A hanging paper lantern: pagoda cap with a small top ring, a barrel of curved glass ribs lit by an inner teardrop flame,
 * a low base pan and a finial. The quad's centre is the middle of the lantern; uv y runs from finial (-1) to ring (1).
 */
export const marshLantern = defineShape({
  name: 'marsh-lantern',
  about: 'A hanging paper lantern with a curved cap, glowing panes, an inner flame and a top ring.',
  params: { lit: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float ax = abs(x);
  float lit = clamp(p_lit, 0.0, 1.5);

  // Outer silhouette pieces, signed distances (negative inside).
  float ringD = abs(length(vec2(x, y - 0.875)) - 0.078) - 0.024;
  float knobD = length(vec2(x, y - 0.762)) - 0.055;
  float roofY = 0.79 - 0.24 * pow(clamp(ax / 0.55, 0.0, 1.0), 1.8);
  float capD = max(max(0.5 - y, y - roofY), ax - 0.55);
  float bn = clamp((y + 0.01) / 0.51, -1.0, 1.0);
  float bodyW = 0.41 + 0.105 * (1.0 - bn * bn);
  float bodyD = max(max(-0.52 - y, y - 0.5), ax - bodyW);
  float baseT = clamp((y + 0.66) / 0.14, 0.0, 1.0);
  float baseD = max(max(-0.66 - y, y + 0.52), ax - mix(0.15, 0.42, baseT));
  float finialD = length(vec2(x, y + 0.7)) - 0.065;
  float sil = min(min(min(capD, bodyD), min(baseD, finialD)), min(ringD, knobD));

  // Glass panes: shaded from the edges toward the inner flame.
  float glassD = bodyD + 0.055;
  float rad = length(vec2(x, (y + 0.04) * 0.78));
  float heat = (1.0 - smoothstep(0.06, 0.72, rad));
  vec3 col = mix(c1, c0, 0.35 + 0.65 * heat);
  col = mix(col, c2, lit * (1.0 - smoothstep(0.05, 0.42, rad)));
  col *= 0.88 + 0.12 * cos(x * 17.0);

  // Teardrop flame.
  float ft = clamp((y + 0.19) / 0.265, 0.0, 1.0);
  float fw = 0.085 * pow(max(0.04, 1.0 - ft), 0.7) * (0.62 + 0.38 * sin(3.141593 * min(1.0, ft * 2.1)));
  float flameD = max(ax - fw, max(-0.19 - y, y - 0.075));
  vec3 flameCol = mix(c2, c0, 0.18 * smoothstep(0.35, 0.95, ft));
  col = mix(col, flameCol, fillw(flameD, 0.14));

  // Frame over the glass: rim border, two curved ribs and a pair of rails.
  float borderD = max(bodyD, -glassD);
  float rib1D = ax - 0.02;
  float rib2D = abs(ax - 0.2 * (1.0 - 0.18 * bn * bn)) - 0.018;
  float ribsD = max(max(min(rib1D, rib2D), glassD), bodyD);
  float railsD = max(max(abs(abs(y) - 0.3) - 0.022, glassD), bodyD);
  float frameD = min(borderD, min(ribsD, railsD));
  vec3 frameCol = mix(c1, c0, (1.0 - smoothstep(0.0, 0.07, -glassD)));
  col = mix(col, frameCol, fillw(frameD, 0.09));

  // Cap, base pan, knob and hanging ring.
  vec3 capCol = mix(c1, c0, clamp((1.0 - smoothstep(0.0, 0.2, y - 0.5)) * 0.9 + 0.25 * (1.0 - smoothstep(0.0, 0.03, roofY - y)), 0.0, 1.0));
  col = mix(col, capCol, fillw(capD, 0.22));
  vec3 baseCol = mix(c1, c0, smoothstep(0.0, 0.13, y + 0.66));
  col = mix(col, baseCol, fillw(min(baseD, finialD), 0.16));
  col = mix(col, mix(c1, c0, 0.6), fillw(min(knobD, ringD), 0.1));

  return vec4(inked(col, sil), fillw(sil, 0.35));
}`,
});

/**
 * Shafts of lantern light fanning sideways through a reed stand: a mirrored stack of tapering wedges that bow and
 * widen a little with the wind. The quad is centred on the lantern; uv spans the whole fan.
 */
export const reedLightFan = defineShape({
  name: 'reed-light-fan',
  about: 'A fan of light shafts spilling to both sides of a lantern, broken into swaying tapering rays.',
  params: { rays: 6, reach: 1, sway: 1, soft: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y);
  float r = length(q);
  float a = atan(q.y, q.x);
  float span = 1.36;
  float n = max(1.0, p_rays);
  float t = (a + span * 0.5) / span;
  float cell = floor(t * n);
  float f = fract(t * n) - 0.5;
  float key = fract(PLAY * 37.0);
  float h1 = hash21(vec2(cell + 2.0, key * 11.0));
  float h2 = hash21(vec2(cell + 9.0, key * 23.0 + 4.0));
  // The rays bow and breathe as the reed stand moves through the light.
  float wave = p_sway * (0.16 * sin(U * 6.2831853 + h1 * 6.2831853) + 0.06 * sin(U * 12.566371 + h2 * 6.2831853));
  float ff = f + wave * (r - 0.15);
  float hw = 0.17 + 0.21 * h1;
  float dAng = (abs(ff) - hw) * span / n * r;
  float r0 = 0.13;
  float r1 = p_reach * (0.6 + 0.4 * h2);
  float dRad = max(r0 - r, r - r1);
  float d = max(dAng, dRad);
  d = max(d, max(-a - span * 0.5, a - span * 0.5) * r);
  float along = clamp((r - r0) / max(0.001, r1 - r0), 0.0, 1.0);
  vec3 beam = mix(c2, c0, smoothstep(0.0, 0.6, along));
  beam = mix(beam, c1, smoothstep(0.6, 1.0, along));
  float cover = max(fillw(d, 0.5), p_soft * 0.5 * halo(max(d, 0.0), 0.08));
  float fade = mix(1.0, 1.0 - smoothstep(0.3, 1.0, r), p_soft);
  return vec4(beam, cover * fade);
}`,
});
