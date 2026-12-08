(() => {
    const { createStorage, createPlayback, createSettingsPanel, createSoundboard, setupBackup, getContrastColor } = window.FestmBoard;
    const { t, bind, apply: applyLanguage } = window.FestmBoard.language;

    const globalSettingsButton = document.getElementById("globalSettingsButton");
    const globalSettings = document.getElementById("globalSettings");
    const playbackModeHelpButton = document.getElementById("playbackModeHelpButton");
    const playbackModeHelp = document.getElementById("playbackModeHelp");
    const polyMode = document.getElementById("polyMode");
    const compactMode = document.getElementById("compactMode");

    function setPlaybackModeHelpOpen(open) {
        playbackModeHelp.hidden = !open;
        playbackModeHelpButton.setAttribute("aria-expanded", String(open));
    }

    function setGlobalSettingsOpen(open) {
        if (!open) {
            closeColourDialog();
            setPlaybackModeHelpOpen(false);
        }
        globalSettings.hidden = !open;
        globalSettingsButton.setAttribute("aria-expanded", String(open));
    }

    playbackModeHelpButton.addEventListener("click", () => {
        setPlaybackModeHelpOpen(playbackModeHelp.hidden);
    });
    globalSettingsButton.addEventListener("click", () => {
        setGlobalSettingsOpen(globalSettings.hidden);
    });
    document.addEventListener("click", (event) => {
        if (colourDialog.open && !colourDialog.contains(event.target) && event.target !== editingSwatch) {
            closeColourDialog();
        }
        if (!document.getElementById("globalSettingsContainer").contains(event.target) &&
            !colourDialog.contains(event.target)) {
            setGlobalSettingsOpen(false);
        }
    });
    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && !globalSettings.hidden && !colourDialog.open) {
            if (!playbackModeHelp.hidden) {
                setPlaybackModeHelpOpen(false);
                playbackModeHelpButton.focus();
                return;
            }
            setGlobalSettingsOpen(false);
            globalSettingsButton.focus();
        }
    });
    document.getElementById("playbackMode").addEventListener("change", () => {
        if (!polyMode.checked) {
            const keep = playback.playingSounds.has(playback.activeSound)
                ? playback.activeSound : [...playback.playingSounds].at(-1);
            playback.stopOtherSounds(keep);
        }
    });
    document.getElementById("viewMode").addEventListener("change", () => {
        document.getElementById("soundboard").classList.toggle("compact", compactMode.checked);
    });

    function showNotification(message, type) {
        const notification = document.createElement("div");
        notification.className = `notification ${type}-notification`;
        notification.setAttribute("role", type === "error" ? "alert" : "status");
        const text = document.createElement("span");
        text.textContent = message;
        const close = document.createElement("button");
        close.type = "button";
        bind(close, "aria-label", type === "error" ? "Dismiss error" : "Dismiss confirmation");
        const closeIcon = document.createElement("img");
        closeIcon.src = "icons/soundwave/Exit.svg";
        closeIcon.alt = "";
        closeIcon.setAttribute("aria-hidden", "true");
        close.appendChild(closeIcon);
        notification.append(text, close);
        document.getElementById("errorNotifications").appendChild(notification);
        const timer = setTimeout(() => notification.remove(), 5000);
        close.addEventListener("click", () => {
            clearTimeout(timer);
            notification.remove();
        });
    }

    function showError(message) {
        showNotification(message, "error");
    }

    function showSuccess(message) {
        showNotification(message, "success");
    }

    const editorSwatches = [...document.querySelectorAll("#swatches .swatch")];
    const toolbarButtons = document.querySelector(".toolbar-buttons");
    const colorContext = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    const originalColors = editorSwatches.map(swatch => {
        colorContext.fillStyle = getComputedStyle(swatch).backgroundColor;
        return colorContext.fillStyle;
    });
    const palettes = {
        "FestM": originalColors,
        "FestM Mono": ["#2e2e2e", "#f0c900", "#dcdcdc", "#ababab", "#909090", "#505050", "#353535"],
        "Summer Isn't Over Yet!": ["#577590", "#f94144", "#f8961e", "#f9c74f", "#90be6d", "#43aa8b", "#277da1"],
        "Deep Sea Adventures": ["#272738", "#05b2dc", "#087ca7", "#031a6b", "#004385", "#033860", "#004c8a"],
        "CutesyPatootesy": ["#37132e", "#ea698b", "#c05299", "#973aa8", "#822faf", "#6411ad", "#47126b"],
        "Mysgrönt för mina fellow uncs": ["#101510", "#333d29", "#656d4a", "#a4ac86", "#c2c5aa", "#936639", "#582f0e"]
    };
    const settingsKey = "festm-global-settings";
    let savedSettings = {};
    try {
        const stored = localStorage.getItem(settingsKey);
        if (stored) {
            savedSettings = JSON.parse(stored);
            if (!savedSettings || typeof savedSettings !== "object" || Array.isArray(savedSettings)) {
                throw new Error("Invalid settings format");
            }
        }
    } catch (error) {
        console.error("Could not load global settings:", error);
        showError(t("Could not load global settings."));
        savedSettings = {};
    }

    function saveGlobalSettings() {
        try {
            localStorage.setItem(settingsKey, JSON.stringify(savedSettings));
        } catch (error) {
            console.error("Could not save global settings:", error);
            showError(t("Could not save global settings."));
        }
    }

    const languageControl = document.getElementById("language");
    const selectedLanguage = savedSettings.language === "sv" ? "sv" : "en";
    languageControl.querySelector(`input[value=${selectedLanguage}]`).checked = true;
    bind(document.getElementById("lengthTimeLabel"), "text", "Length: {0} s", "0.00");
    bind(document.getElementById("startTimeLabel"), "text", "Start: {0} s", "0.00");
    bind(document.getElementById("endTimeLabel"), "text", "End: {0} s", "0.00");
    applyLanguage(selectedLanguage);

    const fadeOut = document.getElementById("fadeOut");
    const fadeOutValue = document.getElementById("fadeOutValue");
    if (typeof savedSettings.fadeOut === "number" && savedSettings.fadeOut >= 0 && savedSettings.fadeOut <= 3) {
        fadeOut.value = savedSettings.fadeOut;
    }
    function updateFadeOut() {
        fadeOutValue.textContent = Number(fadeOut.value).toFixed(1) + " s";
    }
    updateFadeOut();
    fadeOut.addEventListener("input", () => {
        updateFadeOut();
        savedSettings.fadeOut = Number(fadeOut.value);
        saveGlobalSettings();
    });

    const paletteSelect = document.getElementById("paletteSelect");
    const paletteSwatches = document.getElementById("paletteSwatches");
    const colourDialog = document.getElementById("colourDialog");
    const colourPicker = document.getElementById("colourPicker");
    const colourHex = document.getElementById("colourHex");
    const colourHexError = document.getElementById("colourHexError");
    const colourConfirm = document.getElementById("colourConfirm");
    let editingIndex = null;
    let editingOriginal = "";
    let editingSwatch = null;

    if (savedSettings.customPalette !== undefined) {
        if (Array.isArray(savedSettings.customPalette) &&
            savedSettings.customPalette.length === originalColors.length &&
            savedSettings.customPalette.every(color => typeof color === "string" && /^#[\da-f]{6}$/i.test(color))) {
            palettes.Custom = savedSettings.customPalette.slice();
        } else {
            console.error("Could not load custom palette: invalid colours.");
            showError(t("Could not load custom palette."));
        }
    }

    function addPaletteOption(name) {
        const option = document.createElement("option");
        option.value = name;
        if (name === "Custom") bind(option, "text", "Custom");
        else option.textContent = name;
        paletteSelect.appendChild(option);
    }
    for (const name of Object.keys(palettes)) {
        addPaletteOption(name);
    }
    if (Object.hasOwn(palettes, savedSettings.palette)) paletteSelect.value = savedSettings.palette;
    if (!savedSettings.labels || typeof savedSettings.labels !== "object" || Array.isArray(savedSettings.labels)) {
        savedSettings.labels = {};
    }

    function normalizeHex(value) {
        const hex = value.trim().replace(/^#/, "");
        if (/^[\da-f]{3}$/i.test(hex)) return "#" + [...hex].map(char => char + char).join("").toLowerCase();
        if (/^[\da-f]{6}$/i.test(hex)) return "#" + hex.toLowerCase();
        return null;
    }

    function updateColourInput() {
        const color = normalizeHex(colourHex.value);
        colourHexError.hidden = color !== null;
        colourHex.setAttribute("aria-invalid", String(color === null));
        if (color) colourPicker.value = color;
        colourConfirm.disabled = !color || color === editingOriginal;
        if (colourDialog.open) positionColourDialog();
    }

    function closeColourDialog() {
        if (!colourDialog.open) return;
        colourDialog.close();
        paletteSwatches.style.paddingBottom = "";
        colourDialog.style.maxHeight = "";
        editingSwatch?.setAttribute("aria-expanded", "false");
        editingSwatch = null;
    }

    function positionColourDialog() {
        if (!colourDialog.open || !editingSwatch) return;
        const anchor = editingSwatch.getBoundingClientRect();
        const settingsBounds = globalSettings.getBoundingClientRect();
        if (anchor.bottom <= settingsBounds.top || anchor.top >= settingsBounds.bottom) {
            closeColourDialog();
            return;
        }
        const gap = 6;
        const width = colourDialog.offsetWidth;
        const below = anchor.bottom + gap;
        colourDialog.style.maxHeight = `${Math.max(0, window.innerHeight - below - 8)}px`;
        colourDialog.style.left = `${Math.max(8, Math.min(anchor.left, window.innerWidth - width - 8))}px`;
        colourDialog.style.top = `${below}px`;
    }

    function editPaletteColour(index, swatch) {
        if (colourDialog.open && editingSwatch === swatch) {
            closeColourDialog();
            return;
        }
        closeColourDialog();
        editingIndex = index;
        editingSwatch = swatch;
        editingOriginal = palettes[paletteSelect.value][index].toLowerCase();
        colourPicker.value = editingOriginal;
        colourHex.value = editingOriginal.toUpperCase();
        updateColourInput();
        colourDialog.show();
        swatch.setAttribute("aria-expanded", "true");
        const settingsTop = globalSettings.getBoundingClientRect().top;
        colourDialog.style.maxHeight = `${Math.max(80, window.innerHeight - settingsTop - swatch.offsetHeight - 22)}px`;
        paletteSwatches.style.paddingBottom = `${colourDialog.offsetHeight + 8}px`;
        const overflow = swatch.getBoundingClientRect().bottom + 6 + colourDialog.offsetHeight + 8 - window.innerHeight;
        if (overflow > 0) globalSettings.scrollTop += overflow;
        positionColourDialog();
    }

    globalSettings.addEventListener("scroll", positionColourDialog);
    window.addEventListener("resize", positionColourDialog);
    window.addEventListener("scroll", positionColourDialog);
    colourPicker.addEventListener("input", () => {
        colourHex.value = colourPicker.value.toUpperCase();
        updateColourInput();
    });
    colourHex.addEventListener("input", updateColourInput);
    colourDialog.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            closeColourDialog();
        }
    });
    document.getElementById("colourCancel").addEventListener("click", closeColourDialog);
    colourConfirm.addEventListener("click", () => {
        const color = normalizeHex(colourHex.value);
        if (!color || color === editingOriginal) return;
        const name = paletteSelect.value;
        const colors = palettes[name].slice();
        colors[editingIndex] = color;
        if (name !== "Custom") {
            const labels = savedSettings.labels[name];
            savedSettings.labels.Custom = Array.isArray(labels) ? labels.slice() : [];
        }
        if (!Object.hasOwn(palettes, "Custom")) addPaletteOption("Custom");
        palettes.Custom = colors;
        savedSettings.customPalette = colors.slice();
        savedSettings.palette = "Custom";
        paletteSelect.value = "Custom";
        closeColourDialog();
        updatePalette();
        saveGlobalSettings();
        paletteSwatches.querySelectorAll(".palette-swatch")[editingIndex].focus();
    });

    const filterButton = document.getElementById("filterButton");
    const filterPanel = document.getElementById("filterPanel");
    const categoryList = document.getElementById("categoryList");
    const hiddenCategories = new Set();

    function setFilterOpen(open) {
        filterPanel.hidden = !open;
        filterButton.setAttribute("aria-expanded", String(open));
    }
    let currentCategories = null;
    filterButton.addEventListener("click", () => {
        if (filterPanel.hidden && currentCategories) updateCategoryList(...currentCategories);
        setFilterOpen(filterPanel.hidden);
    });
    document.addEventListener("click", (event) => {
        if (!document.getElementById("filterContainer").contains(event.target)) setFilterOpen(false);
    });
    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && !filterPanel.hidden) {
            setFilterOpen(false);
            filterButton.focus();
        }
    });

    const showAllButton = document.getElementById("showAllButton");
    function updateShowAll() {
        showAllButton.disabled = hiddenCategories.size === 0;
    }

    function applyFilter() {
        updateShowAll();
        soundboard?.refreshVisibility();
    }

    showAllButton.addEventListener("click", () => {
        hiddenCategories.clear();
        for (const box of categoryList.querySelectorAll("input")) box.checked = true;
        applyFilter();
    });

    function createPencilButton(label) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "edit-name-button";
        button.setAttribute("aria-label", label);
        button.innerHTML = '<svg class="accent-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 8.00012L4 16.0001V20.0001H20M4 20.0001L8 20.0001L16 12.0001M12 8.00012L14.8686 5.13146L14.8704 5.12976C15.2652 4.73488 15.463 4.53709 15.691 4.46301C15.8919 4.39775 16.1082 4.39775 16.3091 4.46301C16.5369 4.53704 16.7345 4.7346 17.1288 5.12892L18.8686 6.86872C19.2646 7.26474 19.4627 7.46284 19.5369 7.69117C19.6022 7.89201 19.6021 8.10835 19.5369 8.3092C19.4628 8.53736 19.265 8.73516 18.8695 9.13061L18.8686 9.13146L16 12.0001M12 8.00012L16 12.0001" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
        return button;
    }

    function editCategoryName(text, index, initial = "") {
        const input = document.createElement("input");
        input.type = "text";
        input.className = "category-name-input";
        bind(input, "placeholder", "Category name");
        input.value = initial;
        bind(input, "aria-label", "Category name");
        text.replaceWith(input);
        input.nextElementSibling?.remove();
        input.focus();
        input.select();
        let done = false;
        const finish = (save) => {
            if (done) return;
            done = true;
            const value = input.value.trim();
            if (save && (value || initial)) {
                const name = paletteSelect.value;
                const labels = Array.isArray(savedSettings.labels[name]) ? savedSettings.labels[name] : [];
                labels[index] = value;
                savedSettings.labels[name] = labels;
                saveGlobalSettings();
                updatePalette();
            } else {
                updateCategoryList(...currentCategories);
            }
        };
        input.addEventListener("keydown", (event) => {
            if (event.key === "Enter") finish(true);
            else if (event.key === "Escape") {
                event.stopPropagation();
                finish(false);
            }
        });
        input.addEventListener("blur", () => finish(true));
    }

    function updateCategoryList(name, labels) {
        currentCategories = [name, labels];
        categoryList.replaceChildren();
        updateShowAll();
        palettes[name].forEach((color, index) => {
            const id = `swatch${index}`;
            const item = document.createElement("li");
            const label = document.createElement("label");
            const box = document.createElement("input");
            box.type = "checkbox";
            box.checked = !hiddenCategories.has(id);
            box.addEventListener("change", () => {
                if (box.checked) hiddenCategories.delete(id);
                else hiddenCategories.add(id);
                applyFilter();
            });
            const swatch = document.createElement("span");
            swatch.className = "category-swatch";
            swatch.style.backgroundColor = `var(--swatch${index})`;
            const text = document.createElement("span");
            const name = (labels[index] || "").trim();
            if (name) text.textContent = name;
            else bind(text, "text", "Add category name");
            if (!name) {
                text.className = "category-placeholder";
                text.tabIndex = 0;
                text.setAttribute("role", "button");
                const edit = (event) => {
                    event.preventDefault();
                    event.stopPropagation();   // the span is replaced, so the outside-click check would close the panel
                    editCategoryName(text, index);
                };
                text.addEventListener("click", edit);
                text.addEventListener("keydown", (event) => {
                    if (event.key === "Enter") edit(event);
                });
            }
            label.append(box, swatch, text);
            if (name) {
                const pencil = createPencilButton(t("Rename category {0}", name));
                bind(pencil, "aria-label", "Rename category {0}", name);
                pencil.addEventListener("click", (event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    editCategoryName(text, index, name);
                });
                label.appendChild(pencil);
            }
            item.appendChild(label);
            categoryList.appendChild(item);
        });
    }

    function updatePalette() {
        closeColourDialog();
        const name = paletteSelect.value;
        const labels = Array.isArray(savedSettings.labels[name]) ? savedSettings.labels[name] : [];
        paletteSwatches.replaceChildren();
        updateCategoryList(name, labels);
        palettes[name].forEach((color, index) => {
            document.documentElement.style.setProperty(`--swatch${index}`, color);
            const row = document.createElement("div");
            row.className = "palette-row";
            const swatch = document.createElement("button");
            swatch.type = "button";
            swatch.className = "swatch palette-swatch";
            bind(swatch, "aria-label", "Edit colour {0}, {1}", index + 1, color);
            swatch.setAttribute("aria-haspopup", "dialog");
            swatch.setAttribute("aria-expanded", "false");
            swatch.style.backgroundColor = `var(--swatch${index})`;
            swatch.addEventListener("click", () => editPaletteColour(index, swatch));
            const hex = document.createElement("span");
            hex.className = "palette-hex";
            hex.textContent = color.toUpperCase();
            const input = document.createElement("input");
            input.className = "palette-label";
            input.type = "text";
            bind(input, "placeholder", "Category");
            bind(input, "aria-label", "Category for {0}", color);
            input.value = typeof labels[index] === "string" ? labels[index] : "";
            editorSwatches[index].title = input.value || color.toUpperCase();
            input.addEventListener("input", () => {
                labels[index] = input.value;
                savedSettings.labels[name] = labels;
                editorSwatches[index].title = input.value || color.toUpperCase();
                updateCategoryList(name, labels);
                saveGlobalSettings();
            });
            row.append(swatch, hex, input);
            paletteSwatches.appendChild(row);
        });
        const needsLightText = color => {
            colorContext.clearRect(0, 0, 1, 1);
            colorContext.fillStyle = color;
            colorContext.fillRect(0, 0, 1, 1);
            const [red, green, blue] = colorContext.getImageData(0, 0, 1, 1).data;
            return getContrastColor(red, green, blue) === "#fff";
        };
        const lightText = needsLightText(palettes[name][1]);
        const lightStrongText = needsLightText(
            getComputedStyle(document.documentElement).getPropertyValue("--accent-strong"));
        toolbarButtons.classList.toggle("light-text", lightText);
        document.getElementById("silenceButton").classList.toggle("light-text", lightText);
        document.documentElement.classList.toggle("light-accent", lightText);
        document.documentElement.classList.toggle("light-accent-strong", lightStrongText);
        document.getElementById("searchButton").classList.toggle("light-icon", lightText);
        filterButton.classList.toggle("light-icon", lightText);
        globalSettingsButton.classList.toggle("light-icon", lightText);
        const lightHoverText = needsLightText(getComputedStyle(toolbarButtons).getPropertyValue("--toolbar-hover-background"));
        toolbarButtons.classList.toggle("light-text-hover", lightHoverText);
        document.getElementById("silenceButton").classList.toggle("light-text-hover", lightHoverText);
        if (soundboard) {
            for (const button of document.querySelectorAll("#soundboard .sound-button")) {
                soundboard.updateTextColor(button);
            }
        }
        settings?.refreshPalette();
    }

    paletteSelect.addEventListener("change", () => {
        savedSettings.palette = paletteSelect.value;
        updatePalette();
        saveGlobalSettings();
    });

    // Spacebar always toggles the current sound, no matter what's focused.
    document.addEventListener("keydown", (event) => {
        if (event.code !== "Space") return;

        // Don't hijack space while typing a name or in a text field
        const t = event.target;
        if (document.getElementById("deleteDialog").open || document.getElementById("importDialog").open || globalSettings.contains(t) || colourDialog.contains(t) || t === globalSettingsButton || t.id === "searchButton" || t.id === "silenceButton" || t.classList.contains("sound-editor")) return;
        if (t.isContentEditable || t.tagName === "TEXTAREA" ||
            (t.tagName === "INPUT" && t.type !== "range")) return;

        event.preventDefault();   // stop page scroll + activating whatever button is focused
        playback.togglePlayPause(playback.activeSound);
    });

    const storage = createStorage(showError);
    let settings;
    let soundboard;
    updatePalette();
    const playback = createPlayback({ showError, getSettings: () => settings });
    settings = createSettingsPanel({ playback, storage, showError, getSoundboard: () => soundboard });
    soundboard = createSoundboard({ playback, storage, showError, showSuccess, originalColors, getSettings: () => settings, getHiddenCategories: () => hiddenCategories });
    const backup = setupBackup({ storage, soundboard, showError, showSuccess });
    languageControl.addEventListener("change", (event) => {
        savedSettings.language = event.target.value;
        applyLanguage(savedSettings.language);
        settings.updatePlayPauseIcon();
        if (settings.sound) {
            settings.updateLabels(settings.sound);
            settings.updateZoomControls(settings.sound);
        }
        saveGlobalSettings();
    });
    storage.open(backup.loadSounds);
})();
