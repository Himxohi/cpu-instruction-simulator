/* Step 7: read-only educational trace of completed CPU phases. */
function buildBusTrace(s, cu) {
    const r=s.registers, events=[];
    const add=(bus,from,to,value,rtl)=>events.push({bus,from,to,value:String(value),rtl});
    const d=r.IR?cu.decode(r.IR):null;
    if(s.error) {
        // Only actual completed RAM accesses are shown on a fault.
        for(const a of s.memory.accesses) memoryAccess(a);
        add('internal','CU','CU','ERROR',s.error);
        return events;
    }
    function memoryAccess(a) {
        add('address','MAR','RAM',a.address,`MAR ← ${a.address}`);
        add('control','CU','RAM',a.type.toUpperCase(),`RAM ${a.type.toUpperCase()}`);
        if(a.type==='read') add('data','RAM','MDR',a.value,`MDR ← RAM[${a.address}] = ${a.value}`);
        else {
            add('internal','ACC','MDR',a.value,`MDR ← ACC = ${a.value}`);
            add('data','MDR','RAM',a.value,`RAM[${a.address}] ← MDR`);
        }
    }
    switch(s.lastPhase) {
        case 'FETCH':
            add('internal','PC','MAR',s.currentAddress,`MAR ← PC = ${s.currentAddress}`);
            add('address','MAR','ROM',r.MAR,`ROM address ← MAR = ${r.MAR}`);
            add('control','CU','ROM','READ','ROM READ asserted');
            add('data','ROM','MDR',r.MDR,`MDR ← ROM[${r.MAR}]`);
            add('internal','MDR','IR',r.IR,'IR ← MDR');
            add('internal','PC','PC',r.PC,`PC ← PC + 1 = ${r.PC}`);
            break;
        case 'DECODE':
            if(d) {
                add('internal','IR','CU',d.operation,`CU ← decode(IR): ${d.operation}`);
                add('internal','CU','CU',d.mode,`Opcode ${d.opcode}; mode ${d.mode}; operand ${d.operand??'none'}`);
            }
            break;
        case 'EXECUTE':
            if(!d) break;
            for(const a of s.memory.accesses) memoryAccess(a);
            if(d.operation==='HALT') add('internal','CU','CU','HALT','Stop execution');
            else if(d.operation==='NOP') add('internal','CU','CU','NOP','No register or RAM change');
            else if(s.lastBranch) add('internal','CU','PC',s.lastBranch.nextPC,s.lastOperation);
            else if(d.operation!=='STORE') {
                if(d.mode==='immediate') add('internal','IR','ALU',d.operand,`Immediate operand ← ${d.operand}`);
                else if(d.mode==='direct'||d.mode==='indirect') add('internal','MDR','ALU',r.MDR,`Operand ← MDR = ${r.MDR}`);
                if(!['LOAD','READ'].includes(d.operation)) add('internal','ACC','ALU',d.operation,'ALU uses accumulator input');
                add('internal','ALU',d.operation==='CMP'?'FLAGS':'ACC',d.operation==='CMP'?`Z=${s.flags.zero}`:r.ACC,s.lastOperation);
                if(d.operation!=='CMP') add('internal','ALU','FLAGS',`Z=${s.flags.zero}`,`Flags ← Z${s.flags.zero} C${s.flags.carry} S${s.flags.sign} V${s.flags.overflow}`);
            }
            break;
    }
    return events;
}

