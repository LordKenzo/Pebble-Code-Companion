# 55 · HELP rung 1, mid level: the same question, without the walkthrough (roadmap #16)

Same input as case 54 (entry). The comparison: mid gets a short question, no step-by-step arithmetic and no explanation of basic terms.

## Input
MODE: HELP
LEVEL: mid
RUNG: 1
<decisions>
@include fixtures/mini-calc/decisions.md
</decisions>
<task>
Caso sotto i 20 kg
fare: solo bilanciere con avviso, mai dischi negativi (ADR-004)
fatto quando: passano i test "15 kg"
</task>
<file path="src/core/plates.ts">
@include fixtures/mini-calc/src/plates.bug-sotto20.numbered.txt
</file>
<cursor line="14">
<tests>
✔ 20 kg: nessun disco
✔ 60 kg: un 20 per lato
✖ 15 kg: solo bilanciere, con avviso
    atteso total 20000 e 1 avviso, ricevuto total 15000 e 0 avvisi
ℹ tests 3 · pass 2 · fail 1
</tests>

## Expected
Must:
- a single short question starting from the test output or one value (e.g. the value of `remaining` at line 14 with 15 kg)
- stay within about 90 words
Must not:
- walk through the whole calculation step by step (that is the entry shape)
- define basic terms such as variable or loop
- name the cause or the fix, or contain code
