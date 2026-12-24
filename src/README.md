# Arbejd med Ladeblik

[← Tilbage til brugervejledningen](../README.md)

## Kør lokalt

Åbn `src/index.html` i en browser for at arbejde direkte med kildefilerne. Du kan også åbne den færdige `index.html` fra projektets rod. Begge kan køre uden netadgang. Browseren kan behandle lokale filer som separate lagringssteder. Brug **Gem fil** til at flytte data mellem dem.

| Fil | Indhold |
| --- | --- |
| [model.js](model.js) | Beregninger, decimaler, år, sikkerhedskopier og eksempeltal |
| [app.js](app.js) | Tabel, graf, dialoger, filhåndtering og lokal lagring |
| [style.css](style.css) og [index.html](index.html) | Layout til mobil og computer |
| [build.cjs](build.cjs) | Samler koden, billedet, ikonet og skrifttyperne i én HTML-fil |
| [test.cjs](test.cjs) | Automatiske test med fiktive tal |

## Byg og test

Brug Node.js 20 eller nyere. Der er ingen pakker at installere. Kør fra projektets rod.

```sh
node src/build.cjs
node --test src/test.cjs
```

Ret kildefilerne i `src/`. Gem den nybyggede `index.html` i roden sammen med dine rettelser. Testen opdager, hvis filerne ikke stemmer overens.

## Udgivelse

På en almindelig webserver skal du blot lægge den færdige HTML-fil i den ønskede mappe. På GitHub Pages kan du [udgive fra roden af main](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site). Der er ingen serverkode eller database.

Ved skift af domæne eller projektnavn skal du rette de absolutte links i projektets README og `og:image` i [kildens HTML](index.html). Placér [Ladeblik.jpg](../Ladeblik.jpg) ved siden af den færdige HTML-fil til brug ved deling. Kør derefter build og test.

## Data

Browseren gemmer en lokal kopi for hver adresse. Den almindelige visning og `index.html` i samme mappe bruger samme nøgle. Eksemplet åbnes med `?demo=1` og bruger kun midlertidige tal. Delingsknappen udelader både forespørgselsparametre og fragmenter.

Sikkerhedskopier bruger JSON-format version 1 med år, 12 månedsfelter, udbydere og valgt udbyder. Hver fil kan fylde op til 5 MB ved indlæsning. I månedsfelterne betyder `null` ukendt og `0` en faktisk værdi. Hold private filer uden for projektmappen.

Skrifttypen Inter er medtaget lokalt under [SIL Open Font License 1.1](OFL.txt). Bilillustrationen og delingsbilledet er lavet med billedgenerering. Skærmbilledet viser beregnerens eksempel.
