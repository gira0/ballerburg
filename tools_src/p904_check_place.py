#!/usr/bin/env python3
"""0x41a300 (computer player: choose a cell for a new building and build it): calls, return value and memory
of the C equal those of the original on 4000 random states.

  python3 -I tools_src/p904_check_place.py --selfcheck

Runs the original in the emulator with its callees hooked, and the module C with the same stubs.
No game bytes are printed or stored; needs extracted/exe/Ballerburg.exe."""
import os, sys, tempfile
import struct, random, ctypes, subprocess
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/'
T=tempfile.mkdtemp()
sys.path.insert(0,R+'tools_src')
import removal_callees as rc, unicorn
from unicorn.x86_const import *
src=open(R+'decomp/P9.04/P9_04.c').read()
a=src.index('uint32_t f41a300(int32_t param_1) {\n'); b=src.index('\n}\n',a)+3
open(T+'/x.c','w').write('''#include <stdint.h>
#include <stdlib.h>
#include "arena.h"
uint8_t arena[ARENA_SIZE];
#ifndef MI16
#define MI16(a) (*(int16_t *)(arena + (a)))
#endif
#define PL(p) ((uint32_t)(p) * 0x160cu)
uint32_t seed; int32_t lg[20000]; int n;
static void put(int32_t a){ if(n<20000) lg[n++]=a; }
static uint32_t mix(uint32_t a,uint32_t b,uint32_t c){ uint32_t x=seed^(a*2654435761u)^(b*40503u)^(c*2246822519u); x^=x>>13; x*=1274126177u; return x^(x>>16); }
int8_t f4210e0(int32_t p,uint32_t a,int32_t b){ put(1); put(p); put(a); put(b); return (int8_t)((mix(p,a,1)&7)!=0); }
int8_t f41aaa0(int32_t p){ put(2); put(p); uint32_t v=mix(p,2,2); return (int8_t)((v&31)==0 ? 0x11 : 1+(v&7)); }
uint32_t f421ca0(int32_t p,uint8_t a,uint32_t b){ put(3); put(p); put(a); put(b&0xff); return (mix(a,b&0xff,3)&15)==0; }
int32_t f421d00(int32_t p,uint32_t a,uint32_t b){ put(4); put(p); put(a&0xff); put(b&0xff); return (mix(a&0xff,b&0xff,4)&15)==0; }
int32_t f421ec0(int32_t p,uint32_t a,uint32_t b){ put(5); put(p); put(a&0xff); put(b&0xff); return (mix(a&0xff,b&0xff,5)&15)==0; }
static int rc_;
uint32_t f411ef0(void){ put(6); return mix(rc_++,6,6)&0x7fff; }
uint32_t f406730(int32_t a,int32_t b,uint32_t c,uint32_t d,uint32_t e){ put(7); put(a); put(b&0xff); put(c&0xff); put(d&0xff); put(e); return 0; }
void reset_rand(void){ rc_=0; }
'''+src[a:b])
subprocess.run(['gcc','-shared','-fPIC','-O1','-std=gnu99','-fwrapv','-I'+R+'decomp/P9.04',T+'/x.c','-o',T+'/x.so'],check=True)
lib=ctypes.CDLL(T+'/x.so')
exe=rc.Exe(R+'extracted/exe/Ballerburg.exe')
RANGES=[(0x2378000,0x1000),(0x237f000,0x1000),(0x2380800,0x5000),(0x2399000,0x1000),(0x23b4000,0x1000),(0x534000,0x3000),(0x2380000,0x800),(0x2384c00,0x100)]
m=rc.Machine(exe); u=m.uc
state={}
def mix(a,b,c):
    x=(state['seed']^(a*2654435761)^(b*40503)^(c*2246822519))&0xffffffff
    x^=x>>13; x=(x*1274126177)&0xffffffff; return x^(x>>16)
def hook(uc,addr,size,_):
    esp=uc.reg_read(UC_X86_REG_ESP)
    s=struct.unpack('<9I',uc.mem_read(esp,36)); back=s[0]; A=s[1:]
    log=state['log']; v=None
    if addr==0x4210e0: log+=[1,A[0],A[1],A[2]]; v=int((mix(A[0],A[1],1)&7)!=0)
    elif addr==0x41aaa0: x=mix(A[0],2,2); log+=[2,A[0]]; v=0x11 if x&31==0 else 1+(x&7)
    elif addr==0x421ca0: log+=[3,A[0],A[1]&0xff,A[2]&0xff]; v=int((mix(A[1]&0xff,A[2]&0xff,3)&15)==0)
    elif addr==0x421d00: log+=[4,A[0],A[1]&0xff,A[2]&0xff]; v=int((mix(A[1]&0xff,A[2]&0xff,4)&15)==0)
    elif addr==0x421ec0: log+=[5,A[0],A[1]&0xff,A[2]&0xff]; v=int((mix(A[1]&0xff,A[2]&0xff,5)&15)==0)
    elif addr==0x411ef0: log+=[6]; v=mix(state['rand'],6,6)&0x7fff; state['rand']+=1
    else: log+=[7,A[0],A[1]&0xff,A[2]&0xff,A[3]&0xff,A[4]]
    if v is not None: uc.reg_write(UC_X86_REG_EAX,v)
    uc.reg_write(UC_X86_REG_EIP,back); uc.reg_write(UC_X86_REG_ESP,esp+4)
