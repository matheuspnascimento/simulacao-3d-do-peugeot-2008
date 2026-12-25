/* Cena, simulação e painéis. As peças vêm de motor.js, cambio.js e carro.js */
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import * as MO from './motor.js';
import * as CA from './cambio.js';
import * as CR from './carro.js';
const $=i=>document.getElementById(i),{PI,sin,cos,sqrt,max,min,abs,exp}=Math,D=PI/180,clamp=(x,a=0,b=1)=>min(b,max(a,x)),lerp=(a,b,t)=>a+(b-a)*t,mod=(a,n)=>((a%n)+n)%n,ease=(dt,tau)=>1-exp(-dt/tau);
const f1=(x,n=0)=>(abs(x)<.5*10**-n?0:x).toLocaleString('pt-BR',{minimumFractionDigits:n,maximumFractionDigits:n});
const {S,env}=CA,reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Cena ---------- */
const stage=$('cv'),ren=new T.WebGLRenderer({antialias:true,alpha:true});ren.setPixelRatio(min(devicePixelRatio,2));ren.localClippingEnabled=true;ren.toneMapping=T.ACESFilmicToneMapping;ren.toneMappingExposure=1.05;stage.prepend(ren.domElement);
const scene=new T.Scene(),cam=new T.PerspectiveCamera(30,1,8,4000),orb=new OrbitControls(cam,ren.domElement);orb.enableDamping=true;orb.minDistance=40;orb.maxDistance=2200;
scene.environment=new T.PMREMGenerator(ren).fromScene(new RoomEnvironment(),.04).texture;scene.environmentIntensity=.8;
const sun=new T.DirectionalLight(0xffffff,2.2);sun.position.set(300,600,400);const fil=new T.DirectionalLight(0xffffff,1);fil.position.set(-400,150,-400);scene.add(sun,fil,CR.carro);
/* chão: malha de 1 m que corre com o carro e some nas bordas */
const chao=new T.Mesh(new T.PlaneGeometry(2400,2400).rotateX(-PI/2),new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uP:{value:new T.Vector2()},uH:{value:0}},vertexShader:'varying vec2 v;void main(){v=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec2 v;uniform vec2 uP;uniform float uH;float ln(vec2 q,float w){vec2 g=abs(fract(q-.5)-.5)/fwidth(q);return 1.-min(min(g.x,g.y)/w,1.);}
 void main(){float c=cos(uH),s=sin(uH);vec2 w=vec2(c*v.x+s*v.y,-s*v.x+c*v.y)/100.+uP;float r=length(v)/1200.,f=smoothstep(1.,.25,r);float a=ln(w,1.)*.16+ln(w/5.,1.2)*.16;
 vec2 q=v/vec2(105.,225.);float sh=.3*smoothstep(1.12,.45,pow(pow(abs(q.x),4.)+pow(abs(q.y),4.),.25));gl_FragColor=vec4(vec3(.10,.13,.18),max(a*f,sh));}`}));chao.renderOrder=-2;scene.add(chao);
CR.carro.add(MO.grupo,CA.grupo);CA.grupo.scale.set(2.7,2.7,1.75);CR.pinta(CR.CORES.Prata);
/* obstáculos */
const lomb=[0,1,2].map(()=>{const m=new T.Mesh(new T.CylinderGeometry(1,1,420,40,1,false,-PI/2,PI).rotateZ(PI/2),new T.MeshStandardMaterial({color:0xe0b52d,roughness:.8}));m.scale.set(1,8,75);scene.add(m);return m});
const bur=[0,1,2,3,4].map(()=>{const m=new T.Mesh(new T.CircleGeometry(1,40).rotateX(-PI/2),new T.MeshBasicMaterial({color:0x2c3036}));m.scale.set(26,1,32);scene.add(m);return m});

/* ---------- Registro único de peças ---------- */
const GR={agua:['motor','arref'],bagua:['motor','arref'],cat:['escape','motor'],colesc:['motor','escape'],compressor:['ar','motor'],injetores:['motor','combustivel'],alternador:['motor','eletrica'],partida:['motor','eletrica']};
const PC={};for(const id of MO.order){const p=MO.parts[id];p.grp=GR[id]||['motor'];p.mot=1;p.asm=id=='cat'?'escape':'motor';PC[id]=p}
PC.agua.ray=1;for(const id in CR.parts)PC[id]=CR.parts[id];
const INT=new Set(['vira','mancais','bielas','pistoes','aneis','pinos','dutos','valvulas','molas','tuchos','cadm','cesc','agua','oleo','bomba','engr','corrente','guias']);
const SYS={
 geral:['Carro','O carro inteiro','Combustível e ar viram pressão no motor. O câmbio adapta essa força à velocidade, e as rodas dianteiras empurram o carro. Os outros sistemas existem para manter isso frio, limpo, estável e sob controle.'],
 motor:['Motor','Motor EC5 1.6 16V','Quatro cilindros em linha, montados de lado. A correia dentada fica do lado direito do carro e o câmbio, do esquerdo. O virabrequim transforma o vai e vem dos pistões em rotação.'],
 cambio:['Câmbio','Câmbio automático AT6','O conversor de torque recebe o giro do motor. Embreagens e freios internos combinam engrenagens planetárias em seis marchas, e o diferencial divide a força entre as duas rodas dianteiras.'],
 arref:['Arrefecimento','Arrefecimento do motor','O líquido retira calor dos cilindros. Frio, ele só circula entre motor e aquecedor. Quente, a termostática o manda ao radiador.'],
 escape:['Escape','Escape e controle de poluentes','Os gases saem do motor com CO, hidrocarbonetos e NOx. O catalisador converte a maior parte em CO₂, água e nitrogênio. Os silenciosos só reduzem o ruído.'],
 suspensao:['Suspensão','Suspensão','Mantém os pneus em contato com o chão. Escolha Lombadas ou Buracos em Pista e observe molas e amortecedores.'],
 freios:['Freios','Freios','Transformam movimento em calor. Acelere e segure Frear: os discos esquentam e ficam avermelhados.'],
 direcao:['Direção','Direção elétrica','O volante move a cremalheira, que vira as rodas. Mova o controle Volante. Na curva, a roda de fora gira mais rápido que a de dentro, e o diferencial permite isso.'],
 combustivel:['Combustível','Combustível','A bomba dentro do tanque envia combustível à flauta. Os injetores pulverizam a dose certa perto das válvulas de admissão.'],
 ar:['Ar-cond.','Ar-condicionado','Um gás circula mudando de estado: comprimido, joga calor fora na frente do carro; expandido, gela o ar da cabine.'],
 eletrica:['Elétrica','Sistema elétrico','A bateria dá a partida. Depois o alternador, movido pelo motor, alimenta tudo e recarrega a bateria.']};
const ROT={geral:['bloco','CAMBIO','radiador','silencioso','amort','tanque'],motor:['cadm','corrente','pistoes','vira','borboleta','cat'],cambio:['CAMBIO','semi'],arref:['radiador','ventoinha','termostato','bagua','reservatorio','aquecedor'],escape:['colesc','cat','sondas','tubo','silencioso','canister'],suspensao:['amort','bracos','eixot','semi'],freios:['discos','freioc','abs','linhasf'],direcao:['volantep','eps','direcao','mangas'],combustivel:['tanque','bombac','injetores','canister'],ar:['compressor','condensador','evaporador','linhasac'],eletrica:['bateria','ecu','alternador','partida','chicote']};
const ASM={motor:['Motor','Sai por cima do cofre, com coletores, alternador e compressor. Sem ele, o câmbio não recebe giro.',[0,118,45]],cambio:['Câmbio','Desencaixa do motor pelo conversor de torque. Sem ele, o motor gira solto e o carro não anda.',[125,30,30]],arref:['Radiador e mangueiras','Sem ele, não há como dispensar calor: o motor superaquece.',[0,0,130]],escape:['Catalisador e escape','Sem ele, os poluentes saem sem tratamento e o ruído não é abafado.',[-235,0,0]],susp:['Suspensão, freios e rodas','Sem ela, o carro fica apoiado em cavaletes e não anda.',[330,0,0]]};
for(const k in ASM)Object.assign(ASM[k],{on:true,k:0});

/* ---------- Estado ---------- */
const st={foco:'geral',modo:'completo',tab:'painel',sel:null,iso:false,playing:!reduce,theta:40,pista:'Lisa',dirv:0,ac:false,lenta:false,cor:'Prata',brk:0};const ov={rot:true,flu:true,graf:true};
const Q={T:86,cat:430,rad:60,ab:.0,fan:0,disco:[40,40,40,40],fuel:42,co:0,kml:0,eff:0,quente:0,dead:false};
const sus={y:0,p:0,r:0,vy:0,vp:0,vr:0,u:[0,0,0,0],vu:[0,0,0,0],F:[0,0,0,0],comp:[0,0,0,0],ang:[0,0],giro:[0,0,0,0],cr:0,s:0,x:0,z:0,h:0,yaw:0,ay:0};
const hist=[];let msgT=0;const say=(m,t=5)=>{if($('msg').textContent!=m)$('msg').textContent=m;msgT=t};
S.wR=45/CA.KM*CA.FD;S.gear=3;S.we=S.wR*CA.I[3];S.wt=S.we;

/* ---------- Suspensão: carroceria com 3 movimentos (subir, arfar, inclinar) e 4 rodas. Unidades SI ---------- */
const KS=[24e3,24e3,22e3,22e3],CS=1750,KT=19e4,KB=9e3,MU=36,MS=1311-4*MU,IP=1500,IR=420,PX=[.74,-.74,.74,-.74],PZ=[1.271,1.271,-1.271,-1.271],PESO=[1236*.61/2,1236*.61/2,1236*.39/2,1236*.39/2].map(m=>m*9.81);
const pisoH=(i,s)=>{const q=s+PZ[i];if(st.pista=='Lombadas'){const d=mod(q+20,40)-20;return abs(d)<.75?.08*sqrt(1-(d/.75)**2):0}if(st.pista=='Buracos'){const k=Math.floor(q/7),d=mod(q,7)-3.5;return(mod(k,2)==0)==(PX[i]>0)&&abs(d)<.32?-.05*cos(d/.32*PI/2):0}return 0};
function susp(dt,v,ax,ay){const n=max(1,Math.ceil(dt/.0008)),h=dt/n;for(let k=0;k<n;k++){sus.s+=v*h;const c=[],vc=[];let Fy=0,Mp=0,Mr=0;
 for(let i=0;i<4;i++){c[i]=sus.u[i]-(sus.y-PZ[i]*sus.p+PX[i]*sus.r);vc[i]=sus.vu[i]-(sus.vy-PZ[i]*sus.vp+PX[i]*sus.vr)}
 for(let i=0;i<4;i++){const j=i^1,f=KS[i]*c[i]+CS*vc[i]+KB*(i<2?1:.45)*(c[i]-c[j])+(abs(c[i])>.075?12e4*(c[i]-Math.sign(c[i])*.075):0),pn=max(-PESO[i],KT*(pisoH(i,sus.s)-sus.u[i]));sus.F[i]=PESO[i]+pn;sus.vu[i]+=(pn-f)/MU*h;Fy+=f;Mp-=PZ[i]*f;Mr+=PX[i]*f}
 Mp-=MS*ax*.52;Mr+=MS*ay*.42;sus.vy+=Fy/MS*h;sus.vp+=Mp/IP*h;sus.vr+=Mr/IR*h;sus.y+=sus.vy*h;sus.p+=sus.vp*h;sus.r+=sus.vr*h;for(let i=0;i<4;i++){sus.u[i]+=sus.vu[i]*h;sus.comp[i]=100*(sus.u[i]-(sus.y-PZ[i]*sus.p+PX[i]*sus.r))}}}

/* ---------- Calor, combustível e emissões ---------- */
const ACEL=20;                                  // o aquecimento corre 20x mais rápido que o real
function calor(dt,v){const w=S.we*PI/30,te=max(0,S.te+15+.005*S.we),pi=te*w,q=env.motor?max(pi/.36,S.we>200?9000:0):0;Q.co=q/21.2e6*3600;Q.kml=abs(v)>.5&&Q.co>0?abs(v)*3.6/Q.co:0;   // litros/h de etanol, 21,2 MJ/L
 const h=dt*ACEL,on=ASM.arref.on;Q.ab+=((on?clamp((Q.T-89)/12):0)-Q.ab)*ease(h,6);if(Q.T>97)Q.fan=1;if(Q.T<92)Q.fan=0;const fan=on&&S.we>200||on&&Q.T>97?Q.fan:0,ar=clamp((abs(v)*.28+fan*3.2)/9)**.6,fl=clamp(S.we/3000,.25,1);
 const UA=on?1750*Q.ab*ar*fl:0,sai=UA*(Q.T-25);Q.T=max(25,Q.T+(q*.33-sai-16*(Q.T-25))/(on?46e3:24e3)*h);Q.rad+=((on?25+(Q.T-25)*clamp(1-.75*ar)*(Q.ab>.02?1:.3):25)-Q.rad)*ease(h,15);Q.fanOn=fan;
 const tg=env.motor&&S.we>200?380+430*clamp(q/22e4)**.5:25;Q.cat+=(tg+(Q.cat>260&&S.we>200?45:0)-Q.cat)*ease(h,60/(.35+S.we/2500));Q.eff=ASM.escape.on?.98/(1+exp(-(Q.cat-285)/18)):0;
 Q.fuel=max(0,Q.fuel-Q.co/3600*dt);if(Q.fuel<.2)Q.fuel=42;
 for(let i=0;i<4;i++){const p=S.br*9500*abs(v)*(i<2?.36:.14);Q.disco[i]+=(p/(i<2?3400:2300)-(Q.disco[i]-25)*(.012+abs(v)*.0016))*dt*2}
 if(Q.T>=132&&!Q.dead){Q.dead=true}env.pot=Q.dead?0:Q.T>118?.45:1;
 if(Q.dead)say('Motor desligado pela simulação: superaquecido. Reponha o radiador ou use Partida a frio.');else if(Q.T>118)say('Superaquecimento: acima de 118 °C. Em um carro real, pare e desligue o motor.')}

/* ---------- Passo da simulação ---------- */
function passo(dt){S.th=st.keyUp?min(1,S.th+dt*1.3):Q.dead?0:$('thr').value/100;S.br+=((st.brk?1:0)-S.br)*ease(dt,.08);if(st.brk)S.th=0;
 env.motor=ASM.motor.on&&!Q.dead;env.cambio=ASM.cambio.on;env.trava=!ASM.susp.on;env.rampa=st.pista=='Subida'?.1:0;env.ar=st.ac&&ASM.arref.on?9:0;
 const vmaxDir=lerp(1,.16,clamp(abs(CA.kmh())/110));st.dirv+=($('dir').value/-100*vmaxDir-st.dirv)*ease(dt,.15);
 CA.dirigir(dt);const v=S.wR/CA.FD*PI/30*CA.MR,de=st.dirv*32*D,L=2.542;let k=Math.tan(de)/L;if(abs(k)*v*v>7)k=Math.sign(k)*7/(v*v);sus.ay+=(v*v*k-sus.ay)*ease(dt,.12);
 susp(dt,v,S.a,sus.ay);calor(dt,v);
 /* Ackermann: cada roda aponta para o mesmo centro da curva */
 const kd=Math.tan(de)/L;for(let i=0;i<2;i++)sus.ang[i]=Math.atan(kd*L/(1-kd*PX[i]));sus.cr=st.dirv*7;for(let i=0;i<4;i++)sus.giro[i]=mod(sus.giro[i]+v*(1-k*PX[i])/CA.MR*dt,2*PI*1000);
 sus.h+=v*k*dt;const p=chao.material.uniforms.uP.value;p.x=mod(p.x+sin(sus.h)*v*dt,5000);p.y=mod(p.y+cos(sus.h)*v*dt,5000);chao.material.uniforms.uH.value=-sus.h;
 sus.k=k;hist.push([...sus.comp]);if(hist.length>240)hist.shift()}

/* ---------- Pose ---------- */
const cc=[['#2c86d8',30],['#5aa0b8',60],['#e8a13a',85],['#e0302a',102]].map(([c,t])=>[new T.Color(c),t]),tc=new T.Color(),corT=t=>{if(t<=cc[0][1])return tc.copy(cc[0][0]);for(let i=1;i<4;i++)if(t<=cc[i][1])return tc.copy(cc[i-1][0]).lerp(cc[i][0],(t-cc[i-1][1])/(cc[i][1]-cc[i-1][1]));return tc.copy(cc[3][0])};
const FX=CR.fluxos,perto=(f,p)=>{let b=0,d=1e9;f.pt.forEach((q,i)=>{const e=(q.x-p[0])**2+(q.y-p[1])**2+(q.z-p[2])**2;if(e<d){d=e;b=i}});return b/(f.pt.length-1)};
const rIn=perto(FX.rad,[-29,71,184.8]),rOut=perto(FX.rad,[29,41,184.8]),bIn=perto(FX.rad,[-24,54,154.5]),bOut=perto(FX.rad,[9,70,146.8]),cOut=perto(FX.esc,[-14,45,163.8]);
const cE=new T.Color('#ff6a1a'),cG=new T.Color('#7e8b99'),cB=new T.Color('#1f7ae0'),cA=new T.Color('#e09a12'),cQ=new T.Color('#e0302a'),cL=new T.Color('#f08a2a'),cF=new T.Color('#2f9fe6'),cW=new T.Color('#6db3e8'),black=new T.Color(0),hot=new T.Color('#ff3a10');
const giros=[1,5,10,25,50,100,200];let giroAnt=0;
function pose(dt){const g=giros[$('gir').value];if(dt)st.theta=mod(st.theta+S.we*6*dt/g,720);
 const c=CR.carro;c.position.y=sus.y*100;c.rotation.x=sus.p;c.rotation.z=sus.r;CR.suspender(sus);
 if(motVis)MO.mover(st.theta,S.th,env.motor&&S.we>200,inteiro());if(dt||giroAnt!=g){CA.pose(dt,g*1.0);giroAnt=g}CA.corte();CR.volante.rotation.z=-st.dirv*-1.45*PI;
 parts_('ventoinha').pas.rotation.z+=Q.fanOn*dt*9;parts_('termostato').disco.position.x=17+Q.ab*1.5;parts_('tanque').nivel.scale.y=max(.5,Q.fuel/55*15);parts_('freioc').pedal.rotation.x=S.br*.22;
 CR.cantos.forEach((o,i)=>{const m=o.dg.userData.m;m.emissive.copy(hot);m.emissiveIntensity=clamp((Q.disco[i]-130)/260)*1.6});
 for(const[k,a]of Object.entries(ASM)){const t=a.on?0:1;if(abs(a.k-t)>.001){a.k=reduce?t:a.k+(t-a.k)*ease(st.rdt,.28);if(abs(a.k-t)<.004)a.k=t}}
 const of=k=>ASM[k][2].map(x=>x*ASM[k].k),om=of('motor'),oc=of('cambio'),oe=of('escape');MO.grupo.position.set(...CR.MOTOR.map((x,i)=>x+om[i]));CA.grupo.position.set(...CR.CAMBIO.map((x,i)=>x+oc[i]));
 PC.cat.g.position.set(oe[0]-om[0],oe[1]-om[1],-(oe[2]-om[2]));for(const id in CR.parts){const p=CR.parts[id];if(p.asm)p.g.position.set(...of(p.asm))}
 fluidos(dt);
 const L=st.pista=='Lombadas',B=st.pista=='Buracos';lomb.forEach((m,i)=>{const k=Math.round(sus.s/40)+i-1;m.visible=L;m.position.z=(k*40-sus.s)*100;m.material.transparent=true;m.material.opacity=clamp(1.6-abs(m.position.z)/700)});
 bur.forEach((m,i)=>{const k=Math.floor(sus.s/7)+i-2;m.visible=B&&abs((k*7+3.5-sus.s))<11;m.position.set((mod(k,2)==0?1:-1)*74,.4,(k*7+3.5-sus.s)*100)})}
const parts_=id=>CR.parts[id],inteiro=()=>['motor','combustivel'].includes(st.foco)||st.foco=='geral'&&st.modo!='completo';let motVis=true;
function fluidos(dt){const f=st.foco,all=f=='geral',on=(...k)=>k.every(x=>ASM[x].k<.02&&ASM[x].on),vi=(x,b)=>{x.o.visible=ov.flu&&b&&(st.modo!='completo'||!all)},run=env.motor&&S.we>200,sp=run?S.we/1500:0,A=f=='arref'||all;
 vi(FX.rad,A&&on('motor','arref'));if(FX.rad.o.visible)FX.rad.mover(dt*42*sp*Q.ab,t=>corT(t>rIn&&t<rOut?lerp(Q.T,Q.rad,(t-rIn)/(rOut-rIn)):t>=rOut||t<bIn?Q.rad:t<bOut?lerp(Q.rad,Q.T,(t-bIn)/(bOut-bIn)):Q.T),.25+.75*Q.ab);
 vi(FX.aq,A&&on('motor','arref'));if(FX.aq.o.visible)FX.aq.mover(dt*32*sp,()=>corT(Q.T-3));
 vi(FX.vento,f=='arref'&&on('arref'));if(FX.vento.o.visible){const w=clamp(abs(CA.kmh())/100+Q.fanOn*.35);FX.vento.mover(dt*170*w,()=>cW,w>.03?.35+.4*w:0)}
 vi(FX.esc,(f=='escape'||all)&&on('motor','escape'));if(FX.esc.o.visible)FX.esc.mover(dt*95*sp**.7,t=>t<cOut?cE:tc.copy(cE).lerp(cG,Q.eff),run?.35+.65*clamp(Q.co/12+.1):0);
 vi(FX.adm,(f=='motor'||all)&&on('motor'));if(FX.adm.o.visible)FX.adm.mover(dt*60*sp**.7,()=>cB,run?.4+.6*S.th:0);
 for(const k of['comb','comb2']){vi(FX[k],(f=='combustivel'||all)&&on('motor'));if(FX[k].o.visible)FX[k].mover(dt*(run?8+Q.co*2.5:0),()=>cA)}
 const ac=st.ac&&run;[['ar1',cQ],['ar2',cL],['ar3',cF]].forEach(([k,c])=>{vi(FX[k],(f=='ar'||all&&st.ac)&&on('motor','arref'));if(FX[k].o.visible)FX[k].mover(ac?dt*38:0,()=>c)})}

/* ---------- Aparência ---------- */
const cInt=CA.grupo.children.filter(o=>o.material!==CA.casM),cMats=new Set();CA.grupo.traverse(o=>{if(o.material&&o.material!==CA.casM)cMats.add(o.material)});const CTX=new Set(['bloco','cabecote','carter','tampa','rodas','estrutura']);
function look(){const{foco:f,sel,iso}=st,geral=f=='geral',m=st.modo=='completo'&&!geral?'raiox':st.modo,car=f=='carroceria';
 for(const id in PC){const p=PC[id],s=sel==id,inF=geral||p.grp.includes(f);let o=m=='completo'?1:p.shell?(m=='corte'?p.cut:p.ray):1;if(geral&&m=='raiox'&&id=='bloco')o=.2;
  if(!inF)o=CTX.has(id)?.05:0;else if(geral&&m=='completo'&&INT.has(id))o=0;if(id=='rodas'&&f=='freios')o=.16;if(iso&&sel)o=s?1:CTX.has(id)?.05:0;else if(s)o=max(o,.6);o=min(o,p.max);p.o=o;p.g.visible=o>.01;
  if(p.full){const h=m=='corte'&&inF;p.full.visible=!h;p.half.visible=h}
  for(const q of p.mats){const tr=o<.99;if(q.transparent!=tr){q.transparent=tr;q.needsUpdate=true}q.opacity=o;q.depthWrite=o>.5;q.userData.c??=q.color.getHex();q.color.set(s&&q==p.m?0xe4002b:q.userData.c);if(p!=PC.discos){q.emissive.set(s?0xe4002b:0);q.emissiveIntensity=s?.2:0}}}
 motVis=geral||f=='motor'||f=='combustivel'||f=='escape'||f=='arref'||f=='ar'||f=='eletrica';if(!inteiro()||iso)MO.semGas();
 CA.vista(m);const inC=(geral||f=='cambio')&&!(iso&&sel);for(const o of cInt)o.visible=inC&&!(geral&&m=='completo');for(const q of cMats){const o=q.userData.op??1,t=o<.99;if(q.transparent!=t){q.transparent=t;q.needsUpdate=true}q.opacity=o;q.depthWrite=!t}
 for(const q of CA.packs)for(const[e]of q.o)e.visible=!geral;
 const co=inC?CA.casM.userData.op:.08;CA.casM.opacity=co;CA.casM.depthWrite=co>.9;CA.casM.transparent=co<.99;CA.casM.needsUpdate=true;
 const g=geral&&!iso,vid=op=>{CR.aspecto(1,'vidro',op);CR.aspecto(-1,'vidro',op)};if(!g)vid(.26);else if(m=='completo'){CR.aspecto(1,'pintado');CR.aspecto(-1,'pintado')}else if(m=='corte'){CR.aspecto(1,'vidro',.45);CR.aspecto(-1,'pintado')}else vid(1);PC.lataria.g.visible=true}

/* ---------- Diagramas ---------- */
const poly2=(p,c,w=1.6)=>`<polyline fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" points="${p.map(q=>q[0].toFixed(1)+','+q[1].toFixed(1)).join(' ')}"/>`,txt=(x,y,s,a='start',c='')=>`<text x="${x}" y="${y}" text-anchor="${a}" class="${c}">${s}</text>`,hl=(y,a=24,b=208)=>`<line x1="${a}" x2="${b}" y1="${y}" y2="${y}" stroke="#dcdfe3"/>`;
const barra=(n,v,t,c='')=>`<div class="row2"><span>${n}</span><i><u style="width:${clamp(v)*100}%${c?';background:'+c:''}"></u></i><b>${t}</b></div>`,SR=24,SL=SR*MO.L/MO.R;
function esquerda(){const l=MO.local(0,st.theta),a=l*D,cx=34,cy0=50,mx=cx+SR*cos(a),my=cy0-SR*sin(a),qx=mx+sqrt(SL*SL-(SR*sin(a))**2);$('sc-a').textContent=`${l%360|0}° após o PMS`;
 $('sc').innerHTML=`<circle cx="${cx}" cy="${cy0}" r="${SR}" fill="none" stroke="#b9bdc3" stroke-dasharray="2 3"/><path d="M72 23H162V77H72" fill="none" stroke="#17181a" stroke-width="1.4"/><rect x="${qx-15}" y="25" width="33" height="50" fill="#fff" stroke="#17181a" stroke-width="1.6"/><line x1="${mx}" y1="${my}" x2="${qx}" y2="${cy0}" stroke="#17181a" stroke-width="1.5"/><line x1="${cx}" y1="${cy0}" x2="${mx}" y2="${my}" stroke="#e4002b" stroke-width="2.6"/>`+[[cx,cy0],[mx,my],[qx,cy0]].map(c=>`<circle cx="${c[0]}" cy="${c[1]}" r="3.4" fill="#fff" stroke="#17181a" stroke-width="1.5"/>`).join('')+txt(117,94,'cilindro 1: '+MO.ST[l/180|0].toLowerCase(),'middle','k');
 const P=[[34,34],[34,90],[146,34],[146,90]],kg=sus.F.map(f=>f/9.81);   // frente à esquerda; em cima, lado direito
 $('dy').innerHTML=`<rect x="16" y="26" width="178" height="72" rx="16" fill="none" stroke="#b9bdc3"/>`+[1,0,3,2].map((i,n)=>{const[x,y]=P[n],an=i<2?-sus.ang[i]/D:0,c=clamp(kg[i]/600);return`<g transform="rotate(${an} ${x} ${y})"><rect x="${x-15}" y="${y-6}" width="30" height="12" rx="2" fill="#17181a"/><rect x="${x-15}" y="${y-6}" width="${30*c}" height="12" rx="2" fill="#e4002b"/></g>`+txt(x+20,y+4,f1(kg[i]),'start','k')}).join('')+txt(103,60,sus.F.some(f=>f<200)&&ASM.susp.on?'roda no ar':'frente ←','middle')+txt(103,74,`${f1(sus.ay/9.81,2)} g lateral`,'middle')}
