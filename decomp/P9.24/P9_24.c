/* P9.24: C reconstruction of 0x4a3b40-0x4a8c10 (40 functions): the sound and music of the original.
   Source: the Ghidra dump (extracted_out/decomp, rebuilt from the media), the explanations of P1.18h and P1.18i,
   and the disassembly (objdump -d -M intel) where Ghidra printed no operand or the wrong width.

   Shape of the module:
   - Miles (mss32.dll) sample and stream calls, imported here as lib_AIL_* (prototypes below, not defined by
     this module). Float arguments of the 3D calls are passed as float, the same bits as the original pushes.
   - 17 two-dimensional sample handles at 0x222b7c0, 15 three-dimensional ones at 0x222b9ac, one 3D listener at
     0x222b804, 105 sound file buffers at 0x222b808 (names in sound_effects_load), music stream 0x222ba3c, speech
     stream 0x222ba40, the device 0x222ba44.
   - 32 candidate slots of 12 bytes at 0x222b5c0 (action record, a "wanted" byte at +0), used by the falling shots.
   - Positional sound slots: 8 entries of 16 bytes at 0x222b740 (player/action, distance, flag) and the expiry tick of
     each 3D sample at 0x222b744 + 16 * index.
   - Camera (listener object) at M32(0x02191ff8): floats at +0xa0 (front x), +0x80, +0xc0, +0xc4, +0xc8.

   Stack buffers handed to the Miles calls use the arena scratch address SCRATCH (as in P9.16).

   Original bugs (kept, marked): none marked in this file yet, see the blocked list in notes/P9.24-sound.md. */
#include <stdint.h>
#include <string.h>
#include <math.h>
#include "arena.h"
#include "protos.h"

/* Arena scratch for a C-side buffer that a callee reads as a pointer (P9.16 uses the same address). */
#define SCRATCH 0x026fff00u

/* Bit pattern of a 32-bit word as a float (the original pushes these as dwords). */
static inline float fbits(uint32_t b) { float f; memcpy(&f, &b, 4); return f; }
#define FB(b) fbits((uint32_t)(b))

/* Globals of this module (addresses in the arena). */
#define LSTN3          M32(0x0222b804u)          /* 3D listener handle */
#define SMP(i)         M32(0x0222b7c0u + 4u * (uint32_t)(i))   /* 2D sample handles, 17 */
#define SMP3(i)        M32(0x0222b9acu + 4u * (uint32_t)(i))   /* 3D sample handles, 15 */
#define SND(i)         M32(0x0222b808u + 4u * (uint32_t)(i))   /* sound file buffers, 105 */
#define EXPIRE(i)      M32(0x0222b744u + 16u * (uint32_t)(i))  /* expiry tick of 3D sample i */
#define TICK           M32(0x02378c54u)          /* game tick */
#define VOL_SFX        M8(0x0239ab9bu)           /* sound effect volume (byte) */
#define VOL_MUSIC      M8(0x0239ab9au)           /* music volume (byte) */
#define VOL_SPEECH     M8(0x0239ab9cu)           /* speech volume (byte) */
#define MUSIC_STREAM   M32(0x0222ba3cu)
#define SPEECH_STREAM  M32(0x0222ba40u)
#define DEVICE         M32(0x0222ba44u)
#define CAM_F(off)     MF(M32(0x02191ff8u) + (uint32_t)(off))   /* camera (listener object) float */
#define CAM_D(off)     M32(M32(0x02191ff8u) + (uint32_t)(off))  /* camera dword */

/* Miles (mss32.dll) imports. Handles and sizes are the 32-bit words the original passes. */
extern int32_t  lib_AIL_set_3D_sample_file(uint32_t s, uint32_t file);
extern void     lib_AIL_release_3D_sample_handle(uint32_t s);
extern uint32_t lib_AIL_3D_sample_length(uint32_t s);
extern void     lib_AIL_set_3D_sample_loop_count(uint32_t s, int32_t n);
extern void     lib_AIL_set_3D_sample_volume(uint32_t s, int32_t v);
extern void     lib_AIL_set_3D_sample_distances(uint32_t s, float min, float max);
extern void     lib_AIL_set_3D_position(uint32_t h, float x, float y, float z);
extern void     lib_AIL_set_3D_orientation(uint32_t h, float fx, float fy, float fz, float ux, float uy, float uz);
extern void     lib_AIL_set_3D_velocity(uint32_t h, float x, float y, float z, float magnitude);
extern void     lib_AIL_start_3D_sample(uint32_t s);
extern int32_t  lib_AIL_3D_sample_status(uint32_t s);
extern void     lib_AIL_end_3D_sample(uint32_t s);
extern void     lib_AIL_stop_3D_sample(uint32_t s);
extern void     lib_AIL_resume_3D_sample(uint32_t s);
extern int32_t  lib_AIL_3D_sample_playback_rate(uint32_t s);
extern void     lib_AIL_set_3D_sample_playback_rate(uint32_t s, int32_t rate);
extern uint32_t lib_AIL_allocate_3D_sample_handle(uint32_t dev);
extern uint32_t lib_AIL_open_3D_listener(uint32_t dev);
extern int32_t  lib_AIL_open_3D_provider(uint32_t prov);
extern void     lib_AIL_close_3D_provider(uint32_t dev);
extern void     lib_AIL_set_3D_speaker_type(uint32_t dev, int32_t type);
extern uint32_t lib_AIL_allocate_sample_handle(uint32_t dev);
extern void     lib_AIL_init_sample(uint32_t s);
extern int32_t  lib_AIL_sample_status(uint32_t s);
extern void     lib_AIL_stop_sample(uint32_t s);
extern void     lib_AIL_start_sample(uint32_t s);
extern void     lib_AIL_resume_sample(uint32_t s);
extern void     lib_AIL_release_sample_handle(uint32_t s);
extern int32_t  lib_AIL_set_sample_file(uint32_t s, uint32_t file, int32_t flags);
extern void     lib_AIL_set_sample_volume(uint32_t s, int32_t v);
extern void     lib_AIL_set_sample_loop_count(uint32_t s, int32_t n);
extern void     lib_AIL_set_sample_loop_block(uint32_t s, uint32_t start, uint32_t end);
extern void     lib_AIL_set_sample_pan(uint32_t s, int32_t pan);
extern int32_t  lib_AIL_sample_playback_rate(uint32_t s);
extern void     lib_AIL_set_sample_playback_rate(uint32_t s, int32_t rate);
extern uint32_t lib_AIL_open_stream(uint32_t dev, uint32_t name, int32_t buffer);
extern void     lib_AIL_close_stream(uint32_t s);
extern void     lib_AIL_start_stream(uint32_t s);
extern void     lib_AIL_pause_stream(uint32_t s, int32_t flag);
extern int32_t  lib_AIL_stream_status(uint32_t s);
extern void     lib_AIL_set_stream_loop_count(uint32_t s, int32_t n);
extern void     lib_AIL_set_stream_volume(uint32_t s, int32_t v);
extern void     lib_AIL_set_stream_ms_position(uint32_t s, int32_t ms);
extern void     lib_AIL_startup(void);
extern void     lib_AIL_shutdown(void);
extern void     lib_AIL_set_redist_directory(uint32_t dir);
extern void     lib_AIL_waveOutClose(uint32_t dev);
extern int32_t  lib_AIL_file_type(uint32_t buf, int32_t len);
extern int32_t  lib_AIL_WAV_info(uint32_t buf, uint32_t info);
extern int32_t  lib_AIL_decompress_ADPCM(uint32_t info, uint32_t out, int32_t flags);
extern int32_t  lib_AIL_decompress_ASI(uint32_t buf, int32_t len, uint32_t name, uint32_t out, int32_t a, int32_t b);

/* C runtime and MFC/CRT library procedures, and the file archive (Archiver.dll). */
extern void     lib_AIL_set_redist_directory(uint32_t path);
extern void     lib_AIL_startup(void);
extern void     lib_AIL_set_preference(uint32_t n, int32_t v);
extern int32_t  lib_AIL_get_preference(uint32_t n);
extern int32_t  lib_AIL_waveOutOpen(uint32_t pdrv, uint32_t phwo, int32_t id, uint32_t fmt);
extern void     lib_AIL_waveOutClose(uint32_t drv);
extern void     lib_AIL_digital_configuration(uint32_t drv, uint32_t rate, uint32_t format, uint32_t desc);
extern uint32_t lib_strstr(uint32_t s, uint32_t sub);
extern uint32_t lib_AIL_allocate_sample_handle(uint32_t drv);
extern void     lib_AIL_init_sample(uint32_t s);
extern int32_t  lib_AIL_enumerate_3D_providers(uint32_t pnext, uint32_t pdest, uint32_t pname);
extern int32_t  lib_AIL_open_3D_provider(uint32_t provider);
extern void     lib_AIL_close_3D_provider(uint32_t provider);
extern void     lib_AIL_set_3D_speaker_type(uint32_t provider, int32_t type);
extern uint32_t lib_AIL_open_3D_listener(uint32_t provider);
extern uint32_t lib_AIL_allocate_3D_sample_handle(uint32_t provider);
extern void     lib_AIL_set_3D_sample_effects_level(uint32_t s, float level);
void f4ac5f0(void);
extern int32_t  lib_rand(void);
extern uint32_t lib_alloc(uint32_t n);            /* operator new, 0x4d2b3f */
extern void     lib_free(uint32_t p);             /* operator delete, 0x4d2b68 */
extern float    lib_sqrtf(float x);
extern void     lib_cstring_assign(uint32_t dst, uint32_t src);
extern void     lib_cstring_format(uint32_t dst, uint32_t fmt, uint32_t arg);
extern void     lib_atexit(uint32_t fn);
extern uint32_t lib_arc_CreateFile(uint32_t archive, uint32_t name);
extern int32_t  lib_arc_FileLength(uint32_t file);
extern void     lib_arc_ReleaseFile(uint32_t file);
extern int32_t  lib_arc_Read(uint32_t file, uint32_t buf, int32_t len);

/* Other modules (P9.x) of the game: prototypes only. */
uint16_t f41efb0(int32_t owner, uint32_t slot, uint32_t table);
int16_t  f41f420(int32_t owner, uint32_t slot, uint32_t table);
uint32_t f401820(uint32_t n);
int32_t  f401540(uint32_t x, uint32_t z, uint32_t heights);
int32_t  f407950(uint8_t owner, int8_t kind);
void     f439350(uint32_t record);
uint32_t f4d2b3f(uint32_t size);
void     f4d2b68(uint32_t p);
void     f4d2e72(uint32_t s);

/* ==== 0x4a3dc0  sound_update: pause or resume all samples once per tick, then the sound event functions */
void f4a3dc0(void) {
    if (M8(0x02378c44u) == 0) {
        if (M8(0x0222ba24u) != 0) {
            for (int32_t i = 0; i < 0x11; i++) {
                lib_AIL_resume_sample(SMP(i));
                M32(0x0222ba08u + 4u * (uint32_t)i) = 0;
            }
            for (int32_t i = 0; i < 0xf; i++) {
                lib_AIL_resume_3D_sample(SMP3(i));
                M32(0x0222b9f8u + 4u * (uint32_t)i) = 0;
            }
            lib_AIL_pause_stream(MUSIC_STREAM, 0);
            M8(0x0222ba24u) = 0;
        }
        f4a7b50();
        f4a5b20();
        f4a64c0();
        f4a7130();
        f4a66f0();
        f4a6970();
        f4a6bf0();
        f4a6eb0();
        f4a4d90();   /* the original pushes two values here (0x2378c6c, 0x23a3838); the callee takes none */
        f4a5300();
        f4a60c0();
        return;
    }
    if (M8(0x0222ba24u) == 0) {
        for (int32_t i = 0; i < 0x11; i++) {
            if (lib_AIL_sample_status(SMP(i)) == 4) {
                lib_AIL_stop_sample(SMP(i));
                M32(0x0222ba08u + 4u * (uint32_t)i) = 1;
            } else {
                M32(0x0222ba08u + 4u * (uint32_t)i) = 0;
            }
        }
        for (int32_t i = 0; i < 0xf; i++) {
            if (lib_AIL_3D_sample_status(SMP3(i)) == 4) {
                lib_AIL_stop_3D_sample(SMP3(i));
                M32(0x0222b9f8u + 4u * (uint32_t)i) = 1;
            } else {
                M32(0x0222b9f8u + 4u * (uint32_t)i) = 0;
            }
        }
        lib_AIL_pause_stream(MUSIC_STREAM, 1);
        M8(0x0222ba24u) = 1;
    }
}

