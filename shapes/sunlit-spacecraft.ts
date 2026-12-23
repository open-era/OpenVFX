import { defineShape } from '../core/define.ts';

// Fold across the fuselage so the swept wings, engine pods and stabilisers
// have exactly the same cutouts in the projection as on the ship.
export const shuttleCast = defineShape({
  name: 'shuttle-cast',
  about: 'A delta shuttle seen from above or its uninterrupted projected silhouette.',
  params: { span: 1, shade: 0, softness: 0.04, gleam: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float x = uv.x;
    float y = abs(uv.y) / p_span;
    float hull = max(max(-0.64-x,x-0.88),y-min(0.19,0.31*(0.94-x)));
    float wing = max(max(y-0.68,0.105-y),max(x+1.35*y-0.54,-x-0.35-0.41*y));
    float tip = max(abs(y-0.686)-0.046,abs(x+0.533)-0.184);
    float pod = max(abs(y-0.265)-0.091,abs(x+0.39)-0.405+max(0.0,x+0.14)*0.38);
    float jet = max(abs(y-0.265)-0.067,abs(x+0.814)-0.066);
    float d = min(min(hull,wing),min(tip,min(pod,jet)));
    if (p_shade > 0.5) {
      float a = 1.0-smoothstep(-p_softness,p_softness,d);
      return vec4(mix(c0,c1,0.18+0.48*smoothstep(-0.14,0.02,d))*0.19, EDGE > 0.2 ? a : fill(d));
    }
    float lightSide = step(0.0,uv.y);
    vec3 plate = mix(c1,c0,0.25+0.46*lightSide);
    float stripe = abs(x+1.35*y-0.405)-0.048;
    plate = mix(plate,c2,fillw(min(stripe,tip),0.1));
    float motor = min(pod,jet);
    plate = mix(plate,mix(c1,c2,0.69*step(0.265,y)+0.21),fillw(motor,0.18));
    plate = mix(plate,c1,fillw(max(abs(x+0.58)-0.042,pod),0.12));
    plate = mix(plate,c2,fillw(jet,0.08));
    vec3 shell = mix(c0,c2,0.35+0.55*lightSide);
    shell = mix(shell,c1,fillw(max(abs(x+0.33)-0.18,y-0.057),0.11));
    float glass = length(vec2((x-0.278)*0.54,y))-0.112;
    shell = mix(shell,mix(c1,c0,0.42*lightSide),fillw(glass,0.12));
    shell = mix(shell,c2,fillw(abs(glass+0.036)-0.012,0.05)*lightSide);
    plate = mix(plate,shell,fillw(hull,0.24));
    float shine = halo(abs(x-uv.y*0.46-p_gleam),0.095);
    return vec4(inked(mix(plate,c2,0.87*shine),d),fillw(d,0.33));
  }`,
});

export const sunwash = defineShape({
  name: 'shuttle-sunwash',
  about: 'An oblique patch of sunlight with broken shafts and a wide soft perimeter.',
  params: { rays: 5, drift: 0, falloff: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
    float r = length(uv);
    vec2 beam = uv-vec2(-0.59,0.75);
    float across = dot(beam,vec2(0.80,0.60));
    float reach = dot(beam,vec2(0.60,-0.80));
    float angle = across/max(0.18,reach+0.16)+p_drift;
    float bar = 0.5+0.5*cos(angle*p_rays*3.8);
    float shaft = smoothstep(0.54,0.97,bar);
    float sun = clamp(1.16-0.53*reach+0.15*shaft,0.0,1.0);
    float edge = max(r-0.89+0.043*sin(angle*11.0)-0.035*shaft,
                     (abs(across)-0.17-0.93*reach)*0.71);
    vec3 sand = mix(c1,c0,0.18+0.75*sun);
    sand = mix(sand,c2,sun*sun*0.69+0.28*shaft*sun);
    if (EDGE <= 0.2) return vec4(mix(sand,c0,0.25*smoothstep(-0.08,0.0,edge)),fill(edge));
    return vec4(sand,1.0-smoothstep(-p_falloff,0.06,edge));
  }`,
});

export const sunStar = defineShape({
  name: 'shuttle-sun-star',
  about: 'A bright solar disc with alternating long and short points.',
  params: { rays: 6, flare: 1 },
  glsl: `vec4 shape(vec2 uv) {
    float r = length(uv);
    float wave = 0.5+0.5*cos(atan(uv.y,uv.x+0.00001)*p_rays);
    float d = r-0.36-p_flare*(0.5*pow(wave,9.0)+0.19*pow(abs(1.0-wave),6.0));
    vec3 col = mix(c1,c0,1.0-smoothstep(0.26,0.44,r));
    float a = fillw(d,0.28);
    if (EDGE > 0.2) a = max(a,0.72*halo(max(0.0,r-0.28),0.38));
    return vec4(inked(col,d),a);
  }`,
});
