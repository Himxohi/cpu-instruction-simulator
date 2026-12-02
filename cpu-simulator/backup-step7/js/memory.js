class Memory {
    constructor(size = 32) {
        this.size = size;
        this.data = new Int8Array(size);
        this.initialData = new Int8Array(size);
        this.instructions = [];
        this.reset();
    }
    validateAddress(address) {
        if (!Number.isInteger(address) || address < 0 || address >= this.size)
            throw new Error(`Invalid memory address: ${address}`);
    }
    validateValue(value) {
        if (!Number.isInteger(value) || value < -128 || value > 127)
            throw new Error('Memory requires an 8-bit signed integer.');
    }
    read(address) {
        this.validateAddress(address);
        const value = this.data[address];
        this.readCount++;
        this.accesses.push({type: 'read', address, value});
        return value;
    }
    write(address, value) {
        this.validateAddress(address);
        this.validateValue(value);
        this.data[address] = value;
        this.writeCount++;
        this.accesses.push({type: 'write', address, value});
        return value;
    }
    setInitial(address, value) {
        this.validateAddress(address);
        this.validateValue(value);
        this.initialData[address] = value;
        this.data[address] = value;
    }
    clearInitial() {
        this.initialData.fill(0);
        this.reset();
    }
    loadProgram(instructions) {
        if (!Array.isArray(instructions) || !instructions.length)
            throw new Error('Cannot load an empty program.');
        this.instructions = [...instructions];
    }
    fetchInstruction(address) {
        if (!Number.isInteger(address) || address < 0 || address >= this.instructions.length)
            throw new Error(`Invalid instruction address: ${address}`);
        return this.instructions[address];
    }
    reset() {
        this.data.set(this.initialData);
        this.readCount = 0;
        this.writeCount = 0;
        this.accesses = [];
    }
    getState() {
        return {size: this.size, data: Array.from(this.data),
            initialData: Array.from(this.initialData), instructions: [...this.instructions],
            readCount: this.readCount, writeCount: this.writeCount,
            accesses: this.accesses.map(a => ({...a}))};
    }
}
