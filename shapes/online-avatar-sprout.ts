import { defineShape } from '../core/define.ts';

// A round portrait badge: a lit bezel ring, a shaded field and a head-and-shoulders silhouette clipped inside it.
// c0 is the bezel light, c1 the field and c2 the figure.
export const avatarBadge = defineShape({
  name: 'online-avatar-badge',
  about: 'A round portrait badge: lit bezel ring, shaded field and a head-and-shoulders figure.',
  params: { rim: 0.16, head: 0.25 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float outer = 0.92;
  float inner = outer - p_rim;
  float light = clamp(0.5 + 0.42 * (uv.y - uv.x), 0.0, 1.0);

  vec3 field = mix(c1, mix(c1, c0, 0.42), 0.22 + 0.78 * light);
  vec3 bezel = mix(c0, mix(c0, c2, 0.62), 0.22 + 0.62 * light);

  vec2 hp = (uv - vec2(0.0, 0.155)) * vec2(1.0, 1.08);
  float headD = length(hp) - p_head;
  float bodyD = length((uv - vec2(0.0, -0.62)) * vec2(0.8, 1.0)) - 0.57;
  float bustD = max(min(headD, bodyD), r - (inner - 0.03));
  vec3 figure = mix(c2, mix(c2, c1, 0.42), clamp(0.6 - 0.5 * (uv.y + 0.25), 0.0, 1.0));

  vec3 col = field;
  float bezelD = abs(r - (inner + p_rim * 0.5)) - p_rim * 0.5;
  col = mix(col, bezel, fillw(bezelD, 0.35));
  col = mix(col, inked(figure, bustD), fillw(bustD, 0.3));

  float seamD = abs(r - inner) - 0.012;
  col = mix(col, c1, 0.4 * fillw(seamD, 0.12));

  float dBadge = r - outer;
  return vec4(inked(col, dBadge), fillw(dBadge, 0.7));
}`,
});

// One sprout: a bowed stem with two leaves growing out from the avatar rim to a glowing online dot at its tip.
// The quad is turned so local +y points along the radial out from the avatar. p_grow runs 0 to 1, p_center is the
// radial distance of the dot centre and p_dotR its visible radius; both come from the effect so the dot pops.
export const sproutDot = defineShape({
  name: 'online-sprout-dot',
  about: 'A bowed sprout stem with two small leaves, topped by a glowing online dot.',
  params: {
    grow: 1, curl: 0.45, thick: 0.14, leaf: 1,
    dotR: 0.155, center: 1.2, half: 0.45, mid: 0.99, stemHalf: 0.26, stemMid: 0.99,
  },
  glsl: `vec4 shape(vec2 uv) {
  // Quad coordinates in effect units: x across the stem, y along the radial out from the avatar centre.
  vec2 q = uv * p_half;
  float radial = q.y + p_mid;
  float stemHalf = max(p_stemHalf, 0.001);
  // Stem-local coordinates: rim at y = -0.8065, tip at y = +0.8065.
  vec2 s = vec2(q.x, radial - p_stemMid) / stemHalf;
  float t = (s.y + 0.8065) / 1.613;
  float tc = clamp(t, 0.0, 1.0);
  float bow = sin(3.14159265 * tc) * (0.35 + 0.65 * tc);
  float xc = p_curl * 0.55 * bow;
  float hw = p_thick * (1.0 - 0.45 * tc);
  float stemD = abs(s.x - xc) - hw;

  // Two leaves unfold at t = 0.66 as the growth front reaches them.
  float leafGrow = p_leaf * smoothstep(0.44, 0.86, p_grow);
  float tLeaf = 0.66;
  float xl = p_curl * 0.55 * sin(3.14159265 * tLeaf) * (0.35 + 0.65 * tLeaf);
  float yl = -0.8065 + tLeaf * 1.613;
  vec2 offR = s - (vec2(xl, yl) + vec2(0.22, 0.055) * leafGrow);
  vec2 offL = s - (vec2(xl, yl) + vec2(-0.22, 0.055) * leafGrow);
  vec2 qR = vec2(0.876 * offR.x + 0.482 * offR.y, -0.482 * offR.x + 0.876 * offR.y);
  vec2 qL = vec2(-0.876 * offL.x + 0.482 * offL.y, -0.482 * offL.x - 0.876 * offL.y);
  float leafA = max(0.001, 0.42 * leafGrow);
  float leafB = max(0.001, 0.18 * leafGrow);
  float dR = (length(qR / vec2(leafA, leafB)) - 1.0) * leafB;
  float dL = (length(qL / vec2(leafA, leafB)) - 1.0) * leafB;

  // Same growth front and start of the stem clips the leaves too; before they unfold they are hidden.
  float cutY = max(-0.7742 - s.y, s.y - (-0.8065 + p_grow * 1.613));
  float hide = (0.44 - p_grow) * 1.613;
  dR = max(max(dR, cutY), hide);
  dL = max(max(dL, cutY), hide);
  float dStem = max(min(min(stemD, dR), dL), cutY);
  vec3 stemCol = inked(mix(c0, c1, 0.12 + 0.38 * clamp((tc - 0.2) / 0.8, 0.0, 1.0)), dStem);
  float aStem = fillw(dStem, 0.38);

  // The online dot at the tip: a hot-core disc centred at p_center, sized by p_dotR.
  float vis = max(p_dotR, 0.0001);
  vec2 d = vec2(q.x, radial - p_center) * (0.84 / vis);
  float r = length(d);
  float dDot = r - 0.84;
  vec3 dotCol = inked(mix(c1, c0, smoothstep(0.0, 0.84, r)), dDot);
  float aDot = max(fillw(dDot, 0.9), EDGE * 0.5 * 0.55 * halo(max(dDot, 0.0), 0.18));

  vec3 col = mix(dotCol, mix(stemCol, dotCol, aDot), step(0.001, aStem));
  return vec4(col, max(aStem, aDot));
}`,
});
