import { defineShape } from '../core/define.ts';

type ShovelMesh = {
  readonly kind: 'custom';
  readonly positions: readonly number[];
  readonly indices: readonly number[];
};

/** Closed shallow scoop backing snowScoop, anchored around the cutting-edge origin so size: show scales identically. */
export function buildScoopBackSolid(width: number): ShovelMesh {
  const halfW = width * 0.78;
  const zLo = 0.14;
  const zHi = 0.98;
  const fAway = 0.03;
  const bCenter = 0.11;
  const bRim = 0.22;
  const positions: number[] = [];
  const indices: number[] = [];
  const add = (x: number, y: number, z: number): number => {
    const id = positions.length / 3;
    positions.push(x, y, z);
    return id;
  };
  const xs = [-1, -0.55, 0, 0.55, 1];
  const fBot = xs.map(t => add(t * halfW, fAway, zLo));
  const fTop = xs.map(t => add(t * halfW * 0.92, fAway, zHi));
  const bBot = xs.map(t => add(t * halfW, bCenter + (bRim - bCenter) * t * t, zLo));
  const bTop = xs.map(t => add(t * halfW * 0.92, bCenter + (bRim - bCenter) * t * t, zHi));

  for (let i = 0; i < xs.length - 1; i += 1) {
    indices.push(fBot[i]!, fBot[i + 1]!, fTop[i + 1]!, fBot[i]!, fTop[i + 1]!, fTop[i]!);
    indices.push(bBot[i]!, bTop[i + 1]!, bBot[i + 1]!, bBot[i]!, bTop[i]!, bTop[i + 1]!);
    indices.push(fBot[i]!, bBot[i + 1]!, fBot[i + 1]!, fBot[i]!, bBot[i]!, bBot[i + 1]!);
    indices.push(fTop[i]!, fTop[i + 1]!, bTop[i + 1]!, fTop[i]!, bTop[i + 1]!, bTop[i]!);
  }
  const last = xs.length - 1;
  indices.push(fBot[0]!, fTop[0]!, bTop[0]!, fBot[0]!, bTop[0]!, bBot[0]!);
  indices.push(fBot[last]!, bTop[last]!, fTop[last]!, fBot[last]!, bBot[last]!, bTop[last]!);
  return { kind: 'custom', positions, indices };
}

/** Slim handle shaft backing spadeGrip, anchored around the cutting-edge origin. */
export function buildScoopShaftSolid(): ShovelMesh {
  const hw = 0.048;
  const zLo = 1.24;
  const zHi = 2.28;
  const fAway = 0.03;
  const bAway = 0.13;
  const positions = [
    -hw, fAway, zLo, hw, fAway, zLo, hw, fAway, zHi, -hw, fAway, zHi,
    -hw, bAway, zLo, hw, bAway, zLo, hw, bAway, zHi, -hw, bAway, zHi,
  ];
  const indices = [
    0, 1, 2, 0, 2, 3,
    4, 6, 5, 4, 7, 6,
    0, 5, 1, 0, 4, 5,
    3, 2, 6, 3, 6, 7,
    0, 3, 7, 0, 7, 4,
    1, 6, 2, 1, 5, 6,
  ];
  return { kind: 'custom', positions, indices };
}

