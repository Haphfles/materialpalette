// studio.js: the light, soft shadows, contact shadows and seamless backdrop shared by the palette and the prop maker.
//
//   const studio = createStudio(canvas);
//   studio.apply({ light: 'day', bg: '#c8c2b8', exp: 1, contact: 1, tint: .7, angle: 0, front: true });
//   studio.dress(material);                       // adds contact shadows to a material
//   studio.contacts(put => put(x, z, cos, sin, halfX, halfZ, bottom, top, cornerRadius, strength, id, isBall));
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { MaterialEngine, byId } from './engine.js';
// Tone curve: colours stay true to their hex up to the highlights, which roll off softly. The stock neutral curve makes dark, soft colours too vivid.
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `vec3 CustomToneMapping( vec3 color ) { color *= toneMappingExposure; float x = min( color.r, min( color.g, color.b ) ); color -= .3 * ( x < .08 ? x - 6.25 * x * x : .04 ); float p = max( color.r, max( color.g, color.b ) ); if ( p > .74 ) { float d = .26, n = 1. - d * d / ( p + d - .74 ); color *= n / p; color = mix( color, vec3( n ), 1. - 1. / ( .15 * ( p - n ) + 1. ) ); } return color; }`);
const still = matchMedia('(prefers-reduced-motion:reduce)').matches, clamp = THREE.MathUtils.clamp;

/* ---------- Shadows ----------
   Sun: contact-hardening, sharp where things touch and softer with distance. Size of the light comes from shadow.radius. */
{ const c = THREE.ShaderChunk, k = 'shadowmap_pars_fragment', a = c[k].indexOf('#if defined( SHADOWMAP_TYPE_PCF )'), b = c[k].indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )');
  if (a > 0 && b > a) c[k] = c[k].slice(0, a) + `#if defined( SHADOWMAP_TYPE_PCF )
    vec3 sx = dFdx( shadowCoord.xyz ), sy = dFdy( shadowCoord.xyz ); float det = sx.x * sy.y - sx.y * sy.x;
    vec2 gr = abs( det ) > 1e-12 ? vec2( sy.y * sx.z - sx.y * sy.z, sx.x * sy.z - sy.x * sx.z ) / det : vec2( 0. ); gr = clamp( gr, -1.2, 1.2 );
    float an = 6.2831853 * fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( .06711056, .00583715 ) ) ) ), tx = 1. / shadowMapSize.x, sr = shadowRadius * .15, bs = 0., bn = 0.;
    for ( int i = 0; i < 26; i ++ ) { float q = float( i ) + .5, t = q * 2.39996 + an; vec2 o = vec2( cos( t ), sin( t ) ) * ( i < 5 ? q * tx * .5 : ( q - 4. ) / 22. * sr ); float z = unpackRGBAToDepth( texture2D( shadowMap, shadowCoord.xy + o ) ); if ( z < shadowCoord.z + dot( gr, o ) - .0004 ) { bs += z; bn += 1.; } }
    { float pw = bn < .5 ? tx * 1.6 : clamp( ( shadowCoord.z - bs / bn ) * 2.56 * shadowRadius, tx * 1.6, sr ); shadow = 0.;
      for ( int i = 0; i < 32; i ++ ) { float q = float( i ) + .5, t = q * 2.39996 + an; vec2 o = vec2( cos( t ), sin( t ) ) * sqrt( q / 32. ) * pw; shadow += step( shadowCoord.z + dot( gr, o ) - .0003, unpackRGBAToDepth( texture2D( shadowMap, shadowCoord.xy + o ) ) ); } shadow = mix( 1., shadow / 32., smoothstep( 0., 5.5, bn ) ); }
  ` + c[k].slice(b); }
