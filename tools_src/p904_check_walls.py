#!/usr/bin/env python3
"""0x41c6a0 (computer player: place a wall or tower): calls, result and memory of the C equal those of the
original on 1500 random states. 0x41eef0 runs on both sides (the module's C against the original).

  python3 -I tools_src/p904_check_walls.py --selfcheck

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
def cut(start):
    a=src.index(start); return src[a:src.index('\n}\n',a)+3]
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
int8_t f4210e0(int32_t p,uint32_t t,int32_t m){ put(1); put(p); put(t&0xff); put(m); t&=0xff; uint32_t x=mix(p,t,m); uint32_t v=(x&7)?x%5:x%256; if(t==0x18&&v==0) v=1; return (int8_t)v; }
uint32_t f421ca0(int32_t p,uint8_t x,uint32_t y){ put(2); put(p); put(x); put(y&0xff); return mix(x,y&0xff,2)%1000<rate ? 1 : 0; }
uint32_t f406730(int32_t o,int32_t t,uint32_t x,uint32_t y,uint32_t e){ put(6); put(o); put(t&0xff); put(x&0xff); put(y&0xff); put(e&0xff); return 0; }
"""+cut('uint32_t f41eef0(int32_t param_1, int8_t param_2, int8_t param_3, int8_t param_4) {\n')
+cut('static uint32_t walls_next(int32_t p')+cut('uint32_t f41c6a0(uint32_t param_1) {\n'))
subprocess.run(['gcc','-shared','-fPIC','-O1','-std=gnu99','-fwrapv','-I'+R+'decomp/P9.04',T+'/x.c','-o',T+'/x.so'],check=True)
lib=ctypes.CDLL(T+'/x.so'); lib.f41c6a0.restype=ctypes.c_uint32
exe=rc.Exe(R+'extracted/exe/Ballerburg.exe')
RANGES=[(0x2378000,0x1000),(0x237f000,0x6000),(0x2399000,0x1000),(0x534000,0x3000)]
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
        t=A[1]&0xff; put(1,A[0],t,A[2]); x=mix(A[0],t,A[2]); v=x%5 if x&7 else x%256
        if t==0x18 and v==0: v=1
    elif addr==0x421ca0:
        x,y=A[1]&0xff,A[2]&0xff; put(2,A[0],x,y); v=1 if mix(x,y,2)%1000<state['rate'] else 0
    else: put(6,A[0],A[1]&0xff,A[2]&0xff,A[3]&0xff,A[4]&0xff); v=0; state['built']=A[1]&0xff
    uc.reg_write(UC_X86_REG_EAX,v)
    uc.reg_write(UC_X86_REG_EIP,back); uc.reg_write(UC_X86_REG_ESP,esp+4)
for ad in (0x4210e0,0x421ca0,0x406730):
    u.hook_add(unicorn.UC_HOOK_CODE,hook,begin=ad,end=ad)
