/* Motor EC5 1.6 16V. Adaptado da simulação "Motor 4 cilindros 3D" (motor-4-cilindros-em-three.js).
   Unidades: cm. Eixo X = virabrequim; lado da correia em -X. O grupo é espelhado em Z: neste carro o escape fica na frente. */
import * as T from 'three';
const PI=Math.PI,D=PI/180,{sin,cos,sqrt,max,min,abs}=Math;
const clamp=(x,a=0,b=1)=>min(b,max(a,x)),lerp=(a,b,t)=>a+(b-a)*t,mod=(a,n)=>((a%n)+n)%n;
export const grupo=new T.Group();grupo.scale.z=-1;
/* ---------- Dimensões (cm) e cinemática. Eixo X = virabrequim, frente em -X ---------- */
const BORE=7.85,R=4.1,L=13.35,PITCH=9.6,CH=3,DECK=R+L+CH+.2,CR=12.5;
const X=[0,1,2,3].map(i=>(i-1.5)*PITCH);           // centro de cada cilindro
const OFF=[0,540,180,360];                          // PMS de combustão: ordem 1-3-4-2
const TILT=18*D,IN={c:475,w:130},EX={c:250,w:130},LIFT=.75,RB=1.8,SEAT=1.74,VX=1.6,BUCK=10.2;
const pinY=t=>R*cos(t)+sqrt(L*L-(R*sin(t))**2);
const lift=(loc,v)=>{let d=mod(loc-v.c+360,720)-360,x=d/v.w;return abs(x)<1?LIFT*(1-x*x)**2:0};

/* ---------- Peças ---------- */
const parts={},order=[];
// shell: carcaça (transparente no raio-X). cut: opacidade no modo corte. d: deslocamento na vista explodida
function part(id,name,sys,color,o,txt){
  const g=new T.Group(),m=new T.MeshStandardMaterial({color,metalness:o.metal??.75,roughness:o.rough??.38,side:o.shell?T.DoubleSide:T.FrontSide});
  const p={id,name,sys,g,m,mats:[m],d:new T.Vector3(...(o.d||[0,0,0])),shell:o.shell,cut:o.cut??1,ray:o.ray??(o.shell?.13:1),max:o.max??1,txt};
  g.userData.id=id;grupo.add(g);parts[id]=p;order.push(id);return p}
function mat2(p,color,o={}){const m=new T.MeshStandardMaterial({color,metalness:.7,roughness:.4,...o});p.mats.push(m);return m}
const add=(p,geo,x=0,y=0,z=0,par=p.g,m=p.m)=>{const e=new T.Mesh(geo,m);e.position.set(x,y,z);par.add(e);return e};
const grp=(par,x=0,y=0,z=0)=>{const g=new T.Group();g.position.set(x,y,z);par.add(g);return g};
const cylY=(r,h,r2=r,n=40)=>new T.CylinderGeometry(r2,r,h,n);
const cylX=(r,h,r2=r,n=48)=>cylY(r,h,r2,n).rotateZ(PI/2);
const cylZ=(r,h,r2=r,n=32)=>cylY(r,h,r2,n).rotateX(PI/2);
const box=(a,b,c)=>new T.BoxGeometry(a,b,c);
const tube=(pts,r,n=48,cl=false)=>new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)),cl,'centripetal'),n,r,20,cl);
const V2=(a,b)=>new T.Vector2(a,b);
// forma no plano (x,z), extrudada para baixo a partir de y=top
function down(outer,top,h,holes=[]){const s=new T.Shape(outer);s.holes=holes.map(q=>new T.Path(q));return new T.ExtrudeGeometry(s,{depth:h,bevelEnabled:false,curveSegments:40}).rotateX(PI/2).translate(0,top,0)}
// forma no plano (z,y), extrudada em X, centrada em x
function side(pts,t,x=0,holes=[],bev=0){const f=q=>q.map(([z,y])=>V2(-z,y)),s=new T.Shape(f(pts));s.holes=holes.map(q=>new T.Path(f(q)));
  return new T.ExtrudeGeometry(s,{depth:t-2*bev,bevelEnabled:bev>0,bevelSize:bev,bevelThickness:bev,bevelSegments:2}).translate(0,0,bev-t/2).rotateY(PI/2).translate(x,0,0)}
const arc=(cz,cy,r,a0,a1,n=24)=>Array.from({length:n+1},(_,k)=>{const a=lerp(a0,a1,k/n);return[cz+r*cos(a),cy+r*sin(a)]});
const circ=(r,n=48,cz=0,cy=0)=>arc(cz,cy,r,0,2*PI,n).slice(0,-1);

/* Bloco */
const XL=20.7,W=8.5;
const siam=(r,s)=>X.flatMap((x,i)=>{const k=Math.acos(PITCH/2/r),a0=i?PI-k:PI,a1=i<3?k:0;return Array.from({length:25},(_,j)=>{const a=lerp(a0,a1,j/24);return V2(x+r*cos(a),s*r*sin(a))})});
const full=r=>[...siam(r,1),...siam(r,-1).reverse()];
const rect=(l,w,z1=w)=>[V2(-l,-w),V2(l,-w),V2(l,z1),V2(-l,z1)];
const bl=part('bloco','Bloco do motor','Estrutura',0x2b3037,{shell:1,metal:.55,rough:.5},{
 f:'É a carcaça principal. Contém os quatro cilindros, sustenta o virabrequim e abriga as galerias de óleo e de água.',
 h:'Os pistões deslizam nas paredes dos cilindros. Elas são brunidas: têm riscos finíssimos cruzados que retêm um filme de óleo.',
 m:'Ferro fundido no EC5.',
 x:'Trinca por superaquecimento ou congelamento da água, e desgaste ou ovalização dos cilindros.'});
const sub=p=>{p.full=grp(p.g);p.half=grp(p.g);p.half.scale.z=-1};sub(bl);
const H1=DECK-7.6,SK=10.6;
{const holes=X.map(x=>Array.from({length:48},(_,k)=>V2(x+BORE/2*cos(k*PI/24),BORE/2*sin(k*PI/24))));
 add(bl,down(rect(XL,W),DECK,H1,[full(6.2)]),0,0,0,bl.full);
 add(bl,down(full(5.25),DECK,H1,holes),0,0,0,bl.full);
 add(bl,down(rect(XL,W),7.6,SK,[rect(XL-1,W-1)]),0,0,0,bl.full);
 add(bl,down([V2(-XL,-W),V2(XL,-W),V2(XL,0),...siam(6.2,-1).reverse(),V2(-XL,0)],DECK,H1),0,0,0,bl.half);
 // camisas: meia parede de cada cilindro
 const wall=[...siam(5.25,-1)],inn=X.slice().reverse().flatMap(x=>Array.from({length:25},(_,j)=>{const a=-j/24*PI;return V2(x+BORE/2*cos(a),BORE/2*sin(a))}));
 add(bl,down([...wall,...inn],DECK,H1),0,0,0,bl.half);
 const U=[V2(-XL,0),V2(-XL,-W),V2(XL,-W),V2(XL,0),V2(XL-1,0),V2(XL-1,1-W),V2(1-XL,1-W),V2(1-XL,0)];
 add(bl,down(U,7.6,SK),0,0,0,bl.half);
 for(let k=0;k<5;k++){const x=(k-2)*PITCH;
  add(bl,side([[-7.5,7.6],[-7.5,0],...arc(0,0,2.75,PI,0),[7.5,0],[7.5,7.6]],1.8,x),0,0,0,bl.full);
  add(bl,side([[-7.5,7.6],[-7.5,0],...arc(0,0,2.75,PI,PI/2),[0,7.6]],1.8,x),0,0,0,bl.half)}}

