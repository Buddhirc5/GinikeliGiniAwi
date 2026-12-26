import numpy as np, struct
from PIL import Image
R='public/story/'
def sector(d,k=8):
    p,n,t=d['p'],d['n'],d['t']; fn=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]]); a=np.round(np.arctan2(fn[:,0],fn[:,2])/(2*np.pi/k)).astype(int)%k
    key={};P=[];N=[];U=[];I=[]
    for f,s in zip(t,a):
        for v in f:
            q=(v,s)
            if q not in key:
                key[q]=len(P); th=s*2*np.pi/k; x,y,z=p[v]; P.append(p[v]);N.append(n[v]);U.append(((x*np.cos(th)-z*np.sin(th))*3.2+s*.37,(y-np.hypot(x,z)*.7)*4))
            I.append(key[q])
    return np.array(P),np.array(N),np.array(U),np.full((len(P),3),255),np.array(I)
b=dict(np.load('bole.npz')); lo=b['p'][:,1]<.12; b['p'][:,[0,2]]-=np.median(b['p'][(b['p'][:,1]>.1)&(b['p'][:,1]<.16)][:,[0,2]],0)*0
B=sector(b)
n=dict(np.load('nuts.npz')); p=n['p'].copy(); p-=[np.median(p[:,0]),.745,np.median(p[:,2])]
lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
im=np.asarray(Image.open(R+'boughs.webp').convert('RGBA'))/255.; h,w=im.shape[:2]; print('stalk',lin(im[int((1-.1148)*h),int(.6914*w),:3]),im[int((1-.1148)*h),int(.6914*w),3])
c=(lin(n['c'])**.85*[1.75,2.3,1.6])/lin(im[int((1-.1148)*h),int(.6914*w),:3]); print('col max',c.max(0),c.mean(0))
N=(p,n['n'],np.tile([.6914,.1148],(len(p),1)),np.clip(c*48,0,255),n['t'].ravel())
o=b''
for P,Nn,U,C,I in (B,N):
    o+=struct.pack('<II',len(P),len(I))+(P*32767).round().astype('<i2').tobytes()+(U*1024).round().astype('<i2').tobytes()+I.astype('<u2').tobytes()+(Nn*127).round().astype('i1').tobytes()+C.round().astype('u1').tobytes(); o+=b'\0'*(-len(o)%4); print(len(P),len(I)//3,P.min(0),P.max(0))
open(R+'treeparts.bin','wb').write(o); print(len(o))