const gN=g=>g==='N'?'Neutro':g==='R'?'Ré':g+'ª marcha',EL=['C1','C2','C3','B1','B2','F1'];$('els').innerHTML=EL.map(e=>`<span>${e}</span>`).join('');
let pV=null,pVt=0;
function ctx(){const f=st.foco,s=SYS[f],v=abs(CA.kmh());let h=`<div class="hd"><b>${s[0]=='Carro'?'Curva do motor':s[0]}</b><span></span></div>`,ttl='',g='';
 if(f=='geral'){const X=r=>24+r/6500*184,A=[],B=[];for(let r=1000;r<=6300;r+=100){const t=CA.torque(r);A.push([X(r),96-t/180*80]);B.push([X(r),96-t*r*PI/30/735.5/135*80])}const r=clamp(S.we,1000,6300),t=CA.torque(r);
  g=`<div class="key"><span style="--c:#17181a">Torque <b>16,1 kgfm</b></span><span style="--c:#e4002b">Potência <b>118 cv</b></span></div><svg class="g" viewBox="0 0 214 112">${hl(96)+hl(56)+hl(16)+poly2(A,'#17181a')+poly2(B,'#e4002b',2)}<circle cx="${X(r)}" cy="${96-t/180*80}" r="4" fill="#17181a"/><circle cx="${X(r)}" cy="${96-t*r*PI/30/735.5/135*80}" r="4" fill="#e4002b"/>${txt(24,109,'0')+txt(X(3000),109,'3000','middle')+txt(208,109,'6500 rpm','end')}</svg>`+barra('Em uso',max(0,S.te*S.we*PI/30/735.5)/118,f1(max(0,S.te*S.we*PI/30/735.5))+' cv')+barra('Consumo',Q.kml/20,v>3?f1(min(Q.kml,99),1)+' km/L':f1(Q.co,1)+' L/h','#17181a')}
 else if(f=='motor'){if(!pV||performance.now()-pVt>400){pV=MO.pressao(S.th,max(800,S.we));pVt=performance.now()}const l=MO.local(0,st.theta),pk=max(20,Math.ceil(max(...pV)/20)*20),X=q=>24+q/(MO.VD+MO.VC)*182,Y=p=>96-p/pk*82,Z=Array.from({length:181},(_,k)=>[X(MO.vol(k*4)),Y(pV[k*4%720])]);
  h=`<div class="hd"><b>Diagrama p–V</b><span>cilindro 1</span></div>`;ttl=MO.ST[l/180|0];g=`<svg class="g" viewBox="0 0 214 112">${[0,.5,1].map(k=>hl(96-82*k)+txt(20,100-82*k,f1(pk*k),'end')).join('')}<polygon fill="#e4002b" opacity=".12" points="${[...Z.slice(0,46),...Z.slice(135)].map(q=>q.map(n=>n.toFixed(1)).join()).join(' ')}"/>${poly2(Z,'#17181a')}<circle cx="${X(MO.vol(l))}" cy="${Y(pV[l|0])}" r="4" fill="#e4002b"/>${txt(208,24,'bar','end')+txt(24,109,f1(MO.VC)+' cm³')+txt(208,109,f1(MO.VC+MO.VD)+' cm³','end')}</svg>`+barra('Pressão',pV[l|0]/pk,f1(pV[l|0],1)+' bar')}
 else if(f=='cambio'){const X=q=>24+q/190*184,Y=r=>96-r/6500*84;g=`<svg class="g" viewBox="0 0 214 112">${[0,3000,6000].map(r=>hl(Y(r))+txt(20,Y(r)+4,r/1000,'end')).join('')}${[1,2,3,4,5,6].map(q=>{const vm=min(188,6200/(CA.I[q]*CA.FD)*CA.KM),on=!S.sh&&S.gear===q;return poly2([[X(0),Y(0)],[X(vm),Y(vm/CA.KM*CA.I[q]*CA.FD)]],on?'#e4002b':'#b6bbc0',on?2.4:1.3)}).join('')}<circle cx="${X(min(v,188))}" cy="${Y(min(6500,abs(S.wt)))}" r="4" fill="#e4002b"/>${txt(24,109,'0')+txt(208,109,'190 km/h','end')}</svg>`;const t=S.sh?CA.phase(S.sh.a,S.sh.b,S.sh.p):CA.GX[S.gear];ttl=S.sh?`${CA.nm(S.sh.a)} para ${CA.nm(S.sh.b)}`:gN(S.gear);s_[f]=t[1]}
 else if(f=='arref'){ttl=Q.ab<.03?'Circuito curto: aquecendo':Q.ab<.95?'Termostática abrindo':'Circuito completo';const y=t=>t/130;g=barra('Motor',y(Q.T),f1(Q.T)+' °C',Q.T>110?'#e4002b':'#e8862a')+barra('Saída radiad.',y(Q.rad),f1(Q.rad)+' °C','#2c86d8')+barra('Termostática',Q.ab,f1(Q.ab*100)+'%','#17181a')+barra('Ventoinha',Q.fanOn,Q.fanOn?'ligada':'desl.','#17181a')}
 else if(f=='escape'){ttl=!ASM.escape.on?'Sem catalisador':Q.eff<.5?'Catalisador frio: não converte':'Catalisador ativo';const r=[['CO',.98],['HC',.96],['NOx',.95]];g=barra('Temperatura',Q.cat/900,ASM.escape.on?f1(Q.cat)+' °C':'–','#e8862a')+r.map(([n,k])=>{const x=1-Q.eff*k;return barra(n+' restante',x,f1(x*100)+'%')}).join('')}
 else if(f=='suspensao'){ttl='Curso das molas';const n=['#e4002b','#f0909f','#17181a','#8d9198'];g=`<svg class="g" viewBox="0 0 214 104">${[8,0,-8].map(q=>hl(50-q*5)+txt(20,54-q*5,q,'end')).join('')}${n.map((c,i)=>poly2(hist.map((q,k)=>[24+k/240*184,50-clamp(q[i],-9,9)*5]),c,1.4)).join('')}${txt(208,102,'cm, últimos 4 s','end')}</svg><div class="key"><span style="--c:${n[0]}">DE</span><span style="--c:${n[1]}">DD</span><span style="--c:${n[2]}">TE</span><span style="--c:${n[3]}">TD</span></div>`}
 else if(f=='freios'){ttl=S.br>.3?'Freando':'Livre';g=['Diant. esq.','Diant. dir.','Tras. esq.','Tras. dir.'].map((n,i)=>barra(n,Q.disco[i]/500,f1(Q.disco[i])+' °C')).join('')}
 else if(f=='direcao'){const w=[0,1].map(i=>v*(1-(sus.k||0)*PX[i]));ttl=abs(st.dirv)<.02?'Em linha reta':st.dirv>0?'Curva à esquerda':'Curva à direita';g=barra('Roda esq.',abs(sus.ang[0])/.7,f1(abs(sus.ang[0]/D),1)+'°')+barra('Roda dir.',abs(sus.ang[1])/.7,f1(abs(sus.ang[1]/D),1)+'°')+barra('Giro esq.',w[0]/190,f1(w[0],1)+' km/h','#17181a')+barra('Giro dir.',w[1]/190,f1(w[1],1)+' km/h','#17181a')}
 else if(f=='combustivel')g=barra('Tanque',Q.fuel/55,f1(Q.fuel,1)+' L','#e0a92c')+barra('Vazão',Q.co/45,f1(Q.co,1)+' L/h')+barra('Consumo',Q.kml/20,v>3?f1(min(99,Q.kml),1)+' km/L':'parado','#17181a')+'<p class="note">Estimado para etanol.</p>';
 else if(f=='ar'){const on=st.ac&&env.motor&&ASM.arref.on;ttl=on?'Ligado':'Desligado';g=barra('Alta pressão',on?.62:.25,on?'~15 bar':'~6 bar')+barra('Baixa pressão',on?.12:.25,on?'~3 bar':'~6 bar','#2c86d8')+`<div class="seg"><button data-ac="1" aria-pressed="${st.ac}">${st.ac?'Desligar':'Ligar'} o ar</button></div><p class="note">Pressões típicas do R-134a, não medidas neste carro.</p>`}
 else if(f=='eletrica'){const r=S.we>500&&env.motor;ttl=r?'Alternador gerando':'Só a bateria';g=barra('Tensão',(r?14.2:12.6)/16,r?'14,2 V':'12,6 V')+barra('Alternador',r?S.we*MO_ALT/18000:0,f1(r?S.we*MO_ALT:0)+' rpm','#17181a')}
 return h+(ttl?`<h2>${ttl}</h2>`:'')+g+`<p>${s_[f]||s[2]}</p>`}
