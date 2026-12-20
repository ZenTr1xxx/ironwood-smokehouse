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
    var backdrop = document.querySelector('.mobile-drawer-backdrop');
    var closeBtn = document.querySelector('.drawer-close');
    if (!toggle || !drawer) return;

    var headerLandmark = document.querySelector('.site-header');
    var mainLandmark = document.querySelector('main');
    var footerLandmark = document.querySelector('footer');

    function setOpen(open, restoreFocus) {
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      drawer.classList.toggle('is-open', open);
      drawer.setAttribute('aria-hidden', open ? 'false' : 'true');
      if (backdrop) {
        backdrop.classList.toggle('is-open', open);
        backdrop.setAttribute('aria-hidden', open ? 'false' : 'true');
      }
      document.body.classList.toggle('nav-open', open);
      if (headerLandmark) headerLandmark.inert = open;
      if (mainLandmark) mainLandmark.inert = open;
      if (footerLandmark) footerLandmark.inert = open;

      if (open && closeBtn) {
        closeBtn.focus({ preventScroll: true });
      } else if (!open && restoreFocus) {
        toggle.focus({ preventScroll: true });
      }
    }

    setOpen(false, false);

    toggle.addEventListener('click', function () {
      var isOpen = toggle.getAttribute('aria-expanded') === 'true';
      setOpen(!isOpen, isOpen);
    });

    if (closeBtn) {
      closeBtn.addEventListener('click', function () {
        setOpen(false, true);
      });
    }

    if (backdrop) {
      backdrop.addEventListener('click', function () {
        setOpen(false, true);
      });
    }

    drawer.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        setOpen(false, false);
      });
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        setOpen(false, true);
      }
    });

    window.addEventListener('resize', function () {
      if (window.innerWidth > 900 && toggle.getAttribute('aria-expanded') === 'true') {
        setOpen(false, false);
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

  function parseLocalIsoDate(dateStr) {
    if (typeof dateStr !== 'string') return null;
    var match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
    if (!match) return null;
    var y = Number(match[1]);
    var m = Number(match[2]);
    var d = Number(match[3]);
    var parsed = new Date(y, m - 1, d);
    if (parsed.getFullYear() !== y || parsed.getMonth() !== m - 1 || parsed.getDate() !== d) {
      return null;
    }
    return parsed;
  }

  function validateEventInquiry(data, nowDate) {
    var errors = {};
    var todayRef = nowDate
      ? new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate())
      : (function () {
          var n = new Date();
          return new Date(n.getFullYear(), n.getMonth(), n.getDate());
        })();

    if (!data.name || !String(data.name).trim()) {
      errors.name = 'Enter your name.';
    }
    if (!isValidEmail(String(data.email || ''))) {
      errors.email = 'Enter a valid email address.';
    }
    var parsedDate = parseLocalIsoDate(String(data.date || ''));
    if (!parsedDate) {
      errors.date = 'Choose a preferred date.';
    } else if (parsedDate.getTime() < todayRef.getTime()) {
      errors.date = 'Choose today or a future date.';
    }
    var guestsRaw = String(data.guests || '').trim();
    var guestsNum = Number(guestsRaw);
    if (!guestsRaw || Number.isNaN(guestsNum) || !Number.isInteger(guestsNum) || guestsNum < 8 || guestsNum > 24) {
      errors.guests = 'Enter a whole number between 8 and 24 guests.';
    }
    if (!data.details || !String(data.details).trim()) {
      errors.details = 'Share a brief note about your event.';
    }
    return {
      valid: Object.keys(errors).length === 0,
      errors: errors,
    };
  }

  function initEventInquiryForm() {
    var form = document.querySelector('#event-inquiry-form');
    var statusEl = document.querySelector('#event-inquiry-status');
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
      function clearErr() {
        var err = form.querySelector('[data-error-for="' + field.id + '"]');
        setFieldError(field, err, '');
      }
      field.addEventListener('input', clearErr);
      field.addEventListener('change', clearErr);
    });

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      var nameField = form.querySelector('#event-name');
      var emailField = form.querySelector('#event-email');
      var dateField = form.querySelector('#event-date');
      var guestsField = form.querySelector('#event-guests');
      var detailsField = form.querySelector('#event-details');

      var result = validateEventInquiry({
        name: nameField ? nameField.value : '',
        email: emailField ? emailField.value : '',
        date: dateField ? dateField.value : '',
        guests: guestsField ? guestsField.value : '',
        details: detailsField ? detailsField.value : '',
      });

      var mapping = [
        { key: 'name', field: nameField },
        { key: 'email', field: emailField },
        { key: 'date', field: dateField },
        { key: 'guests', field: guestsField },
        { key: 'details', field: detailsField },
      ];

      var firstInvalid = null;
      mapping.forEach(function (item) {
        if (!item.field) return;
        var err = form.querySelector('[data-error-for="' + item.field.id + '"]');
        var msg = result.errors[item.key] || '';
        setFieldError(item.field, err, msg);
        if (msg && !firstInvalid) {
          firstInvalid = item.field;
        }
      });

      if (!result.valid) {
        statusEl.hidden = true;
        if (firstInvalid) firstInvalid.focus();
        return;
      }

      var nameVal = nameField ? nameField.value.trim() : 'there';
      var guestsVal = guestsField ? guestsField.value.trim() : '';
      var guestPhrase = guestsVal ? ' for ' + guestsVal + ' guests' : '';

      statusEl.className = 'form-status is-success';
      statusEl.textContent =
        'Demo confirmation: Inquiry received from ' +
        nameVal +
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
      initEventInquiryForm();
    });
  }

  var api = {
    isValidEmail: isValidEmail,
    isValidPhone: isValidPhone,
    setFieldError: setFieldError,
    validateEventInquiry: validateEventInquiry,
    initEventInquiryForm: initEventInquiryForm,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    global.IronwoodMain = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
