# Slo AI Subtitle Translator (Gemini Flash)

Stremio addon za vrhunske slovenske podnapise s samodejno izbiro vira (Prioriteta: HR -> IT -> EN) ter Whisper zvočnim virom, poganjano z Google Gemini: prevaja cenejši `gemini-3.1-flash-lite`, like in njihov spol pa enkrat na film določi močnejši `gemini-3.6-flash` (če model pri Googlu ni na voljo, se samodejno uporabi naslednji).

## Glavne funkcionalnosti

1. **Avtomatska izbira vira podnapisov (Prioriteta)**:
   - Sistem samodejno pregleda razpoložljive podnapise na internetu po prioriteti:
     1. **Hrvaški** (`hr` / `srp` / `hrv` / `bos`)
     2. **Italijanski** (`it` / `ita`)
     3. **Angleški** (`en` / `eng`)
   - V Stremio in konzolo takoj izpiše izbran jezik in točno datoteko (npr. `[Subtitles] Izbran jezik za prevod: HRVAŠČINA (film.hr.srt)`).

2. **Natančno čiščenje SDH (Subtitles for the Deaf and Hard of Hearing)**:
   - Samodejno odstrani opise zvokov (`[Music]`, `[Laughs]`, `*gasp*`, `(laughter)`, `♪...♪`) in oznake govorcev (`JOHN:`).
   - Ohrani izključno čisto besedilo dialogov ter nedotaknjeno SRT strukturo (številke in časovne žige).

3. **Vrhunski prevod z Gemini Flash**:
   - **Spolno ujemanje (ona/on)**: spol se določa iz več virov — TMDB zasedba (lik -> spol igralca, pri serijah tudi gostujoči igralci epizode), SDH oznake govorcev v izvirniku (`JOHN:`), slovnične končnice hrvaškega/italijanskega izvirnika (*rekla sam*), AI analiza likov celotnega dialoga (imena, vzdevki, zaimki, sorodstvo) in kontekst prejšnjih podnapisov. Model za vsak podnapis najprej določi spol govorca in nagovorjenega, šele nato prevede (*rekla sem* / *rekel sem*, *Kje si bila?* / *Kje si bil?*).
   - **Hrvaški pomočnik za spol**: ko je vir angleški ali italijanski, addon poišče še hrvaški podnapis istega filma (ne strojno prevedenega), ga časovno poravna z virom in iz hrvaških končnic (*rekla sam*, *gdje si bio?*) za vsak podnapis prebere spol govorca in nagovorjenega. Angleški vir tako dobi oznake `[Govorec: Ženska]` / `[Nagovorjeni: Moški]` namesto ugibanja.
   - **Imena govorcev**: model za vsak podnapis zapiše, kdo govori in komu (`"s"`, `"to"`), spol te osebe pa se nato preveri po analizi likov in po tem, kako je ista oseba označena drugod v filmu.
   - **Lektorski krog za spol**: po prevodu močnejši `ANALYSIS_MODEL` prebere celoten prevod ob izvirniku (in hrvaškem pomočniku) in popravi napačne spolne oblike: govorec, nagovorjeni, omenjene osebe, dvojina (*sva šla / sva šli*) in množina (*smo šli / smo šle*). Sprejmejo se le majhni popravki, da model ne prepiše prevoda.
   - **Kontrolni krog**: addon brez modela primerja spolne oblike v izvirniku in prevodu (*rekla sam* / *rekel sem*, *bile smo* / *bili smo*, *ona je otišla* / *on je odšel*) ter jih s pričakovanim spolom iz analize likov. Sporne vrstice lektor dobi s posebno opombo; če lektorski krog za kakšen del ne uspe, te vrstice pregleda ožji kontrolni krog.
   - **Omejitev vrstic**: Vsak podnapis (cue) je razdeljen na **največ 2 kratki vrstici** (do 42 znakov), prilagojeni za udobno branje na zaslonu (17 CPS).
   - **Naraven pogovorni jezik**: Tekoča, idiomatska slovenščina brez dobesednih prevodov.
   - **Tehnična integriteta**: Točno ohranjeni časovni žigi in številke podnapisov.