const s_={},MO_ALT=6.5/2.7;let ctxH='';
function painel(){const v=abs(CA.kmh()),g=S.sh?S.sh.b:S.gear;$('o-big').textContent=f1(S.we/10)*10||0;$('o-big').textContent=Math.round(S.we/10)*10;$('rbar').style.width=clamp(S.we/6500)*100+'%';
 $('cy-n').textContent=S.sh?'Trocando':'Marcha';$('cy-a').textContent=S.L>.9?'conversor travado':'conversor fluido';$('nm').textContent=!ASM.cambio.on?'Sem câmbio':!ASM.motor.on?'Sem motor':S.sel=='P'?'Estacionado':gN(g);[...$('els').children].forEach((e,i)=>e.className=S.P[EL[i]]>.5?'on':'');
 $('v-v').textContent=f1(v);$('vbar').style.width=clamp(v/190)*100+'%';$('v-c').textContent=S.wR<-20?'para trás':abs(S.a)<.15?'constante':(S.a>0?'acelerando ':'freando ')+f1(abs(S.a),1)+' m/s²';$('m-v').textContent=f1(v);$('m-r').textContent=Math.round(S.we/10)*10;$('m-g').textContent=$('nm').textContent;
 $('o-thr').textContent=f1(S.th*100)+'%';const d=+$('dir').value;$('o-dir').textContent=d?abs(d)+'% '+(d<0?'esq.':'dir.'):'reto';$('o-gir').textContent='1/'+giros[$('gir').value];
 if(ov.graf)esquerda();if(st.tab=='painel'&&ov.graf){const h=ctx();if(h!=ctxH){ctxH=h;$('ctx').innerHTML=h}}}

