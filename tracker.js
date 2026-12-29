/* Portfolio visit tracker: free, no cookies, no ads.
   Logs anonymous visits to Harini's own Google Sheet through a Google Apps Script web app.

   SETUP: paste your Apps Script web app URL between the quotes below and commit.
   Until it's filled in, nothing is sent anywhere. */
var SHEET_URL = 'https://script.google.com/macros/s/AKfycbxustBQqMcThk9LBFKBWGZN5Cm8sWlurGXaBxmK4KfYn2ZbF3W63cugW8DyCQtbkRcz1A/exec';

(function () {
  try {
    if (!SHEET_URL) return;
    /* Never count local copies or previews, only the published site. */
    if (!/\.github\.io$/.test(location.hostname)) return;
    if (navigator.doNotTrack === '1' || window.doNotTrack === '1') return;
    var ls = window.localStorage, ss = window.sessionStorage, q = new URLSearchParams(location.search);

    /* Open any page once with ?me=1 and every later visit from that browser is recorded as "me" (?me=0 undoes it). */
    if (q.get('me') === '1') ls.setItem('hp-me', '1');
    if (q.get('me') === '0') ls.removeItem('hp-me');
    var me = ls.getItem('hp-me') === '1';

    /* Company links look like .../Portfolio/?ref=razorpay. The ref is remembered for 30 days on that browser,
       so every page they open afterwards is credited to that link. */
    var ref = (q.get('ref') || q.get('utm_source') || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40);
    var now = Date.now();
    if (me) ref = 'me';
    else if (ref) ls.setItem('hp-ref', JSON.stringify({ r: ref, t: now }));
    else { try { var s = JSON.parse(ls.getItem('hp-ref') || 'null'); if (s && now - s.t < 30 * 864e5) ref = s.r; } catch (e) {} }

    var vid = ls.getItem('hp-vid'); if (!vid) { vid = Math.random().toString(36).slice(2, 10); ls.setItem('hp-vid', vid); }
    var sid = ss.getItem('hp-sid'); if (!sid) { sid = Math.random().toString(36).slice(2, 8); ss.setItem('hp-sid', sid); }
    var page = (location.pathname.split('/').pop() || 'index.html') + (location.hash === '#full' ? '#full' : '');
    var refHost = ''; try { refHost = document.referrer ? new URL(document.referrer).hostname : ''; } catch (e) {}
    if (refHost === location.hostname) refHost = '';
    var base = {
      company: ref || '', page: page, from: refHost,
      device: /Mobi|Android|iPhone/i.test(navigator.userAgent) ? 'mobile' : (innerWidth < 1024 ? 'tablet' : 'desktop'),
      screen: innerWidth + 'x' + innerHeight, lang: navigator.language || '',
      tz: (Intl.DateTimeFormat().resolvedOptions().timeZone || ''), visitor: vid, session: sid
    };
    function send(ev, extra) {
      var d = Object.assign({ event: ev, time: new Date().toISOString() }, base, extra || {});
      var body = JSON.stringify(d);
      if (navigator.sendBeacon) navigator.sendBeacon(SHEET_URL, new Blob([body], { type: 'text/plain' }));
      else fetch(SHEET_URL, { method: 'POST', mode: 'no-cors', body: body, keepalive: true });
    }
    send('view');

    /* Time is counted only while the tab is visible and the person did something in the last 2 minutes,
       so a tab left open overnight doesn't look like a keen reader. The section under their eyes gets the same second. */
    var maxScroll = 0, active = 0, lastAct = Date.now(), secs = {}, left = false;
    function measure() {
      var h = document.documentElement.scrollHeight - innerHeight;
      maxScroll = Math.max(maxScroll, h > 0 ? Math.min(100, Math.round(scrollY / h * 100)) : 100);
    }
    ['scroll', 'pointermove', 'pointerdown', 'keydown', 'touchstart'].forEach(function (n) {
      addEventListener(n, function () { lastAct = Date.now(); if (n === 'scroll') measure(); }, { passive: true });
    });
    function section() {
      /* case studies have short section labels; other pages fall back to their headings */
      var hs = document.querySelectorAll(page === 'index.html' ? 'h2,h3' : document.querySelector('.lbl') ? '.lbl' : 'h2'), cur = null;
      for (var i = 0; i < hs.length; i++) {
        var r = hs[i].getBoundingClientRect();
        if (r.height && r.top < innerHeight * .55) cur = hs[i];
      }
      return (cur ? cur.textContent : '').replace(/\s+/g, ' ').trim().slice(0, 60) || 'Top of page';
    }
    setInterval(function () {
      if (document.visibilityState !== 'visible' || Date.now() - lastAct > 12e4) return;
      active++; var s = section(); secs[s] = (secs[s] || 0) + 1;
    }, 1000);
    /* Sent each time they switch away or leave. Each send holds only the time since the last one, so the rows add up. */
    function leave() {
      if (left && active < 1) return;
      left = true; send('leave', { seconds: active, scrolled: maxScroll + '%' });
      Object.keys(secs).filter(function (k) { return secs[k] >= 3; })
        .sort(function (x, y) { return secs[y] - secs[x]; }).slice(0, 6)
        .forEach(function (k) { send('section', { page: base.page + ' \u00a7 ' + k, seconds: secs[k] }); });
      active = 0; secs = {};
    }
    addEventListener('pagehide', leave);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') leave(); });

    /* a few clicks worth knowing about */
    document.addEventListener('click', function (e) {
      var el = e.target.closest && e.target.closest('a,button'); if (!el) return;
      var h = el.getAttribute('href') || '';
      if (el.classList.contains('full-btn') || /-long\.html/.test(h)) send('read-full');
      else if (/-prototype\.html/.test(h)) send('prototype');
      else if (/Resume\.pdf|resume\.pdf/.test(h)) send('resume');
      else if (/^mailto:/.test(h) || el.id === 'copy') send('email');
      else if (/linkedin\.com/.test(h)) send('linkedin');
      else if (/medium\.com/.test(h)) send('medium');
      else if (/figma\.com/.test(h)) send('figma');
    }, true);
  } catch (e) {}
})();
