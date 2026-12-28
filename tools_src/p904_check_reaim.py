#!/usr/bin/env python3
"""0x426630 (computer player: predict the shot and aim again): calls and memory of the C equal those of the
original on 3000 random states.

  python3 -I tools_src/p904_check_reaim.py --selfcheck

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
a=src.index('void f426630(int32_t param_1, uint8_t param_2) {\n'); b=src.index('\n}\n',a)+3
open(T+'/x.c','w').write('''#include <stdint.h>
#include <stdlib.h>
#include "arena.h"
uint8_t arena[ARENA_SIZE];
#ifndef MI16
#define MI16(a) (*(int16_t *)(arena + (a)))
#endif
#define PL(p) ((uint32_t)(p) * 0x160cu)
uint32_t seed; int32_t lg[512]; int n;
static void put(int32_t a){ if(n<512) lg[n++]=a; }
static uint32_t mix(uint32_t a,uint32_t b,uint32_t c){ uint32_t x=seed^(a*2654435761u)^(b*40503u)^(c*2246822519u); x^=x>>13; x*=1274126177u; return x^(x>>16); }
uint16_t f41efb0(int32_t p,uint32_t s,uint32_t t){ put(1); put(p); put(s&0xff); put(t); return (uint16_t)mix(p,s&0xff,t); }
int16_t f41f420(int32_t p,uint32_t s,uint32_t t){ put(2); put(p); put(s&0xff); put(t); return (int16_t)mix(p,s&0xff,t+1); }
uint32_t f406e60(int32_t a,int32_t b,int32_t c,int32_t d,int32_t e,uint32_t f,uint32_t g){ put(3); put(a); put(b&0xff); put(c); put(d); put(e); put(f); put(g); return 0; }
uint32_t f4a02d0(int32_t x,int32_t z){ put(4); put(x); put(z); return mix(x,z,4)&0xfff; }
uint32_t f401820(uint32_t v){ put(5); put(v); return mix(v,0,5)%3000; }
void f422960(int32_t p,uint8_t s){ put(6); put(p); put(s); }
'''+src[a:b])
subprocess.run(['gcc','-shared','-fPIC','-O1','-std=gnu99','-fwrapv','-I'+R+'decomp/P9.04',T+'/x.c','-o',T+'/x.so'],check=True)
lib=ctypes.CDLL(T+'/x.so')
exe=rc.Exe(R+'extracted/exe/Ballerburg.exe')
RANGES=[(0x2378000,0x1000),(0x237f000,0x6000),(0x2399000,0x1000),(0x23b4000,0x1000)]
m=rc.Machine(exe); u=m.uc
state={}
def mix(a,b,c):
    x=(state['seed']^(a*2654435761)^(b*40503)^(c*2246822519))&0xffffffff
    x^=x>>13; x=(x*1274126177)&0xffffffff; return x^(x>>16)
def hook(uc,addr,size,_):
    esp=uc.reg_read(UC_X86_REG_ESP)
    s=struct.unpack('<9I',uc.mem_read(esp,36)); back=s[0]; A=s[1:]
    log=state['log']; v=None
    if addr==0x41efb0: log+=[1,A[0],A[1]&0xff,A[2]]; v=mix(A[0],A[1]&0xff,A[2])&0xffff
    elif addr==0x41f420: log+=[2,A[0],A[1]&0xff,A[2]]; v=mix(A[0],A[1]&0xff,A[2]+1)&0xffff
    elif addr==0x406e60: log+=[3,A[0],A[1]&0xff,*A[2:7]]
    elif addr==0x4a02d0: log+=[4,A[0],A[1]]; v=mix(A[0],A[1],4)&0xfff
    elif addr==0x401820: log+=[5,A[0]]; v=mix(A[0],0,5)%3000
    else: log+=[6,A[0],A[1]&0xff]
    if v is not None: uc.reg_write(UC_X86_REG_EAX,v)
    uc.reg_write(UC_X86_REG_EIP,back); uc.reg_write(UC_X86_REG_ESP,esp+4)
for ad in (0x41efb0,0x41f420,0x406e60,0x4a02d0,0x401820,0x422960):
    u.hook_add(unicorn.UC_HOOK_CODE,hook,begin=ad,end=ad)
base=ctypes.addressof(ctypes.c_uint8.in_dll(lib,'arena'))
bad=[]; homing=0
CASES=3000
for case in range(CASES):
    r=random.Random(case)
    m.reset()
    for lo,n in RANGES: u.mem_write(lo,r.getrandbits(8*n).to_bytes(n,'little'))
    player=r.randrange(4); slot=r.randrange(24)
    u.mem_write(0x2378c82,bytes([r.choice([0,0,1])]))
    h=r.getrandbits(32); u.mem_write(0x23b4358,struct.pack('<I',h)); homing+=((h>>28)&4)==4
    # heights around the target's, so that both signs of the height difference and the small band occur
    for p in range(4):
        u.mem_write(0x237f47a+p*0x160c,struct.pack('<h',r.choice([0,100,-100,r.randrange(-3000,3000)])))
    for va in (0x23b434e,0x23b4354): u.mem_write(va,struct.pack('<h',r.choice([0,30,-30,-60,100,-100,r.randrange(-30000,30000)])))
    ctypes.memset(base,0,0x2700000)
    for lo,n in RANGES: ctypes.memmove(base+lo,bytes(u.mem_read(lo,n)),n)
    state['seed']=r.getrandbits(32); state['log']=[]
    ctypes.c_uint32.in_dll(lib,'seed').value=state['seed']
    ctypes.c_int.in_dll(lib,'n').value=0
    m.call(0x426630,player,slot)
    lib.f426630(player,slot)
    k=ctypes.c_int.in_dll(lib,'n').value
    clog=[x&0xffffffff for x in (ctypes.c_int32*512).in_dll(lib,'lg')[:k]]
    d=[]
    for lo,n in RANGES:
        x=bytes(u.mem_read(lo,n)); y=ctypes.string_at(base+lo,n)
        if x!=y: d+=[(hex(lo+i),x[i],y[i]) for i in range(n) if x[i]!=y[i]]
    if d or clog!=state['log']: bad.append((case,d[:6],state['log'],clog))
print('cases %d, homing %d, mismatches %d'%(CASES,homing,len(bad)),bad[:2]); sys.exit(1 if bad else 0)