// Projected light: patterns thrown by the main light, as a gobo or a water tray would in the shop.
// 1 leaves, 2 low window, 3 round skylight, 4 rippling water. uG is (pattern, strength, time).
{ const c = THREE.ShaderChunk, k = 'shadowmap_pars_fragment'; c[k] = `uniform vec3 uG;
float gH(vec2 p){p=fract(p*vec2(.1031,.1030)+7.13);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float gN(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(gH(i),gH(i+vec2(1,0)),f.x),mix(gH(i+vec2(0,1)),gH(i+1.),f.x),f.y);}
float gobo(vec2 uv){vec2 p=(uv-.5)*8.4;float t=uG.z,g=1.;if(uG.x<.5)return 1.;
 if(uG.x<1.5){vec2 q=p+.05*vec2(sin(t*.7+p.y),cos(t*.55+p.x));float a=gN(q*1.5+3.),b=gN(q*4.2+9.+.06*t),c=gN(q*8.5+1.);g=mix(.45,1.12,smoothstep(.34,.64,a*.46+b*.3+c*.24));}
 else if(uG.x<2.5){float a=.32,x=p.x*cos(a)-p.y*sin(a),y=p.x*sin(a)+p.y*cos(a);float bx=smoothstep(.5,.4,abs(fract(x*.52+.12)-.5)),by=smoothstep(.5,.38,abs(fract(y*.36+.3)-.5));g=mix(.5,1.14,bx*by);g*=mix(.86,1.06,gN(p*1.3));}
 else if(uG.x<3.5){float d=length(p*vec2(1.,.94)-vec2(.05,.05));g=mix(.34,1.16,smoothstep(2.55,1.5,d));}
 else{vec2 q=p*1.25;q+=.32*vec2(gN(q*1.1+t*.22),gN(q*1.1+20.-t*.19));float w=0.;for(int i=0;i<3;i++){float f=float(i);vec2 o=q*(1.+f*.55)+vec2(f*7.3+t*.17*(f-1.),f*3.1+t*.13);float n=gN(o*1.5)*.65+gN(o*3.1+4.)*.35;w+=pow(max(0.,1.-abs(n-.5)*(6.5-f)),3.)*(1.-f*.22);}g=.62+w*.95;}
 return mix(1.,g,uG.y);}
` + c[k]; const n = 'return mix( 1.0, shadow, shadowIntensity );'; if (!c[k].includes(n)) c[k] = c[k].replace(/return shadow;/, 'return shadow * gobo( shadowCoord.xy );'); else c[k] = c[k].replace(n, 'return mix( 1.0, shadow, shadowIntensity ) * gobo( shadowCoord.xy );'); }
// Contact: each sample darkens whatever sits next to or under it, worked out from its shape rather than from the screen.
const CMAX = 48;
const makeCU = () => { const CU = { uG: { value: new THREE.Vector3() }, cN: { value: 0 }, cK: { value: 1 }, cA: { value: [] }, cB: { value: [] }, cC: { value: [] } }; for (const k of ['cA', 'cB', 'cC']) CU[k].value = Array.from({ length: CMAX }, () => new THREE.Vector4()); return CU; };
const CONTACT = `uniform int cN;uniform float cK;
#ifdef PARTS
varying float cSelf;
#else
uniform float cSelf;
#endif
uniform vec4 cA[${CMAX}],cB[${CMAX}],cC[${CMAX}];varying vec3 vCW,vCN;
float contact(vec3 p,vec3 n){float a=1.;for(int i=0;i<${CMAX};i++){if(i>=cN)break;vec4 A=cA[i],B=cB[i],C=cC[i];if(abs(C.z-cSelf)<.5)continue;vec2 e=p.xz-A.xy;float o=0.;
 if(C.w>.5){vec3 c=vec3(A.x,B.z+B.x,A.y)-p;float l=length(c);o=max(0.,dot(n,c/l))*min(1.,B.x*B.x/(l*l))+.35*exp(-max(0.,l-B.x)/.03);}
 else{vec2 l=vec2(e.x*A.z-e.y*A.w,e.x*A.w+e.y*A.z),q=abs(l)-B.xy+C.x;float d=length(max(q,0.))+min(max(q.x,q.y),0.)-C.x,H=B.w-p.y;if(H>.002){float g=max(0.,B.z-p.y),dd=max(d,0.),h=sqrt(dd*dd+H*H),up=smoothstep(.2,.7,n.y),hh=min(H,.45),so=.02+g*.9;
  float wall=(.55*(1.-dd/sqrt(dd*dd+hh*hh))+.34*exp(-dd/.016))*exp(-g*9.),over=p.y<B.z+.05?.62*exp(-g*3.5)*smoothstep(so,-so,d):0.;if(d<0.&&p.y>B.z+.05)wall=0.;
  float T=B.w-max(B.z,p.y),s=max(0.,dot(n.xz,-normalize(e+1e-5)))*.5*T/sqrt(dd*dd+T*T+g*g+1e-6)*exp(-g/(T+.03))*exp(-dd*1.4);o=mix(s,max(wall,over),up);}}
 a*=1.-clamp(o*C.y,0.,.92);}
 a*=1.-.42*(1.-smoothstep(.2,.7,n.y))*exp(-max(0.,p.y)/.07);return mix(1.,max(a,.12),cK);}`;