const ag=part('agua','Camisa d’água','Arrefecimento',0x1f9ae0,{metal:0,rough:.2,max:.5,d:[0,0,-24]},{
 f:'É o espaço em volta dos cilindros por onde circula o líquido de arrefecimento.',
 h:'O líquido retira calor das paredes e o leva ao radiador. Uma válvula termostática mantém a temperatura por volta de 90 °C.',
 m:'Água desmineralizada com aditivo à base de etilenoglicol, que eleva o ponto de ebulição, evita o congelamento e inibe a corrosão.',
 x:'Vazamento, corrosão por falta de aditivo e bolsas de ar. O resultado é superaquecimento.'});
sub(ag);add(ag,down(full(6.15),DECK-.4,H1-2,[full(5.3)]),0,0,0,ag.full);
add(ag,down([...siam(6.15,-1),...siam(5.3,-1).reverse()],DECK-.4,H1-2),0,0,0,ag.half);

/* Cárter e óleo */
const ca=part('carter','Cárter','Lubrificação',0x191c20,{shell:1,d:[0,-26,0],metal:.6,rough:.5},{
 f:'Fecha o motor por baixo e funciona como reservatório de óleo.',
 h:'O óleo que escorre das peças volta por gravidade para o cárter, perde calor ali e é sugado de novo pela bomba.',
 m:'Chapa de aço estampada ou alumínio fundido.',x:'Amassado por impacto, vazamento pela junta e rosca do bujão espanada.'});
sub(ca);{const o=rect(XL,W),i=rect(XL-.5,W-.5);
 add(ca,down(o,-3,10,[i]),0,0,0,ca.full);add(ca,down(o,-13,.5),0,0,0,ca.full);
 add(ca,down([V2(-XL,0),V2(-XL,-W),V2(XL,-W),V2(XL,0),V2(XL-.5,0),V2(XL-.5,.5-W),V2(.5-XL,.5-W),V2(.5-XL,0)],-3,10),0,0,0,ca.half);
 add(ca,down(rect(XL,W,0),-13,.5),0,0,0,ca.half)}
const ol=part('oleo','Óleo lubrificante','Lubrificação',0xc98a12,{metal:0,rough:.15,max:.72,d:[0,-20,0]},{
 f:'Cria um filme entre as peças para que metal não toque metal. Também refrigera, limpa e ajuda na vedação dos anéis.',
 h:'A bomba o empurra pelo filtro e pelas galerias até mancais, bielas e comandos. O nível fica abaixo dos contrapesos: se eles batessem no óleo, haveria espuma.',
 m:'Base mineral ou sintética com aditivos. Em 5W-30, “5W” indica o comportamento a frio e “30”, a viscosidade a 100 °C.',
 x:'Óleo vencido vira borra; nível baixo derruba a pressão e pode fundir as bronzinas.'});
sub(ol);add(ol,box(2*XL-1.2,3.6,2*W-1.2),0,-11.1,0,ol.full);add(ol,box(2*XL-1.2,3.6,W-.6),0,-11.1,-W/2+.3,ol.half);
const bo=part('bomba','Bomba de óleo','Lubrificação',0xb58b4a,{d:[-14,-12,0]},{
 f:'Suga o óleo do cárter pelo pescador e o envia sob pressão às galerias.',
 h:'Aqui é do tipo gerotor: um rotor interno, preso ao virabrequim, gira dentro de um externo com um dente a mais. As câmaras entre eles crescem (sugam) e diminuem (empurram).',
 m:'Aço sinterizado e alumínio. A pressão típica vai de cerca de 1 bar em marcha lenta quente a 3–5 bar em rotação; uma válvula de alívio limita o máximo.',
 x:'Pescador entupido, desgaste dos rotores e válvula de alívio travada.'});
const PX=-24.1,ro=mat2(bo,0xe0e3e6);
const trochoid=(n,r,a)=>Array.from({length:120},(_,k)=>{const t=k/120*2*PI,q=r+a*cos(n*t);return[q*cos(t),q*sin(t)]});
add(bo,side(circ(4.5),1,PX,[circ(3.9)]));
const gO=grp(bo.g,0,.35,0),gI=grp(bo.g);add(bo,side(circ(3.88),.9,PX,[trochoid(7,3.1,.36)]),0,0,0,gO,ro);add(bo,side(trochoid(6,2.72,.36),.9,PX,[circ(1.9)]),0,0,0,gI);
add(bo,tube([[PX,-3.9,1],[PX+.6,-7,2.4],[-20,-10.8,3],[-12,-11.6,3]],.55));add(bo,cylY(1.7,.8),-12,-11.8,3);
const fo=part('filtro','Filtro de óleo','Lubrificação',0x2b2f35,{metal:.2,rough:.45,d:[0,0,-22]},{
 f:'Retém partículas metálicas, fuligem e sujeira antes que o óleo chegue aos mancais.',
 h:'O óleo entra pela periferia, atravessa o papel plissado e sai pelo centro. Se o papel entope, uma válvula de desvio abre: óleo sujo é melhor que nenhum óleo.',
 m:'Carcaça de aço com elemento de celulose ou fibra sintética.',x:'Entupimento por falta de troca. Troque junto com o óleo.'});
add(fo,cylZ(3,7),11,2,-12.3);add(fo,cylZ(3.2,.7),11,2,-8.9);

/* Conjunto móvel */
const vi=part('vira','Virabrequim','Conjunto móvel',0x4a4f56,{d:[0,-9,0],rough:.28},{
 f:'Transforma o vai e vem dos pistões em rotação, que segue para o conversor de torque e o câmbio.',
 h:'Cada moente fica fora do centro e age como uma manivela. Os moentes 1–4 e 2–3 estão a 180°: dois pistões sobem enquanto dois descem. Os contrapesos compensam a massa dos moentes e de parte das bielas.',
 m:'Aço forjado ou ferro fundido nodular, com colos endurecidos e retificados. Raio de 41 mm, igual à metade do curso de 82 mm.',
 x:'Colos riscados por falta de óleo, empeno e trinca por fadiga.'});
