class ALU {
    constructor() { this.reset(); }
    reset() { this.flags = {zero:0,carry:0,sign:0,overflow:0}; }
    normalize(n) { return ((n+128)%256+256)%256-128; }
    updateFlags(result,raw,carry=0) {
        this.flags = {zero:+(result===0), carry:+Boolean(carry), sign:+(result<0), overflow:+(raw>127||raw< -128)};
    }
    execute(op,a,b=0) {
        let raw, carry=0;
        const ua=a&255, ub=b&255;
        switch(op) {
            case 'LOAD': raw=b; break;
            case 'ADD': raw=a+b; carry=ua+ub>255; break;
            case 'SUB': case 'CMP': raw=a-b; carry=ua<ub; break;
            case 'MUL': raw=a*b; carry=ua*ub>255; break;
            case 'DIV': if(b===0) throw new Error('Division by zero.'); raw=Math.trunc(a/b); break;
            case 'INC': raw=a+1; carry=ua===255; break;
            case 'DEC': raw=a-1; carry=ua===0; break;
            case 'AND': raw=this.normalize(ua&ub); break;
            case 'OR': raw=this.normalize(ua|ub); break;
            case 'XOR': raw=this.normalize(ua^ub); break;
            case 'NOT': raw=this.normalize((~ua)&255); break;
            default: throw new Error(`Unsupported ALU operation: ${op}`);
        }
        const result=this.normalize(raw);
        this.updateFlags(result,raw,carry);
        return result;
    }
}