// exp sets how bright a mid-grey sample reads; soft is the size of the light source, so how blurred far shadows get.
export const LIGHTS = {
  day: { label: 'Daylight', exp: 1.22, soft: .13, sun: ['#fff3e2', 2.9, [-5.4, 4.7, -2.6]], sky: '#7d848c', ground: '#4b4844', boxes: [['#eef4ff', 7, [-7, 3, -3], [.2, 4.5, 5]], ['#ffffff', 1.9, [4.6, 7.2, 1], [3.4, .2, 6]]], env: .5, pool: .2 },
  studio: { label: 'Studio', exp: 1.12, soft: .3, sun: ['#ffffff', 2.1, [-3.4, 5.6, -2.2]], sky: '#77777a', ground: '#4c4c4c', boxes: [['#ffffff', 5, [-4, 7.5, -2], [4, .2, 4]], ['#ffffff', 3, [7, 3, -2], [.2, 4, 2]]], env: .6, pool: .16 },
  // Season lighting for the shop. gobo: projected pattern. points: warm or cool glow near the materials [colour, power, x, height, z]. poolC: what the board falls off to.
  overcast: { label: 'Warm welcome', exp: 1.1, soft: .22, sun: ['#fff0da', 2.5, [-4.6, 5.4, -2.6]], sky: '#857d6e', ground: '#6a5a45', boxes: [['#fff4e4', 3.6, [-6.6, 6, -4], [.2, 5, 6]], ['#ffffff', 1.4, [5.5, 7.6, 2], [3, .2, 4]], ['#ffd09a', 4, [7, 2.4, 2], [.2, 1.6, 4]]], env: .6, pool: .24, poolC: '#a98f68', points: [['#ffbd7d', .7, 2.7, .8, 1.4], ['#ffc68e', .4, -2.8, .8, 1.6]] },
  spring: { label: 'Leafy skylight', exp: .96, soft: .15, sun: ['#fbfff0', 2.9, [-4, 6.2, -2.8]], sky: '#7f8f80', ground: '#5f6b4c', boxes: [['#eef8ff', 4, [-6.4, 6.4, -4], [.2, 4, 5]], ['#f0fbe6', 1.3, [7, 3, 0], [.2, 5, 6]]], env: .56, pool: .14, gobo: [1, .62] },
  summer: { label: 'Golden hour', exp: 1, soft: .13, sun: ['#ffd8a6', 3.6, [-6.2, 3.8, -1.7]], sky: '#7a6250', ground: '#5b4334', boxes: [['#ffc98c', 7, [-7, 1.8, 0], [.2, 2.6, 7]], ['#ffe6cb', 2, [5.5, 7.4, 2], [3, .2, 4]], ['#ffc2a0', 1.2, [7, 2, -3], [.2, 3, 4]]], env: .62, pool: .3, poolC: '#a8603a', gobo: [2, .66], points: [['#ffb473', .55, 2.8, .7, -1.2], ['#ffc58c', .4, -2.7, .7, 1.5]] },
  autumn: { label: 'Skylight and shelf glow', exp: 1.02, soft: .16, sun: ['#fff0d8', 2.9, [-3.6, 6.4, -2.6]], sky: '#45443f', ground: '#33261c', boxes: [['#ffc27c', 9, [-7, 1.2, -2], [.2, .18, 8]], ['#ffc27c', 9, [-7, 2.4, -2], [.2, .18, 8]], ['#ffc27c', 9, [7, 1.8, -2], [.2, .18, 8]], ['#fff0d6', 3, [-5.4, 7.6, -4], [2, .2, 3]], ['#ffe9cc', 1.3, [1, 7.7, 1], [7, .15, 7]]], env: .62, pool: .4, poolC: '#5a3a26', gobo: [3, .85], points: [['#ffad5e', 1.1, -2.8, .55, .9], ['#ffad5e', .95, 2.9, .55, -.6]] },
  winter: { label: 'Snow light', exp: 1.08, soft: .26, sun: ['#fff6ea', 2.7, [-4.8, 4.9, -2.8]], sky: '#8d99a3', ground: '#a9b2b5', boxes: [['#eef5ff', 3.4, [-6.4, 6, -4], [.2, 5, 6]], ['#ffffff', 1.5, [3, 7.6, 1], [5, .2, 5]], ['#ffc27a', 6, [7, 1.6, 1.5], [.2, .9, 2.4]]], env: .62, pool: .1, snow: true, moves: true, points: [['#ffb670', .5, 2.9, .6, 1.3]] },
  evening: { label: 'Evening', exp: 1.45, soft: .1, sun: ['#ffe2c2', 3.1, [-6, 3.5, -1.4]], sky: '#3f3c40', ground: '#2a2422', boxes: [['#ffdcb8', 10, [-7, 2, -1], [.2, 2, 3]], ['#ffeeda', 6, [3, 7, -3], [1.6, .2, 1.6]], ['#8fa3d0', 2.6, [7, 3, -3], [.2, 5, 3]]], env: .55, pool: .32 },
};

