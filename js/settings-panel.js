window.Bosseboard.createSettingsPanel = function createSettingsPanel({ playback, storage, showError, getSoundboard }) {
    const { t, bind } = window.Bosseboard.language;
    const { getWaveformData: extractWaveformData } = window.Bosseboard;
    const { playingSounds, playSound, stopSound, togglePlayPause } = playback;
    const { saveSound } = storage;
    const getWaveformData = (file, points) => extractWaveformData(file, playback.audioContext, points);
    const settingsPanel = document.getElementById("settingsPanel");
    const settingsTitle = document.getElementById("settingsTitle");
    const closeSettingsButton = document.getElementById("closeSettings");
    const fitSettingsTitle = () => {
        const minSize = 14;
        const maxSize = 28;
        let low = minSize;
        let high = maxSize;

        settingsTitle.style.fontSize = `${maxSize}px`;
        if (settingsTitle.scrollWidth <= settingsTitle.clientWidth) return;

        while (low < high) {
            const size = Math.ceil((low + high) / 2);
            settingsTitle.style.fontSize = `${size}px`;
            if (settingsTitle.scrollWidth <= settingsTitle.clientWidth) low = size;
            else high = size - 1;
        }
        settingsTitle.style.fontSize = `${low}px`;
    };
    const settingsTitleObserver = new ResizeObserver(fitSettingsTitle);
    settingsTitleObserver.observe(settingsTitle);

    const startHandle = document.getElementById("startHandle");
    const endHandle   = document.getElementById("endHandle");
    const trimRegion  = document.getElementById("trimRegion");
    const playhead    = document.getElementById("playhead");

    const swatches = document.getElementById("swatches");

    let settingsSound = null;   // the sound whose waveform is currently shown
    let playheadFrame = null;   // active requestAnimationFrame id
    let playheadWidth = 0;      // cached waveform width, set when the waveform is drawn
    let waveformZoom = 1;
    let waveformStart = 0;     // visible start as a fraction of the full duration
    const zoomIn = document.getElementById("zoomIn");
    const zoomOut = document.getElementById("zoomOut");
    const playbackSpeed = document.getElementById("playbackSpeed");
    const playbackSpeedValue = document.getElementById("playbackSpeedValue");
    const waveformOverview = document.getElementById("waveformOverview");
    const overviewCanvas = document.getElementById("overviewCanvas");
    const overviewSelection = document.getElementById("overviewSelection");
    const overviewStart = document.getElementById("overviewStart");
    const overviewEnd = document.getElementById("overviewEnd");
    function updateSelectedSwatch() {
        for (const swatch of swatches.querySelectorAll(".swatch")) {
            swatch.classList.toggle("selected", swatch.id === settingsSound.color);
        }
        settingsPanel.style.setProperty("--pad-color", `var(--${settingsSound.color})`);
    }

    swatches.addEventListener("click", (event) => {
        const swatch = event.target.closest(".swatch");
        if (!swatch || !settingsSound) return;

        const color = swatch.id;
        settingsSound.color = color;
        settingsSound.button.style.setProperty("--marker-color", `var(--${color})`);
        updateSelectedSwatch();
        getSoundboard().updateTextColor(settingsSound.button);
        drawWaveform(settingsSound);
        drawOverview(settingsSound);

        saveSound(settingsSound);
    });

    function drawWaveformCanvas(canvas, waveform, scale, start, span) {
        const ctx = canvas.getContext("2d");

        // Match the canvas's internal resolution to its on-screen size in real
        // device pixels, so it stays sharp instead of being upscaled/blurred.
        const dpr = window.devicePixelRatio || 1;
        const rect = canvas.getBoundingClientRect();
        const width = rect.width;
        const height = rect.height;

        // Only reallocate the backing store when the size actually changed —
        const targetW = Math.round(width * dpr);
        const targetH = Math.round(height * dpr);

        if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW;
            canvas.height = targetH;
        };
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, targetW, targetH);

        // --- waveform (static — drawn once, not every frame) ---
        ctx.strokeStyle = getComputedStyle(canvas).color;
        ctx.lineWidth = 1;
        ctx.beginPath();

        const centerY = targetH / 2;
        // Aggregate peaks per device pixel to avoid gaps and aliasing at any zoom.
        for (let x = 0; x < targetW && waveform.length; x++) {
            const first = Math.max(0, Math.floor((start + span * x / targetW) * waveform.length));
            const last = Math.min(waveform.length, Math.ceil((start + span * (x + 1) / targetW) * waveform.length));
            let min = Infinity;
            let max = -Infinity;
            for (let i = first; i < last; i++) {
                min = Math.min(min, waveform[i].min);
                max = Math.max(max, waveform[i].max);
            }
            if (first >= last) continue;

            // Not clamped on purpose: bars taller than the box run off the top/bottom
            // and get cut by the canvas edges — our "too loud / may clip" indicator.
            const yMin = centerY - max * centerY * scale;
            const yMax = centerY - min * centerY * scale;

            ctx.moveTo(x + 0.5, yMin);
            ctx.lineTo(x + 0.5, yMax);
        }

        ctx.stroke();

        return width;
    }

    function drawWaveform(sound) {
        const waveform = waveformZoom > 1 && sound.zoomWaveform ? sound.zoomWaveform : sound.waveform;
        playheadWidth = drawWaveformCanvas(document.getElementById("waveform"), waveform,
            sound.volume ?? 1, waveformStart, 1 / waveformZoom);
    }

    function drawOverview(sound) {
        drawWaveformCanvas(overviewCanvas, sound.waveform, sound.volume ?? 1, 0, 1);
    }

    function refreshPalette() {
        if (!settingsSound) return;
        drawWaveform(settingsSound);
        drawOverview(settingsSound);
    }

    // Move the playhead element via a CSS transform — compositor-only, so it costs
    // nothing like redrawing the canvas did.
    function updatePlayheadPosition(sound) {
        const duration = sound.audio.duration;
        if (!Number.isFinite(duration) || duration <= 0) return;
        const x = timeToX(sound.audio.currentTime, duration, playheadWidth);
        playhead.style.visibility = x < 0 || x > playheadWidth ? "hidden" : "visible";
        playhead.style.transform = `translateX(${x}px)`;
    }

    function startPlayheadLoop() {
        stopPlayheadLoop();
        const tick = () => {
            if (!settingsSound) return;           // panel closed
            updatePlayheadPosition(settingsSound); // cheap: just moves the element
            // Keep animating only while the sound on screen is the one playing.
            // (Don't trust audio.paused — a naturally-ended element leaves it false.)
            if (!playingSounds.has(settingsSound)) {
                playheadFrame = null;
                return;
            }
            playheadFrame = requestAnimationFrame(tick);
        };
        tick();
    }

    function stopPlayheadLoop() {
        if (playheadFrame) cancelAnimationFrame(playheadFrame);
        playheadFrame = null;
    }

    // Draw the waveform for the open sound, and only spin the rAF loop if it's
    // actually playing. When paused, we draw a single static frame and stop.
    function refreshPlayhead() {
        if (!settingsSound) return;
        drawWaveform(settingsSound);              // draw the static waveform once
        updatePlayheadPosition(settingsSound);    // place the playhead at the current time
        if (playingSounds.has(settingsSound)) {
            startPlayheadLoop();                  // animate the playhead element while playing
        } else {
            stopPlayheadLoop();
        }
        updatePlayPauseIcon();
    }

    // The ⏯ button shows ⏸ while the shown sound is playing, ▶ otherwise.
    function updatePlayPauseIcon() {
        const playing = playingSounds.has(settingsSound);
        playPauseButton.replaceChildren();
        const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        icon.setAttribute("class", "accent-icon");
        icon.setAttribute("viewBox", "0 0 24 24");
        icon.setAttribute("fill", "none");
        icon.setAttribute("aria-hidden", "true");
        icon.innerHTML = playing
            ? '<path d="M15 18.5V5.5C15 5.03534 15 4.80257 15.0384 4.60938C15.1962 3.81599 15.816 3.19624 16.6094 3.03843C16.8026 3 17.0353 3 17.5 3C17.9647 3 18.197 3 18.3902 3.03843C19.1836 3.19624 19.8041 3.81599 19.9619 4.60938C20 4.80087 20 5.03125 20 5.48777V18.5122C20 18.9687 20 19.1987 19.9619 19.3902C19.8041 20.1836 19.184 20.8041 18.3906 20.9619C18.1974 21.0003 17.9642 21.0003 17.4996 21.0003C17.0349 21.0003 16.8026 21.0003 16.6094 20.9619C15.816 20.8041 15.1962 20.1836 15.0384 19.3902C15 19.197 15 18.9647 15 18.5ZM4 18.5V5.5C4 5.03534 4 4.80257 4.03843 4.60938C4.19624 3.81599 4.81599 3.19624 5.60938 3.03843C5.80257 3 6.03535 3 6.5 3C6.96465 3 7.19698 3 7.39018 3.03843C8.18356 3.19624 8.8041 3.81599 8.96191 4.60938C9 4.80087 9 5.03125 9 5.48777V18.5122C9 18.9687 9 19.1987 8.96191 19.3902C8.8041 20.1836 8.18401 20.8041 7.39062 20.9619C7.19743 21.0003 6.96421 21.0003 6.49956 21.0003C6.0349 21.0003 5.80257 21.0003 5.60938 20.9619C4.81599 20.8041 4.19624 20.1836 4.03843 19.3902C4 19.197 4 18.9647 4 18.5Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'
            : '<path d="M5 6.66698V17.3336C5 18.2132 5 18.6527 5.18509 18.9129C5.34664 19.1401 5.59564 19.2891 5.87207 19.3248C6.1888 19.3657 6.57645 19.1593 7.35254 18.7454L17.3525 13.4121C18.212 12.9537 18.6418 12.7241 18.7826 12.4189C18.9053 12.1531 18.9053 11.8462 18.7826 11.5803C18.642 11.2756 18.2132 11.0469 17.3562 10.5898L17.3525 10.5882L7.35254 5.25487C6.57701 4.84126 6.18868 4.63415 5.87207 4.67499C5.59564 4.71064 5.34664 4.85977 5.18509 5.08691C5 5.34715 5 5.78742 5 6.66698Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>';
        playPauseButton.appendChild(icon);
        playPauseButton.setAttribute("aria-label", t(playing ? "Pause" : "Play"));
    }

    function openSettings(sound) {
        if (settingsSound !== sound) {
            waveformZoom = 1;
            waveformStart = 0;
        }
        settingsSound = sound;
        updateSelectedSwatch();
        settingsTitle.textContent = sound.name;
        settingsPanel.hidden = false; // must be visible before measuring the canvas
        fitSettingsTitle();
        volumeSlider.value = sound.volume;
        playbackSpeed.value = sound.playbackRate ?? 1;
        updatePlaybackSpeedValue();
        drawOverview(sound);
        updateZoomControls(sound);
        layoutHandles(sound);
        updateLabels(sound);   // otherwise the labels keep the previous sound's values
        refreshPlayhead();
    }

    function timeToX(time, duration, width) {
        const { start, span } = waveformTimeRange(duration);
        return ((time - start) / span) * width;
    }

    function xToTime(x, duration, width) {
        const { start, span } = waveformTimeRange(duration);
        return start + (x / width) * span;
    }

    function waveformTimeRange(duration) {
        const span = duration / waveformZoom;
        const start = waveformStart * duration;
        return { start, span };
    }

    function updateZoomControls(sound) {
        const ready = Number.isFinite(sound.audio.duration) && sound.audio.duration > 0;
        const span = 1 / waveformZoom;
        const end = waveformStart + span;
        zoomOut.disabled = !ready || waveformZoom <= 1;
        zoomIn.disabled = !ready || waveformZoom >= 16;
        overviewSelection.style.left = waveformStart * 100 + "%";
        overviewSelection.style.width = span * 100 + "%";
        overviewStart.style.left = waveformStart * 100 + "%";
        overviewEnd.style.left = end * 100 + "%";
        for (const [element, min, max, value] of [
            [overviewSelection, 0, 1 - span, waveformStart],
            [overviewStart, 0, end - 1 / 16, waveformStart],
            [overviewEnd, waveformStart + 1 / 16, 1, end]
        ]) {
            element.setAttribute("aria-disabled", String(!ready));
            element.setAttribute("aria-valuemin", (min * 100).toFixed(2));
            element.setAttribute("aria-valuemax", (max * 100).toFixed(2));
            element.setAttribute("aria-valuenow", (value * 100).toFixed(2));
            const timeText = element === overviewSelection
                ? t("{0} to {1}", (waveformStart * sound.audio.duration).toFixed(2), (end * sound.audio.duration).toFixed(2))
                : (value * sound.audio.duration).toFixed(2);
            element.setAttribute("aria-valuetext", ready ? t("{0} seconds", timeText) : t("Audio not ready"));
        }
    }

    function setWaveformRange(start, span) {
        const sound = settingsSound;
        if (!sound || !Number.isFinite(sound.audio.duration) || sound.audio.duration <= 0) return;
        span = Math.max(1 / 16, Math.min(1, span));
        waveformZoom = 1 / span;
        waveformStart = Math.max(0, Math.min(start, 1 - span));
        updateZoomControls(sound);
        layoutHandles(sound);
        refreshPlayhead();

        if (waveformZoom > 1 && !sound.zoomWaveform && !sound.zoomWaveformPromise) {
            sound.zoomWaveformPromise = getWaveformData(sound.playbackFile, 32000)
            .then((waveform) => {
                sound.zoomWaveform = waveform;
                if (settingsSound === sound && waveformZoom > 1) drawWaveform(sound);
            })
            .catch((error) => {
                delete sound.zoomWaveformPromise;
                console.error("Could not zoom waveform:", error);
                if (settingsSound === sound) {
                    waveformZoom = 1;
                    waveformStart = 0;
                    updateZoomControls(sound);
                    layoutHandles(sound);
                    refreshPlayhead();
                }
                showError(t("Could not zoom waveform: {0}", error.message));
            });
        }
    }

    function changeWaveformZoom(zoom, anchor) {
        const span = 1 / waveformZoom;
        if (anchor === undefined) {
            const position = settingsSound && settingsSound.audio.currentTime / settingsSound.audio.duration;
            anchor = position >= waveformStart && position <= waveformStart + span
                ? (position - waveformStart) / span : 0.5;
        }
        const nextSpan = 1 / Math.max(1, Math.min(16, zoom));
        setWaveformRange(waveformStart + (span - nextSpan) * anchor, nextSpan);
    }

    zoomIn.addEventListener("click", () => changeWaveformZoom(waveformZoom * 2));
    zoomOut.addEventListener("click", () => changeWaveformZoom(waveformZoom / 2));

    const waveformWrapper = document.getElementById("waveformWrapper");
    waveformWrapper.addEventListener("wheel", (event) => {
        if (!settingsSound || !Number.isFinite(settingsSound.audio.duration) ||
            settingsSound.audio.duration <= 0) return;
        const rect = event.currentTarget.getBoundingClientRect();
        if (!rect.width) return;
        event.preventDefault();
        const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16
            : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? rect.width : 1;
        const dx = event.deltaX * unit;
        const dy = event.deltaY * unit;
        if (!event.ctrlKey && (event.shiftKey || Math.abs(dx) > Math.abs(dy))) {
            const distance = event.shiftKey && !dx ? dy : dx;
            setWaveformRange(waveformStart + distance / rect.width / waveformZoom, 1 / waveformZoom);
        } else if (dy) {
            const anchor = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
            changeWaveformZoom(waveformZoom * Math.exp(-dy * 0.005), anchor);
        }
    }, { passive: false });

    let waveformGesture = null;
    waveformWrapper.addEventListener("gesturestart", (event) => {
        if (!settingsSound || !Number.isFinite(settingsSound.audio.duration) ||
            settingsSound.audio.duration <= 0) return;
        const rect = waveformWrapper.getBoundingClientRect();
        if (!rect.width) return;
        event.preventDefault();
        waveformGesture = {
            sound: settingsSound,
            start: waveformStart,
            span: 1 / waveformZoom,
            anchor: Number.isFinite(event.clientX)
                ? Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)) : 0.5
        };
    });
    waveformWrapper.addEventListener("gesturechange", (event) => {
        if (!waveformGesture || waveformGesture.sound !== settingsSound ||
            !Number.isFinite(event.scale) || event.scale <= 0) return;
        event.preventDefault();
        const span = Math.max(1 / 16, Math.min(1, waveformGesture.span / event.scale));
        setWaveformRange(waveformGesture.start + (waveformGesture.span - span) * waveformGesture.anchor, span);
    });
    waveformWrapper.addEventListener("gestureend", (event) => {
        if (waveformGesture) event.preventDefault();
        waveformGesture = null;
    });

    let overviewDrag = null;
    waveformOverview.addEventListener("pointerdown", (event) => {
        if (!settingsSound || !Number.isFinite(settingsSound.audio.duration) ||
            settingsSound.audio.duration <= 0 || event.button !== 0 || overviewDrag) return;
        const rect = waveformOverview.getBoundingClientRect();
        if (!rect.width) return;
        event.preventDefault();
        const mode = event.target === overviewStart ? "start"
            : event.target === overviewEnd ? "end" : "position";
        if (event.target === overviewCanvas) {
            setWaveformRange((event.clientX - rect.left) / rect.width - 0.5 / waveformZoom, 1 / waveformZoom);
        }
        const focusTarget = mode === "start" ? overviewStart : mode === "end" ? overviewEnd : overviewSelection;
        focusTarget.focus();
        overviewDrag = {
            pointerId: event.pointerId,
            sound: settingsSound,
            mode,
            x: event.clientX,
            start: waveformStart,
            span: 1 / waveformZoom
        };
        waveformOverview.setPointerCapture(event.pointerId);
    });

    waveformOverview.addEventListener("pointermove", (event) => {
        if (!overviewDrag || overviewDrag.pointerId !== event.pointerId ||
            overviewDrag.sound !== settingsSound) return;
        const width = waveformOverview.getBoundingClientRect().width;
        if (!width) return;
        const delta = (event.clientX - overviewDrag.x) / width;
        const end = overviewDrag.start + overviewDrag.span;
        if (overviewDrag.mode === "start") {
            const start = Math.max(0, Math.min(end - 1 / 16, overviewDrag.start + delta));
            setWaveformRange(start, end - start);
        } else if (overviewDrag.mode === "end") {
            const nextEnd = Math.max(overviewDrag.start + 1 / 16, Math.min(1, end + delta));
            setWaveformRange(overviewDrag.start, nextEnd - overviewDrag.start);
        } else {
            setWaveformRange(overviewDrag.start + delta, overviewDrag.span);
        }
    });

    function endOverviewDrag(event) {
        if (overviewDrag && overviewDrag.pointerId === event.pointerId) overviewDrag = null;
    }
    waveformOverview.addEventListener("pointerup", endOverviewDrag);
    waveformOverview.addEventListener("pointercancel", endOverviewDrag);
    waveformOverview.addEventListener("lostpointercapture", endOverviewDrag);

    for (const element of [overviewSelection, overviewStart, overviewEnd]) {
        element.addEventListener("keydown", (event) => {
            if (!settingsSound || !Number.isFinite(settingsSound.audio.duration) ||
                settingsSound.audio.duration <= 0) return;
            const span = 1 / waveformZoom;
            const end = waveformStart + span;
            const min = element === overviewEnd ? waveformStart + 1 / 16 : 0;
            const max = element === overviewStart ? end - 1 / 16
                : element === overviewSelection ? 1 - span : 1;
            const value = element === overviewEnd ? end : waveformStart;
            let next;
            if (event.key === "Home") next = min;
            else if (event.key === "End") next = max;
            else if (event.key === "ArrowLeft" || event.key === "ArrowDown") next = value - 0.01;
            else if (event.key === "ArrowRight" || event.key === "ArrowUp") next = value + 0.01;
            else if (event.key === "PageDown") next = value - 0.1;
            else if (event.key === "PageUp") next = value + 0.1;
            else return;
            event.preventDefault();
            next = Math.max(min, Math.min(max, next));
            if (element === overviewStart) setWaveformRange(next, end - next);
            else if (element === overviewEnd) setWaveformRange(waveformStart, next - waveformStart);
            else setWaveformRange(next, span);
        });
    }

    window.addEventListener("resize", () => {
        if (!settingsSound) return;
        drawOverview(settingsSound);
        layoutHandles(settingsSound);
        refreshPlayhead();
    });

    function layoutHandles(sound) {
        const wrapper = document.getElementById("waveformWrapper");
        const width = wrapper.getBoundingClientRect().width;
        const duration = sound.audio.duration;
        if (!Number.isFinite(duration) || duration <= 0 || !width) return;

        const end = sound.endTime ?? duration;   // null → full length
        const startX = timeToX(sound.startTime, duration, width);
        const endX = timeToX(end, duration, width);
        startHandle.style.left = startX + "px";
        endHandle.style.left = endX + "px";
        startHandle.style.visibility = startX < 0 || startX > width ? "hidden" : "visible";
        endHandle.style.visibility = endX < 0 || endX > width ? "hidden" : "visible";

        // stretch the shaded region between the two
        const left = Math.max(0, Math.min(width, startX));
        const right = Math.max(0, Math.min(width, endX));
        trimRegion.style.left = left + "px";
        trimRegion.style.width = Math.max(0, right - left) + "px";
    }

    function makeDraggable(handle, isStart) {
        handle.addEventListener("pointerdown", (event) => {
            const sound = settingsSound;          // whichever sound is open right now
            if (!sound) return;

            handle.setPointerCapture(event.pointerId);

            const onMove = (e) => {
                const rect = document.getElementById("waveformWrapper").getBoundingClientRect();
                const duration = sound.audio.duration;
                if (!Number.isFinite(duration) || duration <= 0 || !rect.width) return;

                let x = e.clientX - rect.left;
                x = Math.max(0, Math.min(x, rect.width));

                let time = xToTime(x, duration, rect.width);

                if (isStart) {
                    sound.startTime = Math.min(time, sound.endTime ?? duration);
                } else {
                    sound.endTime = Math.max(time, sound.startTime);
                }

                layoutHandles(sound);
                updateLabels(sound);
            };

            const onUp = () => {
                handle.removeEventListener("pointermove", onMove);
                handle.removeEventListener("pointerup", onUp);
                saveSound(sound);
            };

            handle.addEventListener("pointermove", onMove);
            handle.addEventListener("pointerup", onUp);
        });
    }

    function updateLabels(sound) {
        const end = sound.endTime ?? sound.audio.duration;
        bind(document.getElementById("lengthTimeLabel"), "text", "Selected length: {0} s", (end - sound.startTime).toFixed(3));
        bind(document.getElementById("startTimeLabel"), "text", "Start: {0} s", sound.startTime.toFixed(3));
        bind(document.getElementById("endTimeLabel"), "text", "End: {0} s", end.toFixed(3));
    }

    const volumeSlider = document.getElementById("volumeSlider");

    makeDraggable(startHandle, true);
    makeDraggable(endHandle, false);

    volumeSlider.addEventListener("input", () => {
        if (!settingsSound) return;
        settingsSound.volume = Number(volumeSlider.value);
        if (!settingsSound.fading) settingsSound.gainNode.gain.value = settingsSound.volume;  // live audio
        drawWaveform(settingsSound);                               // live visual rescale
        drawOverview(settingsSound);
    });

    volumeSlider.addEventListener("change", () => {
        if (settingsSound) saveSound(settingsSound);   // persist once, on release
    });

    function updatePlaybackSpeedValue() {
        const value = Number(playbackSpeed.value).toFixed(1) + "x";
        playbackSpeedValue.textContent = value;
        playbackSpeed.setAttribute("aria-valuetext", value);
    }

    playbackSpeed.addEventListener("input", () => {
        if (!settingsSound) return;
        settingsSound.playbackRate = Number(playbackSpeed.value);
        settingsSound.audio.playbackRate = settingsSound.playbackRate;
        updatePlaybackSpeedValue();
    });

    playbackSpeed.addEventListener("change", () => {
        if (settingsSound) saveSound(settingsSound);
    });

    // Click the title to rename the sound; Enter or clicking away commits.
    settingsTitle.addEventListener("click", () => {
        if (!settingsSound || settingsTitle.contentEditable === "true") return;
        settingsTitle.contentEditable = "true";
        settingsTitle.focus();
        getSelection().selectAllChildren(settingsTitle); // select the text to type over it
    });

    settingsTitle.addEventListener("input", fitSettingsTitle);

    settingsTitle.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
            event.preventDefault();          // no newline
            settingsTitle.blur();            // commit via the blur handler
        } else if (event.key === "Escape") {
            event.preventDefault();
            if (settingsSound) settingsTitle.textContent = settingsSound.name; // revert
            settingsTitle.blur();
        }
    });

    settingsTitle.addEventListener("blur", () => {
        settingsTitle.contentEditable = "false";
        if (!settingsSound) return;

        const newName = settingsTitle.textContent.trim();
        if (!newName) {                                  // don't allow a blank name
            settingsTitle.textContent = settingsSound.name;
            fitSettingsTitle();
            return;
        }

        settingsTitle.textContent = newName;             // normalise the shown text
        settingsSound.name = newName;
        settingsSound.button.querySelector(".sound-name").textContent = newName; // update the card
        getSoundboard().updateSoundVisibility(settingsSound.button);
        saveSound(settingsSound);                        // persist
        fitSettingsTitle();
    });

    function close() {
        settingsPanel.hidden = true;
        stopPlayheadLoop();
        settingsSound = null;
    }

    closeSettingsButton.addEventListener("click", close);

    const waveformCanvas = document.getElementById("waveform");

    waveformCanvas.addEventListener("pointerdown", (event) => {
        const sound = settingsSound;
        if (!sound) return;

        const rect = waveformCanvas.getBoundingClientRect();
        const duration = sound.audio.duration;
        if (!Number.isFinite(duration) || duration <= 0 || !rect.width) return;

        let x = event.clientX - rect.left;
        x = Math.max(0, Math.min(x, rect.width));

        const time = xToTime(x, duration, rect.width);

        // Only seek/play inside the trim range — ignore clicks before start or after end.
        const start = sound.startTime ?? 0;
        const end = sound.endTime ?? duration;
        if (time < start || time > end) return;

        playSound(sound, time);          // temporary: startTime/endTime untouched, nothing saved
    });

    // Drag the playhead to scrub the position.
    playhead.addEventListener("pointerdown", (event) => {
        const sound = settingsSound;
        if (!sound) return;

        playhead.setPointerCapture(event.pointerId);

        // If it's playing, pause while scrubbing so the position stays where we put it,
        // then resume from the new spot on release.
        const wasPlaying = playingSounds.has(sound);
        if (wasPlaying) {
            sound.playAttempt = (sound.playAttempt ?? 0) + 1;
            sound.audio.pause();
        }

        const scrubTo = (e) => {
            const rect = waveformCanvas.getBoundingClientRect();
            const duration = sound.audio.duration;
            if (!Number.isFinite(duration) || duration <= 0 || !rect.width) return;

            let x = e.clientX - rect.left;
            x = Math.max(0, Math.min(x, rect.width));

            // clamp to the trim range, same as the click-to-seek
            const start = sound.startTime ?? 0;
            const end = sound.endTime ?? duration;
            const time = Math.min(Math.max(xToTime(x, duration, rect.width), start), end);

            sound.audio.currentTime = time;
            updatePlayheadPosition(sound);   // move the element to match
        };

        const onMove = (e) => scrubTo(e);
        const onUp = () => {
            playhead.removeEventListener("pointermove", onMove);
            playhead.removeEventListener("pointerup", onUp);
            if (wasPlaying && playingSounds.has(sound)) playSound(sound, sound.audio.currentTime);
        };

        playhead.addEventListener("pointermove", onMove);
        playhead.addEventListener("pointerup", onUp);
    });

    const playButton = document.getElementById("playButton");
    const stopButton = document.getElementById("stopButton");

    playButton.addEventListener("click", () => {
        if (!settingsSound) return;
        playSound(settingsSound, settingsSound.startTime ?? 0);
    });

    const playPauseButton = document.getElementById("playPauseButton");

    playPauseButton.addEventListener("click", () => togglePlayPause(settingsSound));

    stopButton.addEventListener("click", () => {
        if (!settingsSound || !playingSounds.has(settingsSound)) return;
        stopSound(settingsSound, settingsSound.startTime ?? 0);
    });

    const trashButton = document.getElementById("trashButton");
    const deleteDialog = document.getElementById("deleteDialog");
    const deleteDialogFilename = document.getElementById("deleteDialogFilename");
    let soundToDelete = null;

    trashButton.addEventListener("click", () => {
        if (!settingsSound) return;
        soundToDelete = settingsSound;
        deleteDialogFilename.textContent = soundToDelete.file.name || soundToDelete.name;
        deleteDialog.style.setProperty("--delete-color", soundToDelete.button.style.getPropertyValue("--marker-color"));
        deleteDialog.style.setProperty("--delete-ink", getComputedStyle(soundToDelete.button.querySelector(".sound-play")).color);
        deleteDialog.showModal();
    });

    document.getElementById("deleteCancel").addEventListener("click", () => deleteDialog.close());
    deleteDialog.addEventListener("keydown", (event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        event.stopPropagation();
        deleteDialog.close();
    });
    deleteDialog.addEventListener("close", () => {
        if (!deleteDialog.open) soundToDelete = null;
    });
    document.getElementById("deleteConfirm").addEventListener("click", () => {
        if (!soundToDelete) return;
        const sound = soundToDelete;
        deleteDialog.close();

        // 1. If this sound is playing, stop it right away
        playback.forgetSound(sound);

        // 2. Erase it from IndexedDB (permanent)
        storage.deleteRecord(sound.id);

        // 3. Remove its card from the page and release the audio's object URL
        sound.button.remove();
        URL.revokeObjectURL(sound.audio.src);

        // 4. The panel was showing this sound → close it and forget it
        if (settingsSound === sound) close();
    });

    return {
        get sound() { return settingsSound; },
        get hidden() { return settingsPanel.hidden; },
        openSettings, close, updateZoomControls, layoutHandles, updateLabels, refreshPalette,
        refreshPlayhead, updatePlayPauseIcon, updatePlayheadPosition
    };
}
