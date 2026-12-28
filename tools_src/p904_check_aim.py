#!/usr/bin/env python3
"""0x422960 (computer player: aim a gun): calls and memory of the C equal those of the original on 20000
random states.

  python3 -I tools_src/p904_check_aim.py --selfcheck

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
a=src.index('/* the wind of this moment (none while'); b=src.index('\n}\n',src.index('void f422960(int32_t param_1, uint8_t param_2) {\n',a))+3
ta=src.index('/* the shorter way round between two headings'); tb=src.index('\n}\n',ta)+3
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
#define PL(p) ((uint32_t)(p) * 0x160cu)
uint32_t seed, rnd; int32_t lg[512]; int n;
static void put(int32_t a){ if(n<512) lg[n++]=a; }
static uint32_t mix(uint32_t a,uint32_t b,uint32_t c){ uint32_t x=seed^(a*2654435761u)^(b*40503u)^(c*2246822519u); x^=x>>13; x*=1274126177u; return x^(x>>16); }
uint16_t f41efb0(int32_t p,uint32_t s,uint32_t t){ put(1); put(p); put(s&0xff); put(t); return (uint16_t)mix(p,s&0xff,t); }
int16_t f41f420(int32_t p,uint32_t s,uint32_t t){ put(2); put(p); put(s&0xff); put(t); return (int16_t)mix(p,s&0xff,t+1); }
uint32_t f4a02d0(int32_t x,int32_t z){ put(3); put(x); put(z); return mix(x,z,4)&0xfff; }
uint32_t f401820(uint32_t v){ put(4); put(v); return mix(v,0,5)%5000; }
int32_t f401540(uint32_t x,uint32_t z,uint32_t h){ put(5); put(x); put(z); put(h); return mix(x,z,6)&0xffff; }
int32_t f425160(int32_t a,int16_t b,int16_t c){ put(6); put(a); put((uint16_t)b); put((uint16_t)c); return (int32_t)(mix(a,(uint16_t)b,(uint16_t)c)%20000)-10000; }
int32_t f425200(int32_t a,int16_t b,int16_t c){ put(7); put(a); put((uint16_t)b); put((uint16_t)c); return (int32_t)(mix((uint16_t)c,a,(uint16_t)b)%20000)-10000; }
uint32_t f411ef0(void){ put(8); return mix(rnd++,0,7)&0x7fff; }
static int32_t turn_towards(int32_t a, int32_t b);
"""+src[ta:tb]+src[a:b])
subprocess.run(['gcc','-shared','-fPIC','-O1','-std=gnu99','-fwrapv','-I'+R+'decomp/P9.04',T+'/x.c','-o',T+'/x.so'],check=True)
lib=ctypes.CDLL(T+'/x.so')
exe=rc.Exe(R+'extracted/exe/Ballerburg.exe')
RANGES=[(0x2378000,0x1000),(0x237f000,0x6800),(0x2398000,0x2000),(0x23a8000,0x3000),(0x535000,0x1000)]
m=rc.Machine(exe); u=m.uc
state={}
def mix(a,b,c):
    x=(state['seed']^(a*2654435761)^(b*40503)^(c*2246822519))&0xffffffff
    x^=x>>13; x=(x*1274126177)&0xffffffff; return x^(x>>16)
def hook(uc,addr,size,_):
    esp=uc.reg_read(UC_X86_REG_ESP)
    s=struct.unpack('<5I',uc.mem_read(esp,20)); back=s[0]; A=s[1:]
    log=state['log']; M=0xffffffff
    if addr==0x41efb0: log+=[1,A[0],A[1]&0xff,A[2]]; v=mix(A[0],A[1]&0xff,A[2])&0xffff
    elif addr==0x41f420: log+=[2,A[0],A[1]&0xff,A[2]]; v=mix(A[0],A[1]&0xff,A[2]+1)&0xffff
    elif addr==0x4a02d0: log+=[3,A[0],A[1]]; v=mix(A[0],A[1],4)&0xfff
    elif addr==0x401820: log+=[4,A[0]]; v=mix(A[0],0,5)%5000
    elif addr==0x401540: log+=[5,*A[0:3]]; v=mix(A[0],A[1],6)&0xffff
    elif addr==0x425160: b,c=A[1]&0xffff,A[2]&0xffff; log+=[6,A[0],b,c]; v=(mix(A[0],b,c)%20000-10000)&M
    elif addr==0x425200: b,c=A[1]&0xffff,A[2]&0xffff; log+=[7,A[0],b,c]; v=(mix(c,A[0],b)%20000-10000)&M
    else: log+=[8]; v=mix(state['rnd'],0,7)&0x7fff; state['rnd']+=1
    uc.reg_write(UC_X86_REG_EAX,v)
    uc.reg_write(UC_X86_REG_EIP,back); uc.reg_write(UC_X86_REG_ESP,esp+4)