// Snow for the winter board: soft drifts, a powdery grain, a low bank pushed up around each sample, and a few glints.
const SNOW = `float snowH(vec2 p,float fw){float h=gN(p*.8+3.)*.17+gN(p*2.1+5.)*.05+gN(p*6.+1.)*.009*(1.-smoothstep(.2,.7,fw*6.))+gN(p*24.)*.0032*(1.-smoothstep(.2,.7,fw*24.))+gN(p*66.+9.)*.0016*(1.-smoothstep(.2,.7,fw*66.));
 for(int i=0;i<${CMAX};i++){if(i>=cN)break;vec4 A=cA[i],B=cB[i];if(B.z>.04)continue;vec2 e=p-A.xy,l=vec2(e.x*A.z-e.y*A.w,e.x*A.w+e.y*A.z),q=abs(l)-B.xy;float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.03,k=(d-.045)/.06;h+=.03*exp(-k*k)*(.35+1.1*gN(p*4.+2.));}return h;}
float snowLight(vec2 p){float fw=length(fwidth(p)),e=max(.005,fw),h=snowH(p,fw);vec3 n=normalize(vec3(h-snowH(p+vec2(e,0.),fw),e,h-snowH(p+vec2(0.,e),fw)));float s=.955+.46*(dot(n,snow.xyz)/snow.y-1.);
 vec2 c=floor(p*58.),f=fract(p*58.)-.5;float r=gH(c+.5);s=clamp(s,.5,.985)+step(.988,r)*smoothstep(.4,.05,length(f))*(.5+.5*sin(uG.z*1.3+r*4000.))*.4*(1.-smoothstep(.3,.9,fw*58.));return s;}
`;

export function createStudio(canvas) {
  const CU = makeCU(), extra = []; let state = { bg: '#c9c8c5', light: 'day', tint: .7 };
  // Give a material contact shadows. With parts, each vertex carries its own part number, so one mesh can hold many parts.
  function contactHook(self, parts) { return sh => { Object.assign(sh.uniforms, CU, parts ? {} : { cSelf: self });
    const def = parts ? '#define PARTS\n' : '';
    sh.vertexShader = def + (parts ? 'attribute float part;varying float cSelf;\n' : '') + 'varying vec3 vCW,vCN;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvCW=(modelMatrix*vec4(transformed,1.)).xyz;vCN=normalize(mat3(modelMatrix)*objectNormal);' + (parts ? 'cSelf=part;' : ''));
    sh.fragmentShader = def + sh.fragmentShader.replace('#include <common>', '#include <common>\n' + CONTACT).replace('#include <opaque_fragment>', 'float cAO=contact(vCW,normalize(gl_FrontFacing?vCN:-vCN));vec3 cT=diffuseColor.rgb+.04;outgoingLight*=pow(vec3(cAO),clamp(1.-.3*(cT/dot(cT,vec3(.3333))-1.),.6,1.4));\n#include <opaque_fragment>'); }; }