const crank=grp(vi.g);
{const mj=(x,l)=>add(vi,cylX(2.5,l),x,0,0,crank);
 for(let k=1;k<4;k++)mj((k-2)*PITCH,4.7);mj(-19.3,5);mj(19.6,5.4);add(vi,cylX(1.9,8.4),-25.4,0,0,crank);
 const w=[...arc(0,R,2.85,0,PI),[-3.3,0],...arc(0,0,6.6,PI+.42,2*PI-.42),[3.3,0]];
 X.forEach((x,i)=>{const g=grp(crank);g.rotation.x=i==1||i==2?PI:0;add(vi,cylX(2.2,2.5),x,R,0,g);for(const s of[-1,1])add(vi,side(w,1.3,x+s*1.86,[],.12),0,0,0,g)})}
const ma=part('mancais','Mancais e bronzinas','Conjunto móvel',0x2c3035,{d:[0,-17,0]},{
 f:'As cinco capas prendem o virabrequim ao bloco. As bronzinas são as meias-luas de metal macio entre os dois.',
 h:'Com o motor girando, o eixo flutua num filme de óleo com poucos milésimos de milímetro nos pontos de maior carga (lubrificação hidrodinâmica).',
 m:'Capas de ferro ou aço; bronzinas de aço revestidas com ligas de cobre ou alumínio.',
 x:'“Bater bronzina”: a folga cresce, aparece uma batida grave e a pressão de óleo cai.'});
const bz=mat2(ma,0xc98a4b);
for(let k=0;k<5;k++){const x=(k-2)*PITCH;add(ma,side([...arc(0,0,2.75,PI,2*PI),[5,0],[5,-2.6],[3.6,-4.6],[-3.6,-4.6],[-5,-2.6],[-5,0]],1.8,x));
 add(ma,side(circ(2.74),2,x,[circ(2.53)]),0,0,0,ma.g,bz);for(const z of[-3.9,3.9])add(ma,cylY(.6,.7,.6,6),x,-4.6,z)}
const bi=part('bielas','Bielas','Conjunto móvel',0x8f959c,{d:[0,14,0],rough:.33},{
 f:'Ligam cada pistão ao virabrequim e transmitem a força entre eles.',
 h:'A extremidade menor (pé) oscila com o pino do pistão; a maior (cabeça) gira no moente. A haste em “I” resiste à flambagem com pouca massa.',
 m:'Aço forjado, com capa separada por fratura. O comprimento de 133,5 mm entre centros é estimativa minha.',
 x:'Empeno por calço hidráulico (água no cilindro) e ruptura dos parafusos em sobregiro.'});
const rods=X.map(x=>{const g=grp(bi.g,x);
 add(bi,side(circ(3.05),2.1,0,[circ(2.22)],.1),0,0,0,g);add(bi,side(circ(1.75),2.1,L,[circ(1.12)],.1),0,0,0,g);
 const a=[[-1.75,2.4],[1.75,2.4],[1.05,L-1.3],[-1.05,L-1.3]],b=[[-1.15,3.2],[1.15,3.2],[.6,L-1.9],[-.6,L-1.9]];
 add(bi,side(a,1.7,0,[b]),0,0,0,g);add(bi,side(b,.6),0,0,0,g);
 for(const z of[-2.95,2.95])add(bi,cylY(.48,3.2),0,-.2,z,g);return g});
const pi=part('pistoes','Pistões','Conjunto móvel',0xe4e6e8,{d:[0,17,0],rough:.3},{
 f:'Recebem a pressão da queima e a transformam em força. Também aspiram, comprimem e expulsam os gases.',
 h:'A 60 bar, cada pistão recebe uns 29 kN, o peso de cerca de 3 toneladas. O curso completo (82 mm) leva meia volta do virabrequim.',
 m:'Liga de alumínio e silício, leve e boa condutora de calor. Diâmetro nominal de 78,5 mm; a frio há folga para a dilatação.',
 x:'Coroa furada ou derretida por detonação, saia riscada por falta de óleo ou calor excessivo.'});
const sk=mat2(pi,0x8f959c,{side:T.DoubleSide,roughness:.45});
const pist=X.map(x=>{const g=grp(pi.g,x),r=BORE/2-.07;
 const pr=[[0,CH-.25],[2.6,CH-.25],[2.9,CH],[r-.12,CH],[r,CH-.12]];for(const y of[2.45,1.85,1.2])pr.push([r,y+.14],[r-.35,y+.14],[r-.35,y-.14],[r,y-.14]);pr.push([r,.7],[r-.45,.7],[r-.45,.6],[0,.6]);
 add(pi,new T.LatheGeometry(pr.reverse().map(p=>V2(...p)),56),0,0,0,g);
 for(const s of[0,PI])add(pi,new T.CylinderGeometry(r,r,3,28,1,true,s-.95,1.9),0,-.85,0,g,sk);
 for(const s of[-1,1])add(pi,side(circ(1.7),.9,s*2.1,[circ(1.12)]),0,0,0,g);return g});
const an=part('aneis','Anéis de segmento','Conjunto móvel',0x34383d,{d:[0,23,0],metal:.8},{
 f:'Vedam o espaço entre pistão e cilindro. Os dois de cima seguram os gases; o de baixo raspa o excesso de óleo.',
 h:'A própria pressão da combustão entra na canaleta e empurra o anel contra a parede: quanto maior a pressão, melhor a vedação. Eles também conduzem calor do pistão ao cilindro.',
 m:'Ferro fundido ou aço, com revestimento de molibdênio, cromo ou nitretação.',
 x:'Anéis gastos ou presos causam perda de compressão, consumo de óleo e fumaça azulada.'});
const rings=X.map(x=>{const g=grp(an.g,x);for(const y of[2.45,1.85,1.2])add(an,new T.LatheGeometry([[3.57,-.11],[3.915,-.11],[3.915,.11],[3.57,.11],[3.57,-.11]].map(p=>V2(...p)),56,.05,2*PI-.1),0,y,0,g);return g});
const pn=part('pinos','Pinos dos pistões','Conjunto móvel',0xe6e9ec,{d:[0,17,13],rough:.15},{
 f:'Articulam cada pistão com o pé da biela.',h:'É um tubo oco. No tipo flutuante, gira livre no pistão e na biela e é retido por anéis-trava.',
 m:'Aço cementado e retificado.',x:'Folga gera uma batida metálica aguda, mais audível em marcha lenta.'});
const pins=X.map(x=>{const g=grp(pn.g,x);add(pn,side(circ(1.1),6.4,0,[circ(.6)]),0,0,0,g);return g});

/* Cabeçote */
const ch=part('cabecote','Cabeçote','Cabeçote e válvulas',0x5a6068,{shell:1,cut:.3,d:[0,34,0],metal:.5,rough:.5},{
 f:'Fecha os cilindros por cima, forma as câmaras de combustão e abriga válvulas, dutos e velas.',
 h:'Entre ele e o bloco há uma junta, que separa gases, água e óleo. O teto em duas águas acomoda quatro válvulas inclinadas e a vela no centro.',
 m:'Liga de alumínio fundido, com sedes e guias de válvula postiças.',
 x:'Empeno por superaquecimento e queima da junta: água no óleo, perda de água ou fumaça branca persistente.'});
