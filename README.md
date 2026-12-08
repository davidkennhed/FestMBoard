# FestMBoard

En soundboard som körs direkt i webbläsaren (jag använder Chrome).

## Hur man kör

### index.html
Lättast är att bara öppna `index.html` i webbläsaren. Till de som inte gjort iprogen ännu, så betyder det att högerklicka på filen `index.html`, tryck `Copy path` och klistra in i URL:boxen i Chrome.

### Kör på localhost

Du behöver inte npm. Om du har Python 3 installerat, öppna en terminal i
projektmappen och kör:

```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

Öppna sedan [http://localhost:8000](http://localhost:8000) i webbläsaren.
Stoppa servern med Ctrl+C / Cmd+C i terminalen.

Teckensnitten Annonce och Apple Garamond laddas från mappen `fonts`, så den
behöver följa med när projektet delas.

OBS! Webbläsaren sparar soundboards separat för olika adresser och portar. Exportera
din befintliga soundboard och importera den på localhost om du vill ta med den.

### Spara och säkerhetskopiera

Din soundboard sparas i webbläsaren. Med "Export soundboard" kan du säkerhetskopiera ljud, dividers och deras ordning till en fil och senare återställa den med "Import soundboard". Om soundboarden inte är tom ersätter importen alla ljud och dividers efter bekräftelse. Om den importerade soundboarden inte kan läsas in återställs den tidigare soundboarden. Äldre säkerhetskopior kan också importeras, men innehåller inte dividers.

### Kodstruktur

`app.js` startar appen och kopplar ihop `language.js`, `storage.js`, `audiofile.js`,
`playback.js`, `soundboard.js`, `settings-panel.js` och `backup.js`.
Filerna laddas i ordning via `index.html`.

### Importera hel soundboard

Vill du kolla att allt fungerar, eller bara gillade ljuden jag använde på n0g, kan du importera mina ljud genom att klicka på "Import soundboard" och använda den här filen --> [davids-soundboard](https://drive.google.com/file/d/10w5BXdDmMWBXy4cwWA6dvzK_dyUnakcF/view?usp=sharing).
Vill du kika på Matildas (lmj100000) soundboard från n0g 2026 så finns den här --> [n0g_2026_sounds](https://drive.google.com/file/d/1i6Ln0mmN9tE5_KWUJ_tafdwzK-pmKebv/view?usp=drive_link).
(HUGE SHOUTOUT TILL LMJ för att jag kunde använda hennes kod som språngbräda!!!)

### Lägga till egna ljud

Klicka på "Add sound" och välj en eller flera ljudfiler i MP3-, WAV-, FLAC- eller okomprimerat AIFF-format, eller dra och släpp dem var som helst på sidan. De ska då dyka upp som varsin box.

### Spela upp

- Klicka på en ruta för att spela. Klicka igen för att stoppa just det ljudet.
- Knappen "SILENCE" bredvid logotypen visas när ljud spelas eller tonas ut och stoppar alla ljud direkt.
- Mellanslag spelar och pausar det ljud som senast markerades.

### Globala inställningar

Klicka på kugghjulet högst upp till höger:

- "Master volume" justerar volymen för alla ljud utan att ändra ljudens individuella volymer.
- "Fadeout time" styr uttoningen (0–3 sekunder) när du klickar på en spelande ruta för att stoppa ljudet. Vid 0 stoppas det direkt.
- "Mono / Poly" väljer om ett eller flera ljud kan spelas samtidigt. Poly är standard; när du byter till Mono fortsätter det senast startade ljudet som fortfarande spelas. Till mina musikproducent-människor: se Mono som Legato mode i en synt.
- "Normal / Compact" väljer mellan vanliga rutor och mindre rektanglar utan mellanrum eller rundade hörn. I Compact-läget döljs knappen för ljudets inställningar, växla till Normal för att öppna dem.
- "Language" växlar mellan svenska och engelska. Språket sparas lokalt i webbläsaren och ingår inte i soundboardexporten.
- "Colour palette" byter färgerna på alla rutor som använder färgrutorna. Under menyn visas färgernas hexkoder och du kan skriva en kategorietikett för varje färg. Klicka på en färgruta och välj en färg eller skriv en hexkod i rutan som öppnas; bekräfta för att spara färgerna som paletten "Custom" utan att ändra originalpaletten. När du redigerar en annan palett ersätts den tidigare Custom-paletten med en kopia av den valda paletten. Etiketterna sparas separat för varje palett och kopieras till Custom när den skapas från en annan palett. Palett, etiketter och uttoning sparas lokalt i webbläsaren och ingår inte i soundboardexporten.
- Paletten "Original" använder färgerna `--swatch0`–`--swatch6` i `style.css`.

### Inställningar

Klicka på pilen (⬇️) längst ner på en ruta. Då öppnas inställningspanelen längst ner:

- Klippa: dra i de vita strecken för att bestämma start och slut.
- Zooma vågformen: använd + och −, rulla uppåt/nedåt eller nyp med pekplattan över vågformen. Rulla åt sidan för att flytta vyn, eller dra i översikten och dess kanter.
- Uppspelningshastighet: använd reglaget för att välja 0.5x, 1x eller 1.5x för ljudet. Hastigheten sparas med ljudet och följer med vid export och import.
- Volym: det finns ett reglage längst till höger för att justera volymen.
- Färg: klicka på en färgruta för att ge boxen en färg, kan vara trevligt för att organisera ljud. Den valda färgrutan har en vit ram. Nya rutor får den första färgen som standard. Rutorna följer färgrutornas färger när paletten ändras, och textfärgen anpassas efter bakgrunden.
- Byta namn på ljud: klicka på titeln (i inställningspanelen), skriv, och tryck enter (eller klicka utanför).
- Knappar: ↺ spelar från början, ▶/⏯ spelar och pausar, ■ stoppar det valda ljudet, 🗑 tar bort ljudet, × stänger panelen.
- När ett ljud tas bort visas en bekräftelse med filnamnet. För äldre importerade backuper där filnamnet saknas visas ljudets sparade namn.

### Organisera

- Sökfältet högst upp filtrerar ljuden direkt efter namn. Rensa sökningen för att visa hela soundboarden igen.
- Kategorifiltret döljer valda färgkategorier men behåller dividers synliga.
- Dra rutorna för att ändra ordning.
- "Add divider" lägger in ett streck/radbrytning så att du kan dela upp ljuden i grupper. Dividers läggs till högst upp på sidan och går också att dra runt. Dubbelklicka på dividern för att ta bort den.

Har ni några frågor kan ni alltid skriva privat! Ha kul :)
