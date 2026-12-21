import { defineShape } from '../core/define.ts';

// Cross sections normal to the backbone. Behind the point of the knife, the two
// sides hinge outwards; the scaled skin curls back to a narrow outside lip.
export const butterflyFillet = defineShape({
  name: 'butterfly-fillet',
  about: 'Two tapered skin-on loins opening from the thick end, with nested curved bands of belly fat.',
  params: { face: 0, tip: 0, breadth: 0.43, gap: 0.06, ribs: 8, fat: 0.1, grain: 0, shine: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float x = uv.x;
    float t = clamp((x + 0.83) / 1.66, 0.0, 1.0);
    float y = uv.y - 0.045 * sin(3.7*t + p_grain) + 0.022*t;
    float side = sign(y);
    float a = abs(y);
    float open = smoothstep(0.0, 0.52, p_tip - x);
    float wide = p_breadth * (1.07 - 0.58*t*t - 0.19*t) * (1.0 + 0.05*side);
    float split = open * p_gap * (1.15 - 0.5*t);
    float h = wide * (0.66 + 0.34*open);
    float v = (a - split) / h;
    float endCap = max(-x - 0.70, x - 0.57);
    float rim = length(vec2(max(endCap,0.0) * (x < 0.0 ? 1.45 : 0.75), max(v - 0.43, (0.43-v)*open)*0.33)) - 0.19;
    float outer = max(rim, a - split - h);
    float d = max(outer, split - a - 0.03*(1.0-open));
    if (p_face < 0.5) {
      vec2 tile = vec2(x*9.0, a*11.0);
      tile.x += 0.5 * mod(floor(tile.y), 2.0);
      vec2 f = fract(tile) - 0.5;
      float arc = abs(f.y + 1.35*f.x*f.x - 0.24);
      float glint = fillw(arc-0.092,0.14) * (0.65+0.35*sin(9.0*x+7.0*v));
      vec3 skin = mix(c0,c1,0.10+0.36*smoothstep(0.0,0.95,v));
      skin = mix(skin,c2,0.54*glint + 0.4*fillw(abs(v-0.83)-0.065,0.07));
      skin *= 0.72 + 0.28*smoothstep(0.01,0.22,v);
      return vec4(inked(skin, d*1.9), fillw(d,0.28));
    }
    float face = max(max(outer+0.014, split-a+0.009), a-split-0.88*h*open);
    float bend = 0.24*v + 0.46*v*v - 0.22*sin(3.3*v);
    float grain = p_ribs*(0.76*t+0.24*t*t) - bend + 0.105*sin(15.0*t+p_grain+side+v) + 0.11*side;
    float across = fract(grain);
    float seam = abs(across-0.5);
    float width = p_fat * (0.56+0.72*v+0.32*sin(17.0*t+p_grain));
    float vein = fillw(seam-width,0.12);
    float fork = fillw(abs(across-0.50+0.6*(v-0.32))-0.047,0.08)*smoothstep(0.25,0.54,v);
    float belly = fillw(abs(v-0.81)-0.04,0.05);
    vec3 meat = mix(c0,c1,0.12+0.56*v+0.17*sin(6.283*across));
    meat *= 0.69 + 0.31*smoothstep(0.02,0.25,v);
    meat = mix(meat,c2,max(max(vein,fork),belly)*0.93);
    float gloss = fillw(abs(x-0.18*v-p_shine)-0.046,0.12);
    meat = mix(meat,c2,0.38*gloss);
    return vec4(inked(meat,face*3.9),fillw(face,0.13)*smoothstep(0.0,0.14,open));
  }`,
});

export const filletKnife = defineShape({
  name: 'fillet-knife',
  about: 'Pointed kitchen blade with a honed belly, bolster and riveted grip.',
  params: { gleam: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float x = uv.x;
    float y = uv.y;
    float t = clamp((x+0.24)/1.17,0.0,1.0);
    float edge = -0.19+0.34*t*t*t;
    float blade = max(max(-0.24-x,x-0.93),max(y-0.15,edge-y));
    float handle = length(vec2(max(abs(x+0.58)-0.21,0.0),y-0.025))-0.117;
    float collar = max(abs(x+0.27)-0.049,abs(y-0.01)-0.15);
    float d = min(blade,min(handle,collar));
    vec3 metal = mix(c0,c1,0.24+0.39*t);
    metal = mix(metal,c2,0.94*fillw(y-edge-0.053,0.08));
    metal = mix(metal,c2,0.66*fillw(abs(x+0.43*y-p_gleam)-0.062,0.12));
    float studs = length(vec2(abs(x+0.59)-0.14,y-0.03))-0.036;
    vec3 grip = mix(c0*0.44,c2,fillw(studs,0.06));
    vec3 col = mix(metal,grip,fillw(handle,0.15));
    col = mix(col,c2,fillw(collar,0.1));
    return vec4(inked(col,d*2.1),fillw(d,0.25));
  }`,
});
