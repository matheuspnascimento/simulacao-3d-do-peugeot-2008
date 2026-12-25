import numpy as np,json
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as R
# x>0 = lado; n = lado perto da câmera, f = lado longe, c = centro
near={'A':-1,'B':1,'C':-1,'D':1}; WH={'A':(1440,1080),'B':(640,480),'C':(640,480),'D':(656,490)}
P={ # nome: (chute xyz, {foto: (px,py[,'f'])})
'cuboT':((77,32.6,-127),dict(A=(799,847),B=(306,374),C=(57,230),D=(550,275))),
'cuboF':((77,32.6,127),dict(A=(1317,757),B=(47.5,254.5),C=(277.5,342.5),D=(280,377.5))),
'jqC':((80,110,-105),dict(A=(831,477),B=(274,181),C=(71,120.5),D=(530,182))),
'jtopoT':((68,145,-140),dict(A=(731,312),B=(324,87.5),D=(526,125))),
'jB':((82,106,-15),dict(A=(1050,520),B=(155,180),C=(123,146),D=(447.5,219.5))),
'pdf':((84,42,80),dict(A=(1256,749),B=(70,262.5),C=(216,305),D=(337,351))),
'pdm':((84,42,-15),dict(A=(1086,765),B=(149,297.5),C=(122,256),D=(449,309))),
'pdt':((84,42,-80),dict(A=(957.5,775),B=(214.5,321),C=(82.5,232.5))),
'jF':((80,103,75),dict(C=(237.5,184),D=(314.5,269))),
'capoT':((68,108,88),dict(C=(269,167.5),D=(289,259),Cf=(474,144),Df=(166,199))),
'bico':((32,109,105),dict(C=(384,171),D=(214,252),Cf=(471,158),Df=(162,225))),
'farT':((78,95,140),dict(C=(319,210),D=(244,293))),
'farI':((42,72,205),dict(C=(457,282.5),D=(151,336))),
'farB':((62,72,195),dict(C=(402.5,275.5),D=(181,335.5))),
'farS':((45,80,200),dict(C=(440.5,260),D=(162.5,320))),
'graS':((38,82,205),dict(C=(464,256),D=(150,315.5),Cf=(584,224),Df=(81,274))),
'graB':((26,62,208),dict(C=(497.5,298),D=(129,340))),
'embF':((0,92,203),dict(C=(520,216,'c'),D=(121,279,'c'))),
'lgS':((38,52,207),dict(C=(484,334),D=(136,360))),
'neb':((68,42,195),dict(C=(402.5,360),D=(182.5,382.5))),
'skF':((36,34,207),dict(C=(494,368),D=(131,381))),
'pcA':((84,40,170),dict(C=(341,369),D=(232.5,391))),
'pcB':((80,40,178),dict(C=(362.5,372.5),D=(207.5,394))),
'barF':((58,150,25),dict(A=(1050,365),B=(142.5,91),C=(205.5,70),D=(372.5,162.5),Df=(277.5,126))),
'barT':((55,153,-160),dict(A=(617.5,295),B=(389,79.5),C=(89,55),D=(535,112.5),Bf=(494,80.5),Df=(450.5,86))),
'lanS':((82,105,-160),dict(A=(702,474),B=(354,197.5))),
'lanB':((84,90,-165),dict(A=(680,543.5),B=(372.5,246))),
'lanI':((50,94,-204),dict(A=(437.5,520),B=(510,228))),
'lanC':((68,106,-192),dict(A=(546,450),B=(446,192.5))),
'lanD':((70,88,-198),dict(A=(530,546.5),B=(462,251))),
'tamB':((66,58,-200),dict(A=(501,740),B=(477,354))),
'tamM':((66,76,-202),dict(A=(507.5,605),B=(477.5,284))),
'vidT':((62,110,-190),dict(A=(615,426),B=(404.5,174),Af=(197.5,477))),
'aeB':((60,136,-178),dict(A=(635,362),B=(389,132))),
'aeP':((52,146,-200),dict(Af=(280,355),Bf=(534,90))),
'embT':((0,102,-206),dict(A=(282.5,492.5,'c'),B=(569,191,'c'))),
'ant':((0,155,-150),dict(B=(405,74.5,'c'),D=(471,101,'c'))),
'pbC':((80,58,-185),dict(A=(610,754),B=(420,369))),
'pbA':((85,50,-172),dict(A=(662.5,786.5),B=(390,380))),
'macF':((86,90,0),dict(A=(1091,576),B=(137,208),C=(120.5,174),D=(445,245))),
'macT':((86,94,-90),dict(A=(886,544),B=(245.5,220.5),C=(62,145.5),D=(532,207))),
'tanq':((86,88,-142),dict(B=(299,232.5),D=(559,199))),
'esp':((104,108,62),dict(B=(49,165),C=(144,154),D=(394.5,246))),
'aroFt':((77,54.4,127),dict(A=(1320,682),C=(261,292.5),D=(287.5,346))),
'aroFb':((77,10.8,127),dict(A=(1322,828),C=(282,393),D=(275,412))),
'aroTt':((77,54.4,-127),dict(A=(809,740),B=(289,325),C=(51,199),D=(559,247))),
'aroTb':((77,10.8,-127),dict(B=(320,432.5),C=(60.5,262),D=(547.5,304.5))),
}
names=list(P);X0=np.array([P[n][0] for n in names],float)
cam0={'A':(-330,150,-430),'B':(330,190,-430),'C':(-330,190,430),'D':(400,430,560)}
tgt=np.array([0,75,0.])
def look(c):
    f=tgt-np.array(c,float);f/=np.linalg.norm(f);r=np.cross(f,[0,1,0]);r/=np.linalg.norm(r);d=np.cross(f,r);return np.array([r,d,f])
