import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import numpy as np, json, struct, pickle, zlib, math
from base import *
from net import trace
from scipy.ndimage import gaussian_filter, gaussian_filter1d, distance_transform_edt, binary_dilation, map_coordinates, label, median_filter
from scipy.spatial import cKDTree
Q=np.load('stage1.npz'); H,land,lb,big,mask,c=[Q[k] for k in('H','land','lb','big','mask','c')]; din,dout=Q['din'],Q['dout']; P,PADS,padY,railp=pickle.load(open('stage1.pkl','rb')); D=8
gx=np.arange(-HX,HX+1,D); gz=np.arange(-HZ,HZ+1,D); X,Z=np.meshgrid(gx,gz); samp=lambda A,x,z,o=1:map_coordinates(A,[(np.asarray(z)+HZ)/D,(np.asarray(x)+HX)/D],order=o,mode='nearest'); sea=~land
sm=lambda a,b,v:(lambda t:t*t*(3-2*t))(np.clip((v-a)/(b-a),0,1))
# --- hero towns: [streets], outer points, cut circle
ring=lambda r,n,cx=0,cz=0:[(cx+math.cos(i/n*2*math.pi)*r,cz+math.sin(i/n*2*math.pi)*r) for i in range(n+1)]
HERO=dict(
 nuwara=(300,[[(-10,-150),(-10,-62)],[(-10,-62),(-8,20)],[(-8,20),(60,14),(122,36),(140,100),(124,176),(66,212),(-2,200)],[(-8,20),(-16,110),(-2,200)],[(-10,-62),(-90,-64),(-150,-22)],[(-150,-22),(-162,70),(-130,166)],[(-130,166),(-66,196),(-2,200)],[(-130,166),(-196,176)],[(-10,-62),(66,-70),(130,-112)],[(-10,-150),(56,-140),(66,-70)]],[(-10,-150),(130,-112),(66,212),(-196,176),(-150,-22)]),
 kandy=(215,[[(-34,-12),(60,-13),(158,4),(178,40),(150,78),(62,90),(-34,74)],[(-34,-12),(-34,74)],[(-34,-12),(-82,-12)],[(-82,-12),(-134,-12)],[(-82,-12),(-82,-120)],[(-134,-12),(-134,66)],[(-34,74),(-134,66)],[(-82,-12),(-82,70)],[(-134,-12),(-196,-6)],[(-82,-120),(-134,-12)]],[(-196,-6),(-82,-120),(-134,66),(178,40),(62,90)]),
 ella=(175,[[(-6,150),(-4,90),(-14,20)],[(-14,20),(-30,-22),(-58,-92),(-66,-150)],[(-14,20),(40,14),(74,-14),(84,-46)]],[(-6,150),(-66,-150)]),
 sigiriya=(170,[[(-150,70),(-150,-10),(-150,-74)],[(-150,70),(-60,112),(30,120)]],[(-150,70),(-150,-74),(30,120)]),
 anura=(150,[ring(92,28)],[(92*math.cos(a),92*math.sin(a)) for a in np.arange(4)*math.pi/2]),
 jaffna=(135,[[(46,-130),(46,-56)],[(46,-56),(46,62)],[(46,62),(46,130)],[(-130,62),(46,62)],[(46,62),(130,62)],[(-60,-56),(46,-56)],[(-60,-56),(-60,62)]],[(46,-130),(130,62),(-130,62),(46,130)]),
 galle=(135,[[(-130,-84),(0,-64)],[(0,-64),(130,-84)],[(0,-64),(0,52)],[(0,52),(0,112)],[(-44,52),(0,52)],[(0,52),(44,52)],[(-44,52),(-30,96),(0,112)],[(44,52),(30,96),(0,112)]],[(-130,-84),(130,-84),(0,-64)]),
 trinco=(110,[[(-100,50),(-20,34),(20,4),(40,-30)]],[(-100,50)]))
