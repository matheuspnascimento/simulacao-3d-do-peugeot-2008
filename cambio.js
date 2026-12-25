/* Câmbio AT6 (Aisin TF-70SC). Adaptado de "Câmbio AT6 em 3D" (simulacao-3d-aisin-tf6).
   Eixo Z local = eixo do câmbio, motor em -Z. No carro o conjunto é girado 90 graus e fica transversal. */
import * as THREE from 'three';
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),mix=(a,b,t)=>a+(b-a)*t,sm=x=>{x=clamp(x);return x*x*(3-2*x)},ease=(dt,tau)=>1-Math.exp(-dt/tau);
const nf=(x,d=0)=>x.toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d}),lin=c=>new THREE.Color(c);
/* ---------- Trem de engrenagens ---------- */
const Z={s1:50,r1:90,p1:20,ss:30,sl:38,r2:78,pl:20,ps:18,ta:96,tb:95,fp:18,fd:67};
const k=1+Z.s1/Z.r1, A=Z.r2/Z.sl, B=Z.r2/Z.ss, FD=Z.tb/Z.ta*Z.fd/Z.fp;
const I={1:k*B,2:k*(A+B)/(1+A),3:k,4:1/(1-(1-1/k)/B),5:1/(1+(1-1/k)/A),6:A/(1+A),R:-k*A};
const CC={1:0,2:A/(1+A),3:1,4:I[4],5:I[5],6:I[6],R:0};           // porta-planetas ÷ coroa de saída
const EL={N:[],1:['C1'],2:['C1','B1'],3:['C1','C3'],4:['C1','C2'],5:['C2','C3'],6:['C2','B1'],R:['C3','B2']};
const speeds=(wt,wR,wc)=>({tur:wt,pt1:wt/k,ss:wc+B*(wR-wc),sl:wc-A*(wR-wc),car:wc,ring:wR});
const NAME={eng:'Motor e bomba',tur:'Turbina',pt1:'Porta-planetas 1',ss:'Sol pequeno',sl:'Sol grande',car:'Porta-planetas 2',ring:'Coroa (saída)'};
const INFO={
conv:['Conversor de torque','A bomba, presa ao motor, lança óleo contra a turbina, presa ao câmbio. Não há ligação rígida: por isso o carro para com o motor ligado. O estator redireciona o óleo e multiplica o torque na arrancada. Em velocidade, a embreagem de bloqueio une motor e turbina e acaba com o escorregamento.'],
pump:['Bomba de óleo','Gira junto com o motor e gera toda a pressão hidráulica. Sem motor ligado não há pressão, e nenhuma embreagem acopla: por isso um automático não pega no tranco.'],
p1:['Planetário simples','A coroa recebe a rotação da turbina e o sol é fixo na carcaça. O porta-planetas sai sempre 1,556 vez mais lento. O câmbio passa a ter duas velocidades de entrada: a da turbina e a reduzida.'],
C1:['Embreagem C1','Liga o porta-planetas 1 (rotação reduzida) ao sol pequeno. É a embreagem das marchas baixas: 1ª, 2ª, 3ª e 4ª.'],
C2:['Embreagem C2','Liga a turbina, sem redução, direto ao porta-planetas 2. É a embreagem das marchas altas: 4ª, 5ª e 6ª.'],
C3:['Embreagem C3','Liga o porta-planetas 1 (rotação reduzida) ao sol grande. Trabalha na 3ª, na 5ª e na ré.'],
B1:['Freio B1','Prende o sol grande na carcaça. Trabalha na 2ª e na 6ª. É igual a uma embreagem de discos, mas um dos lados não gira.'],
B2:['Freio B2','Prende o porta-planetas 2 na carcaça. Trabalha na ré e, na 1ª, apenas quando se quer freio-motor.'],
F1:['Roda livre F1','Catraca mecânica, sem óleo: impede o porta-planetas 2 de girar para trás e o deixa livre para a frente. Segura a 1ª sozinha e solta sozinha na passagem para a 2ª. Em desaceleração na 1ª em D, ela libera e não há freio-motor.'],
rav:['Conjunto Ravigneaux','Dois sóis, satélites curtos e longos, um porta-planetas e uma só coroa, que é a saída. Escolhendo quais duas peças são movidas ou presas, obtêm-se as seis marchas e a ré.'],
vb:['Corpo de válvulas','O cérebro hidráulico. Solenoides comandados pela central dosam o óleo de cada embreagem e freio. No desenho, a linha de cada elemento fica vermelha quando recebe pressão. Posição e caminho das linhas são ilustrativos: no câmbio real, o óleo de C1, C2 e C3 passa por dentro de eixos e tambores.'],
cs:['Eixo intermediário','Leva a rotação da coroa para o diferencial, paralelo ao câmbio, porque motor e câmbio são transversais.'],
dif:['Diferencial','Última redução, de 3,683. Divide o torque entre as duas semiárvores e permite que as rodas girem em velocidades diferentes nas curvas.']};
const GX={
N:['Neutro','Nenhum elemento está acoplado. A turbina e o planetário simples giram, mas a rotação não chega à coroa de saída. Em P, além disso, uma trava mecânica prende a saída.'],
1:['1ª marcha: 4,044','C1 move o sol pequeno com rotação reduzida. O porta-planetas 2 tenta girar para trás e a roda livre F1 o segura. Com os eixos dos satélites parados, vale a divisão dos dentes: 1,556 × 78 ÷ 30 = 4,044.'],
2:['2ª marcha: 2,371','C1 continua movendo o sol pequeno. B1 prende o sol grande e obriga os satélites a rolar sobre ele. O porta-planetas 2 passa a andar para a frente e soma rotação à coroa: 2,371.'],
3:['3ª marcha: 1,556','C1 e C3 movem os dois sóis à mesma rotação. Os satélites travam e o Ravigneaux gira em bloco. Só sobra a redução do planetário simples: 1 + 50 ÷ 90 = 1,556.'],
4:['4ª marcha: 1,159','C1 mantém o sol pequeno na rotação reduzida e C2 leva o porta-planetas 2 direto à rotação da turbina. A coroa fica entre as duas velocidades, um pouco abaixo da turbina: 1,159.'],
5:['5ª marcha: 0,852','C2 move o porta-planetas 2 na rotação da turbina e C3 move o sol grande mais devagar. Como o sol grande atrasa, a coroa adianta: gira mais rápido que o motor. É sobremarcha.'],
6:['6ª marcha: 0,672','C2 move o porta-planetas 2 e B1 prende o sol grande. Os satélites rolam sobre o sol parado e aceleram a coroa: 78 ÷ (78 + 38) = 0,672. O planetário simples gira sem carga.'],
R:['Ré: 3,193','C3 move o sol grande e B2 prende o porta-planetas 2. Entre o sol grande e a coroa há um só satélite, o longo, e o sentido inverte. Na 1ª são dois satélites, por isso não inverte: 1,556 × 78 ÷ 38 = 3,193.']};
const ORD=['R','N',1,2,3,4,5,6];
/* ---------- Troca: funções puras da posição p (0..1) ---------- */
const seg=(p,pts)=>{for(let i=1;i<pts.length;i++)if(p<=pts[i][0]){const[a,x]=pts[i-1],[b,y]=pts[i];return mix(x,y,(p-a)/(b-a))}return pts[pts.length-1][1]};
const kindOf=(a,b)=>a==='N'?'in':b==='N'?'out':b>a?'up':'down';
const CUR={
 up:{on:[[0,0],[.2,.15],[.45,.55],[.85,.7],[1,1]],off:[[0,1],[.2,.6],[.45,0],[1,0]],s:[.45,.85]},
 down:{on:[[0,0],[.2,.12],[.65,.15],[.85,.7],[1,1]],off:[[0,1],[.2,.4],[.65,.25],[.8,0],[1,0]],s:[.2,.7]},
 in:{on:[[0,0],[.3,.15],[.85,.6],[1,1]],off:[[0,0],[1,0]],s:[.3,.85]},
 out:{on:[[0,0],[1,0]],off:[[0,1],[.5,0],[1,0]],s:[.35,1]}};
