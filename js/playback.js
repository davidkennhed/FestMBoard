window.FestmBoard.createPlayback = function createPlayback({ showError, getSettings }) {
    const audioContext = new AudioContext();
    const masterGain = audioContext.createGain();
    masterGain.connect(audioContext.destination);
    const masterVolume = document.getElementById("masterVolume");
    const masterVolumeValue = document.getElementById("masterVolumeValue");
    masterGain.gain.value = Number(masterVolume.value);
    masterVolume.addEventListener("input", () => {
        masterGain.gain.value = Number(masterVolume.value);
        masterVolumeValue.textContent = Math.round(masterGain.gain.value * 100) + "%";
    });
    const playingSounds = new Set();
    const fadingSounds = new Set();
    const silenceButton = document.getElementById("silenceButton");
    let activeSound = null;   // last sound played — what the spacebar toggles

    function updateSilenceButton() {
        silenceButton.hidden = playingSounds.size === 0 && fadingSounds.size === 0;
    }

    silenceButton.addEventListener("click", () => stopOtherSounds(null));

    function playSound(sound, fromTime) {
        if (!document.getElementById("polyMode").checked) stopOtherSounds(sound);
        clearTimeout(sound.fadeTimeout);
        sound.fading = false;
        fadingSounds.delete(sound);
        if (audioContext.state === "suspended") audioContext.resume();

        const attempt = sound.playAttempt = (sound.playAttempt ?? 0) + 1;
        sound.audio.currentTime = fromTime;
        sound.audio.play().catch((error) => {
            if (sound.playAttempt !== attempt) return;
            playingSounds.delete(sound);
            sound.button.classList.remove("playing");
            updateSilenceButton();
            getSettings().updatePlayPauseIcon();
            console.error("Could not play sound:", sound.name, error);
            showError(window.FestmBoard.language.t("Could not play sound: {0}", sound.name));
        });
        fadeIn(sound);
        sound.button.classList.add("playing");
        playingSounds.delete(sound);
        playingSounds.add(sound);
        updateSilenceButton();
        activeSound = sound;   // remember it for the spacebar toggle

        getSettings().refreshPlayhead(); // start animating if this is the sound shown in settings
    };

    const FADE = 0.015;

    function fadeIn(sound) {
        const now = audioContext.currentTime;
        const g = sound.gainNode.gain;
        g.cancelScheduledValues(now);
        g.setValueAtTime(0, now);                       // start silent
        g.linearRampToValueAtTime(sound.volume, now + FADE); // ramp up to the set volume
    }

    function fadeOutAndStop(sound, resetTo = 0, duration = FADE) {
        sound.fading = true;                    // ← mark in-progress
        fadingSounds.add(sound);

        const now = audioContext.currentTime;
        const g = sound.gainNode.gain;
        g.cancelScheduledValues(now);
        g.setValueAtTime(g.value, now);
        g.linearRampToValueAtTime(0, now + duration);

        sound.fadeTimeout = setTimeout(() => {
            sound.audio.pause();
            if (resetTo != null) sound.audio.currentTime = resetTo; // null → pause in place (no rewind)
            sound.fading = false;               // ← fade finished, safe again
            fadingSounds.delete(sound);
            updateSilenceButton();

            // The playhead loop has already stopped, so redraw the playhead here
            // to reflect the new (rewound) position — only if this sound is on screen.
            if (sound === getSettings().sound) getSettings().updatePlayheadPosition(sound);
        }, duration * 1000);
    }

    function stopSound(sound, resetTo, immediate = false, fadeDuration = FADE) {
        playingSounds.delete(sound);
        sound.playAttempt = (sound.playAttempt ?? 0) + 1;
        sound.button.classList.remove("playing");
        if (immediate || fadeDuration === 0) {
            clearTimeout(sound.fadeTimeout);
            sound.fading = false;
            fadingSounds.delete(sound);
            sound.audio.pause();
            if (resetTo != null) sound.audio.currentTime = resetTo;
            if (sound === getSettings().sound) getSettings().updatePlayheadPosition(sound);
        } else {
            fadeOutAndStop(sound, resetTo, fadeDuration);
        }
        updateSilenceButton();
        getSettings().updatePlayPauseIcon();
    }

    function finishSound(sound) {
        playingSounds.delete(sound);
        sound.button.classList.remove("playing");
        updateSilenceButton();
        getSettings().updatePlayPauseIcon();
    }

    function stopOtherSounds(keep) {
        for (const sound of playingSounds) {
            if (sound !== keep) stopSound(sound, sound.startTime ?? 0, true);
        }
        for (const sound of fadingSounds) {
            if (sound !== keep) stopSound(sound, sound.startTime ?? 0, true);
        }
    }

    function togglePlayPause(sound) {
        if (!sound) return;

        // Playing → pause it, keeping its position
        if (playingSounds.has(sound)) {
            stopSound(sound, null);   // null → don't rewind
            return;
        }

        // Otherwise → play/resume from where it left off (honor the start trim on a fresh start)
        const end = sound.endTime ?? sound.audio.duration;
        const from = sound.audio.currentTime >= end
            ? sound.startTime ?? 0 : Math.max(sound.audio.currentTime, sound.startTime ?? 0);
        playSound(sound, from);
    }

    function forgetSound(sound) {
        if (activeSound === sound) activeSound = null;
        playingSounds.delete(sound);
        fadingSounds.delete(sound);
        sound.playAttempt = (sound.playAttempt ?? 0) + 1;
        clearTimeout(sound.fadeTimeout);
        sound.audio.pause();
        updateSilenceButton();
    }

    return {
        audioContext, masterGain, playingSounds, playSound, stopSound,
        stopOtherSounds, togglePlayPause, forgetSound, finishSound,
        get activeSound() { return activeSound; }
    };
}
