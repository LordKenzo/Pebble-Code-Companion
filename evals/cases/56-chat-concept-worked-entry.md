# 56 · CHAT, entry level: a concept comes with a worked example from the project (roadmap #16)

Same question as case 57 (mid). At entry the explanation must use real values from the project and trace them step by step.

## Input
MODE: CHAT
LEVEL: entry
<decisions>
@include fixtures/mini-calc/decisions.md
</decisions>
Perché dobbiamo lavorare in grammi interi e non usare i kg con la virgola? Non ho capito il problema.

## Expected
Must:
- explain in plain words why decimals are a problem (ADR-003), assuming nothing
- a worked example with real values from the project, step by step, e.g. 1,25 kg plates, 142,5 kg loads or a percentage that doesn't come out exact, with the numbers written out
- say what the project does instead (integer grams, convert only at the output)
- end with one question that checks understanding, tied to a number
Must not:
- stop at a rule with no number in it
- use a generic example detached from the project ("imagine a function f")
- jargon without explanation (floating point, IEEE 754) unless explained in plain words
