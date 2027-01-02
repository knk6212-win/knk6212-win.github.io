/* 자격증 하나로 누리집: 오늘 날짜에 맞춘 접수일 안내, 자격증 찾기, 문제 풀이, 계산기.
   쿠키와 방문 통계를 쓰지 않는다. 모의고사 진행 상황만 이 기기 안에 저장한다. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var DAY = 864e5, W = '일월화수목금토';
  // 어디에서 열어도 한국 날짜로 센다
  var kst = new Date(Date.now() + 9 * 36e5);
  var q0 = location.hostname === '127.0.0.1' && /[?&]today=(\d{4}-\d\d-\d\d)/.exec(location.search); // 시험용
  var today = q0 ? q0[1] : kst.toISOString().slice(0, 10);
  var hour = q0 ? 12 : kst.getUTCHours();
  var ms = function (d) { return Date.parse(d + 'T00:00:00Z'); };
  var gap = function (a, b) { return Math.round((ms(b) - ms(a)) / DAY); };
  var md = function (d, y) {
    var x = new Date(ms(d));
    return (y ? x.getUTCFullYear() + '년 ' : '') + (x.getUTCMonth() + 1) + '월 ' + x.getUTCDate() + '일(' + W[x.getUTCDay()] + ')';
  };
  var span = function (a, b) {
    if (a === b) return md(a);
    var x = new Date(ms(b));
    return md(a) + '~' + (a.slice(0, 7) === b.slice(0, 7) ? x.getUTCDate() + '일(' + W[x.getUTCDay()] + ')' : md(b));
  };
  var json = function (id) { var e = document.getElementById(id); return e ? JSON.parse(e.textContent) : null; };
  var toast = function (t) {
    var e = document.createElement('div');
    e.className = 'toast'; e.setAttribute('role', 'status'); e.textContent = t;
    document.body.appendChild(e); setTimeout(function () { e.remove(); }, 2600);
  };
  var store = {
    get: function (k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 저장이 막힌 브라우저 */ } },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) { /* 저장이 막힌 브라우저 */ } }
  };

  // 접수 창 하나의 상태: 오늘이 접수 기간이면 0, 앞으로면 남은 날, 끝났으면 null
  function state(a, b) {
    if (today > b || (today === b && hour >= 18)) return null;
    if (today < a) return { n: gap(today, a), t: 'D-' + gap(today, a) };
    if (today === a && hour < 10) return { n: 0, t: '오늘 10시', o: 1 };
    var l = gap(today, b);
    return { n: 0, t: l === 0 ? '오늘 마감' : '접수 중', o: 1, l: l };
  }

  /* ---------- 귀로 듣는 모의고사: 공개 시각이 된 영상만 보이기 ---------- */
  $$('.vids').forEach(function (u) {
    var any = false;
    $$('li[data-from]', u).forEach(function (li) { var ok = Date.now() >= Date.parse(li.dataset.from); li.hidden = !ok; any = any || ok; });
    if (any) return;
    var s = u.closest('section'); if (!s) return;
    if (s.querySelector('table')) { u.hidden = true; return; }  /* 안내 화면: 공개하는 날 표는 남긴다 */
    s.hidden = true;
    $$('a[href="#' + s.id + '"]').forEach(function (x) { if (s.id) x.parentNode.hidden = true; });
  });

  /* ---------- 자격증 화면의 수험표 ---------- */
  var R = json('rounds');
  if (R) {
    var tk = $('[data-ticket]'), nx = null;
    for (var i = 0; i < R.r.length && !nx; i++) if (R.r[i][1] && state(R.r[i][1], R.r[i][2])) nx = R.r[i];
    if (tk) {
      var set = function (k, t) { var e = $('[data-k=' + k + ']', tk); if (e && t != null) e.textContent = t; };
      var st = $('.stamp', tk);
      if (nx) {
        var s = state(nx[1], nx[2]);
        set('reg', span(nx[1], nx[2])); set('round', nx[0]);
        set('exam', span(nx[3], nx[4])); set('pass', R.same ? '시험 본 날 바로' : md(nx[5]));
        st.hidden = false; st.textContent = s.t; st.classList.toggle('long', s.t.length > 5);
        var cal = $('[data-cal]');
        if (cal) {
          var u = function (d, h, m) { return d.replace(/-/g, '') + 'T' + h + m + '00'; };
          cal.href = 'https://calendar.google.com/calendar/render?action=TEMPLATE&ctz=Asia/Seoul&text=' +
            encodeURIComponent(R.name + ' 필기 접수 시작(' + nx[0] + ')') + '&dates=' + u(nx[1], '10', '00') + '/' + u(nx[1], '10', '30') +
            '&details=' + encodeURIComponent('큐넷에서 접수: https://www.q-net.or.kr\n마감: ' + md(nx[2]) + ' 18:00\n시험일정: ' + location.origin + location.pathname);
          cal.target = '_blank'; cal.rel = 'noopener';
        }
      } else {
        set('reg', '올해 필기 접수가 모두 끝났어요'); set('round', '다음 해 일정은 공단이 연말에 공고해요.');
        if (st) st.hidden = true;
        ['exam', 'pass'].forEach(function (k) { var e = $('[data-k=' + k + ']', tk); if (e) e.parentNode.hidden = true; });
        if ($('[data-cal]')) $('[data-cal]').hidden = true;
      }
      // 실기는 필기와 따로 도는 종목이 있어, 오늘 뒤에 열리는 첫 접수를 찾는다
      var pr = R.r.filter(function (x) { return x[6] && state(x[6], x[7]); })[0];
      if (pr) set('preg', span(pr[6], pr[7]));
      else $('[data-k=preg]', tk).parentNode.hidden = true;
    }
  }
  $$('tr[data-reg]').forEach(function (tr) {
    var d = tr.dataset.reg.split('/');
    if (today > (tr.dataset.end || d[1])) tr.classList.add('past');
    else if (today >= d[0] && today <= d[1]) tr.classList.add('now');
  });

  // 회차가 많은 표: 지난 회차는 접고, 앞으로 열리는 몇 회만 펼친다
  $$('table[data-roll]').forEach(function (t) {
    var rows = $$('tbody tr', t), n = +t.dataset.roll, left = rows.filter(function (r) { return !r.classList.contains('past'); });
    var show = left.length ? left.slice(0, n) : rows.slice(-n);
    rows.forEach(function (r) { r.classList.toggle('off', show.indexOf(r) < 0); });
    t.classList.add('set');
    var hid = rows.length - show.length;
    if (!hid) return;
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'btn sub more'; b.textContent = n < 99 ? rows.length + '회 모두 보기' : '지난 ' + hid + '회도 보기';
    b.addEventListener('click', function () { rows.forEach(function (r) { r.classList.remove('off'); }); b.remove(); });
    t.parentNode.insertBefore(b, n < 99 ? t.nextSibling : t);
  });

  /* ---------- 한 해 시험 달력의 오늘 줄 ---------- */
  $$('.year[data-y]').forEach(function (f) {
    var y = f.dataset.y, a = y + '-01-01', n = gap(a, (+y + 1) + '-01-01'), p = gap(a, today);
    if (p < 0 || p >= n) return;
    var t = $('.yr:not(.m) .t', f), e = document.createElement('div'), pc = p / n * 100;
    e.className = 'now' + (pc < 6 ? ' l' : pc > 94 ? ' e' : ''); e.dataset.t = '오늘';
    var place = function () { e.style.left = (t.offsetLeft + t.clientWidth * p / n) + 'px'; };
    f.appendChild(e); place(); addEventListener('resize', place);
  });

  /* ---------- 첫 화면: 곧 접수하는 시험 ---------- */
  var B = json('board');
  if (B) {
    var rows = [];
    B.forEach(function (g) {
      for (var k = 0, c = 0; k < g.w.length && c < 1; k++) {
        var s2 = state(g.w[k][1], g.w[k][2]);
        if (s2) { rows.push([g, g.w[k], s2]); c++; }
      }
    });
    rows.sort(function (x, y) { return x[1][1] < y[1][1] ? -1 : x[1][1] > y[1][1] ? 1 : 0; });
    B.forEach(function (g) {
      var li = document.getElementById(g.id);
      if (li) li.hidden = !rows.some(function (x) { return x[0] === g; });
    });
    if (!rows.length) $('#board-end').hidden = false;
    rows.forEach(function (x) {
      var li = document.getElementById(x[0].id);
      if (!li) return;
      $('.d', li).textContent = x[2].t; $('.w span', li).textContent = span(x[1][1], x[1][2]) + ' 접수';
      $('.w b', li).textContent = x[0].n + ' ' + x[1][0] + ' 필기';
      li.parentNode.appendChild(li);
    });
    $$('tr[data-g]').forEach(function (tr) {
      rows.forEach(function (x) {
        if (x[0].id === tr.dataset.g) $('[data-next]', tr).textContent = span(x[1][1], x[1][2]);
      });
    });
  }

  /* ---------- 자격증 찾기 ---------- */
  var inp = $('#find');
  if (inp) {
    var L = json('names'), out = $('#found'), cur = -1;
    var CH = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
    var norm = function (t) { return t.toLowerCase().replace(/[\s().·\-]/g, ''); };
    var hit = function (name, q) {
      outer: for (var i = 0; i + q.length <= name.length; i++) {
        for (var j = 0; j < q.length; j++) {
          var a = q[j], b = name.charCodeAt(i + j);
          if (a === name[i + j]) continue;
          if (CH.indexOf(a) >= 0 && b >= 0xAC00 && b <= 0xD7A3 && CH[Math.floor((b - 0xAC00) / 588)] === a) continue;
          continue outer;
        }
        return i + 1;
      }
      return 0;
    };
    var draw = function () {
      var q = norm(inp.value).replace(/(필기|실기|시험일정|시험|일정|기출문제|기출|문제|모의고사|cbt|요약|합격률|자격증|20\d\d)+$/g, '') || norm(inp.value);
      out.textContent = ''; cur = -1;
      if (!q) { out.hidden = true; inp.setAttribute('aria-expanded', 'false'); return; }
      var r = [];
      L.forEach(function (x, i) {
        var s = 0;
        [x[1]].concat(x[3]).forEach(function (n) { var h = hit(norm(n), q); if (h) s = s ? Math.min(s, h) : h; });
        if (s) r.push([s, i, x]);
      });
      r.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
      r.slice(0, 9).forEach(function (x) {
        var li = document.createElement('li'), a = document.createElement('a'), sm = document.createElement('small');
        a.href = '/' + x[2][0] + '/'; a.textContent = x[2][1]; sm.textContent = x[2][2]; a.appendChild(sm); li.appendChild(a); out.appendChild(li);
      });
      if (!r.length) {
        var e = document.createElement('li');
        e.className = 'small'; e.style.padding = '10px 12px';
        e.textContent = '이 누리집에는 아직 없는 자격증이에요. 짧게(예: 전기, 조리) 다시 찾아보세요.'; out.appendChild(e);
      }
      out.hidden = false; inp.setAttribute('aria-expanded', 'true');
    };
    inp.addEventListener('input', draw);
    inp.addEventListener('keydown', function (e) {
      var a = $$('a', out);
      if (e.key === 'Escape') { out.hidden = true; return; }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        if (!a.length) return;
        e.preventDefault(); cur = (cur + (e.key === 'ArrowDown' ? 1 : -1) + a.length) % a.length;
        a.forEach(function (x, i) { x.classList.toggle('on', i === cur); });
        a[cur].scrollIntoView({ block: 'nearest' });
      }
      if (e.key === 'Enter' && a.length) { e.preventDefault(); location.href = a[Math.max(cur, 0)].href; }
    });
    document.addEventListener('click', function (e) { if (!e.target.closest('.find')) out.hidden = true; });
  }

  /* ---------- 문제 ---------- */
  function mark(q, v) {
    var a = +q.dataset.a;
    q.classList.add('done'); q.classList.toggle('bad', v !== a);
    $$('label', q).forEach(function (l, i) {
      l.classList.toggle('ok', i === a); l.classList.toggle('miss', i === v && v !== a);
      $('input', l).disabled = true;
    });
    var d = $('.an', q); if (d) d.open = true;
  }
  function clear(q) {
    q.classList.remove('done', 'bad');
    $$('label', q).forEach(function (l) { l.classList.remove('ok', 'miss'); var i = $('input', l); i.disabled = false; i.checked = false; });
    var d = $('.an', q); if (d) d.open = false;
  }
  $$('[data-sample] .q').forEach(function (q) {
    q.addEventListener('change', function (e) { mark(q, +e.target.value); });
  });

  var C = $('[data-cbt]');
  if (C) {
    var qs = $$('.q', C), KEY = 'hana-cbt-' + C.dataset.cbt, MIN = +C.dataset.min, N = qs.length;
    var S = store.get(KEY) || { m: 'study', a: {}, t: 0, f: 0 };
    var grid = $('#grid'), timer = null;
    qs.forEach(function (q, i) {
      var a = document.createElement('a'); a.href = '#' + q.id; a.textContent = i + 1; a.setAttribute('aria-label', (i + 1) + '번'); grid.appendChild(a);
    });
    var dots = $$('a', grid);
    var save = function () { store.set(KEY, S); };
    var left = function () { return S.t ? Math.max(0, MIN * 60 - Math.floor((Date.now() - S.t) / 1000)) : MIN * 60; };
    var two = function (n) { return (n < 10 ? '0' : '') + n; };
    var paint = function () {
      var n = Object.keys(S.a).length, sec = left(), ex = S.m === 'exam';
      var c = S.p != null && S.f ? S.p + '점' : ex ? Math.floor(sec / 60) + ':' + two(sec % 60) : n + ' / ' + N;
      $$('[data-clock]').forEach(function (e) { e.textContent = c; });
      $$('[data-count]').forEach(function (e) { e.textContent = ex || S.f ? N + '문항 가운데 ' + n + '문항 풀었어요' : '문항을 풀었어요'; });
      $$('[data-finish]').forEach(function (e) { e.textContent = S.f ? '결과 보기' : '채점하기'; });
    };
    var dot = function (i) {
      var q = qs[i], v = S.a[i], d = dots[i];
      d.className = q.classList.contains('done') && v != null ? (v === +q.dataset.a ? 'ok' : 'no') : v != null ? 'on' : (S.f ? 'no' : '');
    };
    var finish = function (go) {
      S.f = S.f || Date.now(); save(); clearInterval(timer);
      var sub = {}, order = [], right = 0;
      qs.forEach(function (q, i) {
        var v = S.a[i] == null ? -1 : S.a[i], s = q.dataset.s, ok = v === +q.dataset.a;
        mark(q, v); dot(i);
        if (!sub[s]) { sub[s] = [0, 0]; order.push(s); }
        sub[s][1]++; if (ok) { sub[s][0]++; right++; }
      });
      var score = Math.round(right / N * 1000) / 10, cut = C.dataset.cut ? +C.dataset.cut : 0, low = [];
      var tb = $('#res-sub'); tb.textContent = '';
      order.forEach(function (s) {
        var p = Math.round(sub[s][0] / sub[s][1] * 1000) / 10, tr = document.createElement('tr');
        if (cut && p < cut) low.push(s);
        [s, sub[s][0] + '/' + sub[s][1] + '문항', p + '점' + (cut && p < cut ? ' (과락)' : '')].forEach(function (t, k) {
          var c = document.createElement(k ? 'td' : 'th'); if (k) c.className = 'n'; c.textContent = t; tr.appendChild(c);
        });
        tb.appendChild(tr);
      });
      var pass = score >= 60 && !low.length; S.p = score; save();
      $('#res-sc').textContent = score + '점';
      $('#res-msg').textContent = pass ? '합격선을 넘었어요. 틀린 문제만 한 번 더 보세요.' :
        low.length && score >= 60 ? '평균은 넘었지만 ' + low.join(', ') + ' 과목이 ' + cut + '점에 못 미쳐 과락이에요.' :
          '합격선까지 ' + Math.max(0, Math.ceil(N * 0.6) - right) + '문항 남았어요. 틀린 문제의 해설부터 읽어 보세요.';
      $('#res-ok').style.display = pass ? '' : 'none'; $('#res-no').style.display = pass ? 'none' : '';
      $('#result').hidden = false; paint();
      if (go) $('#result').scrollIntoView();
    };
    var mode = function (m) {
      S.m = m; C.classList.toggle('exam', m === 'exam');
      $$('[data-mode]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.mode === m); });
      clearInterval(timer);
      if (m === 'exam' && !S.f) {
        if (!S.t) S.t = Date.now();
        timer = setInterval(function () { paint(); if (!left()) { finish(true); toast('시험 시간이 끝나 채점했어요.'); } }, 1000);
      }
      paint();
    };
    var reset = function (m) {
      S = { m: m, a: {}, t: 0, f: 0 }; $('#result').hidden = true; C.classList.remove('only');
      qs.forEach(function (q, i) { clear(q); dot(i); }); mode(m); save();
    };
    qs.forEach(function (q, i) {
      q.addEventListener('change', function (e) {
        S.a[i] = +e.target.value;
        if (S.m === 'study') mark(q, S.a[i]);
        dot(i); save(); paint();
        if (S.m === 'study' && Object.keys(S.a).length === N) finish(false);
      });
    });
    $$('[data-mode]').forEach(function (b) { b.addEventListener('click', function () { if (b.dataset.mode !== S.m || S.f) reset(b.dataset.mode); }); });
    $$('[data-finish]').forEach(function (b) { b.addEventListener('click', function () { finish(true); }); });
    $('#again').addEventListener('click', function () { reset(S.m); C.scrollIntoView(); });
    $('#only').addEventListener('click', function (e) {
      var on = C.classList.toggle('only'); e.target.textContent = on ? '모든 문제 보기' : '틀린 문제만 보기';
    });
    // 이어 풀기
    Object.keys(S.a).forEach(function (i) {
      var q = qs[i]; if (!q) return;
      var r = $$('input', q)[S.a[i]]; if (r) r.checked = true;
      if (S.m === 'study') mark(q, S.a[i]);
      dot(+i);
    });
    mode(S.m); if (S.f) finish(false);
  }

  /* ---------- 공유, 인쇄 ---------- */
  $$('[data-share]').forEach(function (b) {
    b.addEventListener('click', function () {
      var u = location.origin + location.pathname;
      if (navigator.share) { navigator.share({ title: document.title, url: u }).catch(function () { /* 사용자가 닫음 */ }); return; }
      if (navigator.clipboard) navigator.clipboard.writeText(u).then(function () { toast('주소를 복사했어요.'); }, function () { toast('주소창의 주소를 복사해 주세요.'); });
    });
  });
  $$('[data-print]').forEach(function (b) {
    b.addEventListener('click', function () {
      var d = $$('#summary details'), o = d.map(function (x) { return x.open; });
      d.forEach(function (x) { x.open = true; }); document.body.classList.add('print-sum');
      print();
      document.body.classList.remove('print-sum'); d.forEach(function (x, i) { x.open = o[i]; });
    });
  });

  /* ---------- 계산기 ---------- */
  var V = $('#valid');
  if (V) {
    var P = json('plan'), sel = $('#v-round'), day = $('#v-date'), res = $('#v-out');
    var add2 = function (d) { var x = new Date(ms(d)); x.setUTCFullYear(x.getUTCFullYear() + 2); return new Date(x - DAY).toISOString().slice(0, 10); };
    var calc = function () {
      var d = day.value; if (!d) return;
      var end = add2(d), n = gap(today, end), g = sel.selectedOptions[0] ? sel.selectedOptions[0].dataset.g : '';
      res.textContent = md(end, 1) + '까지예요.';
      var s = document.createElement('small'), t = n < 0 ? '이미 지났어요. 필기부터 다시 봐야 해요.' : '오늘부터 ' + n + '일 남았어요.';
      if (n >= 0 && P[g]) {
        var o = P[g].filter(function (r) { return r[1] >= today && r[1] <= end; });
        t += o.length ? ' 그 안에 접수할 수 있는 2027년 실기: ' + o.slice(0, 6).map(function (r) { return r[0] + ' ' + span(r[1], r[2]); }).join(', ') + (o.length > 6 ? ' 등 ' + o.length + '번' : '') + '.' : ' 2027년에 남은 실기 접수는 없어요.';
      }
      s.textContent = t; res.appendChild(s);
    };
    sel.addEventListener('change', function () { if (sel.value) day.value = sel.value; calc(); });
    day.addEventListener('change', function () { calc(); });
  }
  var K = $('#score');
  if (K) {
    var typ = $('#s-type'), box = $('#s-in'), so = $('#s-out');
    var score = function () {
      var t = typ.selectedOptions[0], ns = $$('input', box), sum = 0, bad = [];
      ns.forEach(function (n) {
        var v = Math.max(0, Math.min(+n.max, Math.floor(+n.value || 0))); sum += v;
        if (t.dataset.cut && v < 8) bad.push(n.dataset.n);
      });
      var tot = ns.reduce(function (a, n) { return a + +n.max; }, 0), p = Math.round(sum / tot * 1000) / 10;
      so.textContent = (t.dataset.cut ? '평균 ' : '') + p + '점, ' + (p >= 60 && !bad.length ? '합격이에요.' : '아직 합격이 아니에요.');
      var s = document.createElement('small'), need = Math.ceil(tot * 0.6) - sum;
      s.textContent = (need > 0 ? '평균 60점까지 ' + need + '문항이 모자라요. ' : '') + (bad.length ? bad.join(', ') + '은 8문항(40점)에 못 미쳐 과락이에요.' : '');
      so.appendChild(s);
    };
    var build = function () {
      var t = typ.selectedOptions[0], n = +t.dataset.n, m = +t.dataset.m; box.textContent = '';
      for (var i = 1; i <= n; i++) {
        var d = document.createElement('div'), l = document.createElement('label'), x = document.createElement('input');
        d.className = 'line'; x.type = 'number'; x.min = 0; x.max = m; x.inputMode = 'numeric'; x.id = 's' + i; x.dataset.n = i + '과목'; x.value = Math.round(m * 0.6);
        l.htmlFor = 's' + i; l.textContent = (n > 1 ? i + '과목' : '맞힌 문항') + '(' + m + '문항 중)'; d.appendChild(l); d.appendChild(x); box.appendChild(d);
        x.addEventListener('input', score);
      }
      score();
    };
    typ.addEventListener('change', build); build();
  }
  /* 합격률 표 줄 세우기 */
  $$('[data-sort]').forEach(function (b) {
    b.addEventListener('click', function () {
      var t = document.getElementById(b.dataset.t), k = +b.dataset.sort, up = b.dataset.up === '1';
      var r = $$('tbody tr', t);
      r.sort(function (x, y) {
        var a = parseFloat(x.children[k].dataset.v), c = parseFloat(y.children[k].dataset.v);
        if (isNaN(a)) return 1; if (isNaN(c)) return -1;
        return up ? a - c : c - a;
      }).forEach(function (x) { t.tBodies[0].appendChild(x); });
      $$('[data-t="' + b.dataset.t + '"]').forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
    });
  });
})();