/* ==== 0x4a3f20  sound_state_reset: clears the slot tables and flags, returns 0 */
uint32_t f4a3f20(void) {
    uint32_t p;
    for (p = 0x0222b744u; p < 0x0222b7c4u; p += 16) {
        M32(p + 4) = 0x47c35000u;
        M32(p) = 0;
        M32(p + 8) = 0;
    }
    for (p = 0x0222b5c4u; p < 0x0222b744u; p += 12) {
        M32(p + 4) = 0x47c35000u;
        M8(p) = 0;
    }
    for (p = 0x0222b5b5u; p < 0x0222b5c1u; p += 2) {
        M8(p - 1) = 0xff;
        M8(p) = 0xff;
    }
    M8(0x0222b589u) = 0xff;
    M8(0x0222b588u) = 0xff;
    M32(0x0222ba28u) = 0xff;
    M8(0x0222b58au) = 0;
    M32(0x0222ba34u) = 0xffffffffu;
    M32(0x0222ba30u) = 0;
    M32(0x0222ba2cu) = 0;
    M8(0x0222ba24u) = 0;
    M32(0x0222ba20u) = 0;
    M32(0x0222b9ecu) = 0;
    M32(0x0222b9e8u) = 0;
    M32(0x0222ba08u) = 0;
    M32(0x0222b9f8u) = 0;
    M32(0x0222b58cu) = 0xffffffffu;
    M32(0x0222ba0cu) = 0;
    M32(0x0222b9fcu) = 0;
    M32(0x0222b590u) = 0xffffffffu;
    M32(0x0222ba10u) = 0;
    M32(0x0222ba00u) = 0;
    M32(0x0222b594u) = 0xffffffffu;
    M32(0x0222ba14u) = 0;
    M32(0x0222ba04u) = 0;   /* a 16-bit write in the original (WORD PTR) */
    M32(0x0222b598u) = 0xffffffffu;
    M8(0x0222b9f4u) = (M8(0x0239ab9au) == 0);
    M32(0x0222ba1cu) = 0x5a;
    M8(0x0222ba18u) = 0;
    M8(0x0222ba06u) = 0;
    return 0;
}

/* ==== 0x4a4030  sound_stop_all: stops the 2D samples and ends the 3D samples that are playing, returns 0 */
uint32_t f4a4030(void) {
    for (uint32_t p = 0x0222b7c0u; p < 0x0222b804u; p += 4) {
        if (lib_AIL_sample_status(M32(p)) == 4) {
            lib_AIL_stop_sample(M32(p));
        }
    }
    for (uint32_t p = 0x0222b9acu; p < 0x0222b9e8u; p += 4) {
        if (lib_AIL_3D_sample_status(M32(p)) == 4) {
            lib_AIL_end_3D_sample(M32(p));
        }
    }
    return 0;
}

/* ==== 0x4a4090  sound_shot_fire(record): positional sound of a shot from record 'record' (0x40-byte records at 0x23a430e) */
void f4a4090(int32_t param_1) {
    uint32_t rec = (uint32_t)param_1 * 0x40u;
    uint8_t bVar1 = M8(0x023a430fu + rec);
    uint8_t bVar13 = M8(0x023a430eu + rec) & 3;
    uint8_t bVar14 = (uint8_t)(M16(0x0237ff02u + (uint32_t)bVar13 * 0x160cu + (uint32_t)bVar1 * 0x24u) >> 10);
    int16_t sVar7 = (int16_t)f41efb0(bVar13, bVar1, 0x004fe288u);
    int16_t sVar8 = (int16_t)f41efb0(bVar13, bVar1, 0x004fe284u);
    int16_t sVar9 = (int16_t)f41efb0(bVar13, bVar1, 0x004fe280u);
    float fVar2 = (float)(int)sVar7 * 20.0f * 0.0009765625f - CAM_F(0xc0);
    float fVar4 = (float)(int)sVar8 * 20.0f * 0.0009765625f - CAM_F(0xc4);
    float fVar3 = (float)(int)sVar9 * 20.0f * 0.0009765625f - CAM_F(0xc8);
    int32_t bVar6 = f4a79c0(param_1, lib_sqrtf(fVar2 * fVar2 + fVar4 * fVar4 + fVar3 * fVar3), bVar14 != 0x32);
    if (bVar6 != 0xff && M8(0x00533c66u + bVar14) != 0xff) {
        uint32_t uVar5 = (uint32_t)bVar6;
        int32_t iVar10 = lib_AIL_set_3D_sample_file(SMP3(uVar5), SND(M8(0x00533c66u + bVar14)));
        if (iVar10 == 0) {
            lib_AIL_release_3D_sample_handle(SMP3(uVar5));
        }
        uint32_t uVar11 = lib_AIL_3D_sample_length(SMP3(uVar5));
        uint32_t uVar12 = SMP3(uVar5);
        EXPIRE(uVar5) = uVar11 / 0x1588u + TICK;
        lib_AIL_set_3D_sample_loop_count(uVar12, 1);
        lib_AIL_set_3D_sample_volume(SMP3(uVar5), VOL_SFX);
        lib_AIL_set_3D_sample_distances(SMP3(uVar5), FB(0x45b10000u), FB(0x429c0000u));
        lib_AIL_set_3D_position(LSTN3, CAM_F(0xc0), CAM_F(0xc4), CAM_F(0xc8));
        lib_AIL_set_3D_orientation(LSTN3, CAM_F(0xa0), 0.0f, CAM_F(0x80), 0.0f, FB(0x3f800000u), 0.0f);
        /* Ghidra: cVar15 = (char)uVar12 with uVar12 = dword at camera +0x80. The asm compares the low byte of
           that dword with 0x14 (cmp BYTE PTR [esp+0x1c],0x14). Kept as read; the intent is not shown. */
        uint8_t cVar15 = (uint8_t)CAM_D(0x80);
        lib_AIL_set_3D_position(SMP3(uVar5), 0.0f, 1.0f, 0.0f);
        if (cVar15 == 0x14) {
            uint32_t uVar11b = (uint32_t)lib_rand();
            int32_t iVar10b = lib_AIL_3D_sample_playback_rate(SMP3(uVar5));
            lib_AIL_set_3D_sample_playback_rate(SMP3(uVar5), iVar10b - 0x800 + (int32_t)(uVar11b & 0x4fffu));
        }
        lib_AIL_start_3D_sample(SMP3(uVar5));
        /* The original pushes 6 before the first call and the chained result before the second; both extra
           pushes are not read by the callee (cdecl, three parameters), so they are not kept here. */
        (void)f41efb0(bVar13, bVar1, 0x004fe280u);
        f439350(f41efb0(bVar13, bVar1, 0x004fe288u));
    }
}

/* ==== 0x4a4380  sound_shot_impact(record): sound of the end of a shot's flight, frees the matching candidate */
void f4a4380(uint32_t param_1) {
    uint32_t iVar4 = param_1;
    uint32_t iVar7 = param_1 * 0x40u;
    uint8_t bVar11 = M8(0x023a430eu + iVar7);
    uint8_t bVar6 = M8(0x023a430fu + iVar7);
    uint8_t bVar12 = (uint8_t)((int32_t)M32(0x023a4338u + iVar7) >> 0x1c) & 0xf;
    if (bVar12 == 4) {
        return;
    }
    float fVar1 = (float)(int)(int16_t)M16(0x023a4332u + iVar7) * 20.0f * 0.0009765625f - CAM_F(0xc0);
    float fVar3 = (float)(int)(int16_t)M16(0x023a4334u + iVar7) * 20.0f * 0.0009765625f - CAM_F(0xc4);
    float fVar2 = (float)(int)(int16_t)M16(0x023a4336u + iVar7) * 20.0f * 0.0009765625f - CAM_F(0xc8);
    int32_t bVar5 = f4a79c0((int32_t)param_1, lib_sqrtf(fVar1 * fVar1 + fVar3 * fVar3 + fVar2 * fVar2), 0);
    if (bVar5 != 0xff) {
        bVar11 = (uint8_t)(M16(0x0237ff02u + (uint32_t)(bVar11 & 3) * 0x160cu + (uint32_t)bVar6 * 0x24u) >> 10);
        int32_t sound = 0;
        int leave = 0;
        if (bVar12 == 8) {
            bVar11 = M8(0x00533cb6u + bVar11);
            sound = bVar11;
            if (bVar11 == 0xff) {
                leave = 1;
            }
        } else if (bVar12 == 2) {
            bVar11 = M8(0x00533ca2u + bVar11);
            sound = bVar11;
            if (bVar11 == 0x24 || bVar11 == 0x29 || bVar11 == 0x2a || bVar11 == 0x2b) {
                uint32_t uVar10 = (uint32_t)lib_rand();
                uint8_t k = (uint8_t)uVar10 & 3;
                if ((uVar10 & 3) == 0) {
                    sound = 0x24;
                } else if (k == 1) {
                    sound = 0x29;
                } else if (k == 2) {
                    sound = 0x2a;
                } else if (k == 3) {
                    sound = 0x2b;
                }   /* k is 0..3 here: the original's fall-out for other k is not reachable */
            }
            if (bVar11 == 0xff) {
                leave = 1;
            }
        } else {
            bVar11 = M8(0x00533c8eu + bVar11);
            sound = bVar11;
            if (bVar11 == 0x1e || bVar11 == 0x21 || bVar11 == 0x23) {
                int32_t iVar7b = lib_rand();
                if (((iVar7b >> 2) & 3) == 0) {
                    sound = 0x21;
                } else {
                    sound = (((uint8_t)(iVar7b >> 2) & 3) != 1) ? 0x1e : 0x23;
                }
            }
            if (bVar11 == 0xff) {
                leave = 1;
            }
        }
        if (!leave) {
            uint32_t uVar10 = (uint32_t)bVar5;
            int32_t iVar7c = lib_AIL_set_3D_sample_file(SMP3(uVar10), SND(sound));
            if (iVar7c == 0) {
                lib_AIL_release_3D_sample_handle(SMP3(uVar10));
            }
            if (M32(0x0222ba2cu) <= TICK - 1 || M32(0x0222ba28u) != (uint32_t)sound) {
                uint32_t uVar8 = lib_AIL_3D_sample_length(SMP3(uVar10));
                uint32_t uVar13 = SMP3(uVar10);
                EXPIRE(uVar10) = uVar8 / 0x1588u + TICK;
                lib_AIL_set_3D_sample_loop_count(uVar13, 1);
                lib_AIL_set_3D_sample_volume(SMP3(uVar10), VOL_SFX);
                lib_AIL_set_3D_sample_distances(SMP3(uVar10), FB(0x45b10000u), FB(0x429c0000u));
                lib_AIL_set_3D_position(LSTN3, CAM_F(0xc0), CAM_F(0xc4), CAM_F(0xc8));
                lib_AIL_set_3D_orientation(LSTN3, CAM_F(0xa0), 0.0f, CAM_F(0x80), 0.0f, FB(0x3f800000u), 0.0f);
                lib_AIL_set_3D_position(SMP3(uVar10), 0.0f, FB(0x3f800000u), 0.0f);
                lib_AIL_start_3D_sample(SMP3(uVar10));
                M32(0x0222ba2cu) = TICK;
                M32(0x0222ba28u) = (uint32_t)sound;
            }
        }
    }
    /* the 32 candidates at 0x222b5c0: entries with action record = iVar4 are freed */
    for (int32_t i = 0; i < 0x20; i++) {
        uint32_t e = 0x0222b5c0u + 12u * (uint32_t)i;
        if (MI32(e) == (int32_t)iVar4) {
            M32(e + 8) = 0x47c35000u;
            MI32(e) = -1;
        }
    }
}

