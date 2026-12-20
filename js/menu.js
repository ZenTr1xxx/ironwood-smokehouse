/* Ironwood Smokehouse — Interactive Menu Category Filter */

(function (global) {
  'use strict';

  var CATEGORY_IDS = [
    'smoked-meats',
    'grill-burgers',
    'sides',
    'drinks-bourbon',
    'desserts',
  ];

  function resolveInitialTab(hash, validIds) {
    var ids = Array.isArray(validIds) && validIds.length ? validIds : CATEGORY_IDS;
    if (typeof hash !== 'string') return ids[0];
    var clean = hash.replace(/^#/, '').trim().toLowerCase();
    return ids.indexOf(clean) !== -1 ? clean : ids[0];
  }

  function initMenuTabs() {
    var tablist = document.querySelector('[role="tablist"]');
    if (!tablist) return;

    var tabs = Array.prototype.slice.call(tablist.querySelectorAll('[role="tab"]'));
    var panels = Array.prototype.slice.call(document.querySelectorAll('[role="tabpanel"]'));
    if (!tabs.length || !panels.length) return;

    var validIds = tabs.map(function (tab) {
      return tab.getAttribute('data-tab');
    });

    function activateTab(tabId, options) {
      var opts = options || {};
      tabs.forEach(function (tab) {
        var isSelected = tab.getAttribute('data-tab') === tabId;
        tab.setAttribute('aria-selected', isSelected ? 'true' : 'false');
        tab.tabIndex = isSelected ? 0 : -1;
        if (isSelected && opts.focusTab) {
          tab.focus();
        }
      });

      panels.forEach(function (panel) {
        var matches = panel.id === 'panel-' + tabId;
        panel.hidden = !matches;
      });

      if (opts.updateHash && typeof window.history !== 'undefined' && window.history.replaceState) {
        window.history.replaceState(null, '', '#' + tabId);
      }
    }

    tabs.forEach(function (tab, index) {
      tab.addEventListener('click', function () {
        var tabId = tab.getAttribute('data-tab');
        activateTab(tabId, { updateHash: true });
      });

      tab.addEventListener('keydown', function (event) {
        var nextIndex = null;
        if (event.key === 'ArrowRight') {
          nextIndex = (index + 1) % tabs.length;
        } else if (event.key === 'ArrowLeft') {
          nextIndex = (index - 1 + tabs.length) % tabs.length;
        } else if (event.key === 'Home') {
          nextIndex = 0;
        } else if (event.key === 'End') {
          nextIndex = tabs.length - 1;
        }

        if (nextIndex !== null) {
          event.preventDefault();
          var nextTabId = tabs[nextIndex].getAttribute('data-tab');
          activateTab(nextTabId, { focusTab: true, updateHash: true });
        }
      });
    });

    var initial = resolveInitialTab(window.location.hash, validIds);
    activateTab(initial, { updateHash: false });
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', initMenuTabs);
  }

  var api = {
    CATEGORY_IDS: CATEGORY_IDS,
    resolveInitialTab: resolveInitialTab,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    global.IronwoodMenu = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