sub(ch);{const HT=DECK+6.5,HW=9.3,z0=4.4;
 const S=(a,b,roof)=>roof?[...(a<0?[[a,DECK],[-z0,DECK]]:[]),[0,DECK+1.43],...(b>0?[[z0,DECK],[b,DECK]]:[]),[b,HT],[a,HT]]:[[a,DECK],[b,DECK],[b,HT],[a,HT]];
 for(const[g,b]of[[ch.full,HW],[ch.half,0]]){for(const x of X)add(ch,side(S(-HW,b,1),8.8,x),0,0,0,g);
  for(const x of[-9.6,0,9.6])add(ch,side(S(-HW,b),.8,x),0,0,0,g);for(const s of[-1,1])add(ch,side(S(-HW,b),1.9,s*19.75),0,0,0,g)}}
const du=part('dutos','Dutos de admissão e escape','Cabeçote e válvulas',0x9fc3e6,{metal:0,rough:.3,max:.34,d:[0,30,0]},{
 f:'São as passagens dentro do cabeçote que ligam os coletores às válvulas. Azul: admissão. Cinza-alaranjado: escape.',
 h:'Cada duto se divide em dois, um para cada válvula. O formato influencia o turbilhão da mistura e o enchimento do cilindro.',
 m:'São cavidades do próprio cabeçote; aqui aparecem como volumes para ficarem visíveis.',
 x:'Carbonização, sobretudo na admissão de motores com injeção direta, em que o combustível não lava as válvulas.'});
const exm=mat2(du,0xd49a78,{metalness:0});
const seat=(x,s,k,q=0)=>[x+k*VX,DECK+.8+q*cos(TILT),s*(SEAT+q*sin(TILT))];
const port=(x,s,k)=>[seat(x,s,k,.1),seat(x,s,k,1.5),[x+k*1.5,DECK+3.3,s*4.6],[x+k*.9,DECK+4.1,s*7],[x,DECK+4.2,s*9.3]];
for(const x of X)for(const s of[1,-1])for(const k of[-1,1])add(du,tube(port(x,s,k),s>0?1.25:1.1,28),0,0,0,du.g,s>0?du.m:exm);

const va=part('valvulas','Válvulas','Cabeçote e válvulas',0xdfe3e7,{d:[0,41,0],rough:.22},{
 f:'Abrem e fecham a passagem dos gases. Por cilindro são duas de admissão (maiores) e duas de escape.',
 h:'As de admissão abrem um pouco antes do ponto morto superior (PMS) e fecham depois do inferior (PMI), para aproveitar a inércia do ar. Perto do PMS entre escape e admissão, as quatro ficam entreabertas: é o cruzamento de válvulas.',
 m:'Aço-liga; as de escape usam aço austenítico ou ligas de níquel, por trabalharem a 700 °C ou mais.',
 x:'Válvula queimada por má vedação. Se a sincronização se perde, em muitos motores ela bate no pistão e empena.'});
const mo=part('molas','Molas de válvula','Cabeçote e válvulas',0xc3c7cc,{d:[0,47,0],metal:.5},{
 f:'Fecham as válvulas e mantêm o tucho encostado no came.',
 h:'O came só empurra; quem traz a válvula de volta é a mola. Em rotação excessiva ela não acompanha o came e a válvula “flutua”.',
 m:'Aço-liga de alta resistência (cromo-silício).',x:'Quebra por fadiga ou perda de carga.'});
const tu=part('tuchos','Tuchos','Cabeçote e válvulas',0x9aa0a7,{d:[0,51,0],rough:.2},{
 f:'São os copos que recebem a pressão do came e a passam à haste da válvula.',
 h:'Absorvem o esforço lateral do came raspando na superfície, que empenaria a haste. No EC5 eles são hidráulicos: enchem-se de óleo e zeram a folga sozinhos.',
 m:'Aço endurecido, às vezes com revestimento DLC de baixo atrito.',x:'Tique-taque no cabeçote, sobretudo a frio, por folga ou falta de óleo.'});
const valves=[];
class Helix extends T.Curve{constructor(r,h,n){super();Object.assign(this,{r,h,n})}getPoint(t,o=new T.Vector3()){const a=t*this.n*2*PI;return o.set(this.r*cos(a),t*this.h,this.r*sin(a))}}
const hel=new T.TubeGeometry(new Helix(1,3.3,5.5),150,.17,8);
X.forEach((x,i)=>{for(const s of[1,-1])for(const k of[-1,1]){const r=s>0?1.46:1.26;
 const mk=p=>{const g=grp(p.g,x+k*VX,DECK+.8,s*SEAT);g.rotation.x=s*TILT;return g};
 const a=mk(va),b=mk(mo),c=mk(tu),v=grp(a),t=grp(c),q=grp(b,0,5.7,0);
 add(va,new T.LatheGeometry([[0,-.05],[r-.1,-.05],[r,.12],[r-.12,.32],[.75,.75],[.36,1.5],[.28,2.4],[.28,9.3],[0,9.3]].map(p=>V2(...p)),32),0,0,0,v);
 add(mo,hel,0,0,0,q);add(tu,cylY(1.42,.35),0,BUCK-.175,0,t);add(tu,new T.LatheGeometry([[1.25,8.95],[1.42,8.95],[1.42,10],[1.25,10],[1.25,8.95]].map(p=>V2(...p)),32),0,0,0,t);
 valves.push({i,s,v,t,q,e:s>0?IN:EX})}});

/* Comandos: o perfil do came é gerado pela função suporte, por isso o contato com o tucho é exato */
const camGeo=(()=>{const n=180,h=a=>{let d=mod(a+PI,2*PI)-PI,x=d/(IN.w*D/2);return RB+(abs(x)<1?LIFT*(1-x*x)**2:0)},p=[];
 for(let k=0;k<n;k++){const a=k/n*2*PI,e=1e-4,q=(h(a+e)-h(a-e))/2/e;p.push([h(a)*sin(a)+q*cos(a),h(a)*cos(a)-q*sin(a)])}return side(p,1.5)})();
const CY=DECK+.8+(BUCK+RB)*cos(TILT),CZ=SEAT+(BUCK+RB)*sin(TILT);
const mkCam=(id,s,name,color,o)=>{const p=part(id,name,'Cabeçote e válvulas',color,{d:[0,57,0],rough:.28},o),g=grp(p.g,0,CY,s*CZ);
 add(p,cylX(1.15,43),-1,0,0,g);for(const x of[-19.4,-9.6,0,9.6,19.4])add(p,cylX(1.5,1.6),x,0,0,g);
 X.forEach((x,i)=>{for(const k of[-1,1])add(p,camGeo,x+k*VX,0,0,g).rotation.x=s*TILT+PI+(OFF[i]+(s>0?IN:EX).c)/2*D});return g};
const camI=mkCam('cadm',1,'Comando de admissão',0x3b4048,{f:'Eixo com oito ressaltos (cames) que abrem as válvulas de admissão no momento certo.',
 h:'Gira com metade da rotação do virabrequim: uma volta por ciclo de 720°. O formato do came define quanto e por quanto tempo a válvula abre. No EC5, um variador de fase (CVVT) adianta ou atrasa este comando conforme rotação e carga. O variador não está animado aqui.',
 m:'Ferro fundido coquilhado ou aço, com cames endurecidos.',x:'Came gasto reduz a abertura da válvula: perda de potência e ruído.'});
