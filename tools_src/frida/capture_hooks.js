// Frida hooks for the P7.1 capture session (blocked tasks P4.4f and P4.7c).
// Not run yet: needs the user's own Ballerburg.exe on a Windows machine or Wine (see notes/P7.1-runtime-capture-runbook.md).
// Writes only to the console. Logs addresses and raw argument values, never game files or images.
//
// Usage (after the game is started, from the capture folder, not the repo):
//   frida -n Ballerburg.exe -l tools_src/frida/capture_hooks.js
//
// Addresses are virtual addresses of the shipped EXE (image base 0x400000). The script adds the
// runtime module base, so it also works if the loader relocates the image (ASLR).

const MODULE = "Ballerburg.exe";
const IMAGE_BASE = ptr("0x400000");

function modBase() {
  const m = Process.findModuleByName(MODULE);
  if (m === null) throw new Error("module " + MODULE + " not found; is the game running?");
  return m.base;
}

function codeAt(va) {
  // VA in the shipped image -> runtime address
  return modBase().add(ptr(va).sub(IMAGE_BASE));
}

// P4.4f: exec breakpoint on the radial height writer entry. Count hits for one full match.
let heightHits = 0;
Interceptor.attach(codeAt("0x4063c0"), {
  onEnter(args) {
    heightHits += 1;
    console.log("[P4.4f] 0x4063c0 hit #" + heightHits +
                " ret=" + this.returnAddress +
                " a0=" + args[0] + " a1=" + args[1] + " a2=" + args[2]);
  },
});

// P4.7c: AI shot endpoints written by FUN_004202d0 (track DAT_0237ff18/1a, notes/P4.7b).
// Logs the raw arguments on entry; the scenario row and CPU level are typed in by hand (record sheet).
Interceptor.attach(codeAt("0x4202d0"), {
  onEnter(args) {
    console.log("[P4.7c] FUN_004202d0 a0=" + args[0] + " a1=" + args[1] +
                " a2=" + args[2] + " a3=" + args[3] + " ret=" + this.returnAddress);
  },
});

console.log("[capture] hooks armed on " + MODULE + " base " + modBase());
console.log("[capture] P4.4f hits are counted per match; reset by restarting the script.");
