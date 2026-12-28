# Instruction Fetch, Decode and Execute System

Open **index.html** in a modern browser for the updated 20-slide interactive presentation. Open **simulator.html** for the retained simulator. All assets are local and no build or installation is required.

The title slide lists the five project students, roll numbers, guide and institution as shown in the supplied [Claude presentation reference](https://claude.ai/artifact/EhtvtrueJQwcv9kcKzZxLc#slide-3dd33bdac6c2).

Presentation controls: Previous/Next, Left/Right arrows, Page Up/Page Down, Home/End, slide overview and fullscreen. Click the diagram tabs to switch between system datapath and instruction-cycle flowchart, or between ripple carry and full-adder gates. You can expand the ROM address grid and demo flowchart when needed.

CPU state and interaction: instruction byte bit toggles; manual/automatic clock, source selector, reset hold; live fetch and decode; timing D/Q values; result and carry storage; ALU inputs, select and bit-level inspection; EEPROM test/live ACC output; LED status; and an editable 16-instruction program. Clock activity and register transfers are driven by the same 4-bit CPU state model.

The Circuit archive contains the five subcircuits from **CPU_Simple_Presentation.cv**, with the original annotations and four labelled Main sections. Matching tunnel labels represent the same signal. Download and import the updated CV file into CircuitVerse. The legacy CPU_Simple.cv download address serves the same revised file.

The revised Main circuit exposes PC, IR and RESULT as binary outputs, decimal displays, and five LEDs (FETCH, DECODE, EXECUTE, HALT, CARRY). SUB, ARITH and OP remain internal control tunnels. The website retains software-only diagnostic readouts of the internal tunnel values. The updated ROM and EEPROM tables are extracted in circuit-data.js. A pin-net comparison confirmed all retained electrical connections are unchanged from the previous circuit.

Testing: 2,048 ALU combinations, carry flags, eight HALT-class opcodes, manual source and reset; browser tests for bit toggling, direct INSTR, reset hold, manual clock, source selection, ALU overflow, gate inspection, EEPROM, customized ROM and both preset programs. The short demo reaches 8 at clock 9 and the original ROM reaches 11 at clock 30. All 20 slides rendered at desktop/projector (1366x768) and mobile (390x844) widths without horizontal overflow.

Processor photograph: Whityya23, CPU-INTEL-CORE.jpg, Wikimedia Commons, CC0 1.0. https://commons.wikimedia.org/wiki/File:CPU-INTEL-CORE.jpg

Updated live simulator: https://instruction-fetch-decode-execute-sy.vercel.app/
