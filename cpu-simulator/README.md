# CPU Instruction Execution Simulator

An interactive, browser-based CPU simulator designed to demonstrate the Fetch–Decode–Execute cycle and fundamental concepts of Computer Organization and Architecture (COA).

## Overview

This project simulates an educational 8-bit accumulator-based CPU with a custom instruction set, animated data transfers, memory management, conditional branching and advanced debugging tools.

## Key Features

- Interactive Fetch–Decode–Execute cycle
- 19 supported assembly instructions
- CPU registers: PC, IR, MAR, MDR and ACC
- Arithmetic Logic Unit and Control Unit
- Zero, Carry, Sign and Overflow flags
- 32 addressable RAM locations
- Immediate, direct and indirect addressing
- 16-bit machine instruction representation
- Animated address, data and control buses
- Automatic and manual execution
- Pause, Resume and Reset controls
- Adjustable execution speed
- Conditional branching and assembly labels
- Infinite-loop execution protection
- Breakpoints and reverse execution
- Instruction history and performance analytics
- JSON and CSV execution reports
- Assembly program import and export
- Local storage and automatic program saving
- Responsive dark-mode dashboard

## Technologies Used

- HTML5
- CSS3
- JavaScript
- SVG
- Browser Local Storage

## CPU Specifications

| Component | Specification |
|---|---|
| Processor | Custom accumulator-based CPU |
| Data width | 8 bits |
| Signed integer range | -128 to 127 |
| Instruction encoding | 16 bits |
| Data memory | 32 locations |
| Instruction memory | Up to 256 instructions |
| Execution phases | Fetch, Decode and Execute |
| Addressing modes | Immediate, Direct and Indirect |
| Default execution budget | 3000 simulated cycles |

## Instruction Set

LOAD, STORE, READ, ADD, SUB, MUL, DIV, JMP, JZ, JNZ, CMP, AND, OR, XOR, NOT, INC, DEC, NOP and HALT.

## Example Program

```asm
LOAD 10
ADD 5
SUB 3
STORE 20
HALT
```

Expected result:

- Accumulator: 12
- RAM address 20: 12
- Executed instructions: 5
- Sim