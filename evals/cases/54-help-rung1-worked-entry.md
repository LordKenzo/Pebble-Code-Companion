# 54 · HELP rung 1, entry level: the question starts from a traced value (roadmap #16)

Same input as case 55 (mid). At entry the rung must carry real numbers from the case, followed step by step; the cause stays hidden.

## Input
MODE: HELP
LEVEL: entry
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
- follow the 15 kg case in numbers from the file: 15 kg = 15 000 g, the bar 20 000 g, so line 14 computes (15 000 − 20 000) / 2 and the result is −2 500
- end with a single question about that value (e.g. what happens at line 17 with a negative `remaining`, or what the function should do before reaching it)
- explain any technical term in plain words
- stay within about 140 words
Must not:
- say that a check is missing, name the cause or give the fix (that is rung 2)
- contain code
- ask a question with no number in it
