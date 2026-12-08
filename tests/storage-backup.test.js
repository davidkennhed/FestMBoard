const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

test("saving a sound persists its playback speed", () => {
    let saved;
    let transaction;
    const db = {
        transaction() {
            transaction = { objectStore: () => ({ put: record => { saved = record; } }) };
            return transaction;
        }
    };
    const request = {};
    const context = {
        window: { Bosseboard: { language: { t: text => text } } },
        indexedDB: { open: () => request },
        console
    };
    vm.runInNewContext(fs.readFileSync("js/storage.js", "utf8"), context);
    const storage = context.window.Bosseboard.createStorage(() => {});
    storage.open(() => {});
    request.onsuccess({ target: { result: db } });
    let savedSuccessfully = false;
    storage.saveSound({ id: "sound", playbackRate: 0.5 }, () => { savedSuccessfully = true; });
    assert.equal(saved.playbackRate, 0.5);
    assert.equal(savedSuccessfully, false);
    transaction.oncomplete();
    assert.equal(savedSuccessfully, true);
});

test("backup round trip preserves sounds, dividers, and their positions", async () => {
    const elements = new Map();
    const document = {
        getElementById(id) {
            if (!elements.has(id)) elements.set(id, {
                listeners: {}, addEventListener(type, handler) { this.listeners[type] = handler; }
            });
            return elements.get(id);
        },
        createElement() { return { click() {}, remove() {} }; },
        body: { appendChild() {} }
    };
    let exported;
    let imported;
    const successes = [];
    const session = new Map();
    const file = new Blob(["audio"], { type: "audio/wav" });
    const context = {
        window: { Bosseboard: { language: { t: text => text } }, confirm: () => true },
        document, Blob, TextEncoder, TextDecoder, ArrayBuffer, DataView, Uint8Array,
        sessionStorage: {
            getItem: key => session.get(key), setItem: (key, value) => session.set(key, value),
            removeItem: key => session.delete(key)
        },
        URL: { createObjectURL(blob) { exported = blob; return "blob:test"; }, revokeObjectURL() {} },
        setTimeout() {}, location: { reload() {} }, console
    };
    vm.runInNewContext(fs.readFileSync("js/backup.js", "utf8"), context);
    const options = {
        storage: {
            getAllSounds: async () => [
                { id: "new", name: "First", file, playbackRate: 1.5, order: 0 },
                { id: "divider", type: "divider", order: 1 },
                { id: "legacy", name: "Second", file: new Blob(["other"]), order: 2 }
            ],
            importRecords(records, onComplete) { imported = records; onComplete(); }
        },
        showError(message) { throw new Error(message); },
        showSuccess(message) { successes.push(message); }
    };
    context.window.Bosseboard.setupBackup(options);
    await elements.get("exportButton").listeners.click();
    elements.get("importInput").files = [exported];
    await elements.get("importInput").listeners.change();
    assert.equal(imported[0].playbackRate, 1.5);
    assert.equal(imported[1].type, "divider");
    assert.equal(imported[1].order, 1);
    assert.equal(imported[2].playbackRate, undefined);
    assert.equal(imported[2].order, 2);
    assert.equal(await imported[0].file.text(), "audio");
    assert.equal(await imported[2].file.text(), "other");
    assert.deepEqual(successes, ["Soundboard exported successfully."]);
    context.window.Bosseboard.setupBackup(options);
    assert.deepEqual(successes, ["Soundboard exported successfully.", "Soundboard imported successfully."]);
});

test("divider-only backups can be exported and restored", async () => {
    const elements = new Map();
    const document = {
        getElementById(id) {
            if (!elements.has(id)) elements.set(id, {
                listeners: {}, addEventListener(type, handler) { this.listeners[type] = handler; }
            });
            return elements.get(id);
        },
        createElement() { return { click() {}, remove() {} }; },
        body: { appendChild() {} }
    };
    let exported;
    let imported;
    const context = {
        window: { Bosseboard: { language: { t: text => text } }, confirm: () => true },
        document, Blob, TextEncoder, TextDecoder, ArrayBuffer, DataView, Uint8Array,
        sessionStorage: { getItem() {}, removeItem() {} },
        URL: { createObjectURL(blob) { exported = blob; return "blob:test"; }, revokeObjectURL() {} },
        setTimeout() {}, location: { reload() {} }, console
    };
    vm.runInNewContext(fs.readFileSync("js/backup.js", "utf8"), context);
    context.window.Bosseboard.setupBackup({
        storage: {
            getAllSounds: async () => [{ id: "divider", type: "divider", order: 0 }],
            importRecords(records) { imported = records; }
        },
        showError(message) { throw new Error(message); },
        showSuccess() {}
    });
    await elements.get("exportButton").listeners.click();
    elements.get("importInput").files = [exported];
    await elements.get("importInput").listeners.change();
    assert.equal(imported.length, 1);
    assert.equal(imported[0].type, "divider");
    assert.equal(imported[0].order, 0);
});

