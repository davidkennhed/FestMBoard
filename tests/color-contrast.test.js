const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const context = { window: { FestmBoard: {} } };
vm.runInNewContext(fs.readFileSync("js/soundboard.js", "utf8"), context);
const { getContrastColor } = context.window.FestmBoard;

test("contrast switches at the sound pad luminance threshold", () => {
    assert.equal(getContrastColor(51, 61, 41), "#fff");
    assert.equal(getContrastColor(240, 201, 0), "#000");
    assert.equal(getContrastColor(117, 117, 117), "#fff");
    assert.equal(getContrastColor(118, 118, 118), "#000");
});