const at=(kd,p)=>{const c=CUR[kd];return{on:seg(p,c.on),off:seg(p,c.off),s:sm((p-c.s[0])/(c.s[1]-c.s[0]))}};
const nm=g=>g==='N'?'N':g==='R'?'Ré':g+'ª',lst=a=>a.join(' e ');
const parts=(a,b)=>({off:EL[a].filter(e=>!EL[b].includes(e)),on:EL[b].filter(e=>!EL[a].includes(e)),keep:EL[a].filter(e=>EL[b].includes(e))});
const phase=(a,b,p)=>{const kd=kindOf(a,b),q=parts(a,b),on=lst(q.on),off=lst(q.off),kp=lst(q.keep);
 if(kd==='in'){if(p<.3)return['Enchimento',`O óleo enche ${on}. Os discos encostam, mas ainda patinam. O carro está parado.`];if(p<.85)return['Acoplamento',`${on} aperta e freia a turbina até parar, porque ela agora está ligada às rodas. Quem absorve a diferença para o motor é o conversor. É o leve tranco ao engatar.`];return['Pronto','Pressão total. Soltando o freio, o óleo do conversor já empurra o carro.']}
 if(kd==='out'){if(p<.5)return['Esvaziamento',`O óleo sai de ${off}, as molas afastam os discos e a ligação com as rodas se desfaz.`];return['Desacoplado','A turbina volta a acompanhar o motor e nenhum torque chega às rodas.']}
 const o=a==1?'F1':off;
 if(kd==='up'){if(p<.2)return['1. Enchimento',`${on} recebe óleo e os discos encostam sem transmitir quase nada. ${kp} continua acoplado durante toda a troca.`];
  if(p<.45)return['2. Transferência de torque',a==1?`${on} começa a segurar carga. F1 vai ficando aliviada: não precisa de comando para soltar.`:`${on} assume a carga enquanto ${o} perde pressão. As rotações ainda não mudaram: só muda quem carrega o torque.`];
  if(p<.85)return['3. Mudança de rotação',`${on} patina e puxa a turbina para a rotação da nova marcha. O giro do motor cai; a velocidade do carro quase não muda.${a==1?' O porta-planetas 2 começa a girar e F1 solta sozinha.':''}`];
  return['4. Travamento',`Acabou o escorregamento em ${on} e a pressão sobe ao máximo. As rodas nunca ficaram sem tração.`]}
 const n=b==1?'F1':on;
 if(p<.2)return['1. Alívio',`${off} perde pressão e começa a patinar. ${kp} continua acoplado.`];
 if(p<.65)return['2. Subida de rotação',`Com ${off} patinando de forma controlada, motor e turbina ficam livres para subir até a rotação da marcha mais baixa.`];
 if(p<.85)return['3. Captura',b==1?'O porta-planetas 2 para e tenta voltar: a roda livre F1 o trava no instante exato, sem comando hidráulico.':`As rotações se igualaram e ${n} fecha quase sem patinar, enquanto ${off} termina de abrir.`];
 return['4. Travamento',`${n} segura toda a carga. Mais torque nas rodas, com o motor em giro mais alto.`]};
