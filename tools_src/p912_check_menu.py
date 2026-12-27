#!/usr/bin/env python3
"""0x4782e0 (menu build): call log and memory of the C equal those of the original on random settings.

  python3 -I tools_src/p912_check_menu.py --selfcheck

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
a=src.index('#define DC       M32(0x52dcb4u)'); b=src.index('#undef TL\n',a)
body=src[a:b]
def fn(name):
    i=src.index('\nvoid %s('%name) ; j=src.index('\n}\n',i); return src[i:j+3]
helpers='''
#define MI8(a) ((int32_t)*(int8_t *)(arena + (a)))
'''
STUB='''#include <stdint.h>
#include <string.h>
#include "arena.h"
uint8_t arena[ARENA_SIZE]; uint32_t out[200000]; int nout; uint32_t heap;
#define LOG(x) (out[nout++]=(uint32_t)(x))
static uint32_t alloc(void){ uint32_t r=heap; heap+=0x400; return r; }
static void s_clear(uint32_t s){ M32(s+4)=0; M32(s+8)=0; M32(s+12)=0; }
void f4a1fb0(uint32_t h){LOG(1);LOG(h);}
uint32_t f4a2100(uint32_t n,uint32_t f){LOG(2);LOG(f);return 0x77;}
void f4d0315(uint32_t d,uint32_t f,...){LOG(3);LOG(f);}
void f466a20(void){LOG(4);}
void f473140(uint32_t a,uint32_t b){LOG(5);LOG(a);LOG(b);}
uint32_t f499af0(void){return alloc();}
void f499b40(uint32_t r){LOG(6);for(int i=0;i<0x50;i+=4)LOG(M32(r+i));}
uint32_t lib_malloc(uint32_t n){LOG(7);LOG(n);return alloc();}
uint32_t f4d2b3f(uint32_t n){LOG(8);LOG(n);return alloc();}
uint32_t sheap;
void f47ddc0(uint32_t s,uint32_t p){uint32_t n=strlen((char*)arena+p); if(!n)return; uint32_t b=sheap; sheap+=0x80; memcpy(arena+b,arena+p,n+1); M32(s+4)=b; M32(s+8)=n; M32(s+12)=n|0x1f;}
void f4674b0(uint32_t a,uint32_t b){LOG(10);LOG(a);LOG(b);}
void f4693a0(int32_t a,uint32_t b){LOG(11);LOG(a);LOG(b);}
void f46d740(void){LOG(12);}
void f468e20(void){LOG(13);}
void f47c6c0(void){LOG(14);}
void f47dc20(uint32_t a,uint32_t b){LOG(15);}
void f47dc40(uint32_t a){LOG(16);}
void f4d2e04(uint32_t a){LOG(17);}
'''
open(T+'/x.c','w').write(STUB+helpers+body)
subprocess.run(['gcc','-shared','-fPIC','-O1','-w','-std=gnu99','-I'+R+'decomp/P9.12',T+'/x.c','-o',T+'/x.so'],check=True)
lib=ctypes.CDLL(T+'/x.so')
exe=rc.Exe(R+'extracted/exe/Ballerburg.exe')
pe=pefile.PE(R+'extracted/exe/Ballerburg.exe')
data=[(0x400000+s.VirtualAddress,s.get_data()) for s in pe.sections if s.Name.rstrip(b'\0') in(b'.rdata',b'.data')]
ARGS={0x4a1fb0:(1,1),0x4a2100:(2,2),0x4d0315:(3,0),0x466a20:(4,0),0x473140:(5,2),0x499af0:(None,0),0x499b40:(6,1),0x4b9124:(7,1),0x4d2b3f:(8,1),
 0x4674b0:(10,2),0x4693a0:(11,2),0x46d740:(12,0),0x468e20:(13,0),0x47c6c0:(14,0)}
THIS={0x47ddc0:(9,1),0x47dc20:(15,1),0x47dc40:(16,0),0x4d2e04:(17,0),0x4b925e:(None,5),0x47e6c0:(None,1),0x47e8a0:(None,1)}
RANGES=[(0x2190000,0x2000),(0x2218000,0x4000),(0x2399000,0x1000),(0x534e00,0x200),(0x520000,0x1000),(0x2500000,0x40000),(0x2400000,0x400),(0x2440000,0x8000)]
bad=0
for case in range(40):
    r=random.Random(case)
    m=rc.Machine(exe); m.reset(); u=m.uc
    mem=[]
    mem.append((0x52dcb4,struct.pack('<I',0x2400000)))
    mem.append((0x2191e74,struct.pack('<I',r.randrange(3))))
    mem.append((0x518e30,struct.pack('<I',r.choice([0x20,0x10]))))
    for x in (0x2192104,0x2192108,0x219210c): mem.append((x,struct.pack('<I',r.choice([0,0x1234+x&0xffff]))))
    me=r.randrange(10); mem.append((0x2399d40,bytes([me])))
    mem.append((0x2399dfc,bytes(r.choice([0xff,0,1]) for _ in range(10))))
    mem.append((0x221d384,struct.pack('<I',r.randrange(4))))
    strs=b''; ptrs=b''
    for k in range(0x535d80,0x535f60,4):
        ptrs+=struct.pack('<I',0x2420000+len(strs))
        strs+=bytes(r.choice(b'abcxyz ') for _ in range(r.randrange(0,40)))+b'\0'
    mem.append((0x2420000,strs)); mem.append((0x535d80,ptrs))
    for va,d in mem:
        if d: u.mem_write(va,d)
    heap=[0x2500000]; sheap=[0x2440000]; log=[]
    def assign(this,n):
        b=sheap[0]; sheap[0]+=0x80; u.mem_write(this+4,struct.pack('<I',b)); u.mem_write(this+12,struct.pack('<I',n|0x1f)); return b
    def alloc():
        v=heap[0]; heap[0]+=0x400; return v
    def hook(uc,addr,size,_):
        esp=uc.reg_read(UC_X86_REG_ESP); st=struct.unpack('<6I',uc.mem_read(esp,24)); ret=st[0]; eax=0; pop=0
        if addr in THIS:
            tag,n=THIS[addr]; this=uc.reg_read(UC_X86_REG_ECX); pop=4*n
            if addr==0x47ddc0:
                t=bytes(u.mem_read(st[1],64)).split(b'\0')[0]
                if t:
                    b=assign(this,len(t)); u.mem_write(b,t+b'\0'); u.mem_write(this+8,struct.pack('<I',len(t)))
            elif addr==0x47e8a0: assign(this,st[1])
            elif tag: log.append(tag)
        else:
            tag,n=ARGS[addr]
            if addr==0x499af0: eax=alloc()
            elif addr in (0x4b9124,0x4d2b3f): log.extend([tag,st[1]]); eax=alloc()
            elif addr==0x499b40: log.append(tag); log.extend(struct.unpack('<20I',uc.mem_read(st[1],0x50)))
            elif addr==0x4a2100: log.extend([tag,st[2]]); eax=0x77
            elif addr==0x4d0315: log.extend([tag,st[2]])
            elif addr==0x4a1fb0: log.extend([tag,st[1]])
            else: log.extend([tag]+list(st[1:1+n]))
        uc.reg_write(UC_X86_REG_EAX,eax); uc.reg_write(UC_X86_REG_EIP,ret); uc.reg_write(UC_X86_REG_ESP,esp+4+pop)
    for ad in list(ARGS)+list(THIS): u.hook_add(unicorn.UC_HOOK_CODE,hook,begin=ad,end=ad)
    base=ctypes.addressof(ctypes.c_uint8.in_dll(lib,'arena'))
    ctypes.memset(base,0,0x2700000)
    for va,d in data+mem:
        if d: ctypes.memmove(base+va,d,len(d))
    before={lo:bytes(u.mem_read(lo,n)) for lo,n in RANGES}
    for lo,n in RANGES: ctypes.memmove(base+lo,before[lo],n)
    try: m.call(0x4782e0)
    except Exception as e: print(e, hex(u.reg_read(UC_X86_REG_EIP)), log[-20:]); raise SystemExit
    ctypes.c_int.in_dll(lib,'nout').value=0; ctypes.c_uint32.in_dll(lib,'heap').value=0x2500000; ctypes.c_uint32.in_dll(lib,'sheap').value=0x2440000
    lib.f4782e0()
    got=list((ctypes.c_uint32*200000).in_dll(lib,'out')[:ctypes.c_int.in_dll(lib,'nout').value])
    diffs=[]
    for lo,n in RANGES:
        x=bytes(u.mem_read(lo,n)); y=ctypes.string_at(base+lo,n)
        diffs+=[(hex(lo+i),x[i],y[i]) for i in range(n) if x[i]!=y[i]]
    if got!=log or diffs:
        bad+=1
        if bad<3:
            print(case,'calls',len(log),len(got),'diffbytes',len(diffs),diffs[:12])
            for j,(x,y) in enumerate(zip(log,got)):
                if x!=y: print(' first call diff',j,[hex(v) for v in log[j-4:j+4]],[hex(v) for v in got[j-4:j+4]]); break
print('cases 40, mismatches',bad); sys.exit(1 if bad else 0)
