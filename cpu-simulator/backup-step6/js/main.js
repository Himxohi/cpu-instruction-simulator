
/* =========================================
   CPU SIMULATOR - APPLICATION CONTROLLER
   Version 1.1
========================================= */

document.addEventListener("DOMContentLoaded", () => {


    /* =====================================
       INITIALIZE PROCESSOR
    ===================================== */

    const memory = new Memory(32);

    const cpu = new CPU(memory);

    const visualizer = new Visualizer(cpu);

    window.cpu = cpu;

    window.visualizer = visualizer;


    /* =====================================
       EXECUTION CONFIGURATION
    ===================================== */

    const BASE_DELAY = 900;

    let executionTimer = null;

    let isRunning = false;

    let loadedSource = null;


    /* =====================================
       HTML ELEMENTS
    ===================================== */

    const programInput =
        document.getElementById("program-input");

    const executionConsole =
        document.getElementById("execution-console");

    const speedSlider =
        document.getElementById("speed-slider");

    const speedValue =
        document.getElementById("speed-value");

    const runButton =
        document.getElementById("run-btn");

    const pauseButton =
        document.getElementById("pause-btn");

    const stepButton =
        document.getElementById("step-btn");

    const resetButton =
        document.getElementById("reset-btn");

    const loadButton =
        document.getElementById("load-btn");

    const clearConsoleButton =
        document.getElementById("clear-console-btn");


    /* =====================================
       EXECUTION CONSOLE
    ===================================== */

    function addLog(message, type = "info") {

        const line = document.createElement("div");

        line.className = `log-line log-${type}`;

        const time = document.createElement("span");

        time.className = "log-time";

        time.textContent =
            `[${new Date().toLocaleTimeString()}]`;

        const content = document.createElement("span");

        content.textContent = message;

        line.appendChild(time);

        line.appendChild(content);

        executionConsole.appendChild(line);


        /* Prevent excessive console growth */

        while (executionConsole.children.length > 500) {

            executionConsole.removeChild(
                executionConsole.firstChild
            );

        }

        executionConsole.scrollTop =
            executionConsole.scrollHeight;

    }


    /* =====================================
       SPEED MANAGEMENT
    ===================================== */

    function getExecutionDelay() {

        const speed = Number(speedSlider.value) || 1;

        return Math.round(BASE_DELAY / speed);

    }


    /* =====================================
       TIMER MANAGEMENT
    ===================================== */

    function clearExecutionTimer() {

        if (executionTimer !== null) {

            clearTimeout(executionTimer);

            executionTimer = null;

        }

    }


    function stopExecution() {

        clearExecutionTimer();

        isRunning = false;

    }


    /* =====================================
       BUTTON STATE MANAGEMENT
    ===================================== */

    function updateButtons() {

        const programLoaded =
            cpu.memory.instructions.length > 0;

        runButton.disabled =
            isRunning ||
            cpu.halted ||
            !programLoaded;

        pauseButton.disabled = !isRunning;

        stepButton.disabled =
            isRunning ||
            cpu.halted ||
            !programLoaded;

        resetButton.disabled = false;

        loadButton.disabled = isRunning;

        programInput.readOnly = isRunning;

        if (isRunning) {

            runButton.textContent = "▶ Running";

        } else if (
            cpu.status === "PAUSED" &&
            cpu.clockCycles > 0
        ) {

            runButton.textContent = "▶ Resume";

        } else {

            runButton.textContent = "▶ Run";

        }

    }


    /* =====================================
       UPDATE DASHBOARD
    ===================================== */

    function updateDashboard() {

        visualizer.render();

        updateButtons();

    }


    /* =====================================
       INSTRUCTION COUNT
    ===================================== */

    function updateInstructionCount() {

        const count = programInput.value
            .split("\n")
            .map(line => line.split(";")[0].trim())
            .filter(Boolean)
            .length;

        document.getElementById(
            "instruction-count"
        ).textContent =
            `${count} instruction${count === 1 ? "" : "s"}`;

    }


    /* =====================================
       LOAD PROGRAM
    ===================================== */

    function loadProgram() {

        if (isRunning) {

            addLog(
                "Pause execution before loading a program.",
                "warning"
            );

            return false;

        }

        try {

            const count =
                cpu.loadProgram(programInput.value);

            loadedSource = programInput.value;

            visualizer.resetHistory();

            updateDashboard();

            updateInstructionCount();

            addLog(
                `Program loaded: ${count} instructions.`,
                "success"
            );

            addLog(
                "Instruction syntax validation successful.",
                "success"
            );

            addLog(
                "CPU ready. Click Run or Step.",
                "info"
            );

            return true;

        } catch (error) {

            addLog(
                `Program rejected: ${error.message}`,
                "error"
            );

            updateDashboard();

            return false;

        }

    }


    /* =====================================
       VERIFY PROGRAM BEFORE EXECUTION
    ===================================== */

    function canExecute() {

        if (cpu.memory.instructions.length === 0) {

            addLog("Load a program first.", "warning");

            return false;

        }

        if (programInput.value !== loadedSource) {

            addLog(
                "Program editor has changed. " +
                "Click Load Program before executing.",
                "warning"
            );

            return false;

        }

        if (cpu.halted) {

            addLog(
                "CPU stopped. Reset or load a new program.",
                "warning"
            );

            return false;

        }

        return true;

    }


    /* =====================================
       PROGRAM COMPLETION
    ===================================== */

    function finishExecution(state) {

        stopExecution();

        updateDashboard();

        if (state.error) {

            addLog(
                "Execution stopped safely.",
                "error"
            );

            addLog(
                "Fix the program and load it again.",
                "warning"
            );

            return;

        }

        addLog(
            "Program execution completed successfully.",
            "success"
        );

        addLog(
            `Final accumulator: ${state.registers.ACC}`,
            "success"
        );

        addLog(
            `Instructions executed: ` +
            `${state.executedInstructions}`,
            "info"
        );

        addLog(
            `Total clock cycles: ${state.clockCycles}`,
            "info"
        );

    }


    /* =====================================
       EXECUTE ONE CPU PHASE
    ===================================== */

    function executePhase() {

        if (cpu.halted) {

            stopExecution();

            updateDashboard();

            return;

        }

        const state = cpu.step();


        /* Keep CPU status RUNNING in automatic mode */

        if (isRunning && !state.halted) {

            cpu.status = "RUNNING";

        }

        updateDashboard();

        const logType =
            state.error
                ? "error"
                : state.lastPhase === "EXECUTE"
                    ? "success"
                    : "info";

        addLog(state.message, logType);

        if (state.halted) {

            finishExecution(state);

        }

    }


    /* =====================================
       AUTOMATIC EXECUTION LOOP
    ===================================== */

    function scheduleNextPhase() {

        clearExecutionTimer();

        if (!isRunning || cpu.halted) return;

        executionTimer = setTimeout(() => {

            executionTimer = null;

            if (!isRunning || cpu.halted) return;

            executePhase();

            if (isRunning && !cpu.halted) {

                scheduleNextPhase();

            }

        }, getExecutionDelay());

    }


    /* =====================================
       RUN / RESUME CPU
    ===================================== */

    function runCPU() {

        /* Prevent duplicate execution loops */

        if (isRunning) return;

        if (!canExecute()) return;

        const resuming = cpu.clockCycles > 0;

        isRunning = true;

        cpu.status = "RUNNING";

        updateDashboard();

        addLog(
            resuming
                ? "CPU execution resumed."
                : "Automatic CPU execution started.",
            "success"
        );

        addLog(
            `Execution speed: ${speedSlider.value}x`,
            "info"
        );

        scheduleNextPhase();

    }


    /* =====================================
       PAUSE CPU
    ===================================== */

    function pauseCPU() {

        if (!isRunning) return;

        stopExecution();

        if (!cpu.halted) {

            cpu.status = "PAUSED";

        }

        updateDashboard();

        addLog(
            `CPU paused. Next phase: ${cpu.phase}`,
            "warning"
        );

        addLog(
            `Clock cycles preserved: ${cpu.clockCycles}`,
            "info"
        );

    }


    /* =====================================
       MANUAL CPU STEP
    ===================================== */

    function stepCPU() {

        if (isRunning) return;

        if (!canExecute()) return;

        executePhase();

    }


    /* =====================================
       RESET CPU
    ===================================== */

    function resetCPU() {

        stopExecution();

        cpu.reset();

        visualizer.resetHistory();

        updateDashboard();

        addLog(
            "CPU registers, flags and RAM reset.",
            "success"
        );

        addLog(
            "Previously loaded program preserved.",
            "info"
        );

        addLog(
            "CPU ready for a new execution.",
            "info"
        );

    }


    /* =====================================
       LIVE SPEED CONTROL
    ===================================== */

    function changeSpeed() {

        speedValue.textContent =
            `${speedSlider.value}x`;

        if (isRunning) {

            /*
             * Cancel the old timer and schedule
             * the next phase at the new speed.
             */

            scheduleNextPhase();

        }

    }


    /* =====================================
       EVENT LISTENERS
    ===================================== */

    runButton.addEventListener("click", runCPU);

    pauseButton.addEventListener("click", pauseCPU);

    stepButton.addEventListener("click", stepCPU);

    resetButton.addEventListener("click", resetCPU);

    loadButton.addEventListener("click", loadProgram);


    clearConsoleButton.addEventListener("click", () => {

        executionConsole.innerHTML = "";

    });


    speedSlider.addEventListener("input", changeSpeed);


    speedSlider.addEventListener("change", () => {

        addLog(
            `Execution speed changed to ${speedSlider.value}x.`,
            "info"
        );

    });


    programInput.addEventListener(
        "input",
        updateInstructionCount
    );


    /* Cleanup when leaving the page */

    window.addEventListener("pagehide", () => {

        stopExecution();

        if (!cpu.halted && cpu.status === "RUNNING") {

            cpu.status = "PAUSED";

        }

    });

    window.addEventListener("pageshow", event => {

        if (event.persisted) {

            updateDashboard();

        }

    });


    /* =====================================
       DEVELOPMENT DEBUGGING
    ===================================== */

    window.cpuController = {

        run: runCPU,

        pause: pauseCPU,

        step: stepCPU,

        reset: resetCPU,

        load: loadProgram,

        isRunning: () => isRunning,

        getDelay: getExecutionDelay,

        hasActiveTimer: () => executionTimer !== null

    };


    /* =====================================
       INITIALIZE APPLICATION
    ===================================== */

    addLog("CPU Simulator V1.1 starting...", "info");

    addLog("8-bit ALU initialized.", "success");

    addLog("Control Unit initialized.", "success");

    addLog("32 RAM locations initialized.", "success");

    addLog("CPU execution engine connected.", "success");

    addLog("Automatic execution controller ready.", "success");

    addLog("Live animation system enabled.", "success");

    addLog("Dynamic speed control enabled.", "success");

    speedValue.textContent =
        `${speedSlider.value}x`;

    loadProgram();

    updateDashboard();

    console.log("CPU Simulator V1.1: ONLINE");

});
