class Visualizer {
    constructor(cpu) { this.cpu=cpu; this.resetHistory(); }
    resetHistory() { this.previousRegisters=null; this.previousFlags=null; this.previousMemory=null; }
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
    render() {const s=this.cpu.getState();this.renderRegisters(s);this.renderFlags(s);this.renderPhase(s);this.renderInstructionMemory(s);this.renderDataMemory(s);}
}
