import numpy as np,json,bpy,mathutils
from scipy.spatial.transform import Rotation as R
B=json.load(open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'ba.json')));WH={'A':(1440,1080),'B':(640,480),'C':(640,480),'D':(656,490)}
def cam(k):
    c=B['C']['ABCD'.index(k)];return R.from_rotvec(c[:3]).as_matrix(),np.array(c[3:6]),np.exp(c[6]),WH[k]
def proj(k,W):
    r,c,f,wh=cam(k);q=(np.asarray(W,float)-c)@r.T;return np.stack([f*q[:,0]/q[:,2]+wh[0]/2,f*q[:,1]/q[:,2]+wh[1]/2],1),q[:,2]
def raio(k,uv):
    r,c,f,wh=cam(k);uv=np.asarray(uv,float);d=np.stack([(uv[:,0]-wh[0]/2)/f,(uv[:,1]-wh[1]/2)/f,np.ones(len(uv))],1)@r;return c,d/np.linalg.norm(d,axis=1)[:,None]
def blcam(k):
    r,c,f,wh=cam(k);cd=bpy.data.cameras.new(k);cd.sensor_width=36;cd.lens=36*f/wh[0];cd.clip_end=5000;cd.clip_start=1
    o=bpy.data.objects.new(k,cd);bpy.context.scene.collection.objects.link(o);M=np.eye(4);M[:3,0]=r[0];M[:3,1]=-r[1];M[:3,2]=-r[2];M[:3,3]=c;o.matrix_world=mathutils.Matrix(M.tolist());return o
