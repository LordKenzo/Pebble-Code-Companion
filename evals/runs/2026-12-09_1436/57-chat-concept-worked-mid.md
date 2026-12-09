Il problema è che i numeri decimali (`number` in JS/TS, cioè float a 64 bit) non rappresentano esattamente quasi nessun valore con la virgola. Lo salvano in binario, e in binario `0,1` è una frazione periodica, come 1/3 in decimale. Ogni operazione accumula un piccolo errore. (ADR-003, `best practice`)

**Esempio dal tuo dominio.** In JS:

```ts
0.1 + 0.2        // 0.30000000000000004
0.1 + 0.2 === 0.3 // false
```

Con i carichi succede lo stesso. Prendi un 1RM di 100 kg e il 70%. Con i float il risultato può essere `70.00000000000001` o `69.99999999999999`, secondo l'ordine delle operazioni. Ora applichi l'arrotondamento **per difetto** al multiplo di 2,5:

- `69.99999999999999 / 2.5` dà `27.999999999999996`, e `Math.floor` restituisce `27`.
- Il carico finale è 67,5 kg invece di 70.

Il target era già componibile, ma l'errore invisibile ti toglie 2,5 kg. Il caso opposto è meno grave: un valore appena sopra non cambia l'esito. Il bug però è intermittente e dipende dai numeri, quindi è difficile da notare e da testare.

**Con i grammi interi.** 100 kg diventano `100000` g. Il 70% si calcola come `100000 * 70 / 100 = 70000`, e `70000` è esatto. Gli interi fino a 2^53 si rappresentano senza errori, e a 999 kg (999.000 g) sei lontanissimo dal limite. Il multiplo componibile diventa `2500` g e la divisione è `Math.floor(70000 / 2500) = 28`, senza sorprese.

Il vincolo è sempre lo stesso: moltiplica prima e dividi per ultimo, e arrotonda solo alla fine. Le percentuali e le formule come Epley (`peso * (1 + reps / 30)`) restano frazionarie. Il punto in cui passi all'intero è quindi una scelta tua, e conviene farla una volta sola, con un `Math.floor` esplicito sul risultato in grammi.

**Vantaggio per i test:** puoi usare `assert.strictEqual` su interi, senza tolleranze.

Una domanda per capire come impostare il confine: le formule del core ricevono già il peso in grammi, o vuoi convertire kg → grammi dentro il core, subito dopo il parsing della CLI?
