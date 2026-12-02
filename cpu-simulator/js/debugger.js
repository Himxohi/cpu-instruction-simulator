/* Step 8: reversible phase snapshots, breakpoint policy and analytics. */
class CPUDebugger {
    constructor(cpu, limit=3001) { this.cpu=cpu; this.limit=limit; this.clear(); }
    clear() { this.history=[]; this.breakpoints=new Set(); this.stoppedAt=null; this.skipOnce=null; this.dropped=0; }
    snapshot() { return {...this.cpu.getState(), decodedInstruction:this.cpu.decodedInstruction?{...this.cpu.decodedInstruction}:null}; }
    step() {
        if(this.cpu.halted)return this.cpu.getState();
        const before=this.snapshot();
        const after=this.cpu.step();
        this.history.push({before,after});
        if(this.history.length>this.limit){this.history.shift();this.dropped++;}
        return after;
    }
    reverse() {
        const entry=this.history.pop(); if(!entry)return false;
        const s=entry.before,c=this.cpu,m=c.memory;
        for(const key of ['clockCycles','executedInstructions','phase','lastPhase','halted','error','currentAddress','branchCount','takenBranches','lastOperation','message','maxClockCycles'])c[key]=s[key];
        c.registers={...s.registers}; c.alu.flags={...s.flags};
        c.decodedInstruction=s.decodedInstruction?{...s.decodedInstruction}:null;
        c.lastBranch=s.lastBranch?{...s.lastBranch}:null;
        c.completedAddresses=new Set(s.completedAddresses);c.executionCounts={...s.executionCounts};
        m.data.set(s.memory.data);m.initialData.set(s.memory.initialData);m.instructions=[...s.memory.instructions];
        m.readCount=s.memory.readCount;m.writeCount=s.memory.writeCount;m.accesses=s.memory.accesses.map(a=>({...a}));
        c.status=c.clockCycles===0&&c.phase==='FETCH'?'READY':'PAUSED';
        this.stoppedAt=null;this.skipOnce=null;return true;
    }
    toggle(address) { if(!Number.isInteger(address)||address<0||address>=this.cpu.memory.instructions.length)throw new Error('Invalid breakpoint address.'); if(this.breakpoints.has(address))this.breakpoints.delete(address);else this.breakpoints.add(address); }
    prepareResume() {this.skipOnce=this.stoppedAt;this.stoppedAt=null;}
    shouldBreak() {const c=this.cpu;if(c.phase!=='FETCH')return false;const pc=c.registers.PC;if(this.skipOnce===pc){this.skipOnce=null;return false;}this.skipOnce=null;if(this.breakpoints.has(pc)){this.stoppedAt=pc;return true;}return false;}
    stats() {const s=this.cpu.getState();return {cycles:s.clockCycles,instructions:s.executedInstructions,cpi:s.executedInstructions?s.clockCycles/s.executedInstructions:null,branches:s.branchCount,taken:s.takenBranches,takenRate:s.branchCount?100*s.takenBranches/s.branchCount:null,reads:s.memory.readCount,writes:s.memory.writeCount};}
    rows() {return this.history.map(({before:b,after:a})=>({cycle:a.clockCycles,phase:a.lastPhase,address:a.currentAddress,instruction:a.registers.IR??'',pc:a.registers.PC,acc:a.registers.ACC,reads:a.memory.readCount,writes:a.memory.writeCount,completed:a.executedInstructions>b.executedInstructions,error:a.error??'',message:a.message}));}
    report() {return {format:'cpu-simulator-debug-v1',state:this.snapshot(),statistics:this.stats(),breakpoints:[...this.breakpoints],discardedPhases:this.dropped,timeline:this.rows()};}
    csv() {const keys=['cycle','phase','address','instruction','pc','acc','reads','writes','completed','error','message'];const quote=v=>'"'+String(v??'').replace(/"/g,'""')+'"';return [keys.join(','),...this.rows().map(r=>keys.map(k=>quote(r[k])).join(','))].join('\r\n');}
}
const CPU_EXAMPLES={
    'Arithmetic':'LOAD 10\nADD 5\nSUB 3\nSTORE 20\nHALT',
    'Countdown':'LOAD 5\nLOOP: DEC\nJNZ LOOP\nHALT',
    'Sum 1–5':'LOAD #5\nSTORE [0]\nLOAD #0\nSTORE [1]\nLOOP: LOAD [1]\nADD [0]\nSTORE [1]\nLOAD [0]\nDEC\nSTORE [0]\nJNZ LOOP\nLOAD [1]\nHALT',
    'Indirect addressing':'LOAD #20\nSTORE [10]\nLOAD #75\nSTORE [20]\nLOAD [[10]]\nHALT',
    'Overflow':'LOAD 127\nINC\nHALT',
    'Division error':'LOAD 10\nDIV 0\nHALT'
};
