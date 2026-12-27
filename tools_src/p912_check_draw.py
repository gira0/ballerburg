#!/usr/bin/env python3
"""0x47ada0 (menu screen drawing): the call log of the C equals the original on random state.

  python3 -I tools_src/p912_check_draw.py --selfcheck

Runs the original in the emulator with its callees hooked and the module C with the same stubs
(no game bytes are printed or stored; needs extracted/exe/Ballerburg.exe)."""
import os, sys, tempfile
import struct, random, ctypes, subprocess
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/'
T=tempfile.mkdtemp()
sys.path.insert(0,R+'tools_src')
import removal_callees as rc, unicorn, pefile
from unicorn.x86_const import *
src=open(R+'decomp/P9.12/P9_12.c').read()
a=src.index('#define LANG       M32(0x2191e74u)'); b=src.index('#undef RECT_X0',a)
body=src[a:b]
CALLS={0x478030:0,0x4a2500:1,0x4a1e40:6,0x4a2430:1,0x4a2550:1,0x4a1f00:3,0x4a23b0:1,0x4a1f50:4,0x4a25c0:8,0x467760:2,0x45a040:4,0x458ae0:7,0x499c20:0,0x4696e0:0,0x46a5c0:0,0x46adc0:0}
names={k:'f%x'%k for k in CALLS}
stubs=''
for i,(k,n) in enumerate(CALLS.items()):
    ps=','.join('uint32_t a%d'%j for j in range(n)) or 'void'
    logs=''.join('LOG(a%d);'%j for j in range(n))
    stubs+='void f%x(%s){LOG(0x%x);%s}\n'%(k,ps,k,logs)
open(T+'/x.c','w').write('''#include <stdint.h>
#include "arena.h"
uint8_t arena[ARENA_SIZE]; uint32_t out[20000]; int nout;
#define LOG(x) (out[nout++]=(uint32_t)(x))
#define MI8(a) ((int32_t)*(int8_t *)(arena + (a)))
'''+stubs+body)
subprocess.run(['gcc','-shared','-fPIC','-O1','-w','-std=gnu99','-I'+R+'decomp/P9.12',T+'/x.c','-o',T+'/x.so'],check=True)
lib=ctypes.CDLL(T+'/x.so')
exe=rc.Exe(R+'extracted/exe/Ballerburg.exe')
pe=pefile.PE(R+'extracted/exe/Ballerburg.exe')
data=[(0x400000+s.VirtualAddress,s.get_data()) for s in pe.sections if s.Name.rstrip(b'\0') in(b'.rdata',b'.data')]
bad=[]
for case in range(300):
    r=random.Random(case)
    m=rc.Machine(exe); m.reset(); u=m.uc
    mem=[]
    W=lambda va,*v: mem.append((va,struct.pack('<%dI'%len(v),*[x&0xffffffff for x in v])))
    def rn(va,n,lo=-50,hi=900): W(va,*[r.randrange(lo,hi) for _ in range(n)])
    lang=r.randrange(3); W(0x2191e74,lang)
    for lo,n in ((0x520000,0x128),(0x52c200,0x4a0),(0x52d0b0,0x40),(0x535e30,8),(0x5360f0,8),(0x2192070,0x30),(0x21e7130,8),(0x21920e8,8)): rn(lo,n)
    # widgets and rectangles
    W(0x52dcb4,0x2400000); rn(0x2400000,0x80,1,5)
    W(0x2400010,r.randrange(5))
    W(0x240001c,0x2400800); W(0x2400804,r.choice([0,1,0xf0000000,5]))
    W(0x2400020,0x2400810); W(0x2400814,r.choice([0,1,0x10000001,7]))
    W(0x24000ec,0x2400900); ctl=0x2400900
    W(ctl+0x20,r.randrange(3)); W(ctl+0x24,0x2400a00); W(0x2400a2c,r.randrange(3))
    for i in range(3): mem.append((0x534efb+i,bytes([r.randrange(4)])))
    W(0x2219b3c,r.choice([0,ctl,0x2400b00]))
    for i in range(4): mem.append((0x2219b97+i*0x48,bytes([r.choice([0xff,0,3])])))
    mem.append((0x221d384,struct.pack('<I',r.randrange(4))))
    for i in range(4): mem.append((0x2219b8c+i*0x48,bytes([r.choice([0,1])])))
    W(0x5201c8,r.randrange(2)); W(0x520290,r.randrange(2)); W(0x520178,0)
    w=r.randrange(5,40); W(0x520294,r.randrange(100)); W(0x52029c,r.randrange(100)+100)
    W(0x52dca8,r.choice([-1,0,1])); W(0x2192070,r.choice([0,9]))
    for va,d in mem: u.mem_write(va,d)
    log=[]
    def hook(uc,addr,size,_):
        esp=uc.reg_read(UC_X86_REG_ESP); st=struct.unpack('<10I',uc.mem_read(esp,40))
        n=CALLS[addr]; args=list(st[1:1+n])
        if addr==0x467760 : pass
        log.append(addr); log.extend(args)
        uc.reg_write(UC_X86_REG_EIP,st[0]); uc.reg_write(UC_X86_REG_ESP,esp+4)
    for ad in CALLS: u.hook_add(unicorn.UC_HOOK_CODE,hook,begin=ad,end=ad)
    base=ctypes.addressof(ctypes.c_uint8.in_dll(lib,'arena'))
    ctypes.memset(base,0,0x2700000)
    for va,d in data: ctypes.memmove(base+va,d,len(d))
    for lo,n in ((0x400000,0x2300000),):
        pass
    for lo,n in ((0x520000,0x20000),(0x2190000,0x60000),(0x21e0000,0x10000),(0x2210000,0x20000),(0x2400000,0x2000),(0x534e00,0x2000)):
        ctypes.memmove(base+lo,bytes(u.mem_read(lo,n)),n)
    try: m.call(0x47ada0)
    except Exception as e: bad.append((case,str(e),hex(u.reg_read(UC_X86_REG_EIP)))); break
    ctypes.c_int.in_dll(lib,'nout').value=0
    lib.f47ada0()
    got=list((ctypes.c_uint32*20000).in_dll(lib,'out')[:ctypes.c_int.in_dll(lib,'nout').value])
    if got!=log:
        j=next((j for j,(x,y) in enumerate(zip(log,got)) if x!=y),None)
        bad.append((case,len(log),len(got),j,[hex(v) for v in log[j-6:j+4]] if j else None,[hex(v) for v in got[j-6:j+4]] if j else None))
        if len(bad)>2: break
print('cases 300, mismatches',len(bad),bad[:3]); sys.exit(1 if bad else 0)
