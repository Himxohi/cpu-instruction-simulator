
/* =========================================
   ADVANCED CPU DASHBOARD VISUALIZER
========================================= */

class Visualizer {

    constructor(cpu) {

        this.cpu = cpu;

        this.resetHistory();

    }


    setText(id, value) {

        const element = document.getElementById(id);

        if (element) {

            element.textContent = value;

        }

    }


    formatAddress(address) {

        return String(address).padStart(3, "0");

    }


    animate(element, className) {

        if (!element) return;

        element.classList.remove(className);

        void element.offsetWidth;

        element.classList.add(className);

    }


    resetHistory() {

        this.previousRegisters = null;

        this.previousFlags = null;

        this.previousMemory = null;

    }


    /* =====================================
       CPU REGISTERS
    ===================================== */

    renderRegisters(state) {

        const registers = state.registers;

        const registerMap = {

            PC: "reg-pc",

            IR: "reg-ir",

            MAR: "reg-mar",

            MDR: "reg-mdr",

            ACC: "reg-acc"

        };

        Object.entries(registerMap).forEach(([name, id]) => {

            let value = registers[name];

            if (name === "PC" || name === "MAR") {

                value = this.formatAddress(value);

            }

            this.setText(id, value ?? "—");

            const element = document.getElementById(id);

            if (
                this.previousRegisters &&
                this.previousRegisters[name] !== registers[name]
            ) {

                this.animate(
                    element.closest(".register"),
                    "register-flash"
                );

            }

        });


        this.setText(
            "stat-pc",
            this.formatAddress(registers.PC)
        );

        this.setText("stat-acc", registers.ACC);

        this.setText("clock-cycles", state.clockCycles);

        this.setText("cpu-status", state.status);

        this.setText("alu-operation", state.lastOperation);


        const colors = {

            READY: "#34d399",

            RUNNING: "#34d399",

            PAUSED: "#fbbf24",

            HALTED: "#60a5fa",

            ERROR: "#f87171"

        };

        const statusElement =
            document.getElementById("cpu-status");

        statusElement.classList.remove("green");

        statusElement.style.color =
            colors[state.status] || "#94a3b8";

        this.previousRegisters = { ...registers };

    }


    /* =====================================
       PROCESSOR FLAGS
    ===================================== */

    renderFlags(state) {

        Object.entries(state.flags).forEach(([name, value]) => {

            const element =
                document.getElementById(`flag-${name}`);

            if (!element) return;

            element.textContent = value;

            element.style.color =
                value === 1 ? "#34d399" : "#94a3b8";

            if (
                this.previousFlags &&
                this.previousFlags[name] !== value
            ) {

                this.animate(
                    element.closest(".flag"),
                    "flag-flash"
                );

            }

        });

        this.previousFlags = { ...state.flags };

    }


    /* =====================================
       CPU PHASE ANIMATION
    ===================================== */

    renderPhase(state) {

        document.querySelectorAll(".cycle-stage")
            .forEach(stage => {

                stage.classList.remove(
                    "active",
                    "stage-pulse"
                );

            });

        const controlUnit =
            document.getElementById("control-unit");

        const alu =
            document.getElementById("alu");

        controlUnit.classList.remove(
            "component-active"
        );

        alu.classList.remove(
            "component-active"
        );

        const displayedPhase =
            state.lastPhase || state.phase;

        const activeStage = document.getElementById(
            `${displayedPhase.toLowerCase()}-stage`
        );

        if (activeStage) {

            activeStage.classList.add("active");

            if (!state.halted && state.lastPhase) {

                this.animate(activeStage, "stage-pulse");

            }

        }

        if (state.halted) return;

        const instruction = state.registers.IR || "";


        /* Control Unit handles decoding and branching */

        if (

            displayedPhase === "DECODE" ||

            (
                displayedPhase === "EXECUTE" &&
                /^(JMP|JZ|JNZ)\b/.test(instruction)
            )

        ) {

            controlUnit.classList.add(
                "component-active"
            );

        }


        /* Highlight all ALU operations */

        if (

            displayedPhase === "EXECUTE" &&

            /^(LOAD|READ|ADD|SUB|MUL|DIV|CMP|AND|OR|XOR|NOT|INC|DEC)\b/
                .test(instruction)

        ) {

            alu.classList.add("component-active");

        }

    }


