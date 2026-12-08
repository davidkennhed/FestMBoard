(function () {
    const splash = document.getElementById("splash");
    if (!splash) return;

    // Total length of fardiglekt_intro.gif.
    const INTRO_DURATION_MS = 2000;
    const SEEN_KEY = "introSeen";
    const BUTTON_STEP_MS = 70;
    const PAD_STEP_MS = 30;
    const PAD_TOTAL_MAX_MS = 1500;
    const PADS_SETTLE_MS = 150;
    const PADS_MAX_WAIT_MS = 2000;

    // Hides buttons and pads until the reveal runs.
    document.body.classList.add("intro-pending");

    let introDone;
    const introFinished = new Promise((resolve) => { introDone = resolve; });

    // Pads load asynchronously; treat them as ready once additions stop arriving.
    const padsReady = new Promise((resolve) => {
        const board = document.getElementById("soundboard");
        let settle;
        const finish = () => { observer.disconnect(); clearTimeout(settle); resolve(); };
        const observer = new MutationObserver(() => {
            clearTimeout(settle);
            settle = setTimeout(finish, PADS_SETTLE_MS);
        });
        observer.observe(board, { childList: true });
        settle = setTimeout(finish, PADS_MAX_WAIT_MS);
        window.addEventListener("load", () => {
            clearTimeout(settle);
            settle = setTimeout(finish, PADS_SETTLE_MS);
        }, { once: true });
    });

    function animate(elements, startDelay, step) {
        elements.forEach((el, i) => {
            el.style.animationDelay = `${startDelay + i * step}ms`;
            el.classList.add("intro-reveal");
            el.addEventListener("animationend", () => {
                el.classList.remove("intro-reveal");
                el.style.animationDelay = "";
            }, { once: true });
        });
        return startDelay + elements.length * step;
    }

    function reveal() {
        const buttons = [
            ...document.querySelectorAll(".toolbar-buttons > button"),
            ...document.querySelectorAll(".toolbar-actions > *"),
        ];
        // Grid children are in DOM order, which is left to right, row after row.
        const pads = [...document.querySelectorAll("#soundboard > :not([hidden])")];
        const padStep = pads.length ? Math.min(PAD_STEP_MS, PAD_TOTAL_MAX_MS / pads.length) : 0;

        const buttonsEnd = animate(buttons, 0, BUTTON_STEP_MS);
        animate(pads, buttonsEnd, padStep);
        document.body.classList.remove("intro-pending");
    }

    Promise.all([introFinished, padsReady]).then(reveal);

    function hide() {
        if (splash.classList.contains("splash-hidden")) return;
        splash.classList.add("splash-hidden");
        document.body.classList.remove("splash-active");
        splash.addEventListener("animationend", (event) => {
            if (event.animationName === "splashWipeAway") splash.remove();
        });
        setTimeout(() => splash.remove(), 1400);
        introDone();
    }

    let seen = false;
    try {
        seen = sessionStorage.getItem(SEEN_KEY) === "1";
        sessionStorage.setItem(SEEN_KEY, "1");
    } catch (e) {}

    if (seen) {
        splash.remove();
        introDone();
        return;
    }

    document.body.classList.add("splash-active");
    splash.addEventListener("click", hide);

    // The GIF restarts for each new image load, so time from when it has loaded.
    const img = splash.querySelector("img");
    let timer;
    function start() {
        clearTimeout(timer);
        timer = setTimeout(hide, INTRO_DURATION_MS);
    }
    if (img.complete) start();
    else {
        img.addEventListener("load", start, { once: true });
        img.addEventListener("error", hide, { once: true });
    }
})();
