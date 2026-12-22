(function () {
  'use strict';

  const LEVELS = {
    low: { label: 'LOW RISK', icon: 'fa-circle-check' },
    suspicious: { label: 'SUSPICIOUS', icon: 'fa-circle-exclamation' },
    high: { label: 'HIGH RISK', icon: 'fa-triangle-exclamation' },
    critical: { label: 'VERY HIGH RISK', icon: 'fa-ban' }
  };

  const TAB_CONFIG = {
    sms: {
      label: 'SMS / message text',
      placeholder: 'Paste an SMS or chat message…',
      compact: false,
      samples: {
        scam: 'KBZ Bank: Your account is locked. Click kbz-secure.cc to verify immediately.',
        safe: 'Your KBZ Pay OTP is 482913. Do not share it with anyone.'
      }
    },
    url: {
      label: 'URL',
      placeholder: 'Paste a link…',
      compact: true,
      samples: {
        scam: 'https://kpay-verify-myanmar.top/login',
        safe: 'https://example.com/help/contact'
      }
    },
    qr: {
      label: 'Decoded QR / image text',
      placeholder: 'Paste the text encoded in a QR code or screenshot…',
      compact: false,
      samples: {
        scam: 'wavepay-secure.xyz/receive?phone=09770123456',
        safe: 'https://example.com/menu'
      }
    }
  };

  const TEXT_RULES = [
    {
      re: /\b(immediately|urgent(?:ly)?|act now|right now|asap|within \d+\s*(?:minutes?|hours?|days?)|last chance|final notice|expires? today)\b/i,
      weight: 14,
      reason: 'Uses urgency or pressure tactics'
    },
    {
      re: /\b(locked|suspended|blocked|frozen|deactivated|restricted|terminated|disabled)\b/i,
      weight: 14,
      reason: 'Claims an account is locked, suspended, or at risk'
    },
    {
      re: /\b(verify|confirm|validate|reactivate|re-?verify)\b/i,
      weight: 12,
      reason: 'Asks you to verify or confirm something'
    },
    {
      re: /\b(share|send|provide|enter|submit|tell|give|forward|type)\b[^.?!\n]{0,30}\b(otp|pin|password|passcode|cvv|verification code)\b/i,
      weight: 20,
      reason: 'Asks you to share an OTP, PIN, or password'
    },
    {
      re: /\b(otp|pin|password|passcode|cvv)\b[^.?!\n]{0,25}\b(share|send|provide|enter|submit|tell|give|forward)\b/i,
      weight: 20,
      reason: 'Asks you to share an OTP, PIN, or password'
    },
    {
      re: /\b(congratulations?|you(?:'ve| have)? won|winner|prize|lucky draw|giveaway|free gift|claim your|reward|bonus)\b/i,
      weight: 14,
      reason: 'Uses a prize or reward lure'
    },
    {
      re: /\b(send money|transfer (?:money|funds|ks|kyats?|\d)|deposit|pay now|payment of|kyats?|ks\s?\d[\d,]*)\b/i,
      weight: 10,
      reason: 'Mentions a money transfer or payment'
    },
    {
      re: /\b(dear (?:customer|user|member|valued customer)|valued customer|dear sir\/madam)\b/i,
      weight: 6,
      reason: 'Uses a generic greeting instead of your name'
    },
    {
      re: /\b(government|ministry|police|court|tax office|immigration)\b/i,
      weight: 10,
      reason: 'References an authority or government body'
    },
    {
      re: /\b(kbz|kbzpay|kpay|cb\s?pay|aya\s?(?:bank|pay)|wave\s?money|wavepay|uab\s?pay|mpu)\b/i,
      weight: 8,
      reason: 'Mentions a Myanmar bank or wallet brand'
    },
    {
      re: /(ချက်ချင်း|အရေးပေါ်|ပိတ်သိမ်း|ပိတ်မည်|ဆိုင်းငံ့|ရပ်ဆိုင်း)/,
      weight: 14,
      reason: 'Uses urgent Burmese wording (ချက်ချင်း / ပိတ်မည်)'
    },
    {
      re: /(ဆုကြေး|ဆုငွေ|ကံထူး|လက်ဆောင်)/,
      weight: 12,
      reason: 'Uses a prize or reward lure in Burmese'
    },
    {
      re: /((?:OTP|စကားဝှက်|လျှို့ဝှက်နံပါတ်)[^\n]{0,20}(?:ပေး|ပြော|ပို့|ဖြည့်)|(?:ပေး|ပြော|ပို့|ဖြည့်)[^\n]{0,20}(?:OTP|စကားဝှက်|လျှို့ဝှက်နံပါတ်))/,
      weight: 20,
      reason: 'Asks for an OTP or password in Burmese'
    },
    {
      re: /ငွေလွှဲ/,
      weight: 10,
      reason: 'Mentions transferring money (ငွေလွှဲ)'
    }
  ];

  const BRAND_TOKENS = ['kbz', 'kpay', 'cbpay', 'wavepay', 'wavemoney', 'ayabank', 'ayapay', 'uabpay', 'mpu'];
  const SHORTENERS = ['bit.ly', 'tinyurl.com', 't.co', 'is.gd', 'cutt.ly', 'rb.gy', 'shorturl.at', 'rebrand.ly', 'tiny.cc', 'goo.gl', 'ow.ly'];
  const BAD_TLDS = ['top', 'xyz', 'cc', 'tk', 'ml', 'ga', 'cf', 'gq', 'buzz', 'click', 'rest', 'icu', 'cyou', 'sbs', 'cam', 'loan'];

  const IP_RE = /^\d{1,3}(\.\d{1,3}){3}$/;
  const URL_RE = /https?:\/\/[^\s<>"')\]]+|(?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d+)?(?:\/[^\s<>"')\]]*)?/gi;

  const STRONG_THRESHOLD = 70;
  const HIGH_THRESHOLD = 40;
  const SUSPICIOUS_THRESHOLD = 10;

  // ---------- URL helpers ----------

  function extractUrls(text) {
    const found = [];
    let match;
    URL_RE.lastIndex = 0;
    while ((match = URL_RE.exec(text)) !== null) {
      found.push(match[0]);
    }
    return found;
  }

  function hostOf(rawUrl) {
    let value = rawUrl.trim().replace(/^[a-z][a-z0-9+.-]*:\/\//i, '');
    const authority = value.split(/[\/?#]/)[0].toLowerCase();
    return authority.replace(/:\d+$/, '').replace(/^www\./, '').replace(/\.+$/, '');
  }

  // ---------- Analyzers ----------

  function analyzeTextSignals(text, add) {
    TEXT_RULES.forEach((rule) => {
      if (rule.re.test(text)) add(rule.reason, rule.weight);
    });
  }

  function analyzeUrlSignals(rawUrl, add) {
    let value = rawUrl.trim();
    const protoMatch = value.match(/^([a-z][a-z0-9+.-]*):\/\//i);
    const protocol = protoMatch ? protoMatch[1].toLowerCase() : '';
    if (protoMatch) value = value.slice(protoMatch[0].length);

    const authority = value.split(/[\/?#]/)[0];
    const host = authority.toLowerCase().replace(/:\d+$/, '').replace(/^www\./, '').replace(/\.+$/, '');
    if (!host || host.indexOf('.') === -1) return;
    const pathAndQuery = value.slice(authority.length);

    if (protocol === 'http') add('Link is not encrypted (http://)', 12);

    const isIp = IP_RE.test(host);
    if (isIp) add('Uses a raw IP address instead of a domain name', 25);
    if (host.split('.').some((label) => label.indexOf('xn--') === 0)) {
      add('Uses punycode, which can disguise lookalike characters', 20);
    }
    if (authority.indexOf('@') !== -1) add('Uses an “@” trick that hides the real destination', 18);

    const tld = host.split('.').pop();
    const badTld = !isIp && BAD_TLDS.indexOf(tld) !== -1;
    if (badTld) add('Ends in .' + tld + ', a domain extension commonly abused by scams', 16);

    const isShortener = SHORTENERS.some((s) => host === s || host.endsWith('.' + s));
    if (isShortener) add('Uses a link shortener that hides the real destination', 18);

    const flat = host.replace(/[^a-z0-9]/g, '');
    const brand = BRAND_TOKENS.find((token) => flat.indexOf(token) !== -1);
    if (brand && (host.indexOf('-') !== -1 || badTld || host.split('.').length > 3)) {
      add('Domain imitates a Myanmar bank or wallet brand', 22);
    }

    if ((host.match(/-/g) || []).length >= 2) add('Domain contains several hyphens, typical of lookalike sites', 8);
    if (!isIp && host.split('.').length >= 4) add('Unusually deep subdomain chain', 10);
    if (rawUrl.trim().length > 75) add('Unusually long link', 8);

    const pathWord = (pathAndQuery.match(/(login|signin|sign-in|verify|secure|account|update|confirm|wallet|receive|claim|gift|prize|bonus|otp)/i) || [])[0];
    if (pathWord) add('Link path contains a bait word like “' + pathWord.toLowerCase() + '”', 10);
    if (/[?&](phone|phonenumber|msisdn|mobile)=/i.test(pathAndQuery)) add('Link asks for a phone number in the address', 8);
  }

  function analyze(rawText) {
    const text = rawText.trim();
    const signals = new Map();
    const add = (reason, weight) => {
      if (!signals.has(reason)) signals.set(reason, weight);
    };

    analyzeTextSignals(text, add);

    const urls = extractUrls(text);
    if (urls.length > 0) {
      add('Contains a link', 8);
      const seenHosts = new Set();
      urls.forEach((url) => {
        const host = hostOf(url);
        if (seenHosts.has(host)) return;
        seenHosts.add(host);
        analyzeUrlSignals(url, add);
      });
    }

    let score = 0;
    signals.forEach((weight) => {
      score += weight;
    });

    const indicators = Array.from(signals.entries())
      .map(([reason, weight]) => ({ reason, weight }))
      .sort((a, b) => b.weight - a.weight);

    let level = 'low';
    if (score >= STRONG_THRESHOLD) level = 'critical';
    else if (score >= HIGH_THRESHOLD) level = 'high';
    else if (score >= SUSPICIOUS_THRESHOLD) level = 'suspicious';

    return { level, score, indicators };
  }

  // ---------- DOM ----------

  const tabBtns = Array.from(document.querySelectorAll('.tab-btn'));
  const sampleBtns = Array.from(document.querySelectorAll('.sample-btn'));
  const input = document.getElementById('scanInput');
  const inputLabel = document.getElementById('inputLabel');
  const scanBtn = document.getElementById('scanBtn');
  const resultPanel = document.getElementById('resultPanel');
  const resultBadge = document.getElementById('resultBadge');
  const resultConfidence = document.getElementById('resultConfidence');
  const scoreFill = document.getElementById('scoreFill');
  const reasonsList = document.getElementById('resultReasons');

  let activeTab = 'sms';
  let scanTimer = null;

  function setBadge(iconClass, label, spin) {
    resultBadge.replaceChildren();
    const icon = document.createElement('i');
    icon.className = 'fa-solid ' + iconClass + (spin ? ' fa-spin' : '');
    resultBadge.append(icon, ' ' + label);
  }

  function makeReason(iconClass, text, weight, muted) {
    const li = document.createElement('li');
    if (muted) li.className = 'is-hint';
    const icon = document.createElement('i');
    icon.className = 'fa-solid ' + iconClass;
    const span = document.createElement('span');
    span.className = 'reason-text';
    span.textContent = text;
    li.append(icon, span);
    if (typeof weight === 'number') {
      const w = document.createElement('span');
      w.className = 'reason-weight';
      w.textContent = '+' + weight;
      li.append(w);
    }
    return li;
  }

  function setScanButton(scanning) {
    scanBtn.disabled = scanning;
    scanBtn.replaceChildren();
    const icon = document.createElement('i');
    icon.className = 'fa-solid ' + (scanning ? 'fa-spinner fa-spin' : 'fa-play');
    scanBtn.append(icon, scanning ? ' Scanning…' : ' Run detection');
  }

  function resetResult() {
    resultPanel.classList.remove('is-scanning', 'is-fresh');
    resultPanel.dataset.level = 'idle';
    setBadge('fa-magnifying-glass', 'AWAITING SCAN', false);
    resultConfidence.textContent = '';
    scoreFill.style.width = '0%';
    reasonsList.replaceChildren(makeReason('fa-circle-info', 'Paste or edit the content above, then run detection.', null, true));
  }

  function renderResult(result) {
    const info = LEVELS[result.level];
    resultPanel.dataset.level = result.level;
    setBadge(info.icon, info.label, false);

    const capped = Math.min(100, result.score);
    resultConfidence.textContent = 'risk score ' + capped + '/100';
    scoreFill.style.width = capped + '%';

    reasonsList.replaceChildren();
    if (result.indicators.length === 0) {
      reasonsList.append(makeReason('fa-circle-check', 'No common scam indicators matched.', null, false));
    } else {
      result.indicators.forEach((ind) => {
        reasonsList.append(makeReason('fa-circle', ind.reason, ind.weight, false));
      });
    }

    resultPanel.classList.remove('is-fresh');
    void resultPanel.offsetWidth;
    resultPanel.classList.add('is-fresh');
  }

  function beginScanning() {
    resultPanel.classList.remove('is-fresh');
    resultPanel.dataset.level = 'idle';
    resultPanel.classList.add('is-scanning');
    setBadge('fa-circle-notch', 'Analyzing…', true);
    resultConfidence.textContent = '';
    scoreFill.style.width = '0%';
    reasonsList.replaceChildren(makeReason('fa-circle-notch fa-spin', 'Checking for common scam patterns…', null, true));
    setScanButton(true);
  }

  function cancelPendingScan() {
    if (scanTimer) {
      clearTimeout(scanTimer);
      scanTimer = null;
    }
    resultPanel.classList.remove('is-scanning');
    if (scanBtn.disabled) setScanButton(false);
  }

  function runScan() {
    const text = input.value.trim();
    if (!text) {
      input.classList.add('is-invalid');
      input.focus();
      return;
    }
    cancelPendingScan();
    beginScanning();
    scanTimer = setTimeout(() => {
      scanTimer = null;
      renderResult(analyze(text));
      resultPanel.classList.remove('is-scanning');
      setScanButton(false);
    }, 900);
  }

  function setTab(tabId) {
    const config = TAB_CONFIG[tabId];
    if (!config) return;

    cancelPendingScan();
    activeTab = tabId;

    tabBtns.forEach((btn) => {
      const isActive = btn.dataset.tab === tabId;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-pressed', String(isActive));
    });

    inputLabel.textContent = config.label;
    input.placeholder = config.placeholder;
    input.classList.toggle('is-compact', config.compact);
    input.classList.remove('is-invalid');
    input.value = config.samples.scam;

    resetResult();
  }

  // ---------- Events ----------

  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => setTab(btn.dataset.tab));
  });

  sampleBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      cancelPendingScan();
      input.value = TAB_CONFIG[activeTab].samples[btn.dataset.sample];
      input.classList.remove('is-invalid');
      resetResult();
      input.focus();
    });
  });

  scanBtn.addEventListener('click', runScan);

  input.addEventListener('input', () => {
    input.classList.remove('is-invalid');
    cancelPendingScan();
    resetResult();
  });

  document.querySelectorAll('[data-dialog]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dlg = document.getElementById(btn.dataset.dialog);
      if (dlg && typeof dlg.showModal === 'function') dlg.showModal();
    });
  });

  document.querySelectorAll('dialog.info-dialog').forEach((dlg) => {
    dlg.addEventListener('click', (event) => {
      if (event.target === dlg) dlg.close();
    });
    const closeBtn = dlg.querySelector('.dialog-close');
    if (closeBtn) closeBtn.addEventListener('click', () => dlg.close());
  });

  setTab('sms');
})();