/* ---------- Peças e montagem ---------- */
const TX=CA.INFO,fn={CAMBIO:['Câmbio AT6']};
function info(){const id=st.sel,p=PC[id],c=TX[id];const t=p?.txt;$('info').innerHTML=p?`<h2>${p.name}</h2><p>${t.f||''}</p><h3>Como funciona</h3><p>${t.h||''}</p><h3>Material e números</h3><p>${t.m||''}</p><h3>Defeitos comuns</h3><p>${t.x||''}</p><div class="row"><button id="b-iso" aria-pressed="${st.iso}">Isolar</button><button id="b-clr">Limpar</button></div>`:c?`<h2>${c[0]}</h2><p>${c[1]}</p><div class="row"><button id="b-clr">Limpar</button></div>`:`<h2>${SYS[st.foco][1]}</h2><p>${SYS[st.foco][2]}</p><p class="note">Clique em uma peça no modelo ou na lista.</p>`;
 if($('b-iso'))$('b-iso').onclick=()=>{st.iso=!st.iso;look();info()};if($('b-clr'))$('b-clr').onclick=()=>pick(null);
 const bt=(i,n)=>`<button data-id="${i}" class="${i==st.sel?'on':''}">${n}</button>`,f=st.foco;let h='';if(f=='cambio')h+='<h3>Dentro do câmbio</h3>'+Object.entries(TX).map(([k,q])=>bt(k,q[0])).join('');
 for(const k in SYS){if(k=='geral'||f!='geral'&&f!=k||k=='cambio'&&f!='cambio')continue;const q=Object.keys(PC).filter(i=>f=='geral'?PC[i].grp[0]==k:PC[i].grp.includes(k));if(q.length)h+=`<h3>${SYS[k][1]}</h3>`+q.map(i=>bt(i,PC[i].name)).join('')}
 if(f=='geral')h+='<h3>Carroceria</h3>'+Object.keys(PC).filter(i=>PC[i].grp[0]=='carroceria').map(i=>bt(i,PC[i].name)).join('');$('list').innerHTML=h}
