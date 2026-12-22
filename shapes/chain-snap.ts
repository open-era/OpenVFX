import { defineShape } from '../core/define.ts';

// Local units of the chain link solid: the oval ring reaches 1 unit out from its centre along x and 0.66 across.
export const LINK_A = 0.78;
export const LINK_B = 0.44;
export const LINK_R = 0.22;
export const LINK_HALF_WID = LINK_B + LINK_R;

export interface ChainSolid {
  readonly kind: 'custom';
  readonly positions: readonly number[];
  readonly indices: readonly number[];
}

/**
 * An oval torus link, 12 x 6 rings (144 triangles), in local right/height/depth axes.
 * 'face' lies in the x-y plane; 'edge' lies in the x-z plane so it reads edge-on from the front.
 */
function makeLink(plane: 'face' | 'edge'): ChainSolid {
  const major = 12, minor = 6;
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < major; i++) {
    const th = (i / major) * Math.PI * 2;
    const ct = Math.cos(th), st = Math.sin(th);
    const cx = LINK_A * ct, cy = LINK_B * st;
    const nx0 = LINK_B * ct, ny0 = LINK_A * st;
    const nl = Math.hypot(nx0, ny0) || 1;
    const nx = nx0 / nl, ny = ny0 / nl;
    for (let j = 0; j < minor; j++) {
      const ph = (j / minor) * Math.PI * 2;
      const cp = Math.cos(ph), sp = Math.sin(ph);
      const x = cx + LINK_R * cp * nx;
      const y = cy + LINK_R * cp * ny;
      const z = LINK_R * sp;
      if (plane === 'face') positions.push(x, y, z);
      else positions.push(x, z, y);
    }
  }
  for (let i = 0; i < major; i++) {
    for (let j = 0; j < minor; j++) {
      const a = i * minor + j;
      const b = ((i + 1) % major) * minor + j;
      const c = ((i + 1) % major) * minor + ((j + 1) % minor);
      const d = i * minor + ((j + 1) % minor);
      if (plane === 'face') indices.push(a, b, d, b, c, d);
      else indices.push(a, d, b, b, d, c);
    }
  }
  return { kind: 'custom', positions, indices };
}

export const LINK_FACE = makeLink('face');
export const LINK_EDGE = makeLink('edge');

/**
 * The 2D silhouette of one link: a rolled metal oval with a raking highlight, or an edge-on bar when edge is 1.
 * The quad is [link half length, link half width]; q is the quad in units of its half width.
 */
export const chainLink = defineShape({
  name: 'chain-snap-link',
  about: 'An oval forged chain link with metallic shading; edge 1 draws it edge-on as a rounded bar.',
  params: {
    ax: LINK_A / LINK_HALF_WID,
    ay: LINK_B / LINK_HALF_WID,
    tube: LINK_R / LINK_HALF_WID,
    edge: 0,
    shine: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  float edge = step(0.5, p_edge);
  vec2 e = q / vec2(p_ax, p_ay);
  float f = length(e);
  vec2 g = vec2(e.x / p_ax, e.y / p_ay);
  float gl = max(length(g), 1e-4);
  float mid = (f - 1.0) / gl;
  float ringD = mid - p_tube;
  float kuF = clamp(mid / max(p_tube, 1e-4), -1.0, 1.0);
  vec2 nF = g / gl;
  float dx = max(abs(q.x) - p_ax, 0.0);
  float rl = length(vec2(dx, q.y));
  float barD = rl - p_tube;
  float kuE = clamp((dx > 0.0 ? rl : q.y) / max(p_tube, 1e-4), -1.0, 1.0);
  vec2 nE = dx > 0.0 ? vec2(q.x - sign(q.x) * p_ax, q.y) / max(rl, 1e-4) : vec2(0.0, 1.0);
  float d = mix(ringD, barD, edge);
  float ku = mix(kuF, kuE, edge);
  vec2 nr = normalize(mix(nF, nE, edge) + vec2(1e-5, 0.0));
  vec3 N = normalize(vec3(nr * ku, sqrt(max(1.0 - ku * ku, 0.0))));
  float ca = cos(p_shine), sa = sin(p_shine);
  vec3 L = normalize(vec3(-0.52 * ca - 0.78 * sa, -0.52 * sa + 0.78 * ca, 0.62));
  vec3 H = normalize(vec3(L.xy, L.z + 1.0));
  float dif = max(dot(N, L), 0.0);
  float spec = pow(max(dot(N, H), 0.0), 16.0);
  vec3 metal = mix(c1, c0, smoothstep(0.06, 0.7, dif));
  metal = mix(metal, c2, spec * 0.9);
  metal = mix(metal, c1, 0.22 * ku * ku);
  float dUv = d / max(ASPECT, 1.0);
  return vec4(inked(metal, dUv), fill(dUv));
}`,
});

/** A sharp four-point flash with a hot centre and a small soft halo, for the instant the chain snaps taut. */
export const snapFlare = defineShape({
  name: 'chain-snap-flare',
  about: 'A sharp four-point metal flash with a hot core and a soft halo.',
  params: { radius: 0.84, core: 0.22, pinch: 4.6, bloom: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float r = length(uv);
  float F = q.x + q.y + q.x * q.y * p_pinch - p_radius;
  vec2 G = vec2(1.0 + q.y * p_pinch, 1.0 + q.x * p_pinch);
  float star = F / max(length(G), 1e-4);
  float d = min(star, r - p_core);
  float a = max(fill(d), EDGE * 0.5 * p_bloom * halo(max(d, 0.0), 0.46));
  vec3 col = mix(c1, c0, smoothstep(0.02, p_radius * 0.9, r));
  return vec4(inked(col, d), a);
}`,
});
