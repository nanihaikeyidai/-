import json,math,collections
d=json.load(open('points.json'))
pads=[(round(x),round(y),w/2,h/2,0) for x,y,w,h in d['lands']]+[(round(x),round(y),r,r,1) for x,y,r in d['through']]
assert len(pads)==502
nmap={};nets={};jobs=[]
def h(i):return 384+i
def net(name,*ids):
 for i in ids:
  assert i not in nmap or nmap[i]==name,(name,i,nmap.get(i))
  nmap[i]=name
  if i not in nets.setdefault(name,[]):nets[name].append(i)
def link(name,group,layer,*ids):
 net(name,*ids)
 for i in range(1,len(ids)):
  a=ids[i];b=min(ids[:i],key=lambda j:math.dist(pads[j][:2],pads[a][:2]))
  jobs.append((group,layer,b,a,name))
def v(*ids):net('3V3',*ids)
def g(*ids):net('GND',*ids)
def mc(side,i):return 4*i+side
# Ethernet and its oscillator
for j,(a,b,r) in enumerate([(316,106,323),(312,107,325),(300,108,327),(296,111,329)]):
 link(['TX-','TX+','RX-','RX+'][j],4,1,a,h(b),r)
v(322,324,326,328)
link('XI',5,1,294,320,349);link('XO',5,1,298,321,351);g(348,350)
for i in range(3):
 v(281+8*i,331+2*i);g(330+2*i)
 link('MODE'+str(i),5,1,287+4*i,336+i*2);g(337+i*2)
v(286,343);g(342)
for i in range(2):
 link(['LINK','ACT'][i],5,2,274+8*i,345+i*2)
 link('LED'+str(i+1),5,1,344+2*i,h(102+3*i))
v(h(103),h(104))
link('SHIELD',5,4,h(100),h(101))
# transceivers
for i in range(2):
 k=352+i*16;u=str(i+1);j=h(114+2*i)
 link('A'+u,6+i,1,k+3,k+10,j);link('B'+u,6+i,1,k+5,k+11,j+1)
 link('TXD'+u,6+i,1,k,k+13);link('RXD'+u,6+i,1,k+6,k+15)
 link('DIR'+u,6+i,1,k+2,k+4);g(k+1,k+8);v(k+7,k+9,k+12,k+14)
# BJT, input and optocouplers
link('IN+',10,1,h(48),168,172,176);link('IN-',10,1,h(47),h(49))
link('PROT',10,1,169,173,177,170);link('LIMIT',10,1,171,174);link('BIAS',10,1,175,178);link('LED.IN',10,1,179,h(51))
link('SENSE',10,1,h(50),200,180);g(h(52),201,184)
link('Q2.OUT',10,1,202,181,185,188)
link('U7.DRIVE',10,1,189,h(53));g(h(55))
link('Q1.BASE',10,1,203,192,196);g(204,197)
link('Q1.OUT',10,1,205,193);v(182,186,190,194,198)
# separate potential domain across U7, keep field traces below barrier
link('RETURN+',10,1,h(54),199);link('RETURN-',10,1,h(56),195)
link('AUX.1',10,1,183,187,191)
for i in range(4):
 k=206+8*i;a=h(57+i*4);b=h(73+4*i);q=str(i+1)
 link('OPTO'+q,15,1,k,a+2)
 g(a)
 link('FIELD'+q,16,4,a+1,k+6,k+4,b)
 link('FILT'+q,16,1,k+5,k+2)
 link('OUT'+q,16,1,k+3,b+2)
 link('ISO.COM',16,4,a+3,k+7)
 if i:link('ISO.COM',16,4,a-1,a+3)
 link('INPUT'+q,16,4,b+1,b+3,h(90+i))
link('ISO.COM',16,4,h(58+2),h(89))
# conversion and local supplies
net('12V',h(95),239,259,266,268,270);g(h(94),238,241,247,258,260,263,267,269,271,h(97),h(98))
net('5V',h(96),240,252,265,243,248,253)
v(h(99),242,257,245,250,255)
g(244,246,249,251,254,256)
link('SW',11,1,261,264);net('5V',262,265) # output feedback
# merge feedback with 5V
# MCU supplies and capacitors
for j in range(12):
 a=132+j*2
 if j%2:v(a);g(a+1)
 else:g(a);v(a+1)
for a in range(156,168,2):v(a);g(a+1)
for side in range(4):
 for j in [0,31]:
  v(mc(side,j));g(mc(side,j+1))
# main interface breakout
for j in range(3):
 for i in range(4):
  link('J%d.%d'%(19-j,1+i),1,1,mc(1,3+2*(j*4+i)),h(j*5+i))
 g(h(j*5+4))
for i,n in enumerate(['RESET','DEBUG.TX']):
 link(n,2,1,mc(1,27+i*2),h(15+i*2))
 g(h(16+i*2))
for i,n in enumerate(['SCSn','SCLK','MISO','MOSI','INTn','RSTn']):
 link(n,8,2,mc(2,6+i*2),[302,306,310,314,318,319][i])
for i in range(2):
 k=352+i*16
 for j,n in enumerate(['TXD','DIR','RXD']):
  link(n+str(i+1),91+i,2,mc(2,29-(i*3+j)*2),k+j*2+(2 if j==2 else 0))
# lower control row
for i in range(4):
 link('OPTO.IN'+str(i+1),15,4,mc(3,3+7*i),207+8*i)
link('Q1.BASE',10,2,mc(2,4),196)
link('Q2.OUT',10,2,mc(2,2),188)
for j,ids in enumerate([range(19,24),range(24,34),range(34,44),range(44,47)]):
 for i,idx in enumerate(ids):
  if idx in (23,33,43,46):g(h(idx))
  elif idx in (32,42):v(h(idx))
  elif j==0:link('EXT'+str(idx),10,2,mc(0,24+i),h(idx))
  elif j==1:link('IO'+str(idx),14,4,mc(3,[5,7,9,12,14,15,18,19][i]),h(idx))
  elif j==2:link('AUX'+str(idx),14,4,mc(0,[2,6,8,12,14,16,20,22][i]),h(idx))
  else:link('ADC'+str(idx),10,2,mc(3,26+i*2),h(idx))
# remaining W5500 example pins. Unspecified pins are reserved, not invented loads.
g(273,285,305,317,307,279,278)
v(277,301,315,272)
for side in [0,2]:
 for i in (5,11,17,23,28):
  a=mc(side,i)
  if a not in nmap:(v if i%3 else g)(a)
for i in range(4):
 link('EXT'+str(19+i),14,4,mc(0,3+i*6),h(19+i))
# Export all occupied and reserved pads
print(len(nets),len(nmap),len(jobs),'unused outside of ICs:',[i for i in range(132,len(pads)) if i not in nmap and not 272<=i<320])
names=['NC','GND','12V','5V','3V3']+[n for n in nets if n not in ['GND','12V','5V','3V3']]
with open('input.txt','w') as f:
 print(len(pads),len(jobs),file=f)
 for i,p in enumerate(pads):print(*p,names.index(nmap.get(i,'NC')),file=f)
 for j in jobs:print(*j[:4],file=f)
json.dump(dict(pads=pads,names=names,nets=nets,links=jobs),open('design.json','w'))