/* ==== 0x4a4820  sound_aim_loop(player, weapon): looped aiming sound of the local player's weapon, screen 4 only */
void f4a4820(uint32_t param_1, uint8_t param_2) {
    if (param_2 == M8(0x023a3838u) && (param_1 & 0xff) == M8(0x02378c6cu)) {
        uint32_t iVar3 = (param_1 & 0xff) * 0x160cu + (uint32_t)param_2 * 0x24u;
        uint8_t bVar1 = M8(0x005338cau + (uint32_t)(M16(0x0237ff02u + iVar3) >> 10));
        uint32_t H = M32(0x0222b7c8u);
        if (M8(0x0239b377u) == 4) {
            if (bVar1 != 0xff) {
                uint32_t uVar5 = bVar1;
                int32_t iVar4 = lib_AIL_set_sample_file(H, SND(uVar5), 0);
                if (iVar4 == 0) {
                    lib_AIL_release_sample_handle(H);
                }
                uint8_t bVar2 = (uint8_t)(M16(0x0237ff12u + iVar3) >> 10);
                uint8_t bVar6 = (uint8_t)(M16(0x0237ff0eu + iVar3) >> 10);
                /* The two branches of the original (bVar1 equal to or different from 0x222b589) have the same code. */
                if (bVar2 != bVar6 || M8(0x0237ff12u + iVar3) != M8(0x0237ff0eu + iVar3) ||
                    TICK <= M32(0x0222ba30u)) {
                    if (lib_AIL_sample_status(H) != 4) {
                        M32(0x0222ba30u) = TICK + 8;
                        M32(0x0222ba34u) = VOL_SFX;
                        lib_AIL_set_sample_volume(H, (int32_t)M32(0x0222ba34u));
                        lib_AIL_set_sample_loop_block(H, M32(0x00533918u + uVar5 * 8),
                                                      M32(0x0053391cu + uVar5 * 8));
                        lib_AIL_set_sample_loop_count(H, 0);
                        lib_AIL_start_sample(H);
                        M8(0x0222b589u) = bVar1;
                        return;
                    }
                    uint32_t uVarVol = VOL_SFX;
                    int32_t iv = (int32_t)M32(0x0222ba34u) + 0x14;
                    if (iv < (int32_t)uVarVol) {
                        M32(0x0222ba34u) = (uint32_t)iv;
                        lib_AIL_set_sample_volume(H, iv);
                        lib_AIL_set_sample_loop_count(H, 0);
                        return;
                    }
                    if (M32(0x0222ba34u) != uVarVol) {
                        M32(0x0222ba34u) = uVarVol;
                        lib_AIL_set_sample_volume(H, (int32_t)uVarVol);
                    }
                    lib_AIL_set_sample_loop_count(H, 0);
                    return;
                }
                if (lib_AIL_sample_status(H) == 4) {
                    M32(0x0222ba34u) = M32(0x0222ba34u) - 10;
                    if ((int32_t)M32(0x0222ba34u) < 1) {
                        M32(0x0222ba34u) = 0;
                        lib_AIL_set_sample_volume(H, 0);
                        lib_AIL_stop_sample(H);
                        return;
                    }
                    lib_AIL_set_sample_volume(H, (int32_t)M32(0x0222ba34u));
                    return;
                }
                M8(0x0222b589u) = 0xff;
                return;
            }
            {
                int32_t iVar3b = lib_AIL_set_sample_file(H, M32(0x0222bc04u), 0);
                if (iVar3b == 0) {
                    lib_AIL_release_sample_handle(H);
                }
            }
            if (lib_AIL_sample_status(H) == 4) {
                lib_AIL_set_sample_loop_count(H, 1);
            }
        } else {
            if (lib_AIL_sample_status(H) == 4) {
                lib_AIL_set_sample_loop_count(H, 1);
                return;
            }
        }
    }
}

/* ==== 0x4a4c30  sound_weapon_click(player, weapon): one-shot sound of the local player's weapon, screen 4 only */
void f4a4c30(uint32_t param_1, uint8_t param_2) {
    if (param_2 == M8(0x023a3838u) && (param_1 & 0xff) == M8(0x02378c6cu)) {
        uint32_t H = M32(0x0222b7d4u);
        if (M8(0x0239b377u) == 4) {
            if (lib_AIL_sample_status(H) != 4) {
                uint32_t idx = M16(0x0237ff02u + (uint32_t)param_2 * 0x24u + (param_1 & 0xff) * 0x160cu) >> 10;
                if (M8(0x00533c3eu + idx) != 0xff) {
                    int32_t iVar1 = lib_AIL_set_sample_file(H, SND(M8(0x00533c3eu + idx)), 0);
                    if (iVar1 == 0) {
                        lib_AIL_release_sample_handle(H);
                    }
                    lib_AIL_set_sample_volume(H, (int32_t)VOL_SFX);
                    lib_AIL_set_sample_loop_count(H, 1);
                    lib_AIL_start_sample(H);
                    return;
                }
                int32_t iVar1b = lib_AIL_set_sample_file(H, M32(0x0222bc04u), 0);
                if (iVar1b == 0) {
                    lib_AIL_release_sample_handle(H);
                }
                if (lib_AIL_sample_status(H) == 4) {
                    lib_AIL_set_sample_loop_count(H, 1);
                }
            }
        } else {
            if (lib_AIL_sample_status(H) == 4) {
                lib_AIL_set_sample_loop_count(H, 1);
                return;
            }
        }
    }
}

/* ==== 0x4a4d90  sound_nothing: a single return */
void f4a4d90(void) {
}

/* ==== 0x4a7ae0  falling_sound_voice_request(entry): gives the voice of a falling-shot candidate, six voices */
void f4a7ae0(int8_t param_1) {
    int8_t c1 = 0;
    do {
        if ((int8_t)M8(0x0222b5b4u + (uint32_t)c1 * 2) == param_1) {
            M8(0x0222b5b5u + (uint32_t)c1 * 2) = (uint8_t)param_1;
            return;
        }
        c1 = (int8_t)(c1 + 1);
    } while (c1 < 6);
    c1 = 0;
    for (;;) {
        if ((int8_t)M8(0x0222b5b4u + (uint32_t)c1 * 2) == -1) {
            M8(0x0222b5b5u + (uint32_t)c1 * 2) = (uint8_t)param_1;
            return;
        }
        if (M8(0x0222b5c4u + (uint32_t)(int32_t)(int8_t)M8(0x0222b5b4u + (uint32_t)c1 * 2) * 12u) == 0) {
            break;
        }
        c1 = (int8_t)(c1 + 1);
        if (c1 > 5) {
            return;
        }
    }
    M8(0x0222b5b5u + (uint32_t)c1 * 2) = (uint8_t)param_1;
}

/* ==== 0x4a79c0  sound_slot_3d_choose(player, distance, flag): one of the eight positional slots, or 0xff */
int32_t f4a79c0(int32_t param_1, float param_2, int32_t param_3) {
    float local_4 = param_2;
    if (param_3 == 1) {
        uint8_t bVar1 = M8(0x023a430eu + (uint32_t)param_1 * 0x40u);
        int8_t cVar4 = (int8_t)M8(0x023a430fu + (uint32_t)param_1 * 0x40u);
        int8_t local_6 = 0;
        do {
            int32_t iVar5 = (int32_t)local_6;
            uint32_t slotRec = (uint32_t)M32(0x0222b740u + (uint32_t)iVar5 * 16u) * 0x40u;
            if (M32(0x0222b74cu + (uint32_t)iVar5 * 16u) == 1 &&
                (M8(0x023a430eu + slotRec) & 3) == (bVar1 & 3) &&
                (int8_t)M8(0x023a430fu + slotRec) == cVar4) {
                iVar5 = lib_AIL_3D_sample_status(SMP3(iVar5));
                if (iVar5 == 4) {
                    return 0xff;
                }
            }
            local_6 = (int8_t)(local_6 + 1);
        } while (local_6 < 8);
    }
    /* Nearest slot: an expired slot (expiry tick before now) counts as 100000 units away. The initial value of
       cVar4 in the original is the low byte of param_2; it is only read after local_4 has changed, so 0 is used. */
    int32_t iVar5 = (int32_t)TICK;
    int8_t cVar3 = 0;
    int8_t cVar4 = 0;
    uint32_t pf = 0x0222b748u;
    do {
        if (MI32(pf - 4) < iVar5) {
            MF(pf) = 100000.0f;
        }
        if (local_4 < MF(pf)) {
            local_4 = MF(pf);
            cVar4 = cVar3;
        }
        cVar3 = (int8_t)(cVar3 + 1);
        pf += 16;
    } while (cVar3 < 8);
    if (local_4 <= param_2) {
        return 0xff;
    }
    iVar5 = cVar4;
    MF(0x0222b748u + 16u * (uint32_t)iVar5) = param_2;
    M32(0x0222b740u + 16u * (uint32_t)iVar5) = (uint32_t)param_1;
    M32(0x0222b74cu + 16u * (uint32_t)iVar5) = (uint32_t)param_3;
    return iVar5;
}

/* ==== 0x4a7f30  music_start_for_level(level): opens the music (or the ambient sound) of a level number */
void f4a7f30(int32_t param_1) {
    uint32_t buf = SCRATCH;
    M32(0x0222b9f0u) = (uint32_t)param_1;
    if (VOL_MUSIC != 0) {
        if (param_1 < 6) {
            lib_cstring_assign(buf, 0x00534000u);   
            param_1 = 0;
        } else if (param_1 == 6) {
            lib_cstring_assign(buf, 0x00533fecu);   
            param_1 = 0;
        } else if (param_1 < 0xd) {
            lib_cstring_assign(buf, 0x00533fd8u);   
            param_1 = 0;
        } else if (param_1 == 0xd) {
            lib_cstring_assign(buf, 0x00533fecu);
            param_1 = 0;
        } else if (param_1 < 0x14) {
            lib_cstring_assign(buf, 0x00533fc4u);   
            param_1 = 0;
        } else if (param_1 == 0x14) {
            lib_cstring_assign(buf, 0x00533fecu);
            param_1 = 0;
        } else if (param_1 < 0x1c) {
            lib_cstring_assign(buf, 0x00533fecu);
            param_1 = 0;
        } else if (param_1 == 0x1c) {
            lib_cstring_assign(buf, 0x00533fb4u);   
            param_1 = 0;
        } else if (param_1 == 0x1d) {
            lib_cstring_assign(buf, 0x00533f98u);   
            param_1 = 1;
        }
        MUSIC_STREAM = lib_AIL_open_stream(DEVICE, buf, 64000);
        lib_AIL_set_stream_loop_count(MUSIC_STREAM, param_1);
        lib_AIL_set_stream_volume(MUSIC_STREAM, VOL_MUSIC);
        return;
    }
    if (param_1 < 6) {
        lib_cstring_assign(buf, 0x00533f7cu);   
        param_1 = 0;
    } else if (param_1 == 6) {
        lib_cstring_assign(buf, 0x00533f60u);   
        param_1 = 0;
    } else if (param_1 < 0xd) {
        lib_cstring_assign(buf, 0x00533f44u);   
        param_1 = 0;
    } else if (param_1 == 0xd) {
        lib_cstring_assign(buf, 0x00533f60u);
        param_1 = 0;
    } else if (param_1 < 0x14) {
        lib_cstring_assign(buf, 0x00533f2cu);   
        param_1 = 0;
    } else if (param_1 == 0x14) {
        lib_cstring_assign(buf, 0x00533f60u);
        param_1 = 0;
    } else if (param_1 < 0x1b) {
        lib_cstring_assign(buf, 0x00533f10u);   
        param_1 = 0;
    } else if (param_1 == 0x1b) {
        lib_cstring_assign(buf, 0x00533f60u);
        param_1 = 0;
    } else if (param_1 == 0x1c) {
        lib_cstring_assign(buf, 0x00533fb4u);
        param_1 = 0;
    } else if (param_1 == 0x1d) {
        lib_cstring_assign(buf, 0x00533f98u);
        param_1 = 1;
    }
    MUSIC_STREAM = lib_AIL_open_stream(DEVICE, buf, 64000);
    lib_AIL_set_stream_loop_count(MUSIC_STREAM, param_1);
    if (M32(0x0222b9f0u) == 0x1c) {
        lib_AIL_set_stream_volume(MUSIC_STREAM, VOL_MUSIC);
        return;
    }
    lib_AIL_set_stream_volume(MUSIC_STREAM, (int32_t)(VOL_SFX / 3));
}

