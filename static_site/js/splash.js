/* ============================================================
   Splash. Loaded in the <head> of every page, before anything paints.

   First visit: the logo intro. The word "Greets" starts as a faint
   outline, the eye of the second "e" lights up as a glowing orb, its
   beam sweeps across the letters, and the word fills with light.

   Every visit after that: a short loader with the same glowing "e",
   which clears as soon as the page has loaded.

   Reduced motion gets a still version of each. Any click or key skips.
   ============================================================ */

(function () {
    var SEEN_KEY = "greets.introSeen";
    var root = document.documentElement;

    var seen = false;
    try { seen = localStorage.getItem(SEEN_KEY) === "1"; } catch (e) { seen = true; }

    var mode = seen ? "loader" : "intro";
    var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    /* Hides the page until the overlay is up, so nothing flashes first. */
    root.classList.add("splash-on", "splash-" + mode);

    var NS = "http://www.w3.org/2000/svg";
    var WORD = "Greets";
    var E_INDEX = 3;       /* the second "e" */
    var FS = 120;          /* font size in viewBox units */
    var VB_W = 640, VB_H = 240, BASE = 150;

    var box, svg, orb, orbGlow, beam, beamShape, revealCircle, beamMask, fillGroup, outline, tagline;
    var orbX = 0, orbY = 0;
    var done = false;
    var pageLoaded = false;

    document.addEventListener("DOMContentLoaded", build);
    window.addEventListener("load", function () { pageLoaded = true; });

    /* Coming back through the browser history restores the page as it
       was left, overlay already gone. Make sure it never sticks. */
    window.addEventListener("pageshow", function (e) {
        if (e.persisted) finish(true);
    });

    function build() {
        if (mode === "loader") { buildLoader(); return; }

        box = document.createElement("div");
        box.className = "splash splash--" + mode;
        box.setAttribute("role", "presentation");
        box.innerHTML =
            '<svg class="splash-svg" viewBox="0 0 ' + VB_W + " " + VB_H + '" aria-hidden="true">' +
                "<defs>" +
                    '<filter id="spBlur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="14"/></filter>' +
                    '<filter id="spBeamBlur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="12"/></filter>' +
                    '<filter id="spSoft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter>' +
                    '<radialGradient id="spOrb"><stop offset="0" stop-color="#fbffe6"/><stop offset=".45" stop-color="#d4ff3f"/><stop offset="1" stop-color="#d4ff3f" stop-opacity="0"/></radialGradient>' +
                    '<radialGradient id="spBeam" gradientUnits="userSpaceOnUse" r="420"><stop offset="0" stop-color="#eaff9a" stop-opacity=".9"/><stop offset=".35" stop-color="#d4ff3f" stop-opacity=".4"/><stop offset="1" stop-color="#d4ff3f" stop-opacity="0"/></radialGradient>' +
                    '<mask id="spMask" maskUnits="userSpaceOnUse" x="0" y="0" width="' + VB_W + '" height="' + VB_H + '">' +
                        '<g filter="url(#spSoft)" id="spMaskInner">' +
                            '<polygon id="spBeamMask" fill="#fff"/>' +
                            '<circle id="spReveal" r="0" fill="#fff"/>' +
                        "</g>" +
                    "</mask>" +
                "</defs>" +
                '<g id="spBeamVis" class="splash-beam" filter="url(#spBeamBlur)"><polygon id="spBeamShape" fill="url(#spBeam)"/></g>' +
                textEl("splash-outline", "spOutline") +
                '<g id="spFill" mask="url(#spMask)">' +
                    '<g filter="url(#spBlur)" class="splash-glow">' + textEl("splash-fill") + "</g>" +
                    textEl("splash-fill") +
                "</g>" +
                '<circle id="spOrbGlow" r="0" fill="url(#spOrb)" class="splash-orb-glow"/>' +
                '<circle id="spOrb" r="0" class="splash-orb"/>' +
            "</svg>" +
            '<p class="splash-tag">Pay to meet the people you follow</p>' +
            (mode === "intro" ? '<button type="button" class="splash-skip">Skip</button>' : "");

        document.body.appendChild(box);

        svg = box.querySelector("svg");
        outline = el("spOutline");
        fillGroup = el("spFill");
        orb = el("spOrb");
        orbGlow = el("spOrbGlow");
        beam = el("spBeamVis");
        beamShape = el("spBeamShape");
        beamMask = el("spBeamMask");
        revealCircle = el("spReveal");
        tagline = box.querySelector(".splash-tag");

        var skip = box.querySelector(".splash-skip");
        if (skip) skip.addEventListener("click", function () { finish(); });
        box.addEventListener("click", function () { if (mode === "intro") finish(); });
        document.addEventListener("keydown", onKey);

        /* The orb has to sit in the eye of the "e", which depends on the
           real font metrics, so wait for Poppins (but never for long). */
        whenFontReady(function () {
            placeOrb();
            runIntro();
        });
    }

    function textEl(cls, id) {
        return '<text' + (id ? ' id="' + id + '"' : "") + ' class="' + cls + '" x="' + VB_W / 2 + '" y="' + BASE +
            '" text-anchor="middle" font-size="' + FS + '">' + WORD + "</text>";
    }

    function el(id) { return svg ? svg.querySelector("#" + id) : null; }

    function onKey(e) {
        if (mode === "intro" && !done) finish();
        else if (e.key === "Escape") finish();
    }

    function whenFontReady(cb) {
        var called = false;
        function go() { if (!called) { called = true; cb(); } }
        if (document.fonts && document.fonts.load) {
            document.fonts.load("500 " + FS + 'px "Poppins"', WORD).then(go, go);
        }
        setTimeout(go, 900);
    }

    function placeOrb() {
        var ext = null;
        try { ext = outline.getExtentOfChar(E_INDEX); } catch (e) { ext = null; }
        if (ext && ext.width) {
            orbX = ext.x + ext.width * 0.5;
        } else {
            orbX = VB_W / 2 + FS * 0.25;
        }
        /* The eye of a Poppins "e" sits about 0.37em above the baseline. */
        orbY = BASE - FS * 0.37;

        [orb, orbGlow].forEach(function (c) {
            c.setAttribute("cx", orbX);
            c.setAttribute("cy", orbY);
        });
        var grad = svg.querySelector("#spBeam");
        grad.setAttribute("cx", orbX);
        grad.setAttribute("cy", orbY);
        revealCircle.setAttribute("cx", orbX);
        revealCircle.setAttribute("cy", orbY);
    }

    /* A cone from the orb, pointing at `deg` (0 is right, 90 is down). */
    function cone(deg, spread, len) {
        var a = (deg - spread / 2) * Math.PI / 180;
        var b = (deg + spread / 2) * Math.PI / 180;
        return orbX + "," + orbY + " " +
            (orbX + Math.cos(a) * len) + "," + (orbY + Math.sin(a) * len) + " " +
            (orbX + Math.cos(b) * len) + "," + (orbY + Math.sin(b) * len);
    }

    /* ---------- Timeline helpers ---------- */
    function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
    function seg(t, a, b) { return clamp((t - a) / (b - a)); }
    function ease(x) { return 1 - Math.pow(1 - x, 3); }
    function easeIO(x) { return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
    function lerp(a, b, x) { return a + (b - a) * x; }

    /* ---------- First visit ---------- */
    function runIntro() {
        try { localStorage.setItem(SEEN_KEY, "1"); } catch (e) {}

        if (still) {
            setFrame(1, 0, 0, 1, 1);
            tagline.classList.add("in");
            setTimeout(finish, 1400);
            return;
        }

        var TOTAL = 4900;
        var start = performance.now();

        function frame(now) {
            if (done) return;
            var t = now - start;

            /* 0 to 600: the outline fades up. */
            var outlineA = ease(seg(t, 0, 600)) * 0.55;

            /* 500 to 1000: the eye of the e ignites. */
            var orbP = ease(seg(t, 500, 1000));

            /* 1000 to 2700: the beam sweeps left, then swings down and
               across to the right, lighting letters as it goes. */
            var beamOn = seg(t, 950, 1150) * (1 - seg(t, 2700, 3000));
            var deg;
            if (t < 1600) deg = lerp(205, 165, easeIO(seg(t, 1000, 1600)));
            else deg = lerp(165, -15, easeIO(seg(t, 1600, 2700)));

            /* 2500 to 3100: the whole word fills with light. */
            var reveal = easeIO(seg(t, 2500, 3100));

            setFrame(outlineA ? outlineA / 0.55 : 0, orbP, beamOn, reveal, 0, deg);

            if (t > 2950) tagline.classList.add("in");
            if (t >= TOTAL) { finish(); return; }
            requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
    }

    /* Draws one moment of the intro. */
    function setFrame(outlineP, orbP, beamOn, reveal, unused, deg) {
        outline.style.opacity = (0.55 * outlineP).toFixed(3);

        var r = FS * 0.085 * orbP;
        orb.setAttribute("r", r.toFixed(2));
        orbGlow.setAttribute("r", (r * 4.2).toFixed(2));
        /* The orb gives its light to the word once the word is lit. */
        orb.style.opacity = (1 - reveal * 0.6).toFixed(3);
        orbGlow.style.opacity = (1 - reveal * 0.7).toFixed(3);

        if (typeof deg === "number" && beamOn > 0) {
            beamMask.setAttribute("points", cone(deg, 42, 520));
            beamShape.setAttribute("points", cone(deg, 34, 420));
            beamMask.style.opacity = beamOn.toFixed(3);
            beam.style.opacity = (beamOn * 0.5).toFixed(3);
        } else {
            beamMask.setAttribute("points", "");
            beam.style.opacity = "0";
        }

        /* The lit "e" itself, then the whole word. */
        var eLit = FS * 0.3 * orbP;
        revealCircle.setAttribute("r", Math.max(eLit, reveal * 560).toFixed(1));
    }

    /* ---------- Every visit after ---------- */
    /* ---------- Every visit after: the logo mark loader ----------
       The Greets tile sits in the middle of a white screen and behaves
       like a small living thing: it breathes, wobbles, now and then
       turns away and back, and little bubbles pop up around it. */
    function buildLoader() {
        box = document.createElement("div");
        box.className = "splash splash--loader";
        box.setAttribute("role", "presentation");
        box.innerHTML =
            '<div class="ld">' +
                '<div class="ld-bubbles"></div>' +
                '<div class="ld-turn"><div class="ld-wobble">' +
                    '<svg class="ld-mark" viewBox="0 0 512 512" aria-hidden="true">' +
                        '<defs><linearGradient id="ldGrad" x1="8%" y1="4%" x2="94%" y2="98%">' +
                            '<stop offset="0%" stop-color="#d4ff3f"/><stop offset="52%" stop-color="#7ede35"/><stop offset="100%" stop-color="#16a34a"/>' +
                        "</linearGradient></defs>" +
                        '<rect width="512" height="512" rx="116" fill="url(#ldGrad)"/>' +
                        '<path class="ld-g" d="M346 174 A118 118 0 1 0 374 250 L280 250" fill="none" stroke="#0f2419" stroke-width="54" stroke-linecap="round" stroke-linejoin="round"/>' +
                    "</svg>" +
                "</div></div>" +
            "</div>";
        document.body.appendChild(box);
        document.addEventListener("keydown", onKey);

        /* Start somewhere random in the cycle, so a quick page load
           sometimes catches the turn rather than always the same pose. */
        var phase = "-" + (Math.random() * 3.4).toFixed(2) + "s";
        box.querySelector(".ld-turn").style.animationDelay = phase;
        box.querySelector(".ld-g").style.animationDelay = phase;

        if (!still) bubbles(box.querySelector(".ld-bubbles"));

        var shownAt = performance.now();
        var MIN = 650, MAX = 4000;
        function check() {
            if (done) return;
            var t = performance.now() - shownAt;
            if ((pageLoaded && t >= MIN) || t >= MAX) finish();
            else setTimeout(check, 60);
        }
        check();
    }

    /* Small bubbles that pop up at random spots around the mark,
       a few at a time, then fade. */
    function bubbles(host) {
        var colors = ["#d4ff3f", "#b8f06a", "#86e08a", "#5fd17f"];
        function spawn() {
            if (done || !host.isConnected) return;
            var count = Math.random() < 0.35 ? 3 : 1;
            var base = Math.random() * Math.PI * 2;
            for (var i = 0; i < count; i++) {
                var a = base + (i - 1) * 0.42;
                var dist = 52 + Math.random() * 18;
                var size = count > 1 ? 9 + Math.random() * 5 : 4 + Math.random() * 6;
                var b = document.createElement("span");
                b.className = "ld-bubble";
                b.style.width = b.style.height = size.toFixed(1) + "px";
                b.style.left = (Math.cos(a) * dist - size / 2).toFixed(1) + "px";
                b.style.top = (Math.sin(a) * dist - size / 2).toFixed(1) + "px";
                b.style.background = colors[(Math.random() * colors.length) | 0];
                b.style.animationDelay = (i * 70) + "ms";
                host.appendChild(b);
                setTimeout(remove1.bind(null, b), 1000 + i * 70);
            }
            setTimeout(spawn, 320 + Math.random() * 260);
        }
        function remove1(b) { if (b.parentNode) b.parentNode.removeChild(b); }
        spawn();
    }

    /* ---------- Out ---------- */
    function finish(instant) {
        if (done && !instant) return;
        done = true;
        document.removeEventListener("keydown", onKey);
        root.classList.remove("splash-on", "splash-intro", "splash-loader");

        if (!box) return;
        if (instant || still) {
            remove();
            return;
        }
        box.classList.add("out");
        setTimeout(remove, 520);
    }

    function remove() {
        if (box && box.parentNode) box.parentNode.removeChild(box);
        box = null;
    }
})();