class BusVisualizer {
    constructor(cpu) {this.cpu=cpu;this.key=null;this.panel=null;}
    reset() {this.key=null; if(this.panel) this.panel.querySelector('.bus-packets').replaceChildren();}
    mount() {
        const host=document.querySelector('.architecture-panel');
        if(!host)return false;
        if(this.panel?.isConnected)return true;
        if(!document.getElementById('step7-bus-style')) {
            const style=document.createElement('style'); style.id='step7-bus-style';
            style.textContent=`.bus7{margin-top:22px;background:var(--surface,#0b1220);border:1px solid var(--border,#263244);border-radius:10px;padding:16px;min-width:0}.bus7 h3{font-size:15px}.bus7-head{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:12px}.bus7-status{color:#34d399;font:12px monospace}.bus7 svg{width:100%;height:auto;display:block;max-height:380px}.bus7 .bus-node{fill:#111827;stroke:#475569;stroke-width:1.2}.bus7 .bus-node.hot{stroke:#34d399;stroke-width:2}.bus7 svg text{fill:#e2e8f0;font:12px monospace;text-anchor:middle}.bus7 svg .small{fill:#94a3b8;font-size:10px}.bus7 .rail{stroke-width:2;opacity:.35;stroke-dasharray:6 5}.bus7 .rail.hot{opacity:1;stroke-width:3}.bus7-meta{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0;color:#94a3b8;font:12px monospace}.bus7-meta span{border:1px solid var(--border,#263244);border-radius:5px;padding:5px 8px;overflow-wrap:anywhere}.bus7-rtl{padding:10px 12px;background:#050810;border-radius:7px;color:#cbd5e1;font:12px/1.7 monospace;max-height:230px;overflow:auto}.bus7-rtl div{overflow-wrap:anywhere}.bus7-note{font-size:11px;color:#94a3b8;margin-top:8px}.bus7-flow{color:#93c5fd;font:12px/1.6 monospace;overflow-wrap:anywhere;margin:8px 0}.bus7-replay{padding:5px 10px}.bus7-replay:disabled{opacity:.45}@media(prefers-reduced-motion:reduce){.bus7 .bus-packets{display:none}}`;
            document.head.append(style);
        }
        const panel=document.createElement('section');panel.className='bus7';panel.setAttribute('aria-label','Live CPU data flow');
        panel.innerHTML=`<div class="bus7-head"><h3>Live CPU Data Flow</h3><span class="bus7-status"></span><button type="button" class="btn btn-small bus7-replay">Replay transfers</button></div>
        <svg viewBox="0 0 760 330" role="img" aria-label="CPU register transfers and memory buses">
        <rect x="10" y="10" width="740" height="144" rx="10" fill="none" stroke="#475569" stroke-dasharray="5 4"/>
        <text x="380" y="25" class="small">CENTRAL PROCESSING UNIT</text>
        <g class="bus-nodes"></g>
        <g class="bus-rails"><path data-bus="address" class="rail" d="M35 175 H725" stroke="#60a5fa"/><path data-bus="data" class="rail" d="M35 208 H725" stroke="#34d399"/><path data-bus="control" class="rail" d="M35 241 H725" stroke="#fbbf24"/></g>
        <g><text x="118" y="168" class="small" style="fill:#60a5fa">ADDRESS BUS</text><text x="380" y="201" class="small" style="fill:#34d399">DATA BUS</text><text x="642" y="234" class="small" style="fill:#fbbf24">CONTROL BUS</text></g>
        <g class="bus-packets"></g></svg>
        <div class="bus7-meta"><span class="bus7-word"></span><span class="bus7-reads"></span><span class="bus7-writes"></span></div>
        <div class="bus7-flow"></div><div class="bus7-rtl" role="list" aria-label="Micro-operation trace"></div><p class="bus7-note">Illustrative transfers within the last CPU phase; not additional clock cycles. Replay does not execute instructions.</p>`;
        host.append(panel);this.panel=panel;
        const svg=panel.querySelector('svg'), ns='http://www.w3.org/2000/svg';
        this.nodes={PC:[80,55],MAR:[230,55],MDR:[380,55],IR:[530,55],ACC:[680,55],CU:[180,119],ALU:[380,119],FLAGS:[580,119],ROM:[190,294],RAM:[570,294]};
        for(const [name,[x,y]] of Object.entries(this.nodes)) {
            const g=document.createElementNS(ns,'g'), rect=document.createElementNS(ns,'rect'), text=document.createElementNS(ns,'text'), value=document.createElementNS(ns,'text');
            rect.setAttribute('x',x-65);rect.setAttribute('y',y-20);rect.setAttribute('width',130);rect.setAttribute('height',40);rect.setAttribute('rx',5);rect.setAttribute('class','bus-node');rect.dataset.node=name;
            text.setAttribute('x',x);text.setAttribute('y',y-3);text.textContent=name==='ROM'?'INSTRUCTION ROM':name==='RAM'?'DATA RAM':name;
            value.setAttribute('x',x);value.setAttribute('y',y+13);value.setAttribute('class','small');value.dataset.value=name;
            g.append(rect,text,value);svg.querySelector('.bus-nodes').append(g);
        }
        panel.querySelector('.bus7-replay').addEventListener('click',()=>this.draw(this.events||[]));
        return true;
    }
    draw(events) {
        const layer=this.panel.querySelector('.bus-packets');layer.replaceChildren();
        const colors={internal:'#a78bfa',address:'#60a5fa',data:'#34d399',control:'#fbbf24'};
        this.panel.querySelectorAll('.rail').forEach(el=>el.classList.toggle('hot',events.some(e=>e.bus===el.dataset.bus)));
        this.panel.querySelectorAll('.bus-node').forEach(el=>el.classList.toggle('hot',events.some(e=>e.from===el.dataset.node||e.to===el.dataset.node)));
        if(!events.length||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
        const ns='http://www.w3.org/2000/svg';
        const budget=Math.min(850,Math.max(160,(window.cpuController?.getDelay()||900)*.9));
        const duration=budget/events.length;
        events.forEach((e,i)=>{
            const [x,y]=this.nodes[e.from], [u,v]=this.nodes[e.to];
            const rail={address:175,data:208,control:241}[e.bus];
            const path=e.from===e.to?`M${x} ${y} l25 -15 l-25 15`:rail?`M${x} ${y} V${rail} H${u} V${v}`:`M${x} ${y} L${u} ${v}`;
            const packet=document.createElementNS(ns,'circle');packet.setAttribute('r','5');packet.setAttribute('fill',colors[e.bus]);packet.setAttribute('opacity','0');
            const motion=document.createElementNS(ns,'animateMotion');motion.setAttribute('path',path);motion.setAttribute('dur',`${duration}ms`);motion.setAttribute('begin','indefinite');motion.setAttribute('fill','remove');
            const opacity=document.createElementNS(ns,'animate');opacity.setAttribute('attributeName','opacity');opacity.setAttribute('values','1;1;0');opacity.setAttribute('keyTimes','0;0.8;1');opacity.setAttribute('dur',`${duration}ms`);opacity.setAttribute('begin','indefinite');opacity.setAttribute('fill','remove');
            packet.append(motion,opacity);layer.append(packet);
            if(typeof motion.beginElementAt==='function'){motion.beginElementAt(i*duration/1000);opacity.beginElementAt(i*duration/1000);}
        });
    }
    render(s) {
        if(!this.mount())return;
        const q=sel=>this.panel.querySelector(sel), r=s.registers;
        const d=r.IR?this.cpu.controlUnit.decode(r.IR):null;
        q('.bus7-status').textContent=`${s.status} · ${s.lastPhase||'READY'} · next ${s.phase}`;
        q('.bus7-word').textContent=d?`${d.hex} · ${d.binary} · ${d.mode}`:'Machine word: —';
        q('.bus7-reads').textContent=`RAM reads: ${s.memory.readCount}`;q('.bus7-writes').textContent=`RAM writes: ${s.memory.writeCount}`;
        const values={...r,CU:d?d.operation:'—',ALU:s.lastPhase==='EXECUTE'?String(r.ACC):'—',FLAGS:`Z${s.flags.zero} C${s.flags.carry} S${s.flags.sign} V${s.flags.overflow}`,ROM:s.currentAddress===null?'—':`Address ${s.currentAddress}`,RAM:s.memory.accesses.length?`Address ${s.memory.accesses.at(-1).address}`:'32 × 8-bit'};
        for(const [k,v] of Object.entries(values))q(`[data-value="${k}"]`).textContent=String(v??'—').slice(0,20);
        const key=JSON.stringify([s.clockCycles,s.lastPhase,s.error,s.currentAddress,r.IR]);
        if(key===this.key)return;this.key=key;
        this.events=buildBusTrace(s,this.cpu.controlUnit);
        const trace=q('.bus7-rtl');trace.replaceChildren();
        if(!this.events.length)trace.textContent='Ready. Run or Step to visualize transfers.';
        this.events.forEach((e,i)=>{const line=document.createElement('div');line.setAttribute('role','listitem');line.textContent=`T${i+1} · ${e.bus.toUpperCase()} · ${e.rtl}`;trace.append(line);});
        q('.bus7-flow').textContent=this.events.map(e=>`${e.from} → ${e.to}`).join('  |  ')||'No active transfers';
        q('.bus7-replay').disabled=!this.events.length;this.draw(this.events);
    }
}

class Visualizer {
    constructor(cpu) { this.cpu=cpu; this.bus=new BusVisualizer(cpu); this.resetHistory(); }
    resetHistory() { this.previousRegisters=null; this.previousFlags=null; this.previousMemory=null; this.bus.reset(); }
    setText(id,value) { const el=document.getElementById(id); if(el) el.textContent=value; }
    formatAddress(n) { return String(n).padStart(3,'0'); }
    animate(el,cls) { if(!el)return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
    describeByte(n) { return `Decimal: ${n} | Binary: ${(n&255).toString(2).padStart(8,'0')} | Hex: 0x${(n&255).toString(16).toUpperCase().padStart(2,'0')}`; }
    renderRegisters(s) {
        for(const [name,value] of Object.entries(s.registers)) {
            const id='reg-'+name.toLowerCase(), el=document.getElementById(id);
            this.setText(id,['PC','MAR'].includes(name)?this.formatAddress(value):value??'—');
            if(name==='ACC'||(name==='MDR'&&typeof value==='number')) el.title=this.describeByte(value);
            else if(['IR','MDR'].includes(name)&&typeof value==='string') { const d=this.cpu.controlUnit.decode(value); el.title=`${d.mode} | ${d.binary} | ${d.hex}`; }
            else el.title='';
            if(this.previousRegisters&&this.previousRegisters[name]!==value) this.animate(el.closest('.register'),'register-flash');
        }
        this.setText('stat-pc',this.formatAddress(s.registers.PC)); this.setText('stat-acc',s.registers.ACC);
        this.setText('clock-cycles',s.clockCycles); this.setText('cpu-status',s.status); this.setText('alu-operation',s.lastOperation);
        const status=document.getElementById('cpu-status'); status.classList.remove('green');
        status.style.color=({READY:'#34d399',RUNNING:'#34d399',PAUSED:'#fbbf24',HALTED:'#60a5fa',ERROR:'#f87171'})[s.status]||'#94a3b8';
        this.previousRegisters={...s.registers};
    }
    renderFlags(s) {
        for(const [name,value] of Object.entries(s.flags)) {
            const el=document.getElementById('flag-'+name); if(!el)continue;
            el.textContent=value; el.style.color=value?'#34d399':'#94a3b8';
            if(this.previousFlags&&this.previousFlags[name]!==value) this.animate(el.closest('.flag'),'flag-flash');
        }
        this.previousFlags={...s.flags};
    }
    renderPhase(s) {
        document.querySelectorAll('.cycle-stage').forEach(el=>el.classList.remove('active','stage-pulse'));
        const cu=document.getElementById('control-unit'), alu=document.getElementById('alu');
        cu.classList.remove('component-active'); alu.classList.remove('component-active');
        const phase=s.lastPhase||s.phase, active=document.getElementById(phase.toLowerCase()+'-stage');
        if(active){active.classList.add('active');if(!s.halted&&s.lastPhase)this.animate(active,'stage-pulse');}
        if(s.halted)return;
        const op=(s.registers.IR||'').split(' ')[0];
        if(phase==='DECODE'||(phase==='EXECUTE'&&['JMP','JZ','JNZ','STORE'].includes(op)))cu.classList.add('component-active');
        if(phase==='EXECUTE'&&['LOAD','READ','ADD','SUB','MUL','DIV','CMP','AND','OR','XOR','NOT','INC','DEC'].includes(op))alu.classList.add('component-active');
    }
    renderInstructionMemory(s) {
        const table=document.getElementById('instruction-memory'), container=table.closest('.table-container');
        const scroll=container?container.scrollTop:0; table.replaceChildren(); let activeRow=null;
        s.memory.instructions.forEach((instruction,index)=>{
            const row=document.createElement('tr'), count=s.executionCounts[index]||0;
            let status='Pending';
            if(s.error&&index===s.currentAddress){status='Error';row.classList.add('instruction-error');}
            else if(!s.halted&&index===s.currentAddress&&['DECODE','EXECUTE'].includes(s.phase)){status=count?`Processing (${count} done)`:'Processing';row.classList.add('current-instruction');activeRow=row;}
            else if(!s.halted&&index===s.registers.PC&&s.phase==='FETCH'){status=count?`Next (${count} done)`:'Next';row.classList.add('current-instruction');activeRow=row;}
            else if(count){status=count===1?'Completed':`Completed ×${count}`;row.classList.add('instruction-completed');}
            const d=this.cpu.controlUnit.decode(instruction);
            row.title=`Mode: ${d.mode} | Machine word: ${d.binary} | ${d.hex}`;
            for(const value of [this.formatAddress(index),instruction,status]){const td=document.createElement('td');td.textContent=value;row.append(td);}
            table.append(row);
        });
        if(container){container.scrollTop=scroll;if(activeRow&&s.status==='RUNNING'){const a=activeRow.getBoundingClientRect(),b=container.getBoundingClientRect();if(a.bottom>b.bottom)container.scrollTop+=a.bottom-b.bottom;else if(a.top<b.top)container.scrollTop-=b.top-a.top;}}
    }
    editMemory(address) {
        if(this.cpu.status!=='READY'||this.cpu.clockCycles!==0||window.cpuController?.isRunning())return;
        const old=this.cpu.memory.data[address];
        const input=window.prompt(`Initial RAM[${address}] value (-128 to 127). Decimal, 0x hex or 0b binary:`,String(old));
        if(input===null)return;
        try {this.cpu.memory.setInitial(address,parseIntegerLiteral(input));this.render();}
        catch(e){window.alert(e.message);}
    }
    renderDataMemory(s) {
        const container=document.getElementById('data-memory');container.replaceChildren();
        const editable=s.status==='READY'&&s.clockCycles===0;
        container.title=`Data reads: ${s.memory.readCount} | Data writes: ${s.memory.writeCount}. Reset restores initial RAM.`;
        s.memory.data.forEach((value,address)=>{
            const cell=document.createElement('div');cell.className='memory-cell';cell.id=`memory-${address}`;
            const label=document.createElement('span');label.textContent='0x'+address.toString(16).toUpperCase().padStart(2,'0');
            const data=document.createElement('strong');data.textContent=String(value);
            cell.title=this.describeByte(value)+` | Initial: ${s.memory.initialData[address]} | Reads: ${s.memory.readCount} | Writes: ${s.memory.writeCount}`+(editable?' | Double-click or press Enter to edit':' | Reset before editing');
            if(editable){cell.tabIndex=0;cell.style.cursor='pointer';cell.setAttribute('aria-label',`Edit RAM address ${address}, value ${value}`);cell.addEventListener('dblclick',()=>this.editMemory(address));cell.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();this.editMemory(address);}});}
            if(this.previousMemory&&this.previousMemory[address]!==value)cell.classList.add('memory-changed');
            if(s.memory.accesses.some(a=>a.address===address))cell.classList.add('memory-access');
            cell.append(label,data);container.append(cell);
        });
        this.previousMemory=[...s.memory.data];
    }
    render() {const s=this.cpu.getState();this.renderRegisters(s);this.renderFlags(s);this.renderPhase(s);this.renderInstructionMemory(s);this.renderDataMemory(s);this.bus.render(s);}
}
