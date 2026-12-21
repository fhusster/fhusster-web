/* Fhusster — shared site behaviour: logo reveal, menu, gameplay video,
   screenshot rail + lightbox, tip pop-up, scroll reveal. */

/* The eight letter PNGs behind the logo (160 KB together) only ever show on
   hover or keyboard focus, which a phone never gives, so the markup carries
   them as data-src: a device with a real pointer loads them straight away,
   anything else the first time the logo is hovered or focused. (The home
   page intro draws its own letters from the same files.) */
(function () {
  var logos = Array.prototype.slice.call(document.querySelectorAll(".logo"));
  if (!logos.length) return;
  var hover = window.matchMedia("(hover: hover)");
  function load(logo) {
    Array.prototype.forEach.call(logo.querySelectorAll(".hletter[data-src]"), function (img) {
      img.src = img.getAttribute("data-src");
      img.removeAttribute("data-src");
    });
  }
  logos.forEach(function (logo) {
    if (hover.matches) { load(logo); return; }
    var once = function () { load(logo); };
    logo.addEventListener("mouseenter", once, { once: true });
    logo.addEventListener("focusin", once, { once: true });
  });
  hover.addEventListener("change", function (event) { if (event.matches) logos.forEach(load); });
})();

/* Header logo: same `extend` reveal as the CSS fallback, but driven with the
   Web Animations API so leaving the logo rewinds the letters from wherever
   they currently are (same speed, stagger played backwards) instead of
   snapping them away. Every letter shares one end time via endDelay, so a
   single reverse() rewinds the whole staggered sequence in sync. */
(function () {
  if (!("animate" in Element.prototype)) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  Array.prototype.forEach.call(document.querySelectorAll(".logo"), function (logo) {
    var letters = logo.querySelectorAll(".hletter");
    if (!letters.length) return;

    logo.classList.add("js-reveal");

    var anims = null;
    var hovered = false;
    var focused = false;

    function build() {
      var slide = -0.030 * logo.getBoundingClientRect().width;
      var ease = "cubic-bezier(.25,.7,.2,1)";
      var delays = Array.prototype.map.call(letters, function (el) {
        return (parseFloat(getComputedStyle(el).getPropertyValue("--d")) || 0) * 1000;
      });
      var maxDelay = Math.max.apply(null, delays);
      anims = Array.prototype.map.call(letters, function (el, i) {
        return el.animate(
          [
            { opacity: 0, transform: "translateX(" + slide + "px)", easing: ease },
            { opacity: 1, offset: 0.4, easing: ease },
            { opacity: 1, transform: "translateX(0px)" }
          ],
          {
            duration: 400,
            delay: delays[i],
            endDelay: maxDelay - delays[i],
            fill: "both"
          }
        );
      });
    }

    function update() {
      var on = hovered || focused || tapped;
      if (!anims) {
        if (on) build(); /* animations autoplay forward on creation */
        return;
      }
      var rate = on ? 1 : -1;
      anims.forEach(function (a) {
        if (a.playbackRate !== rate) a.reverse();
      });
    }

    // A tap makes a phone fire a pretend mouseenter that then sticks until the
    // next tap somewhere else; taps are handled on their own, below.
    logo.addEventListener("mouseenter", function () { if (Date.now() - touchedAt < 1000) return; hovered = true; update(); });
    logo.addEventListener("mouseleave", function () { hovered = false; update(); });
    logo.addEventListener("focusin", function () { if (Date.now() - touchedAt < 1000) return; focused = true; update(); });   // a tap focuses the link too
    logo.addEventListener("focusout", function () { focused = false; update(); });

    /* Touch: there is no hover on a phone, so a tap plays the reveal. It
       starts under the finger the moment it lands and never holds the link
       back: the page change goes ahead at once, and the home page picks the
       reveal up at the point it had reached (the tap's time rides along in
       sessionStorage), holds the full name for a moment and tucks it away.
       A tap on the logo while already on the home page plays it in place. */
    var TAP_KEY = "fhusster_logo_tap";
    var HOLD_MS = 2200;
    var tapped = false;
    var touchedAt = 0;
    var holdTimer = 0;

    function reveal(from) {
      Array.prototype.forEach.call(logo.querySelectorAll(".hletter[data-src]"), function (img) {
        img.src = img.getAttribute("data-src");
        img.removeAttribute("data-src");
      });
      tapped = true;
      update();
      if (from > 0 && anims) anims.forEach(function (a) { a.currentTime = from; });
      clearTimeout(holdTimer);
      holdTimer = setTimeout(function () { tapped = false; update(); }, HOLD_MS);
    }
    function samePage() {
      var here = location.pathname.replace(/index\.html$/, "");
      var there = new URL(logo.href, location.href).pathname.replace(/index\.html$/, "");
      return here === there;
    }
    logo.addEventListener("pointerdown", function (e) {
      if (e.pointerType !== "touch") return;
      touchedAt = Date.now();
      reveal(0);
    });
    logo.addEventListener("click", function (e) {
      if (Date.now() - touchedAt > 1500) return;                 // not a tap
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (samePage()) {
        e.preventDefault();
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      try { sessionStorage.setItem(TAP_KEY, String(touchedAt)); } catch (err) {}
    });
    // Arriving on the home page from a logo tap: carry the reveal on.
    (function () {
      var at = 0;
      try { at = +sessionStorage.getItem(TAP_KEY) || 0; sessionStorage.removeItem(TAP_KEY); } catch (err) {}
      if (!at || !samePage()) return;
      if (document.documentElement.classList.contains("intro-pending")) return;   // the intro spells it out itself
      var elapsed = Date.now() - at;
      if (elapsed < 0 || elapsed > 4000) return;
      // Never land on a finished word: keep the last letters still arriving.
      reveal(Math.min(elapsed, 500));
    })();
  });
})();

/* Menu. On a phone the nav is a full-height sheet under the header: the page
   behind stops scrolling while it is open, Escape closes it, and so does
   following a link or growing the window past the breakpoint. */
(function () {
  var toggle = document.querySelector(".nav-toggle[aria-controls]");
  if (!toggle) return;
  var nav = document.getElementById(toggle.getAttribute("aria-controls"));
  if (!nav) return;
  var wide = window.matchMedia("(min-width:901px)");

  function setOpen(open) {
    nav.classList.toggle("open", open);
    document.documentElement.classList.toggle("nav-open", open);
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
    toggle.setAttribute("aria-label", open ? "Close menu" : "Menu");
  }
  toggle.addEventListener("click", function () { setOpen(!nav.classList.contains("open")); });
  nav.addEventListener("click", function (e) { if (e.target.closest("a")) setOpen(false); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && nav.classList.contains("open")) { setOpen(false); toggle.focus(); }
  });
  wide.addEventListener("change", function (e) { if (e.matches) setOpen(false); });
  // Coming back with the back button must not restore a page with the sheet open.
  window.addEventListener("pageshow", function () { setOpen(false); });
})();