/* ==== 0x4a8210  music_stream_start */
void f4a8210(void) {
    lib_AIL_start_stream(MUSIC_STREAM);
}

/* ==== 0x4a83b0  music_stream_close */
void f4a83b0(void) {
    if (lib_AIL_stream_status(MUSIC_STREAM) != -1) {
        lib_AIL_pause_stream(MUSIC_STREAM, 1);
        lib_AIL_close_stream(MUSIC_STREAM);
    }
}

/* ==== 0x4a83e0  speech_stream_play(file): replaces the second stream with one file, played once */
void f4a83e0(uint32_t param_1) {
    if (SPEECH_STREAM != 0) {
        if (lib_AIL_stream_status(SPEECH_STREAM) != -1) {
            lib_AIL_close_stream(SPEECH_STREAM);
        }
    }
    SPEECH_STREAM = lib_AIL_open_stream(DEVICE, param_1, 64000);
    lib_AIL_set_stream_loop_count(SPEECH_STREAM, 1);
    lib_AIL_set_stream_volume(SPEECH_STREAM, (int32_t)(VOL_SPEECH & 0xff));
}

/* ==== 0x4a8440  speech_stream_start: starts the second stream and lowers the music to a fifth */
void f4a8440(void) {
    if (VOL_SPEECH != 0) {
        if (lib_AIL_stream_status(SPEECH_STREAM) != -1) {
            lib_AIL_start_stream(SPEECH_STREAM);
        }
        if (VOL_SPEECH != 0 && VOL_MUSIC != 0) {
            lib_AIL_set_stream_volume(MUSIC_STREAM, (int32_t)(VOL_MUSIC / 5));
        }
    }
}

/* ==== 0x4a84a0  speech_stream_volume(volume): sets the volume of the second stream */
void f4a84a0(uint32_t param_1) {
    if (lib_AIL_stream_status(SPEECH_STREAM) != -1) {
        lib_AIL_set_stream_volume(SPEECH_STREAM, (int32_t)param_1);
    }
}

/* ==== 0x4a84d0  speech_stream_stop: pauses the second stream and gives the music its volume back */
void f4a84d0(void) {
    if (lib_AIL_stream_status(SPEECH_STREAM) != -1) {
        lib_AIL_pause_stream(SPEECH_STREAM, 1);
    }
    if (VOL_MUSIC != 0) {
        lib_AIL_set_stream_volume(MUSIC_STREAM, (int32_t)VOL_MUSIC);
    }
}

/* ==== 0x4a8510  sound_system_shutdown: closes the device, shuts Miles down, frees the 105 sound buffers */
void f4a8510(void) {
    lib_AIL_waveOutClose(DEVICE);
    lib_AIL_shutdown();
    for (uint32_t p = 0x0222b808u; p < 0x0222b9acu; p += 4) {
        if (M32(p) != 0) {
            f4d2b68(M32(p));
        }
    }
}

/* ==== 0x4a8550  sound_effects_load: loads the 105 sound effects, sound/<name>.wav, into 0x222b808 */
static const uint32_t sound_names[105] = {
    0x00534A54u, 0x00534A34u, 0x00534A10u, 0x005349F4u, 0x021E71ECu, 0x021E71ECu,
    0x005349D8u, 0x005349B4u, 0x00534998u, 0x00534974u, 0x0053495Cu, 0x021E71ECu,
    0x00534944u, 0x00534928u, 0x00534904u, 0x005348E8u, 0x005348C4u, 0x005348A8u,
    0x00534890u, 0x00534870u, 0x00534850u, 0x00534830u, 0x00534818u, 0x00534804u,
    0x005347ECu, 0x005347D4u, 0x005347BCu, 0x005347A4u, 0x00534788u, 0x00534770u,
    0x00534750u, 0x00534734u, 0x021E71ECu, 0x00534714u, 0x005346F8u, 0x005346D8u,
    0x005346B4u, 0x00534690u, 0x00534674u, 0x00534650u, 0x021E71ECu, 0x0053462Cu,
    0x00534600u, 0x005345D4u, 0x005345C0u, 0x005345A4u, 0x00534590u, 0x00534578u,
    0x0053455Cu, 0x00534548u, 0x00534528u, 0x00534508u, 0x005344F4u, 0x005344D8u,
    0x005344B8u, 0x005344A8u, 0x00534494u, 0x00534470u, 0x00534458u, 0x00534448u,
    0x00534434u, 0x00534410u, 0x005343F8u, 0x005343DCu, 0x005343CCu, 0x005343B8u,
    0x0053439Cu, 0x00534388u, 0x00534368u, 0x00534340u, 0x0053431Cu, 0x00534308u,
    0x005342F4u, 0x005342E0u, 0x005342C4u, 0x0053429Cu, 0x00534280u, 0x021E71ECu,
    0x0053425Cu, 0x00534238u, 0x00534218u, 0x005341FCu, 0x021E71ECu, 0x005341ECu,
    0x005341DCu, 0x005341C4u, 0x0053419Cu, 0x00534180u, 0x00534170u, 0x0053415Cu,
    0x00534148u, 0x00534138u, 0x00534128u, 0x00534118u, 0x00534104u, 0x005340E4u,
    0x005340D0u, 0x005340BCu, 0x005340ACu, 0x00534094u, 0x00534080u, 0x00534070u,
    0x00534058u, 0x00534040u, 0x00534024u,
};

void f4a8550(void) {
    for (uint32_t i = 0; i < 105; i++) {
        lib_cstring_format(SCRATCH, 0x00534014u, sound_names[i]);   /* sound file path format (string at 0x534014) */
        uint32_t uVar1 = f4a89b0(SCRATCH);
        M32(0x0222b808u + 4u * i) = uVar1;
    }
}

/* ==== 0x4a8c00  key_alphabet_string_init_i: static initialiser of a string (MFC) */
void f4a8c00(void) {
    f4d2e72(0x00518f4cu);
}

/* ==== 0x4a8c10  key_alphabet_register_destructor_i: registers the destructor 0x4a8c20 with atexit */
void f4a8c10(void) {
    lib_atexit(0x004a8c20u);
}

/* Common end of the positional sounds of 0x4a4da0, 0x4a4f80 and 0x4a5170: take 3D slot 'slot' for the file,
   set its volume, and start it at the camera's listener position (orientation from the camera). */
static void point_3d_start(uint32_t slot, uint32_t file, int32_t vol) {
    int32_t iVar7 = lib_AIL_set_3D_sample_file(SMP3(slot), file);
    if (iVar7 == 0) {
        lib_AIL_release_3D_sample_handle(SMP3(slot));
    }
    uint32_t len = lib_AIL_3D_sample_length(SMP3(slot));
    EXPIRE(slot) = len / 0xac4u + TICK;
    lib_AIL_set_3D_sample_loop_count(SMP3(slot), 1);
    lib_AIL_set_3D_sample_volume(SMP3(slot), vol);
    lib_AIL_set_3D_sample_distances(SMP3(slot), FB(0x45b10000u), FB(0x429c0000u));
    lib_AIL_set_3D_position(LSTN3, CAM_F(0xc0), CAM_F(0xc4), CAM_F(0xc8));
    lib_AIL_set_3D_orientation(LSTN3, CAM_F(0xa0), 0.0f, CAM_F(0x80), 0.0f, FB(0x3f800000u), 0.0f);
    lib_AIL_set_3D_position(SMP3(slot), 0.0f, FB(0x3f800000u), 0.0f);
    lib_AIL_start_3D_sample(SMP3(slot));
}

/* Game units to the float position used by the listener: (v * 20) / 1024, rounded toward zero as the original. */
static float cell_to_units(int32_t v) {
    return (float)((v * 20 + ((v * 20) >> 31 & 0x3ff)) >> 10);
}

/* ==== 0x4a4da0  sound_at_point_a(x, y, z): positional sound held in file 0x222b968, game units */
void f4a4da0(int32_t param_1, int32_t param_2, int32_t param_3) {
    float fVar1 = cell_to_units(param_1) - CAM_F(0xc0);
    float fVar3 = cell_to_units(param_2) - CAM_F(0xc4);
    float fVar2 = cell_to_units(param_3) - CAM_F(0xc8);
    int32_t bVar5 = f4a79c0(0, lib_sqrtf(fVar1 * fVar1 + fVar3 * fVar3 + fVar2 * fVar2), 0);
    if (bVar5 != 0xff) {
        point_3d_start((uint32_t)bVar5, M32(0x0222b968u), (int32_t)((float)VOL_SFX * 0.8f));
    }
}

/* ==== 0x4a4f80  sound_at_point_b(x, y, z): positional sound held in file 0x222b960, game units */
void f4a4f80(int32_t param_1, int32_t param_2, int32_t param_3) {
    float fVar1 = cell_to_units(param_1);
    float fVar2 = fVar1 - CAM_F(0xc0);
    float fVar4 = cell_to_units(param_2) - CAM_F(0xc4);
    float fVar3 = cell_to_units(param_3) - CAM_F(0xc8);
    int32_t bVar6 = f4a79c0(0, lib_sqrtf(fVar2 * fVar2 + fVar4 * fVar4 + fVar3 * fVar3), 0);
    if (bVar6 != 0xff) {
        point_3d_start((uint32_t)bVar6, M32(0x0222b960u), (int32_t)((float)VOL_SFX * 1.0f));
    }
}

/* ==== 0x4a5170  sound_at_point_c(x, y, z): positional sound held in file 0x222b8f0, float position */
void f4a5170(float param_1, float param_2, float param_3) {
    param_1 = param_1 - CAM_F(0xc0);
    param_2 = param_2 - CAM_F(0xc4);
    param_3 = param_3 - CAM_F(0xc8);
    int32_t bVar2 = f4a79c0(0, lib_sqrtf(param_1 * param_1 + param_2 * param_2 + param_3 * param_3), 0);
    if (bVar2 != 0xff) {
        point_3d_start((uint32_t)bVar2, M32(0x0222b8f0u), (int32_t)((float)VOL_SFX * 0.5f));
    }
}