const camE=mkCam('cesc',-1,'Comando de escape',0x3b4048,{f:'Eixo com oito ressaltos (cames) que abrem as válvulas de escape.',
 h:'Abre a válvula antes de o pistão chegar ao PMI. Perde-se um pouco de expansão, mas a pressão restante expulsa boa parte dos gases sozinha e poupa trabalho ao pistão.',
 m:'Ferro fundido coquilhado ou aço, com cames endurecidos.',x:'Desgaste por óleo inadequado ou atraso na troca.'});
const tv=part('tampa','Tampa de válvulas','Cabeçote e válvulas',0x17191c,{shell:1,d:[0,68,0],metal:.3,rough:.55},{
 f:'Cobre os comandos e impede que o óleo escape.',h:'Nela ficam a boca de abastecimento de óleo e, em geral, a válvula PCV, que devolve à admissão os gases que passam pelos anéis.',
 m:'Alumínio, magnésio ou plástico reforçado.',x:'Vazamento pela junta ressecada; o óleo pode pingar no escape quente e cheirar a queimado.'});
sub(tv);{const y0=DECK+6.5,o=[[-9.3,y0],[-9.3,y0+8.6],[-7.6,y0+10.6],[7.6,y0+10.6],[9.3,y0+8.6],[9.3,y0]],n=[[8.8,y0],[8.8,y0+8.4],[7.4,y0+10.1],[-7.4,y0+10.1],[-8.8,y0+8.4],[-8.8,y0]];
 add(tv,side([...o,...n],2*XL-1),0,0,0,tv.full);for(const s of[-1,1])add(tv,side(o,.5,s*(XL-.25)),0,0,0,tv.full);
 add(tv,cylY(2,1.2),16.5,y0+11,-4.5,tv.full);
 const a=o.slice(0,3).concat([[0,y0+10.6]]),b=[[0,y0+10.1],...n.slice(3)];add(tv,side([...a,...b],2*XL-1),0,0,0,tv.half);for(const s of[-1,1])add(tv,side([...a,[0,y0]],.5,s*(XL-.25)),0,0,0,tv.half)}

/* Ignição e injeção */
const ve=part('velas','Velas de ignição','Ignição e injeção',0xf2f2ee,{metal:.05,rough:.3,d:[0,62,14]},{
 f:'Produzem a faísca que inflama a mistura.',
 h:'A faísca salta entre os eletrodos cerca de 10° a 40° antes do PMS, porque a queima leva tempo. O objetivo é que o pico de pressão ocorra por volta de 10° a 20° depois do PMS.',
 m:'Isolador de alumina; eletrodos de níquel, platina ou irídio. Folga típica: 0,7 a 1,1 mm.',
 x:'Eletrodo gasto ou carbonizado causa falhas, consumo alto e partida difícil.'});
const vm=mat2(ve,0xb4b9bf);const sparks=[];
const bb=part('bobinas','Bobinas de ignição','Ignição e injeção',0x25282c,{metal:.1,rough:.5,d:[0,76,14]},{
 f:'Elevam os 12 V da bateria a dezenas de milhares de volts para a vela.',
 h:'A central (ECU) corta a corrente do enrolamento primário; o campo magnético desaba e induz alta tensão no secundário. Há uma bobina por cilindro.',
 m:'Enrolamentos de cobre e núcleo de ferro, encapsulados em resina epóxi.',x:'Falha de um cilindro sob carga, com luz da injeção piscando.'});
for(const x of X){const y=DECK+1.2;add(ve,cylY(.62,2.6),x,y+1.3,0,ve.g,vm);add(ve,cylY(1.05,.9,1.05,6),x,y+3.2,0,ve.g,vm);add(ve,cylY(.62,3.6,.42),x,y+5.4,0);add(ve,cylY(.13,.5),x,y-.2,0,ve.g,vm);add(ve,box(.8,.12,.2),x+.25,y-.75,0,ve.g,vm);add(ve,box(.13,.8,.2),x+.6,y-.4,0,ve.g,vm);
 add(bb,cylY(.85,8.5),x,y+11.4,0);add(bb,box(3.4,1.6,3),x,y+16.6,0);
 const f=new T.Mesh(new T.SphereGeometry(.55,12,8),new T.MeshBasicMaterial({color:0xbfe4ff}));f.position.set(x,y-.55,0);grupo.add(f);sparks.push(f)}
const ij=part('injetores','Injetores e flauta','Ignição e injeção',0x2b2f35,{metal:.3,d:[0,34,16]},{
 f:'Pulverizam o combustível. A flauta é o tubo que alimenta os quatro injetores sob pressão.',
 h:'São válvulas elétricas. A ECU controla a dose pelo tempo de abertura, da ordem de 2 a 15 ms. Aqui a injeção é indireta: o jato vai para o duto, pouco antes de as válvulas de admissão abrirem.',
 m:'Aço inoxidável e plástico. Pressão típica de 3 a 4 bar; na injeção direta, 100 a 350 bar.',
 x:'Bico entupido ou gotejando altera a mistura: marcha irregular e consumo.'});
const im=mat2(ij,0xb8bdc3),sprays=[];add(ij,cylX(.8,36),0,33.2,13.6,ij.g,im);
for(const x of X){const g=grp(ij.g,x,27.6,11);g.rotation.x=25*D;add(ij,cylY(.45,2),0,1,0,g,im);add(ij,cylY(.8,3),0,3.3,0,g);add(ij,box(1.1,1.2,1.6),0,4,.8,g);
 const c=new T.Mesh(new T.ConeGeometry(1,3.4,20,1,true),new T.MeshBasicMaterial({color:0x2fc4ae,transparent:true,opacity:.55,depthWrite:false,side:T.DoubleSide}));c.position.set(x,26.2,9.2);c.rotation.x=50*D;grupo.add(c);sprays.push(c)}

/* Admissão e escape */
const ad=part('coladm','Coletor de admissão','Admissão e escape',0x2a2e34,{shell:1,ray:.3,cut:.1,metal:.15,rough:.5,d:[0,30,30]},{
 f:'Distribui o ar entre os quatro cilindros.',h:'O ar passa pela borboleta, enche a câmara comum (plenum) e segue por quatro tubos de mesmo comprimento. Esse comprimento é escolhido para que ondas de pressão ajudem o enchimento em certa faixa de rotação.',
 m:'Plástico no EC5.',x:'Entrada falsa de ar por junta ou mangueira: marcha lenta alta ou irregular.'});