/* ---------- Estado e dinâmica longitudinal ---------- */
export const S={gear:'N',sel:'D',we:800,wt:0,wR:0,wc:0,L:0,P:{C1:0,C2:0,C3:0,B1:0,B2:0,F1:0},sh:null,th:0,br:0,cool:0,free:false,a:0,te:0,mode:'D'};
export const env={motor:true,cambio:true,trava:false,rampa:0,ar:0,pot:1},fluxo={on:true};
const start=b=>{const a=S.gear;if(a===b)return;S.sh={a,b,kd:kindOf(a,b),p:0,wtN:S.wt}};
const done=()=>{S.gear=S.sh.b;S.sh=null;S.cool=.7};
const press=()=>{const P=S.P;for(const e in P)P[e]=0;
 if(S.sh){const{a,b,kd,p}=S.sh,c=at(kd,p),q=parts(a,b);q.keep.forEach(e=>P[e]=1);q.on.forEach(e=>P[e]=c.on);q.off.forEach(e=>P[e]=c.off);
  if(a==1)P.F1=kd==='out'?c.off:clamp(1-c.s*25);if(b==1)P.F1=clamp((c.s-.96)*25);return c}
 EL[S.gear].forEach(e=>P[e]=1);if(S.gear==1){if(S.sel==='M')P.B2=1;P.F1=S.free?0:1}};
const kin=()=>{const c=press();if(S.sh){const{a,b}=S.sh,ta=a==='N'?S.sh.wtN:I[a]*S.wR,tb=b==='N'?S.we*.97:I[b]*S.wR,ca=a==='N'?0:CC[a],cb=b==='N'?ca:CC[b];S.wt=mix(ta,tb,c.s);S.wc=mix(ca,cb,c.s)*S.wR;return c}
 if(S.gear!=='N'&&!S.free){S.wt=I[S.gear]*S.wR;S.wc=CC[S.gear]*S.wR}else if(S.free)S.wc=(B*S.wR-S.wt/k)/(B-1)};
/* Curva de torque: 16,1 kgfm (158 N·m) a 4.750 rpm e 118 cv a 5.750 rpm são da ficha; o resto é estimado */
export const TQ=[[0,90],[750,110],[1500,130],[2500,142],[3500,150],[4750,158],[5750,144],[6300,120],[7000,60]],MR=.318,KM=2*Math.PI*MR*60/1000,W=Math.PI/30,torque=n=>seg(n,TQ);
const MASSA=1236+75,MEF=MASSA*1.1,CDA=.69,ROL=145,FREIO=9500;
export const kmh=()=>S.wR/FD*KM;
export function dirigir(dt){const n=Math.max(1,Math.ceil(dt/.002)),h=dt/n;let a=0;for(let j=0;j<n;j++)a+=step(h);S.a=a/n}
export const trocar=d=>{if(S.sel!=='M'||S.sh||!(S.gear>=1))return'';const g=S.gear+d;if(g<1||g>6)return'';const r=I[g]*S.wR;if(d<0&&r>6200)return`Redução recusada: o motor iria a ${nf(r)} rpm.`;if(d>0&&r<850)return'Velocidade baixa demais para a próxima marcha.';start(g);return''};
function step(h){S.cool-=h;const f=S.th;
 if(S.sh){S.sh.p+=h/.55;if(S.sh.p>=1){S.sh.p=1;done()}}
 else{const g=S.gear,want=!env.motor||!env.cambio||S.sel==='P'||S.sel==='N'?'N':S.sel==='R'?'R':'F';
  if(want==='F'){if(g==='R')start('N');else if(g==='N'){let x=1;while(x<6&&I[x]*S.wR>3000)x++;start(x)}
   else{const r=I[g]*S.wR;if(S.sel==='D'){if(S.cool<0){if(g<6&&r>Math.min(5900,1700+4000*f+env.rampa*6000))start(g+1);else if(g>1&&r<950+2000*f**1.3+env.rampa*6000)start(g-1)}}
    else if(S.cool<0){if(g<6&&r>6150)start(g+1);else if(g>1&&r<850)start(g-1)}}}
  else if(g!==want)start(g!=='N'&&want==='R'?'N':want)}
 const g=S.gear,sr=S.wt/Math.max(S.we,300),lk=env.cambio&&!S.sh&&g>=3&&S.wt>1350&&f<.92;S.L+=((lk?1:0)-S.L)*ease(h,.15);
 const kr=S.we/1000,ce=env.cambio?22*kr*kr*(sr<=1?clamp((1-sr)/.25):-clamp((sr-1)/.25)):0,tr=sr<.86?1+.95*(1-sr/.86):1,tl=env.cambio?S.L*clamp(30*(S.we-S.wt)*W,-220,220):0;
 let te=f*env.pot*(S.we>6300?0:torque(S.we))-(1-f)*(15+.005*S.we)-env.ar;if(S.we<800)te+=(800-S.we);
 if(env.motor)S.we=Math.max(300,S.we+(te-ce-tl)/.15*h/W);else{S.we=0;te=0}S.te=te;
 let tt=env.motor?ce*(ce>0?tr:1)+tl:0,ratio=0;
 if(S.sh){const c=at(S.sh.kd,S.sh.p),ia=S.sh.a==='N'?0:I[S.sh.a],ib=S.sh.b==='N'?0:I[S.sh.b];ratio=mix(ia,ib,c.s)*(S.sh.kd==='down'?.75:.9)}
 else if(g!=='N')ratio=I[g];
 const ow=g==1&&!S.sh&&S.sel==='D';S.free=ow&&S.wR>0&&S.we<I[1]*S.wR-1;
 if(S.free){S.wt+=(Math.min(S.we,I[1]*S.wR)-S.wt)*ease(h,.1);ratio=0}
 if(g==='N'&&!S.sh)S.wt+=((env.cambio?S.we*.97:0)-S.wt)*ease(h,.2);
 const v=S.wR/FD*W*MR,grade=MASSA*9.81*Math.sin(Math.atan(env.rampa)),F=(env.cambio?tt*ratio*FD*.84/MR:0)-grade,hold=S.br*FREIO+ROL,res=.5*1.2*CDA*v*v+(Math.abs(v)>.01?hold:0);
 let nv=v+(F-Math.sign(v)*res)/MEF*h;if((v!==0&&nv*v<0||v===0)&&Math.abs(F)<hold)nv=0;if(env.trava||S.sel==='P'&&env.cambio&&Math.abs(v)<.6)nv=0;
 S.wR=nv/MR/W*FD;kin();return(nv-v)/h}
