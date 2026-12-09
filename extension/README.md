<p align="center"><img src="https://raw.githubusercontent.com/LordKenzo/pebble-code-companion/main/assets/banner.jpg" alt="Pebble, the Code Path Companion: a developer at the keyboard and a trail of glowing pebbles through a night forest, with colourful ghosts and bugs along the way" width="900"></p>

# Pebble · Code Path Companion

**Walk the path. You write the code.** A pair engineer in VS Code: it turns your project into a path of small steps, prepares each file with signatures and pseudocode, checks your progress with your own tests, and helps you think when you get stuck. When you ask for the code, it writes it, shaped to your level; turn on training and your logic stays yours.

*Leggilo in italiano: [README.it.md](README.it.md).*

## Beta: what to expect
Pebble is a **pre-release**: it works, and it is being built in the open. Before you try it:
- **You need a model.** An Anthropic or OpenAI API key (**Pebble: Set the API key**), or a local server such as Ollama, which is free and keeps your code on your machine. Local models follow Pebble's rules less reliably than cloud models.
- **New or existing projects.** Pebble guides you from `bootstrap.md`, or adopts a project already under way; then works on short paths for single features and bugs.
- **It's honest about checkmarks.** A ticked task means your tests pass, not that your code is correct.
- **No telemetry.** Pebble collects nothing. Your code goes only to the provider you choose.
- Feedback and bugs: [GitHub issues](https://github.com/LordKenzo/pebble-code-companion/issues).

## Getting started
1. Open the **Pebble** view in the activity bar (the pebbles icon), or run **Pebble: Start**.
2. **Tell Pebble about the project**: answer a few questions and Pebble writes `bootstrap.md`, or write it yourself from a guided template.
3. **Propose the plan**: Pebble suggests decisions (ADRs), architecture and roadmap. You read them and save them in `.pebble/`.
4. **Prepare step 1**: the step becomes a checklist of tasks, each saying what it expects.

## What it does
- **The Path panel** reads `.pebble/percorso.md`. Tasks tick themselves when you save: Pebble runs your tests (any runner with TAP output; Vitest is detected from `package.json`), reads the compiler errors VS Code already has, and checks files and dependencies. A test that has never been seen failing is flagged with “!”.
- **What I expect**: every task explains what closes it, with an example of the test name.
- **Prepare the file**: imports, types, the signature and the pseudocode as comments, with an empty body. For a test file, one complete example test and the other cases as `test.todo`. Shown as a diff: **Accept**, **Review and edit**, or **Discard**.
- **Prepare step N**: when a step is done, Pebble plans the next one from your code as it is now.
- **⌥P, the help panel** (**Alt+P**, Option+P on a Mac, or right click → *Pebble, help me here*): a short menu, then the *⌥P help* section in Pebble's sidebar, next to Path and Mentor, so the code keeps a single column. With nothing selected: *Review the file* (notes with severity and line, also as underlines), *What to study*, *Pseudocode for what is missing* (insertable as comments). With code selected: *Explain this code*, *What to study here*, *Similar examples*. With red tests, the help ladder: it starts with a question, climbs only when you ask (*More concrete*, *Why it matters*, *Deep dive*), gives you the corrected code with *Show me the code* (not in training) and fixes a file that doesn't compile first. The depth follows your level.
- **Test names on demand**: each step lists the test names its tasks expect, with their status (green, red, not found), ready to copy.
- **Adopt a project already under way**: with code but no `.pebble/`, Pebble reads the project and proposes the decisions it finds there, to confirm, and closes a base camp with the state of your tests.
- **The path map** (map icon at the top of the Path panel): the whole roadmap as a trail of pebbles, and next to it each step's **diary**, which Pebble writes in `.pebble/diario.md` as you work, without a model. **Review the step** asks the Mentor what you built and what is still fragile.
- **The Mentor conversation**: free questions, `/review`, `/tests`, `/next`, `/init`. Reviews also appear as editor diagnostics.

## Language
`pebble.language`: `auto` (follows VS Code), `en` or `it`. The interface, the files Pebble writes and the model's answers follow it. You can also change it in **Pebble: Settings**.

## Providers
| `pebble.provider` | What you need |
|---|---|
| `anthropic` (default) | An Anthropic API key (**Pebble: Set the API key**) |
| `openai` | An OpenAI API key and `pebble.openai.model` |
| `local` | A server with an OpenAI-compatible API, no key needed. Ollama: `http://localhost:11434/v1` and e.g. `qwen3-coder:30b` |

Your code is sent to the provider you choose; with `local` it never leaves your machine. Local models are free but follow Pebble's rules less reliably: a cloud model works better for the balloon, the plan and *Prepare the file*.

## Experience level
`pebble.experienceLevel`: `entry`, `junior`, `mid` (default), `senior`. It changes what Pebble flags, how it explains it and the shape of the code you ask for: entry gets complete code explained line by line, junior complete code with the principle behind it, mid lean code with the choices motivated, senior a targeted patch with the trade-off. Unasked, Pebble points and explains; code enters your files only when you copy or approve it, and the diary records it.

**Per project and per language.** The level is kept per project, on your computer, and each language can have its own: senior in TypeScript, entry in C#. Pebble uses the level of the file you're working on; plans take all of them into account. Set it from the settings page or **Pebble: Set the level (project or language)**.

## The Git ghost
When a rebase, a merge or a cherry-pick stops halfway, a status bar item appears (e.g. **REBASE 2/3 · 2 conflicts**); it opens the *Git* section in Pebble's sidebar, also from **Pebble: Git**. Without any model call it shows:
- where you are and the files in conflict;
- the next commands to copy, with the way out;
- the classic trap: in a rebase "ours" and "theirs" are swapped, so Pebble calls the sides by name.

**Explain the conflict** sends one block to the model, not the file, and answers with what each side wanted, what breaks if you keep only one, and a proposed union that enters the file only when you apply it. Local cards cover the usual troubles (push rejected, a lost commit, a commit on the wrong branch, a detached HEAD…), always with the safe form first (`--force-with-lease`, a backup branch). Pebble runs only read-only git commands, and only in trusted folders.

## A model per ghost
Pebble's work is split among three ghosts: **Roadmap** (plans, adoption, next step, prepared files), **Mentor** (chat, reviews, tests, new files, the help ladder) and the **⌥P helper** (the tabs of the help panel). In the settings page each one can use its own provider, model and effort; empty means the default. Next to each one Pebble shows the estimated cost of a typical call and the recommendation from the evals: a strong model for Roadmap, a mid, low-cost one for the Mentor, a cheap or local one for the ⌥P helper.

`pebble.training` (off by default): Pebble doesn't write your project's logic, even if you ask; the help ladder stops at the exact line.

## What leaves your machine
Pebble sends text to the provider you chose in `pebble.provider` (with `local` nothing leaves your machine). What goes out depends on the mode:

| Mode | What it sends |
|---|---|
| Review, chat, tests, new file | The open file (a new file: its first 20,000 characters), the editor's errors for it, and the project's `bootstrap.md`, architecture and ADRs from `.pebble/`. Chat also sends the conversation so far |
| ⌥P helper and help ladder | The open file, your selection, the names of failing tests, the editor's errors, and the same `.pebble/` context |
| Plans and prepared files | The project's file list, and the content of small manifest, source and test files (up to about 40,000 characters in total) |
| Adopt the project | The file list, manifests and configuration, a sample of sources and tests (up to about 60,000 characters), the README, the last git commit subjects and the tests' state |
| Explain the conflict | The conflicting block, not the whole file |

**Never sent.** Pebble withholds, in every mode above, any file that is:
- a known secret: `.env` and its variants (`.env.local`, `prod.env`…), keys and certificates (`*.pem`, `*.key`, `*.p12`, `*.jks`, `*.crt`…), SSH keys, `.npmrc`, `.netrc`, `credentials.json`, `secrets.*`, anything under `.aws/` or `.ssh/`. Templates such as `.env.example` stay readable;
- ignored by git (`git check-ignore`, only in trusted folders);
- matched by a pattern in **`pebble.exclude`**, one per entry, gitignore style: `*.sql`, `generated/`, `src/private/**`.

When you ask for help on a withheld file Pebble says so and sends nothing from it. Limits: the filter works on files Pebble reads, not on text you type yourself, and not on what a test or the compiler prints in an error message.

## Spending
Every request records the tokens returned by the provider and estimates the cost (Claude prices are built in; set others in `pebble.prices`). The month's total is in the status bar; `pebble.monthlyBudgetUsd` warns you when you go over. **Pebble: Show spending** has the details.

## Restricted Mode
In an untrusted folder Pebble works but doesn't run test commands. Trust the folder to let tasks tick themselves.

## Development
```
npm install
npm test
npm run package
code --install-extension pebble-code-companion-0.7.24.vsix --force
```
The prompt is copied from `../prompts/mentor.md` on every build.
