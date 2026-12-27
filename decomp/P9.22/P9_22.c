/* P9.22: the sgl_ import thunks of Ballerburg.exe, 0x4a1db0-0x4a22f0 (40 functions).
   Each thunk is a tail jump through an import slot (0x222b360..0x222b49c) that setup 0x4a18f0 fills with an
   address of d3d_Dll.dll. The original passes the caller's stack arguments on unchanged; C cannot forward an
   argument list that is not recovered here, so each body calls the import with no arguments (see its comment).
   Level: L1 only (see notes/P9.22-sgl-import-thunks.md). */
#include <stdint.h>
#include "arena.h"
#include "protos.h"

/* imports of d3d_Dll.dll reached through the slots; the EXE side has no body for them */
extern void sgl_CreateMemoryTexture(void);
extern void sgl_CreateTexture(void);
extern void sgl_CreateWorld(void);
extern void sgl_DestroyActiveScreen(void);
extern void sgl_DrawBitmapRect(void);
extern void sgl_DrawLine(void);
extern void sgl_DrawScene(void);
extern void sgl_DrawText(void);
extern void sgl_EnableBackfaceCulling(void);
extern void sgl_EnableFog(void);
extern void sgl_FillSolidRect(void);
extern void sgl_Finish3D(void);
extern void sgl_FreeFont(void);
extern void sgl_FreeMemoryTexture(void);
extern void sgl_FreeObject(void);
extern void sgl_FreeTexture(void);
extern void sgl_FreeWorld(void);
extern void sgl_GetAdapterInfos(void);
extern void sgl_GetProjectionData(void);
extern void sgl_GetTexture(void);
extern void sgl_GrabScreen(void);
extern void sgl_InitHardware(void);
extern void sgl_InitScreen(void);
extern void sgl_InitSorttable(void);
extern void sgl_LoadMemoryTexture(void);
extern void sgl_LoadTexture(void);
extern void sgl_LoadTextureImage(void);
extern void sgl_MemoryFont_CreateFixed(void);
extern void sgl_MemoryFont_CreateKerning(void);
extern void sgl_MemoryFont_CreateProportional(void);
extern void sgl_RemoveChildObject(void);
extern void sgl_RemoveLight(void);
extern void sgl_Set2dClippingMode(void);
extern void sgl_SetActiveWorld(void);
extern void sgl_SetArchive(void);
extern void sgl_SetBlendMode(void);
extern void sgl_SetMaxMipMapCount(void);
extern void sgl_SetTextureDetail(void);
extern void sgl_SwapBuffer(void);
extern uint32_t sgl_LoadObject(uint32_t, uint32_t, uint32_t, uint32_t);

/* 0x4a1db0  Ghidra FUN_004a1db0  slot 0x222b49c = sgl_CreateMemoryTexture   tail jump, stack arguments not forwarded (see header) */
void f4a1db0(void) {
    sgl_CreateMemoryTexture();
}

/* 0x4a1dc0  Ghidra FUN_004a1dc0  slot 0x222b498 = sgl_CreateTexture   tail jump, stack arguments not forwarded (see header) */
void f4a1dc0(void) {
    sgl_CreateTexture();
}

/* 0x4a1df0  Ghidra FUN_004a1df0  slot 0x222b48c = sgl_CreateWorld   tail jump, stack arguments not forwarded (see header) */
void f4a1df0(void) {
    sgl_CreateWorld();
}

/* 0x4a1e00  Ghidra FUN_004a1e00  slot 0x222b488 = sgl_SetActiveWorld   tail jump, stack arguments not forwarded (see header) */
void f4a1e00(void) {
    sgl_SetActiveWorld();
}

/* 0x4a1e10  Ghidra FUN_004a1e10  slot 0x222b484 = sgl_FreeWorld   tail jump, stack arguments not forwarded (see header) */
void f4a1e10(void) {
    sgl_FreeWorld();
}

/* 0x4a1e40  Ghidra FUN_004a1e40  slot 0x222b478 = sgl_DrawBitmapRect   tail jump, stack arguments not forwarded (see header) */
void f4a1e40(void) {
    sgl_DrawBitmapRect();
}

