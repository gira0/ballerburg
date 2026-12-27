#!/usr/bin/env python3
"""0x47d140/0x47d240/0x47d430/0x47cc20/0x47d630 (chat lines and word wrap): memory equals the original after random call sequences; byte 0 of list elements (stack garbage in the constructor 0x430300) is ignored.

  python3 -I tools_src/p912_check_chat.py --selfcheck

Runs the original in the emulator with its callees hooked and the module C with the same stubs
(no game bytes are printed or stored; needs extracted/exe/Ballerburg.exe)."""
import os, sys, tempfile
import struct, random, ctypes, subprocess, os
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/'
T=tempfile.mkdtemp()
sys.path.insert(0,R+'tools_src')
import removal_callees as rc, unicorn
from unicorn.x86_const import *
STUB='''#include <stdint.h>
#include <string.h>
#include "arena.h"
uint8_t arena[ARENA_SIZE]; uint32_t heap;
uint32_t f4d2b3f(uint32_t n){ uint32_t r=heap; heap+=((n+15)&~15u)+16; return r; }
void f4d2b68(uint32_t p){}
void f4a2430(uint32_t a){}
int32_t f4a25d0(uint32_t s){ return (int32_t)(8*strlen((char*)arena+s)); }
void f4b9630(uint32_t d,uint32_t s,uint32_t n){ memmove(arena+d,arena+s,n); }
void f4cbb10(void){} void f4cbd3c(void){}
'''
open(T+'/x.c','w').write(STUB)
r_=subprocess.run(['gcc','-shared','-fPIC','-O1','-w','-std=gnu99','-I'+R+'decomp/P9.12',R+'decomp/P9.12/P9_12.c',T+'/x.c','-o',T+'/x.so'],check=True)
lib=ctypes.CDLL(T+'/x.so',mode=os.RTLD_LAZY)
exe=rc.Exe(R+'extracted/exe/Ballerburg.exe')
AR=0x2700000
RANGES=[(0x218f000,0x3000),(0x2219000,0x1000),(0x2400000,0x10000),(0x2500000,0x60000)]
def run(case,funcs):
    r=random.Random(case)
    m=rc.Machine(exe); m.reset(); u=m.uc; u.mem_map(0,0x1000)
    mem=[]
    W=lambda va,*v: mem.append((va,struct.pack('<%dI'%len(v),*v)))
    lang=r.randrange(3)
    W(0x2191e74,lang)
    for t in (0x52d218,0x51d558): W(t,*[r.choice([24,40,80,120,200,1000]) for _ in range(6)])
    W(0x2378c54,r.randrange(100,500))
    OBJ,LIST,BAR,THUMB=0x2400000,0x2400100,0x2400200,0x2400300
    W(0x52dcb4,OBJ); W(OBJ+4,LIST); W(LIST,0,0,0,0); W(LIST+0x1c,r.randrange(1,5))
    W(0x2219b38,BAR); W(BAR+0x10,r.randrange(6,20),r.randrange(0,8),r.randrange(1,50),r.randrange(1,5),THUMB); W(BAR+0x30,r.randrange(0,100))
    mem.append((0x4ededc,b'\0'))
    for va,d in mem: u.mem_write(va,d)
    heap=[0x2500000]
    def hook(uc,addr,size,_):
        esp=uc.reg_read(UC_X86_REG_ESP); st=struct.unpack('<6I',uc.mem_read(esp,24)); ret=st[0]; eax=0
        if addr==0x4d2b3f: eax=heap[0]; heap[0]+=((st[1]+15)&~15)+16
        elif addr==0x4a25d0: eax=8*len(bytes(uc.mem_read(st[1],512)).split(b'\0')[0])
        uc.reg_write(UC_X86_REG_EAX,eax); uc.reg_write(UC_X86_REG_EIP,ret); uc.reg_write(UC_X86_REG_ESP,esp+4)
    for ad in (0x4d2b3f,0x4d2b68,0x4a2430,0x4a25d0): u.hook_add(unicorn.UC_HOOK_CODE,hook,begin=ad,end=ad)
    base=ctypes.addressof(ctypes.c_uint8.in_dll(lib,'arena'))
    ctypes.memset(base,0,AR)
    import pefile
    for va,d in mem: ctypes.memmove(base+va,d,len(d))
    for lo,n in RANGES:
        b=bytes(u.mem_read(lo,n)); ctypes.memmove(base+lo,b,n)
    ctypes.c_uint32.in_dll(lib,'heap').value=0x2500000
    TEXT=0x2400800
    for step in range(12):
        f=r.choice(funcs)
        words=[''.join(r.choice('abcdefg') for _ in range(r.choice([1,2,3,5,9,30]))) for _ in range(r.randrange(1,9))]
        t=(' '.join(words)).encode()[:200]+b'\0'
        if r.random()<0.05: t=b'\0'
        for wa,d in ((TEXT,t),(0x2378c54,struct.pack('<I',100+step*r.randrange(10,120)))):
            u.mem_write(wa,d); ctypes.memmove(base+wa,d,len(d))
        if f in (0x47cc20,0x47d630): args=[OBJ,TEXT]
        elif f==0x47d430: args=[TEXT,r.getrandbits(31)]
        else: args=[]
        try: m.call(f,*args)
        except Exception as e: return 'emu %s %x eip %x'%(e,f,u.reg_read(UC_X86_REG_EIP))
        getattr(lib,'f%x'%f)(*[ctypes.c_uint32(a) for a in args])
        d=[]
        for lo,n in RANGES:
            x=bytes(u.mem_read(lo,n)); y=ctypes.string_at(base+lo,n)
            if x!=y: d+=[(hex(lo+i),x[i],y[i]) for i in range(n) if x[i]!=y[i]]
        # the arena scratch used for stack strings is not part of the comparison
        d=[e for e in d if not (int(e[0],16)&15==4 and e[2]==0 and 0x2500000<=int(e[0],16))]
        if d: return 'step %d fn %x: %d bytes differ %s'%(step,f,len(d),d[:10])
    return None
sets={'lines':[0x47d430,0x47d140,0x47d240],'wrapchat':[0x47d630],'wraplist':[0x47cc20]}
for name,funcs in sets.items():
    bad=[(c,x) for c in range(200) if (x:=run(c,funcs))]
    print(name,'cases 200, mismatches',len(bad),bad[:2])
    if bad: sys.exit(1)