/* ==== 0x4a8ae0  sound_volumes_apply: applies the volume settings to the playing samples and both streams */
void f4a8ae0(void) {
    for (uint32_t i = 0; i < 17; i++) {
        if (lib_AIL_sample_status(SMP(i)) == 4) {
            /* the scale of the 2D samples is the table 0x533d28 (17 floats, all 1.0 in the media) */
            lib_AIL_set_sample_volume(SMP(i), (int32_t)((float)VOL_SFX * MF(0x00533d28u + 4u * i)));
        }
    }
    for (uint32_t p = 0x0222b9acu; p < 0x0222b9e8u; p += 4) {
        if (lib_AIL_3D_sample_status(M32(p)) == 4) {
            lib_AIL_set_3D_sample_volume(M32(p), (int32_t)VOL_SFX);
        }
    }
    if (M8(0x0222b9f4u) == 0) {
        f4a8220((int32_t)VOL_MUSIC);
    } else if (M32(0x0222b9f0u) == 0x1c) {
        f4a8220((int32_t)VOL_MUSIC);
    } else {
        f4a8220((int32_t)(VOL_SFX >> 2));
    }
    f4a84a0((uint32_t)(VOL_SPEECH & 0xff));
}

/* ==== 0x4a3b40  sound_init: starts Miles, opens a wave output (falling back to lower rates and to 8 bit, and
   again if the driver is only emulated), loads the sounds, allocates 17 2D and 15 3D sample handles and opens the
   "Miles Fast 2D Positional Audio" provider. Read from objdump 0x4a3b40..0x4a3db3.
   ORIGINAL BUG: if no provider of that name exists, the enumeration loop never ends (its return is not checked). */
void f4a3b40(void) {
    uint32_t dev = SCRATCH + 0x100, next = SCRATCH + 0x200, prov = SCRATCH + 0x204, name = SCRATCH + 0x208;
    uint32_t i, h;
    int32_t rate, bits, ch;
    M32(next) = 0;
    M32(prov) = 0;
    lib_AIL_set_redist_directory(0x00533f08u);
    f4ac5f0();
    lib_AIL_startup();
    lib_AIL_set_preference(0xf, 0);
    rate = MI32(0x005338e0u);
    for (;;) {
        if (rate < 0x2b11) {
            M32(0x0222ba44u) = 0;
            break;
        }
        bits = MI32(0x005338e4u);
        ch = MI32(0x005338e8u);
        M16(0x0222b578u) = 1;
        M16(0x0222b57au) = (uint16_t)ch;
        M32(0x0222b57cu) = (uint32_t)rate;
        M32(0x0222b580u) = (uint32_t)((bits / 8) * ch * rate);
        M16(0x0222b584u) = (uint16_t)((bits / 8) * ch);
        M16(0x0222b586u) = (uint16_t)bits;
        if (lib_AIL_waveOutOpen(0x0222ba44u, 0, -1, 0x0222b578u) == 0) {
            for (i = 0; (M8(dev + i) = M8(0x00533efcu + i)) != 0; i++) { }
            lib_AIL_digital_configuration(M32(0x0222ba44u), 0, 0, dev + i);
            if (lib_AIL_get_preference(0xf) != 0 || lib_strstr(dev, 0x00533ef0u) == 0) break;
            lib_AIL_waveOutClose(M32(0x0222ba44u));
            lib_AIL_set_preference(0xf, 1);
        } else if (lib_AIL_get_preference(0xf) != 0) {
            rate = MI32(0x005338e0u) / 2;
            MI32(0x005338e0u) = rate;
            if (rate >= 0x2b11) continue;
            if (MI32(0x005338e4u) == 0x10) {
                MI32(0x005338e4u) = 8;
                MI32(0x005338e0u) = 0xac44;
                rate = 0xac44;
                continue;
            }
            M32(0x0222ba44u) = 0;
            break;
        }
        lib_AIL_set_preference(0xf, 1);
        rate = MI32(0x005338e0u);
    }
    f4a8550();
    for (i = 0; i < 17; i++) {
        h = lib_AIL_allocate_sample_handle(M32(0x0222ba44u));
        M32(0x0222b7c0u + i * 4) = h;
        lib_AIL_init_sample(h);
    }
    for (;;) {
        uint32_t j, n, a;
        lib_AIL_enumerate_3D_providers(next, prov, name);
        n = M32(name);
        for (j = 0, a = 0x00533ed0u; j < 0x1f && M8(n + j) == M8(a + j); j++) { }
        if (j == 0x1f) break;
    }
    if (lib_AIL_open_3D_provider(M32(prov)) == 0) {
        M32(0x0222b804u) = lib_AIL_open_3D_listener(M32(prov));
        for (i = 0; i < 15; i++) {
            h = lib_AIL_allocate_3D_sample_handle(M32(prov));
            M32(0x0222b9acu + i * 4) = h;
            lib_AIL_set_3D_sample_effects_level(h, 0.0f);
        }
        lib_AIL_set_3D_speaker_type(M32(prov), 0);
        return;
    }
    if (M32(prov) != 0) {
        lib_AIL_close_3D_provider(M32(prov));
        M32(prov) = 0;
        lib_AIL_set_3D_speaker_type(0, 0);
        return;
    }
    lib_AIL_set_3D_speaker_type(0, 0);
}


/* push the camera into the 3D listener (position +0xc0..+0xc8, orientation front +0xa0, up +0x80) */
static void snd_listener(void) {
    lib_AIL_set_3D_position(LSTN3, CAM_F(0xc0), CAM_F(0xc4), CAM_F(0xc8));
    lib_AIL_set_3D_orientation(LSTN3, CAM_F(0xa0), 0.0f, CAM_F(0x80), 0.0f, FB(0x3f800000u), 0.0f);
}
/* cell coordinate to world units: the original multiplies by 20.0 (0x4edabc) and 1/1024 (0x4edec0) */
static float snd_world(int32_t cell) {
    return (float)((double)(float)cell * (double)20.0f * (double)0.0009765625f);
}

/* ==== 0x4a5300  sound_guided_shot: the loop of the guided shot (unit type 0xd000) nearest to the camera,
   within 390 units, on the 3D sample 0x222b9e4. Read from objdump 0x4a5300..0x4a585e. */
void f4a5300(void) {
    int32_t p, restart = 0, moved = 0;
    float best = 390.0f, bx = 0.0f, by = 0.0f, bz = 0.0f, base, rate;
    uint32_t g;
    for (p = 0; p < MI32(0x00534e80u) && p < 256; p++) {
        uint32_t pb = (uint32_t)p * 0x160cu, n = M8(0x0237f493u + pb);
        while (n != 0xff) {
            uint32_t r = pb + n * 36u;
            if ((M16(r + 0x0237ff02u) & 0xfc00) == 0xd000) {
                uint32_t id = M16(r + 0x0237ff20u), tag = M16(r + 0x0237ff06u);
                float x, y, z, dx, dy, dz, d;
                restart = (M32(0x0222b9e8u) != id);
                M32(0x0222b9e8u) = id;
                moved = !(M16(r + 0x0237ff0cu) == M16(r + 0x0237ff12u) && M16(r + 0x0237ff10u) == M16(r + 0x0237ff16u)
                          && M32(0x0222b9ecu) == tag);
                M32(0x0222b9ecu) = tag;
                x = snd_world((int16_t)M16(r + 0x0237ff0cu));
                y = snd_world((int16_t)M16(r + 0x0237ff0eu));
                z = snd_world((int16_t)M16(r + 0x0237ff10u));
                dx = (float)((double)x - CAM_F(0xc0));
                dy = (float)((double)y - CAM_F(0xc4));
                dz = (float)((double)z - CAM_F(0xc8));
                d = (float)sqrt((double)dz * dz + (double)dy * dy + (double)dx * dx);
                if (d < best) {
                    best = d;
                    bx = x; by = y; bz = z;
                }
            }
            n = M8(r + 0x0237ff01u);
        }
    }
    g = 0x0222b9e4u;
    if (!(best < 390.0f)) {
        if (lib_AIL_3D_sample_status(M32(g)) == 4) lib_AIL_end_3D_sample(M32(g));
        return;
    }
    if (lib_AIL_3D_sample_status(M32(g)) != 4) {
        if (lib_AIL_set_3D_sample_file(M32(g), M32(0x0222b838u)) == 0) lib_AIL_release_3D_sample_handle(M32(g));
    }
    if (restart) {
        uint32_t c = (uint32_t)f4a79c0(0, best, 0);
        if (c != 0xff) {
            /* ORIGINAL BUG: a failed file load releases the guided-shot handle, not voice c */
            if (lib_AIL_set_3D_sample_file(SMP3(c), M32(0x0222b860u)) == 0) lib_AIL_release_3D_sample_handle(M32(g));
            lib_AIL_set_3D_sample_volume(SMP3(c), VOL_SFX);
            lib_AIL_set_3D_sample_distances(SMP3(c), FB(0x43c30000u), FB(0x41100000u));
            snd_listener();
            lib_AIL_set_3D_position(SMP3(c), bx, by, bz);
            lib_AIL_start_3D_sample(SMP3(c));
            lib_AIL_set_3D_sample_playback_rate(SMP3(c),
                lib_AIL_3D_sample_playback_rate(SMP3(c)) + (10 - MI32(0x02378c54u) % 20) * 250);
        }
    }
    lib_AIL_set_3D_sample_loop_count(M32(g), 0);
    lib_AIL_set_3D_sample_volume(M32(g), VOL_SFX);
    lib_AIL_set_3D_sample_distances(M32(g), FB(0x43c30000u), FB(0x41100000u));
    snd_listener();
    lib_AIL_set_3D_position(M32(g), bx, by, bz);
    if (moved) {
        base = (float)((double)(uint32_t)M32(0x00533eccu) * (double)1.100000023841858f);
        if ((float)lib_AIL_3D_sample_playback_rate(M32(g)) < base) {
            rate = (float)((double)lib_AIL_3D_sample_playback_rate(M32(g)) * (double)1.0499999523162842f);
            lib_AIL_set_3D_sample_playback_rate(M32(g), (int32_t)(int64_t)rate);
        } else {
            lib_AIL_set_3D_sample_playback_rate(M32(g), (int32_t)(int64_t)base);
        }
    } else {
        base = (float)(uint32_t)M32(0x00533eccu);
        if ((double)base * (double)0.4000000059604645f < (double)lib_AIL_3D_sample_playback_rate(M32(g)))
            rate = (float)((double)lib_AIL_3D_sample_playback_rate(M32(g)) * (double)0.9090908765792847f);
        else
            rate = (float)((double)base * (double)0.5f);
        lib_AIL_set_3D_sample_playback_rate(M32(g), (int32_t)(int64_t)rate);
    }
    if (lib_AIL_3D_sample_status(M32(g)) != 4) {
        lib_AIL_set_3D_sample_playback_rate(M32(g),
            (int32_t)(int64_t)((double)(uint32_t)M32(0x00533eccu) * (double)0.5f));
        lib_AIL_start_3D_sample(M32(g));
    }
}


/* ==== 0x4a5870  sound_damage_at(owner, slot, mode): a 3D impact sound at building `slot` of `owner`
   (mode 1 uses FUN_0041efb0, else FUN_0041f420 for x and z). Read from objdump 0x4a5870..0x4a5b10. */