const runI=x=>[[x,DECK+4.2,9.3],[x,DECK+4.6,12.5],[x,DECK+8,17.2],[x,DECK+11,20.5]];
for(const x of X){add(ad,tube(runI(x),1.6,30));add(ad,box(5,4,.7),x,DECK+4.2,9.7)}
add(ad,new T.CapsuleGeometry(3.2,32,10,30).rotateZ(PI/2),0,DECK+12.2,22);
const bt=part('borboleta','Corpo de borboleta','Admissão e escape',0xc2c7cc,{d:[-16,30,30]},{
 f:'Regula a quantidade de ar que entra. É o que o pedal do acelerador comanda.',
 h:'Mais ar permite mais combustível e, portanto, mais torque. Quase fechada, ela cria depressão no coletor, e o motor gasta energia para aspirar: é a perda por bombeamento. Mova o acelerador e veja o disco girar.',
 m:'Alumínio com motor elétrico e sensores de posição.',x:'Sujeira acumulada: marcha lenta instável.'});
add(bt,side(circ(3),5,-21.7,[circ(2.55)]),0,DECK+12.2,22);add(bt,box(3,3,2),-21.7,DECK+12.2,26);
const bg=grp(bt.g,-21.7,DECK+12.2,22),brass=mat2(bt,0xd0a24c);add(bt,cylX(2.5,.16),0,0,0,bg,brass);add(bt,cylZ(.25,6.4),0,0,0,bg,brass);
const ec=part('colesc','Coletor de escape','Admissão e escape',0x1d2024,{metal:.7,rough:.5,d:[0,12,-34]},{
 f:'Reúne os gases queimados dos quatro cilindros e os leva ao catalisador.',
 h:'Cada tubo recebe um pulso por ciclo. Se os tubos forem bem dimensionados, um pulso ajuda a puxar o seguinte. É daqui que um turbocompressor tiraria energia.',
 m:'Ferro fundido ou aço inoxidável. Os gases passam de 800 °C em carga alta.',x:'Trinca por ciclos térmicos ou junta vazando: chiado que acompanha a rotação.'});
const runE=x=>[[x,DECK+4.2,-9.3],[x,DECK+4,-13],[x*.8,DECK-1,-16.5],[x*.22,DECK-8.5,-17],[x*.1,DECK-11.5,-17]];
for(const x of X){add(ec,tube(runE(x),1.45,44));add(ec,box(5,4,.7),x,DECK+4.2,-9.7)}
const ct=part('cat','Catalisador','Admissão e escape',0x3a3f45,{d:[0,-4,-34]},{
 f:'Converte poluentes: CO e hidrocarbonetos viram CO₂ e água; óxidos de nitrogênio (NOx) viram nitrogênio.',
 h:'Os gases atravessam uma colmeia com enorme área interna. Só funciona bem acima de uns 300 °C e com mistura próxima da estequiométrica, controlada pela sonda lambda (a peça pequena na entrada).',
 m:'Colmeia cerâmica ou metálica com platina, paládio e ródio. Nesta família ele fica preso ao próprio coletor, para esquentar rápido.',x:'Derretimento por combustível não queimado (falha de ignição) e entupimento.'});
add(ct,cylY(3.7,8),0,3,-17);add(ct,cylY(3.7,3,1.8),0,8.5,-17);add(ct,cylY(1.7,3,3.7),0,-2.5,-17);add(ct,cylY(1.7,6),0,-7,-17);add(ct,cylZ(.6,3),1.2,9.4,-19.4,ct.g,mat2(ct,0x5a5f66));

/* Sincronismo e acessórios: trajetos tangentes às polias, no sentido horário visto de frente */
function loop(cs){const n=cs.length,N=cs.map((a,i)=>{const b=cs[(i+1)%n],dx=b.z-a.z,dy=b.y-a.y,l=Math.hypot(dx,dy),k=(a.r-b.r)/l,q=sqrt(1-k*k),ex=dx/l,ey=dy/l;return[k*ex-q*ey,k*ey+q*ex]}),out=[],tan=[];
 cs.forEach((c,i)=>{const p=N[(i+n-1)%n],q=N[i];let a=Math.atan2(p[1],p[0]),b=Math.atan2(q[1],q[0]);while(b>a)b-=2*PI;const m=max(2,Math.ceil((a-b)*14));
  for(let j=0;j<=m;j++){const t=lerp(a,b,j/m);out.push([c.z+c.r*cos(t),c.y+c.r*sin(t)])}
  const e=cs[(i+1)%n];tan.push([[c.z+c.r*q[0],c.y+c.r*q[1]],[e.z+e.r*q[0],e.y+e.r*q[1]],q])});
 const ac=[0];for(let i=1;i<=out.length;i++){const a=out[i-1],b=out[i%out.length];ac.push(ac[i-1]+Math.hypot(b[0]-a[0],b[1]-a[1]))}
 const len=ac.at(-1);return{pts:out,len,tan,at(s){s=mod(s,len);let a=0,b=out.length;while(b-a>1){const m=a+b>>1;ac[m]<=s?a=m:b=m}const p=out[a],q=out[(a+1)%out.length],t=(s-ac[a])/(ac[a+1]-ac[a]||1);return[lerp(p[0],q[0],t),lerp(p[1],q[1],t),Math.atan2(q[1]-p[1],q[0]-p[0])]}}}
const CX=-22.2,gear=(n,r)=>Array.from({length:n*4},(_,k)=>{const a=(k+.5)/(n*4)*2*PI,q=r+(k%4<2?-.28:.32);return[q*cos(a),q*sin(a)]});
const en=part('engr','Engrenagens do comando','Sincronismo',0x1d2024,{d:[-10,0,0]},{
 f:'Fixam a relação de giro: a do virabrequim tem metade dos dentes das dos comandos.',
 h:'O ciclo de quatro tempos dura duas voltas do virabrequim, mas cada válvula abre só uma vez. Daí a relação 2:1.',
 m:'Aço sinterizado ou estampado. Têm marcas de referência para a montagem.',x:'Montar um dente fora do ponto já causa perda de potência, falhas ou choque de válvulas.'});
const eC=grp(en.g),eI=grp(en.g,0,CY,CZ),eE=grp(en.g,0,CY,-CZ);
add(en,side(gear(19,2.4),.7,CX,[circ(1.95)]),0,0,0,eC);const holes=[circ(1.1),...[0,1,2,3,4].map(k=>circ(.75,20,2.8*cos(k*2*PI/5),2.8*sin(k*2*PI/5)))];
for(const g of[eI,eE])add(en,side(gear(38,4.8),.7,CX,holes),0,0,0,g);
const WP={z:-9.6,y:14.5,r:2.9},IDL={z:9.2,y:12,r:2.6};
const co=part('corrente','Correia dentada','Sincronismo',0x17181a,{d:[-16,0,0],metal:0,rough:.75},{
 f:'Liga o virabrequim aos dois comandos e mantém pistões e válvulas sincronizados. No caminho, move a bomba d’água.',
 h:'Os dentes impedem que ela escorregue. A polia do virabrequim tem metade dos dentes das polias dos comandos.',
 m:'Borracha reforçada com cordonéis de fibra de vidro. Siga o prazo de troca do manual do carro.',
 x:'Se romper, os pistões podem bater nas válvulas. Óleo ou água na correia encurta a vida dela.'});
