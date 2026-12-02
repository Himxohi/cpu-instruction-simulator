(() => {
let passed=0,failed=0;
const check=(name,fn)=>{try{if(!fn())throw Error('Unexpected result');passed++;console.log('PASS — '+name);}catch(e){failed++;console.error('FAIL — '+name,e.message);}};
function setup(src,seed={}){const c=new CPU();for(const [a,v] of Object.entries(seed))c.memory.setInitial(+a,v);c.loadProgram(src);return c;}
function trace(c,n){for(let i=0;i<n;i++)c.step();return buildBusTrace(c.getState(),c.controlUnit);}
check('Ready has no transfers',()=>trace(setup('HALT'),0).length===0);
check('FETCH register order and ROM buses',()=>{const t=trace(setup('LOAD 10\nHALT'),1);return t.map(e=>e.from+'>'+e.to).join(',')==='PC>MAR,MAR>ROM,CU>ROM,ROM>MDR,MDR>IR,PC>PC';});
check('Decode has no RAM bus',()=>trace(setup('LOAD 10\nHALT'),2).every(e=>e.bus==='internal'));
check('Immediate ALU transfer',()=>trace(setup('LOAD 10\nHALT'),3).some(e=>e.from==='ALU'&&e.to==='ACC'&&e.value==='10'));
check('Direct RAM read',()=>{const t=trace(setup('LOAD [10]\nHALT',{10:50}),3);return t.some(e=>e.from==='RAM'&&e.to==='MDR'&&e.value==='50');});
check('Indirect RAM reads in order',()=>{const t=trace(setup('LOAD [[10]]\nHALT',{10:20,20:75}),3);return t.filter(e=>e.bus==='address').map(e=>e.value).join(',')==='10,20'&&t.filter(e=>e.bus==='data').map(e=>e.value).join(',')==='20,75';});
check('STORE sends MDR to RAM',()=>{const t=trace(setup('LOAD 42\nSTORE [20]\nHALT'),6);return t.some(e=>e.from==='MDR'&&e.to==='RAM'&&e.value==='42');});
check('Indirect STORE pointer read before write',()=>{const t=trace(setup('LOAD 42\nSTORE [[5]]\nHALT',{5:20}),6);return t.filter(e=>e.bus==='control').map(e=>e.value).join(',')==='READ,WRITE';});
check('CMP updates flags without ACC transfer',()=>{const t=trace(setup('LOAD 10\nCMP 10\nHALT'),6);return t.some(e=>e.to==='FLAGS')&&!t.some(e=>e.to==='ACC');});
check('Taken jump updates PC',()=>trace(setup('JMP 2\nNOP\nHALT'),3).some(e=>e.to==='PC'&&e.value==='2'));
check('Not-taken jump reports condition',()=>trace(setup('LOAD 1\nJZ 3\nNOP\nHALT'),6).some(e=>e.rtl.includes('NOT TAKEN')));
check('HALT trace',()=>trace(setup('HALT'),3).some(e=>e.value==='HALT'));
check('Fault trace does not invent writeback',()=>{const t=trace(setup('LOAD 10\nDIV 0\nHALT'),6);return t.some(e=>e.value==='ERROR')&&!t.some(e=>e.to==='ACC');});
check('Invalid pointer preserves completed read',()=>{const t=trace(setup('LOAD [[10]]\nHALT',{10:-1}),3);return t.filter(e=>e.bus==='data').length===1&&t.some(e=>e.value==='ERROR');});
check('Trace does not mutate CPU or counters',()=>{const c=setup('LOAD [10]\nHALT',{10:50});trace(c,3);const before=JSON.stringify(c.getState());buildBusTrace(c.getState(),c.controlUnit);return before===JSON.stringify(c.getState());});
check('Reset clears trace',()=>{const c=setup('HALT');trace(c,3);c.reset();return trace(c,0).length===0;});
console.log(`STEP 7 — PASSED: ${passed}/16 | FAILED: ${failed}/16`);
})();
