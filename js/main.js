/* ==========================================================================
   Fathom — motion layer
   One IIFE. Numbered sections. boot() at the bottom wires them in order.
   Lenis drives GSAP's ticker so the whole page runs on a single rAF loop.
   ========================================================================== */

(function () {
  'use strict';

  /* ---------------------------------------------------------------- 0. env */

  var HAS_GSAP = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';
  var REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var HAS_LENIS = typeof window.Lenis !== 'undefined';
  var MOTION = HAS_GSAP && !REDUCED;
  var FINE = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  var root = document.documentElement;
  var lenis = null;

  if (!MOTION) root.classList.remove('js-anim');
  if (HAS_GSAP) {
    gsap.registerPlugin(ScrollTrigger);
    if (window.ScrollToPlugin) gsap.registerPlugin(ScrollToPlugin);
    gsap.config({ force3D: true });
    /* No limitCallbacks here: it suppresses onEnter when the scroll position
       jumps past a trigger in one update (deep link, reload mid-page, fast
       fling), which would leave whole sections stuck at opacity 0. */
    ScrollTrigger.config({ ignoreMobileResize: true });
  }

  var $  = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };

  /* ------------------------------------------------------------- 1. lenis */

  function initLenis() {
    if (!MOTION || !HAS_LENIS) return;

    lenis = new Lenis({
      /* Framerate-independent lerp, not a fixed duration. Duration mode
         restarts an easing curve on every wheel tick, which is exactly what
         makes continuous scrolling feel rubbery. */
      lerp: 0.1,
      smoothWheel: true,
      wheelMultiplier: 1,
      touchMultiplier: 1.6,
      syncTouch: false
    });

    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
    gsap.ticker.lagSmoothing(0);
    window.__lenis = lenis;
  }

  function scrollToY(y, opts) {
    if (lenis) lenis.scrollTo(y, Object.assign({ duration: 1.1 }, opts || {}));
    else window.scrollTo({ top: y, behavior: REDUCED ? 'auto' : 'smooth' });
  }

  /* ------------------------------------------------- 2. line splitting */

  /* Splits a heading on its <br> tags into masked lines. Node groups are
     *moved*, never re-serialised, so inline elements (the accent <em class=
     "mark">) survive intact — a word-measuring splitter would destroy them. */
  function splitLines(el) {
    if (el.dataset.split === 'done') return $$('.ln__i', el);
    var groups = [[]];
    Array.prototype.forEach.call(el.childNodes, function (n) {
      if (n.nodeName === 'BR') groups.push([]);
      else groups[groups.length - 1].push(n);
    });
    var frag = document.createDocumentFragment();
    groups.forEach(function (nodes) {
      if (!nodes.length) return;
      var line = document.createElement('span');
      line.className = 'ln';
      line.style.display = 'block';
      var inner = document.createElement('span');
      inner.className = 'ln__i';
      inner.style.display = 'block';
      nodes.forEach(function (n) { inner.appendChild(n); });
      line.appendChild(inner);
      frag.appendChild(line);
    });
    el.innerHTML = '';
    el.appendChild(frag);
    el.dataset.split = 'done';
    return $$('.ln__i', el);
  }

  function revealLines(el, delay) {
    var lines = splitLines(el);
    return gsap.fromTo(lines,
      { yPercent: 108 },
      {
        yPercent: 0, duration: 1.05, ease: 'power3.out',
        stagger: 0.09, delay: delay || 0,
        onComplete: function () {
          /* release the clip so descenders and the accent bar aren't cut */
          $$('.ln', el).forEach(function (l) { l.style.overflow = 'visible'; });
        }
      }
    );
  }

  /* ------------------------------------------------------- 3. reveals */

  function initReveals() {
    if (!MOTION) return;

    $$('[data-split]').forEach(function (el) {
      if (el.closest('.foot') || el.closest('.hero')) {
        splitLines(el);
        gsap.set($$('.ln__i', el), { yPercent: 108 });
      }
      if (el.closest('.hero')) {
        el._heroReveal = function () { return revealLines(el, 0); };
        return;
      }
      splitLines(el);
      gsap.set($$('.ln__i', el), { yPercent: 108 });
      ScrollTrigger.create({
        trigger: el, start: 'top 88%', once: true,
        onEnter: function () { revealLines(el); }
      });
    });

    $$('[data-reveal]').forEach(function (el) {
      var tween = function () {
        return gsap.to(el, { opacity: 1, y: 0, duration: .85, ease: 'power3.out' });
      };
      gsap.set(el, { opacity: 0, y: 20 });
      if (el.closest('.hero')) { el._heroReveal = tween; return; }
      ScrollTrigger.create({
        trigger: el, start: 'top 90%', once: true, onEnter: tween
      });
    });

    $$('[data-stagger]').forEach(function (wrap) {
      var kids = Array.prototype.slice.call(wrap.children);
      gsap.set(kids, { opacity: 0, y: 22 });
      ScrollTrigger.create({
        trigger: wrap, start: 'top 88%', once: true,
        onEnter: function () {
          gsap.to(kids, {
            opacity: 1, y: 0, duration: .8, ease: 'power3.out', stagger: .07
          });
        }
      });
    });
  }

  /* -------------------------------------------------------- 4. curtain */

  function runCurtain() {
    var logoCurtain = document.getElementById('logoCurtain') || document.getElementById('curtain');

    var fireHero = function () {
      $$('.hero [data-reveal], .hero [data-split]').forEach(function (el) {
        if (el._heroReveal) el._heroReveal();
      });
      var mark = $('.hero__title .mark') || $('.hero__highlight');
      if (mark) {
        gsap.fromTo(mark, 
          { '--markScale': 0, opacity: 0, scale: 0.96 },
          { '--markScale': 1, opacity: 1, scale: 1, duration: 0.65, ease: 'power3.out', delay: 0.35 }
        );
      }
    };

    if (!MOTION || !logoCurtain) {
      if (logoCurtain && logoCurtain.parentNode) {
        logoCurtain.parentNode.removeChild(logoCurtain);
      }
      fireHero();
      return;
    }

    var markEl = $('.logo-curtain__mark', logoCurtain) || $('.curtain__mark', logoCurtain);

    var tl = gsap.timeline({
      onComplete: function () {
        if (logoCurtain && logoCurtain.parentNode) {
          logoCurtain.parentNode.removeChild(logoCurtain);
        }
        if (typeof ScrollTrigger !== 'undefined') {
          ScrollTrigger.refresh();
        }
      }
    });

    // 1. Reveal logo in place with a smooth scale & fade
    if (markEl) {
      tl.fromTo(markEl, 
        { opacity: 0, scale: 0.92, y: 15 },
        { opacity: 1, scale: 1, y: 0, duration: 0.6, ease: 'power3.out' }
      )
      // 2. Brief hold, then subtle scale-up before sliding away
      .to(markEl, 
        { opacity: 0, scale: 1.05, duration: 0.35, ease: 'power2.in', delay: 0.4 }
      );
    }

    // 3. Fast, fluid upward curtain wipe revealing the hero page
    tl.to(logoCurtain, 
      { yPercent: -100, duration: 0.85, ease: 'expo.inOut' },
      markEl ? '-=0.1' : '0'
    )
    .add(fireHero, '-=0.5');
  }

  /* -------------------------------------------------- 5. hero parallax */

/* -------------------------------------------------- 5. hero parallax & motion */
// new initHero()

  function initHero() {
    if (!MOTION) return;
    var hero = $('.hero');
    if (!hero) return;

    var stage = $('#heroStage');
    var glow = $('#heroGlow');
    var layers = $$('.hero__layer, .hero__video', hero);
    if (!layers.length && !stage) return;

    // 1. Continuous organic ambient floating motion
    layers.forEach(function (layer, i) {
      // Smooth subtle zoom & pan loop
      gsap.to(layer, {
        scale: 1.08 + (i * 0.03),
        xPercent: (i % 2 === 0 ? 3 : -3),
        yPercent: (i % 2 === 0 ? -2.5 : 2.5),
        duration: 12 + i * 4,
        ease: 'sine.inOut',
        repeat: -1,
        yoyo: true
      });
    });

    // 2. Ambient glow pulse & slow float
    if (glow) {
      gsap.to(glow, {
        scale: 1.25,
        opacity: 0.6,
        duration: 7,
        ease: 'sine.inOut',
        repeat: -1,
        yoyo: true
      });
    }

    // 3. 3D Mouse Parallax Interaction (using GSAP high-performance quickTo)
    if (FINE && stage) {
      var xStage = gsap.quickTo(stage, 'x', { duration: 1.2, ease: 'power2.out' });
      var yStage = gsap.quickTo(stage, 'y', { duration: 1.2, ease: 'power2.out' });
      var rotX = gsap.quickTo(stage, 'rotationX', { duration: 1.2, ease: 'power2.out' });
      var rotY = gsap.quickTo(stage, 'rotationY', { duration: 1.2, ease: 'power2.out' });

      var glowX = glow ? gsap.quickTo(glow, 'x', { duration: 1.6, ease: 'power2.out' }) : null;
      var glowY = glow ? gsap.quickTo(glow, 'y', { duration: 1.6, ease: 'power2.out' }) : null;

      var layerQuick = layers.map(function (l, idx) {
        return {
          x: gsap.quickTo(l, 'x', { duration: 0.9 + idx * 0.3, ease: 'power2.out' }),
          y: gsap.quickTo(l, 'y', { duration: 0.9 + idx * 0.3, ease: 'power2.out' })
        };
      });

      window.addEventListener('mousemove', function (e) {
        var nx = (e.clientX / window.innerWidth - 0.5) * 2; // Range -1 to +1
        var ny = (e.clientY / window.innerHeight - 0.5) * 2; // Range -1 to +1

        // Stage 3D tilt
        xStage(nx * 20);
        yStage(ny * 15);
        rotX(-ny * 4);
        rotY(nx * 5);

        // Glow offset
        if (glowX && glowY) {
          glowX(nx * 60);
          glowY(ny * 40);
        }

        // Multi-layer parallax depth
        layerQuick.forEach(function (q, idx) {
          var factor = (idx + 1) * 12;
          q.x(nx * factor);
          q.y(ny * factor);
        });
      }, { passive: true });

      // Reset smoothly when cursor leaves window
      window.addEventListener('mouseleave', function () {
        xStage(0);
        yStage(0);
        rotX(0);
        rotY(0);
        if (glowX && glowY) { glowX(0); glowY(0); }
        layerQuick.forEach(function (q) { q.x(0); q.y(0); });
      });
    }

    // 4. Scroll-driven exit parallax
    gsap.timeline({
      scrollTrigger: {
        trigger: hero,
        start: 'top top',
        end: 'bottom top',
        scrub: 0.6
      }
    })
      .to(stage || layers, { yPercent: 18, scale: 0.97, ease: 'none' }, 0)
      .to('.hero__body', { yPercent: -12, opacity: 0.3, ease: 'none' }, 0);
  }

  /* ------------------------------------------------- 6. scroll rail */

  function initRail() {
    var rail = $('#rail');
    var fill = $('#railFill');
    var knob = $('#railKnob');
    if (!rail || REDUCED) return;

    var maxScroll = 1, railH = 1, ticking = false, hideT = 0, on = false;
    var menuBtn = $('#menuBtn'), lastY = window.scrollY, btnHidden = false;

    function measure() {
      maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      railH = rail.clientHeight - 14;
    }

    function render() {
      ticking = false;
      var y = window.scrollY;
      var p = clamp(y / maxScroll, 0, 1);
      fill.style.transform = 'scaleY(' + p + ')';
      knob.style.transform = 'translate(-50%,' + (p * railH) + 'px)';

      if (menuBtn) {
        var next = y > 420 && y > lastY && !document.body.classList.contains('menu-open');
        if (next !== btnHidden) { btnHidden = next; menuBtn.classList.toggle('is-hidden', next); }
      }
      lastY = y;

      if (!on) { on = true; rail.classList.add('is-on'); }
      clearTimeout(hideT);
      hideT = setTimeout(function () { on = false; rail.classList.remove('is-on'); }, 1100);
    }

    function onScroll() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(render);
    }

    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', measure, { passive: true });
    if (HAS_GSAP) ScrollTrigger.addEventListener('refresh', measure);
  }

  /* ------------------------------------------------------- 7. menu */

  function initMenu() {
    var btn = $('#menuBtn');
    var menu = $('#menu');
    if (!btn || !menu) return;

    var open = false;
    var lastFocus = null;
    var words = $$('.menu__nav a', menu);
    var foot = $('.menu__foot', menu);

    function setOpen(next) {
      if (next === open) return;
      open = next;
      btn.setAttribute('aria-expanded', String(open));
      $('.sr', btn).textContent = open ? 'Close menu' : 'Open menu';
      document.body.classList.toggle('menu-open', open);

      if (open) {
        lastFocus = document.activeElement;
        menu.hidden = false;
        if (lenis) lenis.stop();
        if (MOTION) {
          gsap.fromTo(menu, { opacity: 0 }, { opacity: 1, duration: .3, ease: 'power2.out' });
          gsap.fromTo(words, { yPercent: 60, opacity: 0 },
            { yPercent: 0, opacity: 1, duration: .7, ease: 'power3.out', stagger: .05, delay: .05 });
          gsap.fromTo(foot, { opacity: 0 }, { opacity: 1, duration: .5, delay: .25 });
        }
        words[0].focus({ preventScroll: true });
      } else {
        if (lenis) lenis.start();
        var finish = function () { menu.hidden = true; };
        if (MOTION) gsap.to(menu, { opacity: 0, duration: .25, ease: 'power2.in', onComplete: finish });
        else finish();
        if (lastFocus) lastFocus.focus({ preventScroll: true });
      }
    }

    btn.addEventListener('click', function () { setOpen(!open); });

    document.addEventListener('keydown', function (e) {
      if (!open) return;
      if (e.key === 'Escape') { setOpen(false); return; }
      if (e.key !== 'Tab') return;
      // focus trap
      var f = $$('a[href], button', menu).concat([btn]);
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });

    menu.addEventListener('click', function (e) {
      var a = e.target.closest('a[href^="#"]');
      if (!a) return;
      e.preventDefault();
      var target = $(a.getAttribute('href'));
      setOpen(false);
      if (target) {
        setTimeout(function () {
          scrollToY(target.getBoundingClientRect().top + window.scrollY, { duration: 1.3 });
        }, 120);
      }
    });
  }

  /* ------------------------------- 8. in-page links, magnets, cursor */

  function initLinks() {
    document.addEventListener('click', function (e) {
      var a = e.target.closest('a[href^="#"]');
      if (!a || a.closest('#menu') || a.classList.contains('skip')) return;
      var id = a.getAttribute('href');
      if (id === '#' || id.length < 2) return;
      var t = $(id);
      if (!t) return;
      e.preventDefault();
      scrollToY(t.getBoundingClientRect().top + window.scrollY, { duration: 1.25 });
    });
  }

  function initMagnets() {
    if (!MOTION || !FINE) return;
    $$('[data-magnetic]').forEach(function (el) {
      var xTo = gsap.quickTo(el, 'x', { duration: .5, ease: 'power3.out' });
      var yTo = gsap.quickTo(el, 'y', { duration: .5, ease: 'power3.out' });
      el.addEventListener('mousemove', function (e) {
        var r = el.getBoundingClientRect();
        xTo((e.clientX - (r.left + r.width / 2)) * 0.28);
        yTo((e.clientY - (r.top + r.height / 2)) * 0.42);
      });
      el.addEventListener('mouseleave', function () { xTo(0); yTo(0); });
    });
  }

  function initCursor() {
    var dot = $('#cursor');
    if (!dot || !MOTION || !FINE) return;

    var xTo = gsap.quickTo(dot, 'x', { duration: .28, ease: 'power3.out' });
    var yTo = gsap.quickTo(dot, 'y', { duration: .28, ease: 'power3.out' });
    var shown = false;

    window.addEventListener('mousemove', function (e) {
      if (!shown) { shown = true; gsap.to(dot, { opacity: 1, duration: .3 }); }
      xTo(e.clientX); yTo(e.clientY);
    }, { passive: true });

    document.addEventListener('mouseover', function (e) {
      var t = e.target.closest('a, button, .case__link, [data-magnetic]');
      gsap.to(dot, {
        scale: t ? 3.4 : 1,
        duration: .4, ease: 'power3.out'
      });
    });
    window.addEventListener('mouseleave', function () {
      gsap.to(dot, { opacity: 0, duration: .2 });
      shown = false;
    });
  }

  /* ------------------------------------------- 9. SERVICES interaction */

  function initServices() {
    var sec = $('.svc');
    var card = $('#svcCard');
    var wrap = $('#svcRows');
    var foot = $('#svcFoot');
    if (!sec || !card || !wrap) return;

    var rows   = $$('.srow', wrap);
    var panels = rows.map(function (r) { return $('.srow__panel', r); });
    var btns   = rows.map(function (r) { return $('.srow__btn', r); });
    var n = rows.length;

    /* --- fallback: no motion layer → a plain, keyboard-driven accordion,
       every panel open by default (CSS leaves height:auto). ------------- */
    if (!MOTION) {
      rows.forEach(function (row, i) {
        row.classList.add('is-open');
        btns[i].setAttribute('aria-expanded', 'true');
        btns[i].addEventListener('click', function () {
          var openNow = row.classList.toggle('is-open');
          btns[i].setAttribute('aria-expanded', String(openNow));
          panels[i].style.height = openNow ? '' : '0px';
          panels[i].style.overflow = 'hidden';
        });
      });
      return;
    }

    /* --- scroll model -------------------------------------------------
       The section is 600vh tall with a sticky 100vh child. Progress through
       it does two separate jobs:

         0.00 → 0.13   the dark card grows out of the page to full bleed
         0.13 → 0.87   one band per service selects the open row
         0.87 → 1.00   the card shrinks back into the page

       Row open/close is a *state*, not a scrub: progress picks a discrete
       index and the height is tweened. That is what the reference does, and
       it is why scrolling back up feels identical rather than mirrored. */
    var LEAD = 0.13, TAIL = 0.13;
    var BAND = (1 - LEAD - TAIL) / n;
    var active = -2;

    function insetStart() {
      return (getComputedStyle(card).getPropertyValue('--svc-inset0') || '80px').trim();
    }
    function radiusStart() {
      return (getComputedStyle(card).getPropertyValue('--svc-radius0') || '32px').trim();
    }

    function setActive(i) {
      if (i === active) return;
      active = i;
      wrap.classList.toggle('has-open', i >= 0);

      rows.forEach(function (row, k) {
        var isOpen = k === i;
        if (row.classList.contains('is-open') === isOpen) return;
        row.classList.toggle('is-open', isOpen);
        btns[k].setAttribute('aria-expanded', String(isOpen));
        gsap.to(panels[k], {
          height: isOpen ? 'auto' : 0,
          opacity: isOpen ? 1 : 0,
          duration: isOpen ? .55 : .4,
          ease: isOpen ? 'power3.out' : 'power2.inOut',
          overwrite: true
        });
      });

      gsap.to(foot, {
        opacity: i === n - 1 ? 1 : 0,
        y: i === n - 1 ? 0 : 16,
        duration: .5, ease: 'power3.out', overwrite: true
      });
    }

    gsap.set(foot, { opacity: 0, y: 16 });

    var tl = gsap.timeline({
      scrollTrigger: {
        trigger: sec,
        start: 'top top',
        end: 'bottom bottom',
        scrub: true,
        invalidateOnRefresh: true,
        onUpdate: function (self) {
          var p = self.progress;
          var idx = (p <= LEAD || p >= 1 - TAIL) ? -1 : Math.floor((p - LEAD) / BAND);
          setActive(clamp(idx, -1, n - 1));
        }
      }
    });

    tl.fromTo(card,
      { '--inset': insetStart, '--radius': radiusStart },
      { '--inset': '0px', '--radius': '0px', ease: 'none', duration: LEAD * 100 })
      .to({}, { duration: (1 - LEAD - TAIL) * 100 })
      .to(card,
        { '--inset': insetStart, '--radius': radiusStart, ease: 'none', duration: TAIL * 100 });

    /* Clicking or tabbing to a row scrolls to the position that opens it, so
       the keyboard path and the scroll path never disagree. */
    function goTo(i) {
      var st = sec.offsetTop;
      var range = sec.offsetHeight - window.innerHeight;
      scrollToY(st + (LEAD + BAND * (i + 0.5)) * range, { duration: 1 });
    }
    btns.forEach(function (b, i) {
      b.addEventListener('click', function () { goTo(i); });
      b.addEventListener('focus', function () {
        if (active !== i) goTo(i);
      });
    });
  }

  /* ---------------------------------------------------- 10. marquee */

  function initMarquee() {
    $$('[data-marquee]').forEach(function (m) {
      var track = $('.marquee__track', m);
      if (!track) return;

      // duplicate once so the loop has something to scroll into
      var clone = track.cloneNode(true);
      clone.setAttribute('aria-hidden', 'true');
      Array.prototype.forEach.call(clone.children, function (c) { c.setAttribute('aria-hidden', 'true'); });
      Array.prototype.forEach.call(clone.children, function (c) { track.appendChild(c); });

      if (!MOTION) return;

      var half = track.scrollWidth / 2;
      var loop = gsap.to(track, {
        x: -half, duration: half / 55, ease: 'none', repeat: -1,
        modifiers: {
          x: function (x) { return (parseFloat(x) % half) + 'px'; }
        }
      });

      /* Scroll velocity nudges the speed. One ticker callback lerps toward a
         target — never a fresh tween per scroll event. */
      var target = 1;
      ScrollTrigger.create({
        trigger: m, start: 'top bottom', end: 'bottom top',
        onUpdate: function (self) {
          target = 1 + Math.min(2.4, Math.abs(self.getVelocity()) / 900);
        },
        onLeave: function () { target = 1; },
        onLeaveBack: function () { target = 1; }
      });
      gsap.ticker.add(function () {
        target += (1 - target) * 0.04;
        loop.timeScale(loop.timeScale() + (target - loop.timeScale()) * 0.12);
      });
    });
  }

  /* -------------------------------------------------------- 11. faq */

  function initFaq() {
    $$('.fq').forEach(function (fq) {
      var btn = $('.fq__btn', fq);
      var panel = $('.fq__panel', fq);
      if (!btn || !panel) return;

      btn.addEventListener('click', function () {
        var isOpen = !fq.classList.contains('is-open');

        // close siblings — one open at a time reads calmer
        if (isOpen) {
          $$('.fq.is-open').forEach(function (other) {
            if (other === fq) return;
            other.classList.remove('is-open');
            $('.fq__btn', other).setAttribute('aria-expanded', 'false');
            var p = $('.fq__panel', other);
            if (MOTION) gsap.to(p, { height: 0, duration: .4, ease: 'power2.inOut', overwrite: true });
            else p.style.height = '0px';
          });
        }

        fq.classList.toggle('is-open', isOpen);
        btn.setAttribute('aria-expanded', String(isOpen));
        if (MOTION) {
          gsap.to(panel, {
            height: isOpen ? 'auto' : 0,
            duration: isOpen ? .5 : .4,
            ease: isOpen ? 'power3.out' : 'power2.inOut',
            overwrite: true
          });
        } else {
          panel.style.overflow = 'hidden';
          panel.style.height = isOpen ? '' : '0px';
        }
      });
    });
  }

  /* --------------------------------------------------- 12. counters */

  function initCounters() {
    $$('[data-count]').forEach(function (el) {
      var end = parseFloat(el.dataset.count);
      var suffix = el.dataset.suffix || '';
      if (!MOTION) { el.textContent = end + suffix; return; }
      var obj = { v: 0 };
      el.textContent = '0' + suffix;
      ScrollTrigger.create({
        trigger: el, start: 'top 92%', once: true,
        onEnter: function () {
          gsap.to(obj, {
            v: end, duration: 1.4, ease: 'power2.out',
            onUpdate: function () { el.textContent = Math.round(obj.v) + suffix; }
          });
        }
      });
    });
  }

  /* ------------------------------------------------------- 13. form */

  function initForm() {
    var form = $('#cform');
    var note = $('#cformNote');
    if (!form) return;

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = form.querySelector('#f-name');
      var mail = form.querySelector('#f-mail');
      var ok = name.value.trim().length > 1 && /\S+@\S+\.\S+/.test(mail.value);

      note.classList.remove('is-ok', 'is-err');
      if (!ok) {
        note.classList.add('is-err');
        note.textContent = 'Add your name and a valid email and we’ll take it from there.';
        (name.value.trim().length > 1 ? mail : name).focus();
        return;
      }
      note.classList.add('is-ok');
      note.textContent = 'Thanks — this demo build has no backend, so wire the form to your endpoint in js/main.js.';
      form.reset();
    });
  }

  /* -------------------------------------------------------- 14. boot */

  function boot() {
    clearTimeout(window.__animGuard);

    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);

    initLenis();
    initLinks();
    initMenu();
    initFaq();
    initForm();
    initRail();

    if (MOTION) {
      initReveals();
      initHero();
      initMagnets();
      initCursor();
      initCounters();
      initServices();
      initMarquee();
      runCurtain();

      /* Fonts land after first layout; a refresh keeps every trigger honest. */
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(function () { ScrollTrigger.refresh(); });
      }
      /* Width-only guard: a height change on mobile is just the URL bar. */
      var lastW = window.innerWidth;
      window.addEventListener('resize', function () {
        if (window.innerWidth === lastW) return;
        lastW = window.innerWidth;
        ScrollTrigger.refresh();
      }, { passive: true });
    } else {
      initServices();
      initMarquee();
      initCounters();
      runCurtain();
    }

    /* --------------------------------------------- clients slider */
  function initClientsSlider() {
    var slider = $('[data-clients-slider]');
    if (!slider) return;
    var track = $('.clients__track', slider);
    if (!track) return;

    // Optional: add hover listeners to pause GSAP tween if driven by GSAP
    slider.addEventListener('mouseenter', function () {
      track.style.animationPlayState = 'paused';
    });
    slider.addEventListener('mouseleave', function () {
      track.style.animationPlayState = 'running';
    });
  }

  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