function pick(id){st.sel=id;if(!id)st.iso=false;if(id&&st.foco!='geral'&&PC[id]&&!PC[id].grp.includes(st.foco)){st.foco='geral';sysB()}if(id&&st.tab!='pecas')setTab('pecas');look();info();if(id){$('p-pecas').scrollTop=0;if(!wide())scrollBy({top:$('p-pecas').getBoundingClientRect().top-stage.offsetHeight-38,behavior:reduce?'auto':'smooth'})}}
$('list').onclick=e=>{const b=e.target.closest('button');if(b)pick(b.dataset.id==st.sel?null:b.dataset.id)};
function mont(){const all=Object.values(ASM).every(a=>a.on);$('p-mont').innerHTML=`<h2>Montar e desmontar</h2><p>Retire um conjunto e veja o que o carro perde. Encaixe de volta para integrar.</p><div class="row"><button data-k="*">${all?'Desmontar tudo':'Montar tudo'}</button></div>`+Object.entries(ASM).map(([k,a])=>`<div class="as"><div><b>${a[0]}</b><button data-k="${k}" aria-pressed="${!a.on}" class="r">${a.on?'Retirar':'Encaixar'}</button></div><p>${a[1]}</p></div>`).join('')}
$('p-mont').onclick=e=>{const k=e.target.dataset.k;if(!k)return;if(k=='*'){const on=!Object.values(ASM).every(a=>a.on);for(const a of Object.values(ASM))a.on=on}else ASM[k].on=!ASM[k].on;if(ASM.arref.on){Q.T=min(Q.T,95);Q.dead=false}if(ASM.motor.on&&S.we<300)S.we=800;
 if(st.foco!='geral'){st.foco='geral';sysB();look()}const some=Object.values(ASM).some(a=>!a.on);cur=some?'mont':'geral';view(cur);mont();aviso()};