RAILH=dict(nuwara=(372,[(-345,110),(-275,226),(-215,268),(-200,277.2),(200,344),(230,347),(300,335)]),kandy=(225,[(-222,50),(-186,92),(-120,104),(-90,150),(-76,222)]),ella=(182,[(-180,60),(-110,6),(-46,-48),(20,-58),(85,-86),(142,-112),(150,-172)]))
# --- the road graph from the traced paths
raw=trace(mask,0); node={}; E=[]; R2q=8.0; wx=lambda p:((p[1]+.5)*R2q-HX,(p[0]+.5)*R2q-HZ); key=lambda x,z:(round(x*2),round(z*2))
def resample(p,s=8.0):
    p=np.asarray(p,float); d=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]; 
    if d[-1]<1e-6: return p[:1]
    n=max(2,int(round(d[-1]/s))+1); u=np.linspace(0,d[-1],n); return np.c_[np.interp(u,d,p[:,0]),np.interp(u,d,p[:,1])]
def soft(p,sig):
    if len(p)<4: return p
    a,b=p[0],p[-1]; e=int(4*sig)+2; q=np.r_[2*a-p[1:e+1][::-1],p,2*b-p[-e-1:-1][::-1]]; m=min(e,len(p)-1); q=gaussian_filter1d(q,sig,axis=0)[m:m+len(p)]; q[0]=a; q[-1]=b; return q
for e in raw:
    p=np.array([wx(q) for q in e])
    if len(p)<2: continue
    p=soft(resample(p),1.8); parts=[p]
    for k,(R,_,_) in HERO.items():
        x,z=P[k]; o=[]
        for q in parts:
            out=np.hypot(q[:,0]-x,q[:,1]-z)>R; i=0
            while i<len(q):
                if not out[i]: i+=1; continue
                j=i
                while j+1<len(q) and out[j+1]: j+=1
                if j>i:
                    r=q[i:j+1].copy(); o.append(r)
                i=j+1
        parts=o
    for q in parts:
        L=np.hypot(*np.diff(q,axis=0).T).sum()
        if L>10: E.append(q)
# ends that stop at a hero circle go on to the town
extra=[]
for k,(R,st,outer) in HERO.items():
    x,z=P[k]; O=np.array(outer)+[x,z]
    for s in st: extra.append((soft(resample(np.array(s)+[x,z]),1.1),7.5 if k!='sigiriya' else 6.5,k))
    for i,e in enumerate(E):
        for end in (0,-1):
            p=e[end]; r=math.hypot(p[0]-x,p[1]-z)
            if r<R+14 and r>R-2:
                o=O[np.argmin(np.hypot(*(O-p).T))]; mid=[p,o] ; add=resample(np.array(mid)); E[i]=e=np.r_[add[::-1][:-1],e] if end==0 else np.r_[e,add[1:]]
edges=[[soft(e,1.6),7.0,''] for e in E]+[list(q) for q in extra]
# join close ends
pts=[]
for e,_,_ in edges: pts+= [tuple(e[0]),tuple(e[-1])]
rep=[]; 
def snap(p):
    for r in rep:
        if math.hypot(r[0]-p[0],r[1]-p[1])<7: return r
    rep.append(p); return p
for q in edges: q[0][0]=snap(tuple(q[0][0])); q[0][-1]=snap(tuple(q[0][-1]))
edges=[q for q in edges if np.hypot(*np.diff(q[0],axis=0).T).sum()>9]
ids={}; deg={}
for q in edges:
    for p in (q[0][0],q[0][-1]): ids.setdefault(tuple(p),len(ids)); deg[tuple(p)]=deg.get(tuple(p),0)+1
print('edges',len(edges),'km',sum(np.hypot(*np.diff(q[0],axis=0).T).sum() for q in edges)/1000,'dead ends',sum(v==1 for v in deg.values()))
# --- lakes
lid=np.zeros(H.shape,np.uint8); levels=[0]; n=0
def lake(m,level=None,deep=2.8,name=''):
    global n; n+=1; rg=binary_dilation(m,iterations=2)&~m&land; lv=level if level is not None else max(.35,float(np.percentile(H[rg],12))-.35); d=distance_transform_edt(m)*D; lid[m]=n; levels.append(round(lv,2)); dd=distance_transform_edt(~m)*D; near=(dd>0)&(dd<=30)&land; H[near]=np.maximum(H[near],lv+.35+dd[near]*.03); H[m]=lv-np.minimum(deep,.5+d[m]*.1)
heroD={k:np.hypot(X-P[k][0],Z-P[k][1]) for k in PADS}
for i in big:
    m=lb==i
    if any((heroD[k][m]<PADS[k][0]).any() for k in HERO): continue
    if m.sum()>14: lake(m)