HOOKS=(0x4210e0,0x41aaa0,0x421ca0,0x421d00,0x421ec0,0x411ef0,0x406730)
for ad in HOOKS:
    u.mem_write(ad,b'\xc3')
    u.hook_add(unicorn.UC_HOOK_CODE,hook,begin=ad,end=ad)
base=ctypes.addressof(ctypes.c_uint8.in_dll(lib,'arena'))
bad=[]; built={}
CASES=4000
for case in range(CASES):
    r=random.Random(case)
    m.reset()
    def w(va,d): u.mem_write(va,bytes(d))
    for lo,n in RANGES: w(lo,r.getrandbits(8*n).to_bytes(n,'little'))
    player=r.randrange(4); c77=r.randrange(3); P=player*0x160c
    w(0x2378c77,[c77]); w(0x2378c74,[r.choice([0,1])]); w(0x2399977+c77*0x144,[r.choice([0,1,1])])
    w(0x2378c54,struct.pack('<i',r.choice([10,10,100000])))
    w(0x239997d+c77*0x144,[r.choice([1,200])])
    w(0x237f495+P,[1,2,r.choice([2,9,9,9])])
    w(0x237f420+P,struct.pack('<i',r.choice([1000000,1000000,0])))
    w(0x534f88,struct.pack('<16h',*[r.randrange(0,500) for _ in range(16)]))
    kind=r.choice([1,1,3,3,4,2])
    w(0x536480,[kind]*16)
    w(0x534f18,struct.pack('<64h',*[r.choice([0,32,64,200,3000,-64]) for _ in range(64)]))
    # building list of the player: a chain over random ids, one of them the tower (type 0x15)
    ids=r.sample(range(40),r.randrange(1,12))
    w(0x237f48c+P,[ids[0]])
    tower=r.randrange(len(ids))
    for k,i_ in enumerate(ids):
        typ=0x15 if k==tower else r.choice([0,1,5,14,15,30])
        w(0x237f4ee+i_*0xc+P,struct.pack('<HH',typ<<10|r.randrange(24)<<5|r.randrange(32),r.choice([0,0,1,2])<<14|r.randrange(100)))
        w(0x237f4ed+i_*0xc+P,[ids[k+1] if k+1<len(ids) else 0xff])
        w(0x237f4f2+i_*0xc+P,[r.randrange(256)])
    w(0x2380404+P,bytes(r.choice([20,20,20,13,12,0]) if kind!=3 else r.choice([20]*40+[0]) for _ in range(32*24)))
    free=r.choice([0.6,0.99,1.0])
    w(0x2380104+P,bytes(0xff if r.random()<free else r.choice(ids) for _ in range(32*24)))
    ctypes.memset(base,0,0x2700000)
    for lo,n in RANGES: ctypes.memmove(base+lo,bytes(u.mem_read(lo,n)),n)
    state['seed']=r.getrandbits(32); state['log']=[]; state['rand']=0
    lib.reset_rand()
    ctypes.c_uint32.in_dll(lib,'seed').value=state['seed']
    ctypes.c_int.in_dll(lib,'n').value=0
    m.call(0x41a300,player)
    want=u.reg_read(UC_X86_REG_EAX)
    lib.f41a300.restype=ctypes.c_uint32
    got=lib.f41a300(player)
    k=ctypes.c_int.in_dll(lib,'n').value
    clog=[x&0xffffffff for x in (ctypes.c_int32*20000).in_dll(lib,'lg')[:k]]
    d=[]
    for lo,n in RANGES:
        x=bytes(u.mem_read(lo,n)); y=ctypes.string_at(base+lo,n)
        if x!=y: d+=[(hex(lo+i),x[i],y[i]) for i in range(n) if x[i]!=y[i]]
    if 7 in state['log'][-6:]: built[kind]=built.get(kind,0)+1
    if d or clog!=state['log'] or got!=want:
        o=state['log']; i=next((i for i in range(min(len(o),len(clog))) if o[i]!=clog[i]),min(len(o),len(clog))); bad.append((case,kind,d[:6],i,o[max(0,i-10):i+10],clog[max(0,i-10):i+10],len(o),len(clog),got,want))
print('cases %d, built by kind %s, mismatches %d'%(CASES,sorted(built.items()),len(bad)),bad[:2]); sys.exit(1 if bad else 0)
