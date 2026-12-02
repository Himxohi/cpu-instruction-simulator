
/* =========================================
   ADVANCED ARITHMETIC LOGIC UNIT
   8-BIT SIGNED PROCESSOR
========================================= */

class ALU {

    constructor() {

        this.reset();

    }


    reset() {

        this.flags = {

            zero: 0,
            carry: 0,
            sign: 0,
            overflow: 0

        };

    }


    /* Convert a value into signed 8-bit form */

    normalize(value) {

        return ((value + 128) % 256 + 256) % 256 - 128;

    }


    /* Update status register */

    updateFlags(result, rawResult, carry = 0) {

        this.flags.zero = result === 0 ? 1 : 0;

        this.flags.sign = result < 0 ? 1 : 0;

        this.flags.carry = carry ? 1 : 0;

        this.flags.overflow =
            rawResult > 127 || rawResult < -128
                ? 1
                : 0;

    }


    /* Execute arithmetic or logical operation */

    execute(operation, a, b = 0) {

        let rawResult = 0;

        let carry = 0;

        const unsignedA = a & 0xFF;

        const unsignedB = b & 0xFF;


        switch (operation) {

            /* Arithmetic operations */

            case "ADD":

                rawResult = a + b;

                carry =
                    unsignedA + unsignedB > 255 ? 1 : 0;

                break;


            case "SUB":

            case "CMP":

                rawResult = a - b;

                carry =
                    unsignedA < unsignedB ? 1 : 0;

                break;


            case "MUL":

                rawResult = a * b;

                carry =
                    unsignedA * unsignedB > 255 ? 1 : 0;

                break;


            case "DIV":

                if (b === 0) {

                    throw new Error("Division by zero.");

                }

                rawResult = Math.trunc(a / b);

                break;


            case "LOAD":

                rawResult = b;

                break;


            /* Increment and decrement */

            case "INC":

                rawResult = a + 1;

                carry = unsignedA === 255 ? 1 : 0;

                break;


            case "DEC":

                rawResult = a - 1;

                carry = unsignedA === 0 ? 1 : 0;

                break;


            /* Bitwise logical operations */

            case "AND":

                rawResult = this.normalize(
                    unsignedA & unsignedB
                );

                break;


            case "OR":

                rawResult = this.normalize(
                    unsignedA | unsignedB
                );

                break;


            case "XOR":

                rawResult = this.normalize(
                    unsignedA ^ unsignedB
                );

                break;


            case "NOT":

                rawResult = this.normalize(
                    (~unsignedA) & 0xFF
                );

                break;


            default:

                throw new Error(
                    `Unsupported ALU operation: ${operation}`
                );

        }

        const result = this.normalize(rawResult);

        this.updateFlags(result, rawResult, carry);

        return result;

    }

}


/* =========================================
   ADVANCED CENTRAL PROCESSING UNIT
========================================= */

class CPU {

    constructor(memory = new Memory(32)) {

        this.memory = memory;

        this.alu = new ALU();

        this.controlUnit = new ControlUnit();


        /*
         * Maximum simulated CPU phases per run.
         * 3000 phases = 1000 complete instructions.
         */

        this.maxClockCycles = 3000;

        this.reset();

    }


    /* =====================================
       RESET CPU
    ===================================== */

    reset() {

        this.registers = {

            PC: 0,

            IR: null,

            MAR: 0,

            MDR: 0,

            ACC: 0

        };

        this.alu.reset();

        this.memory.reset();

        this.clockCycles = 0;

        this.executedInstructions = 0;

        this.phase = "FETCH";

        this.lastPhase = null;

        this.status = "READY";

        this.halted = false;

        this.error = null;

        this.decodedInstruction = null;

        this.currentAddress = null;

        this.completedAddresses = new Set();


        /* Track repeated execution */

        this.executionCounts = {};

        this.branchCount = 0;

        this.takenBranches = 0;

        this.lastBranch = null;

        this.lastOperation = "Waiting for operation";

        this.message = "CPU initialized successfully.";

    }


    /* =====================================
       LOAD PROGRAM
    ===================================== */