/* Gameplay video. Markup is a .media box holding one <video> with its
   sources as data-src-webm / data-src-mp4, so nothing is fetched until it is
   wanted. app.js adds the controls: play/pause in the middle, sound and full
   screen in the corners.
     - data-ondemand (home page), or any phone: waits to be asked. Reels are
       4 to 19 MB, too much to stream unasked over a cellular link.
     - otherwise: plays muted while on screen, pauses when scrolled away.
     - data-poster: the poster itself is fetched only when the card is near.
     - home page reels go back to their poster once fully out of view.  */
(function () {
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  var ICON = {
    play: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">'
      + '<path class="solid icon-play" d="M8.5 5.2v13.6a.7.7 0 0 0 1.07.6l10.6-6.8a.7.7 0 0 0 0-1.2L9.57 4.6a.7.7 0 0 0-1.07.6Z"/>'
      + '<g class="icon-pause"><rect class="solid" x="6.5" y="5" width="4" height="14" rx="1"/><rect class="solid" x="13.5" y="5" width="4" height="14" rx="1"/></g></svg>',
    sound: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">'
      + '<path class="solid" d="M4 9.5h3.2L12 5.6v12.8l-4.8-3.9H4a.5.5 0 0 1-.5-.5v-4a.5.5 0 0 1 .5-.5Z"/>'
      + '<g class="icon-off"><path d="M16 9.5l5 5M21 9.5l-5 5"/></g>'
      + '<g class="icon-on"><path d="M15.5 9.2a4 4 0 0 1 0 5.6M18.2 6.6a7.6 7.6 0 0 1 0 10.8"/></g></svg>',
    full: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg>'
  };
  function button(cls, icon) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "media-btn " + cls;
    b.innerHTML = icon;
    return b;
  }

  Array.prototype.forEach.call(document.querySelectorAll(".media video"), function (video, i) {
    var frame = video.closest(".media");
    var title = frame.getAttribute("data-title") || "gameplay";
    var home = video.hasAttribute("data-ondemand");
    var onDemand = home || window.matchMedia("(max-width:600px)").matches;
    var visible = false, requestedPlay = false, loaded = false;

    video.removeAttribute("autoplay");
    video.controls = false;
    video.id = video.id || "gameplay-video-" + i;

    function load() {
      if (loaded) return;
      loaded = true;
      [["srcWebm", "video/webm"], ["srcMp4", "video/mp4"]].forEach(function (entry) {
        if (!video.dataset[entry[0]]) return;
        var source = document.createElement("source");
        source.src = video.dataset[entry[0]];
        source.type = entry[1];
        video.appendChild(source);
      });
      video.load();
    }
    function start() {
      load();
      var promise = video.play();
      if (promise) promise.catch(function () {});
    }
    function toggle() {
      if (video.paused) { requestedPlay = true; start(); }
      else { requestedPlay = false; video.pause(); }
    }

    var play = button("media-play", ICON.play);
    play.setAttribute("aria-controls", video.id);
    frame.appendChild(play);
    play.addEventListener("click", function (e) { toggle(); if (e.detail > 0) play.blur(); });
    video.addEventListener("click", toggle);
    function setPlaying(on) {
      frame.classList.toggle("is-playing", on);
      play.setAttribute("aria-label", (on ? "Pause " : "Play ") + title + " video");
    }
    video.addEventListener("play", function () { setPlaying(true); });
    video.addEventListener("pause", function () { setPlaying(false); });
    setPlaying(false);

    // Sound: reels start muted (the only way a browser will autoplay), and
    // the speaker is the viewer's choice. Asking for sound on a reel that is
    // not running is asking for the reel too.
    if (video.hasAttribute("data-sound")) {
      var sound = button("media-sound", ICON.sound);
      sound.setAttribute("aria-controls", video.id);
      frame.appendChild(sound);
      var setSound = function () {
        frame.classList.toggle("is-sounding", !video.muted);
        sound.setAttribute("aria-label", (video.muted ? "Turn on sound for " : "Mute ") + title + " video");
        sound.setAttribute("aria-pressed", String(!video.muted));
      };
      setSound();
      sound.addEventListener("click", function (e) {
        video.muted = !video.muted;
        setSound();
        if (!video.muted && video.paused) { requestedPlay = true; start(); }
        if (e.detail > 0) sound.blur();
      });
      video.addEventListener("volumechange", setSound);
    }

    // Full screen. iPhone Safari cannot put an element in full screen, only a
    // <video> in its own player; everything else takes the standard API and
    // gets the native controls while it is up.
    var full = button("media-full", ICON.full);
    full.setAttribute("aria-controls", video.id);
    full.setAttribute("aria-label", "Play " + title + " video full screen");
    frame.appendChild(full);
    full.addEventListener("click", function (e) {
      requestedPlay = true;
      start();
      if (video.requestFullscreen && document.fullscreenEnabled) {
        video.requestFullscreen().then(function () {
          if (screen.orientation && screen.orientation.lock) screen.orientation.lock("landscape").catch(function () {});
        }).catch(function () {});
      } else if (video.webkitEnterFullscreen) {
        try { video.webkitEnterFullscreen(); }
        catch (err) {
          video.addEventListener("loadedmetadata", function () {
            try { video.webkitEnterFullscreen(); } catch (err2) {}
          }, { once: true });
        }
      }
      if (e.detail > 0) full.blur();
    });
    document.addEventListener("fullscreenchange", function () {
      video.controls = document.fullscreenElement === video;
    });

    function reset() {
      requestedPlay = false;
      video.pause();
      try { video.currentTime = 0; } catch (e) {}
      video.load();          // restores the poster and drops the buffer
      setPlaying(false);
    }
    function updatePlayback() {
      // On demand, scrolling never starts a reel: it only pauses one that is
      // running and picks it back up where the viewer left it.
      if (onDemand && !requestedPlay) { video.pause(); return; }
      if (visible && !document.hidden && (!reduced.matches || requestedPlay)) start();
      else video.pause();
    }
    reduced.addEventListener("change", function () { requestedPlay = false; updatePlayback(); });
    document.addEventListener("visibilitychange", updatePlayback);

    if (video.dataset.poster) {
      var showPoster = function () { video.poster = video.dataset.poster; delete video.dataset.poster; };
      if ("IntersectionObserver" in window) {
        var posterWatch = new IntersectionObserver(function (entries) {
          if (!entries[0].isIntersecting) return;
          showPoster();
          posterWatch.disconnect();
        }, { rootMargin: "50% 0px" });
        posterWatch.observe(video);
      } else showPoster();
    }
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
        updatePlayback();
      }, { threshold: 0.1 }).observe(video);
      if (home) {
        // threshold 0: not intersecting means not one pixel is on screen.
        new IntersectionObserver(function (entries) {
          if (!entries[0].isIntersecting && loaded && document.fullscreenElement !== video) reset();
        }, { threshold: 0 }).observe(video);
      }
    } else {
      visible = true;
      updatePlayback();
    }
  });
})();

