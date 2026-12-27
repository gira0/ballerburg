#!/usr/bin/env python3
"""0x47b750 (cable quads): the vertex buffers and call arguments of the C equal those of the original on random lists.

  python3 -I tools_src/p912_check_cables.py --selfcheck

Runs the original in the emulator with its callees hooked and the module C with the same stubs
(no game bytes are printed or stored; needs extracted/exe/Ballerburg.exe)."""
import os, sys, tempfile
import struct, random, ctypes, subprocess, re
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/'
T=tempfile.mkdtemp()
sys.path.insert(0,R+'tools_src')
import removal_callees as rc, unicorn
from unicorn.x86_const import *
src=open(R+'decomp/P9.12/P9_12.c').read()
a=src.index('#define QUAD 0x2600600u'); b=src.index('#undef Q\n',a)
body=src[a:b]
STUB='''#include <stdint.h>
#include <string.h>
#include "arena.h"
uint8_t arena[ARENA_SIZE]; uint32_t out[20000]; int nout;
void f4a2580(int32_t a){} void f4a2570(int32_t a){} void f4a22e0(int32_t a){} void f4a24f0(uint32_t a){}
void f4a23b0(uint32_t a){ out[nout++]=a; }
uint32_t f4a2060(int32_t a){ return 0x1234; }
void f4a2500(uint32_t a){ out[nout++]=a; }
void f4a1b90(uint32_t a){ out[nout++]=a; }
void f4a1ac0(uint32_t v,int32_t n){ out[nout++]=n; memcpy(out+nout,arena+v,80); nout+=20; }
'''
open(T+'/x.c','w').write(STUB+body)
subprocess.run(['gcc','-shared','-fPIC','-O1','-std=gnu99','-I'+R+'decomp/P9.12',T+'/x.c','-o',T+'/x.so'],check=True)
lib=ctypes.CDLL(T+'/x.so')
exe=rc.Exe(R+'extracted/exe/Ballerburg.exe')
bad=0
for case in range(200):
    r=random.Random(case)
    m=rc.Machine(exe); m.reset()
    u=m.uc
    p=r.randrange(4); mem={}
    def w(va,d): mem[va]=d
    w(0x51a68c,struct.pack('<II',r.getrandbits(32),r.getrandbits(32)))
    n=r.randrange(1,4); ids=r.sample(range(40),n)
    w(0x237f493+p*0x160c,bytes([ids[0]]))
    for k,i in enumerate(ids):
        o=p*0x160c+i*0x24
        w(0x237ff01+o,bytes([ids[k+1] if k+1<n else 0xff])); w(0x237ff02+o,struct.pack('<H',r.choice([0x2b,0x2c,0x2d,0x20,0x2e])<<10|r.randrange(1024)))
        rec=(p*0x390+i)*4
        obj=0x2600800+i*64
        w(0x221fd40+rec,struct.pack('<I',obj)); w(obj+0x18,struct.pack('<I',r.getrandbits(32)))
        w(0x221fddc+rec,struct.pack('<f',r.uniform(-5,5) if case%2 else r.uniform(-1000,1000)))
    for va,d in mem.items(): u.mem_write(va,d)
    log=[]
    def hook(uc,addr,size,_):
        esp=uc.reg_read(UC_X86_REG_ESP); ret,a1,a2=struct.unpack('<III',uc.mem_read(esp,12))
        if addr==0x4a1ac0: log.append(a2); log.extend(struct.unpack('<20I',uc.mem_read(a1,80)))
        elif addr in(0x4a23b0,0x4a2500,0x4a1b90): log.append(a1)
        uc.reg_write(UC_X86_REG_EAX,0x1234 if addr==0x4a2060 else 0)
        uc.reg_write(UC_X86_REG_EIP,ret); uc.reg_write(UC_X86_REG_ESP,esp+4)
    for ad in (0x4a2580,0x4a2570,0x4a23b0,0x4a22e0,0x4a24f0,0x4a2060,0x4a2500,0x4a1b90,0x4a1ac0):
        u.hook_add(unicorn.UC_HOOK_CODE,hook,begin=ad,end=ad)
    m.call(0x47b750,p)
    base=ctypes.addressof(ctypes.c_uint8.in_dll(lib,"arena"))
    for va,d in mem.items(): ctypes.memmove(base+va,d,len(d))
    ctypes.c_int.in_dll(lib,'nout').value=0
    lib.f47b750(p)
    k=ctypes.c_int.in_dll(lib,'nout').value
    got=list((ctypes.c_uint32*20000).in_dll(lib,'out')[:k])
    if got!=log:
        bad+=1
        if bad<3:
            print(case,len(got),len(log))
            for j,(x,y) in enumerate(zip(got,log)):
                if x!=y: print(' ',j,hex(x),hex(y))
print('cases 200, mismatches',bad); sys.exit(1 if bad else 0)