nx,nz=P['nuwara']; a=(Z-nz-112)/74; lake((((X-nx-66-10*np.sin(a*2))/(44-10*a))**2+a**2<1),padY['nuwara']-.7,3.2)
kx,kz=P['kandy']; a=(X-kx-62)/88; lake(((a**2+((Z-kz-39+9*np.sin(a*2.2))/(27))**2<1)),padY['kandy']-.9,2.6)
print('lakes',n)
# --- heights along the roads
yn={}

Hs=gaussian_filter(np.where(land,H,1.2),1.6)
for p in ids: yn[p]=max(1.2,float(samp(Hs,[p[0]],[p[1]])[0]))
lidd=binary_dilation(lid>0,iterations=2); lvl=np.array(levels); lvmap=np.zeros(H.shape); 
from scipy.ndimage import grey_dilation
lvmap=grey_dilation(lvl[lid],size=5)
def profile(p,ya,yb,g=.17,sig=5):
    y=samp(Hs,p[:,0],p[:,1]); lo=np.maximum(1.2,samp(lvmap,p[:,0],p[:,1],0)+np.where(samp(lidd.astype(float),p[:,0],p[:,1],0)>.5,1.0,0)); y=np.maximum(y,lo); s=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]; L=s[-1] or 1
    for _ in range(3):
        base=ya+(yb-ya)*s/L; y=base+gaussian_filter1d((y-base)*np.minimum(1,np.minimum(s,L-s)/30),min(sig,max(.6,len(p)/6)),mode='constant'); y[0]=ya; y[-1]=yb
        for i in range(1,len(y)): y[i]=np.clip(y[i],y[i-1]-g*(s[i]-s[i-1]),y[i-1]+g*(s[i]-s[i-1]))
        y[-1]=yb
        for i in range(len(y)-2,-1,-1): y[i]=np.clip(y[i],y[i+1]-g*(s[i+1]-s[i]),y[i+1]+g*(s[i+1]-s[i]))
        y=np.maximum(y,lo); 
    y[0]=ya; y[-1]=yb; return y
for _ in range(400):
    for q in edges:
        a,b=tuple(q[0][0]),tuple(q[0][-1]); L=np.hypot(*np.diff(q[0],axis=0).T).sum(); d=yn[b]-yn[a]; m=.15*L
        if abs(d)>m and a!=b: e=(abs(d)-m)/2*np.sign(d); yn[a]+=e; yn[b]-=e
for q in edges: q.append(profile(q[0],yn[tuple(q[0][0])],yn[tuple(q[0][-1])]))
gr=np.concatenate([np.abs(np.diff(q[3]))/np.maximum(1,np.hypot(*np.diff(q[0],axis=0).T)) for q in edges]); print('grade p50 p95 max',np.percentile(gr,[50,95,100]))
RP=np.concatenate([np.c_[q[0],q[3]] for q in edges]); tree=cKDTree(RP[:,:2])
# --- the railway
rails=[]; by={}
for a,b,p in railp: by[(a,b)]=np.array([wx(q) for q in p])
line=[by[('colombo','kegalle')],by[('kegalle','kandy')],by[('kandy','hatton')],by[('hatton','nuwara')],by[('nuwara','bandara')],by[('bandara','ella')],by[('ella','badulla')]]
def chain(l):
    p=np.concatenate(l); keep=[0]
    # cut loops: jump to the last visit of the same place
    last={}; 
    for i,q in enumerate(map(tuple,p)): last[q]=i
    i=0; o=[]
    while i<len(p): i=last[tuple(p[i])]; o.append(p[i]); i+=1
    return np.array(o)
def hero(p):
    for k,(R,h) in RAILH.items():
        d=np.hypot(p[:,0]-P[k][0],p[:,1]-P[k][1]); i=np.nonzero(d<R)[0]
        if len(i):
            h=np.array(h)+P[k]; p=np.r_[p[:i[0]],h,p[i[-1]+1:]]
    return p
def smoothrail(p,fix):
    p=soft(resample(p),2.5); 
    for it in range(160):
        d,j=tree.query(p); v=p-RP[j,:2]; t=np.gradient(p,axis=0); t/=np.hypot(*t.T)[:,None]+1e-6; nr=np.c_[-t[:,1],t[:,0]]; side=np.sign((v*nr).sum(1)); 
        side=np.sign(gaussian_filter1d(side,9))+(side==0); push=np.maximum(0,14-d)*.25; hold=np.ones(len(p),bool)
        for k,(R,h) in RAILH.items(): hold&=np.hypot(p[:,0]-P[k][0],p[:,1]-P[k][1])>R+6
        p=p+(nr*(side*push*hold)[:,None]); p=soft(p,1.0) if it%2 else p; p=np.where(hold[:,None],p,p)
    return soft(resample(p),2)