base=ctypes.addressof(ctypes.c_uint8.in_dll(lib,'arena'))
bad=[]; results={}
CASES=1500
KINDS=[1,4,6,9,0xc,0xd,0xe,0x12,0x14,0x15,0x18,0x19,0x1b,0x1c,0x1d,0x1e,0x22,0x11]
for case in range(CASES):
    r=random.Random(case)
    m.reset()
    state.clear(); state['seed']=r.getrandbits(32); state['h']=2166136261; state['calls']=0; state['rnd']=0
    state['rate']=r.choice([0,1,5,50])
    for lo,n in RANGES: u.mem_write(lo,r.getrandbits(8*n).to_bytes(n,'little'))
    p=r.randrange(4); P=p*0x160c
    c77=r.randrange(4); O=c77*0x144
    u.mem_write(0x2378c77,bytes([c77]))
    u.mem_write(0x2378c74,bytes([r.choice([0,1,2])]))
    u.mem_write(0x2378c54,struct.pack('<i',r.choice([0,100,1000,5000,r.randrange(0,100000)])))
    u.mem_write(0x2399977+O,bytes([r.choice([0,1,1,1]),r.choice([5,30,200,200])]))
    u.mem_write(0x239997c+O,bytes([r.choice([1,200,200,200])])); u.mem_write(0x239997e+O,bytes([r.choice([1,200])]))
    flags=r.choice([0,0xffffffff,0xffffffff,1,0x41,0x1000,0x3000,r.getrandbits(32),r.getrandbits(32)])
    u.mem_write(0x23999b4+O+p*4,struct.pack('<I',flags))
    u.mem_write(0x237f42c+P,struct.pack('<I',r.choice([0,2,2])))
    u.mem_write(0x534e80,struct.pack('<i',r.choice([0,2,4,4,4])))
    u.mem_write(0x536480,bytes(r.choice([1,2,3]) for _ in range(64)))
    for t in range(64): u.mem_write(0x534f88+t*2,struct.pack('<h',100 if t==0 else r.randrange(0,r.choice([300,1200]))))
    ch=r.randrange(6); u.mem_write(0x237f487+P,bytes([ch])); L=r.choice([0,1,2,5])
    u.mem_write(0x5354d8+ch*0x14,bytes([L])); u.mem_write(0x5353d5+L,bytes([r.choice([0,3,10])]))
    u.mem_write(0x237f4a8+P,struct.pack('<h',r.choice([0,5,100,100,100])))
    u.mem_write(0x237f48e+P,bytes([r.randrange(8),r.randrange(8)]))
    u.mem_write(0x237f420+P,struct.pack('<i',r.choice([0,200,3000,100000,100000])))
    u.mem_write(0x237f4b4+P,bytes([r.choice([15,15,r.randrange(16)])]))
    ncell=r.choice([1,3,8,14])
    u.mem_write(0x237f48c+P,bytes([0 if r.random()<0.97 else 0xff]))
    cells=[]
    for c in range(ncell):
        k=r.choice([1,4,6,9,0xc,0xd,0xe,0xf,0x12,0x18,0x19,0x1b,0x1c,0x1d,0x11,3,7])
        cx=r.randrange(32); cy=r.randrange(24); cells.append((c,cx,cy))
        u.mem_write(0x237f4ed+c*0xc+P,bytes([c+1 if c+1<ncell else 0xff]))
        u.mem_write(0x237f4ee+c*0xc+P,struct.pack('<H',(k<<10)|(cy<<5)|cx))
    ground=bytearray(b'\xff'*0x300)
    for c,cx,cy in cells:
        for dx in range(r.randrange(1,4)):
            for dy in range(r.randrange(1,4)):
                if cx+dx<32 and cy+dy<24: ground[(cx+dx)*0x18+cy+dy]=c
    for _ in range(r.choice([0,5,60,300])): ground[r.randrange(0x300)]=r.randrange(ncell)
    if r.random()<0.05: ground=bytearray(r.randrange(ncell) for _ in range(0x300))
    u.mem_write(0x2380104+P,bytes(ground))
    ctypes.memset(base,0,0x2700000)
    for lo,n in RANGES: ctypes.memmove(base+lo,bytes(u.mem_read(lo,n)),n)
    for nm,v in (('seed',state['seed']),('rnd',0),('h',2166136261),('calls',0),('rate',state['rate'])): ctypes.c_uint32.in_dll(lib,nm).value=v
    a=m.call(0x41c6a0,p)
    b=lib.f41c6a0(p)
    d=[]
    for lo,n in RANGES:
        x=bytes(u.mem_read(lo,n)); y=ctypes.string_at(base+lo,n)
        if x!=y: d+=[(hex(lo+i),x[i],y[i]) for i in range(n) if x[i]!=y[i]]
    hc=ctypes.c_uint32.in_dll(lib,'h').value; cc=ctypes.c_uint32.in_dll(lib,'calls').value
    key=(a,state.get('built'),state['calls']>100); results[key]=results.get(key,0)+1
    if d or a!=b or hc!=state['h'] or cc!=state['calls']: bad.append((case,a,b,state['calls'],cc,d[:6]))
print('cases %d, (result, piece built, searched) %s, mismatches %d'%(CASES,sorted(results.items(),key=str),len(bad)),bad[:3]); sys.exit(1 if bad else 0)