/* 0x4a1eb0  Ghidra FUN_004a1eb0  slot 0x222b460 = sgl_DrawLine
   tail jump after a register shuffle; the stack words are written back as they were, so the
   callee sees the caller's arguments. Reads four stack words; the argument count of the import is not recovered. */
void f4a1eb0(void) {
    sgl_DrawLine();
}

/* 0x4a1ee0  Ghidra FUN_004a1ee0  slot 0x222b45c = sgl_DrawScene   tail jump, stack arguments not forwarded (see header) */
void f4a1ee0(void) {
    sgl_DrawScene();
}

/* 0x4a1f00  Ghidra FUN_004a1f00  slot 0x222b454 = sgl_DrawText   tail jump, stack arguments not forwarded (see header) */
void f4a1f00(void) {
    sgl_DrawText();
}

/* 0x4a1f20  Ghidra FUN_004a1f20  slot 0x222b44c = sgl_EnableFog   tail jump, stack arguments not forwarded (see header) */
void f4a1f20(void) {
    sgl_EnableFog();
}

/* 0x4a1f40  Ghidra FUN_004a1f40  slot 0x222b444 = sgl_EnableBackfaceCulling   tail jump, stack arguments not forwarded (see header) */
void f4a1f40(void) {
    sgl_EnableBackfaceCulling();
}

/* 0x4a1f50  Ghidra FUN_004a1f50  slot 0x222b440 = sgl_FillSolidRect   tail jump, stack arguments not forwarded (see header) */
void f4a1f50(void) {
    sgl_FillSolidRect();
}

/* 0x4a1f60  Ghidra FUN_004a1f60  slot 0x222b43c = sgl_Finish3D   tail jump, stack arguments not forwarded (see header) */
void f4a1f60(void) {
    sgl_Finish3D();
}

/* 0x4a1f80  Ghidra FUN_004a1f80  slot 0x222b434 = sgl_SwapBuffer   tail jump, stack arguments not forwarded (see header) */
void f4a1f80(void) {
    sgl_SwapBuffer();
}

/* 0x4a1fa0  Ghidra FUN_004a1fa0  slot 0x222b42c = sgl_FreeFont   tail jump, stack arguments not forwarded (see header) */
void f4a1fa0(void) {
    sgl_FreeFont();
}

/* 0x4a1fb0  Ghidra FUN_004a1fb0  slot 0x222b428 = sgl_FreeMemoryTexture   tail jump, stack arguments not forwarded (see header) */
void f4a1fb0(void) {
    sgl_FreeMemoryTexture();
}

/* 0x4a1fc0  Ghidra FUN_004a1fc0  slot 0x222b424 = sgl_FreeTexture   tail jump, stack arguments not forwarded (see header) */
void f4a1fc0(void) {
    sgl_FreeTexture();
}

/* 0x4a2000  Ghidra FUN_004a2000  slot 0x222b414 = sgl_GetAdapterInfos   tail jump, stack arguments not forwarded (see header) */
void f4a2000(void) {
    sgl_GetAdapterInfos();
}

/* 0x4a2030  Ghidra FUN_004a2030  slot 0x222b408 = sgl_GetProjectionData   tail jump, stack arguments not forwarded (see header) */
void f4a2030(void) {
    sgl_GetProjectionData();
}

/* 0x4a2060  Ghidra FUN_004a2060  slot 0x222b3fc = sgl_GetTexture   tail jump, stack arguments not forwarded (see header) */
void f4a2060(void) {
    sgl_GetTexture();
}

/* 0x4a2070  Ghidra FUN_004a2070  slot 0x222b3f8 = sgl_GrabScreen   tail jump, stack arguments not forwarded (see header) */
void f4a2070(void) {
    sgl_GrabScreen();
}

/* 0x4a20b0  Ghidra FUN_004a20b0  slot 0x222b3e4 = sgl_InitHardware   tail jump, stack arguments not forwarded (see header) */
void f4a20b0(void) {
    sgl_InitHardware();
}

/* 0x4a20d0  Ghidra FUN_004a20d0  slot 0x222b3e0 = sgl_InitScreen   tail jump, stack arguments not forwarded (see header) */
void f4a20d0(void) {
    sgl_InitScreen();
}

/* 0x4a20e0  Ghidra FUN_004a20e0  slot 0x222b3dc = sgl_DestroyActiveScreen   tail jump, stack arguments not forwarded (see header) */
void f4a20e0(void) {
    sgl_DestroyActiveScreen();
}

