window.FestmBoard.getContrastColor = function getContrastColor(red, green, blue) {
    const linear = value => {
        const channel = value / 255;
        return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    };
    const luminance = 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue);
    return luminance > 0.179 ? "#000" : "#fff";
};

window.FestmBoard.createSoundboard = function createSoundboard({ playback, storage, showError, showSuccess, originalColors, getSettings, getHiddenCategories }) {
    const { prepareAudioFile, getWaveformData: extractWaveformData, getContrastColor } = window.FestmBoard;
    const { t } = window.FestmBoard.language;
    const { audioContext, masterGain, playingSounds, playSound, stopSound } = playback;
    const { saveSound } = storage;
    const getWaveformData = (file, points) => extractWaveformData(file, audioContext, points);
    const addButton = document.getElementById("addSoundButton");
    const fileInput = document.getElementById("soundFileInput");
    const soundboard = document.getElementById("soundboard");
    const soundSearch = document.getElementById("soundSearch");
    const swatches = [...document.querySelectorAll("#swatches .swatch")];
    const colorCanvas = document.createElement("canvas");
    colorCanvas.width = colorCanvas.height = 1;
    const colorContext = colorCanvas.getContext("2d", { willReadFrequently: true });
    const colorProbe = document.createElement("span");
    const normalizeColor = (color) => {
        colorProbe.style.color = "";
        colorProbe.style.color = color;
        return colorProbe.style.color;
    };
    const legacyColors = [
        ["#fbe65e", "swatch1"], ["#9de451", "swatch2"], ["#5addc3", "swatch3"],
        ["#5f75da", "swatch4"], ["#f45fc8", "swatch5"], ["#34343a", "swatch6"],
        ["#2e2e2e", "swatch0"], ["#eecc44", "swatch1"], ["#e3b600", "swatch1"],
        ["#ea3d4b", "swatch2"], ["#de8032", "swatch3"], ["#738af2", "swatch4"],
        ["#73bf8c", "swatch6"], ["#a41623", "swatch2"],
        ["#d87c31", "swatch3"], ["#4f66cf", "swatch4"], ["#219ebc", "swatch5"],
        ["#8ecae6", "swatch6"],
    ].map(([color, id]) => [normalizeColor(color), id]);

    function resolveColor(color) {
        if (!color) return "swatch0";
        if (swatches.some(swatch => swatch.id === color)) return color;
        const normalized = normalizeColor(color);
        const legacy = legacyColors.find(([value]) => value === normalized);
        if (legacy) return legacy[1];
        const originalIndex = originalColors.findIndex(value => normalizeColor(value) === normalized);
        if (originalIndex !== -1) return swatches[originalIndex].id;
        const swatch = swatches.find(item => normalizeColor(getComputedStyle(item).backgroundColor) === normalized);
        return swatch ? swatch.id : color;
    }

    function updateTextColor(button) {
        const playButton = button.querySelector(".sound-play");
        colorContext.clearRect(0, 0, 1, 1);
        for (const element of [document.body, button, playButton]) {
            colorContext.fillStyle = getComputedStyle(element).backgroundColor;
            colorContext.fillRect(0, 0, 1, 1);
        }
        const [red, green, blue] = colorContext.getImageData(0, 0, 1, 1).data;
        playButton.style.color = getContrastColor(red, green, blue);
    }

    function updateSoundVisibility(element) {
        const query = soundSearch.value.trim().toLocaleLowerCase();
        const record = element.record;
        const hiddenCategories = getHiddenCategories();
        const filteredOut = record.type !== "divider" && hiddenCategories.has(record.color);
        element.hidden = filteredOut ||
            (!!query && (record.type === "divider" || !record.name.toLocaleLowerCase().includes(query)));
    };

    soundSearch.addEventListener("input", () => {
        for (const element of soundboard.children) updateSoundVisibility(element);
    });

    const searchControl = soundSearch.closest(".search-control");
    const searchButton = document.getElementById("searchButton");

    function setSearchOpen(open) {
        searchControl.classList.toggle("open", open);
        searchButton.setAttribute("aria-expanded", String(open));
        soundSearch.tabIndex = open ? 0 : -1;
        if (open) soundSearch.focus();
    }

    // Keep focus in the box so the button press doesn't blur-and-close it first.
    searchButton.addEventListener("mousedown", (event) => event.preventDefault());
    searchButton.addEventListener("click", () => {
        const open = !searchControl.classList.contains("open");
        if (!open && soundSearch.value) {
            soundSearch.value = "";
            soundSearch.dispatchEvent(new Event("input"));
        }
        setSearchOpen(open);
    });
    soundSearch.addEventListener("keydown", (event) => {
        if (event.key !== "Escape") return;
        soundSearch.value = "";
        soundSearch.dispatchEvent(new Event("input"));
        setSearchOpen(false);
        searchButton.focus();
    });
    // Collapse when focus leaves an empty box; an active filter keeps it open.
    soundSearch.addEventListener("blur", () => {
        if (!soundSearch.value) setSearchOpen(false);
    });

    // Renumber sounds by their current on-screen position and save any that moved.
    function saveOrder() {
        [...soundboard.children].forEach((el, index) => {
            const rec = el.record;
            if (!rec || rec.order === index) return;
            rec.order = index;
            if (rec.type === "divider") {
                storage.saveDivider(rec);
            } else {
                saveSound(rec);   // strips the non-cloneable audio/gainNode fields
            }
        });
    }

    async function loadSounds({ failOnError = false } = {}) {
        let records;
        try {
            records = await storage.getAllSounds();
        } catch (error) {
            if (failOnError) throw error;
            console.error("Could not load sounds:", error);
            showError(window.FestmBoard.language.t("Could not load sounds: {0}", error));
            return;
        }
        // Show them in saved order. Sounds without an order (older ones) fall to
        // the end and keep their getAll() order among themselves.
        records.sort((a, b) => (a.order ?? Infinity) - (b.order ?? Infinity));
        let failedToLoad = false;

        for (const soundData of records) {

            if (soundData.type === "divider") {
                soundboard.appendChild(createDivider(soundData));
                continue;
            }

            let playbackFile;
            try {
                playbackFile = await prepareAudioFile(soundData.file);
            } catch (error) {
                if (failOnError) throw error;
                console.error("Could not read saved sound:", soundData.name, error);
                showError(window.FestmBoard.language.t("File can't be read: {0}", soundData.name));
                failedToLoad = true;
                continue;
            }

            // Generate waveform if this is an older sound
            if (!soundData.waveform || failOnError) {
                const missingWaveform = !soundData.waveform;
                try {
                    const waveform = await getWaveformData(playbackFile);
                    if (missingWaveform) soundData.waveform = waveform;
                } catch (error) {
                    if (failOnError) throw error;
                    console.error("Could not read saved sound:", soundData.name, error);
                    showError(window.FestmBoard.language.t("File can't be read: {0}", soundData.name));
                    failedToLoad = true;
                    continue;
                }
                if (missingWaveform) saveSound(soundData);
            }

            const audio = new Audio(URL.createObjectURL(playbackFile));
            audio.playbackRate = soundData.playbackRate ?? 1;

            const source = audioContext.createMediaElementSource(audio);
            const gainNode = audioContext.createGain();
            source.connect(gainNode);
            gainNode.connect(masterGain);
            gainNode.gain.value = soundData.volume ?? 1;

            const sound = {
                id: soundData.id,
                name: soundData.name,
                file: soundData.file,
                playbackFile: playbackFile,
                volume: soundData.volume ?? 1,
                playbackRate: soundData.playbackRate ?? 1,
                startTime: soundData.startTime,
                endTime: soundData.endTime,
                waveform: soundData.waveform,
                audio: audio,
                source: source,
                gainNode: gainNode,
                color: resolveColor(soundData.color),
                order: soundData.order,
            };

            const button = createSoundButton(sound);

            soundboard.appendChild(button);
            updateTextColor(button);
            if (sound.color !== soundData.color) saveSound(sound);
        }

        if (!failedToLoad) saveOrder(); // do not reorder around sounds that failed to load
    }

    // Make any grid child draggable + reorderable (works for sound cards and dividers).
    function makeReorderable(el) {
        el.draggable = true;

        el.addEventListener("dragstart", (event) => {
            event.dataTransfer.effectAllowed = "move";
            el.classList.add("dragging");
        });

        el.addEventListener("dragend", () => {
            el.classList.remove("dragging");
            saveOrder();
        });

        el.addEventListener("dragover", (event) => {
            event.preventDefault();
            const dragging = document.querySelector(".dragging");
            if (!dragging || dragging === el) return;

            const rect = el.getBoundingClientRect();
            const after = event.clientX > rect.left + rect.width / 2;
            const referenceNode = after ? el.nextSibling : el;

            if (referenceNode === dragging) return;             // dropping onto itself
            if (dragging.nextSibling === referenceNode) return; // already in that slot

            animateReorder(dragging, referenceNode);
        });
    }

    // A full-width row break. Draggable and persisted just like a sound card.
    function createDivider(record) {
        const divider = document.createElement("div");
        divider.className = "divider";
        divider.record = record;          // reverse link, used by saveOrder()
        updateSoundVisibility(divider);
        makeReorderable(divider);

        divider.addEventListener("dblclick", () => {   // double-click removes it
            storage.deleteRecord(record.id);
            divider.remove();
        });

        return divider;
    }

    function createSoundButton(sound) {
        const button = document.createElement("div");

        button.className = "sound-button";
        makeReorderable(button);

        const playButton = document.createElement("button");
        playButton.type = "button";
        playButton.className = "sound-play";
        const soundName = document.createElement("span");
        soundName.className = "sound-name";
        soundName.textContent = sound.name;
        playButton.appendChild(soundName);

        const settingsButton = document.createElement("button");
        settingsButton.type = "button";
        settingsButton.className = "sound-editor";
        window.FestmBoard.language.bind(settingsButton, "aria-label", "Open waveform editor");
        const editorIcon = document.createElement("img");
        editorIcon.src = "icons/soundboard/Caret_Down_MD.svg";
        editorIcon.alt = "";
        editorIcon.setAttribute("aria-hidden", "true");
        settingsButton.appendChild(editorIcon);
        button.append(playButton, settingsButton);

        sound.button = button;
        button.record = sound;   // reverse link, used by saveOrder()
        updateSoundVisibility(button);
        const swatch = swatches.find(item => item.id === sound.color);
        button.style.setProperty("--marker-color", swatch ? `var(--${swatch.id})` : sound.color);
        button.addEventListener("mouseenter", () => updateTextColor(button));
        button.addEventListener("mouseleave", () => updateTextColor(button));

        sound.audio.addEventListener("timeupdate", () => {
            if ((playingSounds.has(sound) || sound.fading) && sound.endTime != null &&
                sound.audio.currentTime >= sound.endTime) {
                stopSound(sound, sound.startTime ?? 0, sound.fading);
            }
        });

        sound.audio.addEventListener("ended", () => {
            if (!sound.audio.ended) return;
            if (sound.fading) {
                stopSound(sound, sound.startTime ?? 0, true);
                return;
            }
            playingSounds.delete(sound);
            button.classList.remove("playing");
            getSettings().updatePlayPauseIcon();
        });

        sound.audio.addEventListener("loadedmetadata", () => {
            if (getSettings().sound === sound) {
                getSettings().updateZoomControls(sound);
                getSettings().layoutHandles(sound);
                getSettings().updateLabels(sound);
                getSettings().refreshPlayhead();
            }
        });

        settingsButton.addEventListener("click", () => {
            const openForThisSound = !getSettings().hidden && getSettings().sound === sound;

            if (openForThisSound) {
                // Already showing this sound → close it.
                getSettings().close();
            } else {
                // Closed, or showing another sound → open/switch to this one.
                getSettings().openSettings(sound);
            }
        });

        playButton.addEventListener("click", () => {

            // Clicking the sound that is currently playing
            if (playingSounds.has(sound)) {
                stopSound(sound, sound.startTime ?? 0, false, Number(document.getElementById("fadeOut").value));
                return;
            }

            playSound(sound, sound.startTime ?? 0);
            if (!getSettings().hidden) getSettings().openSettings(sound);
        });

        return button;
    }

    const dragOverlay = document.getElementById("dragOverlay");

    window.addEventListener("dragenter", (event) => {
        if (event.dataTransfer.types.includes("Files")) dragOverlay.hidden = false;
    });

    window.addEventListener("dragleave", (event) => {
        if (!event.relatedTarget) dragOverlay.hidden = true;
    });

    soundboard.addEventListener("dragover", (event) => {
        event.preventDefault();
        if (!event.dataTransfer.types.includes("Files")) {
            event.dataTransfer.dropEffect = "move";
        }
    });
    soundboard.addEventListener("drop",     (event) => event.preventDefault());

    window.addEventListener("dragover", (event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        dragOverlay.hidden = false;
        event.dataTransfer.dropEffect = "copy";
    });

    window.addEventListener("drop", (event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        dragOverlay.hidden = true;
        addSoundFiles([...event.dataTransfer.files]);
    });

    function animateReorder(dragging, referenceNode) {
        const items = [...soundboard.children];
        const firstRects = new Map(items.map(el => [el, el.getBoundingClientRect()])); // FIRST

        soundboard.insertBefore(dragging, referenceNode);                              // move

        for (const el of soundboard.children) {
            if (el === dragging) continue;                 // the dragged one follows the cursor
            const firstRect = firstRects.get(el);
            if (!firstRect) continue;
            const lastRect = el.getBoundingClientRect();   // LAST
            const dx = firstRect.left - lastRect.left;
            const dy = firstRect.top  - lastRect.top;
            if (!dx && !dy) continue;                      // didn't move, skip
            el.animate(                                    // INVERT → PLAY
                [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "translate(0,0)" }],
                { duration: 150, easing: "ease" }
            );
        }
    }

    addButton.addEventListener("click", () => {
        fileInput.click();
    });

    const addDividerButton = document.getElementById("addDividerButton");

    addDividerButton.addEventListener("click", () => {
        const record = { id: crypto.randomUUID(), type: "divider" };
        soundboard.prepend(createDivider(record));
        saveOrder();
    });

    fileInput.addEventListener("change", () => {
        const files = [...fileInput.files];
        fileInput.value = "";   // reset so re-selecting the same files fires "change" again
        addSoundFiles(files);
    });

    async function addSoundFiles(files) {
        for (const file of files) {
            if (!/\.(mp3|wav|flac|aiff|aif)$/i.test(file.name)) {
                console.warn("Unsupported file type:", file.name);
                showError(window.FestmBoard.language.t("Unsupported file type. Try with MP3, WAV, FLAC or AIFF: {0}", file.name));
                continue;
            }
            let playbackFile;
            let waveform;
            try {
                playbackFile = await prepareAudioFile(file);
                waveform = await getWaveformData(playbackFile);
            } catch (error) {
                console.error("Could not read file:", file.name, error);
                showError(t("Audio file could not be added (it may be corrupted or unsupported): {0}", file.name));
                continue;
            }
            try {
                addSound(file, playbackFile, waveform);
            } catch (error) {
                console.error("Could not add sound:", file.name, error);
                showError(window.FestmBoard.language.t("Could not add sound: {0}", file.name));
            }
        }
    }

    function addSound(file, playbackFile, waveform) {
        const sound = {
            id: crypto.randomUUID(),
            name: file.name.replace(/\.[^/.]+$/, ""),
            file: file,
            playbackFile: playbackFile,
            volume: 1,
            playbackRate: 1,
            startTime: 0,
            endTime: null,
            waveform: waveform,
            color: "swatch0",
            order: soundboard.children.length   // append at the end
        };

        saveSound(sound, () => showSuccess(t("Sound added successfully.")));

        const audio = new Audio(URL.createObjectURL(playbackFile));

        const source = audioContext.createMediaElementSource(audio);
        const gainNode = audioContext.createGain();

        source.connect(gainNode);
        gainNode.connect(masterGain);

        gainNode.gain.value = sound.volume ?? 1;   // starting level

        sound.audio = audio;
        sound.source = source;
        sound.gainNode = gainNode;   // store it so we can automate it later

        const button = createSoundButton(sound);
        soundboard.appendChild(button);
        updateTextColor(button);
    }

    function refreshVisibility() {
        for (const element of soundboard.children) updateSoundVisibility(element);
    }

    return { loadSounds, refreshVisibility, updateSoundVisibility, updateTextColor };
}
