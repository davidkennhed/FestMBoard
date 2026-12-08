const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

function createLanguage() {
    const elements = new Map();
    const bound = [];
    function element() {
        const attributes = new Map();
        return {
            textContent: "",
            setAttribute(name, value) { attributes.set(name, value); },
            getAttribute(name) { return attributes.get(name) ?? null; },
        };
    }
    const document = {
        documentElement: {},
        querySelector(selector) {
            if (!elements.has(selector)) {
                const node = element();
                node.parentElement = { lastChild: { textContent: "" } };
                elements.set(selector, node);
            }
            return elements.get(selector);
        },
        querySelectorAll(selector) {
            if (selector.startsWith("[data-language-")) return bound;
            return [this.querySelector(selector)];
        },
    };
    const context = { window: { FestmBoard: {} }, document };
    vm.runInNewContext(fs.readFileSync("js/language.js", "utf8"), context);
    return { language: context.window.FestmBoard.language, document, bound, element };
}

test("language switching updates static text, accessible labels and dynamic text", () => {
    const { language, document, bound, element } = createLanguage();
    const category = element();
    bound.push(category);
    language.bind(category, "aria-label", "Rename category {0}", "Music");
    language.bind(category, "placeholder", "Category");

    language.apply("sv");
    assert.equal(document.documentElement.lang, "sv");
    assert.equal(document.querySelector("#addSoundButton span:last-child").textContent, "Lägg till ljud");
    assert.equal(document.querySelector("#silenceButton").textContent, "TYSTNAD");
    assert.equal(document.querySelector("#soundSearch").getAttribute("aria-label"), "Sök ljud");
    assert.equal(document.querySelector("#playbackSpeed").getAttribute("aria-label"), "Uppspelningshastighet");
    assert.equal(document.querySelector("#deleteDialogTitle").textContent, "Ta bort ljud?");
    assert.equal(document.querySelector("#deleteConfirm").textContent, "Ta bort");
    assert.equal(document.querySelector("#deleteCancel").textContent, "Avbryt");
    assert.equal(document.querySelector("#importDialogTitle").textContent, "Importera soundboard?");
    assert.equal(document.querySelector("#importDialogMessage").textContent,
        "Importen ersätter alla ljud och avdelare på den här soundboarden. Vill du fortsätta?");
    assert.equal(document.querySelector("#importConfirm").textContent, "Importera");
    assert.equal(document.querySelector("#importCancel").textContent, "Avbryt");
    assert.equal(category.getAttribute("aria-label"), "Byt namn på kategorin Music");
    assert.equal(category.getAttribute("placeholder"), "Kategori");
    assert.equal(language.t("Selected length: {0} s", "1.234"), "Vald längd: 1.234 s");
    assert.equal(language.t("Sound added successfully."), "Ljudet har lagts till.");
    assert.equal(language.t("Soundboard imported successfully."), "Soundboard har importerats.");
    assert.equal(language.t("Soundboard exported successfully."), "Soundboard har exporterats.");
    assert.equal(language.t("Audio file could not be added (it may be corrupted or unsupported): {0}", "ljud.wav"),
        "Ljudfilen kunde inte läggas till (den kan vara skadad eller inte stödjas): ljud.wav");
    assert.equal(language.t("Could not import soundboard: {0}", "fel"), "Kunde inte importera soundboard: fel");
    assert.equal(language.t("Importing will replace all sounds and dividers on this board. Continue?"),
        "Importen ersätter alla ljud och avdelare på den här soundboarden. Vill du fortsätta?");
    assert.equal(language.t("Invalid or incomplete soundboard backup."),
        "Ogiltig eller ofullständig säkerhetskopia av soundboard.");
    assert.equal(language.t("The soundboard changed while importing. Please try again."),
        "Soundboarden ändrades under importen. Försök igen.");
    assert.equal(language.t("Could not export soundboard: {0}", "fel"), "Kunde inte exportera soundboard: fel");

    language.apply("en");
    assert.equal(document.documentElement.lang, "en");
    assert.equal(document.querySelector("#silenceButton").textContent, "SILENCE");
    assert.equal(category.getAttribute("aria-label"), "Rename category Music");
    assert.equal(category.getAttribute("placeholder"), "Category");
    assert.equal(document.querySelector("#soundSearch").getAttribute("aria-label"), "Search sounds");
    assert.equal(document.querySelector("#deleteDialogTitle").textContent, "Delete sound?");
    assert.equal(language.t("Soundboard exported successfully."), "Soundboard exported successfully.");
    assert.equal(language.t("Could not export soundboard: {0}", "error"), "Could not export soundboard: error");
});

test("dynamic bindings use the currently selected language", () => {
    const { language, element } = createLanguage();
    language.apply("sv");
    const editor = element();
    language.bind(editor, "aria-label", "Open waveform editor");
    assert.equal(editor.getAttribute("aria-label"), "Öppna vågformsredigeraren");
    assert.equal(language.t("File can't be read: {0}", "ljud.wav"), "Filen kan inte läsas: ljud.wav");
    assert.throws(() => language.t("Missing translation"), /Missing Swedish translation/);
});
