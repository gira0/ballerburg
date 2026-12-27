#ifndef ARENA_H
#define ARENA_H
/* Flat memory model of Ballerburg.exe: the original address is the offset into arena[]. Generated. */
#include <stdint.h>
#include <stdbool.h>
#define ARENA_SIZE 0x2700000
extern uint8_t arena[ARENA_SIZE];
#define M8(a)   (*(uint8_t  *)(arena + (a)))
#define M16(a)  (*(uint16_t *)(arena + (a)))
#define M32(a)  (*(uint32_t *)(arena + (a)))
#define MI32(a) (*(int32_t  *)(arena + (a)))
#define MF(a)   (*(float    *)(arena + (a)))
/* A body that is not written yet traps when it runs, so it cannot pass a check silently. */
#define TODO_BODY() __builtin_trap()
#endif
