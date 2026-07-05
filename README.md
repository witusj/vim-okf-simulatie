# VIM · OKF-simulatie

Fictieve simulatie voor onderwijsdoeleinden: hoe een AI-triage-agent voor
VIM-meldingen (Veilig Incidenten Melden) zou werken bovenop een data lake,
een semantische laag/ontologie en een Google OKF-kennisbundel.

Stack: `data lake → semantische laag (ontologie) → Google OKF → AI-agent → rapportage`.

## Lokaal draaien

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
npm run preview
```

## Belangrijk: geen echte AI-calls in productie

De agent-triage en de bestuurssamenvatting proberen de Anthropic API rechtstreeks
vanuit de browser aan te roepen. Er zit **geen API-key** in deze code — dat zou een
publiek gehoste statische site onveilig maken (iedereen kan de key uit de
gebundelde JS halen). Die aanroep faalt dus altijd, en de app valt automatisch
terug op een regelgebaseerde triage-logica (zichtbaar aan het label `fallback`
in de UI). Voor een demo werkt dit prima; voor een echte live AI-koppeling is een
backend/proxy nodig die de API-key server-side bewaart.

## Deployen naar GitHub Pages

Bij elke push naar `main` bouwt en publiceert de workflow in
`.github/workflows/deploy.yml` de site automatisch naar GitHub Pages
(via GitHub Actions, `actions/deploy-pages`). Zet **Settings → Pages → Source**
op **GitHub Actions** om dit te activeren.
