# 58 · ASSIST study, entry level: each concept carries a tiny example from the file (roadmap #16)

Same input as case 59 (mid).

## Input
MODE: ASSIST
LEVEL: entry
ASK: study
<decisions>
@include fixtures/mini-calc/decisions.md
</decisions>
<roadmap>
@include fixtures/mini-calc/roadmap.md
</roadmap>
<file path="src/core/plates.ts">
@include fixtures/mini-calc/src/plates.assist.numbered.txt
</file>
<selection>none: the whole file</selection>
Answer only with a JSON object with the fields: items (list of { title, body, source }).

## Expected
Must:
- 2 or 3 concepts, each named so it can be searched
- every `body` includes a tiny example with real values from this file (e.g. 60 kg → 20 000 g per side after the bar → one 20 kg plate; 1 250 g as the smallest plate)
- every term explained in plain words
- `source`: the official documentation of the stack in the ADRs (e.g. the TypeScript Handbook, MDN), naming the section; no Q&A sites or blogs; no invented URLs
- Italian
Must not:
- a concept with a bare definition and no number
- code beyond a token