ks='ABCD';p0=[]
for k in ks: p0+=[*R.from_matrix(look(cam0[k])).as_rotvec(),*cam0[k],np.log(1.3*WH[k][0])]
obs=[]
for i,n in enumerate(names):
    for kk,v in P[n][1].items():
        k=kk[0];s=0 if len(v)>2 else near[k]*(-1 if len(kk)>1 else 1);obs.append((i,ks.index(k),s,v[0],v[1],WH[k],k,n))
def proj(c,W,wh):
    q=R.from_rotvec(c[:3]).as_matrix()@(W-c[3:6]).T;f=np.exp(c[6]);return np.array([f*q[0]/q[2]+wh[0]/2,f*q[1]/q[2]+wh[1]/2])
def res(p,full=False):
    C=p[:28].reshape(4,7);X=p[28:].reshape(-1,3);r=[]
    for i,k,s,u,v,wh,kn,n in obs:
        W=X[i].copy();W[0]*=s;q=proj(C[k],W,wh);sc=(1440/wh[0]);w=.35 if n.startswith('aro') else 1
        e=(q-[u,v])*sc*w/3;r+=list(e)
    r=np.array(r)
    if full:return r
    pr=list(((X-X0)/18).ravel())
    ix=names.index;hub=X[ix('cuboT')],X[ix('cuboF')]
    pr+=[(hub[0][1]-32.4)/.3,(hub[1][1]-32.4)/.3,(hub[1][2]-127)/.2,(hub[0][2]+127)/.2,(hub[0][0]-hub[1][0])/.6,(hub[0][0]-77)/2]
    for n in('aroFt','aroFb','aroTt','aroTb'):
        h=hub[n[3]=='F'];d=X[ix(n)]-h;pr+=[(d[0]-3)/2,(abs(d[1])-22)/.5,d[2]/1.5]
    return np.concatenate([r,pr])
s=least_squares(res,np.concatenate([p0,X0.ravel()]),loss='soft_l1',x_scale='jac',max_nfev=400)
C=s.x[:28].reshape(4,7);X=s.x[28:].reshape(-1,3);e=res(s.x,True).reshape(-1,2)*3
print('rms px(1440)',np.sqrt((e**2).sum(1)).mean())
for k in range(4):print(ks[k],'pos',C[k][3:6].round(),'f/w',round(np.exp(C[k][6])/WH[ks[k]][0],2))
for i,n in enumerate(names):print(f'{n:7s}',X[i].round(1),[ (o[6]+('' if o[2]==near[o[6]] else '*'),round(float(np.hypot(*e[j])),1)) for j,o in enumerate(obs) if o[0]==i])
json.dump(dict(C=C.tolist(),X={n:X[i].tolist() for i,n in enumerate(names)}),open('ba.json','w'))