main=smoothrail(hero(chain(line)),0); coast=smoothrail(chain([by[('colombo','galle')]]),0); rails=[main,coast]
i=np.argmin(np.hypot(*(coast-np.array(P['galle'])).T)); coast=coast[:max(3,i-10)]; rails[1]=coast
w=sm(152,126,np.abs(main[:,0]-nx)); w=w*(np.abs(main[:,1]-nz-311)<60); main[:,1]=main[:,1]*(1-w)+(nz+311+.168*(main[:,0]-nx))*w
RY=[]
for p in rails:
    y=samp(Hs,p[:,0],p[:,1]); d,j=tree.query(p); w=(d<6)
    y=gaussian_filter1d(y,7); g=.09
    for _ in range(4):
        y=np.where(w,RP[j,2],y); y=np.maximum(y,1.3)
        for i in range(1,len(y)): y[i]=np.clip(y[i],y[i-1]-g*8,y[i-1]+g*8)
        for i in range(len(y)-2,-1,-1): y[i]=np.clip(y[i],y[i+1]-g*8,y[i+1]+g*8)
        y=gaussian_filter1d(y,2)
    for k in ('ella','nuwara','kandy'):
        q=np.hypot(p[:,0]-P[k][0],p[:,1]-P[k][1]); f=sm(470,385,q) if k=='nuwara' else sm(PADS[k][0]+60,PADS[k][0]*.75,q); y=y*(1-f)+(padY[k]+(1.5 if k=='ella' else 0))*f
    y=gaussian_filter1d(y,1.2)
    for _ in range(300):
        d=np.diff(y); e=np.sign(d)*np.maximum(0,np.abs(d)-.12*8)/2; 
        if np.abs(e).max()<.01: break
        y[:-1]+=e; y[1:]-=e
    RY.append(y); print('rail',len(p)*8,'m grade',np.percentile(np.abs(np.diff(y))/8,[50,95,100]),'crossings',int(w.sum()))
# --- the ground follows roads and rails
def follow(pts,wide):
    t=cKDTree(pts[:,:2]); d,j=t.query(np.c_[X.ravel(),Z.ravel()],distance_upper_bound=130); ok=np.isfinite(d); d=np.where(ok,d,999); y=np.where(ok,pts[np.minimum(j,len(pts)-1),2],0); dl=y-H.ravel(); w=np.exp(-(np.maximum(0,d-7)/(12+np.abs(dl)*1.5))**2)*ok*(lid.ravel()==0)*land.ravel(); return (H.ravel()+dl*w).reshape(H.shape)
def dense(p,y): 
    q=resample(np.c_[p],3) ; s0=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]; s1=np.linspace(0,s0[-1],len(q)); return np.c_[q,np.interp(s1,s0,y)]
H=follow(np.concatenate([dense(p,y) for p,y in zip(rails,RY)]),0); H=np.where(np.hypot(X-nx,Z-nz-300)<1e9,H,H); H=follow(np.concatenate([dense(q[0],q[3]) for q in edges]),0)
# the valley of the nine arches
ex,ez=P['ella']; u=np.array([.89,-.45]); a=(X-ex-85)*u[0]+(Z-ez+86)*u[1]; b=-(X-ex-85)*u[1]+(Z-ez+86)*u[0]; H=H-17*sm(34,16,np.abs(a))*sm(110,40,np.abs(b))
# the rock of Sigiriya, with a path that winds up once around it
# (finished in the game at 4 m)
H=np.where(sea,-np.minimum(9,.6+np.maximum(0,dout-4)*.055),np.where(lid>0,H,np.maximum(H,.7)))
# --- what grows where
cc=np.where(np.isin(c,(10,)),1,np.where(np.isin(c,(20,30)),2,np.where(c==40,3,np.where(c==50,4,np.where(c==60,6,np.where(np.isin(c,(90,95)),7,2)))))); cc=median_filter(cc,size=3)
gy,gxx=np.gradient(H,D); slope=np.hypot(gy,gxx); rng=np.random.default_rng(9); nz1=gaussian_filter(rng.standard_normal(H.shape),4); nz1/=nz1.std()
tea=(H>46)&(H<196)&(slope<.95)&np.isin(cc,(1,2,3))&(nz1>-.35)&(Z>900); cc=np.where(tea,8,cc); cc=np.where((slope>1.05)&(H>20),9,cc)
for k in('nuwara',): 
    d=heroD[k]; cc=np.where((d<320)&(d>150)&(slope<1)&(nz1>-.6),8,cc); cc=np.where(d<=150,2,cc); cc=np.where((np.hypot(X-nx-20,Z-nz+300)<120)&(H>padY[k]+34),1,cc)