function aviso(){const m=[];if(!ASM.motor.on)m.push('sem motor não há força');else if(!ASM.cambio.on)m.push('sem câmbio a força não chega às rodas');if(!ASM.susp.on)m.push('sem rodas o carro não anda');if(!ASM.arref.on&&ASM.motor.on)m.push('sem radiador o motor vai superaquecer');if(!ASM.escape.on&&ASM.motor.on)m.push('os poluentes saem sem tratamento');const t=m.join('; ');say(t&&t[0].toUpperCase()+t.slice(1)+'.',8)}

/* ---------- Câmeras ---------- */
const VS={geral:[[430,190,610],[0,74,0],420],motor:[[70,46,150],[-14,62,146],104],cambio:[[74,34,112],[28,36,142],76],arref:[[-96,60,170],[-8,62,150],128],escape:[[-330,210,90],[-20,44,-15],400],suspensao:[[330,120,430],[0,50,0],380],freios:[[330,150,430],[0,50,0],380],direcao:[[150,95,210],[8,60,98],190],combustivel:[[300,190,-270],[0,50,20],330],ar:[[130,75,190],[2,64,138],140],eletrica:[[170,110,210],[10,66,130],170],
 frente:[[0,40,700],[0,72,60],230],lado:[[700,40,0],[0,72,0],450],tras:[[-330,190,-640],[0,68,0],470],baixo:[[230,-300,330],[0,40,0],470],topo:[[1,700,30],[0,40,0],470],mont:[[430,250,610],[20,85,30],680]};
const CN={geral:'Geral',frente:'Frente',lado:'Lateral',tras:'Traseira',baixo:'Por baixo',topo:'De cima'};let cur='geral',fly=null;
const wide=()=>innerWidth>760,colW=()=>wide()&&!$('app').classList.contains('hide')?$('L').offsetWidth:0;
function view(k){cur=k;const[o,t,w]=VS[k],W=max(200,stage.clientWidth-2*colW()),H=stage.clientHeight*(wide()?.74:.86),tn=Math.tan(15*D),v=new T.Vector3(...o),dir=v.clone().normalize(),a=stage.clientHeight/2/tn,d=max(w*a/W,(k=='baixo'||k=='topo'?w:w*(k=='lado'||k=='frente'?.4:.52))*a/H);
 const tt=new T.Vector3(...t);fly={p:dir.multiplyScalar(d).add(tt),t:tt,n:0,p0:cam.position.clone(),t0:orb.target.clone()};bars()}
orb.addEventListener('start',()=>fly=null);

