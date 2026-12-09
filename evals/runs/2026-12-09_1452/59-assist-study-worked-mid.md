```json
{
  "items": [
    {
      "title": "Algoritmo greedy (problema del resto)",
      "body": "`platesFor` è il classico problema del resto: per ogni lato prende sempre il disco più pesante che ci sta ancora (righe 12-16). Con 142,5 kg: (142500 − 20000) / 2 = 61250 g per lato, quindi 25000 + 25000 + 10000 + 1250. Il greedy dà il numero minimo di dischi solo se i tagli sono \"canonici\" (questi lo sono) e se i dischi sono illimitati. Con un inventario finito, per esempio solo due da 25, può fallire o non trovare una soluzione che invece esiste. È la domanda aperta della roadmap. Da studiare: \"change-making problem\" (voce su Wikipedia) e perché il greedy è ottimo solo con sistemi canonici. Per la dimostrazione puoi cercare un thread su cs.stackexchange.com.",
      "source": "ADR-004"
    },
    {
      "title": "Aritmetica in grammi interi e tipo `Grams`",
      "body": "Lavorare in grammi interi (`20_000`, `1_250`) evita gli errori dei float in kg: 0,1 + 0,2 non fa 0,3, e un carico \"quasi\" componibile non verrebbe mai scomposto. Il punto delicato è la divisione a riga 10. Resta intera solo se `total − BAR` è pari. Con carichi multipli di 2500 g il risultato è sempre intero, ma il tipo non lo garantisce. Da studiare: TypeScript Handbook › Everyday Types › Type Aliases, poi i \"branded types\", che servono a distinguere i `Grams` da un `number` qualsiasi. Su MDN guarda `Number.isInteger` e `Number.MAX_SAFE_INTEGER`.",
      "source": "ADR-003"
    },
    {
      "title": "Result come unione discriminata",
      "body": "`ok(...)` e `Result<PlateLoad>` modellano l'esito come valore e non come eccezione: ok, ok con avviso, oppure non valido. Il chiamante deve controllare il campo discriminante prima di leggere i dati, e TypeScript restringe il tipo di conseguenza. Qui conta perché un carico sotto i 20 kg rende `remaining` negativo. Il ciclo allora non aggiunge nulla e il caso \"solo bilanciere\" va segnalato come avviso, non lasciato passare in silenzio. Per il discriminante usa unioni di stringhe, non `enum`, che il type stripping non supporta. Da studiare: TypeScript Handbook › Narrowing › Discriminated unions e \"exhaustiveness checking\" con `never`.",
      "source": "ADR-004, ADR-005"
    }
  ]
}
```
