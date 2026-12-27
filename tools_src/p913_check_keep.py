#!/usr/bin/env python3
"""0x480e50 (which buildings stay at the change of year): memory and number of random draws of the C equal those
of the original on 1500 random boards.

  python3 -I tools_src/p913_check_keep.py --selfcheck

Runs the original in the emulator with rand (0x411ef0) and 0x465d00/0x465d40 hooked and the module C with the
same stubs. No game bytes are printed or stored; needs extracted/exe/Ballerburg.exe."""
import os, sys, tempfile
import struct, random, ctypes, subprocess
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/'
T=tempfile.mkdtemp()
sys.path.insert(0,R+'tools_src')
import removal_callees as rc, unicorn
from unicorn.x86_const import *
src=open(R+'decomp/P9.13/P9_13.c').read()
a=src.index('/* 0x480e50  Ghidra'); b=src.index('\n}\n',src.index('uint32_t f480e50(void) {'))+3
open(T+'/x.c','w').write('''#include <stdint.h>
#include "arena.h"
uint8_t arena[ARENA_SIZE]; uint32_t seq[4096]; int pos;
#define MI8(a) ((int32_t)*(int8_t *)(arena + (a)))
static uint32_t nxt(void){ return seq[pos++ % 4096]; }
uint32_t f411ef0(void){ return nxt() & 0x7fff; }
uint32_t f465d00(void){ return nxt() % 4; }
uint32_t f465d40(int32_t t){ return nxt() % 4; }
'''+src[a:b])
subprocess.run(['gcc','-shared','-fPIC','-O1','-std=gnu99','-I'+R+'decomp/P9.13',T+'/x.c','-o',T+'/x.so'],check=True)
lib=ctypes.CDLL(T+'/x.so')
exe=rc.Exe(R+'extracted/exe/Ballerburg.exe')
RANGES=[(0x2398720,0x1000),(0x237f480,0x5900),(0x2378c70,0x100)]
bad=[]; hist={}
for case in range(1500):
    r=random.Random(case)
    m=rc.Machine(exe); m.reset(); u=m.uc
    st=r.choice([5,7,8,8,8,2])
    mem=[(0x2378c75,bytes([st,r.choice([0,3,4,5,6,9,12])])),(0x2378ca2,bytes([r.choice([0,1,2,3,3,4])])),
         (0x534e9a,bytes([r.randrange(5)])),(0x2378c77,bytes([r.randrange(3)])),
         (0x2399882,bytes(r.choice([0,1]) for _ in range(4))),(0x239992c,bytes(r.choice([0xff,1]) for _ in range(4)))]
    for k in range(3): mem.append((0x2399882+k*0x144,bytes(r.choice([0,1]) for _ in range(4))))
    mem.append((0x239988a,bytes(r.randrange(5) for _ in range(4))))
    for k in range(1,3): mem.append((0x239988a+k*0x144,bytes(r.randrange(5) for _ in range(4))))
    mem.append((0x534f88,struct.pack('<64h',*[r.randrange(-500,500) for _ in range(64)])))
    mem.append((0x2378c8a,bytes(r.randrange(256) for _ in range(64))))
    types=[0xc,0x12,0x14,0x15,0x16,0x18,0x1a,0x1b,0x1c,0x1d,0x22,0x24,0x26,0x2e,0x2f,0x13,0x25,5,0x30,0x33]
    for p in range(4):
        common=r.sample(types,6)
        ents=[]
        for i in range(r.randrange(0,40)):
            t=r.choice(common)
            ents.append(t<<16|r.randrange(12)<<10|r.randrange(12)<<4|r.randrange(16)|(r.randrange(4)<<22))
        mem.append((0x2398720+p*0x400,struct.pack('<%dI'%(len(ents)+1),*ents,0xffffffff)))
    for va,d in mem: u.mem_write(va,d)
    seq=[r.getrandbits(31) for _ in range(4096)]; pos=[0]
    def nxt():
        v=seq[pos[0]%4096]; pos[0]+=1; return v
    def hook(uc,addr,size,_):
        esp=uc.reg_read(UC_X86_REG_ESP); ret=struct.unpack('<I',uc.mem_read(esp,4))[0]
        v=nxt(); v= v&0x7fff if addr==0x411ef0 else v%4
        uc.reg_write(UC_X86_REG_EAX,v); uc.reg_write(UC_X86_REG_EIP,ret); uc.reg_write(UC_X86_REG_ESP,esp+4)
    for ad in (0x411ef0,0x465d00,0x465d40): u.hook_add(unicorn.UC_HOOK_CODE,hook,begin=ad,end=ad)
    base=ctypes.addressof(ctypes.c_uint8.in_dll(lib,'arena'))
    ctypes.memset(base,0,0x2700000)
    for lo,n in RANGES+[(0x534e00,0x300),(0x2399000,0x1000)]: ctypes.memmove(base+lo,bytes(u.mem_read(lo,n)),n)
    m.call(0x480e50)
    ctypes.memmove((ctypes.c_uint32*4096).in_dll(lib,'seq'),struct.pack('<4096I',*seq),16384)
    ctypes.c_int.in_dll(lib,'pos').value=0
    lib.f480e50()
    d=[]
    for lo,n in RANGES:
        x=bytes(u.mem_read(lo,n)); y=ctypes.string_at(base+lo,n)
        d+=[(hex(lo+i),x[i],y[i]) for i in range(n) if x[i]!=y[i]]
    if d or pos[0]!=ctypes.c_int.in_dll(lib,'pos').value: bad.append((case,st,mem[1][1][0],pos[0],ctypes.c_int.in_dll(lib,'pos').value,d[:6]))
print('cases 1500, mismatches',len(bad),bad[:5]); sys.exit(1 if bad else 0)
