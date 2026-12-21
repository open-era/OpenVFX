import { defineShape } from '../core/define.ts';

export const winterMoon = defineShape({
  name: 'steel-wolf-moon', about: 'A full moon with a bright limb and mottled lunar seas.',
  params: { tilt: 0, relief: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv * cos(p_tilt) + vec2(-uv.y,uv.x) * sin(p_tilt);
    float d = length(q) - 0.91;
    float sea = vnoise(q * 4.2 + 8.0) * 0.7 + vnoise(q * 11.0 + 2.7) * 0.3;
    float basin = smoothstep(0.49, 0.7, sea) * smoothstep(0.0, 0.16, -d);
    vec3 face = mix(c0, c1, 0.18 + 0.38 * (0.92 - q.y));
    face = mix(face, c2, basin * p_relief);
    face = mix(face, c0, 1.0 - smoothstep(0.0, 0.095, -d));
    return vec4(inked(face, d * 2.4), fillw(d, 0.12));
  }`,
});

export const steelWolf = defineShape({
  name: 'moonlit-steel-wolf', about: 'A wolf in profile with interlocking plates and a moving specular edge.',
  params: { front: 0, beam: 0.3, rim: 0.02, polish: 1, eye: 0, shade: 0.1, layer: 0 },
  glsl: `float flank(vec2 p, vec2 a, vec2 b) {
    vec2 v = normalize(b - a);
    return dot(p - a, vec2(-v.y, v.x));
  }
  float plate(vec2 p, vec2 a, vec2 b, vec2 c, vec2 e) {
    return max(max(flank(p,a,b),flank(p,b,c)),max(flank(p,c,e),flank(p,e,a)));
  }
  float tooth(vec2 p, vec2 a, vec2 b, vec2 c) {
    return max(max(flank(p,a,b),flank(p,b,c)),flank(p,c,a));
  }
  float paw(vec2 p) {
    return plate(p,vec2(-.055,-.029),vec2(-.043,.046),vec2(.059,.041),vec2(.103,-.029));
  }
  vec4 shape(vec2 uv) {
    vec2 q = uv;
    // Four feet with staggered hocks, two tucked into the far side of the silhouette.
    float rear = plate(q,vec2(-.46,-.22),vec2(-.32,-.09),vec2(-.15,-.35),vec2(-.24,-.37));
    rear = min(rear,plate(q,vec2(-.24,-.35),vec2(-.15,-.34),vec2(-.19,-.57),vec2(-.25,-.57)));
    rear = min(rear,paw(q-vec2(-.21,-.555)));
    rear = min(rear,plate(q,vec2(.36,-.19),vec2(.47,-.16),vec2(.56,-.554),vec2(.49,-.56)));
    rear = min(rear,paw(q-vec2(.535,-.555)));
    float foot = plate(q,vec2(.235,-.17),vec2(.381,-.24),vec2(.319,-.58),vec2(.241,-.58));
    foot = min(foot,paw(q-vec2(.284,-.579)));
    float hock = plate(q,vec2(-.56,-.382),vec2(-.408,-.154),vec2(-.297,-.24),vec2(-.476,-.406));
    hock = min(hock,plate(q,vec2(-.56,-.378),vec2(-.48,-.379),vec2(-.49,-.588),vec2(-.55,-.588)));
    hock = min(hock,paw(q-vec2(-.51,-.579)));
    float tail = plate(q,vec2(-.786,-.312),vec2(-.647,.014),vec2(-.441,.1),vec2(-.518,-.112));
    tail = min(tail,tooth(q,vec2(-.943,-.46),vec2(-.706,-.135),vec2(-.632,-.344)));
    tail = min(tail,tooth(q,vec2(-.874,-.292),vec2(-.649,.003),vec2(-.623,-.142)));
    tail = min(tail,tooth(q,vec2(-.807,-.437),vec2(-.712,-.201),vec2(-.609,-.233)));
    float trunk = plate(q,vec2(-.5,-.125),vec2(-.479,.119),vec2(.263,.171),vec2(.365,-.277));
    float haunch = plate(q,vec2(-.574,-.042),vec2(-.48,.119),vec2(-.213,.011),vec2(-.328,-.275));
    float chest = plate(q,vec2(.176,-.145),vec2(.214,.184),vec2(.53,.09),vec2(.385,-.32));
    float neck = plate(q,vec2(.092,.112),vec2(.329,.471),vec2(.647,.392),vec2(.488,-.086));
    neck = min(neck,tooth(q,vec2(-.09,.139),vec2(.309,.397),vec2(.262,.11)));
    neck = min(neck,tooth(q,vec2(.052,.268),vec2(.374,.49),vec2(.337,.21)));
    float ears = tooth(q,vec2(.328,.353),vec2(.253,.642),vec2(.515,.499));
    ears = min(ears,tooth(q,vec2(.425,.478),vec2(.456,.665),vec2(.597,.48)));
    float face = plate(q,vec2(.318,.399),vec2(.482,.566),vec2(.645,.528),vec2(.675,.299));
    face = min(face,tooth(q,vec2(.414,.338),vec2(.675,.33),vec2(.502,.137)));
    float nose = plate(q,vec2(.526,.538),vec2(.778,.74),vec2(.866,.644),vec2(.635,.417));
    nose = min(nose,plate(q,vec2(.744,.691),vec2(.775,.755),vec2(.856,.737),vec2(.866,.644)));
    float jaw = plate(q,vec2(.553,.333),vec2(.633,.404),vec2(.84,.505),vec2(.778,.398));
    float body = min(min(min(tail,trunk),min(haunch,chest)),min(min(foot,hock),min(neck,ears)));
    body = min(body,min(face,min(nose,jaw)));
    float d = min(body,rear);
    // Each bevel reflects a different slice of the same passing light source.
    float seam = min(abs(haunch),min(abs(chest),min(abs(face),abs(neck))));
    float ridge = tooth(q,vec2(-.482,.115),vec2(.239,.17),vec2(.054,.026));
    float cheek = tooth(q,vec2(.375,.421),vec2(.63,.473),vec2(.469,.225));
    float shoulder = tooth(q,vec2(.195,.144),vec2(.461,.096),vec2(.361,-.213));
    float thigh = tooth(q,vec2(-.539,-.025),vec2(-.465,.094),vec2(-.321,-.225));
    float facet = min(min(cheek,ridge),min(thigh,shoulder));
    float panels = fillw(facet, .075);
    float x = q.x + .42*q.y - p_front;
    float shine = 1.0 - smoothstep(.0,p_beam,abs(x + .074*panels));
    float wake = smoothstep(-.17,.15,x);
    float edge = max(p_rim, PIXEL * .86);
    float border = 1.0 - smoothstep(.0,edge*1.65,abs(body));
    float lip = 1.0 - smoothstep(.0,edge, min(seam,abs(facet)));
    float bounce = smoothstep(.04,.48,-q.y);
    float lit = (.055 + .41*wake + .9*shine + .28*bounce) * p_polish;
    vec3 hull = c0 * p_shade;
    vec3 metal = mix(hull,c1,clamp(lit * (.18 + .51*panels),0.0,1.0));
    vec3 reflection = max(c2, c1 * .88);
    metal = mix(metal,reflection,clamp(lit * max(border,lip*.78) + .47*shine*panels,0.0,1.0));
    float farRim = 1.0 - smoothstep(.0, edge, abs(rear));
    vec3 rearMetal = mix(hull*.65,c1, (.19 + .36*farRim) * bounce);
    if (p_layer > 0.5 && p_layer < 1.5) return vec4(inked(rearMetal, rear * 6.0), fillw(rear, .06));
    if (p_layer > 1.5 && p_layer < 2.5) {
      float eye = tooth(q,vec2(.521,.472),vec2(.617,.505),vec2(.577,.453));
      metal = mix(metal,c2,fillw(eye,.035)*p_eye);
      return vec4(inked(metal, body * 6.0), fillw(body, .06));
    }
    if (p_layer > 2.5) {
      return vec4(inked(metal, facet * 6.0), fillw(facet, .075));
    }
    metal = mix(rearMetal,metal,fillw(body,.055));
    float eye = tooth(q,vec2(.521,.472),vec2(.617,.505),vec2(.577,.453));
    metal = mix(metal,c2,fillw(eye,.035)*p_eye);
    return vec4(inked(metal,d*6.0),fillw(d,.06));
  }`,
});

export const steelGlint = defineShape({
  name: 'steel-wolf-glint', about: 'A small four-point reflection at a metal joint.', params: {},
  glsl: `vec4 shape(vec2 uv) {
    vec2 a = abs(uv);
    float d = max(a.x,a.y) + 4.8*min(a.x,a.y) - .89;
    return vec4(mix(c0,c1,smoothstep(.05,.76,length(uv))),max(fillw(d,.18),EDGE*.7*halo(length(uv),.52)));
  }`,
});

export const ridgeSnow = defineShape({
  name: 'steel-wolf-ridge', about: 'A wind-cut snow shelf with a bright upper lip.', params: {},
  glsl: `vec4 shape(vec2 uv) {
    float h = .23 - .03*uv.x - .04*sin(uv.x*8.0);
    float d = max(uv.y-h,abs(uv.x)-uv.y*.28-.81);
    d = max(d,-uv.y-.46+.33*abs(uv.x)+.06*sin(uv.x*15.0));
    vec3 col = mix(c0*.34,c1, smoothstep(-.34,.07,uv.y+.09*sin(uv.x*9.0)));
    return vec4(inked(mix(col,c2,smoothstep(h-.18,h,uv.y)),d*2.0),fillw(d,.13));
  }`,
});
