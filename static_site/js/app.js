/* ============================================================
   Shared chrome: nav state, mobile menu, footer, report modal.
   ============================================================ */

document.addEventListener("DOMContentLoaded", function () {
    buildSkipLink();
    buildPreviewBar();
    buildNav();
    buildFooter();
    buildReportModal();
    enhanceOptions();
});

/* Broken profile photos fall back to a plain silhouette. Done with one
   capturing listener rather than inline onerror attributes, so the
   Content Security Policy can forbid inline script entirely. */
document.addEventListener("error", function (e) {
    var img = e.target;
    if (!img || img.tagName !== "IMG" || img.getAttribute("data-fallback") === "done") return;
    img.setAttribute("data-fallback", "done");
    if (img.getAttribute("data-fallback-hide") !== null) img.style.display = "none";
    else img.src = FALLBACK_IMG;
}, true);

/* Keyboard users jump past the navigation straight to the page. */
function buildSkipLink() {
    var main = document.querySelector("main");
    if (!main) return;
    if (!main.id) main.id = "main";
    var a = document.createElement("a");
    a.className = "skip-link";
    a.href = "#" + main.id;
    a.textContent = "Skip to content";
    document.body.insertBefore(a, document.body.firstChild);
}

/* Greets has no backend yet. Anyone landing on the public site is told
   so plainly, on every page, before they type anything into it. */
function buildPreviewBar() {
    var bar = document.createElement("div");
    bar.className = "preview-bar";
    bar.setAttribute("role", "note");
    bar.innerHTML =
        '<div class="container">' + ico("info") +
        "<span><strong>Preview.</strong> Profiles are samples. No payments are taken, no calls are connected and no reports are sent. " +
        "Anything you enter stays in this browser.</span></div>";
    var nav = el("nav");
    document.body.insertBefore(bar, nav || document.body.firstChild);
}

/* The segmented pickers are labels styled as cards. Give them radio
   semantics and make them work from the keyboard, wherever they appear. */
function enhanceOptions() {
    function prep(root) {
        Array.prototype.forEach.call((root || document).querySelectorAll(".seg"), function (seg) {
            seg.setAttribute("role", "radiogroup");
            Array.prototype.forEach.call(seg.querySelectorAll(".opt"), function (opt) {
                if (!opt.hasAttribute("tabindex")) opt.setAttribute("tabindex", "0");
                opt.setAttribute("role", "radio");
                opt.setAttribute("aria-checked", opt.classList.contains("sel") ? "true" : "false");
            });
        });
    }
    prep(document);

    if (typeof MutationObserver === "function") {
        new MutationObserver(function () { prep(document); })
            .observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
    }

    document.addEventListener("keydown", function (e) {
        var t = e.target;
        if (!t || !t.classList || !t.classList.contains("opt")) return;
        if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            t.click();
        }
    });
}

function currentPage() {
    var p = location.pathname.split("/").pop() || "index";
    return p.replace(".html", "") || "index";
}

function buildNav() {
    var host = el("nav");
    if (!host) return;

    var page = currentPage();
    var user = Session.get();

    var links = [
        { href: "/", label: "Home", key: "index" },
        { href: "/dashboard", label: "Browse", key: "dashboard" },
        { href: "/about", label: "About", key: "about" },
        { href: "/safety", label: "Safety", key: "safety" }
    ];

    var linkHtml = links.map(function (l) {
        return '<a href="' + l.href + '"' + (page === l.key ? ' class="active" aria-current="page"' : "") + ">" + l.label + "</a>";
    }).join("");

    var actions;
    if (user) {
        actions =
            '<span class="chip chip-grad">' + ico("user") + "@" + esc(user.username) + "</span>" +
            '<button class="btn btn-ghost btn-sm" id="navSignOut">' + ico("logout") + "Sign out</button>";
    } else {
        actions =
            '<a href="/auth" class="btn btn-ghost btn-sm">Sign in</a>' +
            '<a href="/auth#join" class="btn btn-primary btn-sm">Join Greets</a>';
    }

    host.className = "nav";
    host.setAttribute("aria-label", "Main");
    host.innerHTML =
        '<div class="container nav-inner">' +
            '<a href="/" class="logo"><img class="logo-mark" src="/logo.svg" alt="" width="32" height="32">Greets</a>' +
            '<div class="nav-links" id="navLinks">' + linkHtml + "</div>" +
            '<div class="nav-actions">' + actions +
                '<button class="nav-toggle" id="navToggle" aria-label="Menu" aria-expanded="false" aria-controls="navLinks">' + ico("menu") + "</button>" +
            "</div>" +
        "</div>";

    var toggle = el("navToggle");
    if (toggle) {
        toggle.addEventListener("click", function () {
            var open = el("navLinks").classList.toggle("open");
            toggle.innerHTML = ico(open ? "close" : "menu");
            toggle.setAttribute("aria-expanded", open ? "true" : "false");
        });
    }

    var out = el("navSignOut");
    if (out) {
        out.addEventListener("click", function () {
            Session.clear();
            location.href = "/";
        });
    }
}