/* ---------- Botões ---------- */
const b=(a,n,on,r='')=>`<button class="${r}" ${a} aria-pressed="${!!on}">${n}</button>`,MD={raiox:'Vidro',corte:'Corte',completo:'Sólido'},OV={rot:'Rótulos',flu:'Fluidos',graf:'Gráficos'};
function bars(){$('opt').innerHTML='<p class="cap">Câmera</p><div class="bt">'+Object.entries(CN).map(([k,n])=>b(`data-v="${k}"`,n,cur==k)).join('')+'</div><p class="cap">Carroceria</p><div class="bt">'+Object.entries(MD).map(([k,n])=>b(`data-m="${k}"`,n,st.modo==k)).join('')+Object.entries(CR.CORES).map(([n,c])=>`<button class="sw" data-c="${n}" aria-label="Cor ${n}" title="${n}" aria-pressed="${st.cor==n}" style="background:${c}"></button>`).join('')+'</div><p class="cap">Mostrar</p><div class="bt">'+Object.entries(OV).map(([k,n])=>b(`data-o="${k}"`,n,ov[k],'r')).join('')+b('data-x="ac"','Ar-cond.',st.ac,'r')+b('data-x="len"','Câmera lenta',st.lenta,'r')+b('data-x="frio"','Partida a frio')+b('data-x="src"','Fontes')+'</div>';paineis()}
$('opt').onclick=e=>{const q=e.target.closest('button')?.dataset;if(!q)return;if(q.v)view(q.v);else if(q.m){st.modo=q.m;if(q.m=='completo'&&st.foco!='geral')$('sys').querySelector('[data-s=geral]').click();look();bars()}else if(q.c){st.cor=q.c;CR.pinta(CR.CORES[q.c]);bars()}else if(q.o){ov[q.o]=!ov[q.o];bars()}else if(q.x=='ac'){st.ac=!st.ac;bars()}else if(q.x=='len'){st.lenta=!st.lenta;bars()}else if(q.x=='frio'){Q.T=Q.cat=Q.rad=25;Q.ab=Q.fan=0;Q.dead=false;if(ASM.motor.on)S.we=max(S.we,900);say('Motor e catalisador a 25 °C. Acompanhe em Arrefecimento e Escape.',7)}else if(q.x=='src')$('about').showModal()};
$('ax').onclick=()=>$('about').close();$('about').onclick=e=>{if(e.target===$('about'))$('about').close()};
$('ctx').onclick=e=>{if(e.target.dataset.ac){st.ac=!st.ac;bars()}};
function sysB(){$('sys').innerHTML=Object.entries(SYS).map(([k,s])=>b(`data-s="${k}"`,s[0],st.foco==k)).join('')}
$('sys').onclick=e=>{const k=e.target.dataset.s;if(!k)return;st.foco=k;st.sel=null;st.iso=false;sysB();look();info();ctxH='';paineis();if(st.tab=='mont')setTab('painel');view(k)};
const TB={painel:'Painel',pecas:'Peças',mont:'Montagem'};function setTab(t){st.tab=t;$('tabs').innerHTML=Object.entries(TB).map(([k,n])=>`<button role="tab" data-t="${k}" aria-selected="${k==t}">${n}</button>`).join('');if(t=='mont')mont();paineis()}
$('tabs').onclick=e=>{const t=e.target.dataset.t;if(t){setTab(t);if(t=='pecas')info()}};
function paineis(){for(const e of document.querySelectorAll('.dg'))e.hidden=!ov.graf;$('app').dataset.dg=['suspensao','freios','direcao'].includes(st.foco)?'peso':'biela';$('cy').hidden=st.tab!='painel';$('ctx').hidden=st.tab!='painel'||!ov.graf;$('p-pecas').hidden=st.tab!='pecas';$('p-mont').hidden=st.tab!='mont'}
const selB=()=>$('sel').innerHTML=['P','R','N','D','M'].map(g=>b(`data-g="${g}"`,g,S.sel==g)).join('');
$('sel').onclick=e=>{const g=e.target.dataset.g;if(!g)return;const v=CA.kmh();if(abs(v)>3&&(g=='P'||g=='R'&&v>0||'DM'.includes(g)&&v<0))return say('Pare o carro antes: em movimento o câmbio recusa essa posição.');S.sel=g;selB()};
const PI_=['Lisa','Lombadas','Buracos','Subida'],pisB=()=>$('pista').innerHTML=PI_.map(g=>b(`data-p="${g}"`,g,st.pista==g)).join('');$('pista').onclick=e=>{const p=e.target.dataset.p;if(!p)return;st.pista=p;sus.s=0;pisB();if(p=='Subida')say('Subida de 10%. O chão continua plano na tela; a força é calculada.',5);else if(p!='Lisa'&&abs(CA.kmh())>50)say('Reduza a velocidade: 20 a 30 km/h mostra melhor o movimento.',5)};
const man=d=>{if(S.sel!='M')return say('Selecione M para trocar manualmente.',3);const m=CA.trocar(d);if(m)say(m,3)};$('gup').onclick=()=>man(1);$('gdn').onclick=()=>man(-1);
$('play').onclick=()=>st.playing=!st.playing;const bk=x=>{st.brk=x;$('brk').setAttribute('aria-pressed',!!x);if(x)$('thr').value=0};$('brk').onpointerdown=e=>{e.target.setPointerCapture(e.pointerId);bk(1)};$('brk').onpointerup=$('brk').onpointercancel=()=>bk(0);$('brk').onkeydown=e=>{if(e.key==' '||e.key=='Enter'){e.preventDefault();bk(1)}};$('brk').onkeyup=()=>bk(0);$('brk').oncontextmenu=e=>e.preventDefault();$('brk').style.cssText='touch-action:none;user-select:none;-webkit-user-select:none';
$('dir').ondblclick=()=>$('dir').value=0;$('dir').oninput=()=>{if(abs($('dir').value)<6)$('dir').value=0};
const hide=h=>{$('app').classList.toggle('hide',h);$('show').hidden=!h};$('show').onclick=()=>hide(false);
addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey||$('about').open)return;const k=e.key;if(k.toLowerCase()=='h')hide(!$('app').classList.contains('hide'));if(k=='Escape')pick(null);if(e.target.closest('input,button'))return;if(k==' '){e.preventDefault();st.playing=!st.playing}if(k=='ArrowUp'){e.preventDefault();st.keyUp=1}if(k=='ArrowDown'){e.preventDefault();bk(1)}if(k=='ArrowLeft'||k=='ArrowRight'){e.preventDefault();$('dir').value=+$('dir').value+(k=='ArrowLeft'?-10:10)}if(k=='+'||k=='=')man(1);if(k=='-')man(-1)});
addEventListener('keyup',e=>{if(e.key=='ArrowUp'&&st.keyUp){st.keyUp=0;$('thr').value=0}if(e.key=='ArrowDown'&&st.brk)bk(0)});
$('leg').innerHTML=[['Ar','#1f7ae0'],['Combustível','#e09a12'],['Líquido quente','#e0302a'],['Líquido frio','#2c86d8'],['Escape sem tratar','#ff6a1a'],['Escape tratado','#7e8b99']].map(([n,c])=>`<span style="--c:${c}">${n}</span>`).join('');

/* ---------- Seleção no modelo ---------- */
const rc=new T.Raycaster(),mp=new T.Vector2();function hit(e){const r=ren.domElement.getBoundingClientRect();mp.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);rc.setFromCamera(mp,cam);
 const alvo=Object.values(PC).filter(p=>p.g.visible&&p.o>.12&&p.name!='Carroceria').map(p=>p.g);if(CA.grupo.visible&&(st.foco=='cambio'||st.foco=='geral'))alvo.push(CA.grupo);
 const L=rc.intersectObjects(alvo,true).filter(h=>{for(let o=h.object;o;o=o.parent)if(!o.visible)return false;return h.object.isMesh}).map(h=>{let o=h.object;while(o&&!o.userData.id)o=o.parent;return o?.userData.id}).filter(Boolean).map(i=>i=='carcaca'?'CAMBIO':i);return L.find(i=>PC[i]?PC[i].o>.45:TX[i]&&st.foco=='cambio')||L[0]||null}
