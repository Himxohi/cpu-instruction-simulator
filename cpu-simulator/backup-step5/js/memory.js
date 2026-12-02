
/* =========================================
   CPU MEMORY MANAGEMENT
========================================= */

class Memory {

    constructor(size = 32) {

        this.size = size;

        this.data = new Int8Array(size);

        this.instructions = [];

    }


    /* Validate memory address */

    validateAddress(address) {

        if (
            !Number.isInteger(address) ||
            address < 0 ||
            address >= this.size
        ) {

            throw new Error(
                `Invalid memory address: ${address}`
            );

        }

    }


    /* Read data from RAM */

    read(address) {

        this.validateAddress(address);

        return this.data[address];

    }


    /* Write data to RAM */

    write(address, value) {

        this.validateAddress(address);

        if (
            !Number.isInteger(value) ||
            value < -128 ||
            value > 127
        ) {

            throw new Error(
                "Memory requires an 8-bit signed integer."
            );

        }

        this.data[address] = value;

        return this.data[address];

    }


    /* Load instructions into program memory */

    loadProgram(instructions) {

        if (
            !Array.isArray(instructions) ||
            instructions.length === 0
        ) {

            throw new Error("Cannot load an empty program.");

        }

        this.instructions = [...instructions];

    }


    /* Fetch instruction from program memory */

    fetchInstruction(address) {

        if (
            !Number.isInteger(address) ||
            address < 0 ||
            address >= this.instructions.length
        ) {

            throw new Error(
                `Invalid instruction address: ${address}`
            );

        }

        return this.instructions[address];

    }


    /* Reset data memory */

    reset() {

        this.data.fill(0);

    }


    /* Return complete memory state */

    getState() {

        return {

            size: this.size,

            data: Array.from(this.data),

            instructions: [...this.instructions]

        };

    }

}
