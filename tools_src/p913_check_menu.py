#!/usr/bin/env python3
"""0x483460 (which entries a menu page offers): calls and memory of the C equal those of the original on
3000 random states.

  python3 -I tools_src/p913_check_menu.py --selfcheck

Runs the original in the emulator with its callees hooked, and the module C with the same stubs.
No game bytes are printed or stored; needs extracted/exe/Ballerburg.exe."""
import os, sys, tempfile
import struct, random, ctypes, subprocess
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/'
T=tempfile.mkdtemp()
sys.path.insert(0,R+'tools_src')
import removal_callees as rc, unicorn
from unicorn.x86_const import *
src=open(R+'decomp/P9.13/P9_13.c').read()
a=src.index('void f483460(int32_t param_1) {\n    uint8_t'); b=src.index('/* 0x484cb0',a)
open(T+'/x.c','w').write('''#include <stdint.h>
#include <string.h>
#include "arena.h"
uint8_t arena[ARENA_SIZE];
#define MI8(a) (*(int8_t *)(arena + (a)))
#define MI16(a) (*(int16_t *)(arena + (a)))
uint32_t seed; int32_t lg[4096]; int n;
static void put(int32_t a){ if(n<4096) lg[n++]=a; }
static uint32_t mix(uint32_t a,uint32_t b,uint32_t c){ uint32_t x=seed^(a*2654435761u)^(b*40503u)^(c*2246822519u); x^=x>>13; x*=1274126177u; return x^(x>>16); }
static uint8_t ret(uint32_t x){ return (x&3)==0 ? 0 : (x>>2)&3 ? (x>>4)&3 : (uint8_t)(x>>4); }
int32_t f4210e0(int32_t a,int32_t b,int32_t c){ put(1); put(a); put(b); put(c); return ret(mix(a,b,c)); }
int8_t f4212d0(int32_t a,uint32_t b){ put(2); put(a); put(b&0xff); return (int8_t)ret(mix(a,b&0xff,7)); }
uint8_t f4185a0(int32_t a){ put(3); put(a); return (uint8_t)mix(a,9,9); }
void f484cb0(int8_t a){ put(4); put((uint8_t)a); }
void f488360(int32_t a,uint32_t b){ put(5); put(a); put(b); }
void f498c70(void){ put(6); }
'''+src[a:b])
subprocess.run(['gcc','-shared','-fPIC','-O1','-std=gnu99','-I'+R+'decomp/P9.13',T+'/x.c','-o',T+'/x.so'],check=True)
lib=ctypes.CDLL(T+'/x.so')
exe=rc.Exe(R+'extracted/exe/Ballerburg.exe')
PAGES=[1,3,4,5,7,9,10,11,12,15,16,17,18,20,22,31]
RANGES=[(0x2218f00,0x200),(0x2378000,0x1000),(0x237f000,0x6800),(0x2399000,0x3000),(0x23a3700,0x200),(0x534e00,0x500)]
m=rc.Machine(exe); u=m.uc
state={}
def mix(a,b,c):
    x=(state['seed']^(a*2654435761)^(b*40503)^(c*2246822519))&0xffffffff
    x^=x>>13; x=(x*1274126177)&0xffffffff; return x^(x>>16)
def ret(x): return 0 if x&3==0 else (x>>4)&3 if (x>>2)&3 else (x>>4)&0xff
def hook(uc,addr,size,_):
    esp=uc.reg_read(UC_X86_REG_ESP)
    back,a0,a1,a2=struct.unpack('<4I',uc.mem_read(esp,16))
    log=state['log']; v=None
    if addr==0x4210e0: log+=[1,a0,a1,a2]; v=ret(mix(a0,a1,a2))
    elif addr==0x4212d0: log+=[2,a0,a1&0xff]; v=ret(mix(a0,a1&0xff,7))
    elif addr==0x4185a0: log+=[3,a0]; v=mix(a0,9,9)&0xff
    elif addr==0x484cb0: log+=[4,a0&0xff]
    elif addr==0x488360: log+=[5,a0,a1]
    else: log+=[6]
    if v is not None: uc.reg_write(UC_X86_REG_EAX,v)
    uc.reg_write(UC_X86_REG_EIP,back); uc.reg_write(UC_X86_REG_ESP,esp+4)
for ad in (0x4210e0,0x4212d0,0x4185a0,0x484cb0,0x488360,0x498c70):
    u.hook_add(unicorn.UC_HOOK_CODE,hook,begin=ad,end=ad)
