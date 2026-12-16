// @category Ballerburg
// Headless Ghidra post-script for P1.4c/P1.4d: export the call edges that CreateMfcFunctions.java
// (P1.4b) does not see, and resolve the register and vtable calls that a local data-flow pass
// can prove. Run after it in the same analyzeHeadless call; use tools_src/mfc_indirect.py,
// not this file by hand. Output contains addresses and counts only.
//
// Script args: <out.tsv>
// Output lines:
//   edge <from> <to> table     code refers to a data address whose dword table starts with
//                              function pointers (vtable); <to> is one slot of it
//   edge <from> <to> addr      code holds the address of <to> as an operand (callback)
//   icall <site> <from> import <slot>   call through an import slot (target is an import)
//   icall <site> <from> reg <-|reg>     call through a register (target not known unless fcall)
//   icall <site> <from> mem <disp|?>    call through a memory operand that is not an import slot
//                                       (vtable slot, target not known unless vcall); disp is
//                                       the byte offset of the slot, ? if there is none
//   vcall <site> <from> <vtable> <slot> <target>   resolved vtable call (see below)
//   fcall <site> <from> <target>        resolved call through a register holding a function
//   vtable <base> <slot0,slot1,...>     vtable referenced from code (function entries only)
//
// Resolution (local, linear, per function; no join at branch targets):
//   - "mov [R+0], offset VT" with VT a vtable makes R an object whose vtable is VT.
//   - "mov X, [R+0]" while R is such an object makes X hold the vtable pointer VT.
//   - "call [X+4k]" while X holds VT calls slot k of VT.
//   - "mov X, offset F" with F a function makes X hold F; "call X" calls F.
//   Any write to a register forgets it; a call forgets EAX, ECX, EDX; every branch target and the
//   instruction after a jump or return starts with empty state. Anything else stays unresolved.
import ghidra.app.script.GhidraScript;
import ghidra.program.model.address.Address;
import ghidra.program.model.lang.Register;
import ghidra.program.model.listing.Function;
import ghidra.program.model.listing.FunctionManager;
import ghidra.program.model.listing.Instruction;
import ghidra.program.model.listing.InstructionIterator;
import ghidra.program.model.listing.Listing;
import ghidra.program.model.mem.Memory;
import ghidra.program.model.mem.MemoryBlock;
import ghidra.program.model.scalar.Scalar;
import ghidra.program.model.symbol.Symbol;
import java.io.PrintWriter;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.TreeSet;

public class ExportIndirectEdges extends GhidraScript {

    private static final int MAX_TABLE_SLOTS = 512;
    private static final Set<String> NO_WRITE = new HashSet<>(Arrays.asList(
            "CMP", "TEST", "PUSH", "JMP", "CALL", "RET", "NOP"));
    private final Map<Address, List<Address>> vtables = new TreeMap<>();

