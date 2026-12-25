// @category Ballerburg
// Headless Ghidra post-script for P1.4b: make sure every MFC seed address is a function start,
// then export the function inventory and the direct call graph as TSV.
// Run through tools_src/mfc_split.py (do not call it by hand). Output contains addresses and
// names only, no game bytes.
//
// Script args: <seeds.txt: one hex VA per line> <out.tsv>
// Output lines:
//   seed <va> <status> <entry-or-empty>   status: existing | created | disasm-created | failed
//   fn <entry> <name> <thunk 0|1>
//   call <caller-entry> <callee-entry>
import ghidra.program.model.address.AddressRange;
import ghidra.app.script.GhidraScript;
import ghidra.program.model.address.Address;
import ghidra.program.model.address.AddressIterator;
import ghidra.program.model.symbol.Reference;
import ghidra.program.model.symbol.ReferenceManager;
import ghidra.program.model.listing.Function;
import ghidra.program.model.listing.FunctionManager;
import ghidra.program.model.listing.Listing;
import java.io.PrintWriter;
import java.nio.file.Files;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.TreeSet;

public class CreateMfcFunctions extends GhidraScript {

    @Override
    protected void run() throws Exception {
        String[] args = getScriptArgs();
        if (args.length != 2) {
            throw new IllegalArgumentException("usage: <seeds.txt> <out.tsv>");
        }
        FunctionManager fm = currentProgram.getFunctionManager();
        Listing listing = currentProgram.getListing();

        List<String> seeds = new ArrayList<>();
        for (String line : Files.readAllLines(Paths.get(args[0]))) {
            String s = line.trim();
            if (!s.isEmpty()) {
                seeds.add(s);
            }
        }

        try (PrintWriter out = new PrintWriter(Paths.get(args[1]).toFile(), "UTF-8")) {
            for (String va : seeds) {
                Address addr = toAddr(Long.parseUnsignedLong(va.replaceFirst("^0x", ""), 16));
                String status;
                Function f = fm.getFunctionAt(addr);
                if (f != null) {
                    status = "existing";
                } else {
                    if (listing.getInstructionAt(addr) == null) {
                        disassemble(addr);
                        status = "disasm-created";
                    } else {
                        status = "created";
                    }
                    f = createFunction(addr, null);
                    if (f == null) {
                        // inside another function, or no code at all
                        f = fm.getFunctionContaining(addr);
                        status = "failed";
                    }
                }
                String entry = (f != null && f.getEntryPoint().equals(addr)) ? addr.toString() : "";
                out.println("seed\t" + va + "\t" + status + "\t" + entry);
            }

            // inventory, and the code-reference graph: an edge f -> g for every reference from an
            // instruction in f's body to the entry of g (calls, jumps, offsets of function pointers).
            // Indirect calls through a register are not resolved, so the graph is a lower bound.
            ReferenceManager rm = currentProgram.getReferenceManager();
            for (Function f : fm.getFunctions(true)) {
                String entry = f.getEntryPoint().toString();
                // 5th column: body size in bytes (P1.13: function size for the progress visual)
                // 6th column: body ranges "first-last,..." in hex, both ends included (P7.8)
                StringBuilder ranges = new StringBuilder();
                for (AddressRange r : f.getBody()) {
                    ranges.append(ranges.length() == 0 ? "" : ",").append(r.getMinAddress())
                            .append('-').append(r.getMaxAddress());
                }
                out.println("fn\t" + entry + "\t" + f.getName() + "\t" + (f.isThunk() ? 1 : 0) + "\t"
                        + f.getBody().getNumAddresses() + "\t" + ranges);
                Set<String> callees = new TreeSet<>();
                AddressIterator it = f.getBody().getAddresses(true);
                while (it.hasNext()) {
                    Address a = it.next();
                    for (Reference r : rm.getReferencesFrom(a)) {
                        Address t = r.getToAddress();
                        if (t.isMemoryAddress() && !t.equals(f.getEntryPoint())
                                && fm.getFunctionAt(t) != null) {
                            callees.add(t.toString());
                        }
                    }
                }
                for (String c : callees) {
                    out.println("call\t" + entry + "\t" + c);
                }
            }
        }
        println("wrote " + args[1] + " for " + seeds.size() + " seeds");
    }
}
