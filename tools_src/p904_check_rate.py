#!/usr/bin/env python3
"""0x4204e0 (rate a building as a target): calls and memory of the C equal those of the original on 4000
random states.

  python3 -I tools_src/p904_check_rate.py --selfcheck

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
a=src.index('void f4204e0(int32_t param_1, uint32_t param_2, uint32_t param_3) {\n'); b=src.index('\n}\n',a)+3
open(T+'/x.c','w').write("""#include <stdint.h>
#include <stdlib.h>
#include "arena.h"
uint8_t arena[ARENA_SIZE];
#ifndef MI16
#define MI16(a) (*(int16_t *)(arena + (a)))
#endif
#ifndef MI8
#define MI8(a) (*(int8_t *)(arena + (a)))
#endif
#ifndef MI32
#define MI32(a) (*(int32_t *)(arena + (a)))
#endif
uint32_t seed; int32_t lg[512]; int n;
static void put(int32_t a){ if(n<512) lg[n++]=a; }
static uint32_t mix(uint32_t a,uint32_t b,uint32_t c){ uint32_t x=seed^(a*2654435761u)^(b*40503u)^(c*2246822519u); x^=x>>13; x*=1274126177u; return x^(x>>16); }
int8_t f4210e0(int32_t p,uint32_t t,int32_t m){ put(1); put(p); put(t); put(m); uint32_t x=mix(p,t,m); return (int8_t)((x&3)?x%3:x%200); }
uint32_t f4222c0(int32_t a,int8_t b,uint16_t c,uint8_t d){ put(2); put(a); put((uint8_t)b); put(c&0xff); put(d); return 0; }
"""+src[a:b])
subprocess.run(['gcc','-shared','-fPIC','-O1','-std=gnu99','-fwrapv','-I'+R+'decomp/P9.04',T+'/x.c','-o',T+'/x.so'],check=True)
lib=ctypes.CDLL(T+'/x.so')
exe=rc.Exe(R+'extracted/exe/Ballerburg.exe')
RANGES=[(0x2378000,0x1000),(0x237f000,0x6000),(0x2399000,0x1000),(0x534000,0x3000)]
m=rc.Machine(exe); u=m.uc
state={}
def mix(a,b,c):
    x=(state['seed']^(a*2654435761)^(b*40503)^(c*2246822519))&0xffffffff
    x^=x>>13; x=(x*1274126177)&0xffffffff; return x^(x>>16)
def hook(uc,addr,size,_):
    esp=uc.reg_read(UC_X86_REG_ESP)
    s=struct.unpack('<5I',uc.mem_read(esp,20)); back=s[0]; A=s[1:]
    log=state['log']; v=None
    if addr==0x4210e0:
        log+=[1,*A[0:3]]; x=mix(A[0],A[1],A[2]); v=(x%3 if x&3 else x%200)&0xff
    else: log+=[2,A[0],A[1]&0xff,A[2]&0xff,A[3]&0xff]
    if v is not None: uc.reg_write(UC_X86_REG_EAX,v)
    uc.reg_write(UC_X86_REG_EIP,back); uc.reg_write(UC_X86_REG_ESP,esp+4)
for ad in (0x4210e0,0x4222c0):
    u.hook_add(unicorn.UC_HOOK_CODE,hook,begin=ad,end=ad)
base=ctypes.addressof(ctypes.c_uint8.in_dll(lib,'arena'))
bad=[]; filed=0; covered=0; scores=set()
CASES=4000
KINDS=[0x12,0x14,0x18,0x1a,0x1c,0x1d,0x10,0x11,0x0f,3,9,0x22,0x23,0x1f]
for case in range(CASES):
    r=random.Random(case)
    m.reset()
    for lo,n in RANGES[:3]: u.mem_write(lo,r.getrandbits(8*n).to_bytes(n,'little'))
    u.mem_write(0x53516c,bytes(r.randrange(1,256) for _ in range(64)))
    u.mem_write(0x5352e8,bytes(r.randrange(1,r.choice([20,256])) for _ in range(0xf0)))
    u.mem_write(0x536480,bytes(r.choice([1,2,2,3,3,4]) for _ in range(64)))
    p1=r.randrange(4); p2=r.randrange(4); p3=r.randrange(48)
    P1=p1*0x160c; P2=p2*0x160c
    c77=r.randrange(4); u.mem_write(0x2378c77,bytes([c77]))
    u.mem_write(0x2378c75,bytes([r.choice([0,1,4,5,7,8,255])])); u.mem_write(0x2378ca2,bytes([r.choice([0,1])]))
    u.mem_write(0x2399881+c77*0x144,bytes([r.choice([p2,p2,r.randrange(4)])]))
    u.mem_write(0x2378c54,struct.pack('<i',r.randrange(-100,200000)))
    u.mem_write(0x237f442+P1,bytes([r.randrange(48)])); u.mem_write(0x237f487+P1,bytes([r.randrange(6)]))
    u.mem_write(0x237f4b1+P2,bytes([r.choice([0,0x5e,7])]))
    for p in range(4):
        u.mem_write(0x237f420+p*0x160c,struct.pack('<i',r.randrange(-1000,20000)))
        for c in range(48):
            k=r.choice(KINDS+[r.randrange(64)])
            cx=r.randrange(32); cy=r.randrange(24)
            u.mem_write(0x237f4ee+c*0xc+p*0x160c,struct.pack('<H',(k<<10)|(cy<<5)|cx))
    k=r.choice(KINDS)
    cx=r.randrange(32); cy=r.randrange(24)
    u.mem_write(0x237f4ee+p3*0xc+P2,struct.pack('<H',(k<<10)|(cy<<5)|cx))
    density=r.choice([0,0.002,0.02,0.1,0.4])
    u.mem_write(0x2380104+P2,bytes((r.randrange(48) if r.random()<density else r.choice([0xff,0xfe,p3])) for _ in range(0x300)))
    u.mem_write(0x2380404+P2,bytes((r.randrange(24) if r.random()<0.6 else 0xff) for _ in range(0x300)))
    # the cannon list of the rated player, linked (as the original does) through the rating player's slots
    u.mem_write(0x237f493+P2,bytes([r.choice([0xff,0,1,3])]))
    for n in range(24):
        nxt=n+r.randrange(1,6)
        u.mem_write(0x237ff01+n*0x24+P1,bytes([nxt if nxt<24 and r.random()<0.8 else 0xff]))
    ctypes.memset(base,0,0x2700000)
    for lo,n in RANGES: ctypes.memmove(base+lo,bytes(u.mem_read(lo,n)),n)
    state['seed']=r.getrandbits(32); state['log']=[]
    ctypes.c_uint32.in_dll(lib,'seed').value=state['seed']
    ctypes.c_int.in_dll(lib,'n').value=0
    m.call(0x4204e0,p1,p2,p3)
    lib.f4204e0(p1,p2,p3)
    k=ctypes.c_int.in_dll(lib,'n').value
    clog=[x&0xffffffff for x in (ctypes.c_int32*512).in_dll(lib,'lg')[:k]]
    d=[]
    for lo,n in RANGES:
        x=bytes(u.mem_read(lo,n)); y=ctypes.string_at(base+lo,n)
        if x!=y: d+=[(hex(lo+i),x[i],y[i]) for i in range(n) if x[i]!=y[i]]
    L=state['log']
    if 2 in L[-5:-4]: filed+=1; scores.add(L[-1])
    else: covered+=1
    if d or clog!=L: bad.append((case,d[:6],L,clog))
print('cases %d, filed %d, not filed %d, distinct scores %d, mismatches %d'%(CASES,filed,covered,len(scores),len(bad)),bad[:2]); sys.exit(1 if bad else 0)