let dn=null;const cv=ren.domElement;cv.addEventListener('pointerdown',e=>dn=[e.clientX,e.clientY]);cv.addEventListener('pointerup',e=>{if(dn&&Math.hypot(e.clientX-dn[0],e.clientY-dn[1])<6){const i=hit(e);if(i=='CAMBIO'||i&&TX[i]&&!PC[i]&&st.foco!='cambio')$('sys').querySelector('[data-s=cambio]').click();else if(i||st.sel)pick(i)}dn=null});
let hov=0;cv.onpointermove=e=>{if(e.pointerType!='mouse'||e.buttons||performance.now()-hov<90)return;hov=performance.now();const i=hit(e),t=$('tip'),n=i&&(PC[i]?.name||(st.foco=='cambio'&&TX[i]?.[0])||'Câmbio AT6');t.hidden=!n;cv.style.cursor=n?'pointer':'grab';if(n){t.textContent=n;const r=stage.getBoundingClientRect();t.style.transform=`translate(${min(e.clientX-r.left+14,r.width-t.offsetWidth-6)}px,${max(0,e.clientY-r.top-30)}px)`}};cv.onpointerleave=()=>$('tip').hidden=true;

/* ---------- Rótulos nas laterais, com linha até a peça ---------- */
const bx=new T.Box3(),v3=new T.Vector3(),SUB={bloco:'1.587 cm³, 118 cv',CAMBIO:'6 marchas e ré',radiador:()=>`saída a ${f1(Q.rad)} °C`,silencioso:'abafa o ruído',amort:'McPherson na frente',tanque:'55 litros',cadm:'metade da rotação',corrente:'sincroniza tudo',pistoes:'curso de 82 mm',vira:()=>`${f1(S.we)} rpm`,borboleta:()=>`${f1(S.th*100)}% aberta`,cat:()=>`${f1(Q.cat)} °C`,termostato:()=>`${f1(Q.ab*100)}% aberta`,ventoinha:()=>Q.fanOn?'ligada':'desligada',bagua:'faz circular',colesc:'reúne os 4 cilindros',sondas:'medem oxigênio',tubo:'leva para trás',canister:'segura vapores',eixot:'traseira',bracos:'guiam a roda',semi:'levam força às rodas',discos:()=>`${f1(Q.disco[0])} °C na frente`,freioc:'servo a vácuo',abs:'evita travar',direcao:'pinhão e cremalheira',eps:'ajuda elétrica',compressor:()=>st.ac?'trabalhando':'desligado',evaporador:'gela o ar',condensador:'joga calor fora',bateria:'12 V',alternador:()=>`${f1(S.we*MO_ALT)} rpm`};
const PT={amort:[62,58,126],semi:[52,33,127],rodas:[84,33,127],eixot:[0,34,-103],bracos:[48,22,120],tubo:[0,31,40],linhasf:[21,27,0],linhasac:[40,82,120],chicote:[36,62,60],sondas:[-14,53,172],discos:[69,33,127],mangas:[64,40,118],pistoes:null,corrente:null};
const labs=[];let labF='';function rotulos(){const W=stage.clientWidth,H=stage.clientHeight,w=wide(),g=colW(),on=ov.rot&&!$('app').classList.contains('hide')&&!(st.iso&&st.sel)&&!(st.modo=='completo'&&st.foco=='geral'&&cur!='mont');let ids=on?ROT[st.foco]:[];if(!w)ids=ids.slice(0,4);const key=ids.join()+w;
 if(key!=labF){labF=key;for(const l of labs)l.d.remove();labs.length=0;for(const id of ids){const d=document.createElement('div');d.className='co';d.innerHTML='<b></b><span></span>';d.firstChild.textContent=id=='CAMBIO'?'Câmbio AT6':id=='bloco'?'Motor EC5':PC[id].name;stage.append(d);labs.push({id,d})}}
 if(!labs.length||W-2*g<300){$('lead').innerHTML='';for(const l of labs)l.d.hidden=true;return}
 for(const l of labs){if(PT[l.id]){v3.set(...PT[l.id]);const p=PC[l.id];v3.add(p.g.position);CR.carro.localToWorld(v3)}else{bx.setFromObject(l.id=='CAMBIO'?CA.grupo:PC[l.id].g);bx.getCenter(v3)}v3.project(cam);l.x=(v3.x+1)/2*W;l.y=(1-v3.y)/2*H;l.v=v3.z<1}
 const s=[...labs].sort((a,b)=>a.x-b.x),h=Math.ceil(s.length/2);let out='';for(const[side,a]of[[0,s.slice(0,h)],[1,s.slice(h)]]){a.sort((p,q)=>p.y-q.y);const top=w?64:14,bot=H-(w?165:58),gap=w?44:34;let y=top;a.forEach((l,i)=>{l.ly=max(y,min(l.y-26,bot-(a.length-i)*gap));y=l.ly+max(gap,l.d.offsetHeight+8)});
  for(const l of a){const d=l.d;d.hidden=false;const q=SUB[l.id],t=typeof q=='function'?q():q||'';if(d.lastChild.textContent!=t)d.lastChild.textContent=t;const dw=d.offsetWidth,x=side?W-g-dw-(w?14:8):g+(w?14:8);d.style.transform=`translate(${x.toFixed(1)}px,${l.ly.toFixed(1)}px)`;const yy=l.ly+d.offsetHeight+2;if(l.v)out+=`<path d="M${side?x+dw:x} ${yy.toFixed(1)}H${side?x:x+dw}L${l.x.toFixed(1)} ${l.y.toFixed(1)}"/><circle cx="${l.x.toFixed(1)}" cy="${l.y.toFixed(1)}" r="2.2" fill="#e4002b"/>`}}
 $('lead').innerHTML=out}

/* ---------- Laço ---------- */
let W0=0;const size=()=>{const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;ren.setSize(w,h);cam.aspect=w/h;wide()?cam.setViewOffset(w,h,0,h*.05,w,h):cam.clearViewOffset();cam.updateProjectionMatrix();$('app').style.setProperty('--gap',colW()+'px');if(W0&&abs(W0-w)>50)view(cur);W0=w};const ro=new ResizeObserver(size);
let last=0,pt=0;function frame(now){requestAnimationFrame(frame);const rdt=min(.05,max(0,(now-last)/1000));last=now;st.rdt=rdt;let dt=st.playing?rdt*(st.lenta?.15:1):0;if(dt)passo(dt);if(msgT>0&&(msgT-=rdt)<=0)$('msg').textContent='';pose(dt);
 if(fly){fly.n=reduce?1:min(1,fly.n+rdt/1);const e=1-(1-fly.n)**3;cam.position.lerpVectors(fly.p0,fly.p,e);orb.target.lerpVectors(fly.t0,fly.t,e);if(fly.n>=1)fly=null}orb.update();
 if(now-pt>90){pt=now;painel();const t=st.playing?'Pausar':'Continuar';if($('play').textContent!=t)$('play').textContent=t}rotulos();ren.render(scene,cam)}
function start(d={}){if(d.foco){Object.assign(st,{foco:d.foco,modo:d.modo,tab:d.tab,pista:d.pista,ac:d.ac});for(const i of['thr','dir','gir'])$(i).value=d[i];d.off?.forEach(k=>ASM[k].on=false)}
 sysB();selB();pisB();setTab(st.tab);look();info();size();view(d.foco||'geral');fly.n=.999;cam.position.copy(fly.p);orb.target.copy(fly.t);ro.observe(stage);$('load').remove();requestAnimationFrame(frame)}
const hr=window.claude?.hot;hr?.snapshot?.(()=>({foco:st.foco,modo:st.modo,tab:st.tab,pista:st.pista,ac:st.ac,thr:$('thr').value,dir:$('dir').value,gir:$('gir').value,off:Object.keys(ASM).filter(k=>!ASM[k].on)}));
window.__c={st,S,Q,sus,ASM,CA,env,passo,view,cam,orb,ren,PC,scene,pose,hist};hr?.ready?hr.ready(start):start(hr?.data??{});
