// Shapes for water.leg-pierces-film: a taut water film laying on the surface that dimples and tears around a
// piercing leg, the torn tongues of film peeling back, and an upright limb for 2D hosts.
import { defineShape } from '../core/define.ts';

export const filmTear = defineShape({
  name: 'film-tear',
  about:
    'A taut water film lying flat: a stretched collar around the central leg, a ragged torn opening, a wet folded ' +
    'lip and sheen bands across the sheet. c0 film body, c1 deeper water, c2 bright wet rim and glints.',
  params: {
    /** Radius of the ragged torn hole in uv units; animate it open. */
    open: 0.2,
    /** Outer radius of the film sheet in uv units. */
    out: 0.92,
    /** 0..1 depth of the stretched funnel around the leg before it tears. */
    dimple: 0.7,
    /** Number of ragged lobes around the torn edge. */
    lobes: 5,
    /** 0..1 raggedness of the torn edge. */
    spread: 0.8,
    /** Width of the folded-back wet lip in uv units. */
    lip: 0.07,
    /** Angular phase 0..1 for the ragged edge. */
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float ph = p_phase * 6.2831853;
  float k = max(3.0, floor(p_lobes + 0.5));
  float ragAmt = p_spread * smoothstep(0.02, 0.34, p_open);
  float rag = 1.0 + ragAmt * (0.22 * cos(ang * k + ph) + 0.12 * cos(ang * (k * 2.0 + 1.0) - 2.0 * ph)
    + 0.06 * cos(ang * (k * 3.0) + 3.0 * ph));
  float nick = (0.016 * sin(ang * 29.0 + ph * 3.0) + 0.010 * sin(ang * 47.0 - ph * 5.0)) * ragAmt;
  float edge = p_open * rag + nick;
  float outR = p_out * (1.0 + 0.02 * sin(ang * 5.0 + ph * 2.0));
  float d = max(edge - r, r - outR);
  float nearEdge = max(r - edge, 0.0);
  float rad = clamp((r - edge) / max(outR - edge, 0.04), 0.0, 1.0);

  // Taut surface: fine tension rings and slow sheen bands across the sheet.
  float rings = sin(r * 30.0 - U * 6.0 + ph * 2.0);
  float sheen = sin(ang * 2.0 - r * 6.0 + ph * 4.0);
  vec3 col = mix(c1, c0, smoothstep(0.0, 0.42, rad));
  col = mix(col, c1, 0.15 * (0.5 + 0.5 * rings) * (1.0 - 0.4 * rad));
  col = mix(col, c2, 0.30 * smoothstep(0.40, 0.95, sheen) * smoothstep(0.10, 0.6, rad));
  // Bright wet meniscus along the outer rim of the sheet.
  col = mix(col, c2, 0.42 * smoothstep(0.86, 0.97, rad));

  // Stretched funnel around the leg: the film slopes down into the hole.
  float funnelW = p_lip * 1.2 + 0.34 * p_dimple;
  float funnel = (1.0 - smoothstep(p_lip * 0.7, funnelW, nearEdge)) * p_dimple;
  float slopeLight = smoothstep(0.15, 0.95, -0.62 * cos(ang) - 0.78 * sin(ang));
  col = mix(col, mix(c1, c2, 0.65 * slopeLight), 0.62 * funnel);
  float ringR = edge + p_lip * 1.15 + 0.10 + 0.20 * p_dimple;
  float tRing = (1.0 - smoothstep(0.006, 0.024 + 0.012 * p_dimple, abs(r - ringR))) * p_dimple
    * smoothstep(0.05, 0.40, rad + 0.25);
  col = mix(col, c2, 0.75 * tRing);

  // Folded-back wet lip right at the torn edge, with a shadow just outside it.
  float lipW = max(p_lip, 0.004);
  float lipT = clamp(nearEdge / lipW, 0.0, 1.0);
  float inLip = 1.0 - smoothstep(lipW * 0.82, lipW * 1.05, nearEdge);
  vec3 lipCol = mix(mix(c1, c0, 0.25), c2, 1.0 - smoothstep(0.0, 0.75, lipT));
  col = mix(col, lipCol, inLip);
  col = mix(col, c1, 0.35 * (1.0 - smoothstep(lipW, lipW * 2.4, nearEdge)) * (1.0 - inLip));

  return vec4(inked(col, d), max(fill(d), EDGE * 0.30 * halo(max(d, 0.0), 0.09)));
}`,
});

export const filmPeel = defineShape({
  name: 'film-peel',
  about:
    'One torn tongue of water film curling up and peeling over from the ground: bright wet inner curl, body and a ' +
    'shadowed underside. c0 film body, c1 wet rim, c2 underside shade. Animate curl to unfurl it.',
  params: {
    /** How far the tongue curls over, 0 upright .. 1.6 hooked back. */
    curl: 1,
    /** Radial thickness of the tongue at its base, in height units. */
    thick: 0.36,
    /** 1 curls to the right of the quad, -1 mirrors it to the left. */
    side: 1,
    /** Per-play phase for the ragged streaks along the tongue, 0..1. */
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float ph = p_phase * 6.2831853;
  float aspect = max(ASPECT, 0.2);
  float sx = p_side < 0.0 ? -1.0 : 1.0;
  vec2 q = vec2(uv.x * aspect * sx, uv.y);
  float span = 0.55 + 1.35 * p_curl;
  float r0 = 0.50;
  vec2 c = vec2(-0.18, -0.12);
  vec2 dq = q - c;
  float rr = length(dq);
  float a = atan(dq.y, dq.x);
  float da = a + 1.5707963;
  float t = clamp(da / span, 0.0, 1.0);
  float th = p_thick * pow(max(1.0 - t, 0.0), 0.62) * (0.78 + 0.22 * sin(t * 3.1416))
    * (0.86 + 0.14 * sin(t * 9.0 + ph));
  float rOut = r0 + th;
  float dR = max(r0 - rr, rr - rOut);
  float dA = max(-da, da - span) * max(rr, 0.2);
  float d = max(dR, dA);
  float u = clamp((rr - r0) / max(th, 0.002), 0.0, 1.0);

  vec3 col = mix(c1, c0, smoothstep(0.02, 0.42, u));
  col = mix(col, c2, 0.62 * smoothstep(0.55, 1.0, u));
  col = mix(col, c2, 0.35 * smoothstep(0.72, 1.0, t));
  float streak = 0.5 + 0.5 * sin(t * 24.0 - u * 5.0 + ph * 3.0);
  col = mix(col, c1, 0.20 * streak * (1.0 - smoothstep(0.7, 1.0, u)));
  float rim = 1.0 - smoothstep(0.0, 0.10, abs(u - 0.86));
  col = mix(col, c1, 0.55 * rim * (1.0 - smoothstep(0.85, 1.0, t)));
  return vec4(inked(col, d), max(fillw(d, 0.45), EDGE * 0.28 * halo(max(d, 0.0), 0.10)));
}`,
});

export const legSliver = defineShape({
  name: 'leg-sliver',
  about:
    'An upright rounded limb bar with a soft cylindrical shade, used where a host draws the leg as a flat shape ' +
    'instead of the solid column mesh. c0 body, c1 highlight, c2 shaded side.',
  params: {
    /** Half-width over half-height of the bar, in uv units. */
    aspect: 0.44,
  },
  glsl: `vec4 shape(vec2 uv) {
  float w = clamp(p_aspect, 0.08, 0.92);
  float rr = 0.10;
  vec2 q = abs(uv) - vec2(w - rr, 0.90 - rr);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - rr;
  float nx = clamp(uv.x / max(w, 0.08), -1.0, 1.0);
  float cyl = sqrt(max(0.0, 1.0 - nx * nx));
  vec3 col = mix(c2, c0, 0.25 + 0.55 * cyl);
  float glint = (1.0 - smoothstep(0.0, 0.55, abs(uv.x + 0.34 * w))) * cyl;
  col = mix(col, c1, 0.42 * glint);
  return vec4(inked(col, d), fillw(d, 0.5));
}`,
});