void f4a5870(int32_t owner, int32_t slot, int32_t mode) {
    uint32_t base = (uint32_t)owner * 0x160cu, bank = 0x3d, c, len, h;
    int32_t own8 = (int8_t)owner, sx, sz;
    float x, y, z, dx, dy, dz, dist;
    if (mode == 1) {
        sx = (int16_t)f41efb0(own8, (uint32_t)slot, 0x004fe288u);
        sz = (int16_t)f41efb0(own8, (uint32_t)slot, 0x004fe280u);
    } else {
        sx = f41f420(own8, (uint32_t)slot, 0x004fe288u);
        sz = f41f420(own8, (uint32_t)slot, 0x004fe280u);
    }
    x = snd_world(sx);
    y = snd_world((int16_t)M16(base + 0x0237f47au) + 0x80);
    z = snd_world(sz);
    dx = (float)((double)x - CAM_F(0xc0));
    dy = (float)((double)y - CAM_F(0xc4));
    dz = (float)((double)z - CAM_F(0xc8));
    dist = (float)sqrt((double)dz * dz + (double)dy * dy + (double)dx * dx);
    c = (uint32_t)f4a79c0(0, dist, 0) & 0xffu;
    if (c == 0xff) return;
    if (mode == 0 && (M16(base + (uint32_t)slot * 0xc + 0x0237f4eeu) & 0xfc00) == 0x5400) bank = 0x26;
    h = SMP3(c);
    if (lib_AIL_set_3D_sample_file(h, SND(bank)) == 0) lib_AIL_release_3D_sample_handle(SMP3(c));
    len = lib_AIL_3D_sample_length(SMP3(c));
    EXPIRE(c) = len / 0x562u + TICK;
    lib_AIL_set_3D_sample_loop_count(SMP3(c), 1);
    lib_AIL_set_3D_sample_volume(SMP3(c), VOL_SFX);
    lib_AIL_set_3D_sample_distances(SMP3(c), FB(0x44f42000u), FB(0x429c0000u));
    snd_listener();
    lib_AIL_set_3D_position(SMP3(c), x, y, z);
    lib_AIL_start_3D_sample(SMP3(c));
}

/* volume of an ambient loop: effect volume times the per-sound float at 0x533d28 */
static double snd_amb(int32_t snd) { return (double)M8(0x0239ab9bu) * (double)MF(0x00533d28u + (uint32_t)snd * 4); }

/* loudest of the four players' events of `kind`; lim is 16 * the byte at `len`; near an end the volume is faded
   with `ramp` (age < ramp or lim < ramp) */
static int32_t snd_event_level(int8_t kind, uint32_t len, int32_t ramp, double step, int32_t snd) {
    int32_t best = 0, c;
    for (c = 0; c < 4; c++) {
        int32_t r = f407950((uint8_t)c, kind), age, lim, v;
        double vol;
        if (r == -1) continue;
        age = (int32_t)(M32(0x02378c54u) - M32(0x023a4300u + ((uint32_t)r << 6)));
        lim = (int32_t)M8(len) * 16 - age;
        vol = snd_amb(snd);
        v = (int32_t)(int64_t)vol;
        if (age < ramp) v = (int32_t)(int64_t)((double)age * vol * step);
        else if (lim < ramp) v = (int32_t)(int64_t)((double)lim * vol * step);
        if (v > best) best = v;
    }
    return best;
}

/* ==== 0x4a5b20  sound_ambience: the two ambient loop channels (2D samples 0 and 1). Each update picks up to two of
   the four ambience groups (3 wind, 2 and 1 counters, 0 a fourth counter), keeps a group on its channel, then starts
   loops and sets volumes. Read from objdump 0x4a5b20..0x4a60bb. */
void f4a5b20(void) {
    static const int32_t group_snd[4] = {0x37, 0x57, 0x32, 0x3b};
    uint32_t slot, i, j, h;
    uint8_t sum;
    int32_t dup = 0;
    MI32(0x0222b594u) = -1;
    MI32(0x0222b598u) = -1;
    sum = (uint8_t)(M8(0x02378c8bu) + M8(0x02378c8au) + M8(0x02378c89u) + M8(0x02378c88u));
    if (M8(0x02378c83u) != 0)
        for (i = 0; i < 2; i++)
            if (MI32(0x0222b594u + i * 4) < 3) { MI32(0x0222b594u + i * 4) = 3; break; }
    if (M32(0x02378c5cu) != 0)
        for (i = 0; i < 2; i++)
            if (MI32(0x0222b594u + i * 4) < 2) { MI32(0x0222b594u + i * 4) = 2; break; }
    if (sum != 0)
        for (i = 0; i < 2; i++)
            if (MI32(0x0222b594u + i * 4) < 1) { MI32(0x0222b594u + i * 4) = 1; break; }
    if (M32(0x02378c98u) != 0)
        for (i = 0; i < 2; i++)
            if (MI32(0x0222b594u + i * 4) < 0) { MI32(0x0222b594u + i * 4) = 0; break; }
    for (i = 0; i < 2; i++)
        for (j = 0; j < 2; j++)
            if (M32(0x0222b594u + i * 4) == M32(0x0222b58cu + j * 4)) dup = (i != j) + 1;
    if (dup == 2) {
        /* ORIGINAL BUG: the moved entry is zero-extended from its low byte, so an empty channel (-1) becomes 255 */
        uint8_t low = M8(0x0222b594u);
        M32(0x0222b594u) = M32(0x0222b598u);
        M32(0x0222b598u) = low;
    }
    for (slot = 0; slot < 2; slot++) {
        int32_t old = MI32(0x0222b58cu + slot * 4), now = MI32(0x0222b594u + slot * 4), snd;
        h = 0x0222b7c0u + slot * 4;
        /* (the original reads past the 4-entry table for 255; its value there is stack junk, 0 here) */
        snd = (now >= 0 && now < 4) ? group_snd[now] : 0;
        if (now != old) {
            if (now == -1) {
                if (lib_AIL_sample_status(M32(h)) == 4) lib_AIL_stop_sample(M32(h));
                continue;
            }
            if (old != -1 && lib_AIL_sample_status(M32(h)) == 4) lib_AIL_stop_sample(M32(h));
            if (lib_AIL_set_sample_file(M32(h), SND(snd), 0) == 0) lib_AIL_release_sample_handle(M32(h));
            lib_AIL_set_sample_loop_count(M32(h), 0);
            lib_AIL_set_sample_loop_block(M32(h), M32(0x00533918u + (uint32_t)snd * 8),
                                          M32(0x0053391cu + (uint32_t)snd * 8));
            lib_AIL_start_sample(M32(h));
        } else if (old == -1) {
            if (lib_AIL_sample_status(M32(h)) == 4) lib_AIL_stop_sample(M32(h));
        }
        if (now == -1) continue;
        if (now == 0 || now == 2) {
            int32_t n = MI32(now == 0 ? 0x02378c98u : 0x02378c5cu);
            if (n < 0xff)
                lib_AIL_set_sample_volume(M32(h),
                    (int32_t)((uint32_t)(int64_t)(snd_amb(snd) * (double)n * (double)0.003921568859368563f) & 0xffu));
            else
                lib_AIL_set_sample_volume(M32(h), (int32_t)(int64_t)snd_amb(snd));
        } else if (now == 1) {
            lib_AIL_set_sample_volume(M32(h), snd_event_level(0x7c, 0x005351fau, 0x80, (double)0.0078125f, snd));
        } else if (now == 3) {
            lib_AIL_set_sample_volume(M32(h), snd_event_level(0x74, 0x005351f2u, 0x50, (double)0.012500000186264515f, snd));
        }
    }
    M32(0x0222b58cu) = M32(0x0222b594u);
    M32(0x0222b590u) = M32(0x0222b598u);
}

/* ==== 0x4a60c0  sound_wind: the event loop on the sample channel M8(0x533d03) while any of the four counters at
   0x23854a0 is set, and every few hundred ticks a random bird/wind call on the last 2D sample (0x222b800) whose
   kind depends on the music track and on the camera height above the ground. Read from objdump 0x4a60c0..0x4a64b3. */
void f4a60c0(void) {
    int32_t i, any = 0, height, pan, track, snd, rate, ground, ix, iz;
    uint32_t h, tick, odd;
    for (i = 0; i < 4; i++)
        if (MI32(0x023854a0u + (uint32_t)i * 4) > 0) any = 1;
    if (any) {
        h = 0x0222b7c0u + (uint32_t)M8(0x00533d03u) * 4;
        if (lib_AIL_sample_status(M32(h)) != 4) {
            if (lib_AIL_set_sample_file(M32(h), M32(0x0222b92cu), 0) == 0) lib_AIL_release_sample_handle(M32(h));
            lib_AIL_set_sample_volume(M32(h),
                (int32_t)(int64_t)((double)M8(0x0239ab9bu) * (double)MF(0x00533e4cu)));
            lib_AIL_set_sample_loop_count(M32(h), 1);
            lib_AIL_start_sample(M32(h));
        }
    }
    if (M32(0x0222ba1cu) >= M32(0x02378c54u)) return;
    h = 0x0222b800u;
    if (lib_AIL_sample_status(M32(h)) != 4) {
        float cam_y = (float)((double)CAM_F(0xc4) * (double)51.20000076293945f);
        iz = (int32_t)(int64_t)((double)CAM_F(0xc8) * (double)51.20000076293945f);
        ix = (int32_t)(int64_t)((double)CAM_F(0xc0) * (double)51.20000076293945f);
        ground = (int32_t)f401540((uint32_t)ix, (uint32_t)iz, M32(0x02398518u));
        height = (int32_t)(int64_t)((double)cam_y - (double)ground);
        pan = (int32_t)(M32(0x0222ba1cu) & 0xf) * 8 - 2;
        track = MI32(0x0222b9f0u);
        tick = M32(0x02378c54u);
        odd = tick & 1u;
        /* ORIGINAL BUG: a track above 27 leaves the sound id -1, which reads the listener handle as a sound */
        snd = -1;
        if (height > -750) {
            if (track < 6) snd = (int32_t)((~tick & 1u) << 3 | 0x53);
            else if (track == 6 || track == 13 || track == 20 || track == 27) snd = 0x48;
            else if (track < 13) snd = odd ? 0x40 : 0x31;
            else if (track < 20) snd = odd ? 0x2e : 0x5e;
            else if (track < 27) snd = odd ? 0x5d : 0x54;
        } else {
            if (track < 6) snd = (int32_t)((~tick & 1u) << 3 | 0x54);
            else if (track == 6 || track == 13 || track == 20 || track == 27) snd = 0x47;
            else if (track < 13) snd = (int32_t)((~tick & 1u) << 3 | 0x54);
            else if (track < 20) snd = odd ? 0x2e : 0x5c;
            else if (track < 27) snd = 0x54;
        }
        if (lib_AIL_set_sample_file(M32(h), M32(0x0222b808u + (uint32_t)(snd * 4)), 0) == 0)
            lib_AIL_release_sample_handle(M32(h));
        lib_AIL_set_sample_loop_count(M32(h), 1);
        lib_AIL_set_sample_volume(M32(h), (int32_t)(int64_t)((double)(M32(0x0222ba1cu) & 0xf) * (double)0.0625f
            * (double)MF(0x00533d28u + (uint32_t)(snd * 4)) * (double)M8(0x0239ab9bu)));
        lib_AIL_set_sample_pan(M32(h), pan);
        rate = lib_AIL_sample_playback_rate(M32(h));
        lib_AIL_set_sample_playback_rate(M32(h), rate + (10 - MI32(0x02378c54u) % 20) * 50);
        lib_AIL_start_sample(M32(h));
    }
    M32(0x0222ba1cu) = (lib_rand() & 0x8ff) + M32(0x02378c54u);
}

/* Volume of a 2D sound from a level and a float factor: VOL * level * factor / 128 (0x4ee1c8 = 1/128) */
static int32_t snd_vol(int32_t level, uint32_t factor) {
    return (int32_t)(int64_t)((double)VOL_SFX * (double)level * (double)MF(factor) * (double)0.0078125f);
}
/* (x*VOL) >> 7 rounded towards zero, the integer form used by three of the loops */
static int32_t snd_scale(int32_t x) {
    int32_t p = (int32_t)((uint32_t)x * (uint32_t)VOL_SFX);
    return (p + ((p >> 31) & 0x7f)) >> 7;
}
static int32_t clamp128(int32_t v) { return v > 0x80 ? 0x80 : (v < 0 ? 0 : v); }
static int32_t cam_cell(uint32_t off) {
    return (int32_t)(int64_t)((double)CAM_F(off) * (double)51.2f);
}
static int32_t abs32(int32_t v) { return v < 0 ? (int32_t)(0u - (uint32_t)v) : v; }
static int32_t sq16(int32_t v) { int32_t s = (int16_t)v; return s * s; }
static int32_t mid(uint32_t a) { return ((int32_t)(int16_t)M16(a) + (int16_t)M16(a + 2)) / 2; }