    loadProgram(source) {

        const instructions =
            this.controlUnit.parseProgram(source);

        this.memory.loadProgram(instructions);

        this.reset();

        this.message =
            `${instructions.length} instructions loaded.`;

        return instructions.length;

    }


    /* =====================================
       FETCH STAGE
    ===================================== */

    fetch() {

        const address = this.registers.PC;

        const instruction =
            this.memory.fetchInstruction(address);


        // MAR <- PC

        this.registers.MAR = address;

        this.currentAddress = address;


        // MDR <- Instruction Memory[MAR]

        this.registers.MDR = instruction;


        // IR <- MDR

        this.registers.IR = this.registers.MDR;


        // PC <- PC + 1

        this.registers.PC += 1;

        this.phase = "DECODE";

        this.message =
            `FETCH: Memory[${address}] → MDR → IR. ` +
            `PC incremented to ${this.registers.PC}.`;

    }


    /* =====================================
       DECODE STAGE
    ===================================== */

    decode() {

        this.decodedInstruction =
            this.controlUnit.decode(this.registers.IR);

        const decoded = this.decodedInstruction;

        this.phase = "EXECUTE";

        this.message =
            `DECODE: Opcode=${decoded.opcode}, ` +
            `Operation=${decoded.operation}, ` +
            `Operand=${decoded.operand ?? "None"}.`;

    }


    /* =====================================
       VALIDATE JUMP DESTINATION
    ===================================== */

    validateJump(address) {

        if (
            !Number.isInteger(address) ||
            address < 0 ||
            address >= this.memory.instructions.length
        ) {

            throw new Error(
                `Invalid jump destination: ${address}`
            );

        }

    }


    /* =====================================
       BRANCH EXECUTION
    ===================================== */

    executeBranch(operation, target) {

        this.validateJump(target);

        const previousPC = this.registers.PC;

        let taken = false;


        switch (operation) {

            case "JMP":

                taken = true;

                break;


            case "JZ":

                taken = this.alu.flags.zero === 1;

                break;


            case "JNZ":

                taken = this.alu.flags.zero === 0;

                break;


            default:

                throw new Error(
                    `Unknown branch operation: ${operation}`
                );

        }

        this.branchCount += 1;


        if (taken) {

            this.registers.PC = target;

            this.takenBranches += 1;

        }


        this.lastBranch = {

            operation,

            from: this.currentAddress,

            target,

            taken,

            previousPC,

            nextPC: this.registers.PC

        };


        this.lastOperation = taken

            ? `${operation}: TAKEN | PC ← ${target}`

            : `${operation}: NOT TAKEN | ` +
              `PC remains ${this.registers.PC}`;

    }


    /* =====================================
       EXECUTE STAGE
    ===================================== */