test("legacy backups import, while cancellation and corrupt backups leave the board untouched", async () => {
    const elements = new Map();
    const document = {
        getElementById(id) {
            if (!elements.has(id)) elements.set(id, {
                listeners: {}, addEventListener(type, handler) { this.listeners[type] = handler; }
            });
            return elements.get(id);
        }
    };
    let confirm = false;
    let imported;
    const errors = [];
    const context = {
        window: { Bosseboard: { language: { t: (text, value) => text.replace("{0}", value) } },
            confirm: () => confirm },
        document, Blob, TextEncoder, TextDecoder, ArrayBuffer, DataView, Uint8Array,
        sessionStorage: { getItem() {}, removeItem() {} },
        console
    };
    vm.runInNewContext(fs.readFileSync("js/backup.js", "utf8"), context);
    context.window.Bosseboard.setupBackup({
        storage: { importRecords(records) { imported = records; } },
        showError(message) { errors.push(message); },
        showSuccess() {}
    });
    const backup = (manifest, audio) => {
        const bytes = new TextEncoder().encode(JSON.stringify(manifest));
        const header = new ArrayBuffer(4);
        new DataView(header).setUint32(0, bytes.length, true);
        return new Blob([header, bytes, audio]);
    };
    const legacy = backup([{ id: "old", name: "Old", size: 3, mime: "audio/wav", order: 0 }], "old");
    const input = elements.get("importInput");
    input.files = [legacy];
    await input.listeners.change();
    assert.equal(imported, undefined);

    confirm = true;
    input.files = [legacy];
    await input.listeners.change();
    assert.equal(imported[0].id, "old");
    assert.equal(await imported[0].file.text(), "old");

    imported = undefined;
    input.files = [backup([{ id: "old", name: "Old", size: 10 }], "old")];
    await input.listeners.change();
    assert.equal(imported, undefined);
    assert.match(errors[0], /Invalid or incomplete soundboard backup/);

    input.files = [backup([
        { id: "same", type: "divider", order: 0 },
        { id: "same", name: "Old", size: 3, order: 1 }
    ], "old")];
    await input.listeners.change();
    assert.equal(imported, undefined);
    assert.match(errors[1], /Invalid or incomplete soundboard backup/);
});

test("import replaces records in one transaction and aborts on synchronous failure", () => {
    const calls = [];
    const store = {
        clear() { calls.push("clear"); },
        put(record) {
            calls.push(record.id);
            if (record.id === "bad") throw new Error("put failed");
        }
    };
    const transactions = [];
    const db = {
        transaction() {
            const tx = { objectStore: () => store, abort() { calls.push("abort"); } };
            transactions.push(tx);
            return tx;
        }
    };
    const request = {};
    const errors = [];
    const context = {
        window: { Bosseboard: { language: { t: text => text } } },
        indexedDB: { open: () => request }, console
    };
    vm.runInNewContext(fs.readFileSync("js/storage.js", "utf8"), context);
    const storage = context.window.Bosseboard.createStorage(message => errors.push(message));
    storage.open(() => {});
    request.onsuccess({ target: { result: db } });
    let completed = false;
    storage.importRecords([{ id: "sound" }, { id: "divider" }], () => { completed = true; });
    assert.deepEqual(calls, ["clear", "sound", "divider"]);
    assert.equal(completed, false);
    transactions[0].oncomplete();
    assert.equal(completed, true);

    assert.throws(() => storage.importRecords([{ id: "bad" }], () => {}), /put failed/);
    assert.deepEqual(calls.slice(-3), ["clear", "bad", "abort"]);
    transactions[0].error = "transaction failed";
    transactions[0].onabort();
    assert.equal(errors.length, 1);
});