/* stop the looping sound when the sample reports status 4 */
static void snd_loop_stop(uint32_t h) {
    if (lib_AIL_sample_status(M32(h)) == 4) lib_AIL_stop_sample(M32(h));
}
/* keep a looping sound running at `vol`: status 4 only updates the volume, else the file is set and started.
   `block` is the address of the loop start/end pair, or 0 for none. */
static void snd_loop_play(uint32_t h, uint32_t file, int32_t loops, uint32_t block, int32_t vol) {
    if (lib_AIL_sample_status(M32(h)) == 4) {
        lib_AIL_set_sample_volume(M32(h), vol);
        return;
    }
    if (lib_AIL_set_sample_file(M32(h), M32(file), 0) == 0) lib_AIL_release_sample_handle(M32(h));
    lib_AIL_set_sample_loop_count(M32(h), loops);
    if (block != 0) lib_AIL_set_sample_loop_block(M32(h), M32(block), M32(block + 4));
    lib_AIL_set_sample_volume(M32(h), vol);
    lib_AIL_start_sample(M32(h));
}

/* ==== 0x4a64c0  sound_fire_loop: loudness from the fire node chain (10-byte nodes at 0x2399b21, head byte
   0x534e9e). The volume uses the distance of the LAST node, the start test the smallest one. With an empty
   chain the original reads an unset stack slot for the last distance; the start test stops the sound then. */
void f4a64c0(void) {
    int32_t p = MI32(0x02378c6cu);
    int32_t x = cam_cell(0xc0);
    int32_t ady = abs32(cam_cell(0xc4) - (int16_t)M16(0x0237f47au + (uint32_t)p * 0x160cu));
    int32_t z = cam_cell(0xc8);
    int32_t best = 0x3d091, last = 0, vol;
    uint32_t n = M8(0x00534e9eu);
    while (n != 0xff) {
        uint32_t node = n * 10u;
        int32_t dx = abs32((int16_t)x - (int16_t)M16(0x02399b26u + node));
        int32_t dz = abs32((int16_t)z - (int16_t)M16(0x02399b28u + node));
        last = dz + ((int16_t)ady + dx);
        if (last < best) best = last;
        n = M8(0x02399b21u + node);
    }
    vol = clamp128(0x82 - last / 0x78);
    if (best < 0x3d091 && vol > 0)
        snd_loop_play(0x0222b7f8u, 0x0222b8e8u, 0, 0x00533ad8u, snd_vol(vol, 0x00533e08u));
    else
        snd_loop_stop(0x0222b7f8u);
}

/* ==== 0x4a66f0  sound_building_loop: nearest building of type 0x4000 of all four players */
void f4a66f0(void) {
    uint32_t p = M32(0x02378c6cu);
    int32_t x = cam_cell(0xc0), z = cam_cell(0xc8), best = 0x3d091, vol, k;
    for (k = 0; k < 4; k++) {
        uint32_t base = (uint32_t)k * 0x160cu;
        int32_t ady = abs32(cam_cell(0xc4) - (int16_t)M16(0x0237f47au + base));
        uint32_t n = M8(0x0237f48cu + base);
        while (n != 0xff) {
            uint32_t node = n * 12u;
            if ((M16(node + base + 0x0237f4eeu) & 0xfc00) == 0x4000) {
                int32_t sx = f41f420((int8_t)k, n, 0x004fe288u);
                int32_t sz = f41f420((int8_t)k, n, 0x004fe280u);
                int32_t d = (int32_t)f401820((uint32_t)(sq16(ady) + sq16(x - sx) + sq16(z - sz)));
                if (d < best) best = d;
                p = M32(0x02378c6cu);
            }
            /* ORIGINAL BUG: the next index is read from the local player's records, not from player k's */
            n = M8(node + p * 0x160cu + 0x0237f4edu);
        }
    }
    vol = clamp128(0x80 - (int32_t)f401820((uint32_t)best));
    if (best < 0x3d091 && vol > 0)
        snd_loop_play(0x0222b7e4u, 0x0222b95cu, 0, 0,
                      snd_scale((int32_t)(int64_t)((double)vol * (double)MF(0x00533e7cu))));
    else
        snd_loop_stop(0x0222b7e4u);
}

/* ==== 0x4a6970  sound_near_loop_a: a loop on the local player's own building (flag byte at +0x237f4b5) */
void f4a6970(void) {
    uint32_t base = M32(0x02378c6cu) * 0x160cu;
    int32_t ady, mx, mz, dx, dz, d, v, byte;
    if (M8(base + 0x0237f4b5u) == 0) {
        snd_loop_stop(0x0222b7e8u);
        return;
    }
    ady = abs32(cam_cell(0xc4) - (int16_t)M16(base + 0x0237f47au));
    byte = M8(base + 0x0237f49cu);
    mx = mid(base + 0x0237f47cu);
    dx = (int16_t)(cam_cell(0xc0) - mx);
    mz = mid(base + 0x0237f480u);
    dz = (int16_t)(cam_cell(0xc8) - mz);
    d = (int32_t)f401820((uint32_t)(sq16(dz) + sq16(ady) + sq16(dx)));
    if (d >= 0x3d091) d = 0x3d091;
    v = clamp128((0x8c - (int32_t)f401820((uint32_t)d)) * byte / 10);
    if (d < 0x3d091 && v > 0)
        snd_loop_play(0x0222b7e8u, 0x0222b8e0u, 0, 0x00533ac8u, snd_vol(v, 0x00533e00u));
    else
        snd_loop_stop(0x0222b7e8u);
}

/* squared distance from the camera (cells x, z) to the box centre of the record at `base` (0x237f47a + k*0x160c) */
static int32_t box_dist(uint32_t base, int32_t x, int32_t z, int32_t ady) {
    int32_t dx = (int16_t)(x - mid(base + 2));
    int32_t dz = (int16_t)(z - mid(base + 6));
    return sq16(dx) + sq16(ady) + sq16(dz);
}

/* ==== 0x4a6bf0  sound_near_loop_b: loudness by the nearest of four players whose flag byte 0x2378c84+k is set */
void f4a6bf0(void) {
    int32_t x = cam_cell(0xc0), z = cam_cell(0xc8), best = 0x3d091, e, t, gate, k;
    if ((int8_t)M8(0x02378c87u) + (int8_t)M8(0x02378c86u) + (int8_t)M8(0x02378c85u) + (int8_t)M8(0x02378c84u) == 0) {
        snd_loop_stop(0x0222b7f0u);
        return;
    }
    for (k = 0; k < 4; k++) {
        uint32_t base = 0x0237f47au + (uint32_t)k * 0x160cu;
        int32_t ady, d;
        if (M8(0x02378c84u + (uint32_t)k) == 0) continue;
        ady = abs32(cam_cell(0xc4) - (int16_t)M16(base));
        d = (int32_t)f401820((uint32_t)box_dist(base, x, z, ady));
        if (d < best) best = d;
    }
    e = clamp128(0xb4 - (int32_t)f401820((uint32_t)best) / 2);
    t = snd_scale(e);
    gate = (int32_t)(int64_t)((double)t * (double)MI32(0x02378c9cu) * (double)MF(0x00533e18u) * (double)0.012500000186264515f);
    if (best < 0x3d091 && gate > 0)
        snd_loop_play(0x0222b7f0u, 0x0222b8f8u, 0, 0x00533af8u, snd_vol(gate, 0x00533e18u));
    else
        snd_loop_stop(0x0222b7f0u);
}

/* ==== 0x4a6eb0  sound_near_loop_c: nearest of the four players whose count at +0x159a of the record exceeds
   (byte 0x5351f5 - 4) * 16; silent when the four counters are all zero */
void f4a6eb0(void) {
    int32_t x = cam_cell(0xc0), z = cam_cell(0xc8), best = 0x3d091, vol, k;
    if ((M32(0x02384c3cu) & 0xffff) + (M32(0x02383630u) & 0xffff) + (M32(0x02382024u) & 0xffff)
            + (M32(0x02380a18u) & 0xffff) == 0) {
        snd_loop_stop(0x0222b7ecu);
        return;
    }
    for (k = 0; k < 4; k++) {
        uint32_t base = 0x0237f47au + (uint32_t)k * 0x160cu;
        int32_t ady, d;
        if ((int32_t)M16(base + 4 + 0x159a) <= (int32_t)((uint32_t)((int32_t)M8(0x005351f5u) - 4) << 4)) continue;
        ady = abs32(cam_cell(0xc4) - (int16_t)M16(base));
        d = (int32_t)f401820((uint32_t)box_dist(base, x, z, ady));
        if (d < best) best = d;
    }
    vol = clamp128(0x8c - (int32_t)f401820((uint32_t)best));
    if (best < 0x3d091 && vol > 0)
        snd_loop_play(0x0222b7ecu, 0x0222b970u, 1, 0,
                      snd_scale((int32_t)(int64_t)((double)vol * (double)MF(0x00533e90u))));
    else
        snd_loop_stop(0x0222b7ecu);
}

/* ==== 0x4a7130  sound_near_loop_d: the local player's building box (count word 0x2380a14) or the nearest of
   its buildings of type 0x4000 (mask 0xc000) */
void f4a7130(void) {
    int32_t x = cam_cell(0xc0), best = 0x3d091, ady, z, vol, base_vol, snd, i;
    uint32_t p = M32(0x02378c6cu), own = p * 0x160cu;
    ady = abs32(cam_cell(0xc4) - (int16_t)M16(own + 0x0237f47au));
    z = cam_cell(0xc8);
    if (M16(own + 0x02380a14u) > 0) {
        int32_t d = (int32_t)f401820((uint32_t)box_dist(own + 0x0237f47au, x, z, ady));
        if (d < 0x3d091) best = d;
        base_vol = 0xc8;
        snd = 0x59;
    } else {
        /* ORIGINAL BUG: the local player's list is scanned four times; the other players are never read */
        for (i = 0; i < 4; i++) {
            uint32_t n = M8(own + 0x0237f48cu);
            while (n != 0xff) {
                uint32_t node = n * 12u;
                if ((M16(own + node + 0x0237f4f0u) & 0xc000) == 0x4000) {
                    int32_t sx = f41f420((int8_t)p, n, 0x004fe288u);
                    int32_t sz = f41f420((int8_t)M8(0x02378c6cu), n, 0x004fe280u);
                    int32_t d = (int32_t)f401820((uint32_t)(sq16(ady) + sq16(x - sx) + sq16(z - sz)));
                    if (d < best) best = d;
                    p = M32(0x02378c6cu);
                }
                own = p * 0x160cu;
                n = M8(own + node + 0x0237f4edu);
            }
        }
        base_vol = 0x8c;
        snd = 0x3e;
    }
    vol = clamp128(base_vol - (int32_t)f401820((uint32_t)best));
    if (best < 0x3d091 && vol > 0)
        snd_loop_play(0x0222b7fcu, 0x0222b808u + (uint32_t)snd * 4u, 0, snd == 0x59 ? 0x00533be0u : 0,
                      snd_vol(vol, 0x00533e20u));
    else
        snd_loop_stop(0x0222b7fcu);
}