const root=new THREE.Group();root.rotation.y=Math.PI/2;
/* materiais: 0 aço inteiro, 1 tambor escuro, 2 aço cortável */
const planes=[new THREE.Plane(new THREE.Vector3(0,-1,0),0),new THREE.Plane(new THREE.Vector3(0,0,-1),0)];
const cap=m=>{m.side=2;m.clipIntersection=true;m.clippingPlanes=planes;m.shadowSide=2;m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <dithering_fragment>','#include <dithering_fragment>\nif(!gl_FrontFacing)gl_FragColor=vec4(pow(diffuse*.5+emissive*.4+.035,vec3(.4545)),opacity);')};return m};
const std=(c,me,ro)=>new THREE.MeshStandardMaterial({color:lin(c),metalness:me,roughness:ro});
const STEEL='#c3c8cd',DARK='#191c20',mem=['eng','tur','pt1','ss','sl','car','ring','fix','sta'];
const M={};for(const m of mem)M[m]=[std(STEEL,.92,.3),cap(std(DARK,.72,.36)),cap(std(STEEL,.92,.32))];
M.sta[0].color=lin('#80868d');const DK=std(DARK,.72,.36),RUB=std('#17191b',.05,.85);
const G={};for(const m of mem){G[m]=new THREE.Group();root.add(G[m])}
const picks=[];const reg=(o,id)=>{o.userData.id=id;o.castShadow=true;o.receiveShadow=true;picks.push(o);return o};
const put=(m,geo,id,cl=0,par,mat)=>{const o=reg(new THREE.Mesh(geo,mat||M[m][cl]),id);(par||G[m]).add(o);return o};
const circ=(p,r,x=0,y=0)=>(p.absarc(x,y,r,0,Math.PI*2,false),p);
const lathe=(pts,z=0)=>{const n=pts.length,p=[];for(let i=0;i<n;i++){const a=pts[i],b=pts[(i+1)%n];p.push(new THREE.Vector2(...a),new THREE.Vector2(...b))}
 const g=new THREE.LatheGeometry(p,Math.max(...pts.map(q=>q[0]))<.5?36:96);let ar=0;for(let i=0;i<n;i++){const a=pts[i],b=pts[(i+1)%n];ar+=a[0]*b[1]-b[0]*a[1]}
 const q=g.index.array,P=g.attributes.position,A3=new THREE.Vector3(),B3=new THREE.Vector3(),C3=new THREE.Vector3();
 /* confere o sentido das faces numa parede vertical externa */
 let vol=0;for(let i=0;i<q.length;i+=3){A3.fromBufferAttribute(P,q[i]);B3.fromBufferAttribute(P,q[i+1]);C3.fromBufferAttribute(P,q[i+2]);vol+=A3.dot(B3.cross(C3))}
 if(vol<0){for(let i=0;i<q.length;i+=3){const t=q[i];q[i]=q[i+1];q[i+1]=t}g.computeVertexNormals()}
 g.rotateX(Math.PI/2);g.translate(0,0,z);return g};
const ann=(r0,r1,l,z)=>{const c=Math.min(.03,l/4,(r1-r0)/4),e=1e-4;return lathe(r0>0?[[r0+c,0],[r1-c,0],[r1,c],[r1,l-c],[r1-c,l],[r0+c,l],[r0,l-c],[r0,c]]:[[e,0],[r1-c,0],[r1,c],[r1,l-c],[r1-c,l],[e,l]],z)};
const ext=(sh,len,z,cs=40,bv=.018)=>{const g=new THREE.ExtrudeGeometry(sh,bv?{depth:len-2*bv,bevelEnabled:true,bevelThickness:bv,bevelSize:bv,bevelOffset:-bv,bevelSegments:1,curveSegments:cs}:{depth:len,bevelEnabled:false,curveSegments:cs});g.translate(0,0,z+bv);return g};
const teeth=(p,n,m,inn)=>{const r=n*m/2,a=2*Math.PI/n,ro=inn?r+m*1.1:r-m*1.1,ti=inn?r-m*.85:r+m*.85;for(let i=0;i<n;i++)for(const[d,q]of[[-.37,ro],[-.24,r],[-.12,ti],[.12,ti],[.24,r],[.37,ro]]){const t=(i+d)*a,x=q*Math.cos(t),y=q*Math.sin(t);i||d>-.3?p.lineTo(x,y):p.moveTo(x,y)}p.closePath();return p};
const gear=(n,m,len,z,h,hl)=>{const s=teeth(new THREE.Shape(),n,m);if(h)s.holes.push(circ(new THREE.Path(),h));if(hl)for(let i=0;i<hl[0];i++){const t=2*Math.PI*i/hl[0];s.holes.push(circ(new THREE.Path(),hl[2],hl[1]*Math.cos(t),hl[1]*Math.sin(t)))}return ext(s,len,z,24,.014)};
const ringG=(n,m,R,len,z)=>{const s=circ(new THREE.Shape(),R);s.holes.push(teeth(new THREE.Path(),n,m,true));return ext(s,len,z,90,0)};
const T=Math.PI*2,u=.05,RED=lin('#e0102a'),mark=new THREE.MeshBasicMaterial({color:lin('#e0102a'),toneMapped:false});
const dot=(m,r,z,s=.09)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(s*2.8,s,.03),mark);o.position.set(r,0,z);G[m].add(o)};
const hexG=new THREE.CylinderGeometry(.085,.085,.1,6);hexG.rotateX(Math.PI/2);const bolts=(par,r,z,n,mt,s=1)=>{for(let i=0;i<n;i++){const o=new THREE.Mesh(hexG,mt);o.scale.set(s,s,s);o.position.set(r*Math.cos(T*i/n),r*Math.sin(T*i/n),z);par.add(o)}};
const mE=(Na,ta,Nb,f)=>f+Math.PI+(Na*(f-ta)-Math.PI)/Nb, mI=(Np,tp,Nr,f)=>f-(Np*(f-tp)+Math.PI)/Nr;
const balls=(par,r,z,n)=>{const g=new THREE.SphereGeometry(.09,14,10);for(let i=0;i<n;i++){const o=new THREE.Mesh(g,M.fix[0]);o.position.set(r*Math.cos(T*i/n),r*Math.sin(T*i/n),z);par.add(o)}};
/* conversor */
put('eng',gear(118,.0425,.12,-11.35,.3,[8,1.55,.32]),'conv',2);put('eng',ann(0,.42,1.1,-12.45),'conv');bolts(G.eng,.72,-11.4,6,DK);
put('eng',ann(.3,2.5,.08,-11.16),'conv',1);put('eng',ann(2.42,2.5,2.2,-11.1),'conv',1);
const half=(r,s)=>{const p=[];for(let i=0;i<=22;i++){const t=Math.PI*i/22;p.push([1.5+r*Math.cos(t),s*r*Math.sin(t)])}for(let i=22;i>=0;i--){const t=Math.PI*i/22;p.push([1.5+(r-.05)*Math.cos(t),s*(r-.05)*Math.sin(t)])}return lathe(p,-9)};
put('eng',half(.9,1),'conv',1);put('tur',half(.82,-1),'conv',2);put('eng',ann(2.36,2.46,.25,-9.05),'conv',1);
const bl=s=>{const h=new THREE.Shape();const q=(r,t)=>[s*Math.max(r*Math.cos(t),t<0?.24:.04),r*Math.sin(t)];for(let i=0;i<=16;i++)h.lineTo(...q(.76,Math.PI/2-Math.PI*i/16));for(let i=0;i<=16;i++)h.lineTo(...q(.3,-Math.PI/2+Math.PI*i/16));return ext(h,.035,0,12,0)};
const vane=(m,g,n)=>{for(let i=0;i<n;i++){const t=T*i/n;put(m,g,'conv',2).applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0,0,1),new THREE.Vector3(Math.cos(t),Math.sin(t),0),new THREE.Vector3(-Math.sin(t),Math.cos(t),0)).setPosition(1.5*Math.cos(t),1.5*Math.sin(t),-9))}};
vane('eng',bl(1),24);vane('tur',bl(-1),25);
put('tur',ann(.2,.74,.12,-9.8),'conv');const lock=put('tur',ann(.3,2.25,.09,0),'conv',2);
{class H extends THREE.Curve{getPoint(t,o=new THREE.Vector3()){const a=T*7*t;return o.set(.17*Math.cos(a),(t-.5)*.95,.17*Math.sin(a))}}const g=new THREE.TubeGeometry(new H(),90,.035,6);
 for(let i=0;i<6;i++){const h=new THREE.Group(),o=reg(new THREE.Mesh(g,M.fix[0]),'conv');o.position.set(1.5,0,-10.28);h.rotation.z=T*(i+.5)/6;h.add(o);G.tur.add(h)}}
