# Makes the island: true shape, hills, lakes, main roads and railway, 50 times smaller.
import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import numpy as np, json, struct, heapq, math
from base import *
import net
from scipy.ndimage import gaussian_filter, label, distance_transform_edt, binary_dilation, binary_closing, binary_opening, map_coordinates, gaussian_filter1d, median_filter
from skimage.morphology import skeletonize
from skimage.draw import line as pline
VS=12.0
P={k:tuple(float(v) for v in ll(lo,la)) for k,(la,lo) in dict(nuwara=(6.9655,80.772),kandy=(7.2925,80.6415),sigiriya=(7.957,80.760),ella=(6.8687,81.050),peak=(6.8096,80.4994),galle=(6.0345,80.2165),mirissa=(5.9505,80.4716),anura=(8.350,80.3964),polon=(7.94,81.002),trinco=(8.572,81.233),jaffna=(9.665,80.022),batti=(7.717,81.694),arugam=(6.845,81.829),yala=(6.37,81.46),dambulla=(7.860,80.6517),katara=(6.4167,81.3333),hamban=(6.130,81.1185),kurune=(7.4863,80.3623),ratna=(6.6828,80.3992),badulla=(6.9934,81.0550),negombo=(7.2083,79.850),colombo=(6.925,79.868),hatton=(6.8916,80.5955),kitul=(6.99,80.41),mannar=(8.98,79.91),vavuniya=(8.754,80.498),kili=(9.38,80.40),puttalam=(8.036,79.835),matara=(5.955,80.546),horton=(6.802,80.806),habarana=(8.0366,80.7512),bandara=(6.8303,80.9985),avissa=(6.953,80.2046),kegalle=(7.2513,80.3464),ampara=(7.2975,81.682),monara=(6.8728,81.3507),chilaw=(7.5758,79.80),elephant=(9.52,80.41),tissa=(6.2795,81.2877),mahiyan=(7.3318,80.995),welli=(6.7369,81.1005),medawa=(8.54,80.4958),horo=(8.5706,80.8770),siyam=(7.7,81.35)).items()}
LINK='''colombo negombo;negombo chilaw;chilaw puttalam;puttalam anura;puttalam mannar;mannar vavuniya;colombo kegalle;kegalle kandy;negombo kurune;kurune kandy;kurune dambulla;kandy dambulla;dambulla habarana;dambulla sigiriya;habarana anura;habarana polon;habarana horo;horo trinco;anura medawa;medawa vavuniya;medawa horo;vavuniya kili;kili elephant;elephant jaffna;polon batti;batti ampara;ampara monara;batti arugam;arugam monara;monara welli;welli ella;ella badulla;badulla mahiyan;mahiyan kandy;mahiyan polon;badulla bandara;ella bandara;bandara nuwara;nuwara kandy;nuwara hatton;hatton avissa;avissa colombo;avissa ratna;ratna welli;welli tissa;tissa hamban;hamban matara;matara mirissa;mirissa galle;galle colombo;tissa katara;katara yala;hatton peak;nuwara horton;horton bandara;puttalam kurune;ampara mahiyan;ratna galle;anura kurune'''
# --- grids
D=8; gx=np.arange(-HX,HX+1,D); gz=np.arange(-HZ,HZ+1,D); X,Z=np.meshgrid(gx,gz); _,h=dem(X,Z); c=cover(X,Z)
wat=(c==0)|(c==80); lb,n=label(wat); sz=np.bincount(lb.ravel()); sea=lb==np.argmax(sz[1:])+1
land=~sea; land=binary_opening(binary_closing(land,iterations=1),iterations=1); lb,n=label(land); sz=np.bincount(lb.ravel()); land=np.isin(lb,[i for i in range(1,n+1) if sz[i]>40]); sea=~land
nn=lambda k:P[k]
# land that must be there for the famous places on the coast
def disc(k,dx,dz,r):
    x,z=P[k]; return (X-x-dx)**2+(Z-z-dz)**2<r*r
