const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

function createBackupDocument() {
    const elements = new Map();
    const document = {
        getElementById(id) {
            if (!elements.has(id)) elements.set(id, {
                listeners: {}, open: false, returnValue: "",
                addEventListener(type, handler) { this.listeners[type] = handler; },
                showModal() { this.open = true; },
                close(value = "") {
                    this.returnValue = value;
                    this.open = false;
                    const listener = this.listeners.close;
                    delete this.listeners.close;
                    listener?.();
                }
            });
            return elements.get(id);
        },
        createElement() { return { click() {}, remove() {} }; },
        body: { appendChild() {} }
    };
    return { document, elements };
}

async function respondToImport(elements, action) {
    const importing = elements.get("importInput").listeners.change();
    await new Promise(setImmediate);
    assert.equal(elements.get("importDialog").open, true);
    if (action === "escape") elements.get("importDialog").listeners.keydown({
        key: "Escape", preventDefault() {}, stopPropagation() {}
    });
    else elements.get(action).listeners.click();
    await importing;
}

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
        window: { FestmBoard: { language: { t: text => text } } },
        indexedDB: { open: () => request },
        console
    };
    vm.runInNewContext(fs.readFileSync("js/storage.js", "utf8"), context);
    const storage = context.window.FestmBoard.createStorage(() => {});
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
    const { document, elements } = createBackupDocument();
    let exported;
    let imported;
    let finished;
    const successes = [];
    const session = new Map();
    const file = new Blob(["audio"], { type: "audio/wav" });
    const context = {
        window: { FestmBoard: { language: { t: text => text } } },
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
            hasRecords: async () => true,
            importRecords(records, onComplete) { imported = records; onComplete(); },
            hasPendingImport: async () => true,
            finishImport: async restore => { finished = restore; }
        },
        soundboard: { async loadSounds(options) { assert.equal(options.failOnError, true); } },
        showError(message) { throw new Error(message); },
        showSuccess(message) { successes.push(message); }
    };
    const backup = context.window.FestmBoard.setupBackup(options);
    await elements.get("exportButton").listeners.click();
    elements.get("importInput").files = [exported];
    await respondToImport(elements, "importConfirm");
    assert.equal(imported[0].playbackRate, 1.5);
    assert.equal(imported[1].type, "divider");
    assert.equal(imported[1].order, 1);
    assert.equal(imported[2].playbackRate, undefined);
    assert.equal(imported[2].order, 2);
    assert.equal(await imported[0].file.text(), "audio");
    assert.equal(await imported[2].file.text(), "other");
    assert.deepEqual(successes, ["Soundboard exported successfully."]);
    await backup.loadSounds();
    assert.equal(finished, false);
    assert.deepEqual(successes, ["Soundboard exported successfully.", "Soundboard imported successfully."]);
});

test("divider-only backups can be exported and restored", async () => {
    const { document, elements } = createBackupDocument();
    let exported;
    let imported;
    const context = {
        window: { FestmBoard: { language: { t: text => text } } },
        document, Blob, TextEncoder, TextDecoder, ArrayBuffer, DataView, Uint8Array,
        sessionStorage: { getItem() {}, removeItem() {} },
        URL: { createObjectURL(blob) { exported = blob; return "blob:test"; }, revokeObjectURL() {} },
        setTimeout() {}, location: { reload() {} }, console
    };
    vm.runInNewContext(fs.readFileSync("js/backup.js", "utf8"), context);
    context.window.FestmBoard.setupBackup({
        storage: {
            getAllSounds: async () => [{ id: "divider", type: "divider", order: 0 }],
            hasRecords: async () => true,
            importRecords(records) { imported = records; }
        },
        showError(message) { throw new Error(message); },
        showSuccess() {}
    });
    await elements.get("exportButton").listeners.click();
    elements.get("importInput").files = [exported];
    await respondToImport(elements, "importConfirm");
    assert.equal(imported.length, 1);
    assert.equal(imported[0].type, "divider");
    assert.equal(imported[0].order, 0);
});