/* Screenshot rail arrows (desktop; a phone just swipes). The buttons live in
   the markup next to the heading and are pointed at their rail by
   data-shots="<rail id>". */
(function () {
  Array.prototype.forEach.call(document.querySelectorAll(".shots-nav[data-shots]"), function (navEl) {
    var rail = document.getElementById(navEl.getAttribute("data-shots"));
    var prev = navEl.querySelector("[data-dir='-1']"), next = navEl.querySelector("[data-dir='1']");
    if (!rail || !prev || !next) return;
    function step(dir) {
      rail.scrollBy({ left: dir * Math.max(240, rail.clientWidth * 0.8), behavior: "smooth" });
    }
    prev.addEventListener("click", function () { step(-1); });
    next.addEventListener("click", function () { step(1); });
    var ticking = false;
    function sync() {
      ticking = false;
      prev.disabled = rail.scrollLeft < 4;
      next.disabled = rail.scrollLeft + rail.clientWidth > rail.scrollWidth - 4;
    }
    rail.addEventListener("scroll", function () {
      if (!ticking) { ticking = true; requestAnimationFrame(sync); }
    }, { passive: true });
    window.addEventListener("resize", sync, { passive: true });
    sync();
  });
})();

/* Screenshot lightbox. The thumbnail's own image is copied into a fixed
   layer and flown, by transform alone, from where it sits to its natural
   size in the middle of the viewport; the shade behind fades in on the same
   beat. Closing measures the thumbnail AGAIN — the page may have scrolled —
   and flies back to wherever it is now. */