for k,dx,dz,r in (('galle',0,70,100),('galle',0,-60,130),('trinco',30,-40,90),('trinco',0,60,90),('mirissa',0,-60,90),('jaffna',0,0,190),('batti',0,0,60),('arugam',-30,0,70),('matara',0,-20,60),('hamban',0,-20,60),('negombo',30,0,80),('colombo',40,0,90),('puttalam',20,0,50)): land|=disc(k,dx,dz,r)
sea=~land; dout=distance_transform_edt(sea)*D; din=distance_transform_edt(land)*D
lw=(c==80)&land; lw=binary_closing(lw,iterations=1)&land; lb,n=label(lw); sz=np.bincount(lb.ravel())
big=[i for i in range(1,n+1) if sz[i]>=14 and din[lb==i].min()>10]; print('lakes',len(big))
h=np.where(land,np.maximum(h,0),0); H=gaussian_filter(h,1.9)/VS; H=np.where(land,np.maximum(H,.9+np.minimum(din,60)*.012),0)
# --- the famous places get room: a flat floor and hills of their own
PADS=dict(nuwara=(330,150),kandy=(235,120),ella=(190,70),sigiriya=(190,110),anura=(170,120),jaffna=(150,110),galle=(150,110),trinco=(120,70),polon=(130,90),mirissa=(100,60),peak=(170,30),horton=(130,50))
HILL=dict(nuwara=[(20,-300,175,64),(-275,-75,125,40),(265,250,135,46),(255,0,115,30),(-20,392,95,18),(-235,45,75,16),(-90,-270,90,34)],kandy=[(-215,-75,105,30),(50,-200,120,30),(110,190,110,26),(-90,200,90,20)],ella=[(150,52,95,42),(-160,-75,95,46),(95,170,80,24),(-75,185,70,22),(20,-175,85,18)],peak=[(0,0,175,74)],sigiriya=[(120,-150,70,9)],horton=[(40,-90,90,22)],trinco=[(62,-78,52,17)],anura=[],jaffna=[],galle=[],polon=[],mirissa=[])
sm=lambda a,b,v:(lambda t:t*t*(3-2*t))(np.clip((v-a)/(b-a),0,1)); rng=np.random.default_rng(5); bump=gaussian_filter(rng.standard_normal(H.shape),5); bump/=bump.std(); fine=gaussian_filter(rng.standard_normal(H.shape),2.2); fine/=fine.std()
padY={}
for k,(R,r0) in PADS.items():
    x,z=P[k]; d=np.hypot(X-x,Z-z); y=float(np.median(H[(d<R*.6)&land])); y=max(y,2.2); 
    if k in('jaffna','galle','mirissa'): y=2.6
    if k=='trinco': y=3
    padY[k]=y; w=sm(R,r0,d)*land; H=H*(1-w)+(y+.25*fine)*w
    for a,b,r,hh in HILL[k]:
        l=np.hypot(X-x-a,Z-z-b); H=H+hh*sm(r,0,l)*(1+.16*bump*sm(0,r*.5,l))*land
elev=np.where(land,H,0); H=H+(elev>18)*land*sm(18,50,elev)*bump*2.2*np.clip(1-sum(sm(PADS[k][0]*.8,PADS[k][1],np.hypot(X-P[k][0],Z-P[k][1])) for k in PADS),0,1)
# --- roads: the real ones that join the towns
mt,_=net.draw(lambda s,a,k:a in('motorway','trunk'),3); mp,_=net.draw(lambda s,a,k:a in('motorway','trunk','primary','secondary'),3); R2=net.R
cost=np.where(mt,1.0,np.where(mp,1.45,14.0)).astype(np.float32); Ws=sea; ss=sea[np.clip((np.arange(net.H)*R2/D).astype(int),0,sea.shape[0]-1)][:,np.clip((np.arange(net.W)*R2/D).astype(int),0,sea.shape[1]-1)]; cost=np.where(ss&~mt,60,cost)
from skimage.graph import MCP_Geometric
q=4; C=cost[:cost.shape[0]//q*q*1,:cost.shape[1]//q*q].reshape(cost.shape[0]//q,q,cost.shape[1]//q,q).min((1,3)); cell=lambda k:(int((P[k][1]+HZ)/R2/q),int((P[k][0]+HX)/R2/q))
mask=np.zeros(C.shape,bool)
def paths(cost,links,mask):
    by={}
    for a,b in links: by.setdefault(a,[]).append(b)
    for a,l in by.items():
        m=MCP_Geometric(np.where(mask,cost*.55,cost)); m.find_costs([cell(a)])
        for b in l:
            for i,j in m.traceback(cell(b)): mask[i,j]=True
paths(C,[l.split() for l in LINK.split(';')],mask); print('road cells',mask.sum())
rm,_=net.draw(lambda s,a,k:s=='rail',4); rc=np.where(rm,1,25).astype(np.float32); RC=rc[:C.shape[0]*q,:C.shape[1]*q].reshape(C.shape[0],q,C.shape[1],q).min((1,3)); rmask=np.zeros(C.shape,bool)
rail_links=[('colombo','kegalle'),('kegalle','kandy'),('kandy','hatton'),('hatton','nuwara'),('nuwara','bandara'),('bandara','ella'),('ella','badulla'),('colombo','negombo'),('colombo','galle'),('galle','matara'),('kurune','colombo'),('kurune','anura'),('anura','vavuniya'),('vavuniya','kili'),('kili','jaffna')]
railp=[]
for a,b in rail_links:
    m=MCP_Geometric(RC); m.find_costs([cell(a)]); railp.append((a,b,m.traceback(cell(b))))
np.savez('stage1.npz',H=H,land=land,lb=lb,big=np.array(big),mask=mask,c=c,h=h,din=din,dout=dout); import pickle; pickle.dump((P,PADS,padY,railp),open('stage1.pkl','wb'))
print({k:(round(v[0]),round(v[1]),round(padY.get(k,-1),1)) for k,v in P.items()})
from PIL import Image
s=np.gradient(H,8); im=np.stack([60+H*.9]*3,-1)*np.clip(1+(-s[0]-s[1])*.9,.3,1.8)[...,None]; im[sea]=(30,70,110)
for i in big: im[lb==i]=(60,130,190)
mm=np.repeat(np.repeat(mask,1,0),1,1); im=np.clip(im,0,255).astype(np.uint8); mz,mxx=np.nonzero(mask); im[np.clip(mz,0,im.shape[0]-1),np.clip(mxx,0,im.shape[1]-1)]=(255,210,60)
for _,_,p in railp:
    for i,j in p: im[min(i,im.shape[0]-1),min(j,im.shape[1]-1)]=(255,70,70)
Image.fromarray(im).save('stage1.png')