function buildFooter() {
    var host = el("footer");
    if (!host) return;

    host.className = "footer";
    host.innerHTML =
        '<div class="container">' +
            '<div class="footer-grid">' +
                "<div>" +
                    '<a href="/" class="logo"><img class="logo-mark" src="/logo.svg" alt="" width="32" height="32">Greets</a>' +
                    '<p class="footer-note">Book real time with the people you follow. Every meet happens inside Greets, on video or voice, and never over a phone number.</p>' +
                "</div>" +
                "<div>" +
                    "<h4>Explore</h4>" +
                    '<div class="footer-links">' +
                        '<a href="/dashboard">Browse Greeties</a>' +
                        '<a href="/about">About</a>' +
                        '<a href="/auth#join">Get paid to be met</a>' +
                    "</div>" +
                "</div>" +
                "<div>" +
                    "<h4>Trust</h4>" +
                    '<div class="footer-links">' +
                        '<a href="/safety">Safety and reporting</a>' +
                        '<a href="/terms">Terms and conditions</a>' +
                        '<a href="/privacy">Privacy policy</a>' +
                    "</div>" +
                "</div>" +
                "<div>" +
                    "<h4>Account</h4>" +
                    '<div class="footer-links">' +
                        '<a href="/auth">Sign in</a>' +
                        '<a href="/auth#join">Create an account</a>' +
                        '<button type="button" class="link-btn" id="footReport">Report someone</button>' +
                    "</div>" +
                "</div>" +
            "</div>" +
            '<div class="footer-base">' +
                "<span>Copyright " + new Date().getFullYear() + " Greets.com. Preview build.</span>" +
                "<span>Greets is not a dating service.</span>" +
            "</div>" +
        "</div>";

    var r = el("footReport");
    if (r) {
        r.addEventListener("click", function (e) {
            e.preventDefault();
            openReport("");
        });
    }
}

/* ---------- Report modal ---------- */
function buildReportModal() {
    var box = document.createElement("div");
    box.className = "modal";
    box.id = "reportModal";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-labelledby", "reportTitle");
    box.innerHTML =
        '<div class="modal-bg" data-close="1"></div>' +
        '<div class="modal-box">' +
            '<div id="reportForm">' +
                '<div class="row between gap-4" style="align-items:flex-start;margin-bottom:.4rem;">' +
                    '<h3 id="reportTitle">Report a problem</h3>' +
                    '<button class="btn btn-ghost btn-sm" data-close="1" aria-label="Close" style="padding:.4rem;">' + ico("close") + "</button>" +
                "</div>" +
                '<p class="muted" style="font-size:.89rem;margin-bottom:1.4rem;">When Greets launches, reports go to the safety team and the other person is never told who filed one. In this preview, nothing you write here is sent anywhere.</p>' +
                '<div class="field">' +
                    '<label class="label" for="reportWho">Who are you reporting</label>' +
                    '<input class="input" id="reportWho" placeholder="Name or username">' +
                "</div>" +
                '<div class="field">' +
                    '<label class="label" for="reportWhy">What happened</label>' +
                    '<select class="input" id="reportWhy">' +
                        "<option>Sexual content or a sexual request</option>" +
                        "<option>Harassment or abuse</option>" +
                        "<option>Threats or intimidation</option>" +
                        "<option>Asked me to move off Greets</option>" +
                        "<option>Asked for my phone number or address</option>" +
                        "<option>Did not show up for a paid meet</option>" +
                        "<option>Impersonating someone else</option>" +
                        "<option>Something else</option>" +
                    "</select>" +
                "</div>" +
                '<div class="field">' +
                    '<label class="label" for="reportMore">Anything you want to add</label>' +
                    '<textarea class="input" id="reportMore" rows="3" placeholder="Optional"></textarea>' +
                "</div>" +
                '<div class="notice warn mt-4">' + ico("shield") +
                    "<span>Anything sexual, abusive or threatening gets an account removed. Serious cases are passed to the authorities.</span>" +
                "</div>" +
                '<div class="row gap-3 mt-6">' +
                    '<button class="btn btn-primary full" id="reportSend">' + ico("flag") + "Send report</button>" +
                    '<button class="btn btn-ghost" data-close="1">Cancel</button>' +
                "</div>" +
            "</div>" +
            '<div id="reportDone" style="display:none;text-align:center;padding:1rem 0;">' +
                '<div class="modal-ico">' + ico("check") + "</div>" +
                "<h3>Report not sent</h3>" +
                '<p class="muted mt-2" style="font-size:.91rem;">This is a preview, so reports are not delivered yet. If you are in immediate danger, contact your local emergency services.</p>' +
                '<button class="btn btn-primary mt-6" data-close="1">Close</button>' +
            "</div>" +
        "</div>";
    document.body.appendChild(box);

    box.addEventListener("click", function (e) {
        var hit = e.target.closest ? e.target.closest("[data-close]") : null;
        if (hit) closeReport();
    });

    document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && el("reportModal").classList.contains("open")) closeReport();
    });

    el("reportSend").addEventListener("click", function () {
        el("reportForm").style.display = "none";
        el("reportDone").style.display = "block";
        var done = el("reportDone").querySelector("button");
        if (done) done.focus();
    });
}

var reportOpener = null;

function openReport(name) {
    var m = el("reportModal");
    if (!m) return;
    reportOpener = document.activeElement;
    el("reportForm").style.display = "block";
    el("reportDone").style.display = "none";
    el("reportWho").value = name || "";
    m.classList.add("open");
    el("reportWho").focus();
}

function closeReport() {
    var m = el("reportModal");
    if (!m || !m.classList.contains("open")) return;
    m.classList.remove("open");
    if (reportOpener && reportOpener.focus) reportOpener.focus();
    reportOpener = null;
}
