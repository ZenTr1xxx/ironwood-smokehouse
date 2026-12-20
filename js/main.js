/* Ironwood Smokehouse — Shared Navigation, Scroll Reveal & Inquiry Forms */

(function (global) {
  'use strict';

  function isValidEmail(value) {
    if (typeof value !== 'string') return false;
    var trimmed = value.trim();
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
  }

  function isValidPhone(value) {
    if (typeof value !== 'string') return false;
    var digits = value.replace(/\D/g, '');
    return digits.length >= 7 && digits.length <= 15;
  }

  function prefersReducedMotion() {
    return (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  function initNavigation() {
    var currentFile = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();
    var navLinks = document.querySelectorAll('.nav-link, .mobile-drawer-link');
    navLinks.forEach(function (link) {
      var href = (link.getAttribute('href') || '').toLowerCase();
      if (href && !href.startsWith('#') && href === currentFile) {
        link.classList.add('is-active');
        link.setAttribute('aria-current', 'page');
      }
    });

    var toggle = document.querySelector('.nav-toggle');
    var drawer = document.querySelector('.mobile-drawer');
    if (!toggle || !drawer) return;

    function setOpen(open) {
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      drawer.classList.toggle('is-open', open);
      drawer.setAttribute('aria-hidden', open ? 'false' : 'true');
      document.body.classList.toggle('nav-open', open);
    }

    setOpen(false);

    toggle.addEventListener('click', function () {
      var isOpen = toggle.getAttribute('aria-expanded') === 'true';
      setOpen(!isOpen);
    });

    drawer.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        setOpen(false);
      });
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        setOpen(false);
        toggle.focus();
      }
    });

    window.addEventListener('resize', function () {
      if (window.innerWidth > 900 && toggle.getAttribute('aria-expanded') === 'true') {
        setOpen(false);
      }
    });
  }

  function initSmoothScroll() {
    document.querySelectorAll('a[href^="#"]').forEach(function (anchor) {
      anchor.addEventListener('click', function (event) {
        var targetId = anchor.getAttribute('href');
        if (!targetId || targetId === '#') return;
        var target = document.querySelector(targetId);
        if (!target) return;

        event.preventDefault();
        var headerOffset = 80;
        var top = target.getBoundingClientRect().top + window.scrollY - headerOffset;
        window.scrollTo({
          top: Math.max(0, top),
          behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        });
      });
    });
  }

  function initTaglineReveal() {
    var container = document.querySelector('.tagline-reveal');
    if (!container) return;

    var rawText = (container.textContent || '').trim();
    if (!rawText) return;

    var words = rawText.split(/\s+/);
    container.textContent = '';

    var wordSpans = words.map(function (word, idx) {
      var span = document.createElement('span');
      span.className = 'tagline-word';
      span.textContent = word;
      container.appendChild(span);
      if (idx < words.length - 1) {
        container.appendChild(document.createTextNode(' '));
      }
      return span;
    });

    if (prefersReducedMotion()) {
      wordSpans.forEach(function (span) {
        span.classList.add('is-lit');
      });
      return;
    }

    var active = false;
    var rafPending = false;

    function updateWords() {
      rafPending = false;
      var rect = container.getBoundingClientRect();
      var vh = window.innerHeight || 800;
      var start = vh * 0.88;
      var end = vh * 0.32;
      var progress = (start - rect.top) / (start - end);
      progress = Math.max(0, Math.min(1, progress));

      var litCount = Math.ceil(progress * wordSpans.length);
      wordSpans.forEach(function (span, i) {
        span.classList.toggle('is-lit', i < litCount);
      });
    }

    function scheduleUpdate() {
      if (!active || rafPending) return;
      rafPending = true;
      window.requestAnimationFrame(updateWords);
    }

    if ('IntersectionObserver' in window) {
      var observer = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            active = entry.isIntersecting;
            if (active) {
              updateWords();
            }
          });
        },
        { rootMargin: '80px 0px 80px 0px' }
      );
      observer.observe(container);
      window.addEventListener('scroll', scheduleUpdate, { passive: true });
      window.addEventListener('resize', scheduleUpdate, { passive: true });
      updateWords();
    } else {
      wordSpans.forEach(function (span) {
        span.classList.add('is-lit');
      });
    }
  }

  function setFieldError(input, errorEl, message) {
    if (!input) return;
    if (message) {
      input.classList.add('is-invalid');
      input.setAttribute('aria-invalid', 'true');
      if (errorEl) errorEl.textContent = message;
    } else {
      input.classList.remove('is-invalid');
      input.removeAttribute('aria-invalid');
      if (errorEl) errorEl.textContent = '';
    }
  }

  function initInquiryForm(formSelector, statusSelector) {
    var form = document.querySelector(formSelector);
    var statusEl = document.querySelector(statusSelector);
    if (!form || !statusEl) return;

    var dateInput = form.querySelector('input[type="date"]');
    if (dateInput && !dateInput.min) {
      var now = new Date();
      var y = now.getFullYear();
      var m = String(now.getMonth() + 1).padStart(2, '0');
      var d = String(now.getDate()).padStart(2, '0');
      dateInput.min = y + '-' + m + '-' + d;
    }

    form.querySelectorAll('input, select, textarea').forEach(function (field) {
      field.addEventListener('input', function () {
        var err = form.querySelector('[data-error-for="' + field.id + '"]');
        setFieldError(field, err, '');
      });
    });

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      var firstInvalid = null;

      var requiredFields = form.querySelectorAll('[data-required="true"]');
      requiredFields.forEach(function (field) {
        var err = form.querySelector('[data-error-for="' + field.id + '"]');
        var val = (field.value || '').trim();
        var msg = '';

        if (!val) {
          msg = field.getAttribute('data-error-empty') || 'This field is required.';
        } else if (field.type === 'email' && !isValidEmail(val)) {
          msg = 'Enter a valid email address.';
        } else if (field.type === 'tel' && !isValidPhone(val)) {
          msg = 'Enter a valid phone number.';
        } else if (field.type === 'number') {
          var num = Number(val);
          var min = Number(field.min || 1);
          var max = Number(field.max || 999);
          if (Number.isNaN(num) || num < min || num > max) {
            msg = 'Enter a group size between ' + min + ' and ' + max + ' guests.';
          }
        }

        setFieldError(field, err, msg);
        if (msg && !firstInvalid) {
          firstInvalid = field;
        }
      });

      if (firstInvalid) {
        statusEl.hidden = true;
        firstInvalid.focus();
        return;
      }

      var nameVal = (form.querySelector('#event-name') || {}).value || 'there';
      var guestsVal = (form.querySelector('#event-guests') || {}).value || '';
      var guestPhrase = guestsVal ? ' for ' + guestsVal + ' guests' : '';

      statusEl.className = 'form-status is-success';
      statusEl.textContent =
        'Demo confirmation: Inquiry received from ' +
        nameVal.trim() +
        guestPhrase +
        '. Our private dining manager typically replies within one business day.';
      statusEl.hidden = false;
      form.reset();
    });
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', function () {
      initNavigation();
      initSmoothScroll();
      initTaglineReveal();
      initInquiryForm('#event-inquiry-form', '#event-inquiry-status');
    });
  }

  var api = {
    isValidEmail: isValidEmail,
    isValidPhone: isValidPhone,
    setFieldError: setFieldError,
    initInquiryForm: initInquiryForm,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    global.IronwoodMain = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