base=ctypes.addressof(ctypes.c_uint8.in_dll(lib,'arena'))
bad=[]; seen={}
CASES=3000
for case in range(CASES):
    r=random.Random(case)
    m.reset()
    def w(va,d): u.mem_write(va,bytes(d))
    def rnd(n,sparse=False):
        if sparse: return bytes(r.choice([0,0,0xff,r.randrange(256)]) for _ in range(n))
        return r.getrandbits(8*n).to_bytes(n,'little')
    # flag words: all bits, mostly set, or mostly clear
    def words(n):
        mode=r.randrange(3)
        f=lambda: r.getrandbits(32) if mode==0 else r.getrandbits(32)|r.getrandbits(32)|r.getrandbits(32) if mode==1 else r.getrandbits(32)&r.getrandbits(32)
        return struct.pack('<%dI'%n,*[f() for _ in range(n)])
    for lo,n in RANGES:
        if lo!=0x534e00: w(lo,rnd(n))
    w(0x534e00,struct.pack('<640h',*[r.choice([r.randrange(0,3000),r.randrange(-50,50)]) for _ in range(640)]))
    w(0x53515a,rnd(16)); w(0x53516c,bytes(r.randrange(1,256) for _ in range(64)))
    player=r.randrange(4); c77=r.randrange(3); page=r.choice(PAGES+[0,2,23]); d40=r.randrange(10)
    w(0x2378c6c,struct.pack('<i',player)); w(0x2378c77,[c77]); w(0x2378c74,[r.choice([0,1,1])])
    w(0x2378c75,[r.choice([7,3,8])]); w(0x2378c54,struct.pack('<i',r.choice([r.randrange(0,2000),r.randrange(0,300000)])))
    for k in range(3): w(0x2399977+k*0x144,bytes([r.choice([0,1,2,30,200])])+rnd(2)+bytes(r.choice([0,1,3,200]) for _ in range(10)))
    w(0x2399934,words(0x51*3+4)); w(0x239994c,words(4)); w(0x23999b4,words(4))
    for k in range(3):
        w(0x239994c+k*0x144,words(4)); w(0x23999b4+k*0x144,words(4)); w(0x2399934+k*0x144,words(4))
    w(0x2399d40,[d40]); w(0x2399dfc,rnd(10,True)); w(0x2399e14,words(10))
    for p in range(4):
        P=0x237f400+p*0x160c
        w(P+0x20,struct.pack('<iiI',r.choice([0,50,500,100000,r.randrange(2000)]),r.randrange(500),struct.unpack('<I',words(1))[0]))
        w(P+0x30,words(1))
        w(P+0x88,[r.choice([0,1,2,3,4])])
        w(P+0x9e,struct.pack('<hh',r.choice([0,0,1,-1]),r.choice([0,0,1,-1])))
        for s in range(24):
            t=r.choice([0x19,0x14,0x1d,0x13,0x1a,0x1b,0,5])
            w(P+0xee+s*0xc,struct.pack('<H',t<<10|r.randrange(4)<<8|r.choice([0,0x40,0x80,0xc0,1])))
            w(P+0xf0+s*0xc,struct.pack('<H',r.choice([0,0,1,2,3])<<14|r.randrange(0x4000) if r.random()<0.8 else 0))
            w(P+0xf2+s*0xc,[r.randrange(256),r.choice([0,0,1])])
        for s in range(24):
            w(P+0xb02+s*0x24,struct.pack('<H',r.choice([0x38,0x30,0])<<10))
            w(P+0xb1d+s*0x24,[r.choice([0,0,1])])
    w(0x23a3836,[r.choice([r.randrange(20),0xfe,0xff])]); w(0x23a3838,[r.choice([r.randrange(20),0xff])])
    w(0x23a383f,[page])
    w(0x2219008,bytes(r.choice([0,3,10,19,22]) for _ in range(64)))
    w(0x239bd70,[r.choice([page,page,1,5])]); w(0x239bd71,[r.randrange(22)])
    w(0x239b377,[r.choice([9,9,2])]); w(0x239bd80,bytes(r.randrange(22) for _ in range(32)))
    w(0x23a383a,[r.choice([0,3,19,22])])
    ctypes.memset(base,0,0x2700000)
    for lo,n in RANGES: ctypes.memmove(base+lo,bytes(u.mem_read(lo,n)),n)
    state['seed']=r.getrandbits(32); state['log']=[]
    ctypes.c_uint32.in_dll(lib,'seed').value=state['seed']
    ctypes.c_int.in_dll(lib,'n').value=0
    arg=r.choice([0,0,1])
    m.call(0x483460,arg)
    lib.f483460(arg)
    k=ctypes.c_int.in_dll(lib,'n').value
    clog=[x&0xffffffff for x in (ctypes.c_int32*4096).in_dll(lib,'lg')[:k]]
    d=[]
    for lo,n in RANGES:
        x=bytes(u.mem_read(lo,n)); y=ctypes.string_at(base+lo,n)
        if x!=y: d+=[(hex(lo+i),x[i],y[i]) for i in range(n) if x[i]!=y[i]]
    seen[page]=seen.get(page,0)+1
    if d or clog!=state['log']: bad.append((case,page,d[:6],state['log'][-12:],clog[-12:]))
print('cases %d, pages %d, mismatches %d'%(CASES,len(seen),len(bad)),bad[:4]); sys.exit(1 if bad else 0)
