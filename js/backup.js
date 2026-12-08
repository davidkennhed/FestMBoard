window.Bosseboard.setupBackup = function setupBackup({ storage, soundboard, showError, showSuccess }) {
    const { t } = window.Bosseboard.language;
    const exportButton = document.getElementById("exportButton");
    const importButton = document.getElementById("importButton");
    const importInput = document.getElementById("importInput");
    const importDialog = document.getElementById("importDialog");
    const importErrorKey = "bosseboard-import-error";

    document.getElementById("importConfirm").addEventListener("click", () => importDialog.close("confirm"));
    document.getElementById("importCancel").addEventListener("click", () => importDialog.close());
    importDialog.addEventListener("keydown", (event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        event.stopPropagation();
        importDialog.close();
    });

    function confirmImport() {
        return new Promise((resolve) => {
            importDialog.returnValue = "";
            importDialog.addEventListener("close", () => resolve(importDialog.returnValue === "confirm"), { once: true });
            importDialog.showModal();
        });
    }

    let importError;
    try {
        importError = sessionStorage.getItem(importErrorKey);
        if (importError) {
            sessionStorage.removeItem(importErrorKey);
        }
    } catch (error) {
        console.warn("Could not restore import notification:", error);
    }
    if (importError) showError(t("Could not import soundboard: {0}", importError));

    async function loadSounds() {
        let pending;
        try {
            pending = await storage.hasPendingImport();
        } catch (error) {
            console.error("Could not check import recovery:", error);
            showError(t("Could not load sounds: {0}", error.message));
            return;
        }
        if (!pending) {
            try {
                await soundboard.loadSounds();
            } catch (error) {
                console.error("Could not load sounds:", error);
                showError(t("Could not load sounds: {0}", error.message));
            }
            return;
        }
        try {
            await soundboard.loadSounds({ failOnError: true });
        } catch (error) {
            console.error("Imported soundboard could not be loaded:", error);
            try {
                await storage.finishImport(true);
            } catch (restoreError) {
                console.error("Could not restore previous soundboard:", restoreError);
                showError(t("Could not restore previous soundboard: {0}", restoreError.message));
                return;
            }
            const message = error.message || String(error);
            try {
                sessionStorage.setItem(importErrorKey, message);
            } catch (storageError) {
                console.warn("Could not preserve import error notification:", storageError);
                window.alert(t("Could not import soundboard: {0}", message));
            }
            location.reload();
            return;
        }
        try {
            await storage.finishImport(false);
            showSuccess(t("Soundboard imported successfully."));
        } catch (error) {
            console.error("Could not finish import:", error);
            showError(t("Could not import soundboard: {0}", error.message));
        }
    }

    // --- Export: pack sounds into one compact binary file (fast, no base64) ---
    // Layout: [4-byte little-endian manifest length][manifest JSON][raw audio bytes…]
    exportButton.addEventListener("click", async () => {
        try {
            const records = await storage.getAllSounds();

            // Skip legacy or half-saved sounds with no audio.
            const items = records.filter((r) => r.type === "divider" || r.file instanceof Blob);
            const skipped = records.filter((r) => r.type !== "divider" && !(r.file instanceof Blob));
            if (skipped.length) console.warn("Export: skipping records with no audio:", skipped);

            console.log(`Export: ${items.length} item(s) to back up.`);
            if (items.length === 0) return;

            const audioParts = [];
            const manifest = items.map((s) => {
                if (s.type === "divider") return { id: s.id, type: "divider", order: s.order };
                audioParts.push(s.file);   // raw audio, concatenated after the manifest
                return {
                    id: s.id, name: s.name, volume: s.volume, playbackRate: s.playbackRate,
                    startTime: s.startTime, endTime: s.endTime,
                    waveform: s.waveform, color: s.color, order: s.order,
                    size: s.file.size, mime: s.file.type,   // needed to slice it back out on import
                };
            });

            const manifestBytes = new TextEncoder().encode(JSON.stringify(manifest));
            const header = new ArrayBuffer(4);
            new DataView(header).setUint32(0, manifestBytes.length, true); // little-endian length prefix

            const blob = new Blob([header, manifestBytes, ...audioParts], { type: "application/octet-stream" });
            console.log(`Export: backup is ${(blob.size / 1e6).toFixed(1)} MB.`);

            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = "soundboard-backup.sbk";
            document.body.appendChild(a);   // some browsers ignore .click() on a detached anchor
            a.click();
            a.remove();
            showSuccess(t("Soundboard exported successfully."));
            // Revoke LATER — revoking immediately can cancel an in-progress download of a large blob.
            setTimeout(() => URL.revokeObjectURL(url), 60000);
        } catch (err) {
            console.error("Export failed:", err);
            showError(t("Could not export soundboard: {0}", err.message));
        };
    });

    // --- Import: unpack the binary backup and replace the current board ---
    importButton.addEventListener("click", () => importInput.click());

    importInput.addEventListener("change", async () => {
        const file = importInput.files[0];
        importInput.value = "";
        if (!file) return;

        try {
            const buf = await file.arrayBuffer();
            const manifestLength = new DataView(buf).getUint32(0, true);
            const manifest = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, manifestLength)));
            const invalidBackup = () => new Error(t("Invalid or incomplete soundboard backup."));
            if (!Array.isArray(manifest) || manifest.length === 0) throw invalidBackup();

            let offset = 4 + manifestLength;
            const ids = new Set();
            const records = manifest.map((m) => {
                if (!m || (typeof m.id !== "string" && typeof m.id !== "number") ||
                    (typeof m.id === "number" && !Number.isFinite(m.id)) ||
                    m.id === "" || ids.has(m.id) ||
                    (m.order != null && (!Number.isInteger(m.order) || m.order < 0))) {
                    throw invalidBackup();
                }
                ids.add(m.id);
                if (m.type === "divider") return { id: m.id, type: "divider", order: m.order };
                if ((m.type != null && m.type !== "sound") || typeof m.name !== "string" ||
                    !Number.isSafeInteger(m.size) || m.size < 0 || m.size > buf.byteLength - offset ||
                    (m.mime != null && typeof m.mime !== "string")) {
                    throw invalidBackup();
                }
                const bytes = buf.slice(offset, offset + m.size);
                offset += m.size;
                return {
                    id: m.id, name: m.name, file: new Blob([bytes], { type: m.mime }),
                    volume: m.volume, playbackRate: m.playbackRate, startTime: m.startTime, endTime: m.endTime,
                    waveform: m.waveform, color: m.color, order: m.order,
                };
            });
            if (offset !== buf.byteLength) throw invalidBackup();

            const hasRecords = await storage.hasRecords();
            if (hasRecords && !await confirmImport()) return;

            storage.importRecords(records, () => location.reload(), { requireEmpty: !hasRecords });
        } catch (error) {
            console.error("Import failed:", error);
            showError(t("Could not import soundboard: {0}", error.message));
        }
    });
    return { loadSounds };
}