/* pitch steps of 0x4a7480: entry 0 is the sample's own rate, 1..11 the semitones up from half of it, 12..20 the
   semitones up from the rate (each the truncated product of the one before with 2^(1/12) as a float, 0x4ee1d0).
   The tables are the stack arrays of the original (objdump 0x4a7556..0x4a792a). */
static const uint8_t pitch_a[25] = {0, 9, 5, 9, 0, 16, 20, 18, 16, 9, 11, 0, 0, 0, 20, 18, 16, 15, 13, 15, 16, 16, 0, 9, 5};
static const uint8_t pitch_b[17] = {4, 6, 8, 6, 9, 8, 6, 3, 4, 12, 11, 9, 8, 6, 8, 4, 11};
static const uint8_t pitch_c[32] = {13, 0, 13, 9, 5, 9, 2, 13, 0, 13, 9, 5, 9, 2, 13, 15, 16, 15, 16, 16, 13, 15, 13, 15, 15, 0, 13, 0, 13, 13, 0, 13};

/* ==== 0x4a7480  play_sound(id) */
void f4a7480(int32_t param_1) {
    uint32_t ch, hp, i;
    if (param_1 == 0) return;
    ch = M8((uint32_t)param_1 + 0x00533cbau);
    if (ch == 3) {
        uint8_t a = M8(0x0222b58au);
        ch = (uint8_t)(a + 3);
        M8(0x0222b58au) = (uint8_t)(1 - a);
    }
    hp = 0x0222b7c0u + ch * 4;
    if (lib_AIL_sample_status(M32(hp)) == 4) lib_AIL_stop_sample(M32(hp));
    if (lib_AIL_set_sample_file(M32(hp), SND(param_1), 0) == 0) lib_AIL_release_sample_handle(M32(hp));
    if (param_1 >= 0x5f) {
        if (param_1 == 0x68 || param_1 == 0x62 || param_1 == 0x5f) {
            int32_t c[21], rate = lib_AIL_sample_playback_rate(M32(hp));
            const uint8_t *tab;
            uint32_t cap, n;
            c[0] = rate;
            c[1] = (int32_t)(int64_t)((double)(rate / 2) * (double)1.0594631433486938f);
            for (i = 2; i <= 11; i++) c[i] = (int32_t)(int64_t)((double)c[i - 1] * (double)1.0594631433486938f);
            c[12] = (int32_t)(int64_t)((double)rate * (double)1.0594631433486938f);
            for (i = 13; i <= 20; i++) c[i] = (int32_t)(int64_t)((double)c[i - 1] * (double)1.0594631433486938f);
            tab = param_1 == 0x68 ? pitch_a : param_1 == 0x62 ? pitch_b : pitch_c;
            cap = param_1 == 0x68 ? 25u : param_1 == 0x62 ? 17u : 32u;
            n = M32(0x0222ba20u);
            if (n >= cap) { n = 0; M32(0x0222ba20u) = 0; }
            lib_AIL_set_sample_playback_rate(M32(hp), c[tab[n]]);
            M32(0x0222ba20u) = M32(0x0222ba20u) + 1;
        } else {
            int32_t r = lib_rand() & 0xfff;
            lib_AIL_set_sample_playback_rate(M32(hp), lib_AIL_sample_playback_rate(M32(hp)) + r - 0x3e8);
        }
    }
    lib_AIL_set_sample_volume(M32(hp), VOL_SFX);
    lib_AIL_start_sample(M32(hp));
}


/* ==== 0x4a7b50  sound_falling_shots: gives the six 3D voices 8..13 to the falling shots that asked for one.
   Read from objdump 0x4a7b50..0x4a7f24. The original bugs of steps 1, 3 and 4 are those of docs/original-bugs.md. */
void f4a7b50(void) {
    int32_t i, k, round;
    /* step 1: ORIGINAL BUG: marks every entry nearer than the ones marked before it in the same pass */
    for (round = 0; round < 6; round++) {
        float best = 390.0f;
        for (i = 0; i < 32; i++) {
            uint32_t e = 0x0222b5c4u + (uint32_t)i * 0xc;
            uint32_t rec = M32(e - 4) << 6;
            if ((int16_t)M16(0x023a4322u + rec) > 0 && best > MF(e + 4) && M8(e) == 0) {
                best = MF(e + 4);
                M8(e) = 1;
            }
        }
    }
    for (i = 0; i < 32; i++)
        if (M8(0x0222b5c4u + (uint32_t)i * 0xc) == 1) f4a7ae0((int8_t)i);
    for (k = 0; k < 6; k++) {
        uint32_t voice = 8u + (uint32_t)k, ptr = 0x0222b5b5u + (uint32_t)k * 2, last = 0x0222b59cu + (uint32_t)k * 4;
        uint32_t rec, rb, cl, unit, type, snd, hp = 0x0222b9ccu + (uint32_t)k * 4;
        int32_t idx, x2, z2, ground, dx, dy, dz;
        float px, py, pz, vel;
        if (M8(ptr) == 0xff) {
            if (lib_AIL_3D_sample_status(M32(hp)) == 4) lib_AIL_end_3D_sample(M32(hp));
            continue;
        }
        idx = (int8_t)M8(ptr);
        rec = M32(0x0222b5c0u + (uint32_t)(idx * 12));
        rb = rec << 6;
        cl = M8(0x023a430eu + rb) & 3u;
        unit = cl * 0x160cu + (uint32_t)M8(0x023a430fu + rb) * 36u;
        px = snd_world((int16_t)M16(0x023a431au + rb));
        py = snd_world((int16_t)M16(0x023a431cu + rb));
        pz = snd_world((int16_t)M16(0x023a431eu + rb));
        vel = (float)sqrt(3e-08);
        type = (M16(unit + 0x0237ff02u) >> 10) & 0xffu;
        snd = M8(0x00533c7au + type);
        if (snd == 0xff) continue;
        if (M32(last) != rec) {
            if (lib_AIL_set_3D_sample_file(SMP3(voice), SND(snd)) == 0) lib_AIL_release_3D_sample_handle(SMP3(voice));
            /* ORIGINAL BUG: the released handle stays in the array and is used further */
            lib_AIL_set_3D_sample_loop_count(SMP3(voice), 1);
            lib_AIL_set_3D_sample_volume(SMP3(voice), VOL_SFX);
            lib_AIL_set_3D_sample_distances(SMP3(voice), FB(0x43c30000u), FB(0x41100000u));
        }
        snd_listener();
        lib_AIL_set_3D_position(SMP3(voice), px, py, pz);
        lib_AIL_set_3D_velocity(SMP3(voice), FB(0x38d1b717u), FB(0x38d1b717u), FB(0x38d1b717u), vel);
        idx = (int8_t)M8(ptr);
        if (M32(last) != M32(0x0222b5c0u + (uint32_t)(idx * 12)) && snd != 0x19) {
            lib_AIL_start_3D_sample(SMP3(voice));
            continue;
        }
        if (lib_AIL_3D_sample_status(SMP3(voice)) == 4) continue;
        x2 = (int16_t)M16(unit + 0x0237ff18u);
        z2 = (int16_t)M16(unit + 0x0237ff1au);
        ground = (int32_t)f401540((uint32_t)x2, (uint32_t)z2, M32(0x02398518u));
        dy = (int16_t)M16(0x023a431cu + rb) - ground;
        dx = (int16_t)M16(0x023a431au + rb) - x2;
        dz = (int16_t)M16(0x023a431eu + rb) - z2;
        if ((uint32_t)(int64_t)sqrt((double)((uint32_t)(dx * dx) + (uint32_t)(dz * dz) + (uint32_t)(dy * dy))) < 0x1e14u)
            lib_AIL_start_3D_sample(SMP3(voice));
    }
    /* step 4: ORIGINAL BUG: an entry number of 0xff is used as index -1 */
    for (k = 0; k < 6; k++) {
        uint32_t p = 0x0222b5b4u + (uint32_t)k * 2;
        uint8_t cl = M8(p + 1);
        M8(p + 1) = 0xff;
        M8(p) = cl;
        M32(0x0222b59cu + (uint32_t)k * 4) = M32(0x0222b5c0u + (uint32_t)((int8_t)cl * 12));
    }
    for (i = 0; i < 32; i++) M8(0x0222b5c4u + (uint32_t)i * 0xc) = 0;
}


/* reopen the stream of the current track and seek to `ms` */
static void snd_restart_music(int32_t ms) {
    f4a83b0();
    f4a7f30(M32(0x0222b9f0u));
    f4a8210();
    lib_AIL_set_stream_ms_position(MUSIC_STREAM, ms);
}
/* stream position of the game tick inside an 8192-tick period, in ms (0x4ee1e0 = 62.255) */
static int32_t snd_tick_ms(void) {
    int32_t r = (int32_t)(TICK & 0x80001fffu);
    if (r < 0) r = (int32_t)((((uint32_t)r - 1u) | 0xffffe000u) + 1u);
    return (int32_t)(int64_t)((double)r * (double)62.255001068115234f);
}

/* ==== 0x4a8220  music_volume_update(volume): while the music setting is zero the stream follows the effect
   volume, keeping the position in step with the game tick */
void f4a8220(int32_t param_1) {
    uint32_t track = M32(0x0222b9f0u);
    uint8_t muted = M8(0x0222b9f4u);
    int32_t ms;
    if (TICK == 0 || track == 0x1c) {
        lib_AIL_set_stream_volume(MUSIC_STREAM, param_1);
        return;
    }
    if (VOL_MUSIC == 0) {
        if (muted == 1) {
            lib_AIL_set_stream_volume(MUSIC_STREAM, VOL_SFX >> 2);
            return;
        }
        if (muted == 0) {
            if (track == 6 || track == 0xd || track == 0x14 || track == 0x1b) {
                f4a83b0();
                f4a7f30(M32(0x0222b9f0u));
                f4a8210();
            } else {
                snd_restart_music(snd_tick_ms());
            }
            lib_AIL_set_stream_volume(MUSIC_STREAM, VOL_SFX >> 2);
            M8(0x0222b9f4u) = 1;
            return;
        }
    }
    if (muted == 1) {
        ms = snd_tick_ms();
        snd_restart_music(ms);
        lib_AIL_set_stream_volume(MUSIC_STREAM, param_1);
        M8(0x0222b9f4u) = 0;
        return;
    }
    lib_AIL_set_stream_volume(MUSIC_STREAM, param_1);
    M8(0x0222b9f4u) = 0;
}


/* ==== 0x4a89b0  sound_file_load(name): reads a sound from the archive and returns a buffer with a PCM
   WAVE (decompressing ADPCM with 0x4ed864 or MPEG with the ASI codec); 0 on failure. */
uint32_t f4a89b0(uint32_t name) {
    uint32_t file, buf, info = SCRATCH, out = SCRATCH + 0x40;
    int32_t len, type, ok;
    file = lib_arc_CreateFile(M32(0x02191e50u), name);
    if (file == 0) return 0;
    len = lib_arc_FileLength(file);
    if (len <= 0) {
        lib_arc_ReleaseFile(file);
        return 0;
    }
    buf = lib_alloc((uint32_t)len);
    len = lib_arc_Read(file, buf, len);
    lib_arc_ReleaseFile(file);
    if (len <= 0) {
        lib_free(buf);
        return 0;
    }
    type = lib_AIL_file_type(buf, len);
    if (type == 1) return buf;
    if (type == 2) {
        if (lib_AIL_WAV_info(buf, info) == 0) {
            lib_free(buf);
            return 0;
        }
        ok = lib_AIL_decompress_ADPCM(info, out, 0);
    } else if (type == 0xd) {
        ok = lib_AIL_decompress_ASI(buf, len, name, out, 0, 0);
    } else {
        lib_free(buf);
        return 0;
    }
    lib_free(buf);
    return ok != 0 ? M32(out) : 0;
}
