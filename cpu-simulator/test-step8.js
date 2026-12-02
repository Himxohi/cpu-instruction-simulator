(()=>{
let pass=0,fail=0;function test(name,fn){try{if(!fn())throw Error('Assertion failed');pass++;console.log('PASS — '+name);}catch(e){fail++;console.error('FAIL — '+name,e.message);}}
const c=new CPU(new Memory(32)),d=new CPUDebugger(c);function load(s){c.loadProgram(s);d.clear();}function run(){for(let i=0;i<=c.maxClockCycles&&!c.halted;i++)d.step();}
test('Snapshot before fetch',()=>{load('LOAD 10\nHALT');d.step();return d.reverse()&&c.registers.PC===0&&c.phase==='FETCH'&&c.clockCycles===0;});
test('Restore decoded instruction',()=>{d.step();d.step();d.step();return d.reverse()&&c.phase==='EXECUTE'&&c.decodedInstruction.operation==='LOAD'&&c.registers.ACC===0;});
test('Re-execute restored phase',()=>{d.step();return c.registers.ACC===10&&c.clockCycles===3;});
test('Reverse RAM write and counters',()=>{load('LOAD 50\nSTORE 10\nHALT');for(let i=0;i<6;i++)d.step();return c.memory.data[10]===50&&d.reverse()&&c.memory.data[10]===0&&c.memory.writeCount===0&&c.phase==='EXECUTE';});
test('Reverse indirect read',()=>{load('LOAD [[10]]\nHALT');c.memory.setInitial(10,20);c.memory.setInitial(20,75);for(let i=0;i<3;i++)d.step();return c.registers.ACC===75&&d.reverse()&&c.memory.readCount===0&&c.memory.accesses.length===0;});
test('Reverse HALT',()=>{load('HALT');run();return d.reverse()&&!c.halted&&c.phase==='EXECUTE'&&c.executedInstructions===0;});
test('Reverse error',()=>{load('LOAD 10\nDIV 0\nHALT');run();return c.status==='ERROR'&&d.reverse()&&!c.error&&!c.halted&&c.phase==='EXECUTE';});
test('Reverse branch statistics',()=>{load('JMP 0');for(let i=0;i<3;i++)d.step();return c.branchCount===1&&d.reverse()&&c.branchCount===0&&c.takenBranches===0&&c.registers.PC===1;});
test('Breakpoint before fetch',()=>{load('NOP\nHALT');d.toggle(0);return d.shouldBreak()&&c.clockCycles===0;});
test('Resume skips breakpoint once',()=>{d.prepareResume();return !d.shouldBreak()&&d.shouldBreak();});
test('Breakpoint ignored during decode',()=>{d.step();return !d.shouldBreak();});
test('Invalid breakpoint rejected',()=>{try{d.toggle(99);return false;}catch{return true;}});
test('Loop revisits breakpoint',()=>{load('JMP 0');d.toggle(0);if(!d.shouldBreak())return false;d.prepareResume();if(d.shouldBreak())return false;for(let i=0;i<3;i++)d.step();return d.shouldBreak();});
test('Analytics and history',()=>{load(CPU_EXAMPLES.Countdown);run();const s=d.stats();return s.cycles===36&&s.instructions===12&&s.cpi===3&&s.taken===4&&s.takenRate===80&&d.rows().filter(r=>r.completed).length===12;});
test('JSON and CSV export',()=>{const report=JSON.parse(JSON.stringify(d.report()));return report.timeline.length===36&&d.csv().split('\r\n').length===37&&report.state.registers.ACC===0;});
test('Reverse removes latest history',()=>{const n=d.rows().length;return d.reverse()&&d.rows().length===n-1;});
test('History capacity',()=>{load('JMP 0');const small=new CPUDebugger(c,2);for(let i=0;i<3;i++)small.step();return small.history.length===2&&small.dropped===1;});
test('Examples parse and sum works',()=>{for(const source of Object.values(CPU_EXAMPLES))c.controlUnit.parseProgram(source);load(CPU_EXAMPLES['Sum 1–5']);run();return c.registers.ACC===15&&c.clockCycles===123;});
console.log(`STEP 8 — PASSED: ${pass}/18 | FAILED: ${fail}/18`);if(fail&&typeof process!=='undefined')process.exitCode=1;
})();
