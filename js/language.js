window.FestmBoard.language = (() => {
    const swedish = {
        "Add sound": "Lägg till ljud",
        "SILENCE": "TYSTNAD",
        "Add divider": "Lägg till avdelare",
        "Import soundboard": "Importera soundboard",
        "Import soundboard?": "Importera soundboard?",
        "Import": "Importera",
        "Export soundboard": "Exportera soundboard",
        "Search sounds": "Sök ljud",
        "Search": "Sök",
        "Filter categories": "Filtrera kategorier",
        "Filter": "Filter",
        "Show all": "Visa alla",
        "Settings": "Inställningar",
        "Master volume": "Huvudvolym",
        "Fadeout time": "Uttoningstid",
        "Pad stop fade": "Uttoning när ljudet stoppas",
        "Playback mode": "Uppspelningsläge",
        "Playback speed": "Uppspelningshastighet",
        "What's this?": "Vad är detta?",
        "Mono: Only one sound plays at a time. Starting another stops the current sound.": "Mono: Bara ett ljud spelas åt gången. När ett annat startas stoppas det nuvarande ljudet.",
        "Poly: Multiple sounds can play at the same time.": "Poly: Flera ljud kan spelas samtidigt.",
        "Viewing mode": "Visningsläge",
        "Normal": "Normal",
        "Compact": "Kompakt",
        "Language": "Språk",
        "Colour palette": "Färgpalett",
        "Edit colour": "Redigera färg",
        "Colour": "Färg",
        "Hex code": "Hexkod",
        "Confirm": "Bekräfta",
        "Enter a valid hex colour, such as #AABBCC.": "Ange en giltig hexkod, till exempel #AABBCC.",
        "Cancel": "Avbryt",
        "Play from start": "Spela från början",
        "Play": "Spela",
        "Pause": "Pausa",
        "Stop": "Stoppa",
        "Delete sound": "Ta bort ljud",
        "Delete sound?": "Ta bort ljud?",
        "Delete": "Ta bort",
        "Close settings": "Stäng inställningar",
        "Volume": "Volym",
        "Zoom out waveform": "Zooma ut vågformen",
        "Zoom in waveform": "Zooma in vågformen",
        "Waveform overview": "Översikt över vågformen",
        "Visible waveform position": "Synlig position i vågformen",
        "Visible waveform start": "Synlig början av vågformen",
        "Visible waveform end": "Synligt slut på vågformen",
        "Drag and drop": "Dra och släpp filer",
        "Dismiss error": "Stäng felmeddelande",
        "Dismiss confirmation": "Stäng bekräftelse",
        "Category name": "Kategorinamn",
        "Add category name": "Lägg till kategorinamn",
        "Rename category {0}": "Byt namn på kategorin {0}",
        "Edit colour {0}, {1}": "Redigera färg {0}, {1}",
        "Category": "Kategori",
        "Category for {0}": "Kategori för {0}",
        "Open waveform editor": "Öppna vågformsredigeraren",
        "Selected length: {0} s": "Vald längd: {0} s",
        "Length: {0} s": "Längd: {0} s",
        "Start: {0} s": "Start: {0} s",
        "End: {0} s": "Slut: {0} s",
        "{0} to {1}": "{0} till {1}",
        "{0} seconds": "{0} sekunder",
        "Audio not ready": "Ljudet är inte klart",
        "Could not load global settings.": "Kunde inte läsa in globala inställningar.",
        "Could not save global settings.": "Kunde inte spara globala inställningar.",
        "Could not load custom palette.": "Kunde inte läsa in den anpassade paletten.",
        "Database error: {0}": "Databasfel: {0}",
        "Close other soundboard tabs to finish loading.": "Stäng andra soundboardflikar för att slutföra inläsningen.",
        "Could not save sound: {0}": "Kunde inte spara ljudet: {0}",
        "Import failed: {0}": "Importen misslyckades: {0}",
        "Export failed: {0}": "Exporten misslyckades: {0}",
        "Could not load sounds: {0}": "Kunde inte läsa in ljud: {0}",
        "File can't be read: {0}": "Filen kan inte läsas: {0}",
        "Unsupported file type. Try with MP3, WAV, FLAC or AIFF: {0}": "Filtypen stöds inte. Prova MP3, WAV, FLAC eller AIFF: {0}",
        "Could not add sound: {0}": "Kunde inte lägga till ljudet: {0}",
        "Audio file could not be added (it may be corrupted or unsupported): {0}": "Ljudfilen kunde inte läggas till (den kan vara skadad eller inte stödjas): {0}",
        "Could not import soundboard: {0}": "Kunde inte importera soundboard: {0}",
        "Invalid or incomplete soundboard backup.": "Ogiltig eller ofullständig säkerhetskopia av soundboard.",
        "An import is already awaiting recovery.": "En import väntar redan på återställning.",
        "The soundboard changed while importing. Please try again.": "Soundboarden ändrades under importen. Försök igen.",
        "Could not restore previous soundboard: {0}": "Kunde inte återställa den tidigare soundboarden: {0}",
        "Importing will replace all sounds and dividers on this board. Continue?": "Importen ersätter alla ljud och avdelare på den här soundboarden. Vill du fortsätta?",
        "Could not export soundboard: {0}": "Kunde inte exportera soundboard: {0}",
        "Sound added successfully.": "Ljudet har lagts till.",
        "Soundboard imported successfully.": "Soundboard har importerats.",
        "Soundboard exported successfully.": "Soundboard har exporterats.",
        "Could not play sound: {0}": "Kunde inte spela upp ljudet: {0}",
        "Could not zoom waveform: {0}": "Kunde inte zooma vågformen: {0}",
        "Custom": "Anpassad"
    };

    const staticText = {
        "#silenceButton": "SILENCE",
        "#addSoundButton span:last-child": "Add sound",
        "#addDividerButton span": "Add divider",
        "#importButton span": "Import soundboard",
        "#exportButton span": "Export soundboard",
        "#filterPanel h2": "Filter",
        "#showAllButton": "Show all",
        "#globalSettings h2": "Settings",
        "label[for=masterVolume]": "Master volume",
        "label[for=fadeOut]": "Fadeout time",
        "#playbackModeTitle": "Playback mode",
        "#playbackModeHelpButton": "What's this?",
        "#playbackModeHelp p:first-child": "Mono: Only one sound plays at a time. Starting another stops the current sound.",
        "#playbackModeHelp p:last-child": "Poly: Multiple sounds can play at the same time.",
        "#viewMode legend": "Viewing mode",
        "#language legend": "Language",
        "label[for=paletteSelect]": "Colour palette",
        "#colourDialogTitle": "Edit colour",
        "label[for=colourPicker]": "Colour",
        "label[for=colourHex]": "Hex code",
        "#colourConfirm": "Confirm",
        "#colourHexError": "Enter a valid hex colour, such as #AABBCC.",
        "#colourCancel": "Cancel",
        "#deleteDialogTitle": "Delete sound?",
        "#deleteConfirm": "Delete",
        "#deleteCancel": "Cancel",
        "#importDialogTitle": "Import soundboard?",
        "#importDialogMessage": "Importing will replace all sounds and dividers on this board. Continue?",
        "#importConfirm": "Import",
        "#importCancel": "Cancel",
        "#dragOverlay .drag-overlay-frame": "Drag and drop"
    };
    const staticAttributes = {
        "#soundSearch": { "aria-label": "Search sounds", placeholder: "Search" },
        "#searchButton": { "aria-label": "Search sounds" },
        "#filterButton, #filterPanel": { "aria-label": "Filter categories" },
        "#globalSettingsButton, #globalSettings": { "aria-label": "Settings" },
        "#masterVolume": { "aria-label": "Master volume" },
        "#fadeOut": { "aria-label": "Pad stop fade" },
        "#playButton": { "aria-label": "Play from start" },
        "#playPauseButton": { "aria-label": "Play" },
        "#stopButton": { "aria-label": "Stop" },
        "#trashButton": { "aria-label": "Delete sound" },
        "#closeSettings": { "aria-label": "Close settings" },
        "#volumeSlider": { "aria-label": "Volume" },
        "#playbackSpeed": { "aria-label": "Playback speed" },
        "#zoomOut": { "aria-label": "Zoom out waveform" },
        "#zoomIn": { "aria-label": "Zoom in waveform" },
        "#waveformOverview": { "aria-label": "Waveform overview" },
        "#overviewSelection": { "aria-label": "Visible waveform position" },
        "#overviewStart": { "aria-label": "Visible waveform start" },
        "#overviewEnd": { "aria-label": "Visible waveform end" }
    };
    let current = "en";

    function t(key, ...values) {
        const template = current === "sv" ? swedish[key] : key;
        if (template === undefined) throw new Error(`Missing Swedish translation: ${key}`);
        return template.replace(/\{(\d+)\}/g, (_, index) => values[index]);
    }

    function bind(element, attribute, key, ...values) {
        element.setAttribute(`data-language-${attribute}`, JSON.stringify([key, ...values]));
        if (attribute === "text") element.textContent = t(key, ...values);
        else element.setAttribute(attribute, t(key, ...values));
    }

    function apply(language) {
        current = language === "sv" ? "sv" : "en";
        document.documentElement.lang = current;
        for (const [selector, key] of Object.entries(staticText)) {
            document.querySelector(selector).textContent = t(key);
        }
        for (const [selector, attributes] of Object.entries(staticAttributes)) {
            for (const element of document.querySelectorAll(selector)) {
                for (const [attribute, key] of Object.entries(attributes)) element.setAttribute(attribute, t(key));
            }
        }
        for (const [value, key] of [["normal", "Normal"], ["compact", "Compact"]]) {
            const label = document.querySelector(`#viewMode input[value=${value}]`).parentElement;
            label.lastChild.textContent = " " + t(key);
        }
        for (const element of document.querySelectorAll("[data-language-text], [data-language-aria-label], [data-language-placeholder]")) {
            for (const attribute of ["text", "aria-label", "placeholder"]) {
                const data = element.getAttribute(`data-language-${attribute}`);
                if (data) bind(element, attribute, ...JSON.parse(data));
            }
        }
    }

    return { t, bind, apply };
})();
