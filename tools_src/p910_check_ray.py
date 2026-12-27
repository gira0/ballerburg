#!/usr/bin/env python3
"""0x4634e0 (pick ray under a screen position): the clipped segments the C passes to 0x4019b0 equal those of the
original on 600 random cameras.

  python3 -I tools_src/p910_check_ray.py --selfcheck

Runs the original in the emulator (x87 at 53 bit) with 0x4019b0 hooked and the module C with the same stub.
No game bytes are printed or stored; needs extracted/exe/Ballerburg.exe."""
import os, sys, tempfile
import struct, random, ctypes, subprocess
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/'
T=tempfile.mkdtemp()
sys.path.insert(0,R+'tools_src')
import removal_callees as rc, unicorn
from unicorn.x86_const import *
src=open(R+'decomp/P9.10/P9_10.c').read()
a=src.index('/* 0x4634e0  Ghidra'); b=src.index('\n}\n',a)+3
open(T+'/x.c','w').write('''#include <stdint.h>
#include <string.h>
#include "arena.h"
uint8_t arena[ARENA_SIZE]; uint32_t out[20000]; int nout;
uint32_t f4019b0(uint32_t p,uint32_t q){ memcpy(out+nout,arena+p,40); nout+=10; out[nout++]=q; return 0; }
'''+src[a:b])
subprocess.run(['gcc','-shared','-fPIC','-O1','-std=gnu99','-I'+R+'decomp/P9.10',T+'/x.c','-o',T+'/x.so','-lm'],check=True)
lib=ctypes.CDLL(T+'/x.so'); lib.f4634e0.restype=ctypes.c_int32
exe=rc.Exe(R+'extracted/exe/Ballerburg.exe')
bad=[]; clipped=0
for case in range(600):
    r=random.Random(case)
    m=rc.Machine(exe); m.reset(); u=m.uc
    W,H=r.choice([(640,480),(800,600),(1024,768)])
    cam=0x2400000
    mem=[(0x51a634,struct.pack('<ii',W,H)),(0x51a824,struct.pack('<f',r.uniform(0.3,3))),(0x2191ff8,struct.pack('<I',cam))]
    big=r.choice([50,500,900])
    mem.append((cam+0x80,struct.pack('<12f',*[r.uniform(-1,1) for _ in range(12)])))
    mem.append((cam+0xc0,struct.pack('<3f',*[r.uniform(-big,big) for _ in range(3)])))
    for va,d in mem: u.mem_write(va,d)
    log=[]
    def hook(uc,addr,size,_):
        esp=uc.reg_read(UC_X86_REG_ESP); ret,a1,a2=struct.unpack('<III',uc.mem_read(esp,12))
        log.extend(struct.unpack('<10I',uc.mem_read(a1,40))); log.append(a2)
        uc.reg_write(UC_X86_REG_EAX,0); uc.reg_write(UC_X86_REG_EIP,ret); uc.reg_write(UC_X86_REG_ESP,esp+4)
    u.hook_add(unicorn.UC_HOOK_CODE,hook,begin=0x4019b0,end=0x4019b0)
    base=ctypes.addressof(ctypes.c_uint8.in_dll(lib,'arena'))
    ctypes.memset(base,0,0x2700000)
    for va,d in mem: ctypes.memmove(base+va,d,len(d))
    args=[r.randrange(0,W),r.randrange(0,H),r.randrange(100)]
    u.reg_write(UC_X86_REG_FPCW,0x27f); u.reg_write(UC_X86_REG_FPSW,0); u.reg_write(UC_X86_REG_FPTAG,0xffff)
    res=m.call(0x4634e0,*args)
    ctypes.c_int.in_dll(lib,'nout').value=0
    g=lib.f4634e0(*args)
    got=list((ctypes.c_uint32*20000).in_dll(lib,'out')[:ctypes.c_int.in_dll(lib,'nout').value])
    if not log: clipped+=1
    if got!=log: bad.append((case,len(log),len(got),[(j,x,y) for j,(x,y) in enumerate(zip(log,got)) if x!=y][:6]))
print('cases 600, mismatches',len(bad),', clipped away',clipped,bad[:4]); sys.exit(1 if bad else 0)
