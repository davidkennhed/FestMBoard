window.Bosseboard.createStorage = function createStorage(showError) {
    const { t } = window.Bosseboard.language;
    let db;

    function open(onReady) {
        const request = indexedDB.open("SoundboardDB", 1);
        request.onupgradeneeded = (event) => {
            db = event.target.result;
            db.createObjectStore("sounds", { keyPath: "id" });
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

    function saveDivider(record) {
        db.transaction("sounds", "readwrite").objectStore("sounds").put(record);
    }

    function deleteRecord(id) {
        db.transaction("sounds", "readwrite").objectStore("sounds").delete(id);
    }

    function importRecords(records, onComplete) {
        const tx = db.transaction("sounds", "readwrite");
        const store = tx.objectStore("sounds");
        tx.oncomplete = onComplete;
        tx.onabort = () => {
            console.error("Import failed:", tx.error);
            showError(t("Could not import soundboard: {0}", tx.error));
        };
        try {
            store.clear();
            records.forEach((record) => store.put(record));
        } catch (error) {
            tx.onabort = null;
            tx.abort();
            throw error;
        }
    }

    return { open, saveSound, getAllSounds, saveDivider, deleteRecord, importRecords };
}
