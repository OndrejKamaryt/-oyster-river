(function () {
  'use strict';

  /* ============================================================
     BOOKING MODAL (Noona widget) — runs on every page
     Must stay ABOVE the homepage branch: that branch returns early,
     and the constellation's Book star opens this modal too.
     Any [data-booking] element opens it. Those elements keep a real
     href to the booking page, so the flow still works with JS off —
     we just take over the click.
     ============================================================ */
  var bModal = document.getElementById('bookingModal');
  if (bModal) {
    var bFrame = bModal.querySelector('iframe');
    var bReturn = null;

    // Noona answers in a few seconds. Without this the panel sits blank
    // white in the meantime, which reads as a dead reservation link.
    var bookingLoader = function () {
      var body = bModal.querySelector('.modal__body');
      if (!body || !bFrame || body.querySelector('.modal__loading')) return;
      var cs = (document.documentElement.getAttribute('lang') || 'en').indexOf('cs') === 0;
      var note = document.createElement('p');
      note.className = 'modal__loading';
      note.textContent = cs ? 'Načítáme rezervační formulář…' : 'Loading the booking form…';
      body.appendChild(note);
      var done = function () { if (note.parentNode) note.parentNode.removeChild(note); };
      bFrame.addEventListener('load', done);
      bFrame.addEventListener('error', done);
      setTimeout(done, 15000);
    };

    var bookingOpen = function (e) {
      if (e) e.preventDefault();
      bReturn = document.activeElement;
      // third-party frame is fetched on first open, not on page load
      if (bFrame && !bFrame.getAttribute('src') && bFrame.getAttribute('data-src')) {
        bookingLoader();
        bFrame.setAttribute('src', bFrame.getAttribute('data-src'));
      }
      bModal.hidden = false;
      document.body.style.overflow = 'hidden';
      var c = bModal.querySelector('.modal__close');
      if (c) c.focus();
    };
    var bookingClose = function () {
      bModal.hidden = true;
      document.body.style.overflow = '';
      if (bReturn && bReturn.focus) bReturn.focus();
    };

    Array.prototype.forEach.call(document.querySelectorAll('[data-booking]'), function (el) {
      el.addEventListener('click', bookingOpen);
    });
    Array.prototype.forEach.call(bModal.querySelectorAll('[data-close]'), function (el) {
      el.addEventListener('click', bookingClose);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !bModal.hidden) bookingClose();
    });
  }

  /* ============================================================
     COOKIES + GOOGLE TAG MANAGER — runs on every page
     Must stay ABOVE the homepage branch, which returns early.
     Basic Consent Mode v2: nothing is requested from Google until
     the visitor accepts. GA4 itself is configured inside GTM.
     ============================================================ */
  var GTM_ID = 'GTM-MCLRPDJ4';
  var GA4_ID = 'G-ZG6V5CYPCS';
  var COOKIE_KEY = 'or_cookies_choice';
  var gtmLoaded = false;

  function gtag() { window.dataLayer.push(arguments); }

  // the site runs no advertising, so the three ad signals never get granted
  function consent(command, analytics) {
    gtag('consent', command, {
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
      analytics_storage: analytics
    });
  }

  function allowAnalytics() {
    window['ga-disable-' + GA4_ID] = false;
    if (gtmLoaded) { consent('update', 'granted'); return; }
    gtmLoaded = true;
    window.dataLayer = window.dataLayer || [];
    // consent has to sit in the dataLayer before GTM starts
    consent('default', 'denied');
    consent('update', 'granted');
    window.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtm.js?id=' + GTM_ID;
    document.head.appendChild(s);
  }

  function withdrawAnalytics() {
    // GTM cannot be unloaded from an open page: silence GA4 first, then
    // withdraw consent. The next page load does not fetch GTM at all.
    window['ga-disable-' + GA4_ID] = true;
    if (gtmLoaded) consent('update', 'denied');

    var host = window.location.hostname.split('.');
    var scopes = [''];
    for (var i = 0; i < host.length - 1; i++) scopes.push('; domain=.' + host.slice(i).join('.'));
    document.cookie.split(';').forEach(function (c) {
      var name = c.split('=')[0].trim();
      if (name !== '_ga' && name.indexOf('_ga_') !== 0) return;
      scopes.forEach(function (d) { document.cookie = name + '=; Max-Age=0; path=/' + d; });
    });
  }

  var cookies = document.getElementById('cookies');
  var cookiesAccept = document.getElementById('cookiesAccept');
  var cookiesDecline = document.getElementById('cookiesDecline');
  var cookiesChoice = null;
  try { cookiesChoice = localStorage.getItem(COOKIE_KEY); } catch (e) {}

  if (cookiesChoice === 'accepted') allowAnalytics();
  if (cookies && !cookiesChoice) {
    setTimeout(function () { cookies.classList.add('is-visible'); }, 600);
  }
  function setCookieChoice(v) {
    try { localStorage.setItem(COOKIE_KEY, v); } catch (e) {}
    if (cookies) cookies.classList.remove('is-visible');
    if (v === 'accepted') allowAnalytics(); else withdrawAnalytics();
  }
  if (cookiesAccept) cookiesAccept.addEventListener('click', function () { setCookieChoice('accepted'); });
  if (cookiesDecline) cookiesDecline.addEventListener('click', function () { setCookieChoice('declined'); });

  // footer "Cookies" link brings the banner back so the choice can be changed
  Array.prototype.forEach.call(document.querySelectorAll('[data-cookies]'), function (el) {
    el.addEventListener('click', function (e) {
      e.preventDefault();
      if (cookies) cookies.classList.add('is-visible');
    });
  });

  /* ============================================================
     GA4 EVENTS — runs on every page
     Must stay ABOVE the homepage branch, which returns early.
     The three names have to match the key events set up in the
     client's GA4. They reach it through the Google tag inside GTM,
     so a GTM tag for the same click would count it twice.
     ============================================================ */
  function trackClicks(selector, name) {
    Array.prototype.forEach.call(document.querySelectorAll(selector), function (el) {
      el.addEventListener('click', function () {
        // without consent, or once it is withdrawn, nothing is even queued
        if (!gtmLoaded || window['ga-disable-' + GA4_ID]) return;
        gtag('event', name, { link_text: el.textContent.replace(/\s+/g, ' ').trim() });
      });
    });
  }
  // the form was opened; the booking itself is finished inside Noona's frame
  trackClicks('[data-booking]', 'reservation_open');
  trackClicks('a[href^="tel:"]', 'phone_click');
  // the visitor left for the e-shop; not a purchase
  trackClicks('[data-voucher-cta]', 'voucher_click');

  /* ============================================================
     HOMEPAGE — Pleiades constellation (no intro, instant entry)
     ============================================================ */
  if (document.body.classList.contains('home')) {
    var stars = document.querySelectorAll('.p-star');
    var pleiades = document.querySelector('.pleiades');

    // Tight viewBox on both — zooms in on the cluster so it fills more screen.
    // Mobile uses a taller aspect so the SVG fills more of the portrait viewport
    // without changing cluster positions.
    var DESKTOP_VB = '78 110 700 360';
    var MOBILE_VB  = '130 40 600 480';
    // Czech labels are longer than the English ones, and "Objevujte" is the
    // right-most element - with the English viewBox it ended flush against the
    // screen edge. A wider box buys it margin; the label size is raised to match
    // so the rendered text stays the size it was signed off at.
    var MOBILE_VB_CS = '112 40 665 480';
    function reframePleiades() {
      if (!pleiades) return;
      var cs = document.documentElement.lang === 'cs';
      pleiades.setAttribute('viewBox',
        window.innerWidth <= 768 ? (cs ? MOBILE_VB_CS : MOBILE_VB) : DESKTOP_VB);
    }
    reframePleiades();
    window.addEventListener('resize', reframePleiades);

    // Accessible focus highlight (mirrors :hover) + touch-tap reveal labels
    stars.forEach(function (s) {
      s.addEventListener('focus', function () { s.classList.add('is-hover'); });
      s.addEventListener('blur',  function () { s.classList.remove('is-hover'); });
      s.addEventListener('touchstart', function () { s.classList.add('is-hover'); }, { passive: true });
    });

    return; // skip inner-page handlers
  }

  /* ============================================================
     INNER PAGES
     ============================================================ */

  // — Reveal-on-scroll —
  var reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && reveals.length) {
    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add('in');
          obs.unobserve(e.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
    reveals.forEach(function (f) { obs.observe(f); });
  } else {
    reveals.forEach(function (f) { f.classList.add('in'); });
  }

  // — Mobile burger menu —
  var burger = document.querySelector('.topbar__burger');
  var mm = document.querySelector('.mobile-menu');
  var mmClose = document.querySelector('.mobile-menu__close');
  function shut() { if (mm) mm.classList.remove('is-open'); document.body.style.overflow = ''; }
  function open() { if (mm) mm.classList.add('is-open'); document.body.style.overflow = 'hidden'; }
  if (burger) burger.addEventListener('click', open);
  if (mmClose) mmClose.addEventListener('click', shut);
  if (mm) mm.querySelectorAll('a').forEach(function (a) { a.addEventListener('click', shut); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') shut(); });

  // — Sub-navigation smooth scroll + active state —
  var subLinks = document.querySelectorAll('.subnav__link[href^="#"]');
  subLinks.forEach(function (link) {
    link.addEventListener('click', function (e) {
      var id = link.getAttribute('href').slice(1);
      var t = document.getElementById(id);
      if (t) {
        e.preventDefault();
        var top = t.getBoundingClientRect().top + window.scrollY - 130;
        window.scrollTo({ top: top, behavior: 'smooth' });
      }
    });
  });

  // active subnav link via IntersectionObserver
  var sections = document.querySelectorAll('[data-section]');
  if ('IntersectionObserver' in window && sections.length && subLinks.length) {
    var subObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          var id = e.target.id;
          subLinks.forEach(function (l) {
            l.classList.toggle('is-active', l.getAttribute('href') === '#' + id);
          });
        }
      });
    }, { rootMargin: '-40% 0px -50% 0px' });
    sections.forEach(function (s) { subObs.observe(s); });
  }
})();
