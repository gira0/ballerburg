// @category Ballerburg
// Headless Ghidra post-script for P1.4c: export the call edges that CreateMfcFunctions.java
// (P1.4b) does not see. Run after it in the same analyzeHeadless call; use
// tools_src/mfc_indirect.py, not this file by hand. Output contains addresses and counts only.
//
// Script args: <out.tsv>
// Output lines:
//   edge <from-entry> <to-entry> table    code in from-entry refers to a data address whose
//                                         dword table starts with function pointers (vtable,
//                                         function pointer table); to-entry is one slot of it
//   edge <from-entry> <to-entry> addr     code in from-entry holds the address of to-entry as an
//                                         operand (callback, pushed function pointer)
//   icall <site> <from-entry> import <slot>   call through an import slot (target is an import)
//   icall <site> <from-entry> reg          call through a register (target not known)
//   icall <site> <from-entry> mem          call through a memory operand that is not an import
//                                         slot (for example vtable[n]; target not known)
import ghidra.app.script.GhidraScript;
import ghidra.program.model.address.Address;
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
import java.util.Set;
import java.util.TreeSet;

public class ExportIndirectEdges extends GhidraScript {

    private static final int MAX_TABLE_SLOTS = 512;

    @Override
    protected void run() throws Exception {
        String[] args = getScriptArgs();
        if (args.length != 1) {
            throw new IllegalArgumentException("usage: <out.tsv>");
        }
        FunctionManager fm = currentProgram.getFunctionManager();
        Listing listing = currentProgram.getListing();
        Memory mem = currentProgram.getMemory();
        int nEdge = 0, nImport = 0, nReg = 0, nMem = 0;

        try (PrintWriter out = new PrintWriter(Paths.get(args[0]).toFile(), "UTF-8")) {
            for (Function f : fm.getFunctions(true)) {
                String fe = f.getEntryPoint().toString();
                Set<String> tableEdges = new TreeSet<>();
                Set<String> addrEdges = new TreeSet<>();
                InstructionIterator it = listing.getInstructions(f.getBody(), true);
                while (it.hasNext()) {
                    Instruction ins = it.next();
                    if (ins.getFlowType().isCall() && ins.getFlowType().isComputed()) {
                        String kind = classifyCall(ins, mem);
                        String site = ins.getAddress().toString();
                        if (kind.startsWith("import ")) {
                            nImport++;
                        } else if (kind.equals("reg")) {
                            nReg++;
                        } else {
                            nMem++;
                        }
                        out.println("icall\t" + site + "\t" + fe + "\t" + kind);
                    }
                    for (int i = 0; i < ins.getNumOperands(); i++) {
                        for (Object o : ins.getOpObjects(i)) {
                            Address cand = null;
                            if (o instanceof Scalar) {
                                cand = toAddr(((Scalar) o).getUnsignedValue() & 0xffffffffL);
                            } else if (o instanceof Address) {
                                cand = (Address) o;
                            }
                            if (cand == null || !cand.isMemoryAddress()) {
                                continue;
                            }
                            if (fm.getFunctionAt(cand) != null && !cand.equals(f.getEntryPoint())) {
                                // a function address written into code (push offset, mov reg, offset)
                                addrEdges.add(cand.toString());
                                continue;
                            }
                            tableEdges.addAll(tableTargets(cand, mem, fm));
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
        }
        println("edges " + nEdge + ", icall import " + nImport + ", reg " + nReg + ", mem " + nMem);
    }

    // a data address (initialised, not executable) whose dword run starts with function entries
    private Set<String> tableTargets(Address start, Memory mem, FunctionManager fm) throws Exception {
        Set<String> res = new TreeSet<>();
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
            res.add(target.toString());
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
