<p align="center">
  <a href="https://wantedlange.github.io/Ladeblik/"><img src="Ladeblik.jpg" width="720" alt="Ladeblik – Kan Clever betale sig?"></a>
</p>

<h1 align="center">Ladeblik</h1>
<p align="center">
  <strong><a href="https://wantedlange.github.io/Ladeblik/">Åbn beregneren</a></strong> ·
  <a href="https://wantedlange.github.io/Ladeblik/?demo=1">Prøv et eksempel</a> ·
  <a href="https://wantedlange.github.io/Ladeblik/#admin">Admin / Satser</a>
</p>

Hvor meget betaler du egentlig for en kWh med Clever One? Indtast dit forbrug og din regning for hver måned. Ladeblik regner din kWh-pris ud og viser, hvad det samme forbrug ville have kostet hos de udbydere, du vælger.

Du kan bruge Ladeblik på mobil og computer uden at oprette en konto.

## Prøv det på 30 sekunder

1. Åbn [eksemplet med fiktive priser](https://minifido.github.io/Ladeblik/?demo=1). I januar koster Clever 900 kr. for 300 kWh. Det er **3,00 kr./kWh**.
2. Ved 3,50 kr./kWh ville lynladning have kostet 1.050 kr. Clever er **150 kr. billigere**.
3. Ret januars forbrug til **200 kWh**. Nu koster lynladning 700 kr., og Clever er **200 kr. dyrere**. Vælg **Brug egne tal**, når du er klar. Eksemplet gemmer ingen ændringer.

[![Ladeblik med eksempeltal, månedlige prisforskelle og en graf over kWh-priser](src/ladeoversigt.jpg)](https://minifido.github.io/Ladeblik/?demo=1)

## Automatisk beregning & Admin-modul (Satser)

Denne fork tilføjer automatisk beregning af månedens Clever-regning ud fra månedens faste abonnement og variable energitillæg:

> **Clever-regning** = Abonnement (kr./md.) + (kWh × energitillæg i kr./kWh)

- **Central satsfil på GitHub:** Alle månedlige satser ligger i [`clever-rates.json`](clever-rates.json) i roden af repoet, så alle kan opdatere satserne via commit eller Pull Request på GitHub. På GitHub Pages hentes filen automatisk ved indlæsning, så opdateringer slår igennem med det samme.
- **Manuel overskrivning:** Indtast blot dine kWh, så beregnes Clever-beløbet automatisk (markeret med `Auto`). Du kan stadig overskrive et beløb manuelt for enkelte måneder og klikke **↺ Auto** for at vende tilbage.
- **Admin-modul:** Klik på **Satser** i toppen (eller åbn `#admin`) for at redigere abonnement (med/uden ladeboks), energitillæg, 00–06 spotpriser/afgifter og netselskaber, se live-forhåndsvisning i beregneren og kopiere/downloade den opdaterede `clever-rates.json` eller åbne filen direkte til redigering på GitHub.
- **Sammenligning med Rå elpris (00–06 + udeladning):** Vælg **Rå elpris** i sammenligningen for at sammenligne Clever One med hjemmeladning til gennemsnitlig 00–06 spotpris (hentet fra Energi Data Service for DK1/DK2) + valgt netselskabs lavlast-nettarif + Energinet-tariffer + elafgift (evt. minus elafgiftsrefusion) + elselskabets tillæg (alt inkl. moms). Sæt en fælles procent og pris for udeladning (standard `3,99 kr./kWh`) i toppen, og ret evt. enkeltmåneder direkte i tabellen. Udeladning påvirker kun Rå elpris, da det er inkluderet i Clever One.
- **Automatisk opdatering af spotpriser:** En månedlig GitHub Action (`.github/workflows/update-spot-prices.yml`) henter automatisk opdaterede 00–06 spotpriser ind i `clever-rates.json`.

## Brug dine egne tal

1. **Vælg år.** Første gang starter du med en tom oversigt for 2026. Hvert år har sine egne tal og udbydere.
2. **Find kWh og beløb.** Brug måneden, hvor du ladede. Medregn abonnement og eventuelle tillæg på Clever-regningen.
3. **Tilføj en udbyder.** Vælg pris pr. kWh med eventuelt abonnement eller en fast månedspris. Udfyld hele året på én gang, eller skriv prisen måned for måned.
4. **Se forskellen.** Grøn betyder, at Clever er billigere. Rød betyder, at Clever er dyrere. Klik på en anden udbyder for at skifte sammenligning. Grafen kan vise kWh, kr. eller kr./kWh.

Ladeblik henter ingen priser automatisk. Hvis du sammenligner lynladning, så brug prisen for den ladetype og betalingsaftale, du ville have valgt. Har du ladet til flere priser i en måned, kan du dele den samlede pris for opladningerne med det samlede antal kWh. Tilføj kun et abonnement særskilt, hvis det ikke allerede indgår i beløbet.

<details>
<summary><strong>Hvordan regner Ladeblik?</strong></summary>

| Resultat | Beregning |
| --- | --- |
| Clever pr. kWh | Månedens samlede Clever-beløb divideret med månedens kWh |
| Årets gennemsnit | Samlet betaling divideret med samlet forbrug for måneder med begge tal |
| Alternativ med forbrugspris | kWh gange månedens kWh-pris plus eventuelt abonnement |
| Alternativ med fast pris | Den indtastede månedspris |
| Forskel | Alternativets pris minus Clever-beløbet. Et positivt beløb er din besparelse med Clever. |

Kun måneder med forbrug, Clever-beløb og en pris hos den valgte udbyder tæller med i den direkte sammenligning. Derfor kan antallet af måneder variere mellem udbydere.

Lad feltet stå tomt, når et tal mangler. Skriv 0, når tallet faktisk er nul. Ved 0 kWh står der en streg i stedet for en kWh-pris. Betalingen tæller stadig med i årsgennemsnittet, hvis der er forbrug i andre udfyldte måneder.

</details>

## Gem og del

| Du vil … | Sådan gør du |
| --- | --- |
| Fortsætte næste måned | Åbn samme adresse i samme browserprofil. Tal gemmes automatisk, når browseren tillader det. |
| Tage en sikkerhedskopi | **Gem fil** henter alle år og udbydere i en ny, dateret JSON-fil. Gem den privat. |
| Flytte til en ny enhed | Vælg **Indlæs fil**, åbn din JSON-fil og vælg år. Du får besked, før eksisterende år erstattes. |
| Bruge et regneark | **Hent CSV** eksporterer det valgte år. Brug JSON, når du vil tilbage til Ladeblik. |
| Starte forfra | **Nulstil** under tabellen rydder det valgte år inklusive udbydere. Andre år bevares. |
| Sende beregneren til andre | **Kopiér link** nederst på webudgaven deler kun adressen. Dine tal følger ikke med. |

**Dine tal bliver i browseren.** Ladeblik sender hverken indtastninger eller indlæste filer til en server. Andre med adgang til samme browserprofil kan se tallene. Hvis du rydder browserdata, bruger privat browsing eller skifter enhed, kan tallene forsvinde. Gem derfor en fil, når du har opdateret dem.

## Offline og kildekode

[Hent beregneren](https://github.com/MiniFido/Ladeblik/releases/latest/download/Ladeblik.html) og åbn den hentede HTML-fil i en moderne browser. Alt til selve beregneren ligger i den ene fil. Ved skift til en ny version kan du flytte dine tal med **Gem fil** og **Indlæs fil**. Se alle [udgivelser](https://github.com/MiniFido/Ladeblik/releases).

[Se kildekode, test og vejledning til egen server](src/README.md) · [Meld en fejl eller foreslå en forbedring](https://github.com/MiniFido/Ladeblik/issues)

Brug fiktive tal i fejlmeldinger. Del aldrig din regning eller sikkerhedskopi i en offentlig sag.

---

Ladeblik er et uafhængigt projekt af [MiniFido](https://github.com/MiniFido). Det er ikke tilknyttet Clever eller andre ladeudbydere.