put('sta',ann(.48,.72,.34,-9.17),'conv');for(let i=0;i<13;i++){const o=reg(new THREE.Mesh(new THREE.BoxGeometry(.5,.05,.42),M.sta[0]),'conv'),h=new THREE.Group();o.position.x=.95;o.rotation.x=.6;h.position.z=-9;h.rotation.z=T*i/13;h.add(o);G.sta.add(h)}
put('eng',ann(.6,.72,1.2,-8.35),'pump');put('eng',gear(22,.09,.3,-7.6,.7),'pump',0,0,DK);put('fix',ann(1.12,2.9,.4,-7.65),'pump',1);bolts(G.fix,2.6,-7.7,10,M.fix[0]);
put('fix',ann(.29,.42,3.6,-9.2),'p1');put('fix',ann(.4,1.13,.12,-7.25),'pump',1);put('tur',ann(0,.21,17.7,-10.6),'conv');
/* planetário simples */
put('fix',gear(Z.s1,u,1,-5.6,.4,[8,.78,.14]),'p1');
const pf=[],rav=[];const spin=(m,geo,id,r,f,off,arr,src)=>{const o=put(m,geo,id);o.position.set(r*Math.cos(f),r*Math.sin(f),0);arr.push([o,off,src]);const d=new THREE.Mesh(new THREE.BoxGeometry(.17,.07,.02),mark);d.position.set(.28,0,src==='s'?3.11:src==='l'?1.19:-4.59);o.add(d)};
for(let i=0;i<5;i++){const f=T*i/5,r=(Z.s1+Z.p1)/2*u;spin('pt1',gear(Z.p1,u,1,-5.6,.14),'p1',r,f,mE(Z.s1,0,Z.p1,f),pf,'f');put('pt1',ann(0,.12,1.5,-5.95),'p1',0,0,DK).position.set(r*Math.cos(f),r*Math.sin(f),0)}
put('tur',ringG(Z.r1,u,2.42,1,-5.6),'p1',2).rotation.z=mI(Z.p1,mE(Z.s1,0,Z.p1,0),Z.r1,0);
put('tur',ann(2.3,2.42,.3,-4.6),'p1',2);put('tur',ann(.2,2.42,.12,-4.32),'p1',2);
put('pt1',ann(.5,2.6,.12,-6),'p1',1);put('pt1',ann(2.52,2.62,5,-6),'C1',1);put('pt1',ann(2.62,2.7,.12,-5.95),'C1',1);put('pt1',ann(2.62,2.7,.12,-1.15),'C1',1);
/* discos */
const packs=[],SC0=lin('#b9bec3'),FC0=lin('#5d4a3b');
const pack=(id,z0,len,mo,mi,Ro)=>{const n=5,o=[],mk=(r0,r1,out)=>{const s=out?teeth(new THREE.Shape(),24,Ro/12.88):circ(new THREE.Shape(),r1);s.holes.push(out?circ(new THREE.Path(),r0):teeth(new THREE.Path(),24,2*r0/23,true));return ext(s,.055,0,60,0)},go=mk(1.72,Ro,1),gi=mk(1.58,2.36,0),st=cap(std('#b9bec3',.9,.3)),fr=cap(std('#5d4a3b',.1,.85));
 for(let i=0;i<n;i++)for(const[g,m,mt,j]of[[go,mo,st,0],[gi,mi,fr,1]]){const e=reg(new THREE.Mesh(g,mt),id);G[m].add(e);o.push([e,2*i+j])}
 const ps=reg(new THREE.Mesh(ann(1.6,Ro-.12,.12,0),st),id);G[mo].add(ps);packs.push({id,z0,len,o,st,fr,ps,mo,mi})};