const tb=q=>[{z:0,y:0,r:2.4+q},{z:WP.z,y:WP.y,r:WP.r+q},{z:-CZ,y:CY,r:4.8+q},{z:CZ,y:CY,r:4.8+q},{z:IDL.z,y:IDL.y,r:IDL.r+q}];
const chain=loop(tb(.55)),NL=2*Math.round(loop(tb(0)).len/.8/2);
add(co,side(chain.pts,1.9,CX,[loop(tb(.3)).pts]));
const din=loop(tb(.16)),lk=new T.InstancedMesh(box(1.8,.32,.38),co.m,NL);lk.frustumCulled=false;co.g.add(lk);
const gu=part('guias','Tensor da correia','Sincronismo',0xb9bec4,{rough:.3,d:[-13,0,0]},{
 f:'Mantém a correia dentada na tensão correta.',h:'Um rolamento excêntrico com mola empurra as costas ou o lado frouxo da correia. Aqui ele aparece por dentro, de forma simplificada.',
 m:'Rolamento de aço com base de alumínio.',x:'Chiado ou ronco na região da correia. Costuma ser trocado junto com ela.'});
const gg=grp(gu.g,0,IDL.y,IDL.z);add(gu,side(circ(IDL.r),1.9,CX,[circ(.8)]),0,0,0,gg);add(gu,cylX(.8,2.6),CX,0,0,gg);
const tf=part('tampaf','Tampa da correia dentada','Sincronismo',0x2a2e34,{shell:1,cut:0,d:[-30,0,0],metal:.5,rough:.5},{
 f:'Protege a correia dentada de sujeira e objetos.',h:'A correia dentada trabalha seca, sem óleo. Por isso a tampa só precisa protegê-la; quem veda o óleo é o retentor do virabrequim, atrás dela.',
 m:'Plástico.',x:'Tampa quebrada ou mal encaixada, que deixa entrar sujeira ou raspa na correia.'});
{const o=[[-7,-5],[7,-5],[13.4,9],[13.2,18],[11.6,CY-3],[11.2,CY+5.6],[-11.2,CY+5.6],[-11.6,CY-3],[-13.4,20],[-13.4,10]];add(tf,side(o,.4,-25.1,[circ(2.1)]));add(tf,side(o.map(([z,y])=>[z*1.03,y+(y>0?.35:-.35)]),4.2,-22.9,[o]))}
const BX=-27.4,CPR=6.5,ac={z:-15.5,y:-1,r:5},al={z:-16.5,y:12.5,r:2.7};
const po=part('polia','Polia do virabrequim','Acessórios',0x191b1e,{d:[-24,0,0]},{
 f:'Move a correia de acessórios e amortece vibrações de torção do virabrequim.',
 h:'Cada combustão torce levemente o eixo. Um anel de borracha entre o cubo e a massa externa absorve essa oscilação.',
 m:'Ferro fundido e aço, com borracha entre os dois.',x:'Borracha descolada: polia bamboleando, ruído e correia saindo do lugar.'});
const poly=(r,h=2.4)=>{const p=[[r*.55,-h/2],[r,-h/2]];for(let k=0;k<6;k++){const y=-h/2+.3+k*(h-.6)/6;p.push([r,y],[r-.3,y+(h-.6)/12])}p.push([r,h/2-.3],[r,h/2],[r*.55,h/2]);return new T.LatheGeometry(p.map(q=>V2(...q)),56).rotateZ(PI/2)};
const pg=grp(po.g);add(po,poly(CPR),BX,0,0,pg);add(po,side(circ(CPR*.62),.8,BX,[...[0,1,2].map(k=>circ(.9,20,2.6*cos(k*2.094),2.6*sin(k*2.094)))]),0,0,0,pg);add(po,cylX(1.2,1,1.2,6),BX-1,0,0,pg);
const be=part('correia','Correia de acessórios','Acessórios',0x1c1d1f,{metal:0,rough:.8,d:[-27,0,0]},{
 f:'Leva a rotação do virabrequim ao alternador e ao compressor do ar-condicionado.',
 h:'As nervuras em V aumentam a aderência às polias. Não confunda com a correia dentada: se esta aqui romper, as válvulas não são afetadas.',
 m:'Borracha EPDM com cordonéis de poliéster ou aramida.',x:'Chiado e trincas nas nervuras. Se romper, a bateria deixa de carregar e o ar-condicionado para.'});
const cs=q=>[{z:0,y:0,r:CPR+q},{z:ac.z,y:ac.y,r:ac.r+q},{z:al.z,y:al.y,r:al.r+q}],belt=loop(cs(.35));
add(be,side(belt.pts,2,BX,[loop(cs(0)).pts]));
const NB=36,bm=new T.InstancedMesh(box(1.9,.5,.08),mat2(be,0xf4f4f4,{metalness:0}),NB);bm.frustumCulled=false;be.g.add(bm);
const wa=part('bagua','Bomba d’água','Arrefecimento',0x2f343a,{d:[-20,0,14]},{
 f:'Faz o líquido de arrefecimento circular entre motor, radiador e aquecedor.',h:'Um rotor com pás joga o líquido para fora por centrifugação. Nesta família de motores ela é movida pela correia dentada, então gira sempre que o motor gira.',
 m:'Alumínio com rotor de plástico ou aço.',x:'Vazamento pelo selo e folga no rolamento. Por ficar atrás da correia dentada, convém trocá-la junto com a correia.'});
add(wa,cylX(2.7,2.4),-20,WP.y,WP.z);const wg=grp(wa.g,0,WP.y,WP.z);add(wa,side(gear(23,WP.r-.1),1.9,CX,[circ(1.1),...[0,1,2,3].map(k=>circ(.45,14,1.9*cos(k*PI/2),1.9*sin(k*PI/2)))]),0,0,0,wg,mat2(wa,0xaeb4ba));add(wa,cylX(1.1,2.6),CX,0,0,wg);
const cx=part('compressor','Compressor do ar-condicionado','Ar-condicionado',0x5a6067,{d:[-6,-6,-20],rough:.42},{
 f:'Comprime o gás refrigerante e o faz circular pelo sistema.',h:'A correia de acessórios gira a polia o tempo todo. O compressor só trabalha quando o ar está ligado, e aí rouba alguns cavalos do motor.',
 m:'Carcaça de alumínio com pistões internos. Aqui só o exterior está representado.',x:'Vazamento pelo retentor, embreagem que não arma ou ruído de rolamento.'});
add(cx,cylX(5,9),-18.5,ac.y,ac.z);add(cx,cylX(5.4,.9),-14.5,ac.y,ac.z);add(cx,cylX(5.4,.9),-22,ac.y,ac.z);add(cx,cylX(1.2,4),-24.5,ac.y,ac.z);add(cx,box(3,3,3),-18,ac.y+5,ac.z);const cg=grp(cx.g,0,ac.y,ac.z);add(cx,poly(ac.r),BX,0,0,cg);add(cx,side(circ(3),.6,BX,[0,1,2].map(k=>circ(.7,16,1.8*cos(k*2.094),1.8*sin(k*2.094)))),0,0,0,cg);
const at=part('alternador','Alternador','Acessórios',0x33383e,{d:[-6,0,-20],rough:.45},{
 f:'Gera a eletricidade que alimenta o carro e recarrega a bateria.',h:'O rotor é um eletroímã que gira dentro de bobinas fixas e induz corrente alternada; diodos a convertem em contínua. A polia pequena o faz girar mais rápido que o motor.',
 m:'Carcaça de alumínio e enrolamentos de cobre. Saída de cerca de 14 V.',x:'Luz de bateria acesa, escovas gastas ou regulador queimado.'});
