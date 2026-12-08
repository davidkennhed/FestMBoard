const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

function setup() {
    const timers = new Map();
    let nextTimer = 0;
    class AudioContext {
        constructor() {
            this.currentTime = 10;
            this.destination = {};
            this.state = "running";
        }
        createGain() {
            return { gain: { value: 1 }, connect() {} };
        }
    }
    const elements = {
        masterVolume: { value: "1", addEventListener() {} },
        masterVolumeValue: {},
        polyMode: { checked: true },
        silenceButton: {
            hidden: true,
            addEventListener(event, callback) { this.clickHandler = callback; },
            click() { this.clickHandler(); }
        }
    };
    const settings = { sound: null, updatePlayPauseIcon() {}, updatePlayheadPosition() {}, refreshPlayhead() {} };
    const errors = [];
    const context = {
        window: { FestmBoard: { language: { t: key => key } } }, AudioContext,
        console: { error: (...args) => errors.push(args) },
        document: { getElementById: id => elements[id] },
        setTimeout: (callback, delay) => {
            const id = ++nextTimer;
            timers.set(id, { callback, delay });
            return id;
        },
        clearTimeout: id => timers.delete(id)
    };
    vm.runInNewContext(fs.readFileSync("js/playback.js", "utf8"), context);
    const playback = context.window.FestmBoard.createPlayback({ showError() {}, getSettings: () => settings });
    const ramps = [];
    function createSound() {
        return {
            volume: 1, startTime: 2,
            audio: { currentTime: 0, duration: 10, paused: true,
                play() { this.paused = false; return Promise.resolve(); },
                pause() { this.paused = true; } },
            gainNode: { gain: { value: 1, cancelScheduledValues() {}, setValueAtTime() {},
                linearRampToValueAtTime: (value, time) => ramps.push({ value, time }) } },
            button: { classList: { add() {}, remove() {} } }
        };
    }
    return { playback, sound: createSound(), createSound, timers, ramps, elements, errors };
}

test("pad stop fades for the selected duration then rewinds", () => {
    const { playback, sound, timers, ramps } = setup();
    playback.playSound(sound, 2);
    playback.stopSound(sound, 2, false, 3);
    assert.equal(sound.audio.paused, false);
    assert.equal(sound.fading, true);
    assert.deepEqual(ramps.at(-1), { value: 0, time: 13 });
    const timer = [...timers.values()][0];
    assert.equal(timer.delay, 3000);
    timer.callback();
    assert.equal(sound.audio.paused, true);
    assert.equal(sound.audio.currentTime, 2);
    assert.equal(sound.fading, false);
});

test("zero fade stops immediately and restarting cancels a pending fade", () => {
    const { playback, sound, timers } = setup();
    playback.playSound(sound, 2);
    playback.stopSound(sound, 2, false, 0);
    assert.equal(sound.audio.paused, true);
    assert.equal(timers.size, 0);
    playback.playSound(sound, 2);
    playback.stopSound(sound, 2, false, 1);
    playback.playSound(sound, 2);
    assert.equal(timers.size, 0);
    assert.equal(sound.fading, false);
    assert.equal(sound.audio.paused, false);
});

test("mono stops a sound that is fading", () => {
    const { playback, sound, timers } = setup();
    playback.playSound(sound, 2);
    playback.stopSound(sound, 2, false, 3);
    playback.stopOtherSounds(null);
    assert.equal(timers.size, 0);
    assert.equal(sound.audio.paused, true);
    assert.equal(sound.fading, false);
});

test("silence stops all playing and fading sounds immediately", () => {
    const { playback, sound, createSound, timers, elements } = setup();
    const fading = createSound();
    assert.equal(elements.silenceButton.hidden, true);
    playback.playSound(sound, 2);
    playback.playSound(fading, 2);
    playback.stopSound(fading, 2, false, 3);
    assert.equal(elements.silenceButton.hidden, false);
    elements.silenceButton.click();
    assert.equal(sound.audio.paused, true);
    assert.equal(fading.audio.paused, true);
    assert.equal(sound.audio.currentTime, 2);
    assert.equal(fading.audio.currentTime, 2);
    assert.equal(timers.size, 0);
    assert.equal(playback.playingSounds.size, 0);
    assert.equal(elements.silenceButton.hidden, true);
});

test("silence visibility follows natural endings, fades and deletion", () => {
    const { playback, sound, createSound, timers, elements } = setup();
    const other = createSound();
    playback.playSound(sound, 2);
    playback.playSound(other, 2);
    playback.finishSound(sound);
    assert.equal(elements.silenceButton.hidden, false);
    playback.stopSound(other, 2, false, 3);
    assert.equal(elements.silenceButton.hidden, false);
    [...timers.values()][0].callback();
    assert.equal(elements.silenceButton.hidden, true);
    playback.playSound(sound, 2);
    playback.finishSound(sound);
    assert.equal(elements.silenceButton.hidden, true);
    playback.playSound(sound, 2);
    playback.forgetSound(sound);
    assert.equal(elements.silenceButton.hidden, true);
});

test("silence tracks playback failures without hiding for other sounds", async () => {
    const { playback, sound, createSound, elements, errors } = setup();
    const other = createSound();
    playback.playSound(other, 2);
    sound.audio.play = () => Promise.reject(new Error("blocked"));
    playback.playSound(sound, 2);
    assert.equal(elements.silenceButton.hidden, false);
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(errors.length, 1);
    assert.equal(elements.silenceButton.hidden, false);
    playback.finishSound(other);
    assert.equal(elements.silenceButton.hidden, true);
});
