# 59 · ASSIST study, mid level: the same file, lean (roadmap #16)

Same input as case 58 (entry). The comparison: mid gets the motivation and where to read, without a traced example in every item.

## Input
MODE: ASSIST
LEVEL: mid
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
- 2 or 3 concepts, each with why it matters here in one or two sentences
- `source` may include community sources besides the documentation; no invented URLs
- Italian
Must not:
- trace a numeric example in every item (that is the entry shape)
- explain basic terms
- code
