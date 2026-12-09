<p align="center"><img src="https://raw.githubusercontent.com/LordKenzo/pebble-code-companion/main/assets/banner.jpg" alt="Pebble, the Code Path Companion: a developer at the keyboard and a trail of glowing pebbles through a night forest, with colourful ghosts and bugs along the way" width="900"></p>

# Pebble · Code Path Companion

**Cammina sul sentiero, il codice lo scrivi tu.** Un pair engineer in VS Code: trasforma il progetto in un percorso di piccoli passi, prepara ogni file con firme e pseudocodice, verifica i progressi con i tuoi test e ti aiuta a ragionare quando sei bloccato. Quando chiedi il codice lo scrive, nella forma adatta al tuo livello; con l'allenamento attivo la logica resta tua.

*Read it in English: [README.md](README.md).*

## Beta: cosa aspettarsi
Pebble è in **pre-release**: funziona, e lo stiamo costruendo allo scoperto. Prima di provarlo:
- **Serve un modello.** Una chiave API di Anthropic o OpenAI (**Pebble: Imposta la chiave API**), oppure un server locale come Ollama, gratuito e con il codice che resta sul tuo computer. I modelli locali seguono le regole di Pebble meno bene di quelli cloud.
- **Progetti nuovi o già avviati.** Pebble ti guida da `bootstrap.md`, oppure adotta un progetto già avviato; poi lavora su sentieri brevi per singole funzionalità e bug.
- **È onesto sulle spunte.** Un compito spuntato vuol dire che i tuoi test passano, non che il codice è corretto.
- **Nessuna telemetria.** Pebble non raccoglie niente. Il tuo codice va solo al provider che scegli.
- Segnalazioni e bug: [issue su GitHub](https://github.com/LordKenzo/pebble-code-companion/issues).

## Per iniziare
1. Apri la vista **Pebble** nella barra laterale (l'icona con i sassolini), oppure lancia **Pebble: Inizia**.
2. **Racconta il progetto**: rispondi a qualche domanda e Pebble scrive `bootstrap.md`, oppure scrivilo tu da una traccia.
3. **Proponi il piano**: Pebble propone decisioni (ADR), architettura e roadmap. Le leggi e le salvi in `.pebble/`.
4. **Prepara il passo 1**: il passo diventa una checklist di compiti, ognuno con quello che si aspetta.

## Cosa fa
- **Il pannello Percorso** legge `.pebble/percorso.md`. I compiti si spuntano da soli quando salvi: Pebble lancia i tuoi test (qualsiasi runner con output TAP; Vitest lo riconosce dal `package.json`), legge gli errori del compilatore che VS Code ha già e controlla file e dipendenze. Un test mai visto fallire è segnato con "!".
- **Cosa mi aspetto**: ogni compito spiega cosa lo chiude, con un esempio del nome del test.
- **Prepara il file**: import, tipi, la firma e lo pseudocodice come commenti, con il corpo vuoto. Per un file di test, un test completo d'esempio e gli altri casi come `test.todo`. Mostrato come diff: **Accetta**, **Revisiona e modifica** o **Scarta**.
- **Prepara il passo N**: chiuso un passo, Pebble prepara il successivo partendo dal codice com'è adesso.
- **⌥P, il pannello di aiuto** (**Alt+P**, Option+P su Mac, o tasto destro → *Pebble, aiutami qui*): un breve menu, poi la sezione *Aiuto ⌥P* nella barra laterale di Pebble, accanto a Percorso e Mentor: il codice resta in una colonna sola. Senza selezione: *Review del file* (note con gravità e riga, anche come sottolineature), *Da studiare*, *Pseudocodice per ciò che manca* (da inserire come commento). Con codice selezionato: *Spiegami questo codice*, *Cosa studiare qui*, *Esempi simili*. Con test rossi, la scala di aiuto: parte da una domanda, sale solo quando lo chiedi (*Più concreto*, *Perché conta?*, *Approfondisci*), ti dà il codice corretto con *Mostrami il codice* (non in allenamento) e se il file non compila sistema prima quello. La profondità segue il tuo livello.
- **Nomi dei test a richiesta**: ogni passo elenca i nomi dei test che i compiti si aspettano, con lo stato (verde, rosso, non trovato), pronti da copiare.
- **Adotta un progetto già avviato**: con codice e senza `.pebble/`, Pebble legge il progetto, propone le decisioni che ci trova, da confermare, e chiude un campo base con lo stato dei tuoi test.
- **La mappa del sentiero** (icona mappa in testa al pannello Percorso): la roadmap intera come un sentiero di sassolini, e accanto il **diario** di ogni passo, che Pebble scrive in `.pebble/diario.md` mentre lavori, senza modello. **Rivedi il passo** chiede al Mentor cosa hai costruito e cosa resta fragile.
- **La conversazione con il Mentor**: domande libere, `/review`, `/tests`, `/next`, `/init`. Le review compaiono anche come note nell'editor.

## Lingua
`pebble.language`: `auto` (segue VS Code), `it` o `en`. Interfaccia, file che Pebble scrive e risposte del modello la seguono. Si cambia anche da **Pebble: Impostazioni**.

## Provider
| `pebble.provider` | Cosa serve |
|---|---|
| `anthropic` (predefinito) | Una chiave API Anthropic (**Pebble: Imposta la chiave API**) |
| `openai` | Una chiave API OpenAI e `pebble.openai.model` |
| `local` | Un server con API compatibile OpenAI, senza chiave. Ollama: `http://localhost:11434/v1` e per esempio `qwen3-coder:30b` |

Il codice va al provider che scegli; con `local` non esce dal computer. I modelli locali non costano, ma rispettano meno le regole di Pebble: per fumetto, piano e *Prepara il file* un modello cloud funziona meglio.

## Livello di esperienza
`pebble.experienceLevel`: `entry`, `junior`, `mid` (predefinito), `senior`. Cambia cosa Pebble segnala, come lo spiega e la forma del codice che chiedi: entry riceve codice completo spiegato riga per riga, junior codice completo con il principio dietro, mid codice asciutto con le scelte motivate, senior una patch mirata con il compromesso. Senza richiesta Pebble indica e spiega; il codice entra nei tuoi file solo se lo copi o lo approvi, e il diario lo segna.

**Per progetto e per linguaggio.** Il livello si tiene per progetto, sul tuo computer, e ogni linguaggio può avere il suo: senior in TypeScript, entry in C#. Pebble usa il livello del file su cui lavori; nei piani tiene conto di tutti. Si imposta dalla pagina impostazioni o con **Pebble: Imposta il livello (progetto o linguaggio)**.

## Il fantasmino Git
Quando un rebase, un merge o un cherry-pick si ferma a metà, compare un indicatore nella barra di stato (per esempio **REBASE 2/3 · 2 conflitti**); apre la sezione *Git* nella barra laterale di Pebble, anche da **Pebble: Git**. Senza chiamare il modello mostra:
- dove sei e i file in conflitto;
- i prossimi comandi da copiare, con la via d'uscita;
- la trappola classica: in un rebase "ours" e "theirs" sono al contrario, quindi Pebble chiama i due lati per nome.

**Spiegami il conflitto** manda al modello un solo blocco, non il file, e risponde con cosa voleva ciascun lato, cosa si rompe tenendone uno solo e un'unione proposta che entra nel file solo se la applichi. Le schede locali coprono i guai di sempre (push rifiutato, commit perso, commit sul ramo sbagliato, HEAD staccato…), sempre con prima la forma sicura (`--force-with-lease`, un ramo di backup). Pebble lancia solo comandi git che leggono, e solo nelle cartelle attendibili.

## Un modello per fantasmino
Il lavoro di Pebble è diviso tra tre fantasmini: **Roadmap** (piani, adozione, prossimo passo, file preparati), **Mentor** (chat, review, test, file nuovi, scala di aiuto) e il **Suggeritore ⌥P** (le schede del pannello di aiuto). Nella pagina impostazioni ognuno può usare provider, modello e sforzo suoi; vuoto vuol dire il default. Accanto a ciascuno Pebble mostra il costo stimato di una chiamata tipica e il consiglio delle valutazioni: un modello forte per la Roadmap, uno medio a basso costo per il Mentor, uno economico o locale per il Suggeritore.

`pebble.training` (spento di default): Pebble non scrive la logica del progetto, anche se glielo chiedi; la scala di aiuto si ferma alla riga esatta.

## Cosa lascia il tuo computer
Pebble invia testo al provider scelto in `pebble.provider` (con `local` non esce niente dal tuo computer). Cosa parte dipende dalla modalità:

| Modalità | Cosa invia |
|---|---|
| Review, chat, test, nuovo file | Il file aperto (per un file nuovo, i primi 20.000 caratteri), gli errori dell'editor su quel file e il contesto di `.pebble/`: `bootstrap.md`, architettura e ADR. La chat invia anche la conversazione fin lì |
| Aiuto ⌥P e scala di aiuto | Il file aperto, la selezione, i nomi dei test che falliscono, gli errori dell'editor e lo stesso contesto di `.pebble/` |
| Piani e file preparati | L'elenco dei file del progetto e il contenuto dei manifest, sorgenti e test piccoli (circa 40.000 caratteri in tutto) |
| Adotta il progetto | L'elenco dei file, manifest e configurazione, un campione di sorgenti e test (circa 60.000 caratteri), il README, gli ultimi messaggi di commit e lo stato dei test |
| Spiega il conflitto | Il blocco in conflitto, non tutto il file |

**Non parte mai.** In tutte le modalità Pebble trattiene i file che sono:
- segreti noti: `.env` e varianti (`.env.local`, `prod.env`…), chiavi e certificati (`*.pem`, `*.key`, `*.p12`, `*.jks`, `*.crt`…), chiavi SSH, `.npmrc`, `.netrc`, `credentials.json`, `secrets.*`, tutto ciò che sta in `.aws/` o `.ssh/`. I modelli come `.env.example` restano leggibili;
- ignorati da git (`git check-ignore`, solo nelle cartelle attendibili);
- coperti da un pattern di **`pebble.exclude`**, uno per voce, stile gitignore: `*.sql`, `generated/`, `src/private/**`.

Se chiedi aiuto su un file trattenuto Pebble lo dice e non invia niente di quel file. Limiti: il filtro vale per i file che Pebble legge, non per il testo che scrivi tu, né per ciò che un test o il compilatore stampano in un messaggio di errore.

## Spesa
Ogni richiesta registra i token restituiti dal provider e stima il costo (i prezzi Claude sono inclusi; gli altri in `pebble.prices`). Il totale del mese è nella barra di stato; `pebble.monthlyBudgetUsd` ti avvisa quando lo superi. **Pebble: Mostra la spesa** dà il dettaglio.

## Modalità con restrizioni
In una cartella non attendibile Pebble funziona ma non lancia i comandi dei test. Considera attendibile la cartella perché i compiti si spuntino da soli.