/* 0x4a20f0  Ghidra FUN_004a20f0  slot 0x222b3d8 = sgl_InitSorttable   tail jump, stack arguments not forwarded (see header) */
void f4a20f0(void) {
    sgl_InitSorttable();
}

/* 0x4a2100  Ghidra FUN_004a2100  slot 0x222b3d4 = sgl_LoadMemoryTexture   tail jump, stack arguments not forwarded (see header) */
void f4a2100(void) {
    sgl_LoadMemoryTexture();
}

/* 0x4a2110  Ghidra FUN_004a2110  slot 0x222b3d0 = sgl_LoadObject
   wrapper: pushes the four arguments again in cdecl order, calls, cleans 0x10, returns eax */
uint32_t f4a2110(uint32_t p1, uint32_t p2, uint32_t p3, uint32_t p4) {
    return sgl_LoadObject(p1, p2, p3, p4);
}

/* 0x4a2130  Ghidra FUN_004a2130  slot 0x222b3cc = sgl_FreeObject   tail jump, stack arguments not forwarded (see header) */
void f4a2130(void) {
    sgl_FreeObject();
}

/* 0x4a2160  Ghidra FUN_004a2160  slot 0x222b3c0 = sgl_LoadTexture   tail jump, stack arguments not forwarded (see header) */
void f4a2160(void) {
    sgl_LoadTexture();
}

/* 0x4a2180  Ghidra FUN_004a2180  slot 0x222b3b8 = sgl_LoadTextureImage   tail jump, stack arguments not forwarded (see header) */
void f4a2180(void) {
    sgl_LoadTextureImage();
}

/* 0x4a21a0  Ghidra FUN_004a21a0  slot 0x222b3b0 = sgl_SetTextureDetail   tail jump, stack arguments not forwarded (see header) */
void f4a21a0(void) {
    sgl_SetTextureDetail();
}

/* 0x4a21d0  Ghidra FUN_004a21d0  slot 0x222b3a8 = sgl_MemoryFont_CreateFixed   tail jump, stack arguments not forwarded (see header) */
void f4a21d0(void) {
    sgl_MemoryFont_CreateFixed();
}

/* 0x4a21e0  Ghidra FUN_004a21e0  slot 0x222b3a4 = sgl_MemoryFont_CreateKerning   tail jump, stack arguments not forwarded (see header) */
void f4a21e0(void) {
    sgl_MemoryFont_CreateKerning();
}

/* 0x4a21f0  Ghidra FUN_004a21f0  slot 0x222b3a0 = sgl_MemoryFont_CreateProportional   tail jump, stack arguments not forwarded (see header) */
void f4a21f0(void) {
    sgl_MemoryFont_CreateProportional();
}

/* 0x4a2250  Ghidra FUN_004a2250  slot 0x222b388 = sgl_RemoveChildObject   tail jump, stack arguments not forwarded (see header) */
void f4a2250(void) {
    sgl_RemoveChildObject();
}

/* 0x4a2260  Ghidra FUN_004a2260  slot 0x222b384 = sgl_RemoveLight   tail jump, stack arguments not forwarded (see header) */
void f4a2260(void) {
    sgl_RemoveLight();
}

/* 0x4a22a0  Ghidra FUN_004a22a0  slot 0x222b374 = sgl_Set2dClippingMode   tail jump, stack arguments not forwarded (see header) */
void f4a22a0(void) {
    sgl_Set2dClippingMode();
}

/* 0x4a22d0  Ghidra FUN_004a22d0  slot 0x222b368 = sgl_SetArchive   tail jump, stack arguments not forwarded (see header) */
void f4a22d0(void) {
    sgl_SetArchive();
}

/* 0x4a22e0  Ghidra FUN_004a22e0  slot 0x222b364 = sgl_SetBlendMode
   tail jump; the first stack word is written back to itself (no-op). Reads one stack word. */
void f4a22e0(void) {
    sgl_SetBlendMode();
}

/* 0x4a22f0  Ghidra FUN_004a22f0  slot 0x222b360 = sgl_SetMaxMipMapCount   tail jump, stack arguments not forwarded (see header) */
void f4a22f0(void) {
    sgl_SetMaxMipMapCount();
}