4. **Skrbna izbira vira in samodejna sinhronizacija** (`subsync.js`):
   - Če se podnapis v izvornem jeziku na OpenSubtitles ujema s hashem videa, se uporabi neposredno (časovnica je že pravilna).
   - Sicer se kot referenčna časovnica uporabi podnapis v kateremkoli jeziku, ki se ujema s hashem videa. Najboljši kandidati (razvrščeni po imenu izdaje, viru WEB/BluRay, skupini, izdaji Extended ...) se časovno primerjajo z referenco; izbran je tisti z najboljšim potrjenim ujemanjem in samodejno popravljen (zamik in hitrost, npr. 23,976 ↔ 25 fps).
   - Primerjajo se samo časi podnapisov, ne besedilo in ne zvok, zato deluje brez ffmpeg tudi na brezplačnem Renderju.
   - Če noben kandidat ni potrjen, se preveri naslednji jezik; brez reference velja ujemanje imena izdaje.

5. **Ročni ponovni prevod**:
   - Privzeto Stremio/Nuvio dobi **en sam vnos** `Slovenski prevod (AI)`, ki sam izbere vir HR -> IT -> EN. Predvajalniki naložijo vse ponujene podnapise naenkrat, zato bi vsak dodatni vnos sprožil še en plačljiv prevod. Z `SOURCE_LANGUAGE_CHOICES=true` se prikažejo še ločeni vnosi `Prevod iz HR/IT/ANG`, z `MANUAL_CHOICES_PER_LANGUAGE` (npr. 4) pa vnosi `Ponovni prevod iz HR #1: <izdaja>`, ki prevedejo točno ta izvorni podnapis.
   - Če več zahtevkov vodi do istega izvornega podnapisa (npr. `Prevod iz HR` je preklopil na IT, hkrati pa je zahtevan `Prevod iz IT`), se ta prevede samo enkrat.

6. **Shranjevanje rezultata**:
   - Prevedeni slovenski podnapisi se trajno shranijo v `.sl.srt` datoteke na disk v predpomnilnik (`CACHE_DIR`).

## Lokalni zagon

Za zagon na Windows računalniku preprosto zaženite **`start-local.bat`** ali:

```sh
npm install
npm test
GEMINI_API_KEY=... TMDB_API_KEY=... OPENSUBTITLES_API_KEY=... node index.js
```

Povezava za Stremio:
`http://127.0.0.1:7002/manifest.json`

## Render namestitev

V Renderju nastavite okoljske spremenljivke:
- `GEMINI_API_KEY` (vaš Gemini API ključ)
- `GEMINI_MODEL` (model za prevajanje, privzeto `gemini-3.1-flash-lite`)
- `ANALYSIS_MODEL` (model za analizo likov in spolov, privzeto `gemini-3.6-flash`)
- `TMDB_API_KEY` (brezplačni ključ na themoviedb.org)
- `OPENSUBTITLES_API_KEY` (OpenSubtitles REST API ključ)
- `PUBLIC_BASE_URL` (npr. `https://stremio-slo-ai-addon.onrender.com`)
- neobvezno: `SUBTITLE_SYNC` (`false` izklopi sinhronizacijo), `SYNC_MAX_CANDIDATES` (privzeto 3), `SYNC_DOWNLOAD_BUDGET` (privzeto 6 prenosov na prevod), `MANUAL_CHOICES_PER_LANGUAGE` (privzeto 0), `SOURCE_LANGUAGE_CHOICES` (`true` doda ločene vnose za HR/IT/ANG), `GENDER_HELPER` (`false` izklopi hrvaškega pomočnika), `GENDER_HELPER_MAX_DOWNLOADS` (privzeto 2), `GENDER_REVIEW` (`false` izklopi lektorski in kontrolni krog), `GENDER_PROOFREAD` (`false`: namesto celotnega prevoda se pregledajo le sporne vrstice), `GENDER_PROOFREAD_BATCH` (privzeto 120 vrstic na klic), `GENDER_REVIEW_MAX_CUES` (privzeto 400 popravkov na film)