for k in('kandy','ella','jaffna','galle','sigiriya','anura','trinco','polon'): cc=np.where((heroD[k]<PADS[k][1]*.8)&(cc!=9),2,cc)
cc=np.where(land&(din<22)&(cc!=4)&(cc!=7)&(H<3.2),6,cc); cc=np.where(lid>0,5,np.where(sea,0,cc)); print(np.bincount(cc.ravel()))
# --- towns along the road
TOWN=[k for k in P if k not in HERO and k not in('peak','horton','sigiriya','yala','kitul','siyam','elephant','polon','mirissa')]
# --- pack
qz=np.round(H/.04).astype(np.int32); pr=np.zeros_like(qz); pr[:,1:]=qz[:,:-1]; pr[1:,0]=qz[:-1,0]; pr[1:,1:]=qz[1:,:-1]+qz[:-1,1:]-qz[:-1,:-1]; res=(qz-pr).astype('<i2'); rb=res.view(np.uint8).reshape(-1,2); hb=np.r_[rb[:,0],rb[:,1]].tobytes()
cb=(cc+0).astype(np.uint8).tobytes(); lbx=lid.astype(np.uint8).tobytes()
def enc(p,y): a=np.round(np.c_[p[:,0]*5,p[:,1]*5,y*25]).astype(np.int32); return [len(a)]+a.ravel().tolist()
L=[]; 
for q in edges: L+= [ids[tuple(q[0][0])],ids[tuple(q[0][-1])],int(q[1]*10)]+enc(q[0],q[3])
rl=[]
for p,y in zip(rails,RY): rl+=enc(p,y)
J=dict(hx=HX,hz=HZ,d=D,nx=len(gx),nz=len(gz),q=.04,lakes=levels,edges=len(edges),rails=len(rails),roadInts=len(L),railInts=len(rl),places={k:[round(v[0],1),round(v[1],1),round(float(samp(H,[v[0]],[v[1]])[0]),2)] for k,v in P.items()},towns=TOWN,hero={k:[HERO[k][0]] for k in HERO})
js=json.dumps(J,separators=(',',':')).encode(); js+=b' '*((4-len(js)%4)%4); body=struct.pack('<I',len(js))+js+np.array(L+rl,'<i4').tobytes()+hb+cb+lbx
z=zlib.compress(body,9); open('lanka1.bin','wb').write(z); print('raw',len(body),'packed',len(z)); np.savez('final.npz',H=H,cc=cc,lid=lid); pickle.dump((edges,rails,RY,P,padY,levels,TOWN),open('final.pkl','wb'))
from PIL import Image,ImageDraw
pal=np.array([(24,74,110),(44,92,46),(140,146,82),(150,172,84),(176,120,96),(52,120,160),(226,208,156),(70,112,80),(82,142,58),(128,116,100)],float); im=pal[cc]*np.clip(1+(-gy-gxx)*.75,.35,1.6)[...,None]; im=Image.fromarray(np.clip(im,0,255).astype(np.uint8)).resize((1402,2354),Image.LANCZOS); d=ImageDraw.Draw(im); T=lambda p:[((a+HX)/4,(b+HZ)/4) for a,b in p]
for p in rails: d.line(T(p),fill=(40,30,30),width=2)
for q in edges: d.line(T(q[0]),fill=(255,226,120),width=2)
im.save('stage2.png'); 
for k,b in(('nuwara',340),('kandy',260),('ella',240),('galle',200)): x,z=P[k]; im.crop((int((x-b+HX)/4),int((z-b+HZ)/4),int((x+b+HX)/4),int((z+b+HZ)/4))).resize((500,500)).save(f'c_{k}.png')
