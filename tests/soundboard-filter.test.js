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
        window: { Bosseboard: { language: { t: text => text } }, addEventListener() {} }
    };
    vm.runInNewContext(fs.readFileSync("js/soundboard.js", "utf8"), context);

    const hiddenCategories = new Set();
    const soundboard = context.window.Bosseboard.createSoundboard({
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
