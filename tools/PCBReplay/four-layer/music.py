"""Rebuild both background tracks using the timing of narration.mp3."""
from pathlib import Path
import subprocess
import numpy as np
from scipy.signal import butter,sosfilt
from scipy.ndimage import maximum_filter1d,gaussian_filter1d
R=32000
rng=np.random.default_rng(31)
N=180*R
stereo=np.zeros((N,2))
beat=2/3
def add(at,x,pan=0):
 k=int(at*R);n=min(N-k,len(x))
 if n<=0:return
 stereo[k:k+n,0]+=x[:n]*(1-pan)**.5;stereo[k:k+n,1]+=x[:n]*(1+pan)**.5
def note(at,m,d,g,pan=0,kind=0):
 t=np.arange(int(d*R))/R;f=440*2**((m-69)/12);p=t*2*np.pi*f
 if kind==0:
  y=(np.sin(p)+.44*np.sin(p*1.003)+.20*np.sin(2*p+.3*np.sin(t*2.2)))*np.minimum(1,t/.42)*np.minimum(1,(d-t)/.68)
 elif kind==1:
  y=(np.sin(p+.85*np.sin(2*p)*np.exp(-t*14))+.24*np.sin(p*2.002)+.07*np.sin(3*p))*np.exp(-t*4.1)*(1-np.exp(-t*140))
 else:
  y=(np.sin(p)+.22*np.sin(p*2))*np.minimum(1,t/.04)*np.minimum(1,(d-t)/.18)*np.exp(-t*.8)
 y*=np.minimum(1,(d-t)/.03)
 add(at,g*y,pan)
 if kind==1:
  for n in [1,2,3]:add(at+beat*.75*n,y*g*.34**n,-pan if n%2 else pan)
chords=[(38,[54,57,61,64,69]),(45,[52,57,61,64,71]),(42,[52,56,57,61,68]),(40,[52,56,59,66,68]),(38,[54,57,61,64,69]),(37,[52,57,59,64,69]),(35,[50,54,57,61,64]),(40,[52,57,59,64,68])]
for bar in range(68):
 base=bar*4*beat;root,notes=chords[bar%len(chords)]
 for i,m in enumerate(notes[:4]):note(base+i*.027,m,beat*4+.64,.078,[-.55,.32,-.23,.48][i])
 for b in [0,2.5]:note(base+b*beat,root,1.1 if b==0 else .83,.175,0,2)
 for j,k in enumerate([[0,2,3,1,4],[1,3,2,4,3],[0,2,1,3,4],[2,1,3,2,0]][bar%4]):
  if (j+bar)%7==3:continue
  note(base+[0,.5,1.5,2.5,3.25][j]*beat,notes[k]+(12 if j in [0,3] else 0),1.6,.084 if j!=0 else .117,.5*np.sin(j*2+bar),1)
 if bar>1 and bar%8!=7:
  for j in [0,2]:
   t=np.arange(int(R*.39))/R
   add(base+j*beat,.23*np.sin(2*np.pi*(53*t+2.4*(1-np.exp(-t*29))))*np.exp(-t*14)*np.minimum(1,t/.006))
  for j in [.5,1.5,2.5,3.5]:
   t=np.arange(int(R*.15))/R
   add(base+j*beat,.029*sosfilt(butter(2,7800,fs=R,output='sos',btype='highpass'),rng.normal(size=len(t)))*np.exp(-t*38),-.22 if j<2 else .22)
for delay,amp in [(.113,.18),(.171,.13),(.284,.09),(.352,.065)]:
 n=int(delay*R);stereo[n:]+=amp*stereo[:-n,::-1]
stereo=sosfilt(butter(2,6500,fs=R,output='sos'),stereo,axis=0)
stereo*=.076/np.std(stereo)

root = Path(__file__).resolve().parent
voice = subprocess.check_output([
    'ffmpeg', '-v', 'error', '-i', str(root / 'narration.mp3'),
    '-ar', str(R), '-ac', '1', '-f', 'f32le', '-'
])
samples = np.frombuffer(voice, dtype='<f4')
if abs(len(samples) - N) > R // 10:
    raise ValueError('Expected 180 seconds of speech including gaps')
samples = np.pad(samples[:N], (0, max(0, N-len(samples))))
stereo[:R] *= np.linspace(0, 1, R)[:, None]
stereo[-R*2:] *= np.linspace(1, 0, R*2)[:, None]
# Use a smoothed envelope to duck the music during speech.
env = np.sqrt(np.mean(samples.reshape(-1, 320)**2, axis=1))
duck = 1 - .60 * gaussian_filter1d(np.clip(maximum_filter1d(env, 29)/.05, 0, 1), 9)
for name, audio, bitrate in [('ambient', stereo, '96k'), ('music', stereo * np.repeat(duck, 320)[:, None], '80k')]:
    subprocess.run([
        'ffmpeg', '-v', 'error', '-n', '-f', 'f32le', '-ar', str(R), '-ac', '2',
        '-i', 'pipe:0', '-b:a', bitrate, name + '.mp3'
    ], input=np.clip(audio, -.98, .98).astype('<f4').tobytes(), check=True)
