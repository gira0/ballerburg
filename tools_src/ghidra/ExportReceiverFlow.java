// P1.4e. Export only the facts needed for x86 receiver tracking, after CreateMfcFunctions.
// Columns: function, PC, block start, mnemonic, operand 0, operand 1, written registers.
// Unsupported operands are unknown. Never turn [base+index*scale] into [base].
import ghidra.app.script.GhidraScript;
import ghidra.program.model.address.Address;
import ghidra.program.model.lang.Register;
import ghidra.program.model.listing.Function;
import ghidra.program.model.listing.Instruction;
import ghidra.program.model.listing.Listing;
import ghidra.program.model.scalar.Scalar;
import java.io.PrintWriter;
import java.nio.file.Paths;
import java.util.HashSet;
import java.util.Set;
import java.util.TreeSet;

public class ExportReceiverFlow extends GhidraScript {
    private String operand(Instruction ins, int i) {
        if (ins.getNumOperands() <= i) {
            return "-";
        }
        Register r = ins.getRegister(i);
        if (r != null) {
            return r.getBitLength() == 32 ? r.getName() : "?";
        }
        if (i == 0 && ins.getFlowType().isCall() && !ins.getFlowType().isComputed()) {
            Address[] target = ins.getFlows();
            return target.length == 1 ? "#" + target[0] : "?";
        }
        String text = ins.getDefaultOperandRepresentation(i);
        Object[] parts = ins.getOpObjects(i);
        if (!text.contains("[")) {
            if (parts.length == 1 && parts[0] instanceof Scalar) {
                return "#" + Long.toHexString(((Scalar) parts[0]).getUnsignedValue());
            }
            if (parts.length == 1 && parts[0] instanceof Address) {
                return "#" + parts[0];
            }
            return "?";
        }
        if (text.contains("*") || text.contains(":")) {
            return "@?";
        }
        Register base = null;
        Scalar disp = null;
        for (Object part : parts) {
            if (part instanceof Register && base == null) {
                base = (Register) part;
            } else if (part instanceof Scalar && disp == null) {
                disp = (Scalar) part;
            } else {
                return "@?";
            }
        }
        if (base == null || base.getBitLength() != 32) {
            return "@?";
        }
        return "@" + base.getName() + ":" + (disp == null ? 0 : disp.getSignedValue());
    }

    @Override
    protected void run() throws Exception {
        Listing listing = currentProgram.getListing();
        try (PrintWriter out = new PrintWriter(Paths.get(getScriptArgs()[0]).toFile(), "UTF-8")) {
            for (Function f : currentProgram.getFunctionManager().getFunctions(true)) {
                monitor.checkCancelled();
                Set<Address> leaders = new HashSet<>();
                leaders.add(f.getEntryPoint());
                for (Instruction ins : listing.getInstructions(f.getBody(), true)) {
                    if (ins.getFlowType().isJump()) {
                        for (Address dest : ins.getFlows()) {
                            leaders.add(dest);
                        }
                    }
                }
                Address next = null;
                for (Instruction ins : listing.getInstructions(f.getBody(), true)) {
                    Address pc = ins.getAddress();
                    boolean start = !pc.equals(next) || leaders.contains(pc);
                    next = ins.getFlowType().isJump() ? null : ins.getFallThrough();
                    Set<String> writes = new TreeSet<>();
                    for (Object obj : ins.getResultObjects()) {
                        if (obj instanceof Register) {
                            writes.add(((Register) obj).getBaseRegister().getName());
                        }
                    }
                    out.println(f.getEntryPoint() + "\t" + pc + "\t" + (start ? 1 : 0)
                            + "\t" + ins.getMnemonicString() + "\t" + operand(ins, 0)
                            + "\t" + operand(ins, 1) + "\t" + String.join(",", writes));
                }
            }
            if (out.checkError()) {
                throw new java.io.IOException("receiver flow export failed");
            }
        }
    }
}
