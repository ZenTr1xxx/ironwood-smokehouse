/* Ironwood Smokehouse — Interactive 3-Step Reservation & Deposit Flow */

(function (global) {
  'use strict';

  var DEPOSIT_PER_GUEST = 20;
  var MIN_GUESTS = 1;
  var MAX_GUESTS = 8;
  var TIME_SLOTS = ['5:30 PM', '6:30 PM', '7:30 PM', '8:30 PM', '9:30 PM'];
  var ZONES = ['Main Dining Room', 'Bar Counter', 'Booth Seating'];

  function parseLocalDate(dateStr) {
    if (typeof dateStr !== 'string') return null;
    var match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
    if (!match) return null;
    var year = Number(match[1]);
    var month = Number(match[2]);
    var day = Number(match[3]);
    var date = new Date(year, month - 1, day);
    if (
      date.getFullYear() !== year ||
      date.getMonth() !== month - 1 ||
      date.getDate() !== day
    ) {
      return null;
    }
    return date;
  }

  function formatLocalIsoDate(date) {
    var y = date.getFullYear();
    var m = String(date.getMonth() + 1).padStart(2, '0');
    var d = String(date.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + d;
  }

  function formatDisplayDate(dateStr) {
    var date = parseLocalDate(dateStr);
    if (!date) return 'Select date';
    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
  }

  function isMondayDate(dateStr) {
    var date = parseLocalDate(dateStr);
    return Boolean(date && date.getDay() === 1);
  }

  function getDefaultOpenDate(nowDate) {
    var base = nowDate ? new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate()) : new Date();
    var target = new Date(base.getFullYear(), base.getMonth(), base.getDate() + 1);
    if (target.getDay() === 1) {
      target.setDate(target.getDate() + 1);
    }
    return formatLocalIsoDate(target);
  }

  var usdFormatter =
    typeof Intl !== 'undefined' && typeof Intl.NumberFormat === 'function'
      ? new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
      : null;

  function formatUsd(amount) {
    return usdFormatter ? usdFormatter.format(amount) : '$' + Number(amount).toFixed(2);
  }

  function calculateDeposit(guests) {
    var parsed = Math.floor(Number(guests));
    if (Number.isNaN(parsed)) parsed = MIN_GUESTS;
    var clamped = Math.max(MIN_GUESTS, Math.min(MAX_GUESTS, parsed));
    var total = clamped * DEPOSIT_PER_GUEST;
    var label = clamped === 1 ? 'Guest' : 'Guests';
    var formattedTotal = formatUsd(total);
    var formattedUnit = formatUsd(DEPOSIT_PER_GUEST);
    return {
      guests: clamped,
      perGuest: DEPOSIT_PER_GUEST,
      total: total,
      formattedAmount: formattedTotal,
      formattedLine: clamped + ' ' + label + ' × ' + formattedUnit + ' = ' + formattedTotal,
    };
  }

  function generateBookingCode(rng) {
    var randomFn = typeof rng === 'function' ? rng : Math.random;
    var num = Math.floor(1000 + randomFn() * 9000);
    if (num > 9999) num = 9999;
    return '#IW-' + String(num);
  }

  function isValidEmailLocal(value) {
    if (typeof value !== 'string') return false;
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
  }

  function isValidPhoneLocal(value) {
    if (typeof value !== 'string') return false;
    var digits = value.replace(/\D/g, '');
    return digits.length >= 7 && digits.length <= 15;
  }

  function validateStep1(state, nowDate) {
    var errors = {};
    var todayRef = nowDate
      ? new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate())
      : (function () {
          var n = new Date();
          return new Date(n.getFullYear(), n.getMonth(), n.getDate());
        })();

    var parsedDate = parseLocalDate(state.date || '');
    if (!parsedDate) {
      errors.date = 'Choose a reservation date.';
    } else if (parsedDate.getTime() < todayRef.getTime()) {
      errors.date = 'Choose today or a future date.';
    } else if (parsedDate.getDay() === 1) {
      errors.date = 'Ironwood is closed on Mondays. Please select Tuesday–Sunday.';
    }

    if (TIME_SLOTS.indexOf(state.time) === -1) {
      errors.time = 'Choose an evening time slot.';
    }

    if (state.isPrivateGroup) {
      errors.guests = 'Parties of 8+ guests are arranged through Private Dining.';
    } else if (!state.guests || state.guests < MIN_GUESTS || state.guests > MAX_GUESTS) {
      errors.guests = 'Choose between 1 and 8 guests.';
    }

    if (ZONES.indexOf(state.zone) === -1) {
      errors.zone = 'Choose a seating area.';
    }

    if (!state.name || !state.name.trim()) {
      errors.name = 'Enter your full name.';
    }

    if (!isValidEmailLocal(state.email || '')) {
      errors.email = 'Enter a valid email address.';
    }

    if (!isValidPhoneLocal(state.phone || '')) {
      errors.phone = 'Enter a valid phone number.';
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

  function initReserveFlow() {
    var formStep1 = document.getElementById('reserve-step-1-form');
    if (!formStep1) return;

    var panel1 = document.getElementById('reserve-panel-1');
    var panel2 = document.getElementById('reserve-panel-2');
    var panel3 = document.getElementById('reserve-panel-3');
    var stepHeadings = {
      1: document.getElementById('step-heading-1'),
      2: document.getElementById('step-heading-2'),
      3: document.getElementById('step-heading-3'),
    };
    var confirmTimer = null;

    var dateInput = document.getElementById('res-date');
    var nameInput = document.getElementById('res-name');
    var emailInput = document.getElementById('res-email');
    var phoneInput = document.getElementById('res-phone');
    var requestsInput = document.getElementById('res-requests');

    var slotButtons = Array.prototype.slice.call(document.querySelectorAll('.slot-btn'));
    var zoneButtons = Array.prototype.slice.call(document.querySelectorAll('.zone-card'));
    var decBtn = document.getElementById('guests-dec');
    var incBtn = document.getElementById('guests-inc');
    var stepperEl = document.querySelector('.stepper');
    var guestsDisplay = document.getElementById('guests-value');
    var privateToggle = document.getElementById('private-group-toggle');
    var privateCallout = document.getElementById('private-group-callout');
    var privateReturnBtn = document.getElementById('private-group-return');

    var step1SubmitWrap = document.getElementById('step1-submit-wrap');
    var step1SubmitBtn = document.getElementById('step1-submit-btn');

    var cardholderInput = document.getElementById('demo-cardholder');
    var backToStep1Btn = document.getElementById('back-to-step1');
    var confirmDepositBtn = document.getElementById('confirm-deposit-btn');
    var formStep2 = document.getElementById('reserve-step-2-form');

    var summaryDate = document.getElementById('summary-date');
    var summaryTime = document.getElementById('summary-time');
    var summaryZone = document.getElementById('summary-zone');
    var summaryGuests = document.getElementById('summary-guests');
    var summaryMath = document.getElementById('summary-math');
    var summaryTotal = document.getElementById('summary-total');
    var summaryStandard = document.getElementById('summary-standard-block');
    var summaryPrivate = document.getElementById('summary-private-block');

    var confirmCodeEl = document.getElementById('confirm-code');
    var confirmNameEl = document.getElementById('confirm-name');
    var confirmDateEl = document.getElementById('confirm-date');
    var confirmTimeEl = document.getElementById('confirm-time');
    var confirmZoneEl = document.getElementById('confirm-zone');
    var confirmGuestsEl = document.getElementById('confirm-guests');
    var confirmDepositEl = document.getElementById('confirm-deposit');
    var confirmDeductNote = document.getElementById('confirm-deduct-note');
    var bookAnotherBtn = document.getElementById('book-another-btn');

    var stepPills = [
      document.getElementById('step-pill-1'),
      document.getElementById('step-pill-2'),
      document.getElementById('step-pill-3'),
    ];

    var today = new Date();
    var todayIso = formatLocalIsoDate(today);
    var defaultDate = getDefaultOpenDate(today);

    var state = {
      step: 1,
      date: defaultDate,
      time: '7:30 PM',
      guests: 2,
      isPrivateGroup: false,
      zone: 'Main Dining Room',
      name: '',
      email: '',
      phone: '',
      requests: '',
    };

    dateInput.min = todayIso;
    dateInput.value = state.date;

    function setFieldErr(key, message) {
      var errEl = document.querySelector('[data-error-for="res-' + key + '"]');
      var inputEl = document.getElementById('res-' + key);
      if (errEl) errEl.textContent = message || '';
      if (inputEl) {
        inputEl.classList.toggle('is-invalid', Boolean(message));
        if (message) {
          inputEl.setAttribute('aria-invalid', 'true');
        } else {
          inputEl.removeAttribute('aria-invalid');
        }
      }
    }

    function updateStepIndicator() {
      stepPills.forEach(function (pill, idx) {
        if (!pill) return;
        var num = idx + 1;
        pill.classList.toggle('is-active', num === state.step);
        pill.classList.toggle('is-done', num < state.step);
        if (num === state.step) {
          pill.setAttribute('aria-current', 'step');
        } else {
          pill.removeAttribute('aria-current');
        }
      });

      panel1.hidden = state.step !== 1;
      panel2.hidden = state.step !== 2;
      panel3.hidden = state.step !== 3;
    }

    function renderUI() {
      var deposit = calculateDeposit(state.guests);

      guestsDisplay.textContent = state.isPrivateGroup
        ? '8+ Guests'
        : deposit.guests + (deposit.guests === 1 ? ' Guest' : ' Guests');
      if (stepperEl) stepperEl.classList.toggle('is-muted', state.isPrivateGroup);
      decBtn.disabled = !state.isPrivateGroup && deposit.guests <= MIN_GUESTS;
      incBtn.disabled = !state.isPrivateGroup && deposit.guests >= MAX_GUESTS;

      privateToggle.setAttribute('aria-pressed', state.isPrivateGroup ? 'true' : 'false');
      privateCallout.hidden = !state.isPrivateGroup;
      step1SubmitWrap.hidden = state.isPrivateGroup;

      slotButtons.forEach(function (btn) {
        btn.setAttribute('aria-pressed', btn.getAttribute('data-slot') === state.time ? 'true' : 'false');
      });

      zoneButtons.forEach(function (btn) {
        var selected = btn.getAttribute('data-zone') === state.zone;
        btn.classList.toggle('is-selected', selected);
        btn.setAttribute('aria-pressed', selected ? 'true' : 'false');
      });

      summaryDate.textContent = isMondayDate(state.date)
        ? formatDisplayDate(state.date) + ' (Closed)'
        : formatDisplayDate(state.date);
      summaryTime.textContent = state.time;
      summaryZone.textContent = state.zone;

      if (state.isPrivateGroup) {
        summaryGuests.textContent = '8–24 Guests';
        summaryStandard.hidden = true;
        summaryPrivate.hidden = false;
      } else {
        summaryGuests.textContent = deposit.guests + (deposit.guests === 1 ? ' Guest' : ' Guests');
        summaryMath.textContent = deposit.formattedLine;
        summaryTotal.textContent = deposit.formattedAmount;
        summaryStandard.hidden = false;
        summaryPrivate.hidden = true;
      }

      step1SubmitBtn.textContent = 'Continue to Deposit (' + deposit.formattedAmount + ')';
      confirmDepositBtn.textContent = 'Confirm Deposit (' + deposit.formattedAmount + ')';

      updateStepIndicator();
    }

    dateInput.addEventListener('change', function () {
      state.date = dateInput.value;
      var parsed = parseLocalDate(state.date);
      var todayStart = new Date();
      todayStart = new Date(todayStart.getFullYear(), todayStart.getMonth(), todayStart.getDate());
      if (!parsed) {
        setFieldErr('date', 'Choose a reservation date.');
      } else if (parsed.getTime() < todayStart.getTime()) {
        setFieldErr('date', 'Choose today or a future date.');
      } else if (isMondayDate(state.date)) {
        setFieldErr('date', 'Ironwood is closed on Mondays. Please select Tuesday–Sunday.');
      } else {
        setFieldErr('date', '');
      }
      renderUI();
    });

    slotButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.time = btn.getAttribute('data-slot');
        renderUI();
      });
    });

    decBtn.addEventListener('click', function () {
      if (state.isPrivateGroup) {
        state.isPrivateGroup = false;
      } else if (state.guests > MIN_GUESTS) {
        state.guests -= 1;
      }
      renderUI();
    });

    incBtn.addEventListener('click', function () {
      if (state.isPrivateGroup) {
        state.isPrivateGroup = false;
      } else if (state.guests < MAX_GUESTS) {
        state.guests += 1;
      }
      renderUI();
    });

    privateToggle.addEventListener('click', function () {
      state.isPrivateGroup = !state.isPrivateGroup;
      renderUI();
    });

    if (privateReturnBtn) {
      privateReturnBtn.addEventListener('click', function () {
        state.isPrivateGroup = false;
        renderUI();
      });
    }

    zoneButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.zone = btn.getAttribute('data-zone');
        renderUI();
      });
    });

    [
      { el: nameInput, key: 'name' },
      { el: emailInput, key: 'email' },
      { el: phoneInput, key: 'phone' },
    ].forEach(function (item) {
      item.el.addEventListener('input', function () {
        state[item.key] = item.el.value;
        setFieldErr(item.key, '');
      });
    });

    requestsInput.addEventListener('input', function () {
      state.requests = requestsInput.value;
    });

    function transitionToStep(panel, stepNum) {
      panel.scrollIntoView({
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        block: 'start',
      });
      var heading = stepHeadings[stepNum];
      if (heading) {
        heading.focus({ preventScroll: true });
      }
    }

    formStep1.addEventListener('submit', function (event) {
      event.preventDefault();
      state.date = dateInput.value;
      state.name = nameInput.value.trim();
      state.email = emailInput.value.trim();
      state.phone = phoneInput.value.trim();
      state.requests = requestsInput.value.trim();

      var check = validateStep1(state);
      ['date', 'name', 'email', 'phone'].forEach(function (key) {
        setFieldErr(key, check.errors[key] || '');
      });

      if (!check.valid) {
        if (check.errors.guests && privateCallout) {
          var privateLink = privateCallout.querySelector('a');
          if (privateLink) privateLink.focus();
          return;
        }
        var firstKey = Object.keys(check.errors)[0];
        var target = document.getElementById('res-' + firstKey);
        if (target) target.focus();
        return;
      }

      cardholderInput.value = state.name;
      state.step = 2;
      renderUI();
      transitionToStep(panel2, 2);
    });

    backToStep1Btn.addEventListener('click', function () {
      if (confirmTimer !== null) {
        window.clearTimeout(confirmTimer);
        confirmTimer = null;
      }
      confirmDepositBtn.disabled = false;
      confirmDepositBtn.removeAttribute('aria-busy');
      backToStep1Btn.disabled = false;
      state.step = 1;
      renderUI();
      transitionToStep(panel1, 1);
    });

    formStep2.addEventListener('submit', function (event) {
      event.preventDefault();
      if (confirmTimer !== null) return;
      var deposit = calculateDeposit(state.guests);
      confirmDepositBtn.disabled = true;
      confirmDepositBtn.setAttribute('aria-busy', 'true');
      backToStep1Btn.disabled = true;
      confirmDepositBtn.textContent = 'Confirming demo deposit…';

      confirmTimer = window.setTimeout(function () {
        confirmTimer = null;
        var code = generateBookingCode();
        confirmCodeEl.textContent = code;
        confirmNameEl.textContent = state.name;
        confirmDateEl.textContent = formatDisplayDate(state.date);
        confirmTimeEl.textContent = state.time;
        confirmZoneEl.textContent = state.zone;
        confirmGuestsEl.textContent = deposit.guests + (deposit.guests === 1 ? ' Guest' : ' Guests');
        confirmDepositEl.textContent = deposit.formattedAmount;
        confirmDeductNote.textContent =
          'Your ' +
          deposit.formattedAmount +
          ' deposit will be deducted directly from your final restaurant bill. Free cancellation is available up to 48 hours before your reservation.';

        confirmDepositBtn.disabled = false;
        confirmDepositBtn.removeAttribute('aria-busy');
        backToStep1Btn.disabled = false;
        state.step = 3;
        renderUI();
        transitionToStep(panel3, 3);
      }, 450);
    });

    bookAnotherBtn.addEventListener('click', function () {
      if (confirmTimer !== null) {
        window.clearTimeout(confirmTimer);
        confirmTimer = null;
      }
      confirmDepositBtn.disabled = false;
      confirmDepositBtn.removeAttribute('aria-busy');
      backToStep1Btn.disabled = false;
      state = {
        step: 1,
        date: getDefaultOpenDate(new Date()),
        time: '7:30 PM',
        guests: 2,
        isPrivateGroup: false,
        zone: 'Main Dining Room',
        name: '',
        email: '',
        phone: '',
        requests: '',
      };
      formStep1.reset();
      dateInput.value = state.date;
      ['date', 'name', 'email', 'phone'].forEach(function (key) {
        setFieldErr(key, '');
      });
      renderUI();
      transitionToStep(panel1, 1);
    });

    renderUI();
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', initReserveFlow);
  }

  var api = {
    DEPOSIT_PER_GUEST: DEPOSIT_PER_GUEST,
    TIME_SLOTS: TIME_SLOTS,
    ZONES: ZONES,
    parseLocalDate: parseLocalDate,
    formatLocalIsoDate: formatLocalIsoDate,
    formatDisplayDate: formatDisplayDate,
    isMondayDate: isMondayDate,
    getDefaultOpenDate: getDefaultOpenDate,
    calculateDeposit: calculateDeposit,
    generateBookingCode: generateBookingCode,
    validateStep1: validateStep1,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    global.IronwoodReserve = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
