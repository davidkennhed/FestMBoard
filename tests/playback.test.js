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
        polyMode: { checked: true }
    };
    const settings = { sound: null, updatePlayPauseIcon() {}, updatePlayheadPosition() {}, refreshPlayhead() {} };
    const context = {
        window: { FestmBoard: {} }, AudioContext,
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
    const sound = {
        volume: 1, startTime: 2,
        audio: { currentTime: 0, duration: 10, paused: true,
            play() { this.paused = false; return Promise.resolve(); },
            pause() { this.paused = true; } },
        gainNode: { gain: { value: 1, cancelScheduledValues() {}, setValueAtTime() {},
            linearRampToValueAtTime: (value, time) => ramps.push({ value, time }) } },
        button: { classList: { add() {}, remove() {} } }
    };
    return { playback, sound, timers, ramps, elements };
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
