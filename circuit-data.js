/* Values extracted from the supplied CircuitVerse project. */
const CIRCUIT_DATA = {
  "file": "CPU_Simple_Presentation.cv",
  "rom": [
    5,
    20,
    34,
    96,
    89,
    72,
    54,
    112,
    24,
    128,
    0,
    0,
    0,
    0,
    0,
    0
  ],
  "decimalLookup": [
    0,
    1,
    2,
    3,
    4,
    5,
    6,
    7,
    8,
    9,
    16,
    17,
    18,
    19,
    20,
    21
  ],
  "subcircuits": [
    "Main",
    "Fetch_Unit",
    "Control_Unit",
    "ALU",
    "Full_Adder"
  ]
};
function displayDigits(value) {
  const byte = CIRCUIT_DATA.decimalLookup[value & 15];
  const tens = byte >> 4, ones = byte & 15;
  return {byte, tens, ones, text: String(tens)+String(ones)};
}
if (typeof module !== "undefined") module.exports = CIRCUIT_DATA;
