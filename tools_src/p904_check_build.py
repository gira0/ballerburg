#!/usr/bin/env python3
"""0x41aff0 (computer player: choose and place the next building): calls, result and memory of the C equal
those of the original on 1500 random states.

  python3 -I tools_src/p904_check_build.py --selfcheck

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
a=src.index('uint32_t f41aff0(uint32_t param_1) {\n'); b=src.index('\n}\n',a)+3
open(T+'/x.c','w').write("""#include <stdint.h>
#include <stdlib.h>
#include <string.h>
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
uint32_t seed, rnd, h, calls, rate;
static void put(uint32_t a){ h=(h^a)*16777619u; calls++; }
static uint32_t mix(uint32_t a,uint32_t b,uint32_t c){ uint32_t x=seed^(a*2654435761u)^(b*40503u)^(c*2246822519u); x^=x>>13; x*=1274126177u; return x^(x>>16); }
int8_t f4210e0(int32_t p,uint32_t t,int32_t m){ put(1); put(p); put(t&0xff); put(m); uint32_t x=mix(p,t&0xff,m); return (int8_t)((x&7)?x%4:x%256); }
static int32_t blocked(int k,int32_t p,uint32_t x,uint32_t y){ put(k); put(p); put(x&0xff); put(y&0xff); return mix(x&0xff,y&0xff,k)%1000<rate ? 1 : -(int32_t)(mix(y,x,k)&1); }
uint32_t f421ca0(int32_t p,uint8_t x,uint32_t y){ return blocked(2,p,x,y); }
int32_t f421d00(int32_t p,uint32_t x,uint32_t y){ return blocked(3,p,x,y); }
int32_t f421ec0(int32_t p,uint32_t x,uint32_t y){ return blocked(4,p,x,y); }
uint32_t f411ef0(void){ put(5); return mix(rnd++,0,7)&0x7fff; }
uint32_t f406730(int32_t o,int32_t t,uint32_t x,uint32_t y,uint32_t e){ put(6); put(o); put(t&0xff); put(x&0xff); put(y&0xff); put(e&0xff); return 0; }
"""+src[a:b])
subprocess.run(['gcc','-shared','-fPIC','-O1','-std=gnu99','-fwrapv','-I'+R+'decomp/P9.04',T+'/x.c','-o',T+'/x.so'],check=True)
lib=ctypes.CDLL(T+'/x.so'); lib.f41aff0.restype=ctypes.c_uint32
exe=rc.Exe(R+'extracted/exe/Ballerburg.exe')
RANGES=[(0x2378000,0x1000),(0x237f000,0x6000),(0x2399000,0x1000),(0x23a8000,0x1000),(0x534000,0x3000)]
m=rc.Machine(exe); u=m.uc; m.MOST=10**8
state={}
def mix(a,b,c):
    x=(state['seed']^(a*2654435761)^(b*40503)^(c*2246822519))&0xffffffff
    x^=x>>13; x=(x*1274126177)&0xffffffff; return x^(x>>16)
def put(*v):
    for a in v:
        state['h']=((state['h']^(a&0xffffffff))*16777619)&0xffffffff; state['calls']+=1
def hook(uc,addr,size,_):
    esp=uc.reg_read(UC_X86_REG_ESP)
    s=struct.unpack('<6I',uc.mem_read(esp,24)); back=s[0]; A=s[1:]
    if addr==0x4210e0:
        put(1,A[0],A[1]&0xff,A[2]); x=mix(A[0],A[1]&0xff,A[2]); v=(x%4 if x&7 else x%256)&0xff
    elif addr in (0x421ca0,0x421d00,0x421ec0):
        k={0x421ca0:2,0x421d00:3,0x421ec0:4}[addr]; x,y=A[1]&0xff,A[2]&0xff; put(k,A[0],x,y)
        # the second mix takes the arguments as they are: the C passes bytes
        v=1 if mix(x,y,k)%1000<state['rate'] else (-(mix(y,x,k)&1))&0xffffffff
    elif addr==0x411ef0: put(5); v=mix(state['rnd'],0,7)&0x7fff; state['rnd']+=1
    else: put(6,A[0],A[1]&0xff,A[2]&0xff,A[3]&0xff,A[4]&0xff); v=0
    uc.reg_write(UC_X86_REG_EAX,v)
    uc.reg_write(UC_X86_REG_EIP,back); uc.reg_write(UC_X86_REG_ESP,esp+4)
for ad in (0x4210e0,0x421ca0,0x421d00,0x421ec0,0x411ef0,0x406730):
    u.hook_add(unicorn.UC_HOOK_CODE,hook,begin=ad,end=ad)
base=ctypes.addressof(ctypes.c_uint8.in_dll(lib,'arena'))
bad=[]; results={}
CASES=1500
KINDS=[1,4,6,9,0xc,0xd,0xe,0x12,0x14,0x15,0x18,0x19,0x1b,0x1c,0x1d,0x1e,0x22,0x11]
for case in range(CASES):
    r=random.Random(case)
    m.reset()
    state['seed']=r.getrandbits(32); state['h']=2166136261; state['calls']=0; state['rnd']=0
    state['rate']=r.choice([0,1,5,50])
    for lo,n in RANGES: u.mem_write(lo,r.getrandbits(8*n).to_bytes(n,'little'))
    p=r.randrange(4); P=p*0x160c
    c77=r.randrange(4); O=c77*0x144
    u.mem_write(0x2378c77,bytes([c77]))
    u.mem_write(0x2378c74,bytes([r.choice([0,1,2])]))
    u.mem_write(0x2378c54,struct.pack('<i',r.choice([0,100,1000,1000,5000,r.randrange(0,100000)])))
    u.mem_write(0x2399977+O,bytes([r.choice([0,1,1]),r.choice([2,30,200])]))
    u.mem_write(0x239997b+O,bytes([r.choice([1,3,200])])); u.mem_write(0x239997d+O,bytes([r.choice([1,200,200])]))
    u.mem_write(0x23999b4+O+p*4,struct.pack('<I',r.choice([0,0xffffffff,0xffffffff,0xffffffff,r.getrandbits(32)])))
    u.mem_write(0x534e80,struct.pack('<i',r.choice([0,1,2,4,4])))
    u.mem_write(0x53516c,bytes(r.randrange(1,256) for _ in range(64)))
    for t in range(64): u.mem_write(0x534f88+t*2,struct.pack('<h',r.randrange(0,500)))
    u.mem_write(0x536480,bytes(r.choice([1,2,2,3,4]) for _ in range(64)))
    order=[r.choice([0x12,0x14,0x15,0x18,0x19,0x1b,0x1c,0x1d,0x12,0x14]) for _ in range(r.randrange(1,12))]+[0x11]
    ch=r.randrange(6)
    u.mem_write(0x237f487+P,bytes([ch])); u.mem_write(0x5354dc+ch*0x14,struct.pack('<I',0x23a8000))
    u.mem_write(0x23a8000,bytes(order))
    u.mem_write(0x237f441+P,bytes([r.choice([0,1,2,len(order),len(order)+1,r.randrange(14)])]))
    u.mem_write(0x237f498+P,bytes([r.choice([0,3,7,10,12])]))
    u.mem_write(0x237f48e+P,bytes([r.randrange(8),r.randrange(8)]))
    u.mem_write(0x237f420+P,struct.pack('<i',r.choice([0,200,100000,100000])))
    u.mem_write(0x237f443+P,bytes([r.choice([0,0,1])])); u.mem_write(0x237f4b4+P,bytes([r.randrange(16)]))
    ncell=r.choice([0,1,3,8,14])
    u.mem_write(0x237f48c+P,bytes([0 if ncell else 0xff]))
    for c in range(ncell):
        u.mem_write(0x237f4ed+c*0xc+P,bytes([c+1 if c+1<ncell else 0xff]))
        u.mem_write(0x237f4ee+c*0xc+P,struct.pack('<H',(r.choice(KINDS)<<10)|(r.randrange(24)<<5)|r.randrange(32)))
        u.mem_write(0x237f4f2+c*0xc+P,bytes([r.randrange(256)]))
    # the ground: mostly free, sometimes mostly built over
    occ=r.choice([0,0.002,0.02,0.3,1.0])
    u.mem_write(0x2380104+P,bytes((r.randrange(0xff) if r.random()<occ else 0xff) for _ in range(0x300)))
    ctypes.memset(base,0,0x2700000)
    for lo,n in RANGES: ctypes.memmove(base+lo,bytes(u.mem_read(lo,n)),n)
    for nm,v in (('seed',state['seed']),('rnd',0),('h',2166136261),('calls',0),('rate',state['rate'])): ctypes.c_uint32.in_dll(lib,nm).value=v
    a=m.call(0x41aff0,p)
    b=lib.f41aff0(p)
    d=[]
    for lo,n in RANGES:
        x=bytes(u.mem_read(lo,n)); y=ctypes.string_at(base+lo,n)
        if x!=y: d+=[(hex(lo+i),x[i],y[i]) for i in range(n) if x[i]!=y[i]]
    hc=ctypes.c_uint32.in_dll(lib,'h').value; cc=ctypes.c_uint32.in_dll(lib,'calls').value
    key=(a,state['rnd'], state['calls']>1000); results[key[0],min(key[1],3),key[2]]=results.get((key[0],min(key[1],3),key[2]),0)+1
    if d or a!=b or hc!=state['h'] or cc!=state['calls']: bad.append((case,a,b,state['calls'],cc,d[:6]))
print('cases %d, (result, random draws, searched) %s, mismatches %d'%(CASES,sorted(results.items()),len(bad)),bad[:3]); sys.exit(1 if bad else 0)