(function () {
  var shots = document.querySelectorAll(".shot img");
  if (!shots.length) return;
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  var open = null;   // { source, img, shade }

  /* Where the enlarged copy lands. A phone held upright is the one case the
     picture cannot simply grow into: these screenshots are twice as wide as
     they are tall and the thumbnail already spans the column, so fitting one
     across the width again returns it at the size it left. Turned a quarter
     , the same picture fills the LONG side of the screen instead — about
     twice the size, which is the enlargement that was asked for. */
  function targetRect(source) {
    var nw = source.naturalWidth || source.width, nh = source.naturalHeight || source.height;
    var vw = document.documentElement.clientWidth, vh = window.innerHeight;
    var aspect = nw / Math.max(nh, 1);
    var flat = Math.min(1, (vw * 0.94) / nw, (vh * 0.9) / nh);
    var turned = (vh > vw && aspect >= 1.5)
      ? Math.min(1, (vh * 0.92) / nw, (vw * 0.94) / nh)
      : 0;
    // Only turn it if that is the bigger picture, and by a margin worth the move.
    var rot = turned > flat * 1.25;
    var scale = rot ? turned : flat;
    var w = nw * scale, h = nh * scale;
    return { x: (vw - w) / 2, y: (vh - h) / 2, w: w, h: h, rot: rot };
  }
  function place(img, from, to) {
    // `to` is the box the copy is laid out in; `from` is where it appears to be.
    // A turned copy cannot be flown from the thumbnail's own corners, so it
    // pops from the middle instead — the same gesture, told in one move.
    if (to.rot) { img.style.transform = "rotate(90deg) scale(.86)"; img.style.opacity = "0"; return; }
    img.style.transform = "translate(" + (from.left - to.x) + "px," + (from.top - to.y) + "px) scale(" +
      (from.width / to.w) + "," + (from.height / to.h) + ")";
  }
  function show(source) {
    if (open) return;
    var to = targetRect(source);
    var shade = document.createElement("div");
    shade.className = "lightbox-shade";
    var img = document.createElement("img");
    img.className = "lightbox-img";
    img.src = source.currentSrc || source.src;
    img.alt = source.alt;
    img.style.width = to.w + "px";
    img.style.height = to.h + "px";
    img.style.left = to.x + "px";
    img.style.top = to.y + "px";
    if (to.rot) img.classList.add("is-turned");
    place(img, source.getBoundingClientRect(), to);
    document.body.appendChild(shade);
    document.body.appendChild(img);
    source.classList.add("is-lightbox-source");
    open = { source: source, img: img, shade: shade, to: to };
    img.getBoundingClientRect();            // commit the start pose
    shade.classList.add("is-on");
    img.style.transform = to.rot ? "rotate(90deg)" : "none";
    img.style.opacity = "1";
    shade.addEventListener("click", hide);
    img.addEventListener("click", hide);
  }
  function hide() {
    if (!open || open.closing) return;
    var o = open;
    o.closing = true;
    function done() {
      if (!o.img.parentNode) return;
      o.source.classList.remove("is-lightbox-source");
      o.img.remove();
      o.shade.remove();
      open = null;
      o.source.focus({ preventScroll: true });
    }
    o.shade.classList.remove("is-on");
    place(o.img, o.source.getBoundingClientRect(), o.to);
    if (reduced.matches) { done(); return; }
    o.img.addEventListener("transitionend", done, { once: true });
    setTimeout(done, 400);                  // a transition that never fires must not strand it
  }

  Array.prototype.forEach.call(shots, function (source) {
    source.tabIndex = 0;
    source.setAttribute("role", "button");
    source.setAttribute("aria-label", "Enlarge screenshot: " + source.alt);
    source.addEventListener("click", function () { show(source); });
    source.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); show(source); }
    });
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") hide(); });
  window.addEventListener("resize", hide);
})();

