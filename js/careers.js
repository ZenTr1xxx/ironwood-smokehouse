/* Ironwood Smokehouse — Careers Accordion, Role Prefill & Demo Application */

(function (global) {
  'use strict';

  function isValidEmailLocal(value) {
    if (typeof value !== 'string') return false;
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
  }

  function isValidPhoneLocal(value) {
    if (typeof value !== 'string') return false;
    var digits = value.replace(/\D/g, '');
    return digits.length >= 7 && digits.length <= 15;
  }

  function validateApplication(data) {
    var errors = {};
    if (!data.name || !data.name.trim()) {
      errors.name = 'Enter your full name.';
    }
    if (!isValidEmailLocal(data.email || '')) {
      errors.email = 'Enter a valid email address.';
    }
    if (!isValidPhoneLocal(data.phone || '')) {
      errors.phone = 'Enter a valid phone number.';
    }
    if (!data.position || !data.position.trim()) {
      errors.position = 'Select the role you are applying for.';
    }
    if (!data.experience || !data.experience.trim()) {
      errors.experience = 'Select your experience level.';
    }
    return {
      valid: Object.keys(errors).length === 0,
      errors: errors,
    };
  }

  function prefersReducedMotion() {
    return (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  function initCareers() {
    var accordionItems = Array.prototype.slice.call(document.querySelectorAll('.accordion-item'));
    accordionItems.forEach(function (item) {
      var trigger = item.querySelector('.accordion-trigger');
      var body = item.querySelector('.accordion-body');
      if (!trigger || !body) return;

      trigger.addEventListener('click', function () {
        var expanded = trigger.getAttribute('aria-expanded') === 'true';
        trigger.setAttribute('aria-expanded', expanded ? 'false' : 'true');
        body.hidden = expanded;
        item.classList.toggle('is-open', !expanded);
      });
    });

    var form = document.getElementById('career-application-form');
    var positionSelect = document.getElementById('career-position');
    var nameInput = document.getElementById('career-name');
    var emailInput = document.getElementById('career-email');
    var phoneInput = document.getElementById('career-phone');
    var expSelect = document.getElementById('career-experience');
    var statusEl = document.getElementById('career-form-status');
    var formSection = document.getElementById('application-form');

    var applyButtons = Array.prototype.slice.call(document.querySelectorAll('.apply-role-btn'));
    applyButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var role = btn.getAttribute('data-role');
        if (positionSelect && role) {
          positionSelect.value = role;
          positionSelect.classList.add('field-highlight');
          var posErr = document.querySelector('[data-error-for="career-position"]');
          if (posErr) posErr.textContent = '';
          positionSelect.classList.remove('is-invalid');
          positionSelect.removeAttribute('aria-invalid');
          window.setTimeout(function () {
            positionSelect.classList.remove('field-highlight');
          }, 1400);
        }

        if (formSection) {
          var top = formSection.getBoundingClientRect().top + window.scrollY - 96;
          window.scrollTo({
            top: Math.max(0, top),
            behavior: prefersReducedMotion() ? 'auto' : 'smooth',
          });
        }

        if (nameInput) {
          if (prefersReducedMotion()) {
            nameInput.focus({ preventScroll: true });
          } else {
            window.setTimeout(function () {
              nameInput.focus({ preventScroll: true });
            }, 300);
          }
        }
      });
    });

    if (!form || !statusEl) return;

    function setErr(fieldId, msg) {
      var el = document.getElementById(fieldId);
      var err = document.querySelector('[data-error-for="' + fieldId + '"]');
      if (err) err.textContent = msg || '';
      if (el) {
        el.classList.toggle('is-invalid', Boolean(msg));
        if (msg) {
          el.setAttribute('aria-invalid', 'true');
        } else {
          el.removeAttribute('aria-invalid');
        }
      }
    }

    ['career-name', 'career-email', 'career-phone', 'career-position', 'career-experience'].forEach(
      function (id) {
        var el = document.getElementById(id);
        if (!el) return;
        el.addEventListener('input', function () {
          setErr(id, '');
        });
        el.addEventListener('change', function () {
          setErr(id, '');
        });
      }
    );

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      var payload = {
        name: nameInput ? nameInput.value : '',
        email: emailInput ? emailInput.value : '',
        phone: phoneInput ? phoneInput.value : '',
        position: positionSelect ? positionSelect.value : '',
        experience: expSelect ? expSelect.value : '',
      };

      var result = validateApplication(payload);
      setErr('career-name', result.errors.name || '');
      setErr('career-email', result.errors.email || '');
      setErr('career-phone', result.errors.phone || '');
      setErr('career-position', result.errors.position || '');
      setErr('career-experience', result.errors.experience || '');

      if (!result.valid) {
        statusEl.hidden = true;
        var map = {
          name: nameInput,
          email: emailInput,
          phone: phoneInput,
          position: positionSelect,
          experience: expSelect,
        };
        var firstKey = Object.keys(result.errors)[0];
        if (map[firstKey]) map[firstKey].focus();
        return;
      }

      statusEl.className = 'form-status is-success';
      statusEl.textContent =
        'Demo confirmation: Application received from ' +
        payload.name.trim() +
        ' for ' +
        payload.position +
        '. Our general manager reviews applications every Tuesday.';
      statusEl.hidden = false;
      form.reset();
    });
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', initCareers);
  }

  var api = {
    validateApplication: validateApplication,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    global.IronwoodCareers = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
