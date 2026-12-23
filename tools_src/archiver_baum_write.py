# P2.11cb: the BAUM branch (vtable slot +8) and the write-side entry points of Archiver.dll.
#
# Reads extracted/Archiver.dll (UPX-packed), unpacks it into a temporary directory with `upx -d`
# (the unpacked copy is never written into the repository), disassembles it with capstone and
# asserts the facts in notes/P2.11cb-archiver-baum-write.md. Writes no game bytes; prints counts
# and addresses only.
#
# Usage (run with -I; needs upx, pefile, capstone):
#   python3 -I tools_src/archiver_baum_write.py --selfcheck [path/to/Archiver.dll]
import os, struct, subprocess, sys, tempfile, shutil

HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_DLL = os.path.join(HERE, '..', 'extracted', 'Archiver.dll')
DEFAULT_MEDIA = [os.path.join(HERE, '..', 'extracted', 'Data', 'Main.cpr'),
                 os.path.join(HERE, '..', 'extracted', 'AutoData.cpr')]
BAUM_TAG_VA = 0x1001e3ec
VTABLE_CLASS_A = 0x10019464     # object A built by 0x100037d0 (the archive object of arc_ValidateArchive)
BAUM_SLOT_VA = 0x10003970       # vtable index 2 of VTABLE_CLASS_A = [edx+8]
BAUM_SLOT_IDX = 2
IAT = {0x100191c8: 'UnmapViewOfFile', 0x100191d0: 'CloseHandle', 0x100191e8: 'GetFileSize',
       0x100191b4: 'MoveFileA', 0x100191b8: 'DeleteFileA', 0x100191cc: 'CreateFileA',
       0x100191d4: 'CreateFileMappingA', 0x100191d8: 'MapViewOfFile'}
TMP_FMT_VA = 0x1001e464         # "tmp_%s"
ARCH_FMT_VA = 0x1001e45c        # "arch_"
REORG_ORDINAL, REORG_VA = 22, 0x10002a50   # arc_Reorg, a jump to FUN_10006840
REORG_TARGET = 0x10006840
OPEN_FN = 0x10003d30
COMMIT_FN = 0x10005460          # MoveFileA([esi+4], new name)
RELEASE_FN = 0x10005950         # UnmapViewOfFile + CloseHandle x2 on the mapping object


def unpack(dll, tmp):
    out = os.path.join(tmp, 'Archiver_unpacked.dll')
    subprocess.run(['upx', '-d', '-q', '-o', out, dll], check=True, stdout=subprocess.DEVNULL,
                   stderr=subprocess.DEVNULL)
    return out


def load(path):
    import pefile
    from capstone import Cs, CS_ARCH_X86, CS_MODE_32
    pe = pefile.PE(path)
    base = pe.OPTIONAL_HEADER.ImageBase
    img = pe.get_memory_mapped_image()
    return pe, base, img


def rd(pe, base, img, va):
    return struct.unpack_from('<I', img, va - base)[0]


def disasm(base, img, start, end):
    from capstone import Cs, CS_ARCH_X86, CS_MODE_32
    md = Cs(CS_ARCH_X86, CS_MODE_32)
    return list(md.disasm(img[start - base:end - base], start))


def check(cond, msg):
    if not cond:
        raise SystemExit('FAIL: ' + msg)
    print('ok  ', msg)