add(at,cylX(4.2,3),-22,al.y,al.z);add(at,cylX(4.2,3),-17,al.y,al.z);add(at,cylX(3.9,2.2),-19.5,al.y,al.z,at.g,mat2(at,0xb8703a));add(at,cylX(.8,4),-25.4,al.y,al.z);add(at,box(3,2,3.4),-19.5,al.y-1,-10.6);const agp=grp(at.g,0,al.y,al.z);add(at,poly(al.r),BX,0,0,agp);add(at,side(circ(1.6),1.6,BX,[0,1,2].map(k=>circ(.3,12,cos(k*2.094),sin(k*2.094)))),0,0,0,agp);
const mp=part('partida','Motor de partida','Acessórios',0x22262b,{d:[8,-4,20]},{
 f:'Dá as primeiras voltas no motor, que não consegue arrancar sozinho.',h:'Um solenoide avança o pinhão até engrenar na coroa dentada da placa de arrasto; o motor elétrico gira tudo a cerca de 200 rpm. Quando a combustão assume, o pinhão recua. Aqui ele está recuado.',
 m:'Motor elétrico de corrente contínua, com 1 a 2 kW.',x:'Só um “clique” ao girar a chave: bateria fraca, mau contato ou solenoide.'});
add(mp,cylX(2.9,9),12.5,-6.5,13);add(mp,cylX(1.4,6),14,-2.2,13.6);add(mp,cylX(2.2,1.6,2.9),17.8,-6.5,13);add(mp,cylX(.6,3),19,-6.5,13);add(mp,side(gear(10,1.3),1.3,19.8),0,-6.5,13);


/* ---------- Gases nos cilindros ---------- */
export const COL=['#ee5a1c','#6f7378','#1f7ae0','#6a5f96'],ST=['Combustão','Escape','Admissão','Compressão'];
const gas=X.map(x=>{const m=new T.Mesh(new T.CylinderGeometry(BORE/2-.1,BORE/2-.1,1,32),new T.MeshBasicMaterial({transparent:true,opacity:.35,depthWrite:false,toneMapped:false}));m.position.x=x;grupo.add(m);return m});

/* ---------- Movimento. th = ângulo do virabrequim em graus (0 a 720), thr = acelerador 0 a 1 ---------- */
export const local=(i,th)=>mod(th-OFF[i],720);
const M=new T.Matrix4(),Q=new T.Quaternion(),EU=new T.Euler(),ONE=new T.Vector3(1,1,1),PV=new T.Vector3(),loopLen=loop(cs(0)).len;
function place(m,k,x,y,z,a){Q.setFromEuler(EU.set(-a,0,0));m.setMatrixAt(k,M.compose(PV.set(x,y,z),Q,ONE))}
let acc=0,last=0;                       // ângulo acumulado, para polias com relação não inteira
export const semGas=()=>{for(const m of[...gas,...sparks,...sprays])m.visible=false};
export function mover(th,thr,run,gases){acc+=mod(th-last,720);last=th;const t=-th*D,A=-acc*D;   // sinal: ver espelhamento em grupo.scale
 crank.rotation.x=eC.rotation.x=pg.rotation.x=gI.rotation.x=t;gO.rotation.x=A*6/7;
 for(const g of[camI,camE,eI,eE])g.rotation.x=t/2;wg.rotation.x=A*2.4/WP.r;gg.rotation.x=A*2.4/IDL.r;agp.rotation.x=A*CPR/al.r;cg.rotation.x=A*CPR/ac.r;
 X.forEach((x,i)=>{const a=(th-OFF[i])*D,y=pinY(a);pist[i].position.y=rings[i].position.y=pins[i].position.y=y;
  rods[i].position.set(x,R*cos(a),-R*sin(a));rods[i].rotation.x=Math.asin(R*sin(a)/L);
  const l=local(i,th),b=y+CH,h=DECK-b+.3;gas[i].visible=gases&&run;gas[i].scale.y=h;gas[i].position.y=b+h/2;gas[i].material.color.set(COL[l/180|0]);gas[i].material.opacity=l<180?.75-.45*l/180:.32;
  sparks[i].visible=gases&&run&&mod(l-695,720)<16;sprays[i].visible=gases&&run&&l>275&&l<345});
 for(const v of valves){const l=lift(local(v.i,th),v.e);v.v.position.y=v.t.position.y=-l;v.q.scale.y=(3.3-l)/3.3}
 for(let k=0;k<NL;k++){const a=din.at(A*2.4+k*din.len/NL);place(lk,k,CX,a[1],a[0],a[2])}lk.instanceMatrix.needsUpdate=true;
 for(let k=0;k<NB;k++){const a=belt.at(A*CPR*belt.len/loopLen+k*belt.len/NB);place(bm,k,BX,a[1],a[0],a[2])}bm.instanceMatrix.needsUpdate=true;
 bg.rotation.z=PI/2-(1-thr)*80*D}

/* ---------- Pressão no cilindro (modelo didático): u = acelerador, n = rpm ---------- */
const AP=PI/4*BORE*BORE,VD=AP*2*R,VC=VD/(CR-1);
export const vol=a=>VC+AP*(R+L-pinY(a*D));
export function pressao(u,n){const adv=clamp(12+n/280-6*u,8,32),pm=.28+.72*(1-(1-u)**2),ve=.98-.2*((n-4000)/3600)**2,g=1.3,p=new Array(720).fill(1),pi=pm*ve,ivc=IN.c+IN.w-15;
 const m=pi*1e5*vol(ivc)*1e-6/(287*335),q0=m/14.7*44e6*.9*.88*10;for(let a=380;a<=ivc;a++)p[a]=pi;
 let q=pi;const sp=720-adv+4,dur=46+n/500,xb=a=>a<sp?0:1-Math.exp(-5*((a-sp)/dur)**3);
 for(let a=ivc;a<720+EX.c-EX.w;a++){const V=vol(a),dV=vol(a+1)-V;q+=((g-1)*q0*(xb(a+1)-xb(a))-g*q*dV)/(V+dV/2);p[(a+1)%720]=q}
 const a0=EX.c-EX.w,pe=1.04+.12*u*n/6500;for(let a=a0;a<=350;a++)p[a]=pe+(q-pe)*Math.exp(-(((a-a0)/38)**1.5));for(let a=351;a<380;a++)p[a]=lerp(pe,pi,(a-350)/30);return p}
export {parts,order,pinY,lift,IN,EX,LIFT,R,L,VC,VD,DECK,X,CY,CZ,OFF};