const R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
R.toneMapping = THREE.CustomToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.setPixelRatio(Math.min(devicePixelRatio, 2));
const engine = new MaterialEngine(R), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, .1, 80);
const ctl = new OrbitControls(cam, canvas); ctl.enableDamping = !still; ctl.dampingFactor = .12; ctl.maxPolarAngle = 1.5; ctl.minDistance = 1; ctl.maxDistance = 26; ctl.screenSpacePanning = false;
const sun = new THREE.DirectionalLight(0xffffff, 2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .012;
for (const l of [sun]) { Object.assign(l.shadow.camera, { left: -4.2, right: 4.2, top: 4.2, bottom: -4.2, near: .5, far: 22 }); scene.add(l, l.target); }
// The board: exact backdrop colour, darkened by shadow, contact and a soft fall-off away from the light.
const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: .5, blending: THREE.MultiplyBlending, toneMapped: false })), pool = { value: new THREE.Vector3() }, snow = { value: new THREE.Vector4(0, 1, 0, 0) }, deep = { value: new THREE.Vector3(1, 1, 1) }; floor.receiveShadow = true; scene.add(floor);
floor.material.onBeforeCompile = sh => { contactHook({ value: -1 })(sh); sh.uniforms.pool = pool; sh.uniforms.deep = deep; sh.uniforms.poolC = poolC; sh.uniforms.snow = snow; const line = 'gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );'; if (!sh.fragmentShader.includes(line)) return;
  sh.fragmentShader = 'uniform vec3 pool,deep,poolC;uniform vec4 snow;\n' + sh.fragmentShader.replace('void main() {', SNOW + 'void main() {').replace(line, `float lit=1.-opacity*(1.-getShadowMask()),co=contact(vCW,vec3(0.,1.,0.));float fl=length(vCW.xz-pool.xy),fk=pool.z*smoothstep(.5,6.,fl)*(1.-smoothstep(3.,17.,fl)),fall=1.;vec3 ft=mix(vec3(1.),sqrt(poolC+.02),fk*step(.001,poolC.r+poolC.g+poolC.b));fall=1.-fk*(poolC.r>.001?.35:1.);float gn=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))/255.;if(snow.w>.5)lit=mix(.3,1.,lit)*snowLight(vCW.xz);gl_FragColor=vec4(sRGBTransferEOTF(vec4(clamp(pow(vec3(mix(.2,1.,lit*co*fall)),deep)*ft-gn+.002,0.,1.),1.)).rgb,1.);if(snow.w>.5)gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(1.),smoothstep(4.,15.,length(vCW.xz)));`); };
scene.background = new THREE.Color();
// A few flakes drifting past the camera.
const FL = 130, flakes = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, k: { value: 1 } }, vertexShader: 'uniform float t,k;attribute vec4 r;varying float a;void main(){float y=fract(r.y-t*(.035+.03*r.w));vec3 p=vec3((r.x-.5)*9.+.22*sin(t*.5+r.w*30.),y*3.4,(r.z-.5)*7.+.18*cos(t*.42+r.x*30.));vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=k*(.014+.026*r.w*r.w)/-m.z;a=smoothstep(0.,.1,y)*smoothstep(1.,.85,y)*(.55+.4*r.x);}', fragmentShader: 'varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(1.,1.,1.,a*smoothstep(.5,.12,d));}' }));
{ const r = new Float32Array(FL * 4); let q = 7; for (let i = 0; i < r.length; i++) { q = q * 16807 % 2147483647; r[i] = q / 2147483647; } flakes.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(FL * 3), 3)); flakes.geometry.setAttribute('r', new THREE.BufferAttribute(r, 4)); flakes.frustumCulled = false; flakes.visible = false; flakes.renderOrder = 8; flakes.raycast = () => {}; scene.add(flakes);
  flakes.onBeforeRender = (_, __, c) => { flakes.material.uniforms.k.value = R.getDrawingBufferSize(new THREE.Vector2()).y / Math.tan(c.fov * Math.PI / 360) * .5; }; }