export const snowScoop = defineShape({
  name: 'snow-scoop',
  about: 'Flared snow shovel with a folded cutting lip, pressed channels and a riveted socket.',
  params: { grain: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y;
  float x = abs(uv.x);
  float side = x - (0.855 - 0.074*y);
  float d = max(max(side, -0.88-y), max(y-0.85, side+0.72*(y-0.59)));
  float rib = abs(abs(fract(uv.x*2.55+0.5)-0.5)-0.04)/2.55;
  float pressed = max(rib-0.021, max(-0.63-y, y-0.55+0.34*x));
  float wear = hash21(vec2(floor(uv.x*126.0), p_grain));
  vec3 rgb = mix(c1, c0, 0.12+0.23*(uv.x+0.7)+0.08*wear) * (0.58+0.26*x);
  rgb = mix(rgb, c1, 0.8*fillw(pressed,0.08));
  rgb = mix(rgb, c2, 0.55*fillw(pressed+0.012,0.05));
  float rail = max(-side-0.092, -y-0.765);
  rgb = mix(rgb, c1, fillw(rail,0.1));
  rgb = mix(rgb, c2, fillw(abs(side+0.067)-0.014,0.05));
  rgb = mix(rgb, c1, fillw(y+0.695,0.13));
  rgb = mix(rgb, mix(c0,c2,0.55+0.38*wear), fillw(abs(y+0.783)-0.049,0.1));
  float socket = max(x-0.11-0.095*(0.85-y), 0.46-y+0.72*x);
  rgb = mix(rgb, mix(c1,c0,0.72-3.5*x), fillw(socket,0.23));
  float bolt = min(length(vec2(x-0.67,y+0.774)),length(vec2(x,y-0.67)));
  rgb = mix(rgb,c1,fillw(bolt-0.034,0.07));
  rgb = mix(rgb,c2,fillw(bolt-0.017,0.04));
  return vec4(inked(rgb,d*1.6),fillw(d,0.32));
}`,
});

export const spadeGrip = defineShape({
  name: 'spade-grip',
  about: 'Striped ferrule, varnished shaft and open D handle.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float y = uv.y;
  float rod = max(x-0.15, abs(y+0.33)-0.64);
  float fork = max(abs(x-(y-0.22)*1.26)-0.118,abs(y-0.54)-0.29);
  float cap = max(x-0.865,abs(y-0.81)-0.102);
  float neck = max(x-0.211,abs(y-0.235)-0.108);
  float d = min(min(rod,neck),min(fork,cap));
  vec3 rgb = mix(c1,c0,0.85*fillw(uv.x-0.045,0.12));
  rgb = mix(rgb,c2,0.75*fillw(abs(uv.x+0.075)-0.018,0.035));
  if(y>0.13) {
    rgb = mix(c1,c0,0.55*fillw(-d-0.082,0.1));
    rgb = mix(rgb,c2,fillw(abs(y-0.2)-0.024,0.06));
    if(y>0.72) rgb = mix(c0,c2,0.62*fillw(abs(y-0.86)-0.02,0.05));
  }
  return vec4(inked(rgb,d*1.6),fillw(d,0.17));
}`,
});

export const shovelRime = defineShape({
  name: 'shovel-rime',
  about: 'A granular ice skin cleaved into interlocking plates by a running fracture front.',
  params: { grain: 1, split: 0, front: 0, cut: -1, cells: 4 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv*vec2(1.0,0.74);
  vec2 seed = vec2(p_grain,3.25);
  float dust = hash21(floor(q*63.0)+seed);
  float grit = vnoise(q*15.0+seed)-0.5;
  float side = abs(uv.x)+0.065*uv.y-0.862;
  float edge = max(side, max(abs(uv.y)-0.855,side+0.6*(uv.y-0.52)));
  edge += 0.112*grit + 0.042*(dust-0.5);
  vec2 tile = q*p_cells*0.6 + seed;
  float nearest = 9.0;
  float second = 9.0;
  vec2 local = vec2(0.0);
  vec2 cell = floor(tile);
  for (int j=-1; j<=1; ++j) {
    for (int i=-1; i<=1; ++i) {
      vec2 id = cell+vec2(float(i),float(j));
      vec2 delta = tile-id-0.18-0.64*vec2(hash21(id),hash21(id+13.3));
      float dist = dot(delta,delta);
      if (dist<nearest) {
        second = nearest;
        nearest = dist;
        local = delta;
      } else { second = min(second,dist); }
    }
  }
  float seam = (sqrt(second)-sqrt(nearest))/(1.2*p_cells);
  float wave = length(q-vec2(-0.18,0.29))+0.18*grit;
  float crack = 1.0-smoothstep(p_front-0.1,p_front+0.03,wave);
  float gap = mix(-0.12,p_split,crack)-seam;
  float d = max(max(edge,gap),p_cut-uv.y);
  float facet = clamp(0.65-0.4*local.x+0.5*local.y+0.26*grit,0.0,1.0);
  vec3 ice = mix(c1,c0,facet);
  float stripe = abs(fract(uv.x-0.5*uv.y+0.17)-0.5);
  ice = mix(ice,c2,0.27*fillw(stripe-0.096,0.08)+0.48*step(0.92,dust));
  ice = mix(ice,c2,0.91*fillw(-max(edge,gap)-0.032,0.055));
  ice = mix(ice,c1,0.72*fillw(uv.y-p_cut-0.06,0.06));
  return vec4(inked(ice,d*3.8),fillw(d,0.085));
}`,
});
