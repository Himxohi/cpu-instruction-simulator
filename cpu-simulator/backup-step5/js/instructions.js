
/* =========================================
   ADVANCED CPU INSTRUCTION SET
   Version 2.0
========================================= */

const INSTRUCTION_SET = Object.freeze({

    NOP:   { opcode: 0,  operand: "none" },

    LOAD:  { opcode: 1,  operand: "value" },

    ADD:   { opcode: 2,  operand: "value" },

    SUB:   { opcode: 3,  operand: "value" },

    STORE: { opcode: 4,  operand: "address" },

    READ:  { opcode: 5,  operand: "address" },

    MUL:   { opcode: 6,  operand: "value" },

    DIV:   { opcode: 7,  operand: "value" },

    JMP:   { opcode: 8,  operand: "jump" },

    JZ:    { opcode: 9,  operand: "jump" },

    JNZ:   { opcode: 10, operand: "jump" },

    CMP:   { opcode: 11, operand: "value" },

    AND:   { opcode: 12, operand: "value" },

    OR:    { opcode: 13, operand: "value" },

    XOR:   { opcode: 14, operand: "value" },

    HALT:  { opcode: 15, operand: "none" },

    NOT:   { opcode: 16, operand: "none" },

    INC:   { opcode: 17, operand: "none" },

    DEC:   { opcode: 18, operand: "none" }

});


/* =========================================
   CONTROL UNIT
========================================= */

class ControlUnit {

    /* Decode a single instruction */

    decode(instruction) {

        const parts = instruction
            .trim()
            .toUpperCase()
            .split(/\s+/);

        const operation = parts[0];

        if (
            !Object.prototype.hasOwnProperty.call(
                INSTRUCTION_SET,
                operation
            )
        ) {

            throw new Error(
                `Unknown instruction: ${operation}`
            );

        }

        const definition = INSTRUCTION_SET[operation];

        let operand = null;


        /* Validate operand count */

        if (definition.operand === "none") {

            if (parts.length !== 1) {

                throw new Error(
                    `${operation} does not require an operand.`
                );

            }

        } else {

            if (parts.length !== 2) {

                throw new Error(
                    `${operation} requires exactly one operand.`
                );

            }

            if (!/^-?\d+$/.test(parts[1])) {

                throw new Error(
                    `Invalid operand: ${parts[1]}`
                );

            }

            operand = Number(parts[1]);

            if (!Number.isSafeInteger(operand)) {

                throw new Error(
                    "Operand is not a valid integer."
                );

            }

        }


        /* Validate 8-bit immediate values */

        if (definition.operand === "value") {

            if (operand < -128 || operand > 127) {

                throw new Error(
                    "Operand must be between -128 and 127."
                );

            }

        }


        /* Validate RAM addresses */

        if (definition.operand === "address") {

            if (operand < 0 || operand > 31) {

                throw new Error(
                    "Memory address must be between 0 and 31."
                );

            }

        }


        /* Validate jump address range */

        if (definition.operand === "jump") {

            if (operand < 0 || operand > 255) {

                throw new Error(
                    "Jump address must be between 0 and 255."
                );

            }

        }


        return {

            operation,

            opcode: definition.opcode,

            operand,

            type: definition.operand,

            instruction

        };

    }


    /* =====================================
       TWO-PASS ASSEMBLER
    ===================================== */

    parseProgram(source) {

        const labels = new Map();

        const statements = [];


        /* PASS 1: Collect labels and instructions */

        source.split("\n").forEach((line, index) => {

            let cleanLine = line
                .split(";")[0]
                .trim()
                .toUpperCase();

            if (!cleanLine) return;

            const labelMatch = cleanLine.match(
                /^([A-Z_][A-Z0-9_]*):/
            );

            if (labelMatch) {

                const labelName = labelMatch[1];

                if (labels.has(labelName)) {

                    throw new Error(
                        `Line ${index + 1}: ` +
                        `Duplicate label: ${labelName}`
                    );

                }

                labels.set(
                    labelName,
                    statements.length
                );

                cleanLine = cleanLine
                    .slice(labelMatch[0].length)
                    .trim();

            }

            if (cleanLine) {

                statements.push({

                    text: cleanLine,

                    line: index + 1

                });

            }

        });


        if (statements.length === 0) {

            throw new Error("Program is empty.");

        }

        if (statements.length > 256) {

            throw new Error(
                "Program cannot exceed 256 instructions."
            );

        }


        /* PASS 2: Resolve labels and validate syntax */

        const instructions = statements.map(statement => {

            try {

                const parts = statement.text.split(/\s+/);

                const operation = parts[0];

                const definition =
                    Object.prototype.hasOwnProperty.call(
                        INSTRUCTION_SET,
                        operation
                    )
                    ? INSTRUCTION_SET[operation]
                    : null;


                /* Resolve named jump destinations */

                if (
                    definition &&
                    definition.operand === "jump" &&
                    parts.length === 2 &&
                    /^[A-Z_][A-Z0-9_]*$/.test(parts[1])
                ) {

                    const labelName = parts[1];

                    if (!labels.has(labelName)) {

                        throw new Error(
                            `Undefined label: ${labelName}`
                        );

                    }

                    parts[1] = String(
                        labels.get(labelName)
                    );

                }

                const instruction = parts.join(" ");

                const decoded = this.decode(instruction);


                /* Validate destination exists in program */

                if (
                    decoded.type === "jump" &&
                    decoded.operand >= statements.length
                ) {

                    throw new Error(
                        `Jump target ${decoded.operand} ` +
                        "is outside program memory."
                    );

                }

                return instruction;

            } catch (error) {

                throw new Error(
                    `Line ${statement.line}: ${error.message}`
                );

            }

        });

        return instructions;

    }

}
