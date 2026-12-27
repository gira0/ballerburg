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
extern void     lib_AIL_set_3D_sample_effects_level(uint32_t s, int32_t level);
extern uint32_t lib_AIL_allocate_3D_sample_handle(uint32_t dev);
extern uint32_t lib_AIL_open_3D_listener(uint32_t dev);
extern int32_t  lib_AIL_open_3D_provider(uint32_t prov);
extern void     lib_AIL_close_3D_provider(uint32_t dev);
extern void     lib_AIL_set_3D_speaker_type(uint32_t dev, int32_t type);
extern void     lib_AIL_enumerate_3D_providers(uint32_t *next, uint32_t *name, uint32_t *handle);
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
extern void     lib_AIL_set_preference(int32_t id, int32_t value);
extern int32_t  lib_AIL_get_preference(int32_t id);
extern void     lib_AIL_set_redist_directory(uint32_t dir);
extern int32_t  lib_AIL_waveOutOpen(uint32_t *dev, uint32_t a, uint32_t b, uint32_t fmt);
extern void     lib_AIL_waveOutClose(uint32_t dev);
extern void     lib_AIL_digital_configuration(uint32_t dev, int32_t a, int32_t b, uint32_t name);
extern int32_t  lib_AIL_file_type(uint32_t buf, int32_t len);
extern int32_t  lib_AIL_WAV_info(uint32_t buf, uint32_t info);
extern int32_t  lib_AIL_decompress_ADPCM(uint32_t info, uint32_t out, int32_t flags);
extern int32_t  lib_AIL_decompress_ASI(uint32_t buf, int32_t len, uint32_t name, uint32_t out, int32_t a, int32_t b);

/* C runtime and MFC/CRT library procedures, and the file archive (Archiver.dll). */
extern int32_t  lib_rand(void);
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
        f4a8220((uint32_t)VOL_MUSIC);
    } else if (M32(0x0222b9f0u) == 0x1c) {
        f4a8220((uint32_t)VOL_MUSIC);
    } else {
        f4a8220((uint32_t)(VOL_SFX >> 2));
    }
    f4a84a0((uint32_t)(VOL_SPEECH & 0xff));
}

/* ==== 0x4a3b40  BLOCKED (not written): provider enumeration: the three out parameters and the provider handle (EDI) are register-relative in the original; the explanation (P1.18h) says the provider search is unclear. See notes/P9.24-sound.md. */
void f4a3b40(void) {
    TODO_BODY();
}

/* ==== 0x4a5300  BLOCKED (not written): calls through exref function pointers (playback rate get/set, unnamed) and a float chain the decompiler lost; the nearest guided weapon test is clear. See notes/P9.24-sound.md. */
void f4a5300(void) {
    TODO_BODY();
}

/* ==== 0x4a5870  BLOCKED (not written): the first parameter is a float in Ghidra but used as the player byte (SUB41); the widths of the two weapon coordinate calls are not settled. See notes/P9.24-sound.md. */
void f4a5870(float param_1, int32_t param_2, int32_t param_3) {
    TODO_BODY();
}

/* ==== 0x4a5b20  BLOCKED (not written): four counter groups and the 2D volume values come from __ftol of expressions with stack slots not traced yet (asm at 0x4a5e80..0x4a6049). See notes/P9.24-sound.md. */
void f4a5b20(void) {
    TODO_BODY();
}

/* ==== 0x4a60c0  BLOCKED (not written): the wind volumes are __ftol of cell-coordinate expressions (fmul 0x4edd0c, 0x533e4c, 0x4ee1c8); operand order of the 64-bit ftol at 0x4a6302 not settled. See notes/P9.24-sound.md. */
void f4a60c0(void) {
    TODO_BODY();
}

/* ==== 0x4a64c0  BLOCKED (not written): nearest-record loop: __ftol operands are camera position times 51.2 (0x4edd0c), but the record field offsets and the signed byte clamp need a second pass. See notes/P9.24-sound.md. */
void f4a64c0(void) {
    TODO_BODY();
}

/* ==== 0x4a66f0  BLOCKED (not written): nearest-building loop: __ftol operands are camera position times 51.2 (0x4edd0c); the 0x4ee1c8 scale and the 0x533d28 table need a second pass. See notes/P9.24-sound.md. */
void f4a66f0(void) {
    TODO_BODY();
}

/* ==== 0x4a6970  BLOCKED (not written): camera distance loop with __ftol of record coordinates and the 0x533e00 scale; the pitch of the record is not traced. See notes/P9.24-sound.md. */
void f4a6970(void) {
    TODO_BODY();
}

/* ==== 0x4a6bf0  BLOCKED (not written): nearest-record loop with 64-bit ftol at 0x4a6d81..0x4a6e5c and 0x533e18 scale; not traced in full. See notes/P9.24-sound.md. */
void f4a6bf0(void) {
    TODO_BODY();
}

/* ==== 0x4a6eb0  BLOCKED (not written): nearest-record loop: __ftol operands camera times 51.2 and the 0x533e90 scale; the local records and the 0x2380a18 gate need a second pass. See notes/P9.24-sound.md. */
void f4a6eb0(void) {
    TODO_BODY();
}

/* ==== 0x4a7130  BLOCKED (not written): nearest-record loop with 0x533e20 and 0x4ee1c8 scales and the record flag tests; the second loop uses the player copies (0x2380a14). See notes/P9.24-sound.md. */
void f4a7130(void) {
    TODO_BODY();
}

/* ==== 0x4a7480  BLOCKED (not written): pitch lists built from 0x4ee1d0 (semitone ratio) and __ftol of stack slots: the two tables are not decoded yet. See notes/P9.24-sound.md. */
void f4a7480(int32_t param_1) {
    TODO_BODY();
}

/* ==== 0x4a7b50  BLOCKED (not written): falling shots: the sqrt and the 64-bit ftol at 0x4a7e73 (fild QWORD) are not traced; the voice assignment loop itself is clear. See notes/P9.24-sound.md. */
void f4a7b50(void) {
    TODO_BODY();
}

/* ==== 0x4a8220  BLOCKED (not written): the stream position is __ftol of a stack slot times 62.255 (0x4ee1e0); the slot is not traced yet. See notes/P9.24-sound.md. */
void f4a8220(uint32_t param_1) {
    TODO_BODY();
}

/* ==== 0x4a89b0  BLOCKED (not written): the ADPCM branch returns the decompressed pointer through a stack slot the decompiler aliases (uStack_1c and auStack_c); the PCM path is clear. See notes/P9.24-sound.md. */
uint32_t f4a89b0(uint32_t param_1) {
    TODO_BODY();
}
