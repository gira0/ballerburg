# P9.03 C reconstruction (partial)

Private-track C for the module P9.03 (`Ballerburg.exe` range 0x411af0-0x418130). Written by hand from Ghidra's C,
checked only by reading and by `gcc -std=c99 -Wall` (no vectors yet). Status: 38 of 40 bodies written, 2 open
(`0x414010`, `0x4163f0`; both are long and need the emulator check before they are trusted). Calls to game functions outside the module use their `f<address>` names;
`icall_void` stands for an indirect call through a stored pointer (target not modelled yet).
Original bugs: none marked yet (to be done with the explanation notes).
