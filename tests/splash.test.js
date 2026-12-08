const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

function createSplash(seen = false) {
    const listeners = new Map();
    const timers = [];
    const classes = new Set();
    let removed = 0;
    const splash = {
        classList: {
            add: (name) => classes.add(name),
            contains: (name) => classes.has(name),
        },
        addEventListener: (name, callback) => listeners.set(name, callback),
        querySelector: () => ({ complete: true }),
        remove: () => { removed++; },
    };
    const document = {
        getElementById: (id) => id === "splash" ? splash : {},
        body: { classList: { add() {}, remove() {} } },
        querySelectorAll: () => [],
    };
    const context = {
        document,
        window: { addEventListener() {} },
        sessionStorage: { getItem: () => seen ? "1" : null, setItem() {} },
        MutationObserver: class { observe() {} disconnect() {} },
        setTimeout: (callback, delay) => { timers.push({ callback, delay }); },
        clearTimeout() {},
    };
    vm.runInNewContext(fs.readFileSync("js/splash.js", "utf8"), context);
    return { listeners, timers, get removed() { return removed; } };
}

test("splash remains until the wipe finishes, ignoring the leading edge animation", () => {
    const splash = createSplash();
    splash.listeners.get("click")();
    splash.listeners.get("animationend")({ animationName: "splashWipeCover" });
    splash.listeners.get("animationend")({ animationName: "splashWipeSecond" });
    assert.equal(splash.removed, 0);
    splash.listeners.get("animationend")({ animationName: "splashWipeAway" });
    assert.equal(splash.removed, 1);
});

test("splash is removed by the fallback if the animation does not finish", () => {
    const splash = createSplash();
    splash.timers.filter((timer) => timer.delay === 2000).at(-1).callback();
    splash.timers.find((timer) => timer.delay === 1400).callback();
    assert.equal(splash.removed, 1);
});

test("a previously seen splash is removed without running the wipe", () => {
    const splash = createSplash(true);
    assert.equal(splash.removed, 1);
    assert.equal(splash.listeners.has("animationend"), false);
});

test("pads added after the initial reveal animate once, including late loads", async () => {
    const makePad = (hidden = false) => {
        const classes = new Set();
        const listeners = new Map();
        return {
            nodeType: 1, hidden, style: {}, classes, listeners,
            classList: { add: name => classes.add(name), remove: name => classes.delete(name) },
            addEventListener: (name, callback) => listeners.set(name, callback)
        };
    };
    const initial = makePad();
    const board = { children: [initial] };
    const timers = [];
    let observeChanges;
    let onLoad;
    const document = {
        getElementById: id => id === "splash"
            ? { remove() {} } : board,
        body: { classList: { add() {}, remove() {} } },
        querySelectorAll: selector => selector.startsWith("#soundboard") ? board.children.filter(pad => !pad.hidden) : []
    };
    const context = {
        document,
        window: { addEventListener: (name, callback) => { if (name === "load") onLoad = callback; } },
        sessionStorage: { getItem: () => "1", setItem() {} },
        MutationObserver: class {
            constructor(callback) { observeChanges = callback; }
            observe() {}
        },
        setTimeout: (callback, delay) => { timers.push({ callback, delay }); },
        clearTimeout() {}
    };
    vm.runInNewContext(fs.readFileSync("js/splash.js", "utf8"), context);
    onLoad();
    timers.find(timer => timer.delay === 150).callback();
    await Promise.resolve();
    await Promise.resolve();
    assert.equal(initial.classes.has("intro-reveal"), true);
    initial.listeners.get("animationend")();

    const late = makePad();
    const hidden = makePad(true);
    board.children.push(late, hidden);
    observeChanges([{ addedNodes: [late, hidden] }]);
    assert.equal(late.classes.has("intro-reveal"), true);
    assert.equal(hidden.classes.has("intro-reveal"), false);
    late.listeners.get("animationend")();
    observeChanges([{ addedNodes: [initial, late] }]);
    assert.equal(initial.classes.has("intro-reveal"), false);
    assert.equal(late.classes.has("intro-reveal"), false);
});
