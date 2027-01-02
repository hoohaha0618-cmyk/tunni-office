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
      re: { region: 'all', pick: null, heat: 'score' },
      stock: { memo: '' },
      ceoMemo: [],
      sim: simSeed(),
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
  /* 🗺️ 지역 히트맵 보기 전환값 — 없으면 기본 '저평가 점수' */
  if (S.re.heat !== 'pps' && S.re.heat !== 'score') S.re.heat = 'score';
  if (!S.history) S.history = [];
  /* 4번째 데스크(채권·외환) 추가 전에 저장된 상태에도 자리를 만든다 */
  if (!S.approvals.bond) S.approvals.bond = { date: null, status: 'pending', memo: '', plan: null };
  if (S.plans && !S.plans.bond) S.plans.bond = null;   /* null이면 오늘 미선택 */
  /* 5번째 본부(원자재) 추가 전에 저장된 상태에도 자리를 만든다 */
  if (!S.approvals.cmdty) S.approvals.cmdty = { date: null, status: 'pending', memo: '', plan: null };
  if (S.plans && S.plans.cmdty === undefined) S.plans.cmdty = null;
  /* 📊 모의투자 시뮬레이터 상태(가상 계좌·비중·보유 수량) — 기존 저장 상태에도 자리를 만든다 */
  if (!S.sim || typeof S.sim !== 'object') S.sim = simSeed();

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

  /* ============================================================
     📊 모의투자 시뮬레이터 (가상 시장 연동 · Virtual Market Simulator)
     - 가격·환율·배당률: TICKER · BOND · COMMODITY_DESK · ETF_TIERS에서 매번 실시간으로 읽는다.
     - 보유 수량(units)을 저장하므로 data.js가 새 시세로 바뀌면 새 종가·환율 기준으로 자동 재평가된다.
     - 비중·시드머니를 바꾸면 그 시점의 시세로 새로 매수(리밸런싱)한다.
     ============================================================ */
  var SIM_GROUPS = [
    { id: 'div', name: '고배당 ETF', emoji: '💰' },
    { id: 'bond', name: '채권·외환', emoji: '🏦' },
    { id: 'real', name: '원자재·암호화폐', emoji: '🪙' },
    { id: 'growth', name: '성장·지수 (가상 추종)', emoji: '📈' }
  ];
  var SIM_CCY = [
    { id: 'KRW', name: '원화', color: '#2F6B4A' },
    { id: 'USD', name: '달러', color: '#3E6B8A' },
    { id: 'JPY', name: '엔화', color: '#D98A2B' },
    { id: 'REAL', name: '실물', color: '#B98F62' }
  ];
  function simSeed() {
    var w = {};
    var p = (typeof SIM_PRESETS !== 'undefined' && SIM_PRESETS[0] && SIM_PRESETS[0].weights) ? SIM_PRESETS[0].weights : {};
    for (var k in p) if (p.hasOwnProperty(k)) w[k] = p[k];
    return { principal: 100000000, preset: (typeof SIM_PRESETS !== 'undefined' && SIM_PRESETS[0] && SIM_PRESETS[0].id) || 'stable',
      weights: w, units: {}, entry: {}, cash: 0, entryAsOf: '', since: '' };
  }
  function simNum(s) {
    if (typeof s === 'number') return s;
    if (s == null) return NaN;
    var t = String(s).replace(/,/g, '').replace(/−/g, '-').replace(/[^0-9.\-]/g, '');
    if (t === '' || t === '-' || t === '.') return NaN;
    return parseFloat(t);
  }
  function simFx() {
    var usd = 1339.4, jpy = 824.96;
    try { if (BOND && BOND.fx && BOND.fx.usd && isFinite(+BOND.fx.usd.value)) usd = +BOND.fx.usd.value; } catch (e) { }
    try { if (BOND && BOND.fx && BOND.fx.jpy && isFinite(+BOND.fx.jpy.value)) jpy = +BOND.fx.jpy.value; } catch (e) { }
    return { usd: usd, jpy: jpy };
  }
  function simAsOf() {
    try { if (typeof BOND !== 'undefined' && BOND.asOf) return BOND.asOf; } catch (e) { }
    try { if (typeof MARKET_DAYS !== 'undefined' && MARKET_DAYS[0] && MARKET_DAYS[0].asOfLabel) return MARKET_DAYS[0].asOfLabel; } catch (e) { }
    return '';
  }
  function simAssets() {
    var fx = simFx();
    var U = (typeof SIM_UNIVERSE !== 'undefined' && SIM_UNIVERSE) ? SIM_UNIVERSE : [];
    var list = [];
    for (var i = 0; i < U.length; i++) {
      var u = U[i], s = u.src || {};
      var a = {
        id: u.id, name: u.name, full: u.full || u.name, group: u.group, emoji: u.emoji, ccy: u.ccy, quote: u.quote, unit: u.unit,
        income: u.income || '—', price: +u.price, yieldPct: +u.yieldPct || 0, rate: +u.rate || 0, beta: +u.beta || 0, fxSens: +u.fxSens || 0,
        defense: !!u.defense, note: u.note || '', chg: '', up: null, live: false, yieldLive: false
      };
      try {
        if (s.t === 'ticker' && typeof TICKER !== 'undefined') {
          for (var j = 0; j < TICKER.length; j++) if (TICKER[j].sym === s.sym) {
            var pv = simNum(TICKER[j].last);
            if (isFinite(pv) && pv > 0) { a.price = pv; a.chg = TICKER[j].chg || ''; a.up = TICKER[j].up; a.live = true; }
            break;
          }
        } else if (s.t === 'bond' && typeof BOND !== 'undefined' && BOND.products) {
          for (var k = 0; k < BOND.products.length; k++) if (BOND.products[k].name === s.sym) {
            var bp = BOND.products[k], bv = simNum(bp.price), by = simNum(bp.yield);
            if (isFinite(bv) && bv > 0) { a.price = bv; a.live = true; }
            if (isFinite(by) && by > 0) { a.yieldPct = by; a.yieldLive = true; }
            break;
          }
        } else if (s.t === 'krx' && typeof COMMODITY_DESK !== 'undefined' && COMMODITY_DESK.krx) {
          var kv = simNum(COMMODITY_DESK.krx[s.key]);
          if (isFinite(kv) && kv > 0) { a.price = kv; a.live = true; }
        } else if (s.t === 'fx') {
          a.live = true;
        }
      } catch (e) { }
      if (s.yieldName && !a.yieldLive && typeof ETF_TIERS !== 'undefined') {
        for (var ti = 0; ti < ETF_TIERS.length && !a.yieldLive; ti++) {
          var et = ETF_TIERS[ti].etfs || [];
          for (var ei = 0; ei < et.length; ei++) if (et[ei].name === s.yieldName) {
            var yv = simNum(et[ei].rate);
            if (isFinite(yv) && yv > 0) { a.yieldPct = yv; a.yieldLive = true; break; }
          }
        }
      }
      a.fxRate = a.quote === 'USD' ? fx.usd : a.quote === 'JPY' ? fx.jpy / 100 : 1;
      a.krwPrice = a.price * a.fxRate;
      list.push(a);
    }
    return { list: list, fx: fx };
  }
  function _simEnsure() {
    if (!S.sim || typeof S.sim !== 'object') S.sim = simSeed();
    var s = S.sim, U = (typeof SIM_UNIVERSE !== 'undefined' && SIM_UNIVERSE) ? SIM_UNIVERSE : [];
    if (!s.weights || typeof s.weights !== 'object') s.weights = simSeed().weights;
    if (!s.units || typeof s.units !== 'object') s.units = {};
    if (!s.entry || typeof s.entry !== 'object') s.entry = {};
    s.principal = Math.max(10000000, Math.min(10000000000, Math.round(+s.principal || 100000000)));
    for (var i = 0; i < U.length; i++) {
      var id = U[i].id;
      if (s.weights[id] === undefined) s.weights[id] = 0;
      s.weights[id] = Math.max(0, Math.min(100, Math.round(+s.weights[id] || 0)));
    }
    return s;
  }
  function simState() {
    var s = _simEnsure();
    if (!s.since) simRebalance();
    return s;
  }
  function simWeightsSum() {
    var s = _simEnsure(), U = (typeof SIM_UNIVERSE !== 'undefined' && SIM_UNIVERSE) ? SIM_UNIVERSE : [];
    var n = 0;
    for (var i = 0; i < U.length; i++) n += (+s.weights[U[i].id] || 0);
    return n;
  }
  /* 현재 시세로 보유 수량을 새로 매수(리밸런싱) — 시세가 바뀌면 보유 수량은 그대로 두고 평가만 달라진다 */
  function simRebalance(presetId) {
    var s = _simEnsure();
    var A = simAssets(), list = A.list;
    var units = {}, entry = {}, sumW = 0;
    for (var i = 0; i < list.length; i++) sumW += (+s.weights[list[i].id] || 0);
    for (var k = 0; k < list.length; k++) {
      var a = list[k], w = +s.weights[a.id] || 0;
      units[a.id] = (w > 0 && a.krwPrice > 0) ? (s.principal * w / 100) / a.krwPrice : 0;
      entry[a.id] = a.krwPrice;
    }
    s.units = units; s.entry = entry;
    s.cash = s.principal * Math.max(0, 100 - sumW) / 100;
    s.entryAsOf = simAsOf();
    if (presetId !== undefined) s.preset = presetId;
    s.since = dstr(today());
    save();
    return s;
  }
  function simSetPrincipal(v) {
    var s = _simEnsure();
    v = Math.round(+v || 100000000);
    s.principal = Math.max(10000000, Math.min(10000000000, v));
    return simRebalance();
  }
  function simSetWeight(id, v) {
    var s = _simEnsure();
    s.weights[id] = Math.max(0, Math.min(100, Math.round(+v || 0)));
    s.preset = 'custom';
    return simRebalance('custom');
  }
  function simApplyPreset(id) {
    var s = _simEnsure(), U = SIM_UNIVERSE, p = null;
    for (var i = 0; i < SIM_PRESETS.length; i++) if (SIM_PRESETS[i].id === id) p = SIM_PRESETS[i];
    if (!p) return s;
    for (var j = 0; j < U.length; j++) s.weights[U[j].id] = +p.weights[U[j].id] || 0;
    return simRebalance(p.id);
  }
  /* 비중 합계를 비례 축소해 정확히 100%로 보정(최대잔여법) */
  function simAutoBalance() {
    var s = _simEnsure(), U = (typeof SIM_UNIVERSE !== 'undefined' && SIM_UNIVERSE) ? SIM_UNIVERSE : [], sum = 0, i;
    for (i = 0; i < U.length; i++) sum += (+s.weights[U[i].id] || 0);
    if (sum <= 0) return simApplyPreset(SIM_PRESETS[0].id);
    var raw = [], floorSum = 0;
    for (i = 0; i < U.length; i++) {
      var id = U[i].id, r = (+s.weights[id] || 0) * 100 / sum, f = Math.floor(r + 1e-9);
      raw.push({ id: id, f: f, frac: r - f });
      floorSum += f;
    }
    if (floorSum < 100) {
      raw.sort(function (a, b) { return b.frac - a.frac; });
      for (i = 0; i < 100 - floorSum && i < raw.length; i++) raw[i].f += 1;
    }
    for (i = 0; i < raw.length; i++) s.weights[raw[i].id] = raw[i].f;
    return simRebalance('custom');
  }
  /* 평가 + 스트레스 시뮬레이션 — stress {fx:원, rate:%p, eq:%} */
  function simEvaluate(stress) {
    var s = simState(), A = simAssets(), list = A.list, fx = A.fx;
    var st = stress || {};
    var dFx = +st.fx || 0, dRate = +st.rate || 0, dEq = +st.eq || 0;
    var usd0 = fx.usd, jpy0 = fx.jpy;
    var rows = [], total = 0, annual = 0, defVal = 0, sumW = 0, portRate = 0, portBeta = 0;
    var ccyVal = { KRW: 0, USD: 0, JPY: 0, REAL: 0 };
    for (var i = 0; i < list.length; i++) {
      var a = list[i], w = +s.weights[a.id] || 0;
      sumW += w;
      var units = +s.units[a.id] || 0;
      var value = units * a.krwPrice;
      var fxR = 0;
      if (a.quote === 'USD') fxR = usd0 ? dFx / usd0 : 0;
      else if (a.quote === 'JPY') fxR = jpy0 ? (dFx * a.fxSens) / jpy0 : 0;
      var localR = (a.rate * dRate + a.beta * dEq) / 100;
      var totalR = (1 + localR) * (1 + fxR) - 1;
      var shocked = value * (1 + totalR);
      var div = value * a.yieldPct / 100;
      rows.push({ a: a, id: a.id, weight: w, units: units, value: value, shocked: shocked, delta: shocked - value,
        ret: totalR, fxR: fxR, localR: localR, yieldPct: a.yieldPct, annualDiv: div, curPct: 0 });
      total += value; annual += div;
      if (a.defense) defVal += value;
      ccyVal[a.ccy] = (ccyVal[a.ccy] || 0) + value;
    }
    var cash = +s.cash || 0;
    total += cash;
    var shockedTotal = cash, defShocked = 0, riskDelta = 0, usdVal = 0, usdDelta = 0, usdFxDelta = 0, highBetaVal = 0, growthVal = 0, infraVal = 0, macqYield = 0;
    for (var j = 0; j < rows.length; j++) {
      var r = rows[j];
      r.curPct = total > 0 ? r.value / total * 100 : 0;
      shockedTotal += r.shocked;
      if (r.a.defense) defShocked += r.shocked; else riskDelta += r.delta;
      if (r.a.quote === 'USD') { usdVal += r.value; usdDelta += r.delta; usdFxDelta += r.value * r.fxR; }
      if (r.a.group === 'growth' || r.id === 'BTC' || r.id === 'JEPQ') highBetaVal += r.value;
      if (r.a.beta >= 0.7) growthVal += r.value;
      if (r.id === 'MACQ') { infraVal += r.value; macqYield = r.a.yieldPct; }
      portRate += r.curPct * r.a.rate / 100;
      portBeta += r.curPct * r.a.beta / 100;
    }
    var defDelta = defShocked - defVal;
    var delta = shockedTotal - total;
    var pct = total > 0 ? delta / total * 100 : 0;
    var ccyPct = {};
    for (var ck in ccyVal) ccyPct[ck] = total > 0 ? ccyVal[ck] / total * 100 : 0;
    var wYield = total > 0 ? annual / total * 100 : 0;
    return {
      principal: s.principal, sumW: sumW, cash: cash, cashPct: total > 0 ? cash / total * 100 : 0, total: total,
      annualDiv: annual, monthlyDiv: annual / 12, wYield: wYield,
      pl: total - s.principal, plPct: s.principal > 0 ? (total - s.principal) / s.principal * 100 : 0,
      rows: rows, ccyVal: ccyVal, ccyPct: ccyPct, defenseVal: defVal, defensePct: total > 0 ? defVal / total * 100 : 0,
      highBetaPct: total > 0 ? highBetaVal / total * 100 : 0, growthPct: total > 0 ? growthVal / total * 100 : 0,
      infraPct: total > 0 ? infraVal / total * 100 : 0, usdPct: total > 0 ? usdVal / total * 100 : 0,
      portRate: portRate, portBeta: portBeta, macqYield: macqYield, fx: fx, asOf: simAsOf(), entryAsOf: s.entryAsOf, since: s.since,
      preset: s.preset, weights: s.weights,
      st: { fx: dFx, rate: dRate, eq: dEq, total: shockedTotal, delta: delta, pct: pct, defVal: defVal, defShocked: defShocked,
        defDelta: defDelta, defPct: total > 0 ? defVal / total * 100 : 0, riskDelta: riskDelta, usdVal: usdVal, usdDelta: usdDelta, usdFxDelta: usdFxDelta,
        buffer: (riskDelta < 0 && defDelta > 0) ? Math.min(999, defDelta / (-riskDelta) * 100) : 0 }
    };
  }
  /* AI 본부장(장원영·안유진·카리나·민주) 한 줄 코멘트 — 충격 슬라이더에 즉시 반응 */
  function simComments(ev) {
    var st = ev.st, i;
    function staffOf(id) { for (i = 0; i < STAFF.length; i++) if (STAFF[i].id === id) return STAFF[i]; return { id: id, name: id, role: '', photo: '' }; }
    function sg(n, d) { return (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n).toFixed(d == null ? 1 : d); }
    function ws(n) {
      var v = Math.abs(n);
      if (v >= 100000000) return (n < 0 ? '−' : n > 0 ? '+' : '') + (v / 100000000).toFixed(2) + '억원';
      return (n < 0 ? '−' : n > 0 ? '+' : '') + money(Math.round(v / 10000)) + '만원';
    }
    var newUsd = ev.fx.usd + st.fx;
    var wood;
    if (st.eq <= -8) {
      wood = ev.highBetaPct >= 1
        ? '주식 ' + sg(st.eq, 0) + '% 충격 — 고베타(나스닥·반도체·BTC) 비중 ' + ev.highBetaPct.toFixed(1) + '%가 먼저 흔들립니다. 포트폴리오 ' + sg(st.pct) + '%.'
        : '주식 ' + sg(st.eq, 0) + '% 충격이지만 고베타 비중이 ' + ev.highBetaPct.toFixed(1) + '%뿐이라 포트폴리오 손실은 ' + sg(st.pct) + '%로 제한됩니다.';
    } else if (st.eq >= 8) {
      wood = ev.highBetaPct >= 1
        ? '주식 ' + sg(st.eq, 0) + '% 반등이면 고베타가 먼저 튑니다. 다만 추격보다 3분할 원칙, 포트폴리오 ' + sg(st.pct) + '%.'
        : '주식 ' + sg(st.eq, 0) + '% 반등이면 이 포트폴리오는 ' + sg(st.pct) + '%로 따라갑니다. 추격보다 분할로 받으세요.';
    } else if (st.fx >= 30) wood = ev.highBetaPct >= 1
        ? '환율 ' + sg(st.fx, 0) + '원 상승은 나스닥·반도체(달러 추종 ' + ev.highBetaPct.toFixed(1) + '%)에 환차익으로 먼저 반영됩니다.'
        : '환율 ' + sg(st.fx, 0) + '원 상승 — 성장 자산 비중은 ' + ev.highBetaPct.toFixed(1) + '%로 낮고, 달러 자산 ' + ev.usdPct.toFixed(1) + '%가 환차익을 대신 받습니다.';
    else if (st.fx <= -30) wood = ev.highBetaPct >= 1
        ? '환율 ' + sg(st.fx, 0) + '원 하락이면 달러 추종 성장 자산이 환차손부터 봅니다. 수급은 5,297.60(12/24 고가) 회복과 외국인 현물 순매수 재전환 확인 뒤 판단하세요.'
        : '환율 ' + sg(st.fx, 0) + '원 하락이면 달러 자산 ' + ev.usdPct.toFixed(1) + '%가 환차손부터 봅니다. 성장 자산 비중은 ' + ev.highBetaPct.toFixed(1) + '%입니다.';
    else wood = '지금 충격 범위는 성장 자산 비중 ' + ev.highBetaPct.toFixed(1) + '%·포트폴리오 베타 ' + ev.portBeta.toFixed(2) + '로 계획 안입니다. 1/2 16:00 오후 기준입니다. 한국·미국·일본 증시는 주말·신정 휴장이고 한국은 1/4 10시에, 미국은 1/4 23:30 KST에 재개합니다. 1/2 오후 미·이스라엘이 이란에 대한 대규모 공습을 재개해(CENTCOM 장대한 분노·MOAB 투하·포르도 핵시설 피격·최고지도자 하메네이 표적, 생사 미확인) 테헤란·마슈하드·이스파한 등 16개 도시 이상이 타격을 받았고, 이란은 이스라엘과 걸프 미군기지로 미사일 보복에 나섰으며 혁명수비대는 22:30 KST부터 페르시아만·오만해 유조선 접안을 금지했습니다. 주말 24시간 상품에서 WTI가 6~8% 뛰어 85~87달러, 브렌트가 94~95달러를 가리켰습니다. 1/1 09:06 KST 발표된 한국 12월 수출은 1,413억 달러(+103.3%)·무역수지 +615.8억 달러로 월 기준 역대 최대(반도체 744.5억 달러 +258.5%), 2026년 연간 수출은 1조 1,931억 달러(+68.2%)로 세계 4번째 1조 달러입니다. 뉴욕은 12/31 4거래일 연속 하락으로 2026년을 마쳤습니다 — 다우 49,520.78(−0.88%)·S&P500 7,265.61(−0.90%)·나스닥 24,493.17(−0.96%)·SOX 9,339.92(−1.60%)·VIX 17.69(+5.17%). 12/31 급등한 유가(WTI 80.87달러 +5.91%·브렌트 90.33달러 +7.13%)는 1/2 오후 실제 공습과 IRGC 유조선 접안 금지로 주말 24시간 상품에서 한 번 더 뛰었고, 1/4 08:00 KST 정규 선물 재개와 1/3 테헤란 역내 외무장관 회의(개최 미확인)가 다음 변수입니다. 미 10년 5.21%(+15bp)·2년 4.98%(+15bp)·10−2 23bp·30년 5.59%(+12bp), 1월 FOMC 인상 확률 약 90%(1/2 15:00), 달러인덱스 107.45(장중 107.51 52주 고가)·달러·엔 162.92엔, 원·달러 1,325.90원(12/31 종가 −7.10원·TWAP 1,328.80원)·원·엔 816.33원(19년 만 최저)이고, 금 1/2 16:04 현물 3,577.63달러(+0.09%)·은 42.26달러(+0.42%)·CNN 40.69(공포, 변동 없음)·비트코인 63,776,000원(−0.97%, 16:03, 오전 −3.80%에서 낙폭 축소)입니다. 최신 국내 마감은 12/30 코스피 5,177.80(−1.16%)·코스닥 779.11(+2.27%)입니다. 5,297.60(12/24 고가) 회복 전에는 반등 추격을 보류하고, 5,152(12/22 저가)가 1차 지지, 현금 30~40%를 유지합니다.';
    var buffett;
    if (st.pct <= -5) buffett = '평가손익 ' + sg(st.pct) + '%지만 가중 배당률 ' + ev.wYield.toFixed(2) + '%·연 배당 ' + money(Math.round(ev.annualDiv / 10000)) + '만원은 그대로 들어옵니다. 가격이 아니라 배당을 보세요.';
    else if (st.pct >= 5) buffett = '충격만으로 ' + sg(st.pct) + '%라면 가치보다 빨리 오른 자리입니다. 배당률 ' + ev.wYield.toFixed(2) + '%가 유지되는 자산인지부터 확인하세요.';
    else buffett = '충격 손익 ' + sg(st.pct) + '%는 배당률 ' + ev.wYield.toFixed(2) + '%·방어자산 ' + ev.defensePct.toFixed(1) + '%가 받쳐 주는 계획 범위 안입니다.';
    var rchair;
    if (st.rate >= 0.3) rchair = '금리 +' + st.rate.toFixed(1) + '%p면 맥쿼리인프라(비중 ' + ev.infraPct.toFixed(1) + '%)가 약 ' + sg(-5 * st.rate) + '%, 장기채(TLT)는 더 눌립니다. 금리 민감도 ' + sg(ev.portRate) + '%를 확인하세요.';
    else if (st.rate <= -0.3) rchair = '금리 ' + sg(st.rate) + '%p면 인프라·장기채가 수익원으로 바뀝니다. TLT·맥쿼리인프라(비중 ' + ev.infraPct.toFixed(1) + '%)에 순풍입니다.';
    else rchair = '금리 충격 0이면 맥쿼리인프라 배당 ' + ev.macqYield.toFixed(2) + '%(비중 ' + ev.infraPct.toFixed(1) + '%)가 그대로 현금흐름. 금리 ±0.3%p까지는 계획 범위입니다.';
    var ranalyst;
    var fxDelta = st.usdFxDelta;
    if (st.fx >= 20) ranalyst = '원·달러 ' + sg(st.fx, 0) + '원(→' + newUsd.toFixed(1) + '원)이면 달러 자산 ' + ev.usdPct.toFixed(1) + '%가 환차익 ' + ws(fxDelta) + '입니다.';
    else if (st.fx <= -20) ranalyst = '원·달러 ' + sg(st.fx, 0) + '원(→' + newUsd.toFixed(1) + '원)이면 달러 자산 ' + ev.usdPct.toFixed(1) + '%에 환차손 ' + ws(fxDelta) + '. 달러·SGOV가 완충선입니다.';
    else if (st.fx === 0) ranalyst = '원·달러 0원 충격 — ' + ev.fx.usd + '원 기준 달러 자산 ' + ev.usdPct.toFixed(1) + '%는 그대로입니다. 환율 슬라이더를 올리면 환차익·환차손이 바로 계산됩니다.';
    else ranalyst = '원·달러 ' + sg(st.fx, 0) + '원(→' + newUsd.toFixed(1) + '원)은 달러 자산 ' + ev.usdPct.toFixed(1) + '%에 환영향 ' + ws(fxDelta) + '입니다.';
    return [
      { id: 'wood', person: staffOf('wood'), text: wood },
      { id: 'buffett', person: staffOf('buffett'), text: buffett },
      { id: 'rchair', person: staffOf('rchair'), text: rchair },
      { id: 'ranalyst', person: staffOf('ranalyst'), text: ranalyst }
    ];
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
        headline: '달러는 3.99% 이자, 엔은 816.33원 2차까지 — 미 10년 5.21%·국고10년 3.68% · 원·달러 1,325.9원',
        sub: '미 10년 5.21%(+15bp)·2년 4.98%(+15bp)·30년 5.59%(+12bp)·10−2 23bp(12/31 뉴욕 CMT)·10년 실질 3.01% · 1월 인상 약 90% · 국고 10년 3.68%·3년 3.51%(12/30 15:30 마감·12/31~1/3 휴장)·3−10 약 17bp · 원·달러 1,325.90원(12/31 서울 종가 −7.10원·16:00 첫 TWAP 1,328.80원=1/4 기준율·12/31 적용 매매기준율 1,334.80원)·원·엔 816.33원(12/31 재정환율 +4.07·19년 만 최저)·달러·엔 162.92엔·달러인덱스 107.45(장중 107.51 52주 고가) · 뉴욕 12/31 마감: 다우 49,520.78(−0.88%)·S&P500 7,265.61(−0.90%)·나스닥 24,493.17(−0.96%)·SOX 9,339.92(−1.60%)·VIX 17.69(+5.17%) · WTI 80.87달러(+5.91%)·브렌트 90.33달러(+7.13%)·주말 24시간 WTI 85~87달러·브렌트 94~95달러(정규 선물 아님)·금 3,577.63달러(16:04 보합)·구리 6.0310달러(+10.1%) · 도쿄 12/30 대납 닛케이 61,060.46(+0.50%)·일본 10년 2.775% · 12/30 한국 마감 코스피 5,177.80(−1.16%)·코스닥 779.11(+2.27%) · 1/2 16:03 비트코인 63,776,000원(−0.97%)·이더리움 2,075,000원(−1.52%)·1/2 오후 미·이스라엘 이란 대규모 공습 재개·이란 걸프 미군기지 보복·IRGC 유조선 접안 금지(22:30 KST 발효)·1/3 테헤란 회의(개최 미확인) · CNN 40.69(공포) · 1/1 09:06 12월 수출 1,413억 달러(+103.3%)·무역수지 +615.8억',
        approval: bp },
      { id: 'cmdty', emoji: '🪙', name: '원자재 본부',
        headline: '금 ' + q(0).last + ' 고점 대비 ' + (lv[0] ? lv[0].from : '') + ' · WTI ' + q(3).last + ' (' + q(3).chg + ') — 금 3,578달러·은 42.26',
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
    fgTone: fgTone, fearGreed: fgData,
    simState: simState, simSeed: simSeed, simAssets: simAssets, simWeightsSum: simWeightsSum,
    simRebalance: simRebalance, simSetPrincipal: simSetPrincipal, simSetWeight: simSetWeight,
    simApplyPreset: simApplyPreset, simAutoBalance: simAutoBalance, simEvaluate: simEvaluate,
    simComments: simComments, SIM_GROUPS: SIM_GROUPS, SIM_CCY: SIM_CCY
  };
})();