const hub=(m,z0,len,web,r0,id)=>{put(m,ann(1.47,1.55,len,z0),id,2);put(m,ann(r0,1.55,.1,web),id,2);dot(m,1.2,web+.115)};
pack('C1',-3.9,1,'pt1','ss',2.5);hub('ss',-3.8,1,-2.88,.3,'C1');put('ss',ann(.26,.38,6,-2.88),'C1');
pack('C3',-2.35,1,'pt1','sl',2.5);hub('sl',-2.25,1,-1.33,.42,'C3');put('sl',ann(.42,.54,2.6,-1.33),'C3');
pack('B1',-.75,.85,'fix','sl',2.85);hub('sl',-.7,.85,.08,.5,'B1');put('fix',ann(2.8,2.95,1.1,-.9),'B1',1);
/* Ravigneaux */
put('sl',gear(Z.sl,u,.8,1.2,.46),'rav');dot('sl',.72,1.19,.07);
const rl=29*u,rs=24*u,dl=Math.acos((rl*rl+rs*rs-(19*u)**2)/(2*rl*rs));let ringOff=0,ssOff=0;
for(let i=0;i<4;i++){const f=T*i/4,tl=mE(Z.sl,0,Z.pl,f),fs=f+dl,L=[rl*Math.cos(f),rl*Math.sin(f)],Q=[rs*Math.cos(fs),rs*Math.sin(fs)],ts=mE(Z.pl,tl,Z.ps,Math.atan2(Q[1]-L[1],Q[0]-L[0]));
 spin('car',gear(Z.pl,u,1.9,1.2,.14),'rav',rl,f,tl,rav,'l');spin('car',gear(Z.ps,u,.8,2.3,.12),'rav',rs,fs,ts,rav,'s');
 for(const[c,z,l]of[[L,.75,2.6],[Q,2.2,1.15]])put('car',ann(0,.115,l,z),'rav',0,0,DK).position.set(...c,0);
 if(!i){ringOff=mI(Z.pl,tl,Z.r2,f);ssOff=mE(Z.ps,ts,Z.ss,fs+Math.PI)}}
