(() => {
  'use strict';
  const banner = document.getElementById('repro-privacy-banner');
  const controls = document.querySelectorAll('[data-repro-privacy-settings]');
  const spacer = document.getElementById('repro-privacy-space');
  if (!banner || !controls.length) return;

  const key = 'repro.analytics-choice';
  const probeKey = 'repro.analytics-storage-probe';
  const denyKey = 'repro.analytics-denied';
  const denyCookie = 'repro_analytics_denied';
  const denyHash = '#bez-analitiki';
  const version = 3; // Separate consent for session replay is required.
  const maxAge = 180 * 24 * 60 * 60 * 1000;
  const id = 102156431;
  const stopFlag = 'disableYaCounter' + id;
  let analyticsStarted = false;
  let documentDenied = false;
  let loader;
  let loaderReady = false;
  let stub;
  let trigger = null;
  let channels;
  try { channels = new BroadcastChannel('repro.analytics-choice'); } catch { /* Optional. */ }
  const heading = banner.querySelector('h2');
  const status = banner.querySelector('[role="status"]');
  const settingsOnly = banner.querySelectorAll('[data-repro-privacy-settings-only]');
  let settingsOpen = false;

  function cookieDenied() {
    try { return document.cookie.split(';').some((part) => part.trim() === denyCookie + '=1'); }
    catch { return false; }
  }

  function sessionDenied() {
    try { return sessionStorage.getItem(denyKey) === '1'; }
    catch { return false; }
  }

  function fallbackDenied() {
    return location.hash === denyHash || cookieDenied() || sessionDenied();
  }

  function readStored() {
    try {
      const record = JSON.parse(localStorage.getItem(key));
      const age = Date.now() - record?.at;
      if ((record?.version === version || (record?.choice === 'deny' && [1, 2].includes(record?.version))) && Number.isFinite(record.at) &&
          age >= 0 && age < maxAge &&
          (record.choice === 'allow' || record.choice === 'deny')) return record.choice;
    } catch { /* No read access or invalid choice: analytics remains off. */ }
    return null;
  }

  function writableStorage() {
    try {
      const value = String(Date.now());
      localStorage.setItem(probeKey, value);
      const written = localStorage.getItem(probeKey) === value;
      localStorage.removeItem(probeKey);
      return written && localStorage.getItem(probeKey) === null;
    } catch { return false; }
  }

  function readChoice() {
    if (documentDenied || fallbackDenied()) return 'deny';
    const value = readStored();
    if (value === 'allow' && !writableStorage()) return null;
    return value;
  }

  function startAnalytics() {
    if (analyticsStarted || documentDenied || location.protocol !== 'https:' ||
        !['rep-pro.ru', 'www.rep-pro.ru', 'rep-pr0.github.io'].includes(location.hostname)) return;
    analyticsStarted = true;
    window[stopFlag] = false;
    stub = function () { (stub.a = stub.a || []).push(arguments); };
    window.ym = window.ym || stub;
    window.ym.l = Date.now();
    window.ym(id, 'init', {
      accurateTrackBounce: true, clickmap: false, trackLinks: false, webvisor: true
    });
    loaderReady = false;
    loader = document.createElement('script');
    loader.addEventListener('load', () => { if (!documentDenied) loaderReady = true; }, { once: true });
    loader.async = true;
    loader.src = 'https://mc.yandex.ru/metrika/tag.js?id=102156431';
    document.head.appendChild(loader);
  }

  function stopAnalytics() {
    documentDenied = true;
    window[stopFlag] = true;
    if (!analyticsStarted) return false;
    analyticsStarted = false;
    try {
      if (typeof window.ym === 'function' && (loaderReady || window.ym !== stub)) window.ym(id, 'destruct');
      else if (stub?.a) stub.a.length = 0;
    } catch { /* Reload in the caller is still used if destruct fails. */ }
    loader?.remove();
    loader = null;
    return true;
  }

  function denyFallback() {
    try { sessionStorage.setItem(denyKey, '1'); } catch { /* Optional. */ }
    try {
      document.cookie = denyCookie + '=1; Max-Age=' + (maxAge / 1000) + '; Path=/; Secure; SameSite=Lax';
    } catch { /* Optional. */ }
    if (sessionDenied() || cookieDenied()) return;
    // Do not start analytics again on a reload of this page, even with no storage.
    // A fragment is never sent to the server.
    const url = new URL(location.href);
    url.hash = denyHash;
    try { history.replaceState(history.state, '', url.href); }
    catch { location.replace(url.href); }
  }

  function clearFallback() {
    try { sessionStorage.removeItem(denyKey); } catch { /* Checked below. */ }
    try { document.cookie = denyCookie + '=; Max-Age=0; Path=/; Secure; SameSite=Lax'; }
    catch { /* Checked below. */ }
    if (location.hash === denyHash) {
      const url = new URL(location.href);
      url.hash = '';
      try { history.replaceState(history.state, '', url.href); } catch { /* Checked below. */ }
    }
    return !fallbackDenied();
  }

  function saveStored(choice) {
    try {
      const record = JSON.stringify({ version, at: Date.now(), choice });
      localStorage.setItem(key, record);
      return localStorage.getItem(key) === record;
    } catch { return false; }
  }

  function forgetStored() {
    try {
      localStorage.removeItem(key);
      // A blocked read is not proof of deletion.
      return localStorage.getItem(key) === null;
    } catch { return false; }
  }

  function broadcastDeny() {
    try { channels?.postMessage('deny'); } catch { /* Optional. */ }
  }

  function resizeSpacer() {
    if (spacer && !spacer.hidden) {
      spacer.style.height = (Math.ceil(banner.getBoundingClientRect().height) + 32) + 'px';
    }
  }

  function setSettings(open) {
    settingsOpen = open;
    banner.classList.toggle('repro-privacy-editing', open);
    settingsOnly.forEach((item) => { item.hidden = !open; });
    controls.forEach((button) => button.setAttribute('aria-expanded', String(open)));
  }

  const setOpen = (open) => {
    banner.hidden = !open;
    if (spacer) spacer.hidden = !open;
    if (!open) {
      setSettings(false);
      if (trigger) {
        trigger.focus({ preventScroll: true });
        trigger = null;
      }
    }
    resizeSpacer();
  };

  function updateFromStorage() {
    const choice = readChoice();
    if (analyticsStarted && choice !== 'allow') {
      stopAnalytics();
      // If the preference merely became unreadable, avoid relying on the old allow.
      if (choice === null) denyFallback();
      location.reload();
    } else {
      if (choice === 'allow') startAnalytics();
      setOpen(choice === null);
    }
  }

  function saveChoice(choice) {
    if (choice === 'deny') {
      // Immediately disable counters even before any attempt to update storage.
      const wasRunning = stopAnalytics();
      if (!saveStored('deny') && !forgetStored()) denyFallback();
      broadcastDeny();
      if (wasRunning) location.reload();
      else setOpen(false);
      return;
    }
    // Fail closed on denied/misbehaving storage; a new explicit choice is required.
    if (!writableStorage() || !saveStored('allow')) {
      status.textContent = 'Браузер не сохранил выбор. Аналитика не включена.';
      return;
    }
    if (!clearFallback()) {
      if (!saveStored('deny') && !forgetStored()) denyFallback();
      status.textContent = 'Браузер не смог изменить прежний выбор. Аналитика не включена.';
      return;
    }
    documentDenied = false;
    updateFromStorage();
  }

  for (const button of controls) {
    button.hidden = false;
    button.addEventListener('click', () => {
      trigger = button;
      status.textContent = location.hash === denyHash ?
        'Браузер не смог запомнить отказ для всего сайта. Аналитика выключена на этой странице. Чтобы убрать прежний выбор, очистите данные сайта в браузере.' : '';
      setSettings(true);
      setOpen(true);
      heading.focus({ preventScroll: true });
    });
  }
  for (const button of banner.querySelectorAll('[data-repro-privacy-choice]')) {
    button.addEventListener('click', () => saveChoice(button.dataset.reproPrivacyChoice));
  }
  banner.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !settingsOpen) return;
    if (readChoice()) {
      setOpen(false);
    } else {
      setSettings(false);
      resizeSpacer();
      if (trigger) trigger.focus({ preventScroll: true });
      trigger = null;
    }
  });
  if (typeof ResizeObserver === 'function') new ResizeObserver(resizeSpacer).observe(banner);
  else window.addEventListener('resize', resizeSpacer);
  window.addEventListener('storage', (event) => {
    if (event.key === key || event.key === null) updateFromStorage();
  });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) updateFromStorage();
  });
  channels?.addEventListener('message', (event) => {
    if (event.data !== 'deny') return;
    const wasRunning = stopAnalytics();
    if (readStored() === 'allow' && !fallbackDenied()) denyFallback();
    if (wasRunning) location.reload();
    else setOpen(false);
  });
  updateFromStorage();
})();