    @Override
    protected void run() throws Exception {
        String[] args = getScriptArgs();
        if (args.length != 1) {
            throw new IllegalArgumentException("usage: <out.tsv>");
        }
        FunctionManager fm = currentProgram.getFunctionManager();
        Listing listing = currentProgram.getListing();
        Memory mem = currentProgram.getMemory();
        int nEdge = 0, nImport = 0, nReg = 0, nMem = 0, nVcall = 0, nFcall = 0;

        try (PrintWriter out = new PrintWriter(Paths.get(args[0]).toFile(), "UTF-8")) {
            for (Function f : fm.getFunctions(true)) {
                String fe = f.getEntryPoint().toString();
                Set<String> tableEdges = new TreeSet<>();
                Set<String> addrEdges = new TreeSet<>();
                Set<Address> leaders = leaders(f, listing);
                Map<String, Address> objVT = new HashMap<>();   // register -> object whose vptr is VT
                Map<String, Address> vptr = new HashMap<>();    // register -> vtable pointer VT
                Map<String, Address> fnReg = new HashMap<>();   // register -> function entry
                InstructionIterator it = listing.getInstructions(f.getBody(), true);
                while (it.hasNext()) {
                    Instruction ins = it.next();
                    if (leaders.contains(ins.getAddress())) {
                        objVT.clear();
                        vptr.clear();
                        fnReg.clear();
                    }
                    String mn = ins.getMnemonicString().toUpperCase();
                    if (ins.getFlowType().isCall() && ins.getFlowType().isComputed()) {
                        String kind = classifyCall(ins, mem);
                        String site = ins.getAddress().toString();
                        if (kind.startsWith("import ")) {
                            nImport++;
                            out.println("icall\t" + site + "\t" + fe + "\t" + kind);
                        } else if (kind.equals("reg")) {
                            nReg++;
                            String r = regName(ins, 0);
                            out.println("icall\t" + site + "\t" + fe + "\treg\t-");
                            if (r != null && fnReg.containsKey(r)) {
                                nFcall++;
                                out.println("fcall\t" + site + "\t" + fe + "\t" + fnReg.get(r));
                            }
                        } else {
                            nMem++;
                            String base = memBase(ins, 0);
                            String disp = (base != null && memDisp(ins, 0) % 4 == 0)
                                    ? Long.toString(memDisp(ins, 0)) : "?";
                            out.println("icall\t" + site + "\t" + fe + "\tmem\t" + disp);
                            if (base != null && vptr.containsKey(base) && disp.matches("-?[0-9]+")) {
                                Address vt = vptr.get(base);
                                List<Address> slots = vtables.get(vt);
                                long k = Long.parseLong(disp) / 4;
                                if (slots != null && k >= 0 && k < slots.size()) {
                                    nVcall++;
                                    out.println("vcall\t" + site + "\t" + fe + "\t" + vt + "\t" + k
                                            + "\t" + slots.get((int) k));
                                }
                            }
                        }
                        for (String r : new String[] {"EAX", "ECX", "EDX"}) {
                            objVT.remove(r);
                            vptr.remove(r);
                            fnReg.remove(r);
                        }
                    }
                    for (int i = 0; i < ins.getNumOperands(); i++) {
                        for (Object o : ins.getOpObjects(i)) {
                            Address cand = asAddr(o);
                            if (cand == null) {
                                continue;
                            }
                            if (fm.getFunctionAt(cand) != null && !cand.equals(f.getEntryPoint())) {
                                addrEdges.add(cand.toString());
                                continue;
                            }
                            tableEdges.addAll(slotStrings(cand, mem, fm));
                        }
                    }
                    // data flow for resolution (only the forms listed in the header)
                    if (mn.equals("MOV") && isMem(ins, 0)) {
                        String base = memBase(ins, 0);
                        Address vt = scalarAddr(ins, 1);
                        if (base != null && memDisp(ins, 0) == 0 && vt != null
                                && vtables.containsKey(vt)) {
                            objVT.put(base, vt);
                        }
                    }
                    String dst = ins.getRegister(0) != null ? ins.getRegister(0).getName() : null;
                    if (dst != null && !NO_WRITE.contains(mn)) {
                        Address srcVT = null, srcFn = null;
                        if (mn.equals("MOV") && isMem(ins, 1)) {
                            String b = memBase(ins, 1);
                            if (b != null && memDisp(ins, 1) == 0 && objVT.containsKey(b)) {
                                srcVT = objVT.get(b);
                            }
                        } else if (mn.equals("MOV")) {
                            Address a = scalarAddr(ins, 1);
                            if (a != null && fm.getFunctionAt(a) != null) {
                                srcFn = a;
                            }
                        }
                        objVT.remove(dst);
                        vptr.remove(dst);
                        fnReg.remove(dst);
                        if (srcVT != null) {
                            vptr.put(dst, srcVT);
                        }
                        if (srcFn != null) {
                            fnReg.put(dst, srcFn);
                        }
                    }
                }
                for (String t : tableEdges) {
                    out.println("edge\t" + fe + "\t" + t + "\ttable");
                    nEdge++;
                }
                for (String t : addrEdges) {
                    out.println("edge\t" + fe + "\t" + t + "\taddr");
                    nEdge++;
                }
            }
            for (Map.Entry<Address, List<Address>> e : vtables.entrySet()) {
                StringBuilder sb = new StringBuilder();
                for (Address a : e.getValue()) {
                    sb.append(sb.length() == 0 ? "" : ",").append(a.toString());
                }
                out.println("vtable\t" + e.getKey() + "\t" + sb);
            }
        }
        println("edges " + nEdge + ", icall import " + nImport + ", reg " + nReg + ", mem " + nMem
                + ", vcall " + nVcall + ", fcall " + nFcall + ", vtables " + vtables.size());
    }