put('ss',gear(Z.ss,u,.8,2.3,.3),'rav').rotation.z=ssOff;
put('ring',ringG(Z.r2,u,2.2,1.9,1.2),'rav',2).rotation.z=ringOff;put('ring',gear(Z.ta,u,.8,1.3,2.18),'rav',2);
put('car',ann(.6,1.75,.12,.75),'rav',2);put('car',ann(.28,1.75,.14,3.25),'rav',2);put('car',ann(.26,.44,2.4,3.3),'rav');
pack('B2',3.9,.85,'fix','car',2.85);hub('car',3.85,.9,3.8,.4,'B2');put('fix',ann(2.8,2.95,1.1,3.75),'B2',1);
const rolM=std('#d5d8da',.9,.25);put('car',ann(.4,1.5,.35,5),'F1',2);put('fix',ann(1.74,2.9,.35,5),'F1',1);for(let i=0;i<16;i++)put('fix',ann(0,.11,.33,5.01),'F1',0,0,rolM).position.set(1.62*Math.cos(T*i/16),1.62*Math.sin(T*i/16),0);
pack('C2',5.65,.9,'car','tur',2.5);put('car',ann(2.52,2.62,1.2,5.5),'C2',1);put('car',ann(.4,2.62,.1,5.45),'C2',1);hub('tur',5.75,.85,6.5,0,'C2');
/* saída */
const an=-.35,cp=[4.775*Math.cos(an),4.775*Math.sin(an)],bn=-.6,dp=[cp[0]+3.4*Math.cos(bn),cp[1]+3.4*Math.sin(bn)];
const cs=new THREE.Group(),df=new THREE.Group();cs.position.set(...cp,0);df.position.set(...dp,0);root.add(cs,df);
put('ring',gear(Z.tb,u,.8,1.3,.2,[7,1.35,.42]),'cs',0,cs,DK).rotation.z=mE(Z.ta,0,Z.tb,an);put('ring',ann(.2,.62,1,1.2),'cs',0,cs);put('ring',ann(0,.26,4.2,.9),'cs',0,cs);put('ring',gear(Z.fp,.08,.8,3.7,.2),'cs',0,cs);balls(cs,.38,.98,9);balls(cs,.38,5,9);
put('ring',gear(Z.fd,.08,.8,3.7,.4,[8,1.8,.4]),'dif',0,df,DK).rotation.z=mE(Z.fp,0,Z.fd,bn);put('ring',ann(.2,1.15,1.5,3.35),'dif',0,df);bolts(df,.92,3.33,8,DK,1.2);bolts(df,.92,4.87,8,DK,1.2);
put('ring',ann(0,.3,3.4,2.4),'dif',0,df,M.fix[0]);
dot('pt1',2.1,-6.02);dot('car',2.1,5.44);
/* corpo de válvulas, linhas de óleo e apoios */
const box=(w,h,d,x,y,z,id,mt=DK)=>{const o=reg(new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mt),id);o.position.set(x,y,z);root.add(o);return o};
box(2.6,.62,15,.3,-4.35,-.2,'vb');box(2.8,.08,15.2,.3,-4.02,-.2,'vb',std('#5d646b',.85,.35));box(1.8,1.7,.4,0,-3.3,-7.45,'vb');box(.9,3.2,.3,0,-2.5,7.1,'vb');put('fix',ann(.24,.75,.3,6.95),'vb',0,0,DK);balls(G.fix,.42,6.93,8);
for(let i=0;i<9;i++){const o=new THREE.Mesh(hexG,M.fix[0]);o.rotation.x=Math.PI/2;o.scale.setScalar(1.2);o.position.set(-.9,-3.96,-7.2+i*1.75);root.add(o)}
const pipes={};for(const[id,z]of[['C1',-3.4],['C3',-1.8],['B1',-.35],['B2',4.3],['C2',6.05]]){const m=std('#8b9299',.8,.35);pipes[id]=m;const g=new THREE.CylinderGeometry(.09,.09,1.35,14),o=reg(new THREE.Mesh(g,m),'vb');o.position.set(-.35,-3.35,z);root.add(o);const s=new THREE.CylinderGeometry(.24,.24,.75,24);s.rotateZ(Math.PI/2);const v=reg(new THREE.Mesh(s,m),'vb');v.position.set(-1.35,-4.35,z);root.add(v)}
const casM=new THREE.MeshStandardMaterial({color:lin('#9aa3ab'),transparent:true,opacity:.2,roughness:.45,metalness:.6,side:2,depthWrite:false}),cas=new THREE.Mesh(new THREE.LatheGeometry([[2.7,-11.9],[3.15,-11],[3.15,-7],[3.1,7],[1.2,7.4],[0,7.4]].map(p=>new THREE.Vector2(...p)),64),casM);cas.geometry.rotateX(Math.PI/2);reg(cas,'carcaca');root.add(cas);const cas2=reg(new THREE.Mesh(new THREE.LatheGeometry([[.5,2.7],[1.5,2.8],[3,3.4],[3,4.7],[1.5,5.4],[.5,5.5]].map(p=>new THREE.Vector2(...p)),48),casM),'carcaca');cas2.geometry.rotateX(Math.PI/2);cas2.position.set(...dp,0);root.add(cas2);
const FL={in:'#2b7de0',red:'#f2661b',out:'#c79300',eng:'#5d646b',held:'#111315',free:'#a3a8ad'},FM={in:lin('#2f86ea'),red:lin('#f5691a'),out:lin('#dba520'),held:lin('#3a3f45'),free:lin('#878d93'),st:lin(STEEL)};
const role=m=>{const P=S.P;return m==='eng'?'eng':m==='tur'?'in':m==='pt1'?(P.C1>.5||P.C3>.5?'red':'free'):m==='ss'?(P.C1>.5?'red':'free'):m==='sl'?(P.C3>.5?'red':P.B1>.5?'held':'free'):m==='car'?(P.C2>.5?'in':P.B2>.5||P.F1>.5?'held':'free'):S.gear==='N'&&!S.sh?'free':'out'};
const TH={eng:0,sta:0,t:0,R:0,c:0},blk=new THREE.Color('#000'),PC=lin('#8b9299');
export function pose(dt,giro){const sp=speeds(S.wt,S.wR,S.wc),q=dt*W/giro,sr=S.wt/Math.max(1,S.we);
 TH.eng+=S.we*q;TH.sta+=(sr>.86?S.we*.9*clamp((sr-.86)/.14):0)*q;TH.t+=S.wt*q;TH.R+=S.wR*q;TH.c+=S.wc*q;const a=speeds(TH.t,TH.R,TH.c);
 G.eng.rotation.z=TH.eng;G.sta.rotation.z=TH.sta;for(const m of['tur','pt1','ss','sl','car','ring'])G[m].rotation.z=a[m];
 pf.forEach(([o,off])=>o.rotation.z=off+Z.s1/Z.p1*a.pt1);rav.forEach(([o,off,s])=>o.rotation.z=off+(s==='l'?Z.r2/Z.pl*(a.ring-a.car):-Z.ss/Z.ps*(a.ss-a.car)));
 cs.rotation.z=-a.ring*Z.ta/Z.tb;df.rotation.z=a.ring/FD;lock.position.z=mix(-10.7,-11.07,S.L);
 const all={...sp,fix:0};for(const p of packs){const v=S.P[p.id],gap=mix(p.len/10.5,.058,Math.min(1,v*3)),sl=clamp(Math.abs(all[p.mo]-all[p.mi])/600)*v;p.o.forEach(([e,i])=>e.position.z=p.z0+.16+i*gap);p.ps.position.z=p.z0+(v>0?.03:0);p.st.color.copy(SC0).lerp(RED,v*.95);p.fr.color.copy(FC0).lerp(RED,v*.9);for(const m of[p.st,p.fr])m.emissive.copy(blk).lerp(RED,v*.3+sl*.5);const pm=pipes[p.id];pm.color.copy(PC).lerp(RED,v);pm.emissive.copy(blk).lerp(RED,v*.4)}
 rolM.emissive.copy(blk).lerp(RED,S.P.F1*.9);
 for(const m of['tur','pt1','ss','sl','car','ring']){const c=fluxo.on?FM[role(m)]:FM.st;for(const j of[0,2])M[m][j].color.lerp(c,.14)}
}
export const vista=cut=>{for(const m of mem)for(const j of[1,2]){const x=M[m][j],gl=cut==='raiox'&&j===1;x.clippingPlanes=cut==='completo'||gl?[]:planes;x.userData.op=gl?.2:1;x.roughness=gl?.12:j===1?.36:.32;x.needsUpdate=true}
 for(const p of packs)for(const x of[p.st,p.fr]){x.clippingPlanes=cut==='completo'?[]:planes;x.needsUpdate=true}casM.userData.op=cut==='completo'?1:.16};
/* plano de corte acompanha a posição do câmbio na cena */
const wp=new THREE.Vector3();export const corte=()=>{root.getWorldPosition(wp);planes[0].constant=wp.y;planes[1].constant=wp.z};
export {packs,root as grupo,picks,I,FD,EL,INFO,GX,NAME,Z,speeds,phase,nm,casM,dp,seg};
