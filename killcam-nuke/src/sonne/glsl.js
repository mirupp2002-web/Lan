// Gemeinsamer Shader-Code: Rauschen, Himmel, Dunst, Beleuchtung
import * as THREE from 'three';
export const U = { // von allen Materialien geteilte Uniforms
  uT: { value: 0 }, uSun: { value: new THREE.Vector3(0, .1, 1).normalize() }, uSunCol: { value: new THREE.Color(1, .50, .20).multiplyScalar(5.2) },
  uShMap: { value: null }, uShMat: { value: new THREE.Matrix4() }, uShJit: { value: new THREE.Vector2() },
  uP1: { value: new THREE.Vector3(0, 0, -99) }, uP2: { value: new THREE.Vector3(0, 0, -99) }, uPR: { value: .3 }, uTint: { value: new THREE.Color(1, 1, 1) },
};
export const NOISE = `
float h11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float vn3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
const mat2 RM=mat2(.8,.6,-.6,.8);
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vn(p); p=RM*p*2.03+7.1; a*=.5; } return s; }
float fbm3(vec2 p){ float a=.5,s=0.; for(int i=0;i<3;i++){ s+=a*vn(p); p=RM*p*2.03+7.1; a*=.5; } return s; }`;
export const SKY = `
uniform vec3 uSun; uniform vec3 uSunCol; uniform float uT;
vec3 hazeCol(vec3 d){ float s=max(dot(normalize(vec3(d.x,0.,d.z)+1e-5),normalize(vec3(uSun.x,0.,uSun.z))),-1.); float w=pow(s*.5+.5,2.5);
  return mix(vec3(.40,.30,.42), vec3(.92,.45,.20), w) + vec3(1.4,.62,.20)*pow(max(dot(d,uSun),0.),14.)*.40; }
vec3 skyBase(vec3 d){ float y=max(d.y,0.); vec3 hz=hazeCol(normalize(vec3(d.x,min(d.y,.12)*.5,d.z)));
  float s=dot(normalize(vec3(d.x,0.,d.z)+1e-5),normalize(vec3(uSun.x,0.,uSun.z)))*.5+.5;
  vec3 mid=mix(vec3(.42,.30,.48),vec3(.74,.42,.36),s), zen=mix(vec3(.12,.17,.36),vec3(.16,.23,.43),s);
  vec3 c=mix(hz,mid,smoothstep(.0,.20,y)); c=mix(c,zen,smoothstep(.10,.62,y)); return c; }
vec3 sky(vec3 d, float detail){ vec3 c=skyBase(d); float m=max(dot(d,uSun),0.);
  c+=vec3(1.5,.62,.18)*pow(m,60.)*1.0 + vec3(1.6,.80,.30)*pow(m,900.)*1.8;
  if(d.y>.004){ // Wolken auf einer Ebene, zur Sonne hin beleuchtet
    vec2 p=d.xz/(d.y+.10); vec2 q=p*vec2(.42,.85)+vec2(uT*.010,3.+uT*.004);
    float n=detail>.5?fbm(q*1.6+fbm3(q*1.1)*1.1):fbm3(q*1.6);
    float dn=smoothstep(.43,.66,n); vec2 ls=normalize(uSun.xz)*.18; float n2=detail>.5?fbm3(q*1.6+ls*1.6+.55):n; float lit=clamp((n-n2)*2.2+.62,0.,1.);
    vec3 hot=mix(vec3(.95,.52,.50),vec3(2.1,1.02,.46),pow(m,2.)), dark=mix(vec3(.30,.23,.38),vec3(.50,.25,.27),pow(m,2.));
    vec3 cc=mix(dark,hot,lit)*(1.+pow(m,24.)*1.3); float fade=smoothstep(.004,.10,d.y)*(1.-.5*smoothstep(.5,.95,d.y)); c=mix(c,cc,dn*.86*fade);
    float ci=smoothstep(.5,.85,fbm3(p*vec2(.35,2.2)+vec2(9.,uT*.006))); c+=mix(vec3(.30,.18,.22),vec3(.85,.42,.2),m*m)*ci*.35*fade; }
  float disc=smoothstep(.99968,.99982,dot(d,uSun)); c=mix(c,vec3(30.,15.,5.5),disc); return c; }`;
export const LIGHT = `
vec3 ambient(vec3 n){ vec3 s=normalize(vec3(uSun.x,0.,uSun.z)); float w=dot(n,s)*.5+.5;
  return mix(vec3(.13,.10,.07),vec3(.30,.31,.46),n.y*.5+.5)+vec3(.62,.30,.14)*w*w*.75; }`;
export const SHADOW = `
uniform sampler2D uShMap; uniform mat4 uShMat; uniform vec2 uShJit;
float sunVis(vec3 p){ vec4 q=uShMat*vec4(p,1.); vec3 c=q.xyz*.5+.5; if(any(lessThan(c.xy,vec2(.002)))||any(greaterThan(c.xy,vec2(.998)))||c.z>1.) return 1.; return texture2D(uShMap,c.xy+uShJit).r<c.z-.0012?0.:1.; }`;
export const shared = (...names) => Object.fromEntries(names.map(n => [n, U[n]]));
