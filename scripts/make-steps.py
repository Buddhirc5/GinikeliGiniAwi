#!/usr/bin/env python3
"""Cuts single footsteps out of recordings. Needs ffmpeg and numpy.
usage: python3 -I scripts/make-steps.py <folder with the source mp3 files named in docs/SOUNDS.md>"""
import sys, subprocess, numpy as np
R=44100
def rd(p):
    r=subprocess.run(['ffmpeg','-v','error','-i',p,'-ac','1','-ar',str(R),'-f','f32le','-'],capture_output=True); return np.frombuffer(r.stdout,'<f4')
def onsets(a):
    h=441; n=len(a)//h; e=np.sqrt((a[:n*h].reshape(n,h)**2).mean(1)+1e-12); e=np.convolve(e,np.ones(3)/3,'same'); out=[]; i=0
    while i<n:
        w=e[max(0,i-8):min(n,i+14)]
        if e[i]==w.max() and e[i]>e.max()*.22: out.append(i*h); i+=14
        else: i+=1
    return e,out
D=sys.argv[1]; OUT='public/snd/steps.mp3'
def filt(a,lo=0,hi=1e9):
    F=np.fft.rfft(a,len(a)*2); f=np.fft.rfftfreq(len(a)*2,1/R); g=1/(1+(f/hi)**4) 
    if lo: g=g*(f/lo)**4/(1+(f/lo)**4)
    return np.fft.irfft(F*g)[:len(a)]
SL=int(.40*R); L=int(.36*R)
def cuts(name,maxn,pre):
    a=rd(f'{D}/{name}.mp3'); e,o=onsets(a); r=[]
    for p in o:
        w=a[max(0,p-2205):p+L]; i0=max(0,p-2205); th=.18*np.abs(w[:4400]).max(); s=i0+int(np.argmax(np.abs(w)>th))-int(pre*R); s=max(0,s); q=a[s:s+L]
        if len(q)<L: continue
        r.append(q.copy())
    return r
def lvl(q,db): return q*10**(db/20)/np.sqrt((q[:int(.12*R)]**2).mean()+1e-12)
def shape(q,tail,at=.002):
    t=np.arange(len(q))/R; w=np.minimum(1,t/at)*np.where(t>.12,np.exp(-(t-.12)/tail),1); w*=np.minimum(1,(len(q)/R-t)/.03); return q*w
st=[q for q in cuts('footsteps-2',10,.002)]; fo=cuts('forest-footsteps',17,.03); gr=cuts('98491__tec-studio__walking1-gravel_01',10,.02)
print(len(st),len(fo),len(gr)); street=[];leaf=[]
for i in range(6):
    b=shape(lvl(st[1+i],-15),.07); g=shape(lvl(filt(gr[i%len(gr)],1200,9000),-25),.045,.003); pr=filt(b,700,4200)*2.2; street.append(lvl(filt(b,70,9000)*.7+pr+g,-16))
rank=sorted(range(len(fo)),key=lambda i:-np.sqrt((fo[i][:8000]**2).mean()))[1:7]
for k,i in enumerate(rank):
    b=shape(lvl(filt(fo[i],120,8500),-19),.10,.012); th=shape(lvl(filt(st[1+k],50,260),-22),.05); leaf.append(b+th)
out=np.zeros(SL*12+int(.05*R))
for i,q in enumerate(street+leaf): p=np.abs(q).max(); q=q if p<.9 else np.tanh(q/p*1.4)*.88; out[i*SL:i*SL+L]+=q
out[:200]+=0; subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(R),'-ac','1','-i','-','-b:a','96k',OUT],input=out.astype('<f4').tobytes(),check=True)
