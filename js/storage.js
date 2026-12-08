window.Bosseboard.createStorage = function createStorage(showError) {
    const { t } = window.Bosseboard.language;
    let db;

    function open(onReady) {
        const request = indexedDB.open("SoundboardDB", 2);
        request.onupgradeneeded = (event) => {
            db = event.target.result;
            if (!db.objectStoreNames.contains("sounds")) db.createObjectStore("sounds", { keyPath: "id" });
            db.createObjectStore("importRollback", { keyPath: "id" });
        };
        request.onsuccess = (event) => {
            db = event.target.result;
            console.log("Database ready");
            onReady();
        };
        request.onerror = (event) => {
            console.error("Database error:", event.target.error);
            showError(t("Database error: {0}", event.target.error.message));
        };
        request.onblocked = () => {
            console.error("Database upgrade blocked by another tab.");
            showError(t("Close other soundboard tabs to finish loading."));
        };
    };

    function saveSound(sound, onComplete) {
        const record = {
            id: sound.id,
            name: sound.name,
            file: sound.file,
            volume: sound.volume,
            playbackRate: sound.playbackRate,
            startTime: sound.startTime,
            endTime: sound.endTime,
            waveform: sound.waveform,
            color: sound.color,
            order: sound.order
        };

        const transaction = db.transaction("sounds", "readwrite");
        transaction.onerror = () => {
            console.error("Could not save sound:", transaction.error);
            showError(t("Could not save sound: {0}", sound.name));
        };
        transaction.oncomplete = onComplete;
        transaction.objectStore("sounds").put(record);
    }

    // Read every stored record (metadata + audio Blob) out of IndexedDB.
    function getAllSounds() {
        return new Promise((resolve, reject) => {
            const req = db.transaction("sounds", "readonly").objectStore("sounds").getAll();
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
        });
    }

    function hasRecords() {
        return new Promise((resolve, reject) => {
            const request = db.transaction("sounds", "readonly").objectStore("sounds").count();
            request.onsuccess = () => resolve(request.result > 0);
            request.onerror = () => reject(request.error);
        });
    }

    function saveDivider(record) {
        db.transaction("sounds", "readwrite").objectStore("sounds").put(record);
    }

    function deleteRecord(id) {
        db.transaction("sounds", "readwrite").objectStore("sounds").delete(id);
    }

    function importRecords(records, onComplete, { requireEmpty = false } = {}) {
        const tx = db.transaction(["sounds", "importRollback"], "readwrite");
        const store = tx.objectStore("sounds");
        const rollback = tx.objectStore("importRollback");
        let failure;
        tx.oncomplete = onComplete;
        tx.onabort = () => {
            const error = failure || tx.error;
            console.error("Import failed:", error);
            showError(t("Could not import soundboard: {0}", error));
        };
        const pending = rollback.get("pending");
        pending.onsuccess = () => {
            if (pending.result) {
                failure = new Error(t("An import is already awaiting recovery."));
                tx.abort();
                return;
            }
            const request = store.getAll();
            request.onsuccess = () => {
                try {
                    if (requireEmpty && request.result.length) {
                        throw new Error(t("The soundboard changed while importing. Please try again."));
                    }
                    rollback.put({ id: "pending", records: request.result });
                    store.clear();
                    records.forEach((record) => store.put(record));
                } catch (error) {
                    failure = error;
                    tx.abort();
                }
            };
        };
    }

    function hasPendingImport() {
        return new Promise((resolve, reject) => {
            const request = db.transaction("importRollback", "readonly").objectStore("importRollback").get("pending");
            request.onsuccess = () => resolve(request.result !== undefined);
            request.onerror = () => reject(request.error);
        });
    }

    function finishImport(restore) {
        return new Promise((resolve, reject) => {
            const tx = db.transaction(["sounds", "importRollback"], "readwrite");
            const sounds = tx.objectStore("sounds");
            const rollback = tx.objectStore("importRollback");
            let failure;
            tx.oncomplete = resolve;
            tx.onabort = () => reject(failure || tx.error);
            const request = rollback.get("pending");
            request.onsuccess = () => {
                try {
                    if (!request.result) throw new Error("Missing import recovery data");
                    if (restore) {
                        sounds.clear();
                        request.result.records.forEach((record) => sounds.put(record));
                    }
                    rollback.delete("pending");
                } catch (error) {
                    failure = error;
                    tx.abort();
                }
            };
        });
    }

    return { open, saveSound, getAllSounds, hasRecords, saveDivider, deleteRecord, importRecords, hasPendingImport, finishImport };
}
