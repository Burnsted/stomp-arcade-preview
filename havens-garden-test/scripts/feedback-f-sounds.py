"""Original sounds for Haven's Garden, made only from math (numpy). No samples, no recordings."""
import numpy as np, subprocess, os, sys
SR=44100; rng=np.random.default_rng(7)
def env(n,a,d): t=np.arange(n)/SR; return np.minimum(1,t/a)*np.exp(-t/d)
def hz(m): return 440*2**((m-69)/12)
def marimba(m,d=.5,v=1.):
    n=int(SR*d); t=np.arange(n)/SR; f=hz(m)
    return v*env(n,.002,d*.24)*(np.sin(2*np.pi*f*t)+.28*np.sin(2*np.pi*f*3.93*t)*np.exp(-t/.035)+.10*np.sin(2*np.pi*f*9.2*t)*np.exp(-t/.012))
def bell(m,d=.9,v=1.):
    n=int(SR*d); t=np.arange(n)/SR; f=hz(m)
    return v*env(n,.002,d*.28)*(np.sin(2*np.pi*f*t)+.35*np.sin(2*np.pi*f*2.76*t)*np.exp(-t/.12)+.16*np.sin(2*np.pi*f*5.4*t)*np.exp(-t/.05))
def noise(d,lo,hi,a=.002,dec=.05,v=1.):
    n=int(SR*d); x=rng.standard_normal(n); X=np.fft.rfft(x); fr=np.fft.rfftfreq(n,1/SR)
    X*=np.exp(-((np.log2(np.maximum(fr,1))-np.log2((lo*hi)**.5))/(np.log2(hi/lo)/2))**2); x=np.fft.irfft(X,n); return v*x/np.abs(x).max()*env(n,a,dec)
def bub(f0,f1,d=.09,v=1.):
    n=int(SR*d); t=np.arange(n)/SR; f=f0+(f1-f0)*(t/d)**.7; return v*np.sin(2*np.pi*np.cumsum(f)/SR)*np.sin(np.pi*np.minimum(1,t/d))**.8
def mix(L,parts):
    o=np.zeros(int(SR*L))
    for at,x in parts:
        i=int(at*SR); k=min(len(x),len(o)-i); o[i:i+k]+=x[:k]
    return o
def room(x,w=.14):
    n=int(SR*.28); ir=rng.standard_normal(n)*np.exp(-np.arange(n)/SR/.07); F=np.fft.rfft(ir); ir=np.fft.irfft(F*(np.fft.rfftfreq(n,1/SR)<5000),n); ir/=np.sqrt((ir**2).sum())
    N=len(x)+n; y=np.fft.irfft(np.fft.rfft(x,N)*np.fft.rfft(ir,N),N)[:len(x)]; return x+w*y
S={
 'tap':   (.16,.42,[(0,marimba(72,.16)),(0,noise(.03,1500,4000,.001,.006,.25))]),
 'locked':(.30,.42,[(0,marimba(52,.18,.9)),(.11,marimba(48,.2,.8)),(0,noise(.05,300,900,.001,.012,.3)),(.11,noise(.05,300,900,.001,.012,.25))]),
 'catch': (.42,.55,[(0,marimba(79,.25,.7)),(.045,bell(86,.38,.6)),(.0,noise(.09,3000,9000,.004,.02,.12))]),
 'fill':  (.34,.52,[(0,bub(260,620,.08,.8)),(.05,marimba(76,.28,.8)),(.1,bell(83,.24,.25))]),
 'water': (.46,.34,[(0,noise(.4,900,3500,.05,.12,.35))]+[(.03+i*.055,bub(480+90*(i*37%5),900+120*(i*53%4),.06,.55)) for i in range(6)]),
 'grow':  (.62,.5,[(0,bub(300,760,.3,.35))]+[(.08+i*.085,marimba(m,.4,.65)) for i,m in enumerate([67,72,76,79])]+[(.36,bell(91,.26,.25))]),
 'trace': (.95,.55,[(i*.075,bell(m,.55,.5)) for i,m in enumerate([72,74,76,79,84])]+[(.375,bell(88,.55,.4)),(.38,noise(.4,4000,10000,.05,.12,.08))]),
 'bug':   (1.15,.58,[(0,bell(79,.6,.6)),(.13,bell(83,.6,.6)),(.26,bell(86,.8,.7)),(.26,marimba(67,.5,.5)),(.42,bell(91,.7,.45)),(.4,noise(.6,4500,11000,.08,.18,.09))]),
 'level': (1.9,.66,[(t,marimba(m,.6,.8)) for t,m in [(0,67),(.13,72),(.26,76),(.39,79),(.56,76),(.69,84)]]+[(t,marimba(m,.6,.5)) for t,m in [(0,48),(.26,55),(.69,48)]]+[(.69,bell(m,1.15,.33)) for m in (72,76,79,84)]+[(.72,noise(.8,4500,11000,.1,.25,.08))]),
 'miss':  (.46,.42,[(0,marimba(64,.3,.8)),(.13,marimba(60,.33,.7)),(0,bub(330,240,.16,.2))]),
}
out=sys.argv[1]; os.makedirs(out,exist_ok=True); tot=0
for k,(L,pk,parts) in S.items():
    x=room(mix(L,parts)); f=int(SR*.03); x[-f:]*=np.linspace(1,0,f); x*=pk/np.abs(x).max()
    p=subprocess.run(['ffmpeg','-y','-loglevel','error','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-map_metadata','-1','-c:a','libmp3lame','-b:a','80k',f'{out}/{k}.mp3'],input=x.astype('<f4').tobytes(),check=True)
    z=os.path.getsize(f'{out}/{k}.mp3'); tot+=z; print(k,L,z,'rms',round(float(np.sqrt((x**2).mean())),3))
print('total',tot)