class CPU {
    constructor(memory=new Memory(32)) {
        this.memory=memory; this.alu=new ALU(); this.controlUnit=new ControlUnit();
        this.maxClockCycles=3000; this.reset();
    }
    reset() {
        this.registers={PC:0,IR:null,MAR:0,MDR:0,ACC:0};
        this.alu.reset(); this.memory.reset();
        this.clockCycles=0; this.executedInstructions=0; this.phase='FETCH';
        this.lastPhase=null; this.status='READY'; this.halted=false; this.error=null;
        this.decodedInstruction=null; this.currentAddress=null;
        this.completedAddresses=new Set(); this.executionCounts={};
        this.branchCount=0; this.takenBranches=0; this.lastBranch=null;
        this.lastOperation='Waiting for operation'; this.message='CPU initialized successfully.';
    }
    loadProgram(source) {
        const instructions=this.controlUnit.parseProgram(source);
        this.memory.loadProgram(instructions); this.reset();
        this.message=`${instructions.length} instructions loaded.`;
        return instructions.length;
    }
    fetch() {
        const address=this.registers.PC;
        this.currentAddress=address;
        this.registers.MAR=address;
        this.registers.MDR=this.memory.fetchInstruction(address);
        this.registers.IR=this.registers.MDR;
        this.registers.PC++;
        this.phase='DECODE';
        this.message=`FETCH: Memory[${address}] → MDR → IR. PC incremented to ${this.registers.PC}.`;
    }
    decode() {
        const d=this.decodedInstruction=this.controlUnit.decode(this.registers.IR);
        this.phase='EXECUTE';
        this.message=`DECODE: Opcode=${d.opcode}, Operation=${d.operation}, Operand=${d.operand??'None'}, Mode=${d.mode.toUpperCase()}, Word=${d.hex} (${d.binary}).`;
    }
    readData(address) {
        this.registers.MAR=address;
        const value=this.memory.read(address);
        this.registers.MDR=value;
        return value;
    }
    resolveAddress(d) {
        const address=d.mode==='indirect'?this.readData(d.operand):d.operand;
        this.memory.validateAddress(address);
        return address;
    }
    resolveValue(d) {
        return d.mode==='immediate'?d.operand:this.readData(this.resolveAddress(d));
    }
    validateJump(address) {
        if (!Number.isInteger(address)||address<0||address>=this.memory.instructions.length)
            throw new Error(`Invalid jump destination: ${address}`);
    }
    executeBranch(operation,target) {
        this.validateJump(target);
        const previousPC=this.registers.PC;
        const taken=operation==='JMP'||(operation==='JZ'?this.alu.flags.zero===1:this.alu.flags.zero===0);
        this.branchCount++;
        if(taken){this.registers.PC=target;this.takenBranches++;}
        this.lastBranch={operation,from:this.currentAddress,target,taken,previousPC,nextPC:this.registers.PC};
        this.lastOperation=taken?`${operation}: TAKEN | PC ← ${target}`:`${operation}: NOT TAKEN | PC remains ${this.registers.PC}`;
    }
    execute() {
        const d=this.decodedInstruction, op=d.operation, a=this.registers.ACC;
        this.lastBranch=null;
        switch(op) {
            case 'LOAD': case 'READ': {
                const b=this.resolveValue(d);
                this.registers.ACC=this.alu.execute('LOAD',0,b);
                this.lastOperation=d.mode==='immediate'?`ACC ← ${b}`:`ACC ← RAM[${this.registers.MAR}] = ${b}`;
                break;
            }
            case 'ADD': case 'SUB': case 'MUL': case 'DIV': case 'AND': case 'OR': case 'XOR': {
                const b=this.resolveValue(d);
                this.registers.ACC=this.alu.execute(op,a,b);
                const symbol={ADD:'+',SUB:'−',MUL:'×',DIV:'÷',AND:'AND',OR:'OR',XOR:'XOR'}[op];
                this.lastOperation=`${a} ${symbol} ${b} = ${this.registers.ACC}`; break;
            }
            case 'CMP': {
                const b=this.resolveValue(d); this.alu.execute(op,a,b);
                this.lastOperation=`CMP ${a}, ${b} | Z=${this.alu.flags.zero}, S=${this.alu.flags.sign} | ACC unchanged`; break;
            }
            case 'INC': case 'DEC': case 'NOT':
                this.registers.ACC=this.alu.execute(op,a);
                this.lastOperation=`${op} ${a} → ${this.registers.ACC}`; break;
            case 'STORE': {
                const address=this.resolveAddress(d);
                this.registers.MAR=address; this.registers.MDR=a;
                this.memory.write(address,a); this.lastOperation=`RAM[${address}] ← ${a}`; break;
            }
            case 'JMP': case 'JZ': case 'JNZ': this.executeBranch(op,d.operand); break;
            case 'NOP': this.lastOperation='No operation'; break;
            case 'HALT': this.halted=true;this.status='HALTED';this.lastOperation='Program completed';break;
            default: throw new Error(`Invalid operation: ${op}`);
        }
        this.completedAddresses.add(this.currentAddress);
        this.executionCounts[this.currentAddress]=(this.executionCounts[this.currentAddress]||0)+1;
        this.executedInstructions++;
        this.message=`EXECUTE: ${op} | ${this.lastOperation}`;
        if(this.memory.accesses.length) this.message+=' | '+this.memory.accesses.map(x=>`RAM[${x.address}] ${x.type} ${x.value}`).join('; ');
        this.decodedInstruction=null;
        this.phase=this.halted?'HALTED':'FETCH';
    }
    checkExecutionLimit() {
        if(this.clockCycles>=this.maxClockCycles) throw new Error(`Execution limit reached: ${this.maxClockCycles} cycles. Possible infinite loop.`);
    }
    step() {
        if(this.halted) return this.getState();
        const phase=this.phase;
        this.memory.accesses=[];
        try {
            this.checkExecutionLimit(); this.status='RUNNING';
            if(phase==='FETCH') this.fetch(); else if(phase==='DECODE') this.decode(); else if(phase==='EXECUTE') this.execute(); else throw new Error('Unknown CPU phase.');
            this.clockCycles++; this.lastPhase=phase;
            if(!this.halted) this.status='PAUSED';
        } catch(e) {
            this.status='ERROR'; this.error=e.message; this.halted=true;
            this.lastPhase=phase; this.phase='ERROR'; this.message=`CPU ERROR: ${e.message}`;
        }
        return this.getState();
    }
    getState() {
        return {registers:{...this.registers},flags:{...this.alu.flags},clockCycles:this.clockCycles,
            maxClockCycles:this.maxClockCycles,executedInstructions:this.executedInstructions,phase:this.phase,
            lastPhase:this.lastPhase,status:this.status,halted:this.halted,error:this.error,currentAddress:this.currentAddress,
            completedAddresses:[...this.completedAddresses],executionCounts:{...this.executionCounts},branchCount:this.branchCount,
            takenBranches:this.takenBranches,lastBranch:this.lastBranch?{...this.lastBranch}:null,
            lastOperation:this.lastOperation,message:this.message,memory:this.memory.getState()};
    }
}