/* Tip pop-up. Ko-fi's own tip panel (the card form runs on the Stripe
   account Ko-fi is connected to) opens over the page instead of sending the
   visitor to ko-fi.com. The frame is only built on the first open, so nobody
   who never presses the tip button loads anything from Ko-fi. A modified click
   (new tab, new window) and a page without JS still follow the plain link. */
(function () {
  var buttons = document.querySelectorAll('[data-link="tip"]');
  if (!buttons.length || typeof HTMLDialogElement === "undefined") return;
  var button = buttons[0];   // focus returns to whichever one opened it
  var PANEL = "https://ko-fi.com/fhussterdev/?hidefeed=true&widget=true&embed=true&preview=true";
  var dialog = null;

  function build() {
    dialog = document.createElement("dialog");
    dialog.className = "tip-dialog";
    dialog.setAttribute("aria-label", "Support Fhusster on Ko-fi");
    var close = document.createElement("button");
    close.type = "button";
    close.className = "tip-close";
    close.setAttribute("aria-label", "Close");
    close.textContent = "\u00D7";
    close.addEventListener("click", function () { dialog.close(); });
    var frame = document.createElement("iframe");
    frame.className = "tip-frame";
    frame.title = "Ko-fi tip panel";
    // Safari 17+ only offers Apple Pay inside a cross-origin frame that is
    // explicitly allowed to use the Payment Request API.
    frame.allow = "payment";
    frame.src = PANEL;
    dialog.appendChild(close);
    dialog.appendChild(frame);
    // A press on the dimmed backdrop lands on the dialog itself: close.
    dialog.addEventListener("click", function (e) { if (e.target === dialog) dialog.close(); });
    dialog.addEventListener("close", function () {
      document.documentElement.classList.remove("tip-open");
      button.focus({ preventScroll: true });
    });
    document.body.appendChild(dialog);
  }

  Array.prototype.forEach.call(buttons, function (b) { b.addEventListener("click", function (e) {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    button = b;
    if (!dialog) build();
    document.documentElement.classList.add("tip-open");
    dialog.showModal();
  }); });
})();

/* Scroll reveal. Only blocks that are still below the fold when this runs
   are hidden, so nothing already on screen blinks; each fades up once as it
   arrives and is then left alone. One observer, transform and opacity only. */
(function () {
  if (!("IntersectionObserver" in window)) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (document.documentElement.classList.contains("intro-pending")) return;   // the intro is the entrance
  var fold = window.innerHeight;
  var items = Array.prototype.filter.call(
    document.querySelectorAll("main .section-head, main .card, main .trio > *, main .mode, main .band, main .split, main .post, main .shots, main .xmas, main .contact-grid > *, main .cta-card"),
    function (el) { return el.getBoundingClientRect().top > fold && !el.parentElement.closest(".card, .split, .xmas"); }
  );
  if (!items.length) return;
  var watch = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("in");
      watch.unobserve(entry.target);
    });
  }, { rootMargin: "0px 0px -8% 0px" });
  items.forEach(function (el) { el.classList.add("rv"); watch.observe(el); });
})();

/* Heavy Bag's diamond is wider than a phone and scrolls sideways in its box:
   start it on the diamond itself, not on the empty left margin. */
(function () {
  var figure = document.querySelector(".hb-diamond-figure");
  if (figure && figure.scrollWidth > figure.clientWidth) figure.scrollLeft = (figure.scrollWidth - figure.clientWidth) / 2;
})();