    private Address asAddr(Object o) {
        Address cand = null;
        if (o instanceof Scalar) {
            cand = toAddr(((Scalar) o).getUnsignedValue() & 0xffffffffL);
        } else if (o instanceof Address) {
            cand = (Address) o;
        }
        return (cand != null && cand.isMemoryAddress()) ? cand : null;
    }

    // operand is a memory reference with a base register: [R] or [R+disp]
    private boolean isMem(Instruction ins, int op) {
        return ins.getRegister(op) == null && memBase(ins, op) != null;
    }

    private String memBase(Instruction ins, int op) {
        if (ins.getRegister(op) != null) {
            return null;
        }
        for (Object o : ins.getOpObjects(op)) {
            if (o instanceof Register) {
                return ((Register) o).getName();
            }
        }
        return null;
    }

    private long memDisp(Instruction ins, int op) {
        for (Object o : ins.getOpObjects(op)) {
            if (o instanceof Scalar) {
                return ((Scalar) o).getSignedValue();
            }
        }
        return 0;
    }

    private String regName(Instruction ins, int op) {
        Register r = ins.getRegister(op);
        return r == null ? null : r.getName();
    }

    private Address scalarAddr(Instruction ins, int op) {
        if (ins.getRegister(op) != null) {
            return null;
        }
        for (Object o : ins.getOpObjects(op)) {
            Address a = asAddr(o);
            if (a != null) {
                return a;
            }
        }
        return null;
    }

    // first instructions of basic blocks: branch targets and the instruction after a jump/return
    private Set<Address> leaders(Function f, Listing listing) {
        Set<Address> res = new HashSet<>();
        InstructionIterator it = listing.getInstructions(f.getBody(), true);
        while (it.hasNext()) {
            Instruction ins = it.next();
            if (ins.getFlowType().isJump() || ins.getFlowType().isTerminal()) {
                for (Address a : ins.getFlows()) {
                    res.add(a);
                }
                res.add(ins.getMaxAddress().add(1));
            }
        }
        return res;
    }

    // slot strings of a vtable at start (empty if start is not a vtable); records it
    private List<String> slotStrings(Address start, Memory mem, FunctionManager fm) throws Exception {
        List<String> out = new ArrayList<>();
        for (Address a : vtableSlots(start, mem, fm)) {
            out.add(a.toString());
        }
        return out;
    }

    private List<Address> vtableSlots(Address start, Memory mem, FunctionManager fm) throws Exception {
        if (vtables.containsKey(start)) {
            return vtables.get(start);
        }
        List<Address> res = new ArrayList<>();
        MemoryBlock b = mem.getBlock(start);
        if (b == null || !b.isInitialized() || b.isExecute()) {
            return res;
        }
        for (int k = 0; k < MAX_TABLE_SLOTS; k++) {
            Address slot = start.add(4L * k);
            if (!b.contains(slot) || !b.contains(slot.add(3))) {
                break;
            }
            Address target = toAddr(mem.getInt(slot) & 0xffffffffL);
            if (fm.getFunctionAt(target) == null) {
                break;
            }
            res.add(target);
        }
        if (!res.isEmpty()) {
            vtables.put(start, res);
        }
        return res;
    }

    private String classifyCall(Instruction ins, Memory mem) {
        Object[] ops = ins.getNumOperands() > 0 ? ins.getOpObjects(0) : new Object[0];
        for (Object o : ops) {
            if (o instanceof Address) {
                MemoryBlock b = mem.getBlock((Address) o);
                if (b != null && !b.isExecute()) {
                    Symbol s = currentProgram.getSymbolTable().getPrimarySymbol((Address) o);
                    return "import " + (s != null ? s.getName() : "?");
                }
                return "mem";
            }
        }
        // call reg (no brackets) or call [reg+disp] (memory operand, target read at run time)
        return ins.toString().contains("[") ? "mem" : "reg";
    }
}
