const INSTRUCTION_SET = Object.freeze(Object.fromEntries([
    ['NOP',0,'none'], ['LOAD',1,'value'], ['ADD',2,'value'],
    ['SUB',3,'value'], ['STORE',4,'address'], ['READ',5,'address'],
    ['MUL',6,'value'], ['DIV',7,'value'], ['JMP',8,'jump'],
    ['JZ',9,'jump'], ['JNZ',10,'jump'], ['CMP',11,'value'],
    ['AND',12,'value'], ['OR',13,'value'], ['XOR',14,'value'],
    ['HALT',15,'none'], ['NOT',16,'none'], ['INC',17,'none'], ['DEC',18,'none']
].map(([name,opcode,operand]) => [name,Object.freeze({opcode,operand})])));

const ADDRESS_MODES = Object.freeze({none:0, immediate:1, direct:2, indirect:3, jump:4});

function parseIntegerLiteral(text) {
    const match = String(text).trim().match(/^(-?)(0X[0-9A-F]+|0B[01]+|\d+)$/i);
    if (!match) throw new Error(`Invalid operand: ${text}`);
    const value = Number(match[2]) * (match[1] ? -1 : 1);
    if (!Number.isSafeInteger(value)) throw new Error('Operand is not a valid integer.');
    return value;
}

class ControlUnit {
    decode(instruction) {
        const parts = instruction.trim().toUpperCase().split(/\s+/);
        const operation = parts[0];
        if (!Object.prototype.hasOwnProperty.call(INSTRUCTION_SET, operation))
            throw new Error(`Unknown instruction: ${operation}`);
        const definition = INSTRUCTION_SET[operation];
        const type = definition.operand;
        let operand = null, mode = 'none';
        if (type === 'none') {
            if (parts.length !== 1) throw new Error(`${operation} does not require an operand.`);
        } else {
            if (parts.length !== 2) throw new Error(`${operation} requires exactly one operand.`);
            let token = parts[1];
            if (type === 'jump') {
                mode = 'jump';
            } else if (/^\[\[.+\]\]$/.test(token)) {
                mode = 'indirect'; token = token.slice(2,-2);
            } else if (/^\[.+\]$/.test(token)) {
                mode = 'direct'; token = token.slice(1,-1);
            } else if (token.startsWith('#')) {
                mode = 'immediate'; token = token.slice(1);
            } else {
                mode = type === 'address' ? 'direct' : 'immediate';
            }
            if (type === 'address' && mode === 'immediate')
                throw new Error(`${operation} requires a memory address.`);
            operand = parseIntegerLiteral(token);
            if (mode === 'immediate' && (operand < -128 || operand > 127))
                throw new Error('Operand must be between -128 and 127.');
            if (['direct','indirect'].includes(mode) && (operand < 0 || operand > 31))
                throw new Error('Memory address must be between 0 and 31.');
            if (mode === 'jump' && (operand < 0 || operand > 255))
                throw new Error('Jump address must be between 0 and 255.');
        }
        // 5 opcode bits, 3 addressing-mode bits, 8 operand bits.
        const word = (definition.opcode << 11) | (ADDRESS_MODES[mode] << 8) | ((operand ?? 0) & 255);
        return {operation, opcode: definition.opcode, operand, type, mode,
            instruction, word, binary: word.toString(2).padStart(16,'0'),
            hex: '0x' + word.toString(16).toUpperCase().padStart(4,'0')};
    }
    parseProgram(source) {
        const labels = new Map(), statements = [];
        source.split('\n').forEach((line,index) => {
            let code = line.split(';')[0].trim().toUpperCase();
            if (!code) return;
            const label = code.match(/^([A-Z_][A-Z0-9_]*):/);
            if (label) {
                if (labels.has(label[1])) throw new Error(`Line ${index+1}: Duplicate label: ${label[1]}`);
                labels.set(label[1],statements.length);
                code = code.slice(label[0].length).trim();
            }
            if (code) statements.push({code,line:index+1});
        });
        if (!statements.length) throw new Error('Program is empty.');
        if (statements.length > 256) throw new Error('Program cannot exceed 256 instructions.');
        return statements.map(({code,line}) => {
            try {
                const parts = code.split(/\s+/);
                if (['JMP','JZ','JNZ'].includes(parts[0]) && parts.length === 2 && /^[A-Z_][A-Z0-9_]*$/.test(parts[1])) {
                    if (!labels.has(parts[1])) throw new Error(`Undefined label: ${parts[1]}`);
                    parts[1] = String(labels.get(parts[1]));
                }
                const instruction = parts.join(' ');
                const d = this.decode(instruction);
                if (d.type === 'jump' && d.operand >= statements.length)
                    throw new Error(`Jump target ${d.operand} is outside program memory.`);
                return instruction;
            } catch (e) { throw new Error(`Line ${line}: ${e.message}`); }
        });
    }
}
