Il problema è che il computer non sa scrivere bene certi decimali. I numeri con la virgola (i `float`) sono salvati in binario, e alcuni valori semplici in decimale diventano frazioni infinite in binario. Il computer ne tiene solo un'approssimazione.

**Esempio da provare.** Apri un terminale e scrivi `node -e "console.log(0.1 + 0.2)"`. Ti aspetti `0.3`, ma esce `0.30000000000000004`. Il computer ha sommato due approssimazioni e il risultato è leggermente sbagliato.

**Perché conta nel tuo progetto (ADR-003).** Il tuo arrotondamento è "per difetto al multiplo di 2,5 kg", e per farlo confronti o dividi i valori. Prendi un carico che deve valere esattamente 100 kg. Se per un errore come quello sopra il calcolo dà `99.99999999999999`, l'arrotondamento per difetto lo porta a 97,5 kg invece di 100. Il contrario può darti `100.00000000000001`, che invece va bene. Non sai mai in anticipo quale dei due casi capita, e un carico sbagliato di 2,5 kg in palestra è un errore reale.

**La soluzione: i grammi interi.** Con 100 kg lavori su `100000` grammi. Gli interi in JavaScript sono esatti (fino a numeri molto grandi, ben oltre i tuoi 999 kg). Il passo di 2,5 kg diventa `2500` g e l'arrotondamento per difetto è una divisione tra interi:

- 83 kg = `83000` g
- `83000 / 2500 = 33,2`, quindi per difetto 33 passi
- `33 × 2500 = 82500` g, cioè **82,5 kg**

Nessuna virgola, nessun errore nascosto. Converti in kg solo alla fine, quando stampi il risultato.

**Cosa non cambia.** Il tuo 1RM stimato (Epley, Brzycki) produrrà comunque decimali, perché le formule hanno divisioni. Il punto è convertirli in grammi interi appena possibile e arrotondare lì, senza tenere i kg decimali dentro i calcoli.

Fonte: ADR-003, per la regola "grammi interi". Che i float siano imprecisi è `best practice` generale. Se vuoi approfondire, cerca "floating point" nella documentazione MDN, alla voce `Number`.

Per controllare di aver capito: con 87 kg, quanti grammi sono e quanto vale l'arrotondamento per difetto a 2,5 kg?
