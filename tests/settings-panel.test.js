const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

function setup() {
    const elements = new Map();
    const canvasContext = {
        setTransform() {}, clearRect() {}, beginPath() {}, stroke() {}
    };
    const element = () => {
        const listeners = {};
        return {
            listeners,
            style: {
                setProperty(name, value) { this[name] = value; },
                getPropertyValue(name) { return this[name] || ""; }
            },
            addEventListener(type, handler) { listeners[type] = handler; },
            setAttribute(name, value) { this[name] = value; },
            querySelectorAll() { return []; },
            getBoundingClientRect() { return { width: 100, height: 50 }; },
            getContext() { return canvasContext; },
            replaceChildren() {},
            appendChild() {},
            showModal() { this.open = true; },
            close() { this.open = false; if (listeners.close) listeners.close(); },
            focus() {},
            blur() { listeners.blur(); }
        };
    };
    const document = {
        getElementById(id) {
            if (!elements.has(id)) elements.set(id, element());
            return elements.get(id);
        },
        createElementNS() { return element(); }
    };
    let selections = 0;
    let saves = 0;
    const deleted = [];
    const forgotten = [];
    const revoked = [];
    const cardName = {};
    const context = {
        document,
        window: { FestmBoard: { language: { t: text => text, bind() {} } }, addEventListener() {} },
        ResizeObserver: class { observe() {} },
        getSelection: () => ({ selectAllChildren() { selections++; } }),
        getComputedStyle: () => ({ color: "white" }),
        URL: { revokeObjectURL(url) { revoked.push(url); } }
    };
    vm.runInNewContext(fs.readFileSync("js/settings-panel.js", "utf8"), context);
    const panel = context.window.FestmBoard.createSettingsPanel({
        playback: { playingSounds: new Set(), forgetSound(sound) { forgotten.push(sound); } },
        storage: { saveSound() { saves++; }, deleteRecord(id) { deleted.push(id); } },
        getSoundboard: () => ({ updateSoundVisibility() {} })
    });
    const sound = {
        id: "sound-1", name: "Original name", file: { name: "original.wav" },
        color: "swatch0", volume: 1, startTime: 0,
        audio: { duration: 10, currentTime: 0, src: "blob:original" },
        waveform: [],
        button: {
            style: { getPropertyValue: () => "var(--swatch0)" },
            querySelector: () => cardName,
            remove() { this.removed = true; }
        }
    };
    return { elements, panel, sound, cardName, deleted, forgotten, revoked, getSelections: () => selections, getSaves: () => saves };
}

test("renaming selects the title only when editing begins", () => {
    const { elements, panel, sound, cardName, getSelections, getSaves } = setup();
    panel.openSettings(sound);
    const title = elements.get("settingsTitle");

    title.listeners.click();
    assert.equal(title.contentEditable, "true");
    assert.equal(getSelections(), 1);
    title.listeners.click();
    assert.equal(getSelections(), 1);

    title.textContent = "Renamed";
    title.listeners.keydown({ key: "Enter", preventDefault() {} });
    assert.equal(sound.name, "Renamed");
    assert.equal(cardName.textContent, "Renamed");
    assert.equal(getSaves(), 1);

    title.listeners.click();
    assert.equal(getSelections(), 2);
    title.textContent = "Discarded";
    title.listeners.keydown({ key: "Escape", preventDefault() {} });
    assert.equal(sound.name, "Renamed");
});

test("delete confirmation cancels safely and deletes the chosen sound only on confirmation", () => {
    const { elements, panel, sound, deleted, forgotten, revoked } = setup();
    panel.openSettings(sound);
    elements.get("trashButton").listeners.click();
    const dialog = elements.get("deleteDialog");
    assert.equal(dialog.open, true);
    assert.equal(elements.get("deleteDialogFilename").textContent, "original.wav");
    assert.equal(dialog.style["--delete-color"], "var(--swatch0)");

    elements.get("deleteCancel").listeners.click();
    assert.equal(dialog.open, false);
    assert.deepEqual(deleted, []);
    assert.equal(panel.sound, sound);

    elements.get("trashButton").listeners.click();
    dialog.listeners.keydown({ key: "Escape", preventDefault() {}, stopPropagation() {} });
    assert.equal(dialog.open, false);
    assert.deepEqual(deleted, []);

    sound.file = {};
    elements.get("trashButton").listeners.click();
    assert.equal(elements.get("deleteDialogFilename").textContent, "Original name");
    elements.get("deleteConfirm").listeners.click();
    assert.deepEqual(deleted, ["sound-1"]);
    assert.deepEqual(forgotten, [sound]);
    assert.deepEqual(revoked, ["blob:original"]);
    assert.equal(sound.button.removed, true);
    assert.equal(panel.sound, null);
});

test("speed slider follows each pad, updates audio live, and saves on change", () => {
    const { elements, panel, sound, getSaves } = setup();
    const otherSound = {
        ...sound, name: "Other", playbackRate: 1.5,
        audio: { duration: 10, currentTime: 0, playbackRate: 1.5 }
    };
    panel.openSettings(sound);
    const slider = elements.get("playbackSpeed");
    const output = elements.get("playbackSpeedValue");
    assert.equal(Number(slider.value), 1);
    assert.equal(output.textContent, "1.0x");

    slider.value = "0.5";
    slider.listeners.input();
    assert.equal(sound.playbackRate, 0.5);
    assert.equal(sound.audio.playbackRate, 0.5);
    assert.equal(output.textContent, "0.5x");
    assert.equal(slider["aria-valuetext"], "0.5x");
    assert.equal(getSaves(), 0);
    slider.listeners.change();
    assert.equal(getSaves(), 1);

    panel.openSettings(otherSound);
    assert.equal(Number(slider.value), 1.5);
    assert.equal(output.textContent, "1.5x");
    panel.openSettings(sound);
    assert.equal(Number(slider.value), 0.5);
    panel.close();
    slider.value = "1.5";
    slider.listeners.input();
    slider.listeners.change();
    assert.equal(sound.audio.playbackRate, 0.5);
    assert.equal(getSaves(), 1);
});