    execute() {

        const { operation, operand } =
            this.decodedInstruction;

        const previousACC = this.registers.ACC;

        this.lastBranch = null;


        switch (operation) {

            /* Load immediate value */

            case "LOAD":

                this.registers.ACC =
                    this.alu.execute("LOAD", 0, operand);

                this.lastOperation =
                    `ACC ← ${operand}`;

                break;


            /* Arithmetic and binary logic */

            case "ADD":

            case "SUB":

            case "MUL":

            case "DIV":

            case "AND":

            case "OR":

            case "XOR": {

                const symbols = {

                    ADD: "+",

                    SUB: "−",

                    MUL: "×",

                    DIV: "÷",

                    AND: "AND",

                    OR: "OR",

                    XOR: "XOR"

                };

                this.registers.ACC =
                    this.alu.execute(
                        operation,
                        previousACC,
                        operand
                    );

                this.lastOperation =
                    `${previousACC} ${symbols[operation]} ` +
                    `${operand} = ${this.registers.ACC}`;

                break;

            }


            /* Unary ALU operations */

            case "INC":

            case "DEC":

            case "NOT":

                this.registers.ACC =
                    this.alu.execute(
                        operation,
                        previousACC
                    );

                this.lastOperation =
                    `${operation} ${previousACC} → ` +
                    `${this.registers.ACC}`;

                break;


            /* Compare without changing accumulator */

            case "CMP":

                this.alu.execute(
                    "CMP",
                    previousACC,
                    operand
                );

                this.lastOperation =
                    `CMP ${previousACC}, ${operand} | ` +
                    `Z=${this.alu.flags.zero}, ` +
                    `S=${this.alu.flags.sign} | ` +
                    "ACC unchanged";

                break;


            /* Write to RAM */

            case "STORE":

                this.registers.MAR = operand;

                this.registers.MDR = this.registers.ACC;

                this.memory.write(
                    this.registers.MAR,
                    this.registers.MDR
                );

                this.lastOperation =
                    `RAM[${operand}] ← ${this.registers.ACC}`;

                break;


            /* Read from RAM */

            case "READ":

                this.registers.MAR = operand;

                this.registers.MDR =
                    this.memory.read(this.registers.MAR);

                this.registers.ACC =
                    this.alu.execute(
                        "LOAD",
                        0,
                        this.registers.MDR
                    );

                this.lastOperation =
                    `ACC ← RAM[${operand}] = ` +
                    `${this.registers.ACC}`;

                break;


            /* Jump instructions */

            case "JMP":

            case "JZ":

            case "JNZ":

                this.executeBranch(operation, operand);

                break;


            /* No operation */

            case "NOP":

                this.lastOperation = "No operation";

                break;


            /* Halt processor */

            case "HALT":

                this.halted = true;

                this.status = "HALTED";

                this.lastOperation = "Program completed";

                break;


            default:

                throw new Error(
                    `Invalid operation: ${operation}`
                );

        }


        /* Record successful execution */

        this.completedAddresses.add(
            this.currentAddress
        );

        this.executionCounts[this.currentAddress] =
            (this.executionCounts[this.currentAddress] || 0)
            + 1;

        this.executedInstructions += 1;

        this.message =
            `EXECUTE: ${operation} | ${this.lastOperation}`;

        this.decodedInstruction = null;

        this.phase = this.halted ? "HALTED" : "FETCH";

    }


    /* =====================================
       INFINITE LOOP PROTECTION
    ===================================== */

    checkExecutionLimit() {

        if (this.clockCycles >= this.maxClockCycles) {

            throw new Error(
                "Execution limit reached: " +
                `${this.maxClockCycles} cycles. ` +
                "Possible infinite loop."
            );

        }

    }


    /* =====================================
       EXECUTE ONE CPU PHASE
    ===================================== */

    step() {

        if (this.halted) {

            return this.getState();

        }

        const currentPhase = this.phase;

        try {

            this.checkExecutionLimit();

            this.status = "RUNNING";


            switch (currentPhase) {

                case "FETCH":

                    this.fetch();

                    break;


                case "DECODE":

                    this.decode();

                    break;


                case "EXECUTE":

                    this.execute();

                    break;


                default:

                    throw new Error("Unknown CPU phase.");

            }

            this.clockCycles += 1;

            this.lastPhase = currentPhase;

            if (!this.halted) {

                this.status = "PAUSED";

            }

        } catch (error) {

            this.status = "ERROR";

            this.error = error.message;

            this.halted = true;

            this.lastPhase = currentPhase;

            this.phase = "ERROR";

            this.message = `CPU ERROR: ${error.message}`;

        }

        return this.getState();

    }


    /* =====================================
       RETURN COMPLETE CPU STATE
    ===================================== */

    getState() {

        return {

            registers: { ...this.registers },

            flags: { ...this.alu.flags },

            clockCycles: this.clockCycles,

            maxClockCycles: this.maxClockCycles,

            executedInstructions:
                this.executedInstructions,

            phase: this.phase,

            lastPhase: this.lastPhase,

            status: this.status,

            halted: this.halted,

            error: this.error,

            currentAddress: this.currentAddress,

            completedAddresses:
                Array.from(this.completedAddresses),

            executionCounts: { ...this.executionCounts },

            branchCount: this.branchCount,

            takenBranches: this.takenBranches,

            lastBranch: this.lastBranch
                ? { ...this.lastBranch }
                : null,

            lastOperation: this.lastOperation,

            message: this.message,

            memory: this.memory.getState()

        };

    }

}
