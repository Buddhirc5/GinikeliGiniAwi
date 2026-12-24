import numpy as np, math
from PIL import Image
from scipy.ndimage import map_coordinates, gaussian_filter
S=__import__('os').environ.get('WORK', '.')
LON0,LAT0,K=80.72,7.87,50.0
KX=111320*math.cos(math.radians(LAT0))/K; KZ=110574/K
def ll(lon,lat): return (np.asarray(lon)-LON0)*KX, -(np.asarray(lat)-LAT0)*KZ
def inv(x,z): return LON0+x/KX, LAT0-z/KZ
HX,HZ=2800,4704
def dem(gx,gz):
    M=np.zeros((13*256,8*256),np.float32)
    for x in range(738,746):
        for y in range(483,496):
            a=np.asarray(Image.open(f'{S}/dem/10_{x}_{y}.png').convert('RGB')).astype(np.float32); M[(y-483)*256:(y-482)*256,(x-738)*256:(x-737)*256]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
    lon,lat=inv(gx,gz); n=1024*256; px=(lon+180)/360*n-738*256-.5; r=np.radians(lat); py=(1-np.arcsinh(np.tan(r))/math.pi)/2*n-483*256-.5
    return M,map_coordinates(M,[py,px],order=1,mode='nearest')
def cover(gx,gz):
    w=np.load(S+'/lk/wc.npy'); lon,lat=inv(gx,gz); i=np.clip(((9.95-lat)/4.1*3140).astype(int),0,3139); j=np.clip(((lon-79.5)/2.5*1900).astype(int),0,1899); return w[i,j]
if __name__=='__main__':
    x=np.arange(-HX,HX+1,8); z=np.arange(-HZ,HZ+1,8); X,Z=np.meshgrid(x,z); M,h=dem(X,Z); c=cover(X,Z); print(h.max(),h.shape)
    pal={0:(20,60,90),10:(30,90,40),20:(120,120,50),30:(150,160,80),40:(210,190,90),50:(200,60,50),60:(170,160,140),80:(40,90,150),90:(60,150,130),95:(20,110,90)}
    im=np.zeros(c.shape+(3,),np.float32)
    for k,v in pal.items(): im[c==k]=v
    gy,gx=np.gradient(gaussian_filter(np.maximum(h,0),1)/12,8); s=np.clip(1+(-gx-gy)*.9,.3,1.7); im=np.clip(im*s[...,None],0,255).astype(np.uint8); Image.fromarray(im).save('base.png'); print(im.shape)