// Shadow colour: each channel fades at its own rate, so shadows keep and deepen the board's hue instead of going grey.
// Warm boards lean towards red-orange, cool ones towards indigo. Neutral boards take the opposite tint to the light.
function shadeBoard() {
  const h = {}, c = new THREE.Color(state.bg).getHSL(h, THREE.SRGBColorSpace) && h, deg = c.h * 360, warm = deg < 95 || deg > 345, d = ((warm ? 14 : state.light === 'winter' ? 214 : 248) - deg + 540) % 360 - 180;
  const own = new THREE.Color().setHSL(((deg + d * .3 + 360) % 360) / 360, Math.min(1, c.s * 1.1 + .12), .5), cool = new THREE.Color().setHSL(.63, { day: .16, studio: .05, evening: .24 }[state.light] ?? .1, .5), t = own.lerp(cool, 1 - THREE.MathUtils.smoothstep(c.s * (1 - Math.abs(2 * c.l - 1)), .03, .16)), v = t.toArray(), m = (v[0] + v[1] + v[2]) / 3;
  const e = v.map(x => clamp(1 - .62 * state.tint * (x / m - 1), .45, 1.7)), b = new THREE.Color(state.bg).toArray(), w = [.2126 * b[0] + 1e-4, .7152 * b[1] + 1e-4, .0722 * b[2] + 1e-4], k = (e[0] * w[0] + e[1] * w[1] + e[2] * w[2]) / (w[0] + w[1] + w[2]); deep.value.set(e[0] / k, e[1] / k, e[2] / k); // same darkness, new hue
}
const pm = new THREE.PMREMGenerator(R); let envRT;
let last = 0, slow = 0, calm = matchMedia('(prefers-reduced-motion: reduce)').matches; // water stops by itself on slow machines
const glow = [0, 1, 2].map(() => { const l = new THREE.PointLight('#fff', 0, 7, 1.6); scene.add(l); return l; }), poolC = { value: new THREE.Color(0, 0, 0) };
function setLight(k) {
  const p = LIGHTS[k] || LIGHTS.day, s = new THREE.Scene(), mk = (c, i) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide });
  const room = new THREE.Mesh(new THREE.BoxGeometry(16, 16, 16), [mk(p.sky, .9), mk(p.sky, .9), mk(p.sky, 1.2), mk(new THREE.Color(p.ground).lerp(new THREE.Color(state?.bg || p.ground).multiplyScalar(.55), .75 * (state?.tint ?? .6)), .75), mk(p.sky, .8), mk(p.sky, .8)]); s.add(room);
  for (const [c, i, pos, size] of p.boxes) { const b = new THREE.Mesh(new THREE.BoxGeometry(...size), mk(c, i)); b.position.set(...pos); s.add(b); }
  const old = envRT; envRT = pm.fromScene(s, .025); scene.environment = envRT.texture; for (const x of extra) x.environment = envRT.texture; old?.dispose(); scene.environmentIntensity = p.env;
  s.traverse(o => { o.geometry?.dispose(); [].concat(o.material || []).forEach(m => m.dispose()); });
  sun.color.set(p.sun[0]); sun.intensity = p.sun[1]; const q = p.sun[2], life = !!state.front, an = (state?.angle || 0) * Math.PI / 180; sun.position.set(q[0], life ? Math.max(q[1], state.front === 'high' ? 6.6 : 4.4) : q[1], life ? 4.4 : q[2]).applyAxisAngle(new THREE.Vector3(0, 1, 0), an).setLength(11); sun.shadow.radius = p.soft;
  scene.environmentRotation.y = an; R.toneMappingExposure = p.exp * (life ? 1.22 : 1) * (state?.exp ?? 1); CU.cK.value = state?.contact ?? 1; pool.value.set(p.gobo?.[0] === 3 ? 0 : sun.position.x * .12, p.gobo?.[0] === 3 ? 0 : sun.position.z * .12, p.pool); poolC.value.set(p.poolC || '#000000'); const G = p.gobo || [0, 0]; CU.uG.value.x = G[0]; CU.uG.value.y = G[1] * (state.pattern ?? 1);
  { const d = sun.position.clone().normalize(); snow.value.set(d.x, d.y, d.z, p.snow ? 1 : 0); flakes.visible = !!p.snow && !state.still; }
  glow.forEach((l, i) => { const q = p.points?.[i]; l.intensity = q ? q[1] * (state.front ? 1.6 : 1) : 0; if (q) { l.color.set(q[0]); l.position.set(q[2], q[3], q[4]).applyAxisAngle(new THREE.Vector3(0, 1, 0), an); } });
}
// Small lit previews, drawn in a corner of the main canvas and copied out.
let tScene, tCam, tQuad, tBack, tRoom;
function thumb(recipe, c, w = 96, h = 70) {
  if (!tScene) { tScene = new THREE.Scene(); extra.push(tScene); tCam = new THREE.OrthographicCamera(-.5, .5, .5, -.5, .1, 9); tCam.position.z = 4; tQuad = new THREE.Mesh(new THREE.PlaneGeometry(1, 1)); const l = new THREE.DirectionalLight('#fff6ea', 3.6); l.position.set(-3, 3, 2.3); tScene.add(l, tQuad); tScene.environment = scene.environment; tScene.environmentIntensity = 1.15;
    tBack = new THREE.Group(); ['#e9e2d6', '#646f4b', '#e8bd81'].forEach((k, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(.4, 1.6), new THREE.MeshBasicMaterial({ color: k })); m.position.set((i - 1) * .36, 0, -.5); m.rotation.z = -.4; tBack.add(m); }); tScene.add(tBack); }
  if (!tRoom) { const r = new THREE.Scene(); r.background = new THREE.Color('#6d675c'); for (const [x, y, w2, h2, v] of [[-2.4, 1.6, 3.4, 3.4, 3.4], [2.6, -1.4, 1.6, 3.6, 1.7]]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(w2, h2), new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v * .97, v * .9), side: THREE.DoubleSide })); q.position.set(x, y, 5); r.add(q); } tRoom = pm.fromScene(r, .05).texture; }
  const m = engine.create(recipe, 256), d = byId[recipe.id], k = d.view * .8 / (m.userData.recipe.scale || 1), a = h / w; tCam.top = a / 2; tCam.bottom = -a / 2; tCam.updateProjectionMatrix(); engine.repeat(m, k, k); tQuad.material = m; tBack.visible = !!d.clear || !!d.sheer; tScene.background = new THREE.Color(d.cut ? '#8f8a80' : '#c9c8c5');
  // Metals only show what they reflect, so they get a bright room of their own.
  const metal = d.group === 'Metal' || m.metalness > .5 && /brass|copper|silver|metal|gold/i.test((recipe.look || '')) , ex = R.toneMappingExposure; tScene.environment = metal ? tRoom : scene.environment; R.toneMappingExposure = 1.1; m.needsUpdate = true;
  corner(c, w, h, () => R.render(tScene, tCam)); R.toneMappingExposure = ex; m.dispose();
}
function corner(c, w, h, draw) { const pr = R.getPixelRatio(), v = R.getViewport(new THREE.Vector4()); R.setViewport(0, 0, w, h); R.setScissor(0, 0, w, h); R.setScissorTest(true); draw(); c.width = w * pr; c.height = h * pr; c.getContext('2d').drawImage(canvas, 0, canvas.height - h * pr, w * pr, h * pr, 0, 0, w * pr, h * pr); R.setScissorTest(false); R.setViewport(v); }
let key = '';
return { thumb, corner, R, engine, scene, cam, ctl, sun, floor, CU, contactHook, extra,
  apply(look) { state = look; scene.background.set(look.bg); const k = [look.light, look.front, look.angle, look.exp, look.contact, look.tint, look.bg, look.pattern].join(), hit = k !== key; if (hit) { key = k; setLight(look.light); } shadeBoard(); const lum = scene.background.getHSL({}).l; flakes.visible = !!LIGHTS[look.light]?.snow && !look.still; floor.material.opacity = lum < .3 ? .72 : .52; return hit; },
  reset() { key = ''; },
  // Moving light: call each frame; true means the view needs drawing again.
move(now) { if (!LIGHTS[state.light]?.moves || state.still || calm || document.hidden) return false; const t = now / 1000, d = t - last; if (d < .04) return false; if (last && d < 5) { slow = d > .11 ? slow + 1 : 0; if (slow > 7) { calm = true; return false; } } last = t; CU.uG.value.z = t % 600; flakes.material.uniforms.t.value = t % 600; return true; },
  dress(m, id = 0, parts = false) { m.onBeforeCompile = contactHook({ value: id }, parts); m.customProgramCacheKey = () => parts ? 'contact-parts' : 'contact'; return m; },
  contacts(fill) { let n = 0; fill((x, z, c, s, hx, hz, y0, y1, r, w, id, ball) => { if (n >= CMAX) return; CU.cA.value[n].set(x, z, c, s); CU.cB.value[n].set(hx, hz, y0, y1); CU.cC.value[n++].set(r, w, id, ball ? 1 : 0); }); CU.cN.value = n; },
};
}
