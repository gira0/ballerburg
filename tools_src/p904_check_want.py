#!/usr/bin/env python3
"""0x41aaa0 (computer player: which building or cannon it wants next): calls and return value of the C equal
those of the original on 4000 random states.

  python3 -I tools_src/p904_check_want.py --selfcheck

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
a=src.index('int8_t f41aaa0(int32_t param_1) {\n'); b=src.index('\n}\n',a)+3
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
int8_t f4210e0(int32_t p,uint32_t a,int32_t b){ put(1); put(p); put(a); put(b); return (int8_t)((mix(p,a,1)&7)!=0); }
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
HOOKS=(0x4210e0,0x421ca0,0x421d00,0x421ec0,0x411ef0,0x406730)
for ad in HOOKS:
    u.mem_write(ad,b'\xc3')
    u.hook_add(unicorn.UC_HOOK_CODE,hook,begin=ad,end=ad)
base=ctypes.addressof(ctypes.c_uint8.in_dll(lib,'arena'))
bad=[]; got_types=set()
CASES=4000
for case in range(CASES):
    r=random.Random(case)
    m.reset()
    def w(va,d): u.mem_write(va,bytes(d))
    for lo,n in RANGES: w(lo,r.getrandbits(8*n).to_bytes(n,'little'))
    player=r.randrange(4); c77=r.randrange(3); P=player*0x160c
    w(0x2378c77,[c77])
    idx=r.randrange(4); w(0x237f487+P,[idx])
    listva=0x23b4000+r.randrange(0x800)
    w(0x5354e0+idx*0x14,struct.pack('<I',listva))
    types=[0x22,0x23,0x26,0x2b,0x2e,0x33,0x34]   # the values the lists of the game hold
    w(listva,[r.choice(types) for _ in range(r.randrange(1,30))]+[0x11])
    w(0x237f42c+P,struct.pack('<I',r.getrandbits(32)|r.getrandbits(32)))
    ids=r.sample(range(40),r.randrange(0,8))
    w(0x237f48c+P,[ids[0] if ids else 0xff])
    for k,i_ in enumerate(ids):
        w(0x237f4ee+i_*0xc+P,struct.pack('<H',r.choice([0,5,14,15])<<10|r.randrange(24)<<5|r.randrange(32)))
        w(0x237f4ed+i_*0xc+P,[ids[k+1] if k+1<len(ids) else 0xff])
    w(0x2380404+P,bytes(r.choice([0,12,13,30]) for _ in range(32*24)))
    cs=r.sample(range(24),r.randrange(0,12))
    w(0x237f493+P,[cs[0] if cs else 0xff])
    for k,i_ in enumerate(cs):
        t=r.choice([0x22,0x23,0x24,0x26,0x2e,0x2d,0x31,0x34,0x36,0x10])
        w(0x237ff02+i_*0x24+P,struct.pack('<H',t<<10|r.randrange(1024)))
        w(0x237ff01+i_*0x24+P,[cs[k+1] if k+1<len(cs) else 0xff])
    w(0x239994c+c77*0x144+player*4,struct.pack('<I',r.getrandbits(32)|r.getrandbits(32)|r.getrandbits(32)))
    w(0x239988a+c77*0x144+player,[r.choice([0,1,2,3,4])])
    w(0x536480,[r.choice([0,1,2]) for _ in range(64)])
    ctypes.memset(base,0,0x2700000)
    for lo,n in RANGES: ctypes.memmove(base+lo,bytes(u.mem_read(lo,n)),n)
    state['seed']=r.getrandbits(32); state['log']=[]; state['rand']=0
    lib.reset_rand()
    ctypes.c_uint32.in_dll(lib,'seed').value=state['seed']
    ctypes.c_int.in_dll(lib,'n').value=0
    m.call(0x41aaa0,player)
    want=u.reg_read(UC_X86_REG_EAX)&0xff
    lib.f41aaa0.restype=ctypes.c_uint8
    got=lib.f41aaa0(player); got_types.add(got)
    k=ctypes.c_int.in_dll(lib,'n').value
    clog=[x&0xffffffff for x in (ctypes.c_int32*20000).in_dll(lib,'lg')[:k]]
    d=[]
    for lo,n in RANGES:
        x=bytes(u.mem_read(lo,n)); y=ctypes.string_at(base+lo,n)
        if x!=y: d+=[(hex(lo+i),x[i],y[i]) for i in range(n) if x[i]!=y[i]]
    if d or clog!=state['log'] or got!=want:
        o=state['log']; i=next((i for i in range(min(len(o),len(clog))) if o[i]!=clog[i]),min(len(o),len(clog))); bad.append((case,d[:6],i,o[max(0,i-10):i+10],clog[max(0,i-10):i+10],len(o),len(clog),got,want))
print('cases %d, result types %d, mismatches %d'%(CASES,len(got_types),len(bad)),bad[:2]); sys.exit(1 if bad else 0)
