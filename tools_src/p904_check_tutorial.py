#!/usr/bin/env python3
"""0x421380 (tutorial script: advance the stage and give the hints): calls and memory of the C equal those of
the original on 6000 random states.

  python3 -I tools_src/p904_check_tutorial.py --selfcheck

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
a=src.index('void f421380(void) {\n'); b=src.index('\n}\n',a)+3
open(T+'/x.c','w').write('''#include <stdint.h>
#include <stdlib.h>
#include "arena.h"
uint8_t arena[ARENA_SIZE];
#ifndef MI16
#define MI16(a) (*(int16_t *)(arena + (a)))
#ifndef MI8
#define MI8(a) (*(int8_t *)(arena + (a)))
#endif
#endif
#define PL(p) ((uint32_t)(p) * 0x160cu)
uint32_t seed; int32_t lg[20000]; int n;
static void put(int32_t a){ if(n<20000) lg[n++]=a; }
static uint32_t mix(uint32_t a,uint32_t b,uint32_t c){ uint32_t x=seed^(a*2654435761u)^(b*40503u)^(c*2246822519u); x^=x>>13; x*=1274126177u; return x^(x>>16); }
static uint32_t h3(uint32_t a,uint32_t b,uint32_t c){ return mix(a,b,c); }
int8_t f4210e0(int32_t p,uint32_t a,int32_t b){ put(1); put(p); put(a); put(b); return (int8_t)((h3(p,a,1)&1)?(h3(p,a,2)&7):0); }
int8_t f4212d0(int32_t p,int8_t a){ put(2); put(p); put((uint8_t)a); return (int8_t)(h3(p,(uint8_t)a,3)&1); }
uint8_t f418c20(int32_t p,int32_t a,uint32_t b){ put(3); put(p); put(a); put(b); uint32_t v=h3(p,a,4); return (v&7)==0?0xff:(uint8_t)(v&15); }
int16_t f41f420(int32_t p,uint32_t a,uint32_t t){ put(4); put(p); put(a&0xff); put(t); return (int16_t)h3(p,a&0xff,t); }
uint16_t f41efb0(int32_t p,uint32_t a,uint32_t t){ put(5); put(p); put(a&0xff); put(t); return (uint16_t)h3(p,a&0xff,t+1); }
uint32_t f4a02d0(int32_t x,int32_t z){ put(6); put(x); put(z); return h3(x,z,6)&0xfff; }
void f498cc0(uint32_t a){ put(7); put(a); }
void f4658b0(int32_t a){ put(8); put(a); }
'''+src[a:b])
subprocess.run(['gcc','-shared','-fPIC','-O1','-std=gnu99','-fwrapv','-I'+R+'decomp/P9.04',T+'/x.c','-o',T+'/x.so'],check=True)
lib=ctypes.CDLL(T+'/x.so')
exe=rc.Exe(R+'extracted/exe/Ballerburg.exe')
RANGES=[(0x2378000,0x1000),(0x237f000,0x1000),(0x2380800,0x5000),(0x2399000,0x3000),(0x23b4000,0x1000),(0x23a3000,0x1000),(0x534000,0x3000),(0x2380000,0x800),(0x2384c00,0x100)]
m=rc.Machine(exe); u=m.uc
state={}
def mix(a,b,c):
    x=(state['seed']^(a*2654435761)^(b*40503)^(c*2246822519))&0xffffffff
    x^=x>>13; x=(x*1274126177)&0xffffffff; return x^(x>>16)
def hook(uc,addr,size,_):
    esp=uc.reg_read(UC_X86_REG_ESP)
    s=struct.unpack('<9I',uc.mem_read(esp,36)); back=s[0]; A=s[1:]
    log=state['log']; v=None
    if addr==0x4210e0: log+=[1,A[0],A[1],A[2]]; v=(mix(A[0],A[1],2)&7) if mix(A[0],A[1],1)&1 else 0
    elif addr==0x4212d0: log+=[2,A[0],A[1]&0xff]; v=mix(A[0],A[1]&0xff,3)&1
    elif addr==0x418c20: log+=[3,A[0],A[1],A[2]]; x=mix(A[0],A[1],4); v=0xff if x&7==0 else x&15
    elif addr==0x41f420: log+=[4,A[0],A[1]&0xff,A[2]]; v=mix(A[0],A[1]&0xff,A[2])&0xffff
    elif addr==0x41efb0: log+=[5,A[0],A[1]&0xff,A[2]]; v=mix(A[0],A[1]&0xff,A[2]+1)&0xffff
    elif addr==0x4a02d0: log+=[6,A[0],A[1]]; v=mix(A[0],A[1],6)&0xfff
    elif addr==0x498cc0: log+=[7,A[0]]
    else: log+=[8,A[0]]
    if v is not None: uc.reg_write(UC_X86_REG_EAX,v)
    uc.reg_write(UC_X86_REG_EIP,back); uc.reg_write(UC_X86_REG_ESP,esp+4)
HOOKS=(0x4210e0,0x4212d0,0x418c20,0x41f420,0x41efb0,0x4a02d0,0x498cc0,0x4658b0)
for ad in HOOKS:
    u.mem_write(ad,b'\xc3')
    u.hook_add(unicorn.UC_HOOK_CODE,hook,begin=ad,end=ad)
base=ctypes.addressof(ctypes.c_uint8.in_dll(lib,'arena'))
bad=[]; stages=set()
CASES=6000
for case in range(CASES):
    r=random.Random(case)
    m.reset()
    def w(va,d): u.mem_write(va,bytes(d))
    for lo,n in RANGES: w(lo,r.getrandbits(8*n).to_bytes(n,'little'))
    part=r.choice([1,1,1,2,3,0]); stage=r.randrange(12)
    w(0x2378c76,[part]); w(0x2378c78,[stage]); stages.add((part,stage))
    for a in (0x2378fc6,0x2378fc7,0x2378fc8,0x2378fca,0x2378fcb,0x2378caa): w(a,[r.choice([0,1])])
    w(0x2378fcc,[r.randrange(6)]); w(0x2378fcd,[r.choice([0x70,0x73,0])]); w(0x2378fc9,[r.randrange(4)])
    w(0x2378fc2,struct.pack('<h',r.randrange(-360,360))); w(0x2378fc4,struct.pack('<h',r.randrange(-100,2000)))
    w(0x239b377,[r.choice([2,4,0])]); w(0x23a383f,[r.choice([0xc,0xb,0])]); w(0x23a3838,[r.randrange(24)])
    w(0x2378c54,struct.pack('<i',r.randrange(-100,60000)))
    ctypes.memset(base,0,0x2700000)
    for lo,n in RANGES: ctypes.memmove(base+lo,bytes(u.mem_read(lo,n)),n)
    state['seed']=r.getrandbits(32); state['log']=[]; state['rand']=0
    ctypes.c_uint32.in_dll(lib,'seed').value=state['seed']
    ctypes.c_int.in_dll(lib,'n').value=0
    m.call(0x421380)
    lib.f421380()
    k=ctypes.c_int.in_dll(lib,'n').value
    clog=[x&0xffffffff for x in (ctypes.c_int32*20000).in_dll(lib,'lg')[:k]]
    d=[]
    for lo,n in RANGES:
        x=bytes(u.mem_read(lo,n)); y=ctypes.string_at(base+lo,n)
        if x!=y: d+=[(hex(lo+i),x[i],y[i]) for i in range(n) if x[i]!=y[i]]
    if d or clog!=state['log']: bad.append((case,part,stage,d[:6],state['log'][:20],clog[:20]))
print('cases %d, (part, stage) pairs %d, mismatches %d'%(CASES,len(stages),len(bad)),bad[:2]); sys.exit(1 if bad else 0)