test("legacy backups import, while cancellation and corrupt backups leave the board untouched", async () => {
    const { document, elements } = createBackupDocument();
    let imported;
    const errors = [];
    const context = {
        window: { FestmBoard: { language: { t: (text, value) => text.replace("{0}", value) } } },
        document, Blob, TextEncoder, TextDecoder, ArrayBuffer, DataView, Uint8Array,
        sessionStorage: { getItem() {}, removeItem() {} },
        console
    };
    vm.runInNewContext(fs.readFileSync("js/backup.js", "utf8"), context);
    context.window.FestmBoard.setupBackup({
        storage: { hasRecords: async () => true, importRecords(records) { imported = records; } },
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
    await respondToImport(elements, "importCancel");
    assert.equal(imported, undefined);

    input.files = [legacy];
    await respondToImport(elements, "escape");
    assert.equal(imported, undefined);

    input.files = [legacy];
    await respondToImport(elements, "importConfirm");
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

test("import into an empty board skips confirmation and requires it to remain empty", async () => {
    const { document, elements } = createBackupDocument();
    let imported;
    let failRead = false;
    const errors = [];
    const context = {
        window: { FestmBoard: { language: { t: (text, value) => text.replace("{0}", value) } } },
        document, Blob, TextEncoder, TextDecoder, ArrayBuffer, DataView, Uint8Array,
        sessionStorage: { getItem() {} }, console
    };
    vm.runInNewContext(fs.readFileSync("js/backup.js", "utf8"), context);
    context.window.FestmBoard.setupBackup({
        storage: {
            async hasRecords() {
                if (failRead) throw new Error("Cannot read board");
                return false;
            },
            importRecords(records, onComplete, options) { imported = { records, options }; }
        },
        showError: message => errors.push(message),
        showSuccess() {}
    });
    const manifest = new TextEncoder().encode(JSON.stringify([{ id: "divider", type: "divider", order: 0 }]));
    const header = new ArrayBuffer(4);
    new DataView(header).setUint32(0, manifest.length, true);
    const input = elements.get("importInput");
    const file = new Blob([header, manifest]);
    input.files = [file];
    await input.listeners.change();
    assert.equal(elements.get("importDialog").open, false);
    assert.equal(imported.records[0].id, "divider");
    assert.equal(imported.options.requireEmpty, true);

    imported = undefined;
    failRead = true;
    input.files = [file];
    await input.listeners.change();
    assert.equal(imported, undefined);
    assert.match(errors[0], /Cannot read board/);
});

test("import snapshots the old board in the same transaction and aborts on failure", () => {
    const calls = [];
    const store = {
        getAll() { return this.allRequest = {}; },
        clear() { calls.push("clear"); },
        put(record) {
            calls.push(record.id);
            if (record.id === "bad") throw new Error("put failed");
        }
    };
    const rollback = {
        get() { return this.pendingRequest = {}; },
        put(record) { calls.push(["snapshot", record.records[0].id]); }
    };
    const transactions = [];
    const db = {
        transaction() {
            const tx = {
                objectStore: name => name === "sounds" ? store : rollback,
                abort() { calls.push("abort"); this.onabort(); }
            };
            transactions.push(tx);
            return tx;
        }
    };
    const request = {};
    const errors = [];
    const context = {
        window: { FestmBoard: { language: { t: (text, value) => text.replace("{0}", value) } } },
        indexedDB: { open: () => request }, console
    };
    vm.runInNewContext(fs.readFileSync("js/storage.js", "utf8"), context);
    const storage = context.window.FestmBoard.createStorage(message => errors.push(message));
    storage.open(() => {});
    request.onsuccess({ target: { result: db } });
    let completed = false;
    storage.importRecords([{ id: "sound" }, { id: "divider" }], () => { completed = true; });
    rollback.pendingRequest.onsuccess();
    store.allRequest.result = [{ id: "old" }];
    store.allRequest.onsuccess();
    assert.deepEqual(calls, [["snapshot", "old"], "clear", "sound", "divider"]);
    assert.equal(completed, false);
    transactions[0].oncomplete();
    assert.equal(completed, true);

    storage.importRecords([{ id: "bad" }], () => {});
    rollback.pendingRequest.onsuccess();
    store.allRequest.result = [{ id: "old" }];
    store.allRequest.onsuccess();
    assert.deepEqual(calls.slice(-3), ["clear", "bad", "abort"]);
    assert.equal(errors.length, 1);
    transactions[0].error = "transaction failed";
    transactions[0].onabort();
    assert.equal(errors.length, 2);

    storage.importRecords([{ id: "new" }], () => {}, { requireEmpty: true });
    rollback.pendingRequest.onsuccess();
    store.allRequest.result = [{ id: "old" }];
    const callsBefore = calls.length;
    store.allRequest.onsuccess();
    assert.deepEqual(calls.slice(callsBefore), ["abort"]);
    assert.match(errors[2], /soundboard changed while importing/);
});

test("a failed imported board restores the old board before reloading", async () => {
    const elements = new Map();
    const document = {
        getElementById(id) {
            if (!elements.has(id)) elements.set(id, { addEventListener() {} });
            return elements.get(id);
        }
    };
    const session = new Map();
    const current = [{ id: "new" }];
    const old = [{ id: "old" }, { id: "divider", type: "divider" }];
    let reloaded = false;
    let pending = true;
    const errors = [];
    const context = {
        window: { FestmBoard: { language: { t: (text, value) => text.replace("{0}", value) } } },
        document, console,
        sessionStorage: {
            getItem: key => session.get(key), setItem: (key, value) => session.set(key, value),
            removeItem: key => session.delete(key)
        },
        location: { reload() { reloaded = true; } }
    };
    vm.runInNewContext(fs.readFileSync("js/backup.js", "utf8"), context);
    const options = {
        storage: {
            hasPendingImport: async () => pending,
            async finishImport(restore) {
                assert.equal(restore, true);
                current.splice(0, current.length, ...old);
                pending = false;
            }
        },
        soundboard: { async loadSounds(options) {
            assert.equal(options.failOnError, true);
            throw new Error("Unreadable audio");
        } },
        showError: message => errors.push(message),
        showSuccess() { throw new Error("Import should not succeed"); }
    };
    await context.window.FestmBoard.setupBackup(options).loadSounds();
    assert.deepEqual(current, old);
    assert.equal(reloaded, true);
    assert.equal(pending, false);
    context.window.FestmBoard.setupBackup(options);
    assert.match(errors[0], /Unreadable audio/);
});

test("a failed recovery reports the error and keeps the recovery data", async () => {
    const errors = [];
    let reloaded = false;
    let pending = true;
    const context = {
        window: { FestmBoard: { language: { t: (text, value) => text.replace("{0}", value) } } },
        document: { getElementById: () => ({ addEventListener() {} }) },
        sessionStorage: { getItem() {} }, console,
        location: { reload() { reloaded = true; } }
    };
    vm.runInNewContext(fs.readFileSync("js/backup.js", "utf8"), context);
    const backup = context.window.FestmBoard.setupBackup({
        storage: {
            hasPendingImport: async () => pending,
            async finishImport() { throw new Error("Database unavailable"); }
        },
        soundboard: { async loadSounds() { throw new Error("Unreadable audio"); } },
        showError: message => errors.push(message),
        showSuccess() { throw new Error("Import should not succeed"); }
    });
    await backup.loadSounds();
    assert.equal(pending, true);
    assert.equal(reloaded, false);
    assert.match(errors[0], /Database unavailable/);
});