    /* =====================================
       ADVANCED INSTRUCTION MEMORY
    ===================================== */

    renderInstructionMemory(state) {

        const table = document.getElementById(
            "instruction-memory"
        );

        const container = table.closest(
            ".table-container"
        );

        const previousScroll = container
            ? container.scrollTop
            : 0;

        table.innerHTML = "";

        let activeRow = null;


        state.memory.instructions.forEach(
            (instruction, index) => {

                const row = document.createElement("tr");

                const count =
                    state.executionCounts[index] || 0;

                let status = "Pending";


                /* Error takes priority */

                if (

                    state.error &&

                    index === state.currentAddress

                ) {

                    status = "Error";

                    row.classList.add("instruction-error");


                /* Active instructions override old counts */

                } else if (

                    !state.halted &&

                    index === state.currentAddress &&

                    (
                        state.phase === "DECODE" ||
                        state.phase === "EXECUTE"
                    )

                ) {

                    status = count > 0

                        ? `Processing (${count} done)`

                        : "Processing";

                    row.classList.add(
                        "current-instruction"
                    );

                    activeRow = row;


                /* Next instruction, including jump targets */

                } else if (

                    !state.halted &&

                    index === state.registers.PC &&

                    state.phase === "FETCH"

                ) {

                    status = count > 0

                        ? `Next (${count} done)`

                        : "Next";

                    row.classList.add(
                        "current-instruction"
                    );

                    activeRow = row;


                /* Previously executed instructions */

                } else if (count > 0) {

                    status = count === 1

                        ? "Completed"

                        : `Completed ×${count}`;

                    row.classList.add(
                        "instruction-completed"
                    );

                }


                const values = [

                    this.formatAddress(index),

                    instruction,

                    status

                ];

                values.forEach(value => {

                    const cell =
                        document.createElement("td");

                    cell.textContent = value;

                    row.appendChild(cell);

                });

                table.appendChild(row);

            }
        );


        /* Keep active instruction visible */

        if (container) {

            container.scrollTop = previousScroll;

            if (activeRow && state.status === "RUNNING") {

                const rowRect =
                    activeRow.getBoundingClientRect();

                const containerRect =
                    container.getBoundingClientRect();

                if (rowRect.bottom > containerRect.bottom) {

                    container.scrollTop +=
                        rowRect.bottom - containerRect.bottom;

                } else if (rowRect.top < containerRect.top) {

                    container.scrollTop -=
                        containerRect.top - rowRect.top;

                }

            }

        }

    }


    /* =====================================
       DATA MEMORY
    ===================================== */

    renderDataMemory(state) {

        const container =
            document.getElementById("data-memory");

        container.innerHTML = "";


        state.memory.data.forEach((value, address) => {

            const cell = document.createElement("div");

            cell.className = "memory-cell";

            cell.id = `memory-${address}`;

            const label = document.createElement("span");

            label.textContent =
                "0x" +
                address.toString(16)
                    .toUpperCase()
                    .padStart(2, "0");

            const data = document.createElement("strong");

            data.textContent = String(value);


            /* Animate changed values */

            if (

                this.previousMemory &&

                this.previousMemory[address] !== value

            ) {

                cell.classList.add("memory-changed");

            }


            /* Highlight memory access */

            if (

                state.lastPhase === "EXECUTE" &&

                /^(STORE|READ)\b/.test(
                    state.registers.IR || ""
                ) &&

                !state.error &&

                address === state.registers.MAR

            ) {

                cell.classList.add("memory-access");

            }

            cell.appendChild(label);

            cell.appendChild(data);

            container.appendChild(cell);

        });

        this.previousMemory = [...state.memory.data];

    }


    /* =====================================
       COMPLETE DASHBOARD RENDER
    ===================================== */

    render() {

        const state = this.cpu.getState();

        this.renderRegisters(state);

        this.renderFlags(state);

        this.renderPhase(state);

        this.renderInstructionMemory(state);

        this.renderDataMemory(state);

    }

}
