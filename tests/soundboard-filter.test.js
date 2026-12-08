const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

test("category filtering keeps dividers visible while filtering sounds", () => {
    const element = () => ({
        addEventListener() {},
        closest() { return {}; },
        style: {},
        getContext() { return {}; },
    });

    const elements = new Map();
    const document = {
        getElementById(id) {
            if (!elements.has(id)) elements.set(id, element());
            return elements.get(id);
        },
        querySelectorAll() { return []; },
        createElement() { return element(); },
    };
    const context = {
        document,
        window: { FestmBoard: { language: { t: text => text } }, addEventListener() {} }
    };
    vm.runInNewContext(fs.readFileSync("js/soundboard.js", "utf8"), context);

    const hiddenCategories = new Set();
    const soundboard = context.window.FestmBoard.createSoundboard({
        playback: {},
        storage: {},
        originalColors: [],
        getHiddenCategories: () => hiddenCategories,
    });
    const divider = { record: { type: "divider" } };
    const hiddenSound = { record: { name: "First", color: "swatch0" } };
    const visibleSound = { record: { name: "Second", color: "swatch1" } };
    elements.get("soundboard").children = [divider, hiddenSound, visibleSound];
    elements.get("soundSearch").value = "";

    hiddenCategories.add("swatch0");
    soundboard.refreshVisibility();
    assert.equal(divider.hidden, false);
    assert.equal(hiddenSound.hidden, true);
    assert.equal(visibleSound.hidden, false);

    hiddenCategories.add("swatch1");
    soundboard.refreshVisibility();
    assert.equal(divider.hidden, false);
    assert.equal(visibleSound.hidden, true);

    hiddenCategories.clear();
    elements.get("soundSearch").value = "first";
    soundboard.refreshVisibility();
    assert.equal(divider.hidden, true);
    assert.equal(hiddenSound.hidden, false);
    assert.equal(visibleSound.hidden, true);
});

test("import loading rejects unreadable audio even when a waveform was saved", async () => {
    const element = () => ({
        addEventListener() {},
        closest() { return {}; },
        style: {},
        getContext() { return {}; },
    });
    const elements = new Map();
    const document = {
        getElementById(id) {
            if (!elements.has(id)) elements.set(id, element());
            return elements.get(id);
        },
        querySelectorAll() { return []; },
        createElement() { return element(); },
    };
    const context = {
        document, console,
        window: { FestmBoard: {
            language: { t: text => text },
            prepareAudioFile: async file => file,
            getWaveformData: async () => { throw new Error("Cannot decode"); }
        }, addEventListener() {} }
    };
    vm.runInNewContext(fs.readFileSync("js/soundboard.js", "utf8"), context);
    const soundboard = context.window.FestmBoard.createSoundboard({
        playback: {},
        storage: { getAllSounds: async () => [{ id: "bad", name: "Bad", file: {}, waveform: [] }] },
        originalColors: [],
        getHiddenCategories: () => new Set()
    });
    await assert.rejects(soundboard.loadSounds({ failOnError: true }), /Cannot decode/);
});

test("loading a broken sound does not renumber the remaining board", async () => {
    const element = () => ({
        children: [],
        addEventListener() {},
        appendChild(child) { this.children.push(child); },
        closest() { return {}; },
        style: {},
        getContext() { return {}; },
    });
    const elements = new Map();
    const document = {
        getElementById(id) {
            if (!elements.has(id)) elements.set(id, element());
            return elements.get(id);
        },
        querySelectorAll() { return []; },
        createElement() { return element(); },
    };
    elements.set("soundSearch", { ...element(), value: "" });
    const context = {
        document, console,
        window: { FestmBoard: {
            language: { t: text => text },
            prepareAudioFile: async () => { throw new Error("Cannot read"); }
        }, addEventListener() {} }
    };
    vm.runInNewContext(fs.readFileSync("js/soundboard.js", "utf8"), context);
    let saved = false;
    const errors = [];
    const soundboard = context.window.FestmBoard.createSoundboard({
        playback: {},
        storage: {
            getAllSounds: async () => [
                { id: "bad", name: "Bad", file: {}, order: 0 },
                { id: "divider", type: "divider", order: 1 }
            ],
            saveDivider() { saved = true; }
        },
        showError: error => errors.push(error),
        originalColors: [],
        getHiddenCategories: () => new Set()
    });
    await soundboard.loadSounds();
    assert.equal(saved, false);
    assert.equal(elements.get("soundboard").children[0].record.order, 1);
    assert.equal(errors.length, 1);
});
