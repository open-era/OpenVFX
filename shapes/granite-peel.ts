import { defineShape } from '../core/define.ts';

// All the skins meet at the same chipped shoulder. Sample the grain in the
// unbent face so the crystals travel with the flakes as the edges turn up.
export const graniteSkin = defineShape({
  name: 'granite-skin',
  about: 'A fractured granite face or one lifting skin with a fresh cleavage edge.',
  params: { level: 0, thickness: 0.1, lift: 0, cut: 0.78, grain: 26, salt: 1, sun: 0, breadth: 0.2, strength: 1 },
  glsl: `vec4 shape(vec2 uv) {
    float x = uv.x;
    float t = clamp((x + 0.76) / 1.48, 0.0, 1.0);
    float flex = t * t * (0.62 + 0.38*t);
    float split = p_lift * flex;
    float y = uv.y - split;
    float seam = 0.025 - abs(x + 0.13) * 0.19 - max(0.0, -x - 0.47) * 0.66;
    float chip = vnoise(vec2(13.0*x, p_salt)) - 0.5;
    seam += 0.072 * chip + 0.028 * (vnoise(vec2(39.0*x,p_salt)) - 0.5);
    float top = seam + p_level * (0.52 + 0.48 * smoothstep(-0.78,-0.25,x));
    float tooth = vnoise(vec2(y*21.0, p_salt + 4.0)) - 0.5;
    float bottom = top - p_thickness - 0.016 - 0.024 * chip;
    float right = p_cut + 0.047 * tooth;
    float left = -0.8 + 0.26 * p_level + 0.053 * tooth;
    if (p_level < 0.001) {
      bottom = -0.67 + 0.14 * abs(x - 0.11) + 0.046 * chip;
      bottom += 0.84 * max(0.0,abs(x)-0.5);
      right -= 0.39 * max(0.0,y+0.27);
      left += 0.25 * abs(y+0.31);
    } else {
      right -= 0.58 * (top - y) + 0.13 * p_lift;
      left += max(0.0,top - y) * 0.5;
    }
    float d = max(max(y-top,bottom-y),max(x-right,left-x));
    vec2 pt = vec2(x,y) + vec2(p_salt,2.7 * p_level);
    float mineral = vnoise(pt * p_grain * 0.56);
    float fleck = hash21(floor(pt*p_grain + mineral*1.9));
    float mica = smoothstep(0.65,0.9,fleck*0.72 + mineral*0.38);
    float face = step(-0.4 + 0.32*x + chip*0.08,y);
    float fault = abs(x + 0.22 + 0.45*y + tooth*0.07 + max(0.0, -y-0.32)*0.87);
    float light = 1.0 - smoothstep(0.0,p_breadth,abs(x - 0.26*uv.y - p_sun));
    float wake = 1.0 - smoothstep(p_sun-0.16,p_sun+0.1,x - 0.26*uv.y);
    float lip = 1.0 - smoothstep(0.012,0.035,top-y);
    float shade = 0.31 + 0.41 * face + 0.22 * mineral;
    if (p_level > 0.001) {
      shade = 0.78 + 0.17 * mineral;
      shade *= 0.48 + 0.52*smoothstep(0.012,0.04,y-bottom);
    } else {
      shade *= 0.43 + 0.57 * smoothstep(0.004,0.018,fault);
      shade *= 1.0 - 0.37 * step(0.42 + y*0.65 + tooth*0.065,x);
    }
    vec3 stone = mix(c0,c1,0.18+0.31*mineral+0.28*mica);
    stone *= shade * (0.5 + 0.5 * wake) * (0.59 + 0.48*fleck);
    stone = mix(stone,c2,0.44*mica*(0.28+0.72*wake) + 0.38*lip*wake);
    stone = mix(stone,c2,p_strength*light*(0.28+0.68*lip));
    return vec4(inked(stone,d*3.2),fillw(d,0.14));
  }`,
});

export const rakingSun = defineShape({
  name: 'granite-raking-sun',
  about: 'A slant of grazing light with a sharp glint across the raised edge.',
  params: { sun: 0, breadth: 0.2, crest: 0.25, strength: 1 },
  glsl: `vec4 shape(vec2 uv) {
    float x = uv.x - 0.26*uv.y - p_sun;
    float y = uv.y - p_crest;
    float taper = max(0.0,1.0-abs(uv.y-0.09)*1.26);
    float w = p_breadth * p_strength * taper;
    float beam = max(abs(x)-w*0.085,abs(uv.y-0.09)-0.77);
    float flare = min(abs(x)*0.1 + abs(y), abs(y)*0.12 + abs(x)) - 0.024*p_strength;
    float d = min(beam,flare);
    float haze = halo(abs(x),p_breadth) * taper;
    float a = max(fillw(d,0.035),haze*EDGE*0.56);
    vec3 ray = mix(c1,c0,smoothstep(0.16,0.84,taper));
    return vec4(mix(ray,c2,fillw(flare,0.04)),a*p_strength);
  }`,
});