def selfcheck(dll, media):
    tmp = tempfile.mkdtemp(prefix='arcbaum-')
    try:
        unpacked = unpack(dll, tmp)
        pe, base, img = load(unpacked)
        # 1. BAUM tag and the branch that uses it
        check(img[BAUM_TAG_VA - base:BAUM_TAG_VA - base + 4] == b'BAUM', 'BAUM tag at 0x1001e3ec')
        ins = disasm(base, img, OPEN_FN, OPEN_FN + 0x180)
        byva = {i.address: i for i in ins}
        check(byva[0x10003d91].op_str == '0x1001e3ec' and byva[0x10003d97].mnemonic == 'call',
              'open routine compares 4 bytes with BAUM (0x10003d91, strncmp call)')
        check(byva[0x10003da7].mnemonic == 'call' and byva[0x10003da7].op_str == 'dword ptr [edx + 8]',
              'BAUM branch calls [edx+8] (0x10003da7)')
        check(byva[0x10003daa].op_str == 'eax, 1', 'BAUM branch then returns 1 (0x10003daa)')
        check(byva[0x10003d6a].op_str == '0x10005770' and byva[0x10003d6f].op_str == 'ebp, eax',
              'view pointer (0x10005770) is read before the BAUM check (0x10003d6a)')
        # 2. vtable of the object passed to the open routine: slot index 2 is the BAUM slot
        check(rd(pe, base, img, VTABLE_CLASS_A + 4 * BAUM_SLOT_IDX) == BAUM_SLOT_VA,
              'vtable 0x10019464 slot +8 = 0x10003970')
        rel = [i for i in disasm(base, img, BAUM_SLOT_VA, BAUM_SLOT_VA + 0x20)]
        check(any(i.mnemonic == 'jmp' and int(i.op_str, 16) == RELEASE_FN for i in rel),
              'slot 0x10003970 tail-jumps to the release routine 0x10005950 when a view is mapped')
        rel_calls = [i for i in disasm(base, img, RELEASE_FN, RELEASE_FN + 0x30)
                     if i.mnemonic == 'call']
        check(len(rel_calls) >= 3 and rel_calls[0].op_str == 'dword ptr [0x100191c8]',
              'release: UnmapViewOfFile first, then CloseHandle on the other two handles')
        # 3. the mapping object layout used by the open routine (file handle, map handle, view)
        names = {}
        for e in pe.DIRECTORY_ENTRY_IMPORT:
            for imp in e.imports:
                if imp.name:
                    names[imp.address] = imp.name.decode()
        check(all(names.get(va) == nm for va, nm in IAT.items()),
              'IAT slots: UnmapViewOfFile, CloseHandle, GetFileSize, MoveFileA, DeleteFileA, '
              'CreateFileA, CreateFileMappingA, MapViewOfFile')
        # 4. write side: arc_Reorg, tmp_%s and commit
        exp = {s.ordinal: ((s.name or b'').decode(), base + s.address)
               for s in pe.DIRECTORY_ENTRY_EXPORT.symbols}
        check(exp.get(REORG_ORDINAL) == ('arc_Reorg', REORG_VA),
              'export ordinal 22 is arc_Reorg at 0x10002a50')
        first = disasm(base, img, REORG_VA, REORG_VA + 0x10)
        check(any(i.mnemonic == 'jmp' and int(i.op_str, 16) == REORG_TARGET for i in first),
              'arc_Reorg jumps to FUN_10006840')
        check(img[TMP_FMT_VA - base:TMP_FMT_VA - base + 6] == b'tmp_%s',
              'format "tmp_%s" at 0x1001e464')
        check(img[ARCH_FMT_VA - base:ARCH_FMT_VA - base + 5] == b'arch_',
              'literal "arch_" at 0x1001e45c')
        tmp_refs = [i.address for i in disasm(base, img, 0x10006840, 0x10006c00)
                    if i.mnemonic == 'push' and i.op_str == hex(TMP_FMT_VA)]
        check(len(tmp_refs) >= 1, 'FUN_10006840 pushes "tmp_%s" (%d site(s))' % (len(tmp_refs), len(tmp_refs)))
        commit = [i for i in disasm(base, img, COMMIT_FN, COMMIT_FN + 0x40)
                  if i.mnemonic == 'call' and i.op_str == 'dword ptr [0x100191b4]']
        check(len(commit) == 1, 'FUN_10005460 calls MoveFileA once (0x10005495)')

        # 5. the media: neither file starts with BAUM, so the branch is not used by the game
        for m in media:
            if os.path.exists(m):
                with open(m, 'rb') as f:
                    head = f.read(4)
                check(head != b'BAUM', 'media %s does not start with BAUM' % os.path.basename(m))
            else:
                print('skip', os.path.basename(m), '(not extracted)')
        print('SELFCHECK PASS')
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == '__main__':
    args = sys.argv[1:]
    if args and args[0] == '--selfcheck':
        args = args[1:]
    dll = args[0] if args else DEFAULT_DLL
    if not os.path.exists(dll):
        raise SystemExit('Archiver.dll not found: ' + dll)
    selfcheck(dll, DEFAULT_MEDIA)