for ad in (0x41efb0,0x41f420,0x4a02d0,0x401820,0x401540,0x425160,0x425200,0x411ef0):
    u.hook_add(unicorn.UC_HOOK_CODE,hook,begin=ad,end=ad)
base=ctypes.addressof(ctypes.c_uint8.in_dll(lib,'arena'))
bad=[]; paths={}
CASES=20000
def s16(v): return struct.pack('<H',v&0xffff)
for case in range(CASES):
    r=random.Random(case)
    m.reset()
    state['seed']=r.getrandbits(32); state['log']=[]; state['rnd']=0
    for lo,n in RANGES: u.mem_write(lo,r.getrandbits(8*n).to_bytes(n,'little'))
    p1=r.randrange(4); p2=r.randrange(24); K=p1*0x160c+p2*0x24
    u.mem_write(0x2385498,struct.pack('<I',0x23a8000))
    c77=r.randrange(4); u.mem_write(0x2378c77,bytes([c77]))
    u.mem_write(0x2378c74,bytes([r.choice([0,1,2,3])])); u.mem_write(0x2399974+c77*0x144,bytes([r.choice([0,1])]))
    u.mem_write(0x237f498+p1*0x160c,bytes([r.choice([0,3,6,9,12,15,r.randrange(256)])]))
    u.mem_write(0x2378c82,bytes([r.choice([0,0,1])]))
    u.mem_write(0x2378c54,struct.pack('<i',r.randrange(0,1<<20)))
    owner2=r.randrange(4); slot2=r.randrange(24); w2=(owner2<<14)|r.choice([0,0x100])|slot2
    how=r.randrange(4)
    if how==0: w3=w2
    elif how==1: w3=(owner2<<14)|r.choice([0,0x100])|r.randrange(24)
    elif how==2: w3=(owner2<<14)|r.choice([0,0x100])|slot2
    else: w3=(r.randrange(4)<<14)|r.choice([0,0x100])|r.randrange(24)
    typ=r.choice([0x2b,0x2c,0x22,0x23,0x26,0x2e,0x33,0x34,r.randrange(0x30)])
    u.mem_write(0x237ff14+K,s16(w2)); u.mem_write(0x237ff16+K,s16(w3))
    u.mem_write(0x237ff02+K,s16((typ<<10)|r.randrange(1024)))
    u.mem_write(0x237ff0d+K,bytes([r.choice([0,1,100,255,r.randrange(256)])]))
    # the stored position of the old target equals the present one in half of the cases
    t=1 if w2&0x100 else 0
    if r.random()<0.6:
        u.mem_write(0x237ff18+K,s16(mix(owner2,slot2,0x4fe288+t))); u.mem_write(0x237ff1a+K,s16(mix(owner2,slot2,0x4fe280+t)))
    q=0x237ff00+owner2*0x160c+slot2*0x24
    if q+0xc!=0x237ff18+K and r.random()<0.5:
        u.mem_write(q+0x12,bytes(u.mem_read(q+0xc,2))); u.mem_write(q+0x16,bytes(u.mem_read(q+0x10,2)))
    ctypes.memset(base,0,0x2700000)
    for lo,n in RANGES: ctypes.memmove(base+lo,bytes(u.mem_read(lo,n)),n)
    ctypes.c_uint32.in_dll(lib,'seed').value=state['seed']; ctypes.c_uint32.in_dll(lib,'rnd').value=0
    ctypes.c_int.in_dll(lib,'n').value=0
    m.call(0x422960,p1,p2)
    lib.f422960(p1,p2)
    k=ctypes.c_int.in_dll(lib,'n').value
    clog=[x&0xffffffff for x in (ctypes.c_int32*512).in_dll(lib,'lg')[:k]]
    d=[]
    for lo,n in RANGES:
        x=bytes(u.mem_read(lo,n)); y=ctypes.string_at(base+lo,n)
        if x!=y: d+=[(hex(lo+i),x[i],y[i]) for i in range(n) if x[i]!=y[i]]
    L=state['log']
    key=(len(L),L[:1]==[8]); paths[key]=paths.get(key,0)+1
    if d or clog!=L: bad.append((case,hex(typ),how,d[:6],L,clog))
print('cases %d, call shapes %d, mismatches %d'%(CASES,len(paths),len(bad)),bad[:2]); sys.exit(1 if bad else 0)
