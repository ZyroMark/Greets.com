/* ============================================================
   Depth cards.

   A photo sits in a rounded frame and moves in 2.5D with the pointer:
   a depth map pushes near things one way and far things the other,
   and the nearest layer (a cutout) is drawn over the frame so it
   breaks out of the edges named in data-pop.

   Markup:
     <figure class="depth" data-depth="park-selfie" data-pop="r" data-inset="7%"
             style="--ar:1600/900" aria-label="...">
     </figure>

   Files used, from /img/greets/:
     NAME.jpg        the graded photo
     NAME-depth.jpg  greyscale depth, white is near
     NAME-fg.webp    the near layer with alpha
   ============================================================ */

(function () {
    var BASE = "/img/greets/";
    var V = "?v=2";        /* bump when the photo files change, so cached copies refresh */
    var ZOOM = 1.06;       /* headroom so displaced samples stay inside the photo */
    var STRENGTH = 0.035;  /* how far, in photo widths, the depth layers travel */
    var FOCUS = 0.45;      /* depth that stays still */
    var POP_DEPTH = 0.88;  /* average depth of the cutout layer */
    var TILT = 5;          /* degrees */
    var DEFAULT_INSET = "7%";

    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var cards = [];
    var pointer = { x: 0, y: 0, t: -1e9 };

    var VERT =
        "attribute vec2 p;varying vec2 v;" +
        "void main(){v=p*.5+.5;v.y=1.-v.y;gl_Position=vec4(p,0.,1.);}";
    var FRAG =
        "precision mediump float;" +
        "uniform sampler2D img;uniform sampler2D dep;uniform vec2 m;uniform float k;uniform float z;uniform float f;" +
        "varying vec2 v;" +
        "void main(){" +
        "vec2 u=(v-.5)/z+.5;vec2 q=u;" +
        /* a few fixed-point steps so edges fold instead of smear */
        "for(int i=0;i<5;i++){float d=texture2D(dep,q).r;q=u-m*(d-f)*k;}" +
        "gl_FragColor=texture2D(img,clamp(q,0.,1.));}";

    function build(fig) {
        var name = fig.getAttribute("data-depth");
        if (!name) return;
        var pop = (fig.getAttribute("data-pop") || "").split(/\s+/);
        var side = { t: 0, r: 0, b: 0, l: 0 };
        var INSET = fig.getAttribute("data-inset") || DEFAULT_INSET;
        pop.forEach(function (s) { if (s in side) side[s] = 1; });

        /* The frame is pulled in on the sides the subject should break out of. */
        var it = side.t ? INSET : "0%", ir = side.r ? INSET : "0%",
            ib = side.b ? INSET : "0%", il = side.l ? INSET : "0%";
        fig.style.setProperty("--it", it);
        fig.style.setProperty("--ir", ir);
        fig.style.setProperty("--ib", ib);
        fig.style.setProperty("--il", il);

        var alt = fig.getAttribute("aria-label") || "";
        fig.setAttribute("role", "img");

        fig.innerHTML =
            '<div class="depth-shade" aria-hidden="true"></div>' +
            '<div class="depth-frame" aria-hidden="true">' +
                '<img class="depth-img" src="' + BASE + name + '.jpg' + V + '" alt="" loading="lazy" decoding="async">' +
            "</div>" +
            (pop[0] ? '<div class="depth-popwrap" aria-hidden="true"><img class="depth-pop" src="' + BASE + name + '-fg.webp' + V + '" alt="" loading="lazy" decoding="async"></div>' : "");

        /* Outside the frame the cutout is free; on the other sides it stops at the frame. */
        var pw = fig.querySelector(".depth-popwrap");
        if (pw) {
            pw.style.clipPath = "inset(" +
                (side.t ? "-30%" : it) + " " + (side.r ? "-30%" : ir) + " " +
                (side.b ? "-30%" : ib) + " " + (side.l ? "-30%" : il) + ")";
        }
        if (alt) fig.setAttribute("aria-label", alt);

        var card = {
            fig: fig, name: name,
            frame: fig.querySelector(".depth-frame"),
            img: fig.querySelector(".depth-img"),
            pop: fig.querySelector(".depth-pop"),
            m: { x: 0, y: 0 }, drawn: { x: 9, y: 9 },
            visible: false, gl: null, seed: Math.random() * 100
        };
        cards.push(card);
        if (!reduced) setupGL(card);
    }

    function loadImage(src) {
        return new Promise(function (res, rej) {
            var i = new Image();
            i.decoding = "async";
            i.onload = function () { res(i); };
            i.onerror = rej;
            i.src = src;
        });
    }

    function setupGL(card) {
        var canvas = document.createElement("canvas");
        canvas.className = "depth-gl";
        var gl = canvas.getContext("webgl", { premultipliedAlpha: false, antialias: false, alpha: false });
        if (!gl) return;

        function sh(type, src) {
            var s = gl.createShader(type);
            gl.shaderSource(s, src);
            gl.compileShader(s);
            return s;
        }
        var prog = gl.createProgram();
        gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
        gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
        gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
        gl.useProgram(prog);

        var buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
        var loc = gl.getAttribLocation(prog, "p");
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

        function tex(unit, image) {
            var t = gl.createTexture();
            gl.activeTexture(gl.TEXTURE0 + unit);
            gl.bindTexture(gl.TEXTURE_2D, t);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
        }

        var u = {
            m: gl.getUniformLocation(prog, "m"),
            k: gl.getUniformLocation(prog, "k"),
            z: gl.getUniformLocation(prog, "z"),
            f: gl.getUniformLocation(prog, "f")
        };

        /* Wait until the card is near the viewport before pulling the textures. */
        card.start = function () {
            if (card.started) return;
            card.started = true;
            Promise.all([loadImage(BASE + card.name + ".jpg" + V), loadImage(BASE + card.name + "-depth.jpg" + V)])
                .then(function (imgs) {
                    tex(0, imgs[0]);
                    tex(1, imgs[1]);
                    gl.uniform1i(gl.getUniformLocation(prog, "img"), 0);
                    gl.uniform1i(gl.getUniformLocation(prog, "dep"), 1);
                    gl.uniform1f(u.k, STRENGTH);
                    gl.uniform1f(u.z, ZOOM);
                    gl.uniform1f(u.f, FOCUS);
                    card.frame.appendChild(canvas);
                    card.gl = { ctx: gl, u: u, canvas: canvas };
                    resize(card);
                    card.drawn.x = 9;
                    requestAnimationFrame(function () { card.fig.classList.add("is-live"); });
                })
                .catch(function () { /* the plain photo stays */ });
        };
    }

    function resize(card) {
        if (!card.gl) return;
        var r = card.fig.getBoundingClientRect();
        var dpr = Math.min(window.devicePixelRatio || 1, 2);
        var w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
        if (card.gl.canvas.width !== w || card.gl.canvas.height !== h) {
            card.gl.canvas.width = w;
            card.gl.canvas.height = h;
            card.gl.ctx.viewport(0, 0, w, h);
            card.drawn.x = 9;
        }
        card.w = r.width;
        card.h = r.height;
    }

    function draw(card) {
        var g = card.gl;
        if (g) {
            g.ctx.uniform2f(g.u.m, card.m.x, card.m.y);
            g.ctx.drawArrays(g.ctx.TRIANGLE_STRIP, 0, 4);
        }
        if (card.pop) {
            var s = (POP_DEPTH - FOCUS) * STRENGTH * ZOOM;
            card.pop.style.transform =
                "translate3d(" + (card.m.x * s * card.w).toFixed(2) + "px," + (card.m.y * s * card.h).toFixed(2) + "px,0) scale(" + ZOOM + ")";
        }
        card.fig.style.transform =
            "perspective(1100px) rotateY(" + (card.m.x * TILT).toFixed(2) + "deg) rotateX(" + (-card.m.y * TILT).toFixed(2) + "deg)";
        card.drawn.x = card.m.x;
        card.drawn.y = card.m.y;
    }

    function tick(now) {
        var idle = now - pointer.t > 2500;
        for (var i = 0; i < cards.length; i++) {
            var c = cards[i];
            if (!c.visible) continue;
            var tx, ty;
            if (idle) {
                /* slow drift so the depth reads on touch screens too */
                var t = now / 1000 + c.seed;
                tx = Math.sin(t * 0.55) * 0.75;
                ty = Math.cos(t * 0.41) * 0.45;
            } else {
                var r = c.fig.getBoundingClientRect();
                tx = (pointer.x - (r.left + r.width / 2)) / (window.innerWidth * 0.5);
                ty = (pointer.y - (r.top + r.height / 2)) / (window.innerHeight * 0.5);
            }
            tx = Math.max(-1, Math.min(1, tx));
            ty = Math.max(-1, Math.min(1, ty));
            c.m.x += (tx - c.m.x) * 0.075;
            c.m.y += (ty - c.m.y) * 0.075;
            if (Math.abs(c.m.x - c.drawn.x) > 0.0008 || Math.abs(c.m.y - c.drawn.y) > 0.0008) draw(c);
        }
        requestAnimationFrame(tick);
    }

    function init() {
        var figs = document.querySelectorAll(".depth[data-depth]");
        if (!figs.length) return;
        Array.prototype.forEach.call(figs, build);

        if (reduced) {
            cards.forEach(function (c) { if (c.pop) c.pop.style.transform = "scale(" + ZOOM + ")"; });
            return;
        }

        var io = new IntersectionObserver(function (entries) {
            entries.forEach(function (e) {
                var c = cards.filter(function (k) { return k.fig === e.target; })[0];
                if (!c) return;
                c.visible = e.isIntersecting;
                if (e.isIntersecting) {
                    if (c.start) c.start();
                    var r = c.fig.getBoundingClientRect();
                    c.w = r.width; c.h = r.height;
                }
            });
        }, { rootMargin: "200px 0px" });
        cards.forEach(function (c) { io.observe(c.fig); });

        window.addEventListener("pointermove", function (e) {
            if (e.pointerType === "touch") return;
            pointer.x = e.clientX;
            pointer.y = e.clientY;
            pointer.t = performance.now();
        }, { passive: true });

        var pending = false;
        window.addEventListener("resize", function () {
            if (pending) return;
            pending = true;
            requestAnimationFrame(function () {
                pending = false;
                cards.forEach(resize);
            });
        });

        requestAnimationFrame(tick);
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
    else init();
})();
