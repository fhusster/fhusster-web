/* Fhusster intro, ported from fhusster-intro.html.
   Runs only when the inline <head> script has set html.intro-pending
   (once per session + no prefers-reduced-motion). The heavy asset file
   (intro-assets.js: FRAMES as byte-for-byte copies of the originals;
   EMBLEM_SRC and LETTERS point at the header's own PNGs) is loaded on demand
   so returning visitors never fetch it. The <head> gate preloads it with the
   SAME URL as below so the download starts with the stylesheet instead of
   after every deferred script has run; keep the two in step. */
(function () {
  var root = document.documentElement;
  if (!root.classList.contains("intro-pending")) return;

  // the intro always hands over a site at the top (instant: the page's own
  // smooth scrolling must not be seen running under the overlay)
  window.scrollTo({ top: 0, left: 0, behavior: "instant" });

  /* Mark seen as soon as the intro is committed to, so it plays exactly once
     per session (sessionStorage: a new tab or browser start plays it again). */
  try { sessionStorage.setItem("fhusster_intro_seen", "1"); } catch (e) {}

  var script = document.createElement("script");
  script.src = "assets/js/intro-assets.js?v=20261028a";
  script.onload = function () { runIntro(); };
  script.onerror = function () { if (skipped) return; skipped = true; clearTimeout(loadTimer); finish(true); };
  document.head.appendChild(script);

  /* How long the page may stay white waiting for the intro's pictures. Past
     this the intro is skipped and the site simply appears: a late, stuttering
     intro is worse than none. */
  var LOAD_LIMIT_MS = 4000;
  // ...and never later than 8 s after the visit began, however slow the link.
  if (window.performance && performance.now) LOAD_LIMIT_MS = Math.min(LOAD_LIMIT_MS, Math.max(500, 8000 - performance.now()));
  var started = false;
  var skipped = false;
  var loadTimer = setTimeout(function () {
    if (started) return;
    skipped = true;
    finish(true);
  }, LOAD_LIMIT_MS);

  /* Resolves once the picture can be painted without a decode pause, or has
     failed for good (the intro then runs without it rather than hanging). */
  function whenReady(img) {
    function loaded() {
      return new Promise(function (resolve) {
        if (img.complete) { resolve(); return; }
        img.addEventListener("load", resolve, { once: true });
        img.addEventListener("error", resolve, { once: true });
      });
    }
    if (!img.decode) return loaded();
    return img.decode().catch(loaded);
  }

  function runIntro() {
    var intro = document.getElementById("intro");
    if (skipped) return;
    if (!intro || typeof FRAMES === "undefined") { clearTimeout(loadTimer); finish(true); return; }

    /* Build the stage (same structure as the original file). The emblem's
       frame sequence is painted on a canvas from pictures decoded ahead of
       time: swapping an <img>'s src every frame makes the browser decode on
       the spot, and a frame that is not ready in time shows as a blank. */
    var stage = document.createElement("div");
    stage.className = "intro-stage";

    var emblem = document.createElement("div");
    emblem.className = "emblem";
    var seq = document.createElement("canvas");
    seq.className = "seq";
    var finalimg = document.createElement("img");
    finalimg.className = "finalimg";
    finalimg.alt = "";
    finalimg.src = EMBLEM_SRC;
    emblem.appendChild(seq);
    emblem.appendChild(finalimg);

    var word = document.createElement("div");
    word.className = "word";
    var letters = LETTERS.map(function (L) {
      var img = document.createElement("img");
      img.className = "letter";
      img.alt = "";
      img.style.left = L.left;
      img.style.top = L.top;
      img.style.width = L.width;
      img.style.setProperty("--d", L.d);
      img.src = L.src;
      word.appendChild(img);
      return img;
    });

    stage.appendChild(emblem);
    stage.appendChild(word);

    /* ---- original timing constants, preserved ---- */
    var FORM_MS = 540;      // formation
    var DOCK_AT = 840;      // small pause after forming, then slide left
    var OUTRO_AT = 2300;
    var OUTRO_MS = 800;

    var CENTER = "translate(calc(0.2422 * var(--sw)), calc(-0.0037 * var(--sh)))";
    var GROW_END = 0.90;    // reaches full size ~4 frames before the end
    var easeInOut = function (x) { return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; };

    var frames = FRAMES.map(function (s) { var i = new Image(); i.src = s; return i; });

    /* Nothing is shown, and no clock starts, until every picture the intro
       uses is decoded: the 41 frames, the finished emblem and the 8 letters.
       Then ONE clock (the animation-frame timestamp) runs the whole
       sequence: formation, dock, letters, fade, hand-over. With separate
       timers for each part, a busy page let them drift apart. */
    Promise.all(frames.concat([finalimg], letters).map(whenReady)).then(function () {
      if (skipped) return;
      started = true;
      clearTimeout(loadTimer);

      var ctx = seq.getContext("2d");
      seq.width = frames[0].naturalWidth || 440;
      seq.height = frames[0].naturalHeight || 461;
      var shown = -1;
      function draw(i) {
        if (i === shown || !ctx) return;
        shown = i;
        ctx.clearRect(0, 0, seq.width, seq.height);
        if (frames[i].naturalWidth) ctx.drawImage(frames[i], 0, 0, seq.width, seq.height);
      }
      draw(0);
      emblem.style.transform = CENTER + " scale(0.3)";
      intro.appendChild(stage);

      var start = null;
      var docked = false;
      var fading = false;
      function tick(t) {
        if (start === null) {
          start = t;
          stage.classList.add("play");        // starts the letters' own delays (CSS)
        }
        var el = t - start;
        if (el < FORM_MS) {
          var p = el / FORM_MS;
          draw(Math.min(frames.length - 1, Math.floor(p * frames.length)));
          var s = 0.3 + 0.7 * easeInOut(Math.min(1, p / GROW_END));
          emblem.style.transform = CENTER + " scale(" + s.toFixed(4) + ")";
        } else if (!docked) {
          draw(frames.length - 1);
          emblem.style.transform = CENTER;      // full size during the hold
          if (el >= DOCK_AT) {
            emblem.style.transform = "";        // hand off to CSS for the slide
            emblem.classList.add("docked");
            docked = true;
          }
        }
        /* Outro: stage fades into white, then the site slides up over it. */
        if (el >= OUTRO_AT && !fading) {
          fading = true;
          stage.style.transition = "opacity " + OUTRO_MS + "ms ease-in-out";
          stage.style.opacity = 0;
        }
        if (el >= OUTRO_AT + OUTRO_MS) { finish(false); return; }
        requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
  }

  /* The <head> gate parked a deep-link anchor so the page would not jump
     under the intro; now that the site is in place, go to it. */
  function goToParkedAnchor(smooth) {
    var hash = window.__introHash;
    if (!hash) return;
    window.__introHash = null;
    history.replaceState(null, "", location.pathname + location.search + hash);
    var target = null;
    try { target = document.querySelector(hash); } catch (e) {}
    if (target) target.scrollIntoView({ behavior: smooth ? "smooth" : "auto" });
  }

  function finish(instant) {
    var intro = document.getElementById("intro");
    if (instant) {
      root.classList.remove("intro-pending");
      if (intro) intro.remove();
      goToParkedAnchor(false);
      return;
    }
    root.classList.add("site-enter");   // .site: translateY(100vh) -> 0, .7s ease-out
    var done = false;
    function end() {
      if (done) return;
      done = true;
      root.classList.remove("intro-pending");
      root.classList.remove("site-enter");
      if (intro) intro.remove();
      goToParkedAnchor(true);
    }
    var site = document.querySelector(".site");
    if (site) {
      site.addEventListener("transitionend", function (e) {
        /* Only the .site slide itself may finish the sequence; transitionend
           bubbles up from children and would otherwise end it early. */
        if (e.target === site && e.propertyName === "transform") end();
      });
    }
    setTimeout(end, 900); // fallback if transitionend never fires
  }
})();
