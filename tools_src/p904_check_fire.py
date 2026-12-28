#!/usr/bin/env python3
"""0x4241f0 (fire the cannon of a slot): calls and memory of the C equal those of the original on 6000 random
states.

  python3 -I tools_src/p904_check_fire.py --selfcheck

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
a=src.index('void f4241f0(int32_t param_1, uint8_t param_2) {\n'); b=src.index('\n}\n',a)+3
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
int8_t f4210e0(int32_t p,uint32_t a,int32_t b){ put(1); put(p); put(a); put(b); return (int8_t)(mix(p,a,1)&1); }
void f483320(int32_t a,int32_t b,int32_t c,int32_t d){ put(2); put(a); put(b); put(c); put(d); }
uint32_t f42bc60(int32_t a,uint32_t b,uint32_t c,uint32_t d){ put(3); put(a); put(b); put(c); put(d); return 0; }
uint32_t f406c10(uint32_t p,uint32_t s){ put(4); put(p); put(s&0xff); return 0; }
uint32_t f401820(uint32_t v){ put(5); put(v); return mix(v,0,5)%600; }
uint16_t f41efb0(int32_t p,uint32_t s,uint32_t t){ put(6); put(p); put(s&0xff); put(t); return (uint16_t)mix(p,s&0xff,t); }
uint32_t f406e60(int32_t a,int32_t b,int32_t c,int32_t d,int32_t e,uint32_t f,uint32_t g){ put(7); put(a); put(b&0xff); put(c); put(d); put(e); put(f); put(g); return 0; }
void f4a7480(uint32_t a){ put(8); put(a); }
'''+src[a:b])
subprocess.run(['gcc','-shared','-fPIC','-O1','-std=gnu99','-fwrapv','-I'+R+'decomp/P9.04',T+'/x.c','-o',T+'/x.so'],check=True)
lib=ctypes.CDLL(T+'/x.so')
exe=rc.Exe(R+'extracted/exe/Ballerburg.exe')
RANGES=[(0x2378000,0x1000),(0x237f000,0x1000),(0x2380800,0x5000),(0x2399000,0x1000),(0x23b4000,0x1000),(0x534000,0x2000),(0x2380000,0x800),(0x2384c00,0x100)]
m=rc.Machine(exe); u=m.uc
state={}
def mix(a,b,c):
    x=(state['seed']^(a*2654435761)^(b*40503)^(c*2246822519))&0xffffffff
    x^=x>>13; x=(x*1274126177)&0xffffffff; return x^(x>>16)
def hook(uc,addr,size,_):
    esp=uc.reg_read(UC_X86_REG_ESP)
    s=struct.unpack('<9I',uc.mem_read(esp,36)); back=s[0]; A=s[1:]
    log=state['log']; v=None
    if addr==0x4210e0: log+=[1,A[0],A[1],A[2]]; v=mix(A[0],A[1],1)&1
    elif addr==0x483320: log+=[2,*A[0:4]]
    elif addr==0x42bc60: log+=[3,*A[0:4]]
    elif addr==0x406c10: log+=[4,A[0],A[1]&0xff]
    elif addr==0x401820: log+=[5,A[0]]; v=mix(A[0],0,5)%600
    elif addr==0x41efb0: log+=[6,A[0],A[1]&0xff,A[2]]; v=mix(A[0],A[1]&0xff,A[2])&0xffff
    elif addr==0x406e60: log+=[7,A[0],A[1]&0xff,*A[2:7]]
    else: log+=[8,A[0]]
    if v is not None: uc.reg_write(UC_X86_REG_EAX,v)
    uc.reg_write(UC_X86_REG_EIP,back); uc.reg_write(UC_X86_REG_ESP,esp+4)
HOOKS=(0x4210e0,0x483320,0x42bc60,0x406c10,0x401820,0x41efb0,0x406e60,0x4a7480)
for ad in HOOKS:
    u.mem_write(ad,b'\xc3')
    u.hook_add(unicorn.UC_HOOK_CODE,hook,begin=ad,end=ad)
base=ctypes.addressof(ctypes.c_uint8.in_dll(lib,'arena'))
bad=[]; fired=0
CASES=6000
for case in range(CASES):
    r=random.Random(case)
    m.reset()
    def w(va,d): u.mem_write(va,bytes(d))
    for lo,n in RANGES: w(lo,r.getrandbits(8*n).to_bytes(n,'little'))
    player=r.randrange(4); slot=r.randrange(24); c77=r.randrange(3)
    P=0x237f400+player*0x160c; K=0x237ff00+player*0x160c+slot*0x24
    w(0x2378c77,[c77]); w(0x2378c74,[r.choice([0,1])]); w(0x2399976+c77*0x144,[r.choice([0,0,1])])
    w(0x2378c6c,struct.pack('<i',r.choice([player,player,0])))
    w(0x2378c75,[r.choice([3,7,8,2])]); w(0x2378c76,[r.choice([4,1])]); w(0x2378ca2,[r.choice([0,1])])
    w(0x2378c54,struct.pack('<i',r.choice([100000,100000,50,-5])))
    w(0x2378c81,[r.randrange(2)])
    for q in range(4):
        for k in range(2): w(0x23807c2+k*2+q*0x160c,struct.pack('<h',r.choice([0,5])))
    w(0x2399980+c77*0x144,bytes(r.choice([0,1,3,250]) for _ in range(4)))
    w(0x2399984+c77*0x144,[r.choice([0,1,250])]); w(0x2399973+c77*0x144,[r.choice([0,1])])
    typ=r.choice([0x34,0x22,0x24,0x26,0x2e,0x28,r.randrange(64)])
    w(K+2,struct.pack('<H',typ<<10|r.randrange(1024)))
    w(K+4,struct.pack('<H',r.choice([0,0,0x3000,0x4000,0x8000,5])))
    w(K+6,struct.pack('<H',r.choice([0,0,0x4000,0x1000,0x8000,0x2000,0x9000,r.randrange(65536)])))
    w(K+0xc,[r.choice([0,1,7,200])])
    w(K+0xe,struct.pack('<H',0x1234)); w(K+0x12,struct.pack('<H',r.choice([0x1234,0x1234,0x999])))
    w(K+0x10,struct.pack('<h',r.randrange(-99,99))); w(K+0x18,struct.pack('<hh',r.randrange(-99,99),r.randrange(-99,99)))
    w(0x2380a1d+player*0x160c,[r.choice([0,0,0xff])]); w(P+0x98,[r.choice([0,0,1])]); w(P+0x87,[r.choice([0,1,2,0xff])])
    w(P+0x20,struct.pack('<iiI',r.choice([0,100,5000,100000,-100]),0,r.choice([0,100,100000])))
    w(0x53502c,struct.pack('<i',r.choice([0,10,400,2000])))
    w(0x534fc4,struct.pack('<64h',*[r.choice([0,100,1000,30000,-4]) for _ in range(64)]))
    w(0x53508c,struct.pack('<h',r.choice([0,10,100,-10])))
    w(0x5351da,bytes(r.choice([0,0,1,5,200]) for _ in range(64)))
    w(0x53520a,bytes(r.choice([0,1,1,2]) for _ in range(20)))
    w(0x53516c,bytes(r.randrange(1,256) for _ in range(64)))
    ctypes.memset(base,0,0x2700000)
    for lo,n in RANGES: ctypes.memmove(base+lo,bytes(u.mem_read(lo,n)),n)
    state['seed']=r.getrandbits(32); state['log']=[]
    ctypes.c_uint32.in_dll(lib,'seed').value=state['seed']
    ctypes.c_int.in_dll(lib,'n').value=0
    m.call(0x4241f0,player,slot)
    lib.f4241f0(player,slot)
    fired+=any(x==0x406c10 for x in ()) or 4 in state['log']
    k=ctypes.c_int.in_dll(lib,'n').value
    clog=[x&0xffffffff for x in (ctypes.c_int32*512).in_dll(lib,'lg')[:k]]
    d=[]
    for lo,n in RANGES:
        x=bytes(u.mem_read(lo,n)); y=ctypes.string_at(base+lo,n)
        if x!=y: d+=[(hex(lo+i),x[i],y[i]) for i in range(n) if x[i]!=y[i]]
    if d or clog!=state['log']: bad.append((case,d[:6],state['log'],clog))
print('cases %d, fired %d, mismatches %d'%(CASES,fired,len(bad)),bad[:2]); sys.exit(1 if bad else 0)
