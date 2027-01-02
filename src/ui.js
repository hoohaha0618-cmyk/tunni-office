/* ============================================================
   TUNNI OFFICE — UI layer
   ============================================================ */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var sheetRoot = $('sheetRoot'), sheet = $('sheet'), shBody = $('shBody'), shFoot = $('shFoot');
  var shTitle = $('shTitle'), shSub = $('shSub'), shKicker = $('shKicker');
  var S = TVS.S;
  var sheetView = null;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  /* 시트 헤더 부제·기준줄은 첫 구간만 짧게 쓰고, 자세한 문장은 본문 카드로 내린다 */
  function briefFirst(s) {
    s = String(s || '');
    var i = s.indexOf(' · ');
    return i > 0 ? s.slice(0, i) : s;
  }
  function briefParts(s) {
    return String(s || '').split(/\s+\/\s+/).map(function (x) { return x.trim(); }).filter(Boolean);
  }
  function briefCardHtml(icon, title, asOf, tag) {
    var parts = briefParts(tag);
    var meta = String(asOf || '');
    return '<div class="briefNote">' +
      '<div class="bh">' + icon + ' ' + esc(title) + '<span class="sp"></span><span class="x">' + esc(briefFirst(meta)) + '</span></div>' +
      (meta ? '<div class="meta">' + esc(meta) + '</div>' : '') +
      (parts.length > 1 ? '<ul>' + parts.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>' : '') +
      '</div>';
  }
  function money(n) { return TVS.money(n); }
  function vTone(badge) {
    return badge === '적극 저평가' ? 'v1' : badge === '저평가' ? 'v2' : badge === '적정' ? 'v3' : badge === '고평가' ? 'v4' : 'v5';
  }
  function pctIn(v, lo, hi) { return Math.max(0, Math.min(100, (v - lo) / (hi - lo) * 100)); }
  var toastT = null;
  function toast(msg, icon) {
    var t = $('toast');
    $('toastTxt').innerHTML = msg;
    t.querySelector('.i').textContent = icon || '✅';
    t.classList.add('on');
    clearTimeout(toastT);
    toastT = setTimeout(function () { t.classList.remove('on'); }, 3400);
  }
  if (window.TVV) TVV.setNotify(toast);
  var actx = null;
  function sfx(kind) {    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      var o = actx.createOscillator(), g = actx.createGain();
      o.connect(g); g.connect(actx.destination);
      o.frequency.value = kind === 'ok' ? 640 : kind === 'no' ? 240 : 480;
      o.type = 'sine';
      g.gain.setValueAtTime(0.0001, actx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.04, actx.currentTime + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + 0.16);
      o.start(); o.stop(actx.currentTime + 0.18);
    } catch (e) { }
  }

  /* ---------------- sheet ---------------- */
  function show(o) {
    sheetView = o.view || null;
    sheet.className = o.cls || '';
    shKicker.textContent = o.kicker || 'TUNNI OFFICE';
    shTitle.innerHTML = o.title || '';
    shSub.innerHTML = o.sub || '';
    shSub.title = o.sub ? String(o.sub).replace(/<[^>]*>/g, '') : '';
    shSub.style.display = o.sub ? '' : 'none';
    shBody.className = 'sh-body' + (o.bodyClass ? ' ' + o.bodyClass : '');
    shBody.innerHTML = o.body || '';
    shBody.scrollTop = 0;
    if (window.TVV) TVV.attach(shBody);   /* 모든 지시·메모 입력창에 🎤 부착 */
    if (o.foot) { shFoot.style.display = 'flex'; shFoot.innerHTML = o.foot; }
    else { shFoot.style.display = 'none'; shFoot.innerHTML = ''; }
    if (typeof syncSheetViewport === 'function') syncSheetViewport();
    sheetRoot.classList.add('on');
    document.body.style.overflow = 'hidden';
    if (o.after) setTimeout(o.after, 20);
  }
  function close() {
    if (window.TVV) TVV.stopAll();
    sheetRoot.classList.remove('on');
    sheet.className = '';
    sheetView = null;
    renderSide();
    if (window.TVE && TVE.refresh) TVE.refresh();
  }
  $('shClose').onclick = close;
  $('scrim').onclick = close;
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });

  /* ---------------- side panel ---------------- */
  /* ---------------- side panel ---------------- */
  function statusPill(st) {
    var cls = st === 'approved' ? 'appr' : st === 'hold' ? 'hold' : st === 'revise' ? 'rev' : 'pend';
    return '<span class="st ' + cls + '">' + TVS.statusKo(st) + '</span>';
  }
  /* 하단 퀵카드 가로 스크롤 상태 — 오른쪽에 더 있을 때만 '›' 안내를 보인다 */
  function updateQuickScroll() {
    var q = $('mQuick'), more = $('mQuickMore');
    if (!q) return;
    var max = q.scrollWidth - q.clientWidth;
    var showMore = max > 12 && q.scrollLeft < max - 6;
    if (more) {
      more.classList.toggle('on', showMore);
      more.setAttribute('aria-hidden', showMore ? 'false' : 'true');
    }
    q.classList.toggle('at-start', q.scrollLeft <= 2);
    q.classList.toggle('at-end', q.scrollLeft >= max - 2);
  }
  function nudgeQuick() {
    var q = $('mQuick');
    if (!q) return;
    var step = Math.max(170, Math.min(270, Math.round(q.clientWidth * 0.62)));
    if (q.scrollBy) q.scrollBy({ left: step, behavior: 'smooth' });
    else q.scrollLeft += step;
  }
  function renderSide() {
    var pend = TVS.pendingCount(), appr = TVS.approvedCount();
    $('vcPending').innerHTML = pend + '<small>건</small>';
    $('vcApproved').innerHTML = appr + '<small>건</small>';
    var prog = Math.round(appr / 5 * 100);
    $('vcProg').style.width = prog + '%';
    $('vcProgTxt').textContent = prog + '%';
    $('vcBriefDate').textContent = (TVS.today().getMonth() + 1) + '/' + TVS.today().getDate();
    $('topCnt').textContent = pend;
    $('topCnt').style.display = pend ? '' : 'none';
    $('mlbCount').textContent = pend;
    if ($('quickHint')) $('quickHint').textContent = pend ? '결재 ' + pend + '건 대기' : '오늘 결재 완료';

    var b = TVS.briefing();
    $('briefList').innerHTML = b.map(function (x) {
      var chg = x.up == null ? '' : '<span class="chg" style="color:' + (x.up ? '#2C7A4F' : '#BF5340') + '">' + esc(x.note || '') + '</span>';
      return '<div class="briefRow" data-desk="' + x.id + '"><div class="em">' + x.emoji + '</div>' +
        '<div class="tx"><div class="a">' + x.name + ' ' + chg + '</div><div class="b">' + esc(x.headline) + '</div></div>' +
        statusPill(x.approval.status) + '</div>';
    }).join('');
    $('briefList').querySelectorAll('[data-desk]').forEach(function (el) {
      el.onclick = function () { openRoom(el.getAttribute('data-desk')); };
    });

    $('roster').innerHTML = STAFF.map(function (st) {
      return '<div class="staffTile" data-staff="' + st.id + '">' +
        '<img src="' + PORTRAITS[st.photo] + '" alt="' + esc(st.name) + '">' +
        '<div class="n">' + st.name + '</div><div class="r">' + (st.short || st.role) + '</div></div>';
    }).join('');
    $('roster').querySelectorAll('[data-staff]').forEach(function (el) {
      el.onclick = function () { openStaff(el.getAttribute('data-staff')); };
    });

    var badge = $('approveBadge');
    if (pend > 0) {
      badge.classList.add('on');
      $('abCnt').textContent = pend + '건';
      var btx = badge.querySelector('.tx'); if (btx) btx.textContent = '오늘의 결재 대기';
    } else badge.classList.remove('on');

    if ($('mQuick')) {
      var qPrev = $('mQuick').scrollLeft;
      $('mQuick').innerHTML =
        '<button class="mqCard rec" data-q="approve"><span class="e">🗂️</span><span>결재함<span class="s">' + (pend ? pend + '건 대기' : '완료') + '</span></span></button>' +
        '<button class="mqCard" data-q="stock"><span class="e">📈</span><span>주식 본부<span class="s">3인 토론</span></span></button>' +
        '<button class="mqCard" data-q="etf"><span class="e">💰</span><span>ETF 본부<span class="s">월배당 시뮬</span></span></button>' +
        '<button class="mqCard" data-q="re"><span class="e">🏢</span><span>부동산 본부<span class="s">저평가·4단계</span></span></button>' +
        '<button class="mqCard" data-q="bond"><span class="e">🏦</span><span>채권·외환<span class="s">금리·환율</span></span></button>' +
        '<button class="mqCard" data-q="cmdty"><span class="e">🪙</span><span>원자재<span class="s">금·은·구리·WTI</span></span></button>' +
        '<button class="mqCard" data-q="sim"><span class="e">📊</span><span>모의투자<span class="s">시뮬레이터</span></span></button>' +
        '<button class="mqCard" data-q="atrium"><span class="e">📊</span><span>트레이딩 플로어<span class="s">크로스 토의</span></span></button>' +
        '<button class="mqCard" data-q="lounge"><span class="e">☕</span><span>라운지 · 쉼터<span class="s">13인 휴식 현황</span></span></button>';
      $('mQuick').querySelectorAll('[data-q]').forEach(function (el) {
        el.onclick = function () {
          var q = el.getAttribute('data-q');
          if (q === 'approve') openCEO();
          else if (q === 'sim') openSim();
          else if (q === 'atrium') openRoom('atrium');
          else openRoom(q);
        };
      });
      if (qPrev > 0) $('mQuick').scrollLeft = qPrev;
      updateQuickScroll();
      setTimeout(updateQuickScroll, 0);
    }
    renderDirectorNote();
  }

  function renderDirectorNote() {
    var box = $('directorNote');
    var b = TVS.briefing();
    var pend = TVS.pendingCount();
    if (!box) return;
    $('dnBody').innerHTML = pend
      ? '대표님, 오늘 <b>' + pend + '건</b>의 결재가 남았습니다.<br>' + esc(b[0].headline)
      : '오늘 ' + b.length + '건 결재를 모두 마쳤습니다. 다섯 본부가 승인 내용대로 실행 중입니다.';
    $('dnFoot').innerHTML = '💼 원이 의장 · ' + TVS.dateLabel();
    box.classList.remove('hidden');
  }
  $('dnClose').onclick = function () { $('directorNote').classList.add('hidden'); };
  /* ---------------- room router ---------------- */
  function openRoom(id) {
    if (id === 'ceo') return openCEO();
    if (id === 'stock') return openStock();
    if (id === 'etf') return openETF();
    if (id === 're') return openRE();
    if (id === 'bond') return openBond();
    if (id === 'cmdty') return openCommodity();
    if (id === 'atrium') return openAtrium();
    if (id === 'lounge') return openLounge();
    openCEO();
  }

  /* ============================================================
     📈 주식 본부
     ============================================================ */
  function stanceOf(md, id) {
    var v = md.debate.verdict;
    if (v.pro === id) return ['pro', '찬성'];
    if (v.con === id) return ['con', '반대'];
    return ['mid', '중립'];
  }
  function openStock() {
    var md = TVS.marketDay();
    var ap = TVS.approvalOf('stock');
    var people = ['buffett', 'munger', 'wood'].map(function (id) {
      for (var i = 0; i < STAFF.length; i++) if (STAFF[i].id === id) return STAFF[i];
    });
    var body =
      '<div class="placeHero"><div class="em">📈</div><div class="tx">' +
      '<div class="k">STOCK INVESTMENT DESK · 3 PERSONAS</div>' +
      '<div class="a">주식 본부 <em>가치 · 리스크 · 성장의 3인 토론</em></div>' +
      '<div class="b">' + people.map(function (p) { return p.name; }).join(' · ') + ' — 오늘의 주제: <b>' + esc(md.debate.topic) + '</b></div>' +
      '</div></div>' +
      briefCardHtml('📝', '오늘의 마감 브리핑', md.asOfLabel || TVS.dateLabel(), md.tag) +
      '<div class="miniH">📊 오늘의 지수<span class="sp"></span><span class="x">' + esc(briefFirst(md.asOfLabel) || TVS.dateLabel()) + '</span></div>' +
      '<div class="idxGrid">' + md.indices.map(function (x) {
        return '<div class="idx"><div class="k">' + x.k + '</div><div class="v">' + x.v + '</div>' +
          '<div class="c ' + (x.up ? 'up' : 'down') + '">' + x.chg + '</div><div class="n">' + esc(x.note) + '</div></div>';
      }).join('') + '</div>' +
      (function () {
        var fg = TVS.fearGreed();
        var segs = [[25, '#FF5F5F'], [20, '#FFA33C'], [10, '#F2C877'], [20, '#5BD98C'], [25, '#2FCF8B']];
        return '<div class="miniH">😱 CNN 공포·탐욕 지수<span class="sp"></span><span class="x">' + esc(fg.updatedAt || fg.source) + '</span></div>' +
          '<div class="fgCard">' +
          '<div class="s" style="color:' + fg.tone.color + '">' + fg.shown + '</div>' +
          '<div class="m">' +
          '<div class="lb" style="color:' + fg.tone.color + '">' + esc(fg.ratingKo) +
          '<span>' + esc(String(fg.label).toUpperCase()) + '</span></div>' +
          '<div class="sub">전일 ' + (fg.previousClose == null ? '—' : Math.round(fg.previousClose)) +
          ' · 1주 전 ' + (fg.weekAgo == null ? '—' : Math.round(fg.weekAgo)) +
          ' · 1개월 전 ' + (fg.monthAgo == null ? '—' : Math.round(fg.monthAgo)) +
          ' · ' + esc(fg.asOf || '') + '</div>' +
          '<div class="fgGauge">' + segs.map(function (s) {
            return '<i style="flex:0 0 ' + s[0] + '%;background:' + s[1] + '"></i>';
          }).join('') + '<span class="pin" style="left:' + fg.score + '%"></span></div>' +
          '</div></div>';
      })() +
      '<div class="miniH">📐 업종별 등락<span class="sp"></span><span class="x">' + esc(md.flowsLabel || '업종 · 최근 마감') + '</span></div>' +
      md.flows.map(function (f) {
        return '<div class="flowRow"><div class="nm">' + f.s + '</div><div class="tr"><div class="fl' + (f.up ? '' : ' down') + '" style="width:' + f.pct + '%"></div></div>' +
          '<div class="am' + (f.up ? '' : ' down') + '">' + f.amt + '</div></div>' +
          '<div style="font-size:9px;color:#7C8B85;margin:-3px 0 7px 105px">' + esc(f.msg) + '</div>';
      }).join('') +
      '<div class="miniH">🔎 주도 종목 · 현재가<span class="sp"></span><span class="x">국내 12/30 종가(15:30·1/2 주말 휴장) · 미국 12/31 마감 · 도쿄 12/30 대납 닛케이 61,060.46 +0.50% · 1/2 16:03 비트코인 63,776,000원 −0.97% · 1/2 오후 미·이스라엘 이란 대규모 공습 재개·이란 걸프 미군기지 보복·IRGC 유조선 접안 금지(22:30 KST 발효) · 1/1 12월 수출 1,413억 달러 +103.3% · 삼성전자 176,100 −2.76%·SK하이닉스 1,124,000 −2.85% · 코스피 5,177.80 −1.16%·코스닥 779.11 +2.27% · 뉴욕 다우 49,520.78 −0.88%·나스닥 24,493.17 −0.96%</span></div>' +
      '<table class="stkTable"><tr><th>종목</th><th>시장</th><th>현재가</th><th>등락</th></tr>' +
      md.stocks.map(function (s) {
        return '<tr><td><b>' + s.name + '</b><br><span class="cd">' + s.code + ' · ' + s.tag + '</span></td>' +
          '<td><span class="tag">' + s.mkt + '</span></td>' +
          '<td class="' + (s.up ? 'up' : 'down') + '">' + s.amt + '</td>' +
          '<td class="' + (s.up ? 'up' : 'down') + '">' + s.chg + '</td></tr>';
      }).join('') + '</table>' +
      '<div class="miniH">🔥 3인 찬반 토론<span class="sp"></span><span class="x">' + esc(md.debate.topic) + '</span></div>' +
      '<div class="debate">' + md.debate.lines.map(function (ln) {
        var st = null;
        for (var i = 0; i < STAFF.length; i++) if (STAFF[i].id === ln[0]) st = STAFF[i];
        var sp = stanceOf(md, ln[0]);
        return '<div class="row"><img src="' + PORTRAITS[st.photo] + '" alt="">' +
          '<div class="tx"><div class="hd"><span class="nm">' + st.name + '</span><span class="st ' + sp[0] + '">' + sp[1] + '</span></div>' +
          '<div class="e">' + esc(ln[1]) + '</div></div></div>';
      }).join('') + '</div>' +
      '<div class="miniH">🧾 토론 결론<span class="sp"></span><span class="x">의장 없이 3인 합의</span></div>' +
      '<div class="reportCard"><div class="h">DEBATE SUMMARY</div><div class="b">' + esc(md.debate.summary) + '</div></div>' +
      '<div id="reportBlock"><div class="miniH">📨 대표님 일일 보고서<span class="sp"></span><span class="x">16:30 상신</span></div>' +
      '<div class="reportCard"><div class="h">DAILY REPORT · ' + TVS.dateLabel() + '</div>' +
      '<div class="b">' + esc(md.report.headline) + '</div>' +
      '<div style="font-size:11.2px;line-height:1.6;color:#41504A;margin-top:7px">' + esc(md.report.summary) + '</div>' +
      '<ul>' + md.report.insights.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
      '<div class="actionBox">🎯 <b>오늘의 액션</b> · ' + esc(md.report.action) + '</div>' +
      '<div class="riskBox"><b>⚠️ 리스크</b><br>' + md.report.risks.map(esc).join('<br>') + '</div></div></div>' +
      approvalBlock('stock', ap);

    show({
      view: 'stock', cls: 'wide', kicker: 'STOCK DESK · DAILY REPORT',
      title: '📈 주식 본부 · 오늘의 시장 보고',
      sub: esc(briefFirst(md.asOfLabel) || TVS.dateLabel()) + ' · 뉴욕 마감·한국 장 마감 시세 · 3인 토론 → 대표 결재',
      body: body,
      foot: '<button class="btn green" style="flex:1" data-go="approve">🗂️ 결재함에서 5건 한 번에 보기</button>' +
        '<button class="btn ghost" data-go="atrium">📊 트레이딩 플로어</button>',
      after: function () { bindApproval('stock'); bindFoot(); }
    });
  }

  function planChips(desk, cur) {
    var l = TVS.planList(desk);
    var info = cur ? TVS.planInfo(desk, cur) : null;
    return '<div class="planChips">' + l.map(function (p) {
      return '<button class="pchip' + (cur === p.id ? ' on' : '') + '" data-pick="' + p.id + '">' +
        (p.rec ? '<span class="rec">의장 추천</span>' : '') +
        '<span class="id">' + p.id + '안</span><span class="nm">' + esc(p.name) + '</span></button>';
    }).join('') + '</div>' +
      '<div class="planWho" data-plan-who>' + esc(info ? (info.who + ' · ' + info.line) : '아래 A·B·C안 중 하나를 선택해 주세요') + '</div>';
  }
  function bindPlanChips(desk, afterPick, root) {
    var box = root || shBody;
    box.querySelectorAll('[data-pick]').forEach(function (el) {
      el.onclick = function () {
        TVS.setDeskPlan(desk, el.getAttribute('data-pick'));
        if (afterPick) afterPick(); else refreshPlanUI(desk);
      };
    });
  }
  function refreshPlanUI(desk) {
    var plan = TVS.planOf(desk);
    var info = plan ? TVS.planInfo(desk, plan) : null;
    shBody.querySelectorAll('[data-pick]').forEach(function (x) {
      x.classList.toggle('on', x.getAttribute('data-pick') === plan);
    });
    shBody.querySelectorAll('[data-plan-who]').forEach(function (w) {
      w.textContent = info ? (info.who + ' · ' + info.line) : '아래 A·B·C안 중 하나를 선택해 주세요';
    });
    shBody.querySelectorAll('[data-plan-status]').forEach(function (st) {
      if (plan) { st.className = 'statusLine pend'; st.innerHTML = '⏳ 제안 ' + plan + '안 결재 대기 — 아래 버튼으로 승인'; }
    });
    shBody.querySelectorAll('[data-approve-main]').forEach(function (b) {
      b.disabled = !plan; b.innerHTML = plan ? '💼 ' + plan + '안 대표 승인' : '안을 먼저 선택해 주세요';
    });
    renderSide();
  }
  function approvalBlock(id, ap) {
    var label = TVS.DESK_META[id].short;
    var plan = ap.plan || TVS.planOf(id);
    var info = plan ? TVS.planInfo(id, plan) : null;
    var cls = ap.status === 'approved' ? 'appr' : ap.status === 'hold' ? 'hold' : ap.status === 'revise' ? 'rev' : 'pend';
    var txt;
    if (ap.status === 'approved') txt = '✅ 승인 완료' + (info ? ' · ' + plan + '안 · ' + info.name : '');
    else if (ap.status === 'hold') txt = '⏸ 보류' + (info ? ' · ' + plan + '안' : '');
    else if (ap.status === 'revise') txt = '✏️ 수정 요청' + (info ? ' · ' + plan + '안' : '');
    else txt = plan ? '⏳ 제안 ' + plan + '안 결재 대기 — 아래 버튼으로 승인' : '👆 A·B·C안 중 하나를 선택해 주세요';
    var h = '<div class="miniH">🗂️ 대표 결재<span class="sp"></span><span class="x">' + esc(label) + '</span></div>';
    h += planChips(id, plan);
    h += '<div class="statusLine ' + cls + '" data-plan-status>' + txt +
      (ap.memo ? ' <span class="m">· “' + esc(ap.memo) + '”</span>' : '') + '</div>';
    var ph = { stock: '대표 지시·메모 (선택) — 예: 손절선 -8% 유지, 내일 다시 보고', etf: '대표 지시·메모 (선택) — 예: C안 중심, A안 30% 병행', re: '대표 지시·메모 (선택) — 예: 범계 1순위 유지, 주말 임장', bond: '대표 지시·메모 (선택) — 예: 달러 단기채 40% 유지, 엔은 3분할', cmdty: '대표 지시·메모 (선택) — 예: 금 2차 20%만, 은은 43달러 이하' }[id] || '대표 지시·메모 (선택)';
    h += '<textarea class="memoIn" id="apMemo" placeholder="' + ph + '"></textarea>';
    h += '<div class="apprBar">' +
      '<button class="btn green" style="flex:1" data-ap="approved" data-approve-main' + (plan ? '' : ' disabled') + '>' +
      (plan ? '💼 ' + plan + '안 대표 승인' : '안을 먼저 선택해 주세요') + '</button>' +
      '<button class="btn ghost" data-ap="hold">⏸ 보류</button>' +
      '<button class="btn ghost" data-ap="revise">✏️ 수정 요청</button></div>';
    return h;
  }
  function bindApproval(id) {
    bindPlanChips(id);
    shBody.querySelectorAll('[data-ap]').forEach(function (el) {
      el.onclick = function () {
        var st = el.getAttribute('data-ap');
        var memo = ($('apMemo') && $('apMemo').value || '').trim();
        var plan = TVS.planOf(id);
        if (st === 'approved' && !plan) { toast('A·B·C안 중 하나를 먼저 선택해 주세요', '🗂️'); return; }
        TVS.setApproval(id, st, memo, plan);
        renderSide();
        sfx(st === 'approved' ? 'ok' : 'no');
        toast(TVS.DESK_META[id].name + ' 보고' + (plan ? ' <b>' + plan + '안</b>' : '') + '을 <b>' + TVS.statusKo(st) + '</b> 처리했습니다', st === 'approved' ? '✅' : '🗂️');
        if (id === 'stock') openStock();
        else if (id === 'etf') openETF();
        else if (id === 'bond') openBond();
        else if (id === 'cmdty') openCommodity();
        else openRE();
      };
    });
  }
  function bindFoot() {
    shFoot.querySelectorAll('[data-go]').forEach(function (el) {
      el.onclick = function () {
        var g = el.getAttribute('data-go');
        if (g === 'approve') openCEO();
        else if (g === 'atrium') openRoom('atrium');
        else if (g === 'etf') openETF();
        else if (g === 're') openRE();
        else if (g === 'bond') openBond();
        else if (g === 'cmdty') openCommodity();
        else if (g === 'stock') openStock();
        else if (g === 'lounge') openLounge();
        else if (g === 'etf-plan') { var t = $('planApprove'); if (t) t.scrollIntoView({ behavior: 'smooth' }); }
      };
    });
  }

  /* ============================================================
     💰 고배당 ETF 본부
     ============================================================ */
  function openETF() {
    var e = TVS.etfState();
    var tier = TVS.tierById(e.tier);
    var ap = TVS.approvalOf('etf');
    var sim = TVS.etfSim();
    var body =
      '<div class="placeHero"><div class="em">💰</div><div class="tx">' +
      '<div class="k">DIVIDEND ETF DESK · CHAIR + 2 SPECIALISTS</div>' +
      '<div class="a">고배당 ETF 본부 <em>초급 → 중급 → 상급 · 10년 현금흐름 설계</em></div>' +
      '<div class="b">원이 의장 · 레이 · 리브 — “10년 안에 직접 투자해 월배당으로 받는 구조”를 단계별로 설계합니다.</div>' +
      '</div></div>' +
      '<div class="tierTabs">' + ETF_TIERS.map(function (t) {
        return '<button class="tierTab' + (t.id === e.tier ? ' on' : '') + '" data-tier="' + t.id + '">' +
          '<div class="n">STEP ' + t.n + ' · ' + t.name + '</div><div class="t">' + esc(t.title) + '</div>' +
          '<div class="y">목표 배당률 ' + t.yield + '%</div></button>';
      }).join('') + '</div>' +
      '<div class="tierBody" id="tierBody">' + tierBodyHtml(tier) + '</div>' +
      '<div class="miniH">🧮 투자금 · 목표 월배당 시뮬레이터<span class="sp"></span><span class="x">세후 기준</span></div>' +
      '<div class="simGrid">' +
      '<div class="simField"><div class="l">투자 원금</div><div class="row"><input id="simP" type="number" min="500" max="200000" step="500" value="' + e.principal + '"><span class="u">만원</span></div></div>' +
      '<div class="simField"><div class="l">목표 월배당</div><div class="row"><input id="simT" type="number" min="10" max="2000" step="10" value="' + e.target + '"><span class="u">만원</span></div></div>' +
      '</div>' +
      '<div id="simOut">' + simOutHtml(sim) + '</div>' +
      '<div style="font-size:9.6px;color:var(--muted);margin-top:6px">* ' + tier.name + ' 단계 세전 ' + tier.yield + '% · 세후 ' + sim.netRate + '% 기준. 배당소득세 15.4% 또는 연금 과세이연을 반영한 단순 계산입니다.</div>' +
      '<div class="miniH">📑 의장 제안 포트폴리오<span class="sp"></span><span class="x">3안 중 1안 · 대표 결재</span></div>' +
      '<div class="planGrid">' + ETF_PROPOSALS.map(function (p) {
        var m = Math.round(e.principal * p.net / 100 / 12);
        return '<button class="planCard' + (TVS.planOf('etf') === p.id ? ' on' : '') + '" data-plan="' + p.id + '">' +
          '<div class="hd"><span class="e">' + p.emoji + '</span><span class="id">' + p.id + '안</span>' + (p.id === 'C' ? '<span class="recTag">의장 추천</span>' : '') + '</div>' +
          '<div class="nm">' + esc(p.name) + '</div><div class="d">' + esc(p.desc) + '</div>' +
          '<div class="w">' + p.weights.map(function (w) { return '<span>' + w[0] + ' ' + w[1] + '</span>'; }).join('') + '</div>' +
          '<div class="y">세후 ' + p.net + '% · 월 약 ' + m + '만 원</div><div class="c">⚠ ' + esc(p.caution) + '</div></button>';
      }).join('') + '</div>' +
      '<div class="chairSay"><img src="' + PORTRAITS['e_chair'] + '" alt="">' +
      '<div><div class="a">원이 의장 · 제안 요지</div><div class="b">10년 뒤 월 150만 원이 목표라면 <b>C안</b>이 세후 기준 가장 빠릅니다. 다만 55세 전 인출 제약이 있어, 여유 자금의 30%는 A안으로 병행하는 것을 권합니다. 결재해 주시면 다음 분기 적립 계획까지 만들어 올리겠습니다.</div></div></div>' +
      '<div id="planApprove" style="margin-top:10px">' + approvalBlock('etf', ap) + '</div>' +
      '<div class="apprBar" style="margin-top:8px"><button class="btn ghost" style="flex:1" data-go2="stock">📈 주식 본부</button></div>';

    show({
      view: 'etf', cls: 'wide', kicker: 'DIVIDEND ETF DESK · 3-STEP CONSULTING',
      title: '💰 고배당 ETF 본부 · 월배당 설계',
      sub: TVS.dateLabel() + ' · ' + tier.name + ' 단계 진행 중 · 의장 제안 → 대표 결재',
      body: body,
      foot: '<button class="btn green" style="flex:1" data-go="approve">🗂️ 결재함</button>' +
        '<button class="btn ghost" data-go="re">🏢 부동산 본부</button>',
      after: function () {
        bindTierTabs();
        bindSim();
        bindPlan();
        bindApproval('etf');
        bindFoot();
      }
    });
  }
  function approvalBlockMemoOnly(id, ap) {
    return '<div class="miniH">🗂️ 본부 보고 처리<span class="sp"></span><span class="x">' + TVS.DESK_META[id].short + '</span></div>' +
      '<div class="statusLine ' + (ap.status === 'approved' ? 'appr' : ap.status === 'hold' ? 'hold' : ap.status === 'revise' ? 'rev' : 'pend') + '">' +
      (ap.status === 'approved' ? '✅ 승인 완료' : ap.status === 'hold' ? '⏸ 보류' : ap.status === 'revise' ? '✏️ 수정 요청' : '⏳ 결재 대기') +
      (ap.memo ? ' <span class="m">· “' + esc(ap.memo) + '”</span>' : '') + '</div>' +
      '<textarea class="memoIn" id="apMemo" placeholder="대표 지시·메모 (선택)"></textarea>' +
      '<div class="apprBar"><button class="btn ghost" style="flex:1" data-ap="hold">⏸ 보류</button>' +
      '<button class="btn ghost" data-ap="revise">✏️ 수정 요청</button></div>';
  }
  function tierBodyHtml(t) {
    return '<div class="reportCard" style="background:linear-gradient(140deg,#F1F8F2,#FBFDFA);border-color:rgba(47,107,74,.2)">' +
      '<div class="h" style="color:#2F6B4A">STEP ' + t.n + ' · ' + t.name + ' — ' + esc(t.title) + '</div>' +
      '<div class="b" style="color:#26332C">' + esc(t.goal) + '</div></div>' +
      '<div class="steps" style="margin-top:9px">' + t.steps.map(function (s, i) {
        return '<div class="stp"><div class="n">' + (i + 1) + '</div><div><div class="t">' + esc(s.t) + '</div><div class="d">' + esc(s.d) + '</div></div></div>';
      }).join('') + '</div>' +
      '<div class="miniH">📌 ' + t.name + ' 추천 상품<span class="sp"></span><span class="x">지급 월이 겹치지 않게</span></div>' +
      '<table class="etfTable"><tr><th>상품</th><th>시장</th><th>지급 주기</th><th>배당률</th><th>비고</th></tr>' +
      t.etfs.map(function (x) {
        return '<tr><td><b>' + x.name + '</b></td><td>' + x.mkt + '</td><td>' + x.cycle + '</td>' +
          '<td class="rt">' + x.rate + '</td><td>' + esc(x.note) + '</td></tr>';
      }).join('') + '</table>' +
      '<div class="pat" style="margin-top:9px"><div class="en">💼 ' + esc(t.chairNote) + '</div></div>' +
      '<div class="riskBox"><b>주의</b> · ' + esc(t.warning) + '</div>';
  }
  function simOutHtml(s) {
    return '<div class="simOut">' +
      '<div class="lbl">세후 예상 월배당</div>' +
      '<div class="row1"><span class="big">' + money(s.netMonthly) + '<small>만 원 / 월</small></span>' +
      '<span style="font-size:11px;color:rgba(238,246,238,.6);margin-left:auto">세전 ' + money(s.grossMonthly) + '만 원</span></div>' +
      '<div class="coverBar"><div class="fl" style="width:' + Math.min(100, s.coverage) + '%"></div></div>' +
      '<div class="sub">' +
      '<div class="c"><div class="l">목표 달성률</div><div class="v">' + s.coverage + '%</div></div>' +
      '<div class="c"><div class="l">연 세후 배당</div><div class="v">' + money(s.annualNet) + '만</div></div>' +
      '<div class="c"><div class="l">필요 원금</div><div class="v">' + money(s.needPrincipal) + '만</div></div></div>' +
      '<div class="gap">' + (s.shortfall > 0
        ? '목표 월 ' + s.target + '만 원에 도달하려면 <b>' + money(s.shortfall) + '만 원</b>이 더 필요합니다. 지금 속도(연 적립 1,200만 가정)면 약 <b>' + Math.ceil(s.shortfall / 1200) + '년</b> 뒤 도달합니다.'
        : '목표를 이미 넘었습니다. 초과분은 재투자(DRIP)로 돌리면 복리가 빨라집니다.') + '</div>' +
      '</div>';
  }
  function bindTierTabs() {
    shBody.querySelectorAll('[data-tier]').forEach(function (el) {
      el.onclick = function () {
        var id = el.getAttribute('data-tier');
        TVS.setETF({ tier: id });
        var t = TVS.tierById(id);
        shBody.querySelectorAll('[data-tier]').forEach(function (x) { x.classList.remove('on'); });
        el.classList.add('on');
        $('tierBody').innerHTML = tierBodyHtml(t);
        var sim = TVS.etfSim(id);
        if ($('simOut')) $('simOut').innerHTML = simOutHtml(sim);
        /* 제안 카드의 월 금액도 새 단계 기준으로 */
        renderSide();
      };
    });
  }
  function bindSim() {
    var p = $('simP'), t = $('simT');
    function upd() {
      var pv = Math.max(500, Math.min(200000, +p.value || 500));
      var tv = Math.max(10, Math.min(2000, +t.value || 10));
      TVS.setETF({ principal: pv, target: tv });
      var sim = TVS.etfSim();
      if ($('simOut')) $('simOut').innerHTML = simOutHtml(sim);
    }
    if (p) p.oninput = upd;
    if (t) t.oninput = upd;
    if (p) p.onchange = function () { p.value = TVS.etfState().principal; upd(); };
    if (t) t.onchange = function () { t.value = TVS.etfState().target; upd(); };
  }
  function bindPlan() {
    shBody.querySelectorAll('[data-plan]').forEach(function (el) {
      el.onclick = function () {
        TVS.setDeskPlan('etf', el.getAttribute('data-plan'));
        shBody.querySelectorAll('[data-plan]').forEach(function (x) {
          x.classList.toggle('on', x.getAttribute('data-plan') === TVS.planOf('etf'));
        });
        refreshPlanUI('etf');
      };
    });
    shBody.querySelectorAll('[data-go2]').forEach(function (el) {
      el.onclick = function () { openRoom(el.getAttribute('data-go2')); };
    });
  }

  /* ============================================================
     🏢 부동산 본부
     ============================================================ */
  function openRE() {
    var re = TVS.S.re;
    var list = TVS.reList();
    var pick = re.pick ? TVS.complexById(re.pick) : null;
    if (pick && re.region !== 'all' && pick.region !== re.region) pick = null;
    if (!pick && list.length) pick = list[0];
    if (pick && TVS.S.re.pick !== pick.id) TVS.setRe({ pick: pick.id });
    var ap = TVS.approvalOf('re');
    var body =
      '<div class="placeHero"><div class="em">🏢</div><div class="tx">' +
      '<div class="k">REAL ESTATE DESK · CHAIR + 2 SPECIALISTS</div>' +
      '<div class="a">부동산 본부 <em>시세 → 실질손익 → 타이밍 → 매도/보유</em></div>' +
      '<div class="b">카리나 의장 · 민주 · 제나 — 서울·경기 6개 지역 12개 단지를 <b>저평가 진단 + 4단계</b>로 평가해 의장이 대표님께 보고합니다.</div>' +
      '</div></div>' +
      '<div class="heatCard" id="heatCard">' + heatInnerHtml() + '</div>' +
      '<div class="hmDetail" id="hmDetail">' + hmDetailHtml() + '</div>' +
      valueTopHtml() +
      '<div class="miniH">🗺️ 지역 선택<span class="sp"></span><span class="x" id="regionNote">' + esc((RE_REGIONS.filter(function (r) { return r.id === re.region; })[0] || RE_REGIONS[0]).note) + '</span></div>' +
      '<div class="regionChips">' + RE_REGIONS.map(function (r) {
        return '<button class="rchip' + (r.id === re.region ? ' on' : '') + '" data-region="' + r.id + '">' + r.name + '</button>';
      }).join('') + '</div>' +
      '<div class="cxList" id="cxList">' + cxListHtml(list, pick) + '</div>' +
      '<div id="cxDetail">' + (pick ? cxDetailHtml(pick) : '<div class="empty">지역을 선택해 주세요</div>') + '</div>' +
      approvalBlock('re', ap);

    show({
      view: 're', cls: 'wide', kicker: 'REAL ESTATE DESK · VALUATION + 4-STEP',
      title: '🏢 부동산 본부 · 저평가·시세·손익 대시보드',
      sub: TVS.dateLabel() + ' · 국토부 실거래(계약 2026.09~11) 기준 · 의장 보고 → 대표 결재',
      body: body,
      foot: '<button class="btn green" style="flex:1" data-go="approve">🗂️ 결재함</button>' +
        '<button class="btn ghost" data-go="etf">💰 ETF 본부</button>',
      after: function () {
        bindRegion(pick);
        bindHeat();
        bindTopCx();
        bindApproval('re');
        bindFoot();
      }
    });
  }
  /* ============================================================
     🗺️ 지역 히트맵 (바둑판 지도) — 부동산 본부
     · 모든 숫자는 data.js의 RE_COMPLEXES · RE_VALUE에서 그대로 읽는다
     · 위치: 5열 × 4행 단순화 지도 (위=서울 → 아래=수원, 왼쪽=광명·안양 → 오른쪽=분당)
     ============================================================ */
  var RE_HEAT_POS = {
    mullae: [2, 1], yeouido: [3, 1],
    cheolsan: [1, 2], summit: [2, 2], weberfield: [3, 2], gwacheonjai: [4, 2], seohyun: [5, 2],
    saetbyeol: [2, 3], mokryun: [3, 3], jeongdeun: [5, 3],
    hwaseo: [3, 4], gwanggyo: [4, 4]
  };
  var RE_HEAT_SHORT = {
    mullae: '문래자이', yeouido: '여의도 시범', cheolsan: '철산 자이', summit: '광명 써밋',
    weberfield: '과천 위버필드', gwacheonjai: '과천자이', seohyun: '서현 시범삼성',
    saetbyeol: '범계 샛별', mokryun: '평촌 목련5', jeongdeun: '정든 2단지',
    hwaseo: '화서 푸르지오', gwanggyo: '광교 힐스'
  };
  function hmMinus(s) { return String(s == null ? '' : s).replace(/[−–—]/g, '-'); }
  function hmComma(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  /* 소수 첫째 자리까지만 — 15.0% → 15%, 45.8% 그대로 */
  function hmAbs(v) { return String(Math.round(Math.abs(v) * 10) / 10); }
  function hmPct(v) { return (v > 0 ? '+' : v < 0 ? '−' : '') + hmAbs(v) + '%'; }
  function heatMode() { var m = TVS.S && TVS.S.re ? TVS.S.re.heat : null; return m === 'pps' ? 'pps' : 'score'; }
  function heatRows() {
    return RE_COMPLEXES.map(function (c) {
      var v = c.value || {};
      var area = parseFloat(String(c.area).replace(/[^0-9.]/g, '')) || 0;
      var pps = area ? Math.round(c.price * 10000 / area) : 0;
      var gapS = hmMinus(v.gap);
      var gm = gapS.match(/\(([\d,]+)만\/㎡\)/);
      if (gm) pps = parseInt(gm[1].replace(/,/g, ''), 10);
      var gp = gapS.match(/([+-]?[\d.]+)%/);
      var gapPct = gp ? parseFloat(gp[1]) : 0;
      var upS = hmMinus(v.upside);
      var up = upS.match(/([+-]?[\d.]+)%/);
      var upPct = up ? parseFloat(up[1]) : 0;
      var hiS = hmMinus(c.high);
      var hiIsHigh = hiS.indexOf('신고가') >= 0;
      var hm = hiS.match(/-?[\d.]+/);
      var hiPct = hiIsHigh ? 0 : (hm ? parseFloat(hm[0]) : 0);
      return {
        c: c, v: v, id: c.id, name: RE_HEAT_SHORT[c.id] || c.name,
        score: Number(v.score) || 0, pps: pps, gapPct: gapPct, upPct: upPct,
        hiPct: hiPct, hiIsHigh: hiIsHigh, pos: RE_HEAT_POS[c.id] || null
      };
    }).filter(function (r) { return !!r.pos; });
  }
  function heatStep(r, mode) {
    if (mode === 'pps') return r.pps >= 3000 ? 4 : r.pps >= 2500 ? 3 : r.pps >= 2000 ? 2 : r.pps >= 1700 ? 1 : 0;
    return r.score >= 70 ? 4 : r.score >= 60 ? 3 : r.score >= 45 ? 2 : r.score >= 30 ? 1 : 0;
  }
  function heatTileSub(r, mode) {
    if (mode === 'pps') return r.hiIsHigh ? '▲ 신고가' : '▼ ' + hmAbs(r.hiPct) + '%';
    return '여력 ' + (r.upPct >= 0 ? '+' : '−') + hmAbs(r.upPct) + '%';
  }
  function heatTileLabel(r, mode) {
    if (mode === 'pps') return r.c.name + ' 전용㎡당 ' + hmComma(r.pps) + '만 원 · ' + (r.hiIsHigh ? '신고가' : '전고점 대비 ' + hmPct(r.hiPct));
    return r.c.name + ' 저평가 점수 ' + r.score + '점 · ' + r.v.badge + ' · 상승여력 ' + hmPct(r.upPct);
  }
  /* 히트맵 한 벌의 값 — HTML 카드와 PNG가 이 모델 하나를 같이 읽는다 */
  function heatModel() {
    var mode = heatMode();
    var rows = heatRows();
    if (!rows.length) return null;
    var byScore = rows.slice().sort(function (a, b) { return b.score - a.score; });
    var byPps = rows.slice().sort(function (a, b) { return b.pps - a.pps; });
    var byHi = rows.slice().sort(function (a, b) { return a.hiPct - b.hiPct; });
    var pMax = byPps[0], pMin = byPps[byPps.length - 1];
    var sMax = byScore[0], sMin = byScore[byScore.length - 1];
    var hMax = byHi[0];
    var ratio = pMin.pps ? (pMax.pps / pMin.pps) : 0;
    var pick = TVS.S.re.pick;
    var title = mode === 'pps'
      ? '같은 수도권인데 ㎡당 값 <em>' + ratio.toFixed(1) + '배</em> 차이'
      : '같은 수도권인데 저평가 점수 <em>' + (sMax.score - sMin.score) + '점</em> 차이';
    var sub = mode === 'pps'
      ? '추적 단지 ' + rows.length + '곳 · 전용면적 ㎡당 시세 ' + hmComma(pMin.pps) + '~' + hmComma(pMax.pps) + '만 원 · ▼는 전고점 대비 %'
      : '추적 단지 ' + rows.length + '곳 · 저평가 점수 0~100(높을수록 ㎡당 싸고 전고점 조정이 큼) · 여력은 추가 상승 여력';
    var tiles = rows.map(function (r) {
      var k = heatStep(r, mode);
      var val = mode === 'pps' ? hmComma(r.pps) : String(r.score);
      return { id: r.id, name: r.name, k: k, val: val, sub: heatTileSub(r, mode), pos: r.pos, on: pick === r.id, label: heatTileLabel(r, mode) };
    });
    var leg = mode === 'pps'
      ? [['k0', '1,700만 미만'], ['k1', '1,700~1,999만'], ['k2', '2,000~2,499만'], ['k3', '2,500~2,999만'], ['k4', '3,000만 이상']]
      : [['k0', '29 이하 · 과열'], ['k1', '30~44 · 고평가'], ['k2', '45~59 · 적정'], ['k3', '60~69 · 저평가'], ['k4', '70~100 · 적극 검토']];
    var sum = mode === 'pps'
      ? [{ label: '최고 ㎡당', name: pMax.c.name, sub: hmComma(pMax.pps) + '만/㎡ · 비교군 ' + hmPct(pMax.gapPct) },
         { label: '최저 ㎡당', name: pMin.c.name, sub: hmComma(pMin.pps) + '만/㎡ · 비교군 ' + hmPct(pMin.gapPct) },
         { label: '전고점 최대 조정', name: hMax.c.name, sub: (hMax.hiIsHigh ? '신고가' : hmPct(hMax.hiPct)) + ' · ' + hMax.c.price + '억' }]
      : [{ label: '최고 저평가', name: sMax.c.name, sub: sMax.score + '점 · 상승여력 ' + hmPct(sMax.upPct) },
         { label: '최저 점수 · ' + sMin.v.badge, name: sMin.c.name, sub: sMin.score + '점 · 비교군 ' + hmPct(sMin.gapPct) },
         { label: '전고점 최대 조정', name: hMax.c.name, sub: (hMax.hiIsHigh ? '신고가' : hmPct(hMax.hiPct)) + ' · ' + hMax.c.price + '억' }];
    var note = '자료: 투니 오피스 부동산 본부 · 국토부 실거래(계약 2026.09~12) · ' + rows.length + '개 단지 주력 평형 기준 · ㎡당 시세 = 매매가 ÷ 전용면적 · 저평가 점수는 비교군 10개 단지 ㎡당 평균(2,613만/㎡) 대비 갭과 전고점 조정을 반영 · 위치는 단순화한 바둑판 지도입니다.';
    return {
      mode: mode, rows: rows, title: title, sub: sub, tiles: tiles, leg: leg, sum: sum, note: note,
      legTitle: mode === 'pps' ? '전용㎡당 가격' : '저평가 점수', legUnit: mode === 'pps' ? '만원/㎡' : '0~100'
    };
  }
  function heatInnerHtml() {
    var M = heatModel();
    if (!M) return '';
    var tiles = M.tiles.map(function (t) {
      return '<button type="button" class="hmTile k' + t.k + (t.on ? ' on' : '') + '" data-hm="' + t.id + '" style="grid-column:' + t.pos[0] + ';grid-row:' + t.pos[1] + '" title="' + esc(t.label) + '" aria-label="' + esc(t.label) + '">' +
        '<span class="hn">' + esc(t.name) + '</span><b class="hv">' + t.val + '</b><span class="hs">' + esc(t.sub) + '</span></button>';
    }).join('');
    var legHtml = M.leg.map(function (x) { return '<div class="hlegI"><i class="' + x[0] + '"></i><span>' + esc(x[1]) + '</span></div>'; }).join('');
    var sum = M.sum.map(function (x) { return '<div class="hsumI"><span>' + esc(x.label) + '</span><b>' + esc(x.name) + '</b><i>' + esc(x.sub) + '</i></div>'; }).join('');
    return '<div class="heatHead"><div class="heatTt">' +
        '<div class="heatKick">🗺️ 지역 히트맵 · 바둑판 지도</div>' +
        '<div class="heatTitle">' + M.title + '</div>' +
        '<div class="heatSub">' + esc(M.sub) + '</div>' +
      '</div>' +
      '<div class="heatTools">' +
        '<div class="heatToggle" role="tablist" aria-label="히트맵 보기">' +
          '<button type="button" data-hm-mode="score" class="' + (M.mode === 'score' ? 'on' : '') + '" aria-selected="' + (M.mode === 'score') + '">저평가 점수</button>' +
          '<button type="button" data-hm-mode="pps" class="' + (M.mode === 'pps' ? 'on' : '') + '" aria-selected="' + (M.mode === 'pps') + '">㎡당 시세</button>' +
        '</div>' +
        '<button type="button" class="heatSave" data-hm-save="1" aria-label="히트맵 이미지 저장 (PNG)"><span class="pi">🖼️</span>이미지 저장 (PNG)</button>' +
      '</div></div>' +
      '<div class="heatGrid">' + tiles + '</div>' +
      '<div class="heatFoot">' +
        '<div class="hleg"><div class="hlegT">' + esc(M.legTitle) + ' <i>' + esc(M.legUnit) + '</i></div>' + legHtml + '</div>' +
        '<div class="hsum">' + sum + '</div>' +
      '</div>' +
      '<div class="hnote">' + esc(M.note) + '</div>';
  }
  /* ---------- 🖼️ 히트맵 이미지 저장 (PNG · Canvas 2D · 2× 해상도) ----------
     · 외부 라이브러리(html2canvas 등) 없음 · 이미지·외부 글꼴을 읽지 않아 캔버스 오염(CORS taint) 없음
     · 지금 보고 있는 보기(저평가 점수 / ㎡당 시세)를 그대로 그린다 — 색·글자색·이름·숫자·아래 줄·범례·요약·출처 모두 heatModel()에서 */
  var HEAT_COL = {
    k0: { bg: '#DDE8EA', fg: '#183541' }, k1: { bg: '#AFC8D0', fg: '#12303C' },
    k2: { bg: '#6A99A3', fg: '#0B2530' }, k3: { bg: '#36626F', fg: '#F4FAFC' },
    k4: { bg: '#162D3B', fg: '#F4FAFC' }
  };
  var HEAT_PNG_FONT = '"Pretendard Variable",Pretendard,-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif';
  function hmFont(w, sz) { return w + ' ' + sz + 'px ' + HEAT_PNG_FONT; }
  function hmRR(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
  function hmFitFont(c, text, w, sz, maxW, minSz) {
    var s = sz;
    while (s > minSz) {
      c.font = hmFont(w, s);
      if (c.measureText(String(text)).width <= maxW) break;
      s -= 0.5;
    }
    return s;
  }
  function hmWrapLines(c, text, maxW) {
    var words = String(text || '').split(/\s+/).filter(Boolean);
    var lines = [], line = '';
    for (var i = 0; i < words.length; i++) {
      var test = line ? line + ' ' + words[i] : words[i];
      if (line && c.measureText(test).width > maxW) { lines.push(line); line = words[i]; }
      else line = test;
    }
    if (line) lines.push(line);
    return lines;
  }
  function hmTitleSegs(html) {
    var m = String(html || '').match(/^([\s\S]*?)<em>([\s\S]*?)<\/em>([\s\S]*)$/);
    if (!m) return [{ t: String(html || '').replace(/<[^>]*>/g, '') }];
    return [{ t: m[1] }, { t: m[2], em: true }, { t: m[3] }];
  }
  function heatPngPlan(mc, W) {
    var M = heatModel(); if (!M) return null;
    var MG = 20, P = 24, cardW = W - MG * 2, cx = MG + P, cw = cardW - P * 2;
    var y = MG + P, pl = { M: M, W: W, MG: MG, P: P, cardW: cardW, cx: cx, cw: cw };
    pl.kickY = y + 11; y += 22;
    pl.titleY = y + 23; y += 36;
    mc.font = hmFont(500, 13);
    pl.subLines = hmWrapLines(mc, M.sub, cw);
    pl.subY0 = y + 13; y += 4 + pl.subLines.length * 18;
    pl.gridW = 660; pl.gap = 8; pl.colW = (pl.gridW - pl.gap * 4) / 5; pl.rowH = 86;
    pl.gx = MG + (cardW - pl.gridW) / 2;
    pl.gridTop = y + 14; y = pl.gridTop + pl.rowH * 4 + pl.gap * 3;
    pl.footTop = y + 24;
    pl.footH = 14 + M.leg.length * 17;
    y = pl.footTop + pl.footH;
    pl.dividerY = y + 16;
    mc.font = hmFont(500, 10.5);
    pl.noteLines = hmWrapLines(mc, M.note, cw);
    pl.noteTop = pl.dividerY + 12;
    var noteBottom = pl.noteTop + pl.noteLines.length * 16;
    pl.markY = noteBottom + 22;
    pl.cardBottom = pl.markY + 16;
    pl.H = Math.ceil(pl.cardBottom + MG);
    return pl;
  }
  function heatPngDraw(c, pl) {
    var M = pl.M, W = pl.W, MG = pl.MG, cardW = pl.cardW, cx = pl.cx, cw = pl.cw, H = pl.H;
    var i, x0, y0, cy, tx, mx;
    /* 바탕 — 옅은 초록 회색 그라디언트 위에 흰 카드 */
    var bg = c.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#F7FAF7'); bg.addColorStop(1, '#E8EFEA');
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    c.save();
    c.shadowColor = 'rgba(24,40,50,.16)'; c.shadowBlur = 18; c.shadowOffsetY = 6;
    c.fillStyle = '#FFFFFF'; hmRR(c, MG, MG, cardW, pl.cardBottom - MG, 20); c.fill();
    c.restore();
    c.strokeStyle = 'rgba(28,36,32,.10)'; c.lineWidth = 1;
    hmRR(c, MG + 0.5, MG + 0.5, cardW - 1, pl.cardBottom - MG - 1, 20); c.stroke();

    c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    /* 머리 — 킥커 · 제목(강조 숫자는 주황) · 부제 */
    c.font = hmFont(700, 11.5); c.fillStyle = '#3E6B8A';
    c.fillText('🗺️ 지역 히트맵 · 바둑판 지도', cx, pl.kickY);
    c.font = hmFont(800, 27);
    tx = cx;
    var segs = hmTitleSegs(M.title);
    for (i = 0; i < segs.length; i++) {
      c.fillStyle = segs[i].em ? '#C2553C' : '#16232B';
      c.fillText(segs[i].t, tx, pl.titleY);
      tx += c.measureText(segs[i].t).width;
    }
    /* 보기 전환 — 지금 보고 있는 보기를 알약으로 표시(누를 수 있는 버튼이 아닌 표시) */
    var opts = [['score', '저평가 점수'], ['pps', '㎡당 시세']];
    c.font = hmFont(700, 11.5);
    var segW = [], tw = 0;
    for (i = 0; i < opts.length; i++) { segW.push(c.measureText(opts[i][1]).width + 24); tw += segW[i]; }
    var pillW = tw + 8 + 2, pillH = 28, pillX = cx + cw - pillW, pillY = MG + 22;
    hmRR(c, pillX, pillY, pillW, pillH, 14); c.fillStyle = '#EEF3F6'; c.fill();
    c.strokeStyle = 'rgba(21,45,57,.10)'; c.lineWidth = 1; hmRR(c, pillX + 0.5, pillY + 0.5, pillW - 1, pillH - 1, 13.5); c.stroke();
    var px = pillX + 3;
    for (i = 0; i < opts.length; i++) {
      var onOpt = opts[i][0] === M.mode;
      if (onOpt) { hmRR(c, px, pillY + 3, segW[i], 22, 11); c.fillStyle = '#162D3B'; c.fill(); }
      c.fillStyle = onOpt ? '#F2F8FA' : '#54666F';
      c.textAlign = 'center';
      c.fillText(opts[i][1], px + segW[i] / 2, pillY + 18.5);
      px += segW[i] + 2;
    }
    c.textAlign = 'left';
    c.font = hmFont(500, 13); c.fillStyle = '#5B6B73';
    for (i = 0; i < pl.subLines.length; i++) c.fillText(pl.subLines[i], cx, pl.subY0 + i * 18);

    /* 12개 타일 — 5열×4행 바둑판 · 색·글자색·이름·숫자·아래 줄 모두 화면과 같은 값 */
    c.textAlign = 'center';
    for (i = 0; i < M.tiles.length; i++) {
      var t = M.tiles[i], col = HEAT_COL['k' + t.k];
      x0 = pl.gx + (t.pos[0] - 1) * (pl.colW + pl.gap);
      y0 = pl.gridTop + (t.pos[1] - 1) * (pl.rowH + pl.gap);
      if (t.on) {
        hmRR(c, x0 - 4, y0 - 4, pl.colW + 8, pl.rowH + 8, 15.5);
        c.strokeStyle = 'rgba(240,180,92,.35)'; c.lineWidth = 3.5; c.stroke();
      }
      hmRR(c, x0, y0, pl.colW, pl.rowH, 12); c.fillStyle = col.bg; c.fill();
      if (t.on) {
        hmRR(c, x0 - 1.25, y0 - 1.25, pl.colW + 2.5, pl.rowH + 2.5, 13.25);
        c.strokeStyle = '#F0B45C'; c.lineWidth = 2.5; c.stroke();
        c.beginPath(); c.arc(x0 + pl.colW - 12, y0 + 12, 3, 0, Math.PI * 2); c.fillStyle = '#F0B45C'; c.fill();
      }
      mx = x0 + pl.colW / 2; cy = y0 + pl.rowH / 2;
      c.fillStyle = col.fg;
      c.font = hmFont(600, hmFitFont(c, t.name, 600, 14, pl.colW - 12, 9.5));
      c.globalAlpha = 0.92; c.fillText(t.name, mx, cy - 25); c.globalAlpha = 1;
      c.font = hmFont(800, hmFitFont(c, t.val, 800, 32, pl.colW - 10, 17));
      c.fillText(t.val, mx, cy + 7);
      c.font = hmFont(600, hmFitFont(c, t.sub, 600, 12, pl.colW - 10, 8.5));
      c.globalAlpha = 0.86; c.fillText(t.sub, mx, cy + 28); c.globalAlpha = 1;
    }
    c.textAlign = 'left';

    /* 아래 — 왼쪽 5단계 범례 · 오른쪽 3줄 요약 */
    c.font = hmFont(700, 11); c.fillStyle = '#2A3D47';
    c.fillText(M.legTitle, cx, pl.footTop + 11);
    var ltW = c.measureText(M.legTitle).width;
    c.font = hmFont(500, 10.5); c.fillStyle = '#7C8C94';
    c.fillText(M.legUnit, cx + ltW + 4, pl.footTop + 11);
    for (i = 0; i < M.leg.length; i++) {
      var ly = pl.footTop + 18 + i * 17;
      hmRR(c, cx, ly, 12, 12, 3); c.fillStyle = HEAT_COL[M.leg[i][0]].bg; c.fill();
      c.font = hmFont(600, 11); c.fillStyle = '#3E525C';
      c.fillText(M.leg[i][1], cx + 18, ly + 10);
    }
    var sx = cx + 178, sw = cw - 178, sg = 12, scw = (sw - sg * 2) / 3;
    for (i = 0; i < M.sum.length; i++) {
      var it = M.sum[i], kx = sx + i * (scw + sg);
      c.font = hmFont(700, hmFitFont(c, it.label, 700, 11, scw, 8.5)); c.fillStyle = '#C2553C';
      c.fillText(it.label, kx, pl.footTop + 11);
      c.font = hmFont(700, hmFitFont(c, it.name, 700, 14, scw, 9.5)); c.fillStyle = '#16232B';
      c.fillText(it.name, kx, pl.footTop + 31);
      c.font = hmFont(500, hmFitFont(c, it.sub, 500, 11, scw, 8.5)); c.fillStyle = '#5B6B73';
      c.fillText(it.sub, kx, pl.footTop + 48);
    }

    /* 출처 주석 + 오른쪽 끝 워터마크 */
    c.strokeStyle = 'rgba(28,36,32,.10)'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(cx, pl.dividerY + 0.5); c.lineTo(cx + cw, pl.dividerY + 0.5); c.stroke();
    c.font = hmFont(500, 10.5); c.fillStyle = '#8A989F';
    for (i = 0; i < pl.noteLines.length; i++) c.fillText(pl.noteLines[i], cx, pl.noteTop + 11 + i * 16);
    var rx = cx + cw, wm2 = '로켓 오피스', wm1 = 'Made by ';
    c.textAlign = 'right';
    c.font = hmFont(700, 11); var w2 = c.measureText(wm2).width;
    c.fillStyle = 'rgba(22,45,59,.52)'; c.fillText(wm2, rx, pl.markY);
    c.font = hmFont(500, 11); c.fillStyle = 'rgba(22,45,59,.36)'; c.fillText(wm1, rx - w2, pl.markY);
    c.textAlign = 'left';
  }
  function heatPngFilename(mode) { return mode === 'pps' ? 'tunni-office-heatmap-sqm.png' : 'tunni-office-heatmap-score.png'; }
  function heatBuildPng() {
    var W = 780, S = 2;
    var probe = document.createElement('canvas').getContext('2d');
    var pl = heatPngPlan(probe, W);
    if (!pl) return null;
    var cv = document.createElement('canvas');
    cv.width = Math.round(W * S); cv.height = Math.round(pl.H * S);
    var c = cv.getContext('2d');
    c.setTransform(S, 0, 0, S, 0, 0);
    heatPngDraw(c, pl);
    return { canvas: cv, filename: heatPngFilename(pl.M.mode) };
  }
  /* Pretendard 웹폰트가 실제로 로드된 뒤에 그린다 — document.fonts.ready + 'loaded' 확인(최대 2.5초 기다린다) */
  function heatFontReady() {
    return new Promise(function (resolve) {
      var done = false, fin = function (v) { if (!done) { done = true; resolve(v); } };
      setTimeout(function () { fin(false); }, 2500);
      try {
        if (document.fonts && document.fonts.load) {
          var sample = '같은 수도권인데 저평가 점수 0123456789 만원/㎡';
          var specs = ['500 13px Pretendard', '600 13px Pretendard', '700 13px Pretendard', '800 27px Pretendard'];
          Promise.all(specs.map(function (f) { return document.fonts.load(f, sample); })).then(function () {
            return document.fonts.ready;
          }).then(function () {
            var ok = false;
            try { ok = !!document.fonts.check('800 27px Pretendard', sample); } catch (e) { ok = false; }
            fin(ok);
          }, function () { fin(false); });
        } else fin(false);
      } catch (e) { fin(false); }
    });
  }
  function heatSavePng() {
    heatFontReady().then(function () { heatSavePngNow(); });
  }
  function heatSavePngNow() {
    var out;
    try { out = heatBuildPng(); }
    catch (e) { toast('이미지를 만들지 못했어요 · 다시 한 번 눌러 주세요', '⚠️'); return; }
    if (!out) { toast('히트맵이 없어 이미지를 만들지 못했어요', '⚠️'); return; }
    var cv = out.canvas, name = out.filename;
    function done(url, revoke) {
      try {
        var a = document.createElement('a');
        a.href = url; a.download = name; a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        setTimeout(function () {
          if (a.parentNode) a.parentNode.removeChild(a);
          if (revoke && window.URL && window.URL.revokeObjectURL) { try { window.URL.revokeObjectURL(url); } catch (e) { } }
        }, 1500);
        toast('히트맵 PNG 저장 — ' + name + ' (' + cv.width + '×' + cv.height + ')', '🖼️');
      } catch (e) { toast('저장이 막혔어요 · 다시 한 번 눌러 주세요', '🖼️'); }
    }
    if (cv.toBlob) {
      cv.toBlob(function (blob) {
        if (blob && window.URL && window.URL.createObjectURL) done(window.URL.createObjectURL(blob), true);
        else done(cv.toDataURL('image/png'), false);
      }, 'image/png');
    } else done(cv.toDataURL('image/png'), false);
  }
  function hmDetailHtml() {
    var pick = TVS.S.re.pick, r = null;
    heatRows().forEach(function (x) { if (x.id === pick) r = x; });
    if (!r) return '<div class="hmdEmpty">타일을 누르면 그 단지의 저평가 진단이 여기에 열립니다.</div>';
    var v = r.v, c = r.c;
    return '<div class="hmdTop"><div class="hmdNm">' + esc(c.name) + '<span>' + esc(c.dong) + ' · ' + esc(c.area) + ' · ' + c.price + '억</span></div>' +
      '<span class="vbadge ' + vTone(v.badge) + '">저평가 ' + r.score + ' · ' + esc(v.badge) + '</span></div>' +
      '<div class="hmdCells">' +
        '<div><i>전용㎡당</i><b>' + hmComma(r.pps) + '만/㎡</b></div>' +
        '<div><i>비교군 대비</i><b>' + hmPct(r.gapPct) + '</b></div>' +
        '<div><i>전고점 대비</i><b>' + (r.hiIsHigh ? '신고가 (0%)' : hmPct(r.hiPct)) + '</b></div>' +
        '<div><i>매수 판단</i><b>' + esc(v.buy) + '</b></div>' +
      '</div>' +
      '<div class="hmdLine"><b>' + esc(v.upside) + '</b> · ' + esc(v.line) + '</div>' +
      '<div class="hmdMore">↓ 아래 4단계 진단(시세 · 실질손익 · 타이밍 · 매도/보유)도 이 단지로 바뀌었습니다.</div>';
  }
  function refreshHeatSel() {
    var card = $('heatCard'); if (!card) return;
    var pick = TVS.S.re.pick;
    card.querySelectorAll('[data-hm]').forEach(function (el) { el.classList.toggle('on', el.getAttribute('data-hm') === pick); });
    var d = $('hmDetail'); if (d) d.innerHTML = hmDetailHtml();
  }
  function reheatAll() {
    var card = $('heatCard'); if (!card) return;
    card.innerHTML = heatInnerHtml();
    bindHeat();
    refreshHeatSel();
  }
  function bindHeat() {
    var card = $('heatCard'); if (!card) return;
    card.querySelectorAll('[data-hm-mode]').forEach(function (b) {
      b.onclick = function () {
        var m = b.getAttribute('data-hm-mode');
        if (heatMode() === m) return;
        TVS.setRe({ heat: m });
        reheatAll();
      };
    });
    card.querySelectorAll('[data-hm-save]').forEach(function (b) {
      b.onclick = function () { sfx('tick'); heatSavePng(); };
    });
    card.querySelectorAll('[data-hm]').forEach(function (el) {
      el.onclick = function () {
        var c = TVS.complexById(el.getAttribute('data-hm'));
        if (!c) return;
        TVS.setRe({ pick: c.id, region: 'all' });
        shBody.querySelectorAll('[data-region]').forEach(function (x) { x.classList.toggle('on', x.getAttribute('data-region') === 'all'); });
        var ra = RE_REGIONS.filter(function (r) { return r.id === 'all'; })[0];
        var noteEl = $('regionNote'); if (noteEl && ra) noteEl.textContent = ra.note;
        if ($('cxList')) $('cxList').innerHTML = cxListHtml(TVS.reList(), c);
        if ($('cxDetail')) $('cxDetail').innerHTML = cxDetailHtml(c);
        bindCx();
        refreshHeatSel();
        var d = $('hmDetail');
        if (d && d.scrollIntoView) { try { d.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) { } }
      };
    });
  }
  function valueTopHtml() {
    var top = RE_COMPLEXES.slice().sort(function (a, b) { return (b.value ? b.value.score : 0) - (a.value ? a.value.score : 0); }).slice(0, 3);
    return '<div class="miniH">🎯 저평가·매수 적기 TOP 3<span class="sp"></span><span class="x">㎡당 가격 · 전고점 · 거래량 종합</span></div>' +
      '<div class="topVal">' + top.map(function (c, i) {
        return '<button class="tvCard ' + vTone(c.value.badge) + '" data-topcx="' + c.id + '">' +
          '<div class="rk">' + (i + 1) + '</div>' +
          '<div class="nm">' + c.name + '<span>' + c.dong.replace(/^.+?\s/, '') + '</span></div>' +
          '<div class="sc"><b>' + c.value.score + '</b><span>' + c.value.badge + '</span></div>' +
          '<div class="gp">' + esc(c.value.gap) + '</div>' +
          '<div class="by">' + esc(c.value.buy) + ' · ' + esc(c.value.upside) + '</div></button>';
      }).join('') + '</div>';
  }
  function bindTopCx() {
    shBody.querySelectorAll('[data-topcx]').forEach(function (el) {
      el.onclick = function () {
        var c = TVS.complexById(el.getAttribute('data-topcx'));
        if (!c) return;
        TVS.setRe({ region: c.region, pick: c.id });
        openRE();
      };
    });
  }
  function valueCardHtml(c) {
    var v = c.value;
    if (!v) return '';
    var t = vTone(v.badge);
    var hi = c.high === '신고가' ? '신고가 (0%)' : c.high;
    return '<div class="valCard ' + t + '">' +
      '<div class="valTop">' +
      '<div class="valScore"><b>' + v.score + '</b><span>저평가 지수</span><i><em style="width:' + v.score + '%"></em></i></div>' +
      '<div class="valTx"><div class="vt"><span class="vbadge ' + t + '">' + esc(v.badge) + '</span><span class="vbuy">' + esc(v.buy) + '</span></div>' +
      '<div class="vline">' + esc(v.line) + '</div></div></div>' +
      '<div class="valRows">' +
      '<div class="vr"><div class="l">타 지역 대비</div><div class="v">' + esc(v.gap) + '</div></div>' +
      '<div class="vr"><div class="l">전고점 대비</div><div class="v">' + esc(hi) + '</div></div>' +
      '<div class="vr"><div class="l">추가 상승 여력</div><div class="v">' + esc(v.upside) + '</div></div></div></div>';
  }
  function cxListHtml(list, pick) {
    return list.map(function (c) {
      var on = pick && pick.id === c.id;
      return '<button class="cxRow' + (on ? ' on' : '') + '" data-cx="' + c.id + '">' +
        '<div class="rg">' + (c.rg || (c.region === 'seoul' ? '서울' : c.region === 'gwangmyeong' ? '광명' : c.region === 'gwacheon' ? '과천' : c.region === 'bundang' ? '분당' : c.region === 'anyang' ? '동안구' : '수원')) + '</div>' +
        '<div class="tx"><div class="n">' + c.name + ' <span class="grade ' + (c.timing.grade[0] === 'A' ? 'gA' : c.timing.grade[0] === 'B' ? 'gB' : 'gC') + '">' + c.timing.grade + '</span></div>' +
        '<div class="s">' + c.dong + ' · ' + c.area + ' · ' + c.vol + '</div></div>' +
        '<div class="p"><div class="v">' + c.price + '억</div><div class="c ' + (c.chg[0] === '-' ? 'down' : 'up') + '">' + c.chg + '</div>' +
        (c.value ? '<div class="vbadge ' + vTone(c.value.badge) + ' mini">' + c.value.badge + ' ' + c.value.score + '</div>' : '') + '</div></button>';
    }).join('');
  }
  function cxDetailHtml(c) {
    var t = c.tax;
    return '<div class="miniH" style="margin-top:14px">🔎 ' + c.name + ' · 저평가 진단 + 4단계 평가<span class="sp"></span><span class="x">' + c.area + ' · 전고점 ' + c.high + '</span></div>' +
      valueCardHtml(c) +
      '<div class="fourStep">' +
      '<div class="fs"><div class="no">1</div><div><div class="hd">STEP 1 · 시세 추적</div><div class="tt">' + c.price + '억 원 · 최근 ' + c.chg + '</div>' +
      '<div class="b">최근 실거래 <b>' + esc(c.lastTrade) + '</b><br>거래량 ' + c.vol + ' · 전고점 대비 ' + c.high + '</div></div></div>' +
      '<div class="fs"><div class="no">2</div><div><div class="hd">STEP 2 · 이자·세금 뺀 실질손익</div>' +
      '<div class="tt">2년 보유 시 세후 손익</div>' +
      '<div class="grid2">' +
      '<div class="cell"><div class="l">취득세</div><div class="v">' + esc(t.acq) + '</div></div>' +
      '<div class="cell"><div class="l">대출이자</div><div class="v">' + esc(t.loan) + '</div></div>' +
      '<div class="cell"><div class="l">보유 비용</div><div class="v">' + esc(t.cost) + '</div></div>' +
      '<div class="cell"><div class="l">매도 시</div><div class="v">' + esc(t.net) + '</div></div></div></div></div>' +
      '<div class="fs"><div class="no">3</div><div><div class="hd">STEP 3 · 호재 / 타이밍</div>' +
      '<div class="tt">타이밍 등급 <span class="grade ' + (c.timing.grade[0] === 'A' ? 'gA' : c.timing.grade[0] === 'B' ? 'gB' : 'gC') + '">' + c.timing.grade + '</span></div>' +
      '<div class="b">' + esc(c.timing.note) + '</div></div></div>' +
      '<div class="fs"><div class="no">4</div><div><div class="hd">STEP 4 · 매도 / 보유 전략</div><div class="tt">' + esc(c.view.sell) + '</div>' +
      '<div class="b">' + esc(c.view.why) + '<br><b>실행</b> · ' + esc(c.view.action) + '</div></div></div></div>' +
      '<div class="plusminus">' +
      '<div class="pm good"><div class="h">▲ 호재 · 강점</div><ul>' + c.good.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' +
      '<div class="pm bad"><div class="h">▼ 주의 · 리스크</div><ul>' + c.caution.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div></div>' +
      '<div class="chairSay"><img src="' + PORTRAITS['r_chair'] + '" alt="">' +
      '<div><div class="a">카리나 의장 · 보고</div><div class="b">' + esc(c.chair) + '</div></div></div>';
  }
  function bindRegion(pick) {
    shBody.querySelectorAll('[data-region]').forEach(function (el) {
      el.onclick = function () {
        var id = el.getAttribute('data-region');
        TVS.setRe({ region: id, pick: null });
        var list = TVS.reList();
        var p2 = list.length ? list[0] : null;
        TVS.setRe({ pick: p2 ? p2.id : null });
        shBody.querySelectorAll('[data-region]').forEach(function (x) { x.classList.remove('on'); });
        el.classList.add('on');
        var noteEl = $('regionNote');
        if (noteEl) noteEl.textContent = (RE_REGIONS.filter(function (r) { return r.id === id; })[0] || RE_REGIONS[0]).note;
        $('cxList').innerHTML = cxListHtml(list, p2);
        $('cxDetail').innerHTML = p2 ? cxDetailHtml(p2) : '<div class="empty">단지가 없습니다</div>';
        bindCx();
        refreshHeatSel();
      };
    });
    bindCx();
    if (pick) TVS.setRe({ pick: pick.id });
  }
  function bindCx() {
    shBody.querySelectorAll('[data-cx]').forEach(function (el) {
      el.onclick = function () {
        var id = el.getAttribute('data-cx');
        TVS.setRe({ pick: id });
        var c = TVS.complexById(id);
        shBody.querySelectorAll('[data-cx]').forEach(function (x) { x.classList.remove('on'); });
        el.classList.add('on');
        $('cxDetail').innerHTML = cxDetailHtml(c);
        refreshHeatSel();
      };
    });
  }

  /* ============================================================
     🏦 채권·외환 데스크
     ============================================================ */
  function fxNum(v) { return money(Math.round(v * 10) / 10) + '원'; }
  function fxCardHtml(f) {
    var lo = Math.min(f.value, f.avg10, f.avg5, f.low52) * 0.995;
    var hi = Math.max(f.value, f.avg10, f.avg5, f.high52) * 1.005;
    var pNow = pctIn(f.value, lo, hi), pA10 = pctIn(f.avg10, lo, hi), pA5 = pctIn(f.avg5, lo, hi);
    var tone = f.tone === 'good' ? 'v2' : 'v4';
    return '<div class="fxCard ' + tone + '">' +
      '<div class="fxTop"><div><div class="pair">' + esc(f.pair) + '</div>' +
      '<div class="val">' + esc(f.display) + '</div></div>' +
      '<div class="rt"><span class="chg ' + (f.up ? 'up' : 'down') + '">' + esc(f.prev) + '</span>' +
      '<span class="vbadge ' + tone + '">' + esc(f.verdict) + '</span></div></div>' +
      '<div class="fxGauge"><div class="tr"><div class="fl" style="width:' + pNow + '%"></div></div>' +
      '<i class="tick a10" style="left:' + pA10 + '%"></i><i class="tick a5" style="left:' + pA5 + '%"></i>' +
      '<i class="now" style="left:' + pNow + '%"></i></div>' +
      '<div class="fxScale"><span>10년 평균 <b>' + fxNum(f.avg10) + '</b></span><span>5년 평균 <b>' + fxNum(f.avg5) + '</b></span><span>52주 최고 <b>' + fxNum(f.high52) + '</b></span></div>' +
      '<div class="fxPos"><span>10년 평균 대비 <b>' + esc(f.pos10) + '</b></span><span>5년 평균 대비 <b>' + esc(f.pos5) + '</b></span><span>현재 <b>' + esc(f.display) + '</b></span></div>' +
      '<div class="fxCom">' + esc(f.comment) + '</div></div>';
  }
  function openBond() {
    var b = BOND;
    var ap = TVS.approvalOf('bond');
    var people = ['bondchair', 'fxdesk'].map(function (id) {
      for (var i = 0; i < STAFF.length; i++) if (STAFF[i].id === id) return STAFF[i];
    });
    var body =
      '<div class="placeHero"><div class="em">🏦</div><div class="tx">' +
      '<div class="k">BOND & FX DESK · CHAIR + FX STRATEGIST</div>' +
      '<div class="a">채권·외환 데스크 <em>금리로 이자, 환율로 가격차</em></div>' +
      '<div class="b">' + people.map(function (p) { return p.name; }).join(' · ') + ' — 미·한·일 금리와 원·달러·원·엔을 함께 보고 “지금 사도 되는 자리인지”를 숫자로 답합니다.</div>' +
      '</div></div>' +
      briefCardHtml('🏦', '오늘의 금리·환율 기준', b.asOfLabel) +
      '<div class="miniH">📈 오늘의 금리<span class="sp"></span><span class="x">' + esc(briefFirst(b.asOfLabel)) + '</span></div>' +
      '<div class="bondRates">' + b.rates.map(function (r) {
        return '<div class="bondRate"><div class="k">' + r.k + '</div><div class="v">' + r.v + '</div>' +
          '<div class="c ' + (r.up ? 'up' : 'down') + '">' + r.chg + '</div><div class="n">' + esc(r.note) + '</div></div>';
      }).join('') + '</div>' +
      '<div class="miniH">💱 환율 — 장기 평균 대비 위치<span class="sp"></span><span class="x">한국은행 ECOS 평균 · 서울외환시장</span></div>' +
      fxCardHtml(b.fx.usd) + fxCardHtml(b.fx.jpy) +
      '<div class="miniH">🧭 “지금 달러·엔을 사도 되나” 판정<span class="sp"></span><span class="x">장기 평균 회귀 기준</span></div>' +
      '<table class="rulerT"><tr><th>기준</th><th>평균</th><th>현재</th><th>차이</th><th>판정</th></tr>' +
      b.rulers.map(function (r) {
        return '<tr><td><b>' + r.name + '</b><br><span class="cd">' + esc(r.note) + '</span></td>' +
          '<td>' + r.avg + '</td><td class="' + (r.cheap ? 'up' : 'down') + '">' + r.now + '</td>' +
          '<td>' + r.diff + '</td><td><span class="vbadge ' + (r.cheap ? 'v2' : 'v4') + ' mini">' + (r.cheap ? '싸다' : '비싸다') + '</span></td></tr>';
      }).join('') + '</table>' +
      '<div class="riskBox" style="margin-top:8px"><b>읽는 법</b> — 원·달러는 10년 평균보다 ' + esc(b.fx.usd.pos10) + ', 5년 평균보다는 ' + esc(b.fx.usd.pos5) + '이고, 원·엔은 10년 평균 대비 ' + esc(b.fx.jpy.pos10) + '·5년 평균 대비 ' + esc(b.fx.jpy.pos5) + '입니다. 평균으로 되돌아갈 여지가 큰 쪽은 엔입니다. “달러를 사서 평균만 올라도 버는” 자리는 지금 달러가 아니라 엔입니다.</div>' +
      '<div class="miniH">📑 채권 상품 — 이자와 듀레이션<span class="sp"></span><span class="x">iShares 12/24 · KRX 12/24 마감(15:30) · 12/25 성탄절·12/26~27 주말 휴장</span></div>' +
      '<table class="stkTable"><tr><th>상품</th><th>시장</th><th>가격</th><th>수익률</th><th>듀레이션</th></tr>' +
      b.products.map(function (p) {
        return '<tr><td><b>' + p.name + '</b><br><span class="cd">' + esc(p.note) + '</span></td>' +
          '<td><span class="tag">' + esc(p.mkt) + '</span></td><td>' + p.price + '</td>' +
          '<td class="up">' + p.yield + '</td><td>' + p.dur + '</td></tr>';
      }).join('') + '</table>' +
      '<div style="font-size:9.6px;color:var(--muted);margin-top:5px">* TLT·SGOV·SHV는 30일 SEC 수익률, KODEX는 전일 YTM입니다. TLT는 듀레이션이 16년이라 금리 1%p에 원금이 약 16% 움직입니다.</div>' +
      '<div class="miniH">🔥 2인 토론 — ' + esc(b.debate.topic) + '<span class="sp"></span><span class="x">의장 vs 외환</span></div>' +
      '<div class="debate">' + b.debate.lines.map(function (ln) {
        var st = null;
        for (var i = 0; i < STAFF.length; i++) if (STAFF[i].id === ln[0]) st = STAFF[i];
        return '<div class="row"><img src="' + PORTRAITS[st.photo] + '" alt="">' +
          '<div class="tx"><div class="hd"><span class="nm">' + st.name + '</span>' +
          '<span class="st mid">' + (ln[0] === 'fxdesk' ? '외환' : '채권') + '</span></div>' +
          '<div class="e">' + esc(ln[1]) + '</div></div></div>';
      }).join('') + '</div>' +
      '<div class="miniH">🧾 토론 결론<span class="sp"></span><span class="x">의장 정리</span></div>' +
      '<div class="reportCard"><div class="h">DEBATE SUMMARY</div><div class="b">' + esc(b.debate.summary) + '</div></div>' +
      '<div class="miniH">📨 대표님 보고서<span class="sp"></span><span class="x">' + esc(b.asOf) + '</span></div>' +
      '<div class="reportCard"><div class="h">BOND & FX REPORT · ' + TVS.dateLabel() + '</div>' +
      '<div class="b">' + esc(b.report.headline) + '</div>' +
      '<div style="font-size:11.2px;line-height:1.6;color:#41504A;margin-top:7px">' + esc(b.report.summary) + '</div>' +
      '<ul>' + b.report.insights.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
      '<div class="actionBox">🎯 <b>오늘의 액션</b> · ' + esc(b.report.action) + '</div>' +
      '<div class="riskBox"><b>⚠️ 리스크</b><br>' + b.report.risks.map(esc).join('<br>') + '</div></div>' +
      approvalBlock('bond', ap);

    show({
      view: 'bond', cls: 'wide', kicker: 'BOND & FX DESK · RATES & CURRENCY',
      title: '🏦 채권·외환 데스크 · 금리·환율 전략',
      sub: esc(briefFirst(b.asOfLabel)) + ' · 금리 → 이자, 환율 → 평균 회귀 · 2인 토론 → 대표 결재',
      body: body,
      foot: '<button class="btn green" style="flex:1" data-go="approve">🗂️ 결재함</button>' +
        '<button class="btn ghost" data-go="re">🏢 부동산</button>' +
        '<button class="btn ghost" data-go="stock">📈 주식</button>',
      after: function () { bindApproval('bond'); bindFoot(); }
    });
  }

  /* ============================================================
     🪙 원자재 본부 — 금·은·구리·유가
     ============================================================ */
  function openCommodity() {
    var c = (typeof COMMODITY_DESK !== 'undefined' && COMMODITY_DESK) ? COMMODITY_DESK : null;
    if (!c) { toast('원자재 데이터를 불러오지 못했습니다', '🪙'); return; }
    var ap = TVS.approvalOf('cmdty');
    var fg = TVS.fearGreed();
    var people = ['cmdchair', 'cmdmetal'].map(function (id) {
      for (var i = 0; i < STAFF.length; i++) if (STAFF[i].id === id) return STAFF[i];
    });
    var e = c.energy;
    var body =
      '<div class="placeHero"><div class="em">🪙</div><div class="tx">' +
      '<div class="k">COMMODITY DESK · CHAIR + PRECIOUS METALS & ENERGY</div>' +
      '<div class="a">원자재 본부 <em>금·은·구리·WTI — 인플레 헤지인가, 경기 순환인가</em></div>' +
      '<div class="b">' + people.map(function (p) { return p.name; }).join(' · ') +
      ' — 국제 시세와 원화 환산, 2026년 고점 대비 위치를 함께 놓고 “지금 담아도 버틸 비중”을 정합니다.</div>' +
      '</div></div>' +
      briefCardHtml('🪙', '오늘의 국제 시세 기준', c.asOfLabel) +
      '<div class="miniH">🌐 오늘의 국제 시세<span class="sp"></span><span class="x">' + esc(briefFirst(c.asOfLabel)) + '</span></div>' +
      '<div class="cmdGrid">' + c.markets.map(function (m) {
        return '<div class="cmdCard ' + (m.up ? 'u' : 'd') + '">' +
          '<div class="k">' + m.emoji + ' ' + esc(m.sym || '') + '</div>' +
          '<div class="nm">' + esc(m.name) + '<span>' + esc(m.en) + '</span></div>' +
          '<div class="v">' + esc(m.last) + '<small>' + esc(m.unit || '') + '</small></div>' +
          '<div class="c ' + (m.up ? 'u' : 'd') + '">' + esc(m.chg) + '</div>' +
          '<div class="n">' + esc(m.note) + '</div>' +
          '<div class="kr">' + esc(m.kr) + ' · ' + esc(m.extra) + '</div></div>';
      }).join('') + '</div>' +
      '<div class="pat" style="margin-top:8px"><div class="en">🛢️ 브렌트 ' + esc(e.brent) +
      ' <b class="' + (e.brentUp ? 'up' : 'down') + '">' + esc(e.brentChg) + '</b> · 두바이 ' + esc(e.dubai) +
      ' <b class="' + (e.dubaiUp ? 'up' : 'down') + '">' + esc(e.dubaiChg) + '</b></div>' +
      '<div class="ko">' + esc(e.note) + '</div></div>' +
      '<div class="miniH">🇰🇷 원화 환산 — 국내에서 살 때<span class="sp"></span><span class="x">KRX 금시장 · 매매기준율</span></div>' +
      '<div class="kv">' +
      '<div class="c"><div class="l">금 1g (KRX)</div><div class="v">' + esc(c.krx.gold) + '</div><div class="d">KRX 최근 종가 · 고점 대비 ' + esc(c.levels[0] ? c.levels[0].from : '') + '</div></div>' +
      '<div class="c"><div class="l">금 한 돈 (3.75g)</div><div class="v">' + esc(c.krx.goldDon) + '</div><div class="d">세공비·부가세 별도</div></div>' +
      '<div class="c"><div class="l">은 1g</div><div class="v">' + esc(c.krx.silverG) + '</div><div class="d down">국제 은 환산 참고값</div></div>' +
      '<div class="c"><div class="l">원·달러</div><div class="v">' + esc(c.krx.fx) + '</div><div class="d">서울·역외 최근 종가</div></div>' +
      '</div>' +
      '<div style="font-size:9.6px;color:var(--muted);margin-top:5px">* ' + esc(c.krx.note) + '</div>' +
      '<div class="miniH">📉 2026년 고점 대비 — “싸다”를 숫자로<span class="sp"></span><span class="x">1월·9월 고점 기준</span></div>' +
      '<table class="rulerT"><tr><th>자산</th><th>2026 고점</th><th>현재</th><th>고점 대비</th><th>전년 대비</th></tr>' +
      c.levels.map(function (r) {
        return '<tr><td><b>' + esc(r.name) + '</b><br><span class="cd">' + esc(r.note) + '</span></td>' +
          '<td>' + esc(r.high) + '</td><td class="' + (r.cheap ? 'up' : 'down') + '">' + esc(r.now) + '</td>' +
          '<td class="down">' + esc(r.from) + '</td><td class="' + (String(r.year).charAt(0) === '−' || String(r.year).charAt(0) === '-' ? 'down' : 'up') + '">' + esc(r.year) + '</td></tr>';
      }).join('') + '</table>' +
      '<div class="riskBox" style="margin-top:8px"><b>읽는 법</b> — 고점 대비 낙폭이 크다는 것과 지금이 바닥이라는 것은 다릅니다. 금·은은 금리와 달러(미 10년 5.21%, 실질 3.01%, 달러인덱스 107.45)가, 구리는 LME 재고(347,125t·공식 12,100달러·Closing 12,481.50달러)와 미국 정제 구리 15% 관세(1/1 발효)·중국 재고 흐름이, 유가는 공급(1/2 오후 미·이스라엘 이란 대규모 공습 재개·이란 걸프 미군기지 보복·IRGC 페르시아만·오만해 유조선 접안 금지(22:30 KST 발효)·주말 24시간 WTI 85~87달러·브렌트 94~95달러·1/3 테헤란 회의(개최 미확인)·1/1부 휘발유 최고가격 해제·미 SPR 2억 5,570만 배럴 사상 최저·2027 공급 과잉 전망)이 방향을 정합니다.</div>' +
      '<div class="cmdDrv">' + c.drivers.map(function (d) {
        return '<div class="pat"><div class="en">' + d.emoji + ' ' + esc(d.k) + '<br><b>' + esc(d.v) + '</b></div>' +
          '<div class="ko">' + esc(d.d) + '</div></div>';
      }).join('') + '</div>' +
      '<div class="pat" style="margin-top:8px"><div class="en">😱 시장 심리 — CNN 공포·탐욕 ' + fg.shown + ' · ' + esc(fg.ratingKo) + '</div>' +
      '<div class="ko">주식 심리 지표지만 원자재 역발상 판단에 같이 봅니다. 심리가 꺾인 자리에서 금이 먼저 반등하는 경우가 많습니다.' +
      (fg.updatedAt ? ' (' + esc(fg.updatedAt) + ')' : '') + '</div></div>' +
      '<div class="miniH">🔥 2인 토론 — ' + esc(c.debate.topic) + '<span class="sp"></span><span class="x">의장 vs 귀금속·에너지</span></div>' +
      '<div class="debate">' + c.debate.lines.map(function (ln) {
        var st = null;
        for (var i = 0; i < STAFF.length; i++) if (STAFF[i].id === ln[0]) st = STAFF[i];
        return '<div class="row"><img src="' + PORTRAITS[st.photo] + '" alt="">' +
          '<div class="tx"><div class="hd"><span class="nm">' + st.name + '</span>' +
          '<span class="st ' + (ln[0] === 'cmdchair' ? 'pro' : 'con') + '">' + (ln[0] === 'cmdchair' ? '인플레 헤지' : '경기·에너지') + '</span></div>' +
          '<div class="e">' + esc(ln[1]) + '</div></div></div>';
      }).join('') + '</div>' +
      '<div class="miniH">🧾 토론 결론<span class="sp"></span><span class="x">의장 정리</span></div>' +
      '<div class="reportCard"><div class="h">DEBATE SUMMARY</div><div class="b">' + esc(c.debate.summary) + '</div></div>' +
      '<div class="miniH">📨 대표님 보고서<span class="sp"></span><span class="x">' + esc(c.asOf) + '</span></div>' +
      '<div class="reportCard"><div class="h">COMMODITY REPORT · ' + TVS.dateLabel() + '</div>' +
      '<div class="b">' + esc(c.report.headline) + '</div>' +
      '<div style="font-size:11.2px;line-height:1.6;color:#41504A;margin-top:7px">' + esc(c.report.summary) + '</div>' +
      '<ul>' + c.report.insights.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
      '<div class="actionBox">🎯 <b>오늘의 액션</b> · ' + esc(c.report.action) + '</div>' +
      '<div class="riskBox"><b>⚠️ 리스크</b><br>' + c.report.risks.map(esc).join('<br>') + '</div></div>' +
      '<div class="miniH">🧷 원자재 상품 — 국내 상장<span class="sp"></span><span class="x">국내 12/30 종가(15:30·1/2 주말 휴장) · 미국 12/31 마감 · 도쿄 12/30 대납 닛케이 61,060.46 +0.50% · 1/2 16:03 비트코인 63,776,000원 −0.97% · 1/2 오후 미·이스라엘 이란 대규모 공습 재개·이란 걸프 미군기지 보복·IRGC 유조선 접안 금지(22:30 KST 발효) · 1/1 12월 수출 1,413억 달러 +103.3% · 삼성전자 176,100 −2.76%·SK하이닉스 1,124,000 −2.85% · 코스피 5,177.80 −1.16%·코스닥 779.11 +2.27% · 뉴욕 다우 49,520.78 −0.88%·나스닥 24,493.17 −0.96%</span></div>' +
      '<table class="stkTable"><tr><th>상품</th><th>시장</th><th>가격</th><th>비고</th></tr>' +
      c.products.map(function (p) {
        return '<tr><td><b>' + esc(p.name) + '</b></td><td><span class="tag">' + esc(p.mkt) + '</span></td>' +
          '<td>' + esc(p.price) + '</td><td><span class="cd">' + esc(p.note) + '</span></td></tr>';
      }).join('') + '</table>' +
      '<div style="font-size:9.6px;color:var(--muted);margin-top:5px">* 출처: ' + esc(c.source) + '. 시세는 참고값이며 투자 판단 자료가 아닙니다.</div>' +
      approvalBlock('cmdty', ap);

    show({
      view: 'cmdty', cls: 'wide', kicker: 'COMMODITY DESK · GOLD · SILVER · COPPER · WTI',
      title: '🪙 원자재 본부 · 금·은·구리·유가 전략',
      sub: esc(briefFirst(c.asOfLabel)) + ' · 2인 토론 → A·B·C안 → 대표 결재',
      body: body,
      foot: '<button class="btn green" style="flex:1" data-go="approve">🗂️ 결재함</button>' +
        '<button class="btn ghost" data-go="bond">🏦 채권·외환</button>' +
        '<button class="btn ghost" data-go="stock">📈 주식</button>',
      after: function () { bindApproval('cmdty'); bindFoot(); }
    });
  }

  /* ============================================================
     📊 트레이딩 플로어
     ============================================================ */
  function openAtrium() {
    var log = (window.TVE && TVE.talkLog) ? TVE.talkLog() : [];
    var recent = log.slice(-6).reverse();
    var body =
      '<div class="placeHero"><div class="em">📊</div><div class="tx">' +
      '<div class="k">TUNNI TRADING FLOOR</div>' +
      '<div class="a">트레이딩 플로어 <em>시세 기둥 · WAR ROOM · 더 플로어 바</em></div>' +
      '<div class="b">다섯 데스크가 시세 기둥 아래에서 섞입니다. 주식 3인, ETF 3인, 부동산 3인, 채권·외환 2인, 원자재 2인이 호가창과 전광판을 보며 짝을 바꿔 토론하고, 대표님도 커피를 들고 합류합니다.</div>' +
      '</div></div>' +
      '<div class="miniH">💬 방금 오간 이야기<span class="sp"></span><span class="x">실시간</span></div>' +
      (recent.length ? '<div class="debate">' + recent.map(function (e) {
        return '<div class="row"><div class="tx"><div class="hd"><span class="nm">' + esc(e.who) + '</span>' +
          '<span class="st mid">' + esc((e.place || '').replace(/^[^ ]+\s/, '')) + '</span></div>' +
          '<div class="e">' + esc(e.text) + '</div></div></div>';
      }).join('') + '</div>' : '<div class="empty">직원들이 자리로 돌아가는 중입니다…</div>') +
      '<div class="miniH">📊 이 플로어에서 열리는 크로스 토의</div>' +
      '<div class="twoCol" style="display:grid;grid-template-columns:1fr 1fr;gap:8px">' +
      [['🎩💼', '가치투자 vs 배당', '유진 · 원이 — “배당은 회사가 좋아서 나오는 것”'],
       ['🚀📊', '성장주 vs 부동산', '장원영 · 민주 — 레버리지와 금리의 대화'],
       ['🧐🏙️', '역발상 vs 규제', '채원 · 카리나 — “떨어지는 칼은 잡지 않는다”'],
       ['🌏🧾🧮', '커피타임 세제 회의', '레이 · 리브 · 제나 — 이자와 세후 수익'],
       ['👑', '대표 합류 대화', '이투니 대표가 커피를 들고 다섯 본부에 직접 묻습니다'],
       ['🪙🛢️', '금 vs 유가', '메이 · 홍은채 — 인플레 헤지와 공급 충격의 줄다리기']].map(function (x) {
        return '<div class="pat"><div class="en">' + x[0] + ' ' + x[1] + '</div><div class="ko">' + x[2] + '</div></div>';
      }).join('') + '</div>' +
      '<div class="note" style="margin-top:10px">화면 속 13인은 지금도 계속 걷고, 모이고, 토론합니다. 바닥을 탭하면 대표님이 그 자리로 걸어갑니다.</div>';
    show({
      view: 'atrium', cls: 'wide', kicker: 'THE FLOOR · CROSS DISCUSSION',
      title: '📊 트레이딩 플로어',
      sub: '시세 기둥 아래, 다섯 본부가 만나는 곳 · 실시간 토의 로그',
      body: body,
      foot: '<button class="btn green" style="flex:1" data-go="stock">📈 주식</button>' +
        '<button class="btn ghost" data-go="etf">💰 ETF</button>' +
        '<button class="btn ghost" data-go="re">🏢 부동산</button>' +
        '<button class="btn ghost" data-go="cmdty">🪙 원자재</button>',
      after: bindFoot
    });
  }

  /* ============================================================
     ☕ 라운지 · 쉼터
     ============================================================ */
  function openLounge() {
    var L = (typeof LOUNGE !== 'undefined' && LOUNGE) ? LOUNGE : null;
    var lv = (window.TVE && TVE.lounge) ? TVE.lounge() : null;
    if (!L || !lv) { toast('라운지 정보를 불러오지 못했습니다', '☕'); return; }
    var here = lv.resting.length;
    var byId = {};
    lv.idle.concat(lv.resting).forEach(function (r) { byId[r.id] = r; });
    var body =
      '<div class="placeHero"><div class="em">☕</div><div class="tx">' +
      '<div class="k">COFFEE LOUNGE · 5-MINUTE BREAK</div>' +
      '<div class="a">☕ 라운지 · 쉼터 <em>커피 · 소파 · 5분의 여백</em></div>' +
      '<div class="b">주식 본부와 부동산 본부 사이, 트레이딩 플로어 아래쪽의 작은 쉼터입니다. 13명이 번갈아 내려와 커피를 들고 5분씩 숨을 돌리고 올라갑니다. 결재와 리밸런싱은 여기서 하지 않습니다.</div>' +
      '</div></div>' +
      '<div class="lngNow">' +
      '<div class="c"><div class="v">' + here + '<small>/' + lv.maxRest + '</small></div><div class="l">지금 쉬는 중</div></div>' +
      '<div class="c"><div class="v">' + lv.seats + '<small>석</small></div><div class="l">라운지 자리</div></div>' +
      '<div class="c"><div class="v">' + (13 - here) + '<small>인</small></div><div class="l">데스크 근무</div></div>' +
      '<div class="c"><div class="v" style="font-size:14px">' + (lv.vipHere ? '☕ 대표님' : '—') + '</div><div class="l">대표님 위치</div></div></div>' +
      '<div class="miniH">☕ 커피 바<span class="sp"></span><span class="x">' + esc(lv.hours) + '</span></div>' +
      '<div class="lngMenu">' + L.menu.map(function (m) {
        return '<div class="mi"><div class="nm">' + esc(m.k) + '<span>' + esc(m.en) + '</span></div><div class="nt">' + esc(m.note) + '</div></div>';
      }).join('') + '</div>' +
      '<div class="miniH">🪑 자리 배치<span class="sp"></span><span class="x">바 3 · 소파 3</span></div>' +
      '<div class="lngSeats">' + lv.spots.map(function (sp) {
        var kk = sp.kind === 'bar' ? '바 스툴' : sp.kind === 'table' ? '소파 테이블' : '소파';
        return '<div class="seat' + (sp.who ? ' on' : '') + '"><div class="k">' + (sp.kind === 'bar' ? '🪑' : '🛋️') + ' ' + kk + '</div>' +
          '<div class="w">' + (sp.who ? esc(sp.who) : '<span class="free">비어 있음</span>') + '</div></div>';
      }).join('') + '</div>' +
      '<div class="miniH">👥 지금 라운지에 있는 사람<span class="sp"></span><span class="x">실시간</span></div>' +
      (here ? '<div class="lngLive">' + lv.resting.map(function (r) {
        return '<div class="row"><img src="' + PORTRAITS[r.photo] + '" alt=""><div class="tx">' +
          '<div class="hd"><span class="nm">' + esc(r.name) + '</span><span class="st pro">☕ ' + (r.left != null ? r.left + '초' : '자리로 이동') + '</span></div>' +
          '<div class="e">' + esc(r.say || '커피를 들고 자리로 가는 중입니다.') + '</div></div></div>';
      }).join('') + '</div>' : '<div class="empty">지금은 조용합니다. 곧 누군가 내려옵니다.</div>') +
      '<div class="miniH">🏛️ 13인 현황<span class="sp"></span><span class="x">라운지 · 데스크</span></div>' +
      '<div class="lngAll">' + STAFF.map(function (st) {
        var r = byId[st.id];
        var live = (window.TVE && TVE.staffStatus) ? TVE.staffStatus(st.id) : null;
        var txt = (r && r.resting) ? '☕ 라운지에서 휴식 중' : (live ? live.text : '업무 중');
        return '<div class="row' + (r && r.resting ? ' on' : '') + '"><span class="dot" style="background:' + st.color + '"></span>' +
          '<span class="nm">' + esc(st.name) + '</span><span class="t">' + esc(txt) + '</span></div>';
      }).join('') + '</div>' +
      '<div class="pat" style="margin-top:10px"><div class="en">☕ 하우스 룰</div><div class="ko">' + esc(lv.rule) + ' · ' + esc(lv.hours) + '</div></div>';
    show({
      view: 'lounge', cls: 'wide', kicker: 'COFFEE LOUNGE · REST & RESET',
      title: '☕ 라운지 · 쉼터',
      sub: '주식·부동산 본부 사이 · 13인 자율 휴식 · 커피 한 잔 하고 다시 데스크로',
      body: body,
      foot: '<button class="btn amber" style="flex:1" data-lng-go>☕ 대표님도 라운지로</button>' +
        '<button class="btn ghost" data-go="approve">🗂️ 결재함</button>',
      after: function () {
        var go = document.querySelector('[data-lng-go]');
        if (go) go.onclick = function () {
          var ok = (window.TVE && TVE.sendVipToLounge) ? TVE.sendVipToLounge(0) : false;
          close();
          if (window.TVE) TVE.focusRoom('lounge');
          toast(ok ? '대표님이 라운지로 내려갑니다 ☕' : '라운지 자리를 찾지 못했습니다', '☕');
        };
        bindFoot();
      }
    });
  }

  /* ============================================================
     👑 대표실 — 결재함
     ============================================================ */
  /* 결재 카드의 긴 요약문(‘ / ’ 구간 구분)은 불릿으로 나춰 읽기 쉽게 */
  function subHtml(s) {
    var parts = briefParts(s);
    if (parts.length > 2 && String(s).length > 220) {
      return '<ul class="subBullets">' + parts.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>';
    }
    return esc(s);
  }
  function openCEO() {
    var b = TVS.briefing();
    var pend = TVS.pendingCount(), appr = TVS.approvedCount();
    var body =
      '<div class="placeHero"><div class="em">👑</div><div class="tx">' +
      '<div class="k">CEO SUITE · APPROVAL HUB</div>' +
      '<div class="a">투니 대표실 <em>결재 · 보고 수신 허브</em></div>' +
      '<div class="b">다섯 본부의 보고가 여기로 모입니다. 승인하면 그대로 실행되고, 보류·수정 요청은 본부로 되돌아갑니다.</div>' +
      '</div></div>' +
      '<div class="briefSummary" style="margin-top:12px">' +
      '<div class="c"><div class="v">' + pend + '</div><div class="l">결재 대기</div></div>' +
      '<div class="c"><div class="v">' + appr + '</div><div class="l">승인 완료</div></div>' +
      '<div class="c"><div class="v">' + (5 - pend - appr) + '</div><div class="l">보류·수정</div></div></div>' +
      '<div class="miniH">🗂️ 오늘의 결재<span class="sp"></span><span class="x">' + TVS.dateLabel() + '</span></div>' +
      b.map(function (x) {
        var ap = x.approval;
        var plan = ap.plan || TVS.planOf(x.id);
        var memoHtml = ap.memo ? '<div class="memo"><b>대표 지시</b> · ' + esc(ap.memo) + '</div>' : '';
        var pickHtml = '<div class="planMini">' + planChips(x.id, plan) + '</div>';
        var acts = ap.status === 'pending'
          ? '<div class="acts"><button class="btn green"' + (plan ? '' : ' disabled') + ' data-ceo-ap="' + x.id + '|approved" data-plan-btn="' + x.id + '">' +
            (plan ? '✅ ' + plan + '안 승인' : '안 선택 후 승인') + '</button>' +
            '<button class="btn ghost" data-ceo-ap="' + x.id + '|hold">⏸ 보류</button>' +
            '<button class="btn ghost" data-ceo-ap="' + x.id + '|revise">✏️ 수정</button>' +
            '<button class="btn ghost" data-open="' + x.id + '" style="margin-left:auto">보고서 ›</button></div>'
          : '<div class="acts"><button class="btn ghost" data-ceo-ap="' + x.id + '|pending">↩ 결재 취소</button>' +
            '<button class="btn ghost" data-open="' + x.id + '" style="margin-left:auto">보고서 ›</button></div>';
        return '<div class="approveItem" data-desk="' + x.id + '"><div class="hd"><span class="em">' + x.emoji + '</span><span class="nm">' + x.name + '</span>' +
          '<span class="sp"></span>' + statusPill(ap.status) + '</div>' +
          '<div class="hl">' + esc(x.headline) + '</div><div class="sub">' + subHtml(x.sub) + '</div>' +
          (ap.status === 'approved' && plan ? '<div class="sub"><b>승인 ' + plan + '안</b> · ' + esc((TVS.planInfo(x.id, plan) || {}).name || '') + '</div>' : '') +
          pickHtml + memoHtml + acts + '</div>';
      }).join('') +
      '<div class="miniH">✍️ 오늘의 지시<span class="sp"></span><span class="x">다섯 본부에 전달</span></div>' +
      '<textarea class="memoIn" id="ceoMemo" style="height:70px" placeholder="예: 이번 주는 배당 C안 중심으로, 부동산은 안양 동안구만 보자."></textarea>' +
      '<div class="apprBar"><button class="btn amber" id="ceoMemoSend" style="flex:1">📣 지시 전달</button></div>' +
      (S.ceoMemo && S.ceoMemo.length ? '<div style="margin-top:10px">' + S.ceoMemo.slice(-3).reverse().map(function (m) {
        return '<div class="histRow"><span class="d">' + m.date.slice(5) + '</span><span class="t">' + esc(m.text) + '</span></div>';
      }).join('') + '</div>' : '') +
      '<div class="miniH">📜 최근 결재 이력</div>' +
      (S.history && S.history.length ? S.history.slice(-5).reverse().map(function (h) {
        return '<div class="histRow"><span class="d">' + h.date.slice(5) + '</span><span class="t">' + TVS.DESK_META[h.desk].name + ' · ' + TVS.statusKo(h.status) + (h.plan ? ' · ' + h.plan + '안' : '') + '</span>' +
          '<span style="color:#7C8B85">' + (h.memo ? esc(h.memo) : '') + '</span></div>';
      }).join('') : '<div class="empty">아직 결재 이력이 없습니다</div>');

    show({
      view: 'ceo', cls: 'wide', kicker: 'CEO SUITE · APPROVAL HUB',
      title: '👑 투니 대표실 · 결재함',
      sub: TVS.dateLabel() + ' · 결재 대기 ' + pend + '건 · 승인 ' + appr + '건',
      body: body,
      foot: '<button class="btn green" style="flex:1" data-go="stock">📈 주식 보고</button>' +
        '<button class="btn ghost" data-go="etf">💰 ETF</button>' +
        '<button class="btn ghost" data-go="re">🏢 부동산</button>' +
        '<button class="btn ghost" data-go="bond">🏦 채권·외환</button>' +
        '<button class="btn ghost" data-go="cmdty">🪙 원자재</button>',
      after: function () {
        bindFoot();
        shBody.querySelectorAll('.approveItem').forEach(function (item) {
          bindPlanChips(item.getAttribute('data-desk'), function () { openCEO(); }, item);
        });
        shBody.querySelectorAll('[data-ceo-ap]').forEach(function (el) {
          el.onclick = function () {
            var parts = el.getAttribute('data-ceo-ap').split('|');
            var plan = TVS.planOf(parts[0]);
            if (parts[1] === 'approved' && !plan) { toast('A·B·C안 중 하나를 먼저 선택해 주세요', '🗂️'); return; }
            TVS.setApproval(parts[0], parts[1], '', plan);
            renderSide();
            sfx(parts[1] === 'approved' ? 'ok' : 'no');
            toast(TVS.DESK_META[parts[0]].name + (parts[1] === 'approved' && plan ? ' · <b>' + plan + '안</b>' : '') + ' · <b>' + TVS.statusKo(parts[1]) + '</b>', parts[1] === 'approved' ? '✅' : '🗂️');
            openCEO();
          };
        });
        shBody.querySelectorAll('[data-open]').forEach(function (el) {
          el.onclick = function () { openRoom(el.getAttribute('data-open')); };
        });
        var send = $('ceoMemoSend');
        if (send) send.onclick = function () {
          var v = ($('ceoMemo') && $('ceoMemo').value || '').trim();
          if (!v) { toast('전달할 지시를 적어 주세요', '✍️'); return; }
          TVS.ceoMemoAdd(v);
          renderSide();
          sfx('ok');
          toast('지시를 다섯 본부에 전달했습니다', '📣');
          openCEO();
        };
      }
    });
  }

  /* ============================================================
     STAFF
     ============================================================ */
  function openStaff(id) {
    var st = null;
    for (var i = 0; i < STAFF.length; i++) if (STAFF[i].id === id) st = STAFF[i];
    if (!st) return;
    var live = (window.TVE && TVE.staffStatus) ? TVE.staffStatus(id) : null;
    var deskMeta = TVS.DESK_META[st.desk];
    var body =
      '<div class="staffHero"><img src="' + PORTRAITS[st.photo] + '" alt="">' +
      '<div class="tx"><div class="r">' + esc(st.role) + ' · ' + deskMeta.name + '</div>' +
      '<div class="n">' + st.name + '<em>' + st.en + '</em></div>' +
      '<div class="b">' + esc(st.bio) + '</div></div></div>' +
      '<div class="liveNow"><span class="d"></span><span>' + (live ? esc(live.text) : '홈 좌석에서 분석 중') + '</span></div>' +
      '<div class="kv" style="margin-top:12px">' + st.stats.map(function (s) {
        return '<div class="c"><div class="l">' + s[0] + '</div><div class="v" style="font-size:14px">' + s[1] + '</div></div>';
      }).join('') + '</div>' +
      '<div class="miniH">📌 오늘의 작업</div>' +
      st.todo.map(function (t, k) {
        return '<div class="todo' + (k === 0 ? ' done' : '') + '"><div class="c">' + (k === 0 ? '✓' : '') + '</div>' +
          '<div class="tx"><div class="t">' + esc(t[0]) + '</div><div class="s">' + esc(t[1]) + '</div></div></div>';
      }).join('') +
      '<div class="pat" style="margin-top:12px"><div class="en">' + esc(st.quote) + '</div></div>' +
      '<div class="miniH">🏛️ 소속 본부</div>' +
      '<div class="pat"><div class="en">' + deskMeta.emoji + ' ' + deskMeta.name + ' · ' + esc(st.tag) + '</div>' +
      '<div class="ko">이 본부의 다른 전문가와 수시로 모여 토론합니다.</div></div>';
    show({
      view: 'staff', kicker: deskMeta.name.toUpperCase() + ' · TEAM',
      title: st.emoji + ' ' + st.name + ' <em style="font-style:normal;font-size:12px;color:#7C8B85">' + st.en + '</em>',
      sub: st.role + ' · ' + st.tag,
      body: body,
      foot: '<button class="btn green" style="flex:1" data-go="' + st.desk + '">' + deskMeta.emoji + ' ' + deskMeta.name + ' 열기</button>' +
        '<button class="btn ghost" data-go="ceo">🗂️ 결재함</button>',
      after: bindFoot
    });
  }

  /* ============================================================
     📊 모의투자 시뮬레이터 (가상 시장 연동 · 스트레스 테스트)
     ============================================================ */
  var simStress = { fx: 0, rate: 0, eq: 0 };
  function sWon(n) { var v = Math.round(n); return (v > 0 ? '+' : v < 0 ? '−' : '') + money(Math.abs(v)) + '원'; }
  function sPct(n, d) { return (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n).toFixed(d == null ? 1 : d) + '%'; }
  function sWonPlain(n) { return money(Math.round(n)) + '원'; }
  function sEok(n) { var v = Math.abs(n); return v >= 1e8 ? (n / 1e8).toFixed(2) + '억' : money(Math.round(n / 1e4)) + '만'; }
  function sFxV(v) { return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v) + '원'; }
  function sRateV(v) { return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1) + '%p'; }
  function sEqV(v) { return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v) + '%'; }
  function simPriceTxt(a) {
    if (!a) return '';
    if (a.quote === 'USD') return '$' + (a.price >= 1000 ? money(Math.round(a.price)) : a.price.toFixed(2));
    if (a.quote === 'JPY') return money(Math.round(a.krwPrice)) + '원/100¥';
    if (a.id === 'GOLD' || a.id === 'SILVER') return (a.id === 'SILVER' ? a.price.toFixed(1) : money(Math.round(a.price))) + '원/g';
    return money(Math.round(a.price)) + '원';
  }
  function simUnitTxt(a, u) {
    if (!u) return '0';
    if (a.id === 'USD') return money(Math.round(u)) + '$';
    if (a.id === 'JPY') return money(Math.round(u)) + '×100¥';
    if (a.id === 'GOLD' || a.id === 'SILVER') return (Math.round(u * 100) / 100).toFixed(2) + 'g';
    if (a.id === 'BTC') return (Math.round(u * 100000) / 100000).toFixed(5) + 'BTC';
    if (a.id === 'NASDAQ' || a.id === 'SOX') return (Math.round(u * 100) / 100).toFixed(2) + 'pt';
    if (a.quote === 'USD') return u.toFixed(2) + '주';
    return money(Math.round(u)) + '주';
  }
  function simSeedHtml(ev) {
    var p = ev.principal, opts = [[50000000, '5천만 원'], [100000000, '1억 원'], [300000000, '3억 원']];
    return '<div class="simSeedChips">' + opts.map(function (o) {
      return '<button class="simSeedBtn' + (p === o[0] ? ' on' : '') + '" data-seed="' + o[0] + '">' + o[1] + '</button>';
    }).join('') + '</div>' +
      '<div class="simSeedCustom"><span>직접 입력</span><input id="simSeedIn" type="number" min="1000" max="1000000" step="500" value="' + Math.round(p / 10000) + '"><span class="u">만원</span></div>';
  }
  function simPresetsHtml(ev) {
    return SIM_PRESETS.map(function (p) {
      var ws = Object.keys(p.weights).map(function (k) {
        var a = null;
        for (var i = 0; i < SIM_UNIVERSE.length; i++) if (SIM_UNIVERSE[i].id === k) a = SIM_UNIVERSE[i];
        return (a ? a.name.replace(/\(.*\)/, '') : k) + ' ' + p.weights[k] + '%';
      }).join(' · ');
      return '<button class="simPre' + (ev.preset === p.id ? ' on' : '') + '" data-preset="' + p.id + '">' +
        '<div class="hd"><span class="e">' + p.emoji + '</span><b>' + esc(p.name) + '</b><i>' + esc(p.sub) + '</i></div>' +
        '<div class="d">' + esc(p.desc) + '</div><div class="w">' + esc(ws) + '</div></button>';
    }).join('');
  }
  function simSumHtml(ev) {
    var sum = ev.sumW, ok = sum === 100;
    return '<div class="simSumRow' + (ok ? '' : ' warn') + '"><span class="lb">비중 합계</span><b>' + sum + '%</b>' +
      (ok ? '<span class="ok">✓ 100% — 전액 투자</span>' : '<span class="bad">' + (sum < 100 ? '현금 ' + (100 - sum) + '% 미투자' : '100% 초과 — ' + (sum - 100) + '% 초과') + '</span>') +
      '<button class="btn sm ghost" id="simAutoBal">100% 자동 보정</button></div>';
  }
  function simWListHtml(ev) {
    var rows = {};
    ev.rows.forEach(function (r) { rows[r.id] = r; });
    var html = '';
    TVS.SIM_GROUPS.forEach(function (g) {
      var items = SIM_UNIVERSE.filter(function (u) { return u.group === g.id; });
      if (!items.length) return;
      html += '<div class="simWGroup"><div class="gh">' + g.emoji + ' ' + esc(g.name) + '</div>';
      items.forEach(function (u) {
        var r = rows[u.id], w = r ? r.weight : 0, y = r ? r.yieldPct : 0;
        html += '<div class="simWRow" data-wrow="' + u.id + '">' +
          '<div class="nm"><span class="e">' + u.emoji + '</span><div class="tx"><b>' + esc(u.name) + '</b><small>' + esc(u.full) + ' · 배당 ' + y.toFixed(2) + '%' + (r ? ' · ' + simPriceTxt(r.a) : '') + '</small></div></div>' +
          '<div class="ctl"><input type="range" min="0" max="100" step="1" value="' + w + '" data-wrange="' + u.id + '" aria-label="' + esc(u.name) + ' 비중">' +
          '<div class="nw"><input type="number" min="0" max="100" step="1" value="' + w + '" data-wnum="' + u.id + '"><span>%</span></div></div></div>';
      });
      html += '</div>';
    });
    return html;
  }
  function simKpiHtml(ev) {
    var plCls = ev.pl > 0 ? 'up' : ev.pl < 0 ? 'down' : '';
    return '<div class="simKpi">' +
      '<div class="c big"><div class="l">총 평가금액</div><div class="v">' + sWonPlain(ev.total) + '</div>' +
      '<div class="d ' + plCls + '">매입 ' + sWonPlain(ev.principal) + ' 대비 ' + sWon(ev.pl) + ' (' + sPct(ev.plPct, 2) + ')</div></div>' +
      '<div class="c"><div class="l">기대 연 배당금</div><div class="v">' + sWonPlain(ev.annualDiv) + '</div><div class="d">세전 · 현재 시세·배당률 기준</div></div>' +
      '<div class="c"><div class="l">월 평균 배당</div><div class="v">' + sWonPlain(ev.monthlyDiv) + '</div><div class="d">연 배당 ÷ 12</div></div>' +
      '<div class="c"><div class="l">가중 배당률</div><div class="v">' + ev.wYield.toFixed(2) + '<small>%</small></div><div class="d">포트폴리오 평균</div></div>' +
      '</div>';
  }
  function simCcyHtml(ev) {
    var bar = TVS.SIM_CCY.map(function (c) {
      var p = ev.ccyPct[c.id] || 0;
      return p > 0.05 ? '<i style="width:' + p.toFixed(2) + '%;background:' + c.color + '"></i>' : '';
    }).join('');
    var leg = TVS.SIM_CCY.map(function (c) {
      var p = ev.ccyPct[c.id] || 0;
      return '<div class="lg"><span class="sw" style="background:' + c.color + '"></span><span class="n">' + c.name + '</span><b>' + p.toFixed(1) + '%</b><small>' + sEok(ev.ccyVal[c.id] || 0) + '원</small></div>';
    }).join('');
    return '<div class="simCcyBar">' + bar + '</div><div class="simCcyLeg">' + leg + '</div>';
  }
  function simStressSlidersHtml() {
    return '<div class="simStRow"><div class="hd"><span>💱 원/달러 환율 변동</span><b id="stFxV">' + sFxV(simStress.fx) + '</b></div>' +
      '<input type="range" id="stFx" min="-100" max="100" step="5" value="' + simStress.fx + '">' +
      '<div class="ends"><span>−100원</span><span>현재</span><span>+100원</span></div></div>' +
      '<div class="simStRow"><div class="hd"><span>🏦 금리 충격</span><b id="stRateV">' + sRateV(simStress.rate) + '</b></div>' +
      '<input type="range" id="stRate" min="-1" max="1" step="0.1" value="' + simStress.rate + '">' +
      '<div class="ends"><span>−1.0%p</span><span>0</span><span>+1.0%p</span></div></div>' +
      '<div class="simStRow"><div class="hd"><span>📈 주식시장 변동</span><b id="stEqV">' + sEqV(simStress.eq) + '</b></div>' +
      '<input type="range" id="stEq" min="-20" max="20" step="1" value="' + simStress.eq + '">' +
      '<div class="ends"><span>−20%</span><span>0</span><span>+20%</span></div></div>' +
      '<div class="simStReset"><button class="btn sm ghost" id="simStressReset">↺ 충격 초기화</button></div>';
  }
  function simStressOutHtml(ev) {
    var st = ev.st, cls = st.delta > 0 ? 'up' : st.delta < 0 ? 'down' : '';
    var bufTxt;
    if (st.riskDelta < 0 && st.defDelta > 0) {
      if (st.buffer >= 100) bufTxt = '위험자산 손실 ' + sWon(st.riskDelta) + '를 모두 상쇄하고도 ' + sWon(st.delta) + ' 남았습니다';
      else bufTxt = '위험자산 손실의 <b>' + st.buffer.toFixed(0) + '%</b> 상쇄 — 방어자산이 ' + sWon(st.defDelta) + ' 버텼습니다';
    }
    else if (st.defDelta > 0) bufTxt = '방어 자산이 <b>' + sWon(st.defDelta) + '</b> 더했습니다';
    else if (st.defDelta < 0) bufTxt = '방어 자산도 ' + sWon(st.defDelta) + ' — 금리·환율 충격이 컸습니다';
    else bufTxt = '충격 없는 기준 상태 — 슬라이더를 움직여 보세요';
    return '<div class="simStOut ' + cls + '">' +
      '<div class="lbl">충격 후 예상 총 평가금액</div>' +
      '<div class="row1"><span class="big">' + sWonPlain(st.total) + '</span><span class="chg ' + cls + '">' + sWon(st.delta) + ' (' + sPct(st.pct, 2) + ')</span></div>' +
      '<div class="sub">' +
      '<div class="c"><div class="l">충격 전 대비</div><div class="v ' + cls + '">' + sPct(st.pct, 2) + '</div></div>' +
      '<div class="c"><div class="l">방어 자산 비중</div><div class="v">' + st.defPct.toFixed(1) + '%</div></div>' +
      '<div class="c"><div class="l">방어 자산 손익</div><div class="v ' + (st.defDelta > 0 ? 'up' : st.defDelta < 0 ? 'down' : '') + '">' + sWon(st.defDelta) + '</div></div>' +
      '<div class="c"><div class="l">민감도 (금리 1%p↑ · β)</div><div class="v">' + sPct(ev.portRate) + ' · ' + ev.portBeta.toFixed(2) + '</div></div>' +
      '</div>' +
      '<div class="simBuf">🛡️ <b>방어 자산(달러·SGOV·금) 완충</b> — ' + bufTxt + '</div>' +
      '<div class="simBuf why">💱 원·달러 ' + (ev.fx.usd + st.fx).toFixed(1) + '원 (기준 ' + ev.fx.usd + ') · 원·엔 ' + (ev.fx.jpy + st.fx * 0.5).toFixed(1) + '원 (기준 ' + ev.fx.jpy + ') · 배당 ' + sWonPlain(ev.annualDiv) + '은 시세 충격과 별개로 그대로 가정</div>' +
      '</div>';
  }
  function simCmtsHtml(ev) {
    return TVS.simComments(ev).map(function (c) {
      var p = c.person;
      return '<div class="simCmt"><img src="' + (PORTRAITS[p.photo] || '') + '" alt="' + esc(p.name) + '"><div><div class="nm">' + esc(p.name) + ' <small>' + esc(p.role || '') + '</small></div><div class="tx">' + esc(c.text) + '</div></div></div>';
    }).join('');
  }
  function simTableHtml(ev) {
    var rows = ev.rows.filter(function (r) { return r.weight > 0 || r.value > 0; });
    if (!rows.length) return '<div class="note">아직 편입한 자산이 없습니다. 위에서 프리셋을 고르거나 슬라이더로 비중을 정하세요.</div>';
    rows.sort(function (a, b) { return b.value - a.value; });
    var h = '<div class="simTblWrap"><table class="simTbl"><tr><th>자산</th><th class="rt">비중</th><th class="rt">평가금액</th><th class="rt">연 배당</th></tr>';
    rows.forEach(function (r) {
      var a = r.a;
      h += '<tr><td><div class="an"><span class="e">' + a.emoji + '</span><div><b>' + esc(a.name) + '</b><small>' + (a.quote === 'JPY' ? sWonPlain(a.krwPrice) + ' / 100¥' : simPriceTxt(a) + ' → ' + sWonPlain(a.krwPrice)) + ' · ' + simUnitTxt(a, r.units) + '</small></div></div></td>' +
        '<td class="rt"><b>' + r.weight + '%</b><small>현재 ' + r.curPct.toFixed(1) + '%</small></td>' +
        '<td class="rt"><b>' + sWonPlain(r.value) + '</b></td>' +
        '<td class="rt"><b>' + sWonPlain(r.annualDiv) + '</b><small>' + r.yieldPct.toFixed(2) + '%</small></td></tr>';
    });
    if (ev.cash > 0) {
      h += '<tr><td><div class="an"><span class="e">💵</span><div><b>미투자 원화 현금</b><small>비중 합계 ' + ev.sumW + '% — 남은 ' + (100 - ev.sumW) + '%</small></div></div></td>' +
        '<td class="rt"><b>' + (100 - ev.sumW) + '%</b><small>현재 ' + ev.cashPct.toFixed(1) + '%</small></td>' +
        '<td class="rt"><b>' + sWonPlain(ev.cash) + '</b></td><td class="rt"><b>0원</b><small>—</small></td></tr>';
    }
    h += '</table></div>';
    return h;
  }
  function simShellHtml() {
    var ev = TVS.simEvaluate(simStress);
    return '<div class="placeHero"><div class="em">📊</div><div class="tx">' +
      '<div class="k">PAPER PORTFOLIO · 16 ASSETS · 3 PRESETS</div>' +
      '<div class="a">가상 계좌 평가 <em>오늘 실제 시세·환율·배당률 연동</em></div>' +
      '<div class="b">가상 계좌를 오늘자 실제 시세로 평가하고, 환율·금리·주식시장 충격을 즉시 시뮬레이션합니다. · 기준 ' + esc(ev.asOf || TVS.dateLabel()) + '</div>' +
      '</div></div>' +
      '<div class="miniH">💵 가상 시드머니<span class="sp"></span><span class="x">기본 1억 원 · 이 기기에만 저장</span></div>' +
      '<div class="simSeed" id="simSeed"></div>' +
      '<div class="miniH">🧩 투자 유니버스 · 원클릭 프리셋<span class="sp"></span><span class="x">16개 자산 · 비중 합계 100%</span></div>' +
      '<div class="simPresets" id="simPresets"></div>' +
      '<div class="simSum" id="simSum"></div>' +
      '<div class="simWList" id="simWList"></div>' +
      '<div class="miniH">📈 실시간 평가 — 오늘 시세 기준<span class="sp"></span><span class="x">' + esc(ev.entryAsOf || ev.asOf || '') + ' 매수</span></div>' +
      '<div id="simKpi"></div>' +
      '<div class="miniH">🌍 통화별 노출 비중<span class="sp"></span><span class="x">원화 · 달러 · 엔화 · 실물</span></div>' +
      '<div id="simCcy"></div>' +
      '<div class="miniH">⚡ 가상 시장 충격 스트레스 테스트<span class="sp"></span><span class="x">슬라이더 → 즉시 반영</span></div>' +
      '<div class="simStressBox">' + simStressSlidersHtml() + '<div id="simStressOut"></div></div>' +
      '<div class="miniH">🤖 AI 본부장 한 줄 코멘트<span class="sp"></span><span class="x">충격 시나리오 반응</span></div>' +
      '<div class="simCmts" id="simCmts"></div>' +
      '<div class="miniH">📋 보유 자산 · 평가 내역<span class="sp"></span><span class="x">보유 수량 × 오늘 시세</span></div>' +
      '<div id="simTable"></div>' +
      '<div class="note" style="margin-top:10px">* 가상 시뮬레이션입니다. 시세·환율·배당률은 data.js의 TICKER · BOND · COMMODITY_DESK · ETF_TIERS에서 실시간으로 읽으며, 매일 08:30 / 16:00 시세 업데이트 뒤에는 저장된 보유 수량이 새 종가·환율로 자동 재평가됩니다. 비중을 바꾸면 그 시점 시세로 새로 매수합니다. 투자 판단 자료가 아닙니다.</div>';
  }
  function bindSimWeights() {
    var list = $('simWList'); if (!list) return;
    list.querySelectorAll('[data-wrange]').forEach(function (el) {
      var id = el.getAttribute('data-wrange');
      el.oninput = function () {
        var w = Math.max(0, Math.min(100, Math.round(+el.value || 0)));
        TVS.simSetWeight(id, w);
        var n = list.querySelector('[data-wnum="' + id + '"]'); if (n && +n.value !== w) n.value = w;
        refreshSim({ weights: false });
      };
    });
    list.querySelectorAll('[data-wnum]').forEach(function (el) {
      var id = el.getAttribute('data-wnum');
      el.onchange = function () {
        var w = Math.max(0, Math.min(100, Math.round(+el.value || 0)));
        el.value = w;
        TVS.simSetWeight(id, w);
        var r = list.querySelector('[data-wrange="' + id + '"]'); if (r) r.value = w;
        refreshSim({ weights: false });
      };
    });
  }
  function bindSimPresets() {
    var box = $('simPresets'); if (!box) return;
    box.querySelectorAll('[data-preset]').forEach(function (el) {
      el.onclick = function () {
        var id = el.getAttribute('data-preset'), nm = id;
        for (var i = 0; i < SIM_PRESETS.length; i++) if (SIM_PRESETS[i].id === id) nm = SIM_PRESETS[i].name;
        TVS.simApplyPreset(id);
        refreshSim();
        toast('프리셋 <b>' + esc(nm) + '</b> 적용 — 오늘 시세로 새로 매수했습니다', '📊');
      };
    });
  }
  function bindSimSeed() {
    var box = $('simSeed'); if (!box) return;
    box.querySelectorAll('[data-seed]').forEach(function (el) {
      el.onclick = function () { TVS.simSetPrincipal(+el.getAttribute('data-seed')); refreshSim(); };
    });
    var inp = $('simSeedIn');
    if (inp) inp.onchange = function () {
      var man = Math.max(1000, Math.min(1000000, Math.round(+inp.value || 10000)));
      inp.value = man;
      TVS.simSetPrincipal(man * 10000);
      refreshSim();
    };
  }
  function bindSimAutoBal() {
    var b = $('simAutoBal');
    if (b) b.onclick = function () { TVS.simAutoBalance(); refreshSim(); toast('비중을 100%로 비례 보정했습니다', '⚖️'); };
  }
  function refreshSim(opts) {
    var ev = TVS.simEvaluate(simStress);
    if (!opts || opts.weights !== false) { if ($('simWList')) { $('simWList').innerHTML = simWListHtml(ev); bindSimWeights(); } }
    if ($('simSeed')) { $('simSeed').innerHTML = simSeedHtml(ev); bindSimSeed(); }
    if ($('simPresets')) { $('simPresets').innerHTML = simPresetsHtml(ev); bindSimPresets(); }
    if ($('simSum')) { $('simSum').innerHTML = simSumHtml(ev); bindSimAutoBal(); }
    if ($('simKpi')) $('simKpi').innerHTML = simKpiHtml(ev);
    if ($('simCcy')) $('simCcy').innerHTML = simCcyHtml(ev);
    if ($('simStressOut')) $('simStressOut').innerHTML = simStressOutHtml(ev);
    if ($('simCmts')) $('simCmts').innerHTML = simCmtsHtml(ev);
    if ($('simTable')) $('simTable').innerHTML = simTableHtml(ev);
  }
  function bindSimStress() {
    var fx = $('stFx'), rt = $('stRate'), eq = $('stEq');
    function upd() {
      simStress.fx = fx ? (+fx.value || 0) : 0; simStress.rate = rt ? (+rt.value || 0) : 0; simStress.eq = eq ? (+eq.value || 0) : 0;
      if ($('stFxV')) $('stFxV').textContent = sFxV(simStress.fx);
      if ($('stRateV')) $('stRateV').textContent = sRateV(simStress.rate);
      if ($('stEqV')) $('stEqV').textContent = sEqV(simStress.eq);
      refreshSim({ weights: false });
    }
    [fx, rt, eq].forEach(function (el) { if (el) el.oninput = upd; });
    var rs = $('simStressReset');
    if (rs) rs.onclick = function () { if (fx) fx.value = 0; if (rt) rt.value = 0; if (eq) eq.value = 0; upd(); };
  }
  function openSim() {
    simStress = { fx: 0, rate: 0, eq: 0 };
    var ev = TVS.simEvaluate(simStress);
    show({
      view: 'sim', cls: 'wide', kicker: 'VIRTUAL MARKET SIMULATOR',
      title: '📊 모의투자 시뮬레이터',
      sub: '가상 시장 연동 · ' + TVS.dateLabel() + ' · 실제 시세·환율·배당률 자동 반영 · 가상 계좌 ' + sWonPlain(ev.principal) + ' · 스트레스 테스트 즉시 반영',
      body: simShellHtml(),
      foot: '<button class="btn green" style="flex:1" id="simRebal">🔄 오늘 시세로 리밸런싱</button>' +
        '<button class="btn ghost" id="simResetAll">↩️ 기본 설정</button>',
      after: function () {
        refreshSim();
        bindSimStress();
        if ($('simRebal')) $('simRebal').onclick = function () { TVS.simRebalance(); refreshSim(); toast('보유 수량을 오늘 시세로 다시 매수했습니다', '🔄'); };
        if ($('simResetAll')) $('simResetAll').onclick = function () {
          var s = TVS.simState(), d = TVS.simSeed();
          s.principal = d.principal; s.preset = d.preset; s.weights = d.weights;
          TVS.simRebalance(d.preset);
          openSim();
          toast('기본 설정(1억 · 안정 배당형)으로 되돌렸습니다', '↩️');
        };
      }
    });
  }

  /* ============================================================
     LIVE TALK FEED
     ============================================================ */
  var talkEntries = [];
  function pushTalk(e) {
    if (!e) return;
    talkEntries.push(e);
    if (talkEntries.length > 40) talkEntries.shift();
    var who = $('talkWho'), line = $('talkLine');
    if (who) who.textContent = (e.place || '오피스') + ' · ' + e.who;
    if (line) line.textContent = e.text;
    var f = $('talkFeed');
    if (f) { f.classList.remove('pop'); void f.offsetWidth; f.classList.add('pop'); }
    if ($('talkWrap') && $('talkWrap').classList.contains('on')) runeLog();
    if (sheetView === 'atrium') { /* 아트리움 시트는 다음 열 때 갱신 */ }
  }
  function runeLog() {
    var box = $('talkLogList'); if (!box) return;
    if (!talkEntries.length) { box.innerHTML = '<div class="emp">본부들이 아직 자리로 돌아가는 중입니다…</div>'; return; }
    box.innerHTML = talkEntries.slice(-26).reverse().map(function (e) {
      return '<div class="lg"><span class="p">' + esc((e.place || '').replace(/^[^ ]+\s/, '')) + '</span>' +
        '<span class="n">' + esc(e.who) + '</span><span class="t">' + esc(e.text) + '</span></div>';
    }).join('');
  }

  /* ============================================================
     wiring
     ============================================================ */
  function tickClock() {
    var d = new Date();
    var hh = ('0' + d.getHours()).slice(-2), mm = ('0' + d.getMinutes()).slice(-2);
    if ($('clockTxt')) $('clockTxt').textContent = hh + ':' + mm;
    if ($('dateTxt')) $('dateTxt').textContent = (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + ['일', '월', '화', '수', '목', '금', '토'][d.getDay()] + ')';
    if ($('briefDate')) $('briefDate').textContent = (d.getMonth() + 1) + '월 ' + d.getDate() + '일';
  }
  function bindGlobal() {
    $('topApproveBtn').onclick = openCEO;
    $('approveBadge').onclick = openCEO;
    $('mCeoChip').onclick = openCEO;
    $('ceoCard').onclick = openCEO;
    if ($('topSimBtn')) $('topSimBtn').onclick = openSim;
    $('briefingCard').onclick = function (ev) { if (!ev.target.closest('[data-desk]')) openCEO(); };
    document.querySelectorAll('#side .qbtn[data-act]').forEach(function (el) {
      el.onclick = function () {
        var a = el.getAttribute('data-act');
        if (a === 'approve') openCEO(); else if (a === 'sim') openSim(); else openRoom(a);
      };
    });
    document.querySelectorAll('.vbtn').forEach(function (el) {
      el.onclick = function () {
        var z = el.getAttribute('data-zoom');
        if (z === 'in') TVE.zoom(1);
        else if (z === 'out') TVE.zoom(-1);
        else TVE.resetView();
      };
    });
    $('talkFeed').onclick = function () {
      $('talkWrap').classList.toggle('on');
      if ($('talkWrap').classList.contains('on')) runeLog();
    };
    $('soundBtn').onclick = function () {
      var on = $('soundBtn').textContent === '🔔';
      $('soundBtn').textContent = on ? '🔕' : '🔔';
      toast(on ? '알림 소리를 껐습니다' : '알림 소리를 켰습니다', on ? '🔕' : '🔔');
    };
    document.querySelectorAll('#mobileTabs .mtab').forEach(function (el) {
      el.onclick = function () {
        var t = el.getAttribute('data-tab');
        document.querySelectorAll('#mobileTabs .mtab').forEach(function (x) { x.classList.remove('on'); });
        el.classList.add('on');
        if (t === 'office') { close(); TVE.resetView(); }
        else if (t === 'approve') openCEO();
        else if (t === 'sim') openSim();
        else openRoom(t);
      };
    });
    /* 하단 퀵카드 가로 스크롤 안내 */
    if ($('mQuick')) $('mQuick').addEventListener('scroll', updateQuickScroll, { passive: true });
    if ($('mQuickMore')) $('mQuickMore').onclick = function () { nudgeQuick(); };
    window.addEventListener('resize', function () { setTimeout(updateQuickScroll, 60); });
    window.addEventListener('load', function () { setTimeout(updateQuickScroll, 80); });
    setInterval(tickClock, 20000);
    tickClock();
  }

  function init() {
    if ($('vcPhoto')) $('vcPhoto').src = PORTRAITS.vip;
    if ($('vcFigure')) $('vcFigure').src = PORTRAITS.vip;
    if ($('mAvatar')) $('mAvatar').src = PORTRAITS.vip;
    window.TVEOPEN = {
      room: function (id) { openRoom(id); },
      staff: function (id) { openStaff(id); },
      ceo: function () { openCEO(); }
    };
    TVE.onLog = function (e) { pushTalk(e); };
    renderSide();
    bindGlobal();
    TVE.boot();
    try {
      var qp = new URLSearchParams(location.search);
      if (qp.get('still') === '1') {
        var st = document.createElement('style');
        st.textContent = '*{animation:none!important;transition:none!important}';
        document.head.appendChild(st);
      }
      var panel = qp.get('panel');
      if (panel === 'commodity' || panel === 'raw') panel = 'cmdty';
      if (panel && (panel === 'stock' || panel === 'etf' || panel === 're' || panel === 'bond' || panel === 'cmdty' || panel === 'ceo' || panel === 'atrium' || panel === 'lounge' || panel === 'sim')) {
        setTimeout(function () {
          if (panel === 'sim') { openSim(); return; }
          openRoom(panel);
          if (qp.get('sec') === 'report') {
            setTimeout(function () {
              var el = document.getElementById('reportBlock');
              if (el && el.scrollIntoView) el.scrollIntoView({ block: 'start' });
            }, 120);
          }
        }, 700);
      }
    } catch (e) { }
    /* 대표·직원을 화면에 알리기 위한 첫 안내 */
    setTimeout(function () { pushTalk({ place: '🏛️ 오피스', who: '원이 의장', text: '대표님, 리밸런싱 창 3분 남았습니다. 결재 다섯 건 먼저 봐 주세요.' }); }, 1800);
  }
  /* ---------------- 하단 탭바 실측 동기화 ----------------
     홈 화면(standalone)에서는 홈 인디케이터 안전영역만큼 탭바가 더 높아진다.
     실제 높이를 재서 --mnav-total에 넣어 위쪽 칩 줄·토의 바가 탭바에 가려지지 않게 한다. */
  function syncNavHeight() {
    var t = $('mobileTabs');
    if (!t) return;
    var h = t.getBoundingClientRect().height;
    if (!h) { document.documentElement.style.removeProperty('--mnav-total'); return; }
    var px = Math.round(h) + 'px';
    if (document.documentElement.style.getPropertyValue('--mnav-total') !== px) {
      document.documentElement.style.setProperty('--mnav-total', px);
    }
  }
  /* iOS 인앱 브라우저의 상단·하단 바는 innerHeight/visualViewport 높이에서 빠진다.
     그 값을 --vvh/--vvtop로 넣어 시트 루트(#sheetRoot)가 실제로 보이는 영역에 딱 맞게 한다. */
  function syncSheetViewport() {
    var root = document.documentElement;
    var vv = window.visualViewport;
    var h = (vv && vv.height) ? vv.height : window.innerHeight;
    if (!h) return;
    var px = Math.round(h) + 'px';
    var ty = Math.round(vv && vv.offsetTop ? Math.max(0, vv.offsetTop) : 0) + 'px';
    if (root.style.getPropertyValue('--vvh') !== px) root.style.setProperty('--vvh', px);
    if (root.style.getPropertyValue('--vvtop') !== ty) root.style.setProperty('--vvtop', ty);
  }
  function queueNavHeight() {
    var run = function () { syncNavHeight(); syncSheetViewport(); };
    if (window.requestAnimationFrame) requestAnimationFrame(run);
    else setTimeout(run, 60);
  }
  syncSheetViewport();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', queueNavHeight);
  else queueNavHeight();
  window.addEventListener('resize', queueNavHeight);
  window.addEventListener('load', queueNavHeight);
  window.addEventListener('orientationchange', function () { setTimeout(function () { syncNavHeight(); syncSheetViewport(); }, 250); });
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', queueNavHeight);
    window.visualViewport.addEventListener('scroll', queueNavHeight);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  /* expose for 검수 */
  window.TUIO = {
    openRoom: openRoom, openStaff: openStaff, openCEO: openCEO, close: close,
    openStock: openStock, openETF: openETF, openRE: openRE, openBond: openBond, openCommodity: openCommodity, openAtrium: openAtrium,
    openLounge: openLounge, openSim: openSim, heatSavePng: heatSavePng, heatBuildPng: heatBuildPng, heatFontReady: heatFontReady
  };
})();
