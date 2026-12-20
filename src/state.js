/* ============================================================
   TUNNI OFFICE — state (localStorage) · 결재 · 시뮬레이터
   ============================================================ */
var TVS = (function () {
  var KEY = 'tunni_office_v1';

  function dstr(d) {
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function today() {
    var n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), n.getDate());
  }
  function seed() {
    return {
      v: 1,
      approvals: {
        stock: { date: null, status: 'pending', memo: '', plan: null },
        etf: { date: null, status: 'pending', memo: '', plan: null },
        re: { date: null, status: 'pending', memo: '', plan: null },
        bond: { date: null, status: 'pending', memo: '', plan: null },
        cmdty: { date: null, status: 'pending', memo: '', plan: null }
      },
      history: [],
      etf: { tier: 'mid', principal: 30000, target: 150, plan: null, planApproved: null },
      plans: { stock: null, etf: null, re: null, bond: null, cmdty: null },
      re: { region: 'all', pick: null },
      stock: { memo: '' },
      ceoMemo: [],
      startedAt: dstr(today())
    };
  }

  var S;
  var RESET = false;
  try { RESET = (typeof location !== 'undefined' && /[?&]reset=1/.test(location.search)); } catch (e) { }
  try {
    var raw = RESET ? null : localStorage.getItem(KEY);
    S = raw ? JSON.parse(raw) : seed();
  } catch (e) { S = seed(); }
  if (!S || !S.approvals) S = seed();
  if (!S.etf) S.etf = seed().etf;
  if (!S.plans) S.plans = { stock: null, etf: (S.etf && S.etf.plan) || null, re: null, bond: null, cmdty: null };
  if (!S.re) S.re = seed().re;
  if (!S.history) S.history = [];
  /* 4번째 데스크(채권·외환) 추가 전에 저장된 상태에도 자리를 만든다 */
  if (!S.approvals.bond) S.approvals.bond = { date: null, status: 'pending', memo: '', plan: null };
  if (S.plans && !S.plans.bond) S.plans.bond = null;   /* null이면 오늘 미선택 */
  /* 5번째 본부(원자재) 추가 전에 저장된 상태에도 자리를 만든다 */
  if (!S.approvals.cmdty) S.approvals.cmdty = { date: null, status: 'pending', memo: '', plan: null };
  if (S.plans && S.plans.cmdty === undefined) S.plans.cmdty = null;

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { }
  }
  save();

  function activeDate() { return today(); }
  function dateLabel(d) {
    var dd = d || today();
    var w = ['일', '월', '화', '수', '목', '금', '토'][dd.getDay()];
    return (dd.getMonth() + 1) + '월 ' + dd.getDate() + '일 (' + w + ')';
  }
  /* 2026-12-01 = 0 */
  function dayNo() { return Math.round((today() - new Date(2026, 11, 1)) / 86400000); }
  function marketDay() {
    var t = dstr(today());
    for (var i = 0; i < MARKET_DAYS.length; i++) if (MARKET_DAYS[i].asOf === t) return MARKET_DAYS[i];
    return MARKET_DAYS[0];   /* 오늘자 스냅샷이 없으면 가장 최근 스냅샷 */
  }

  /* ---------------- approvals ---------------- */
  var DESK_META = {
    stock: { name: '주식 본부', emoji: '📈', short: '일일 시장 보고' },
    etf: { name: '고배당 ETF 본부', emoji: '💰', short: '포트폴리오 제안' },
    re: { name: '부동산 본부', emoji: '🏢', short: '지역·단지 전략 보고' },
    bond: { name: '채권·외환 데스크', emoji: '🏦', short: '금리·환율 전략 보고' },
    cmdty: { name: '원자재 본부', emoji: '🪙', short: '금·은·구리·유가 전략 보고' }
  };
  function approvalOf(id) {
    var a = S.approvals[id];
    var t = dstr(today());
    if (!a || a.date !== t) return { id: id, status: 'pending', memo: '', plan: planOf(id), date: t, meta: DESK_META[id] };
    return { id: id, status: a.status, memo: a.memo || '', plan: a.plan || planOf(id), date: a.date, meta: DESK_META[id] };
  }
  function setApproval(id, status, memo, plan) {
    var keep = S.approvals[id] && S.approvals[id].date === dstr(today());
    var usePlan = (plan !== undefined && plan !== null) ? plan : (keep ? S.approvals[id].plan : null);
    if (!usePlan) usePlan = planOf(id);
    S.approvals[id] = { date: dstr(today()), status: status, memo: memo || '', plan: usePlan || null };
    S.history.push({ date: dstr(today()), desk: id, status: status, memo: memo || '', plan: usePlan || null });
    S.history = S.history.slice(-60);
    if (id === 'etf' && status === 'approved' && usePlan) S.etf.planApproved = { id: usePlan, date: dstr(today()) };
    save();
    return approvalOf(id);
  }

  /* ---------------- A/B/C안 선택 (본부별) ---------------- */
  function planList(desk) {
    if (desk === 'etf') {
      return ETF_PROPOSALS.map(function (p) {
        return { id: p.id, name: p.short, who: '원이 의장', emoji: p.emoji, net: p.net, rec: p.id === 'C', line: p.desc, caution: p.caution };
      });
    }
    return (typeof DESK_PLANS !== 'undefined' ? DESK_PLANS[desk] : null) || [];
  }
  function planOf(desk) {
    if (S.plans && S.plans[desk]) return S.plans[desk];
    if (desk === 'etf' && S.etf && S.etf.plan) return S.etf.plan;
    var a = S.approvals && S.approvals[desk];
    if (a && a.date === dstr(today()) && a.plan) return a.plan;
    return null;
  }
  function planInfo(desk, id) {
    var l = planList(desk);
    for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i];
    return null;
  }
  function setDeskPlan(desk, id) {
    if (!S.plans) S.plans = { stock: null, etf: null, re: null, bond: null, cmdty: null };
    S.plans[desk] = id;
    if (desk === 'etf') { S.etf.plan = id; }
    if (!S.approvals[desk] || S.approvals[desk].date !== dstr(today())) {
      S.approvals[desk] = { date: dstr(today()), status: 'pending', memo: '', plan: id };
    } else {
      S.approvals[desk].plan = id;
    }
    save();
    return id;
  }
  function pendingCount() {
    var n = 0;
    ['stock', 'etf', 're', 'bond', 'cmdty'].forEach(function (id) { if (approvalOf(id).status === 'pending') n++; });
    return n;
  }
  function approvedCount() {
    var n = 0;
    ['stock', 'etf', 're', 'bond', 'cmdty'].forEach(function (id) { var s = approvalOf(id).status; if (s === 'approved') n++; });
    return n;
  }
  function statusKo(st) {
    return st === 'approved' ? '승인' : st === 'hold' ? '보류' : st === 'revise' ? '수정 요청' : '결재 대기';
  }

  /* ---------------- ETF simulator ---------------- */
  var TIER_NET = { basic: 3.4, mid: 4.4, advanced: 4.9 };
  var TIER_GROSS = { basic: 4.0, mid: 5.2, advanced: 5.8 };
  function tierById(id) {
    for (var i = 0; i < ETF_TIERS.length; i++) if (ETF_TIERS[i].id === id) return ETF_TIERS[i];
    return ETF_TIERS[0];
  }
  function etfState() {
    var e = S.etf;
    if (!TIER_NET[e.tier]) e.tier = 'mid';
    e.principal = Math.max(500, Math.min(200000, +e.principal || 30000));
    e.target = Math.max(10, Math.min(2000, +e.target || 150));
    return e;
  }
  function etfSim(tierId, principal, target) {
    var id = tierId || etfState().tier;
    var p = +principal || etfState().principal;
    var t = +target || etfState().target;
    var g = TIER_GROSS[id] || 3.2, n = TIER_NET[id] || 2.7;
    var gross = p * g / 100 / 12;             /* 만원/월 */
    var net = p * n / 100 / 12;
    var need = t * 12 / (n / 100);            /* 목표 세후 월배당에 필요한 원금(만원) */
    return {
      tier: id, principal: p, target: t,
      grossMonthly: Math.round(gross), netMonthly: Math.round(net),
      grossRate: g, netRate: n,
      coverage: Math.round(net / t * 100),
      needPrincipal: Math.round(need),
      shortfall: Math.max(0, Math.round(need - p)),
      annualNet: Math.round(net * 12)
    };
  }
  function setETF(patch) {
    Object.keys(patch).forEach(function (k) { S.etf[k] = patch[k]; });
    etfState(); save();
    return S.etf;
  }
  function setPlan(id) { setDeskPlan('etf', id); }
  function approvePlan() {
    var id = planOf('etf');
    if (!id) return null;
    setApproval('etf', 'approved', '제안 ' + id + '안 승인', id);
    return S.etf.planApproved;
  }
  function planById(id) {
    for (var i = 0; i < ETF_PROPOSALS.length; i++) if (ETF_PROPOSALS[i].id === id) return ETF_PROPOSALS[i];
    return null;
  }

  /* ---------------- real estate ---------------- */
  function complexById(id) {
    for (var i = 0; i < RE_COMPLEXES.length; i++) if (RE_COMPLEXES[i].id === id) return RE_COMPLEXES[i];
    return null;
  }
  function reList() {
    var r = S.re.region || 'all';
    if (r === 'all') return RE_COMPLEXES.slice();
    return RE_COMPLEXES.filter(function (c) { return c.region === r; });
  }
  function setRe(patch) {
    Object.keys(patch).forEach(function (k) { S.re[k] = patch[k]; });
    save();
    return S.re;
  }

  /* ---------------- CNN 공포·탐욕 지수 5단계 색·라벨 ---------------- */
  var FG_BANDS = [
    { max: 25, ko: '극단적 공포', en: 'Extreme Fear', color: '#FF5F5F', glow: 'rgba(255,95,95,.55)' },
    { max: 45, ko: '공포', en: 'Fear', color: '#FFA33C', glow: 'rgba(255,163,60,.55)' },
    { max: 55, ko: '중립', en: 'Neutral', color: '#F2C877', glow: 'rgba(242,200,119,.5)' },
    { max: 75, ko: '탐욕', en: 'Greed', color: '#5BD98C', glow: 'rgba(91,217,140,.5)' },
    { max: 101, ko: '극단적 탐욕', en: 'Extreme Greed', color: '#2FCF8B', glow: 'rgba(47,207,139,.6)' }
  ];
  function fgTone(score, fg) {
    var s = Number(score); if (!isFinite(s)) s = 50;
    s = Math.max(0, Math.min(100, s));
    var b = FG_BANDS[FG_BANDS.length - 1];
    for (var i = 0; i < FG_BANDS.length; i++) if (s < FG_BANDS[i].max) { b = FG_BANDS[i]; break; }
    var same = fg && fg.score != null && Math.abs(Math.round(Number(fg.score)) - Math.round(s)) < 0.5;
    return {
      ko: same && fg.ratingKo ? fg.ratingKo : b.ko,
      en: same && fg.label ? fg.label : b.en,
      color: b.color, glow: b.glow
    };
  }
  function fgData() {
    var fg = (typeof fearGreed !== 'undefined' && fearGreed && typeof fearGreed === 'object') ? fearGreed : null;
    var score = fg && fg.score != null ? Number(fg.score) : 50;
    if (!isFinite(score)) score = 50;
    score = Math.max(0, Math.min(100, score));
    return {
      score: score, shown: Math.round(score), tone: fgTone(score, fg),
      label: fg && fg.label ? fg.label : 'Neutral',
      ratingKo: fg && fg.ratingKo ? fg.ratingKo : '중립',
      previousClose: fg && fg.previousClose != null ? Number(fg.previousClose) : null,
      weekAgo: fg && fg.weekAgo != null ? Number(fg.weekAgo) : null,
      monthAgo: fg && fg.monthAgo != null ? Number(fg.monthAgo) : null,
      yearAgo: fg && fg.yearAgo != null ? Number(fg.yearAgo) : null,
      updatedAt: fg && fg.updatedAt ? fg.updatedAt : '',
      asOf: fg && fg.asOf ? fg.asOf : '',
      source: fg && fg.source ? fg.source : 'CNN Business Fear & Greed Index'
    };
  }

  /* ---------------- briefing rows ---------------- */
  function briefing() {
    var m = marketDay();
    var ap = approvalOf('stock');
    var ep = approvalOf('etf');
    var rp = approvalOf('re');
    var bp = approvalOf('bond');
    var cp = approvalOf('cmdty');
    var cd = (typeof COMMODITY_DESK !== 'undefined' && COMMODITY_DESK) ? COMMODITY_DESK : null;
    var mk = cd && cd.markets ? cd.markets : [];
    var lv = cd && cd.levels ? cd.levels : [];
    function q(i) { return mk[i] || { name: '', last: '', chg: '', up: null, note: '' }; }
    return [
      { id: 'stock', emoji: '📈', name: '주식 본부', headline: m.report.headline,
        sub: m.indices[0].k + ' ' + m.indices[0].chg + ' · ' + m.tag,
        note: m.indices[0].chg, up: m.indices[0].up, approval: ap },
      { id: 'etf', emoji: '💰', name: '고배당 ETF 본부',
        headline: '의장 제안 ' + (planOf('etf') ? planOf('etf') + '안 검토 중' : 'A·B·C안 도착') + ' · 세후 월 ' + etfSim().netMonthly + '만 원',
        sub: '투자금 ' + money(S.etf.principal) + '만 · 목표 월 ' + S.etf.target + '만' + (planOf('etf') ? ' · 선택 ' + planOf('etf') + '안' : ''),
        approval: ep },
      { id: 're', emoji: '🏢', name: '부동산 본부',
        headline: '범계 샛별한양4-3 6.15억 1순위 · 문래자이 19.5억 알림 유지',
        sub: '서울·경기 12개 단지 국토부 실거래 4단계 평가 완료',
        approval: rp },
      { id: 'bond', emoji: '🏦', name: '채권·외환 데스크',
        headline: '달러는 4.26% 이자, 엔은 830.0원 2차까지 — 국고10년 3.68% · 12/23 PCE 대기',
        sub: '미 10년 4.98%(12/18)·2년 4.81%·10−2 17bp · 국고 10년 3.68%·3년 3.55% · 원·달러 1,342.3원(12/21 08:30 역외, 12/19 야간 1,343.50원)·원·엔 830.0원(BOJ 1.50% 오늘 적용) · 달러인덱스 106.44 · 코스피 5,150.48(−0.06%)',
        approval: bp },
      { id: 'cmdty', emoji: '🪙', name: '원자재 본부',
        headline: '금 ' + q(0).last + ' 고점 대비 ' + (lv[0] ? lv[0].from : '') + ' · WTI ' + q(3).last + ' (' + q(3).chg + ') — 금 주간 −1.76%, 은 43.26',
        sub: '은 ' + q(1).last + ' · 구리 ' + q(2).last + (cd && cd.krx ? ' · 원화 금 ' + cd.krx.gold : ''),
        note: q(0).chg, up: q(0).up, approval: cp }
    ];
  }
  function money(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

  function ceoMemoAdd(text) {
    var t = (text || '').trim();
    if (!t) return null;
    var e = { date: dstr(today()), text: t };
    S.ceoMemo.push(e);
    S.ceoMemo = S.ceoMemo.slice(-30);
    save();
    return e;
  }

  return {
    S: S, save: save, dstr: dstr, today: today, activeDate: activeDate, dateLabel: dateLabel,
    dayNo: dayNo, marketDay: marketDay,
    approvalOf: approvalOf, setApproval: setApproval, pendingCount: pendingCount, approvedCount: approvedCount,
    statusKo: statusKo, DESK_META: DESK_META,
    etfState: etfState, etfSim: etfSim, setETF: setETF, tierById: tierById,
    planList: planList, planOf: planOf, planInfo: planInfo, setDeskPlan: setDeskPlan,
    setPlan: setPlan, approvePlan: approvePlan, planById: planById,
    complexById: complexById, reList: reList, setRe: setRe,
    briefing: briefing, money: money, ceoMemoAdd: ceoMemoAdd,
    fgTone: fgTone, fearGreed: fgData
  };
})();
