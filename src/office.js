/* ============================================================
   TUNNI OFFICE — office engine (canvas, 1784 campus, A*)
   ============================================================ */
var TVE = window.TVE || {};
(function () {
  var cvs = document.getElementById('world');
  var ctx = cvs.getContext('2d');
  var stage = document.getElementById('stage');
  var W = 0, H = 0, DPR = Math.min(2, window.devicePixelRatio || 1);

  var TW = 30, TH = 15.5, ZH = 20;
  var cam = { s: 1, fit: 1, zoom: 1, ox: 0, oy: 0, panX: 0, panY: 0, fx: 17, fy: 13 };
  var isMobile = window.matchMedia('(max-width: 900px)').matches;

  var FONT = '-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Pretendard","Noto Sans KR","Malgun Gothic",sans-serif';
  var SERIF = '"Iowan Old Style","Palatino Linotype",Georgia,serif';

  /* ---------- palette : Wall Street trading floor (navy · charcoal · walnut · brass) ---------- */
  var C = {
    floor: '#EFE9DC', floor2: '#E3DACA', plank: 'rgba(140,112,80,.11)',
    top: '#F6F2E8', right: '#D3C9B4', front: '#B7AC94',
    wall: '#F4F2EB', glass: 'rgba(206,232,238,.30)', glassEdge: 'rgba(70,84,96,.40)',
    steel: '#39404A', steel2: '#525A65',
    green: '#1F9D6B', green2: '#2FAE7A', green3: '#8CCFAE', moss: '#2C6B4F',
    amber: '#C08A2E', amber2: '#DFAF5F', cream: '#FFFDF8',
    oak: '#C9A472', oak2: '#A9825A', stone: '#F0EBE1', ink: '#22303A',
    up: '#1C9E6A', down: '#D1483F', brass: '#C08A2E', brass2: '#E3BF7A', brassDk: '#8A6A2A',
    walnut: '#8C6238', walnut2: '#6B4A2A', walnutDk: '#4A3218',
    screen: '#0B1620', red: '#D1483F'
  };
  var MAT = {
    deskTop: '#C9A472', deskRight: '#A9825A', deskFront: '#8A6844',
    steelTop: '#E8EBEE', steelRight: '#B9C2CA', steelFront: '#97A2AC',
    leather: '#6C7876', leatherLit: '#8C9895', leatherDk: '#4E5754',
    planter: '#EDE7DA', planter2: '#D5CDBB'
  };

  /* ---------- projection ---------- */
  function P(x, y, z) {
    var dx = x - cam.fx, dy = y - cam.fy;
    return {
      x: cam.ox + (dx - dy) * TW * cam.s,
      y: cam.oy + (dx + dy) * TH * cam.s - (z || 0) * ZH * cam.s
    };
  }
  function poly(pts, fill, stroke, lw) {
    if (!pts.length) return;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.stroke(); }
  }
  function line(a, b, stroke, lw) {
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.stroke();
  }
  function rect3(x, y, w, d, z0, h, cTop, cRight, cFront, edge) {
    var p = [
      P(x, y, z0 + h), P(x + w, y, z0 + h), P(x + w, y + d, z0 + h), P(x, y + d, z0 + h)
    ];
    var b1 = P(x + w, y, z0), b2 = P(x + w, y + d, z0), b3 = P(x, y + d, z0);
    poly([p[3], p[2], b2, b3], cFront || C.front, edge, 0.7);
    poly([p[1], p[2], b2, b1], cRight || C.right, edge, 0.7);
    poly(p, cTop || C.top, edge, 0.7);
  }
  function shade(hex, amt) {
    var n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    r = Math.max(0, Math.min(255, r + amt)); g = Math.max(0, Math.min(255, g + amt)); b = Math.max(0, Math.min(255, b + amt));
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }
  function shadowEllipse(x, y, rx, ry, alpha) {
    var p = P(x, y, 0);
    ctx.save(); ctx.globalAlpha = (alpha == null ? 0.3 : alpha) * 0.55;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, rx * TW * cam.s, ry * TW * cam.s * 0.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#6B5A44'; ctx.filter = 'blur(5px)'; ctx.fill(); ctx.filter = 'none'; ctx.restore();
  }
  /* 바닥 위 조명 풀 — 데스크·스크린 주변을 밝혀 가독성을 살린다 */
  function lightPool(x, y, r, col, alpha) {
    var p = P(x, y, 0.02), s = cam.s;
    var g = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, r * TW * s);
    g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save(); ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, r * TW * s, r * TW * s * 0.52, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function rnd(seed) { var x = Math.sin(seed * 12.9898 + 4.1414) * 43758.5453; return x - Math.floor(x); }

  /* ---------- screen planes : text and charts printed on a wall in the isometric view ---------- */
  function planeY(x0, x1, y, z0, z1, paint) {
    var o = P(x0, y, z1);
    ctx.save();
    ctx.transform(TW * cam.s, TH * cam.s, 0, ZH * cam.s, o.x, o.y);
    ctx.beginPath(); ctx.rect(0, 0, x1 - x0, z1 - z0); ctx.clip();
    paint(x1 - x0, z1 - z0);
    ctx.restore();
  }
  function planeXx(x, y0, y1, z0, z1, paint) {
    var o = P(x, y1, z1);
    ctx.save();
    ctx.transform(TW * cam.s, -TH * cam.s, 0, ZH * cam.s, o.x, o.y);
    ctx.beginPath(); ctx.rect(0, 0, y1 - y0, z1 - z0); ctx.clip();
    paint(y1 - y0, z1 - z0);
    ctx.restore();
  }
  function screenFrameY(x0, x1, y, z0, z1, accent) {
    var q = [P(x0, y, z0), P(x1, y, z0), P(x1, y, z1), P(x0, y, z1)];
    poly(q, '#060A10');
    poly(q, null, accent || 'rgba(200,162,74,.5)', 1.2);
    /* bezel */
    var e = 0.05;
    poly([P(x0 + e, y - 0.02, z0 + e), P(x1 - e, y - 0.02, z0 + e), P(x1 - e, y - 0.02, z1 - e), P(x0 + e, y - 0.02, z1 - e)],
      'rgba(6,10,16,.9)');
  }
  function ledBack(w, h) {
    var g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#0D2637'); g.addColorStop(.5, '#071320'); g.addColorStop(1, '#102C40');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(140,205,235,.09)';
    for (var yy = 0; yy < h; yy += 0.15) ctx.fillRect(0, yy, w, 0.022);
  }

  /* marquee of red / green market numbers scrolling to the left */
  function paintTicker(w, h, off, rows, fsK) {
    ledBack(w, h);
    var n = rows.length || 1;
    var rh = h / n;
    for (var r = 0; r < n; r++) {
      var row = rows[r];
      var fs = rh * (fsK || 0.66);
      ctx.font = '900 ' + fs.toFixed(3) + 'px ' + FONT;
      var segs = [], total = 0;
      for (var i = 0; i < row.length; i++) {
        var it = row[i];
        var rest = ' ' + it.last + '  ' + it.chg + '   ';
        var ws = ctx.measureText(it.sym + ' ').width, wr = ctx.measureText(rest).width;
        segs.push({ sym: it.sym, rest: rest, ws: ws, wr: wr, up: it.up });
        total += ws + wr;
      }
      if (!total) continue;
      var x = -(off % total);
      var y = r * rh + rh * 0.74;
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      var guard = 0;
      while (x < w && guard++ < 40) {
        for (var k = 0; k < segs.length && x < w; k++) {
          var sg = segs[k];
          ctx.fillStyle = 'rgba(236,232,216,.86)';
          ctx.fillText(sg.sym, x, y);
          ctx.fillStyle = sg.up ? C.up : C.down;
          ctx.shadowColor = sg.up ? 'rgba(47,207,139,.55)' : 'rgba(255,95,95,.5)';
          ctx.shadowBlur = 3;
          ctx.fillText(sg.rest, x + sg.ws, y);
          ctx.shadowBlur = 0;
          x += sg.ws + sg.wr;
        }
      }
    }
  }

  /* big allocation map for the war room wall */
  var MAP_MASK = [
    '                                        ',
    '   ####         ####                    ',
    '  ######       ######    #####          ',
    '  #######     #########  #######        ',
    '   #####     ##########  ########       ',
    '    ###      #########   ########       ',
    '     ##       #######     #######       ',
    '      #        #####       #####        ',
    '                ###         ###         ',
    '                ###         #####       ',
    '                 #          ######      ',
    '                             ####       ',
    '                              ###       ',
    '                                        '
  ];
  function paintMarketMap(w, h) {
    ledBack(w, h);
    var cols = MAP_MASK[0].length, rows = MAP_MASK.length;
    var cw = w / cols, ch = (h * 0.78) / rows, top = h * 0.13;
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        if (MAP_MASK[r].charAt(c) !== '#') continue;
        var rr = rnd(r * 31 + c * 7);
        ctx.fillStyle = rr > 0.86 ? 'rgba(47,225,150,.85)' : rr > 0.76 ? 'rgba(255,90,90,.7)' : 'rgba(115,180,215,.5)';
        ctx.fillRect(c * cw, top + r * ch, cw * 0.92, ch * 0.9);
      }
    }
    /* heat blobs */
    [[0.14, 0.42, 'rgba(47,225,150,.8)'], [0.30, 0.62, 'rgba(255,90,90,.7)'],
     [0.55, 0.44, 'rgba(47,225,150,.85)'], [0.72, 0.40, 'rgba(255,90,90,.75)'],
     [0.64, 0.66, 'rgba(47,225,150,.65)']].forEach(function (b) {
      var g = ctx.createRadialGradient(b[0] * w, top + b[1] * h * 0.8, 0.05, b[0] * w, top + b[1] * h * 0.8, h * 0.22);
      g.addColorStop(0, b[2]); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(b[0] * w, top + b[1] * h * 0.8, h * 0.22, 0, Math.PI * 2); ctx.fill();
    });
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillStyle = 'rgba(242,200,119,.95)';
    ctx.font = '900 ' + (h * 0.105).toFixed(3) + 'px ' + FONT;
    ctx.fillText('GLOBAL ALLOCATION MAP · 24H', w * 0.045, h * 0.03);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(47,207,139,.95)';
    ctx.font = '900 ' + (h * 0.085).toFixed(3) + 'px ' + FONT;
    ctx.fillText('40% INCOME · 30% REAL · 30% GROWTH', w * 0.955, h * 0.905);
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,95,95,.9)';
    ctx.font = '900 ' + (h * 0.085).toFixed(3) + 'px ' + FONT;
    ctx.fillText('▼ SHANGHAI · DAX', w * 0.045, h * 0.905);
  }

  /* ---------- glass partitions with a door gap ---------- */
  var WALLS = [
    /* 대표실 : east x=9.6 · south y=7.8 */
    { ax: 9.6, ay: 1, bx: 9.6, by: 7.8, g: [3.0, 5.2], h: 3.4 },
    { ax: 1, ay: 7.8, bx: 9.6, by: 7.8, g: [3.2, 5.4], h: 3.4 },
    /* ETF : west x=24.4 · south y=7.8 (채권·외환 데스크의 북벽을 겸한다) */
    { ax: 24.4, ay: 1, bx: 24.4, by: 7.8, g: [3.0, 5.2], h: 3.4 },
    { ax: 24.4, ay: 7.8, bx: 33, by: 7.8, g: [33, 33], h: 3.4 },
    /* 🏦 채권·외환 : west x=24.4 (문 11.4~13.6) */
    { ax: 24.4, ay: 7.8, bx: 24.4, by: 17.6, g: [11.4, 13.6], h: 3.4 },
    /* 주식 : east x=10.4 · north y=17.6 (문은 동쪽만 — 북쪽 벽은 원자재 본부의 남벽을 겸한다) */
    { ax: 10.4, ay: 17.6, bx: 10.4, by: 24.8, g: [20.4, 22.6], h: 3.4 },
    { ax: 1, ay: 17.6, bx: 10.4, by: 17.6, g: [3.2, 3.2], h: 3.4 },
    /* 🪙 원자재 : north y=9 (문 3.2~5.4 · 대표실 남문과 마주) · east x=10.4 (문 10.6~12.8) */
    { ax: 1, ay: 9, bx: 10.4, by: 9, g: [3.2, 5.4], h: 3.4 },
    { ax: 10.4, ay: 9, bx: 10.4, by: 17.6, g: [10.6, 12.8], h: 3.4 },
    /* 부동산 : west x=23.4 · north y=17.6 (채권·외환 데스크의 남벽을 겸한다) */
    { ax: 23.4, ay: 17.6, bx: 23.4, by: 24.8, g: [20.4, 22.6], h: 3.4 },
    { ax: 23.4, ay: 17.6, bx: 33, by: 17.6, g: [33, 33], h: 3.4 }
  ];

  /* ---------- props ---------- */
  var PROPS = [];
  function prop(x, y, fn) { PROPS.push({ x: x, y: y, fn: fn }); }

  function plant(x, y, s) {
    s = s || 1;
    prop(x, y, function () {
      shadowEllipse(x, y, 0.6 * s, 0.6 * s, 0.34);
      rect3(x - 0.32 * s, y - 0.32 * s, 0.64 * s, 0.64 * s, 0, 0.62 * s, MAT.planter, MAT.planter2, '#120D07', 'rgba(200,162,74,.3)');
      var base = P(x, y, 0.62 * s);
      var up = 1.5 * s * ZH * cam.s;
      var r = 0.64 * s * TW * cam.s;
      var grd = ctx.createRadialGradient(base.x - r * 0.3, base.y - up - r * 0.4, 1, base.x, base.y - up, r * 1.5);
      grd.addColorStop(0, '#3F8F63'); grd.addColorStop(.6, '#20603F'); grd.addColorStop(1, '#123A26');
      ctx.beginPath(); ctx.ellipse(base.x, base.y - up, r, r * 0.92, 0, 0, Math.PI * 2); ctx.fillStyle = grd; ctx.fill();
      ctx.beginPath(); ctx.ellipse(base.x - r * 0.45, base.y - up * 0.72, r * 0.5, r * 0.45, -0.2, 0, Math.PI * 2); ctx.fillStyle = '#2E7A50'; ctx.fill();
      ctx.beginPath(); ctx.ellipse(base.x + r * 0.5, base.y - up * 0.5, r * 0.45, r * 0.4, 0.3, 0, Math.PI * 2); ctx.fillStyle = '#1C5738'; ctx.fill();
    });
  }

  function deskChair(x, y) {
    shadowEllipse(x, y, 0.34, 0.34, 0.26);
    prop(x, y, function () {
      var p = P(x, y, 0);
      var s = cam.s;
      ctx.save(); ctx.translate(p.x, p.y);
      /* 바퀴 다리 */
      ctx.strokeStyle = 'rgba(10,12,16,.9)'; ctx.lineWidth = Math.max(1, 1.4 * s);
      for (var i = -1; i <= 1; i += 2) {
        ctx.beginPath(); ctx.moveTo(0, -0.2 * ZH * s); ctx.lineTo(i * 0.28 * TW * s, 0.02 * TW * s); ctx.stroke();
      }
      ctx.beginPath(); ctx.ellipse(0, 0, 0.34 * TW * s, 0.16 * TW * s, 0, 0, Math.PI * 2); ctx.fillStyle = '#0C1016'; ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, -0.44 * ZH * s, 0.3 * TW * s, 0.26 * TW * s, 0, 0, Math.PI * 2); ctx.fillStyle = MAT.leatherDk; ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, -0.6 * ZH * s, 0.26 * TW * s, 0.34 * TW * s, 0, 0, Math.PI * 2); ctx.fillStyle = MAT.leather; ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, -0.64 * ZH * s, 0.2 * TW * s, 0.26 * TW * s, 0, 0, Math.PI * 2); ctx.fillStyle = MAT.leatherLit; ctx.globalAlpha = .5; ctx.fill(); ctx.globalAlpha = 1;
      ctx.restore();
    });
  }

  function sofa(x, y, w, d, col) {
    col = col || '#8E9A96';
    prop(x + w / 2, y + d / 2, function () {
      shadowEllipse(x + w / 2, y + d / 2, w * 0.55, d * 0.7, 0.3);
      rect3(x, y + d * 0.55, w, d * 0.45, 0, 0.55, shade(col, 16), col, shade(col, -14), 'rgba(0,0,0,.45)');
      rect3(x, y, w, d * 0.55, 0.55, 0.62, shade(col, 26), shade(col, 2), shade(col, -20), 'rgba(0,0,0,.4)');
      /* 버튼 장식 */
      for (var i = 0; i < 3; i++) {
        var p = P(x + w * (0.2 + i * 0.3), y + d * 0.28, 1.15);
        /* noop */ void p;
      }
    });
  }

  function roundTable(x, y, r, col) {
    prop(x, y, function () {
      shadowEllipse(x, y, r * 1.15, r * 1.15, 0.3);
      var p = P(x, y, 0), top = P(x, y, 0.74), s = cam.s;
      ctx.beginPath(); ctx.moveTo(p.x - r * TW * s * 0.3, p.y); ctx.lineTo(top.x - r * TW * s * 0.3, top.y);
      ctx.lineTo(top.x + r * TW * s * 0.3, top.y); ctx.lineTo(p.x + r * TW * s * 0.3, p.y); ctx.closePath();
      ctx.fillStyle = '#2A1B0F'; ctx.fill();
      ctx.beginPath(); ctx.ellipse(top.x, top.y, r * TW * s, r * TW * s * 0.55, 0, 0, Math.PI * 2);
      ctx.fillStyle = col || MAT.deskTop; ctx.fill();
      ctx.strokeStyle = 'rgba(235,208,138,.45)'; ctx.lineWidth = 1; ctx.stroke();
    });
  }

  /* ---------- trading screens ---------- */
  function candleChart(px, py, w, h, seed) {
    var n = Math.max(4, Math.round(w / 5));
    var step = w / n;
    for (var i = 0; i < n; i++) {
      var r = rnd(seed + i * 3.1), r2 = rnd(seed + i * 7.7);
      var cw = Math.max(1.1, step * 0.5);
      var x = px + i * step + (step - cw) / 2;
      var base = py + h * (0.3 + r * 0.42);
      var hh = h * (0.1 + r2 * 0.28);
      var isUp = rnd(seed + i * 5.3) > 0.4;
      ctx.fillStyle = isUp ? 'rgba(47,207,139,.92)' : 'rgba(255,95,95,.92)';
      ctx.fillRect(x, base - hh, cw, hh);
      ctx.fillRect(x + cw * 0.4, base - hh - h * 0.1, Math.max(.6, cw * 0.2), h * 0.1);
      ctx.fillRect(x + cw * 0.4, base, Math.max(.6, cw * 0.2), h * 0.08);
    }
  }
  function drawScreen(cx, y, w, z, seed, kind) {
    var a = P(cx - w / 2, y, z), b = P(cx + w / 2, y, z);
    var s = cam.s;
    var hpx = 0.68 * ZH * s;
    if (b.x - a.x < 4) { hpx = Math.max(5, hpx); }
    /* 스탠드 */
    ctx.fillStyle = '#0A0E14';
    ctx.fillRect((a.x + b.x) / 2 - Math.max(.8, 1.2 * s), a.y, Math.max(1.6, 2.4 * s), 3 * s);
    /* 베젤 */
    ctx.fillStyle = '#0B1017';
    ctx.fillRect(a.x - .6, a.y - hpx - .6, (b.x - a.x) + 1.2, hpx + 1.2);
    var g = ctx.createLinearGradient(a.x, a.y - hpx, b.x, a.y);
    g.addColorStop(0, '#1C6E92'); g.addColorStop(.5, '#11455C'); g.addColorStop(1, '#08222F');
    ctx.fillStyle = g;
    ctx.fillRect(a.x + 1, a.y - hpx + 1, (b.x - a.x) - 2, hpx - 2);
    if (kind === 'book') {
      for (var i = 0; i < 5; i++) {
        var ww = (b.x - a.x) * (0.18 + rnd(seed + i * 2.3) * 0.62);
        ctx.fillStyle = i % 2 ? 'rgba(47,207,139,.75)' : 'rgba(255,95,95,.7)';
        ctx.fillRect(a.x + 1.5, a.y - hpx + 2 + i * (hpx - 4) / 5, ww, Math.max(1, (hpx - 5) / 5));
      }
    } else if (b.x - a.x > 8) {
      candleChart(a.x + 2, a.y - hpx * 0.82, (b.x - a.x) - 4, hpx * 0.66, seed);
    }
    /* 화면 글로우 */
    ctx.save(); ctx.globalAlpha = .5;
    var gl = ctx.createRadialGradient((a.x + b.x) / 2, a.y - hpx * .5, 1, (a.x + b.x) / 2, a.y - hpx * .5, Math.max(14, (b.x - a.x) * 1.5));
    gl.addColorStop(0, 'rgba(90,190,240,.5)'); gl.addColorStop(1, 'rgba(90,190,240,0)');
    ctx.fillStyle = gl;
    ctx.beginPath(); ctx.ellipse((a.x + b.x) / 2, a.y - hpx * .5, Math.max(14, (b.x - a.x) * 1.5), Math.max(10, hpx), 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    /* 화면 반사광 */
    ctx.fillStyle = 'rgba(180,225,250,.10)';
    ctx.beginPath(); ctx.moveTo(a.x + 1, a.y - hpx + 1); ctx.lineTo(a.x + (b.x - a.x) * 0.35, a.y - hpx + 1);
    ctx.lineTo(a.x + (b.x - a.x) * 0.12, a.y - 1); ctx.lineTo(a.x + 1, a.y - 1); ctx.closePath(); ctx.fill();
  }
  function monitorBank(cx, y, span, z, seed, kind) {
    var n = 3, each = span / n;
    for (var k = 0; k < n; k++) {
      drawScreen(cx - span / 2 + each * (k + 0.5), y, each * 0.92, z + (k === 1 ? 0.1 : 0), seed * 7 + k * 3, (k === 2 || kind === 'book') ? 'book' : 'chart');
    }
  }

  function rug(x, y, w, d, col1, col2) {
    prop(x + w / 2, y + d / 2, function () {
      var p = [P(x, y), P(x + w, y), P(x + w, y + d), P(x, y + d)];
      poly(p, col1 || 'rgba(20,30,48,.86)');
      var q = [P(x + 0.3, y + 0.3), P(x + w - 0.3, y + 0.3), P(x + w - 0.3, y + d - 0.3), P(x + 0.3, y + d - 0.3)];
      poly(q, null, col2 || 'rgba(200,162,74,.32)', 1.1);
    });
  }

  /* ---------------- 중앙 시세 기둥 (LED market tower) ---------------- */
  function tickerTower(cx, cy) {
    prop(cx, cy, function () {
      var s = cam.s, R = 1.12;
      shadowEllipse(cx, cy, 1.9, 1.9, 0.42);
      /* 스톤 베이스 */
      rect3(cx - R - 0.25, cy - R - 0.25, (R + 0.25) * 2, (R + 0.25) * 2, 0, 0.42, '#E2DCCE', '#C6BEAE', '#ADA393', 'rgba(120,110,95,.3)');
      rect3(cx - R, cy - R, R * 2, R * 2, 0.42, 0.5, '#DFE3E8', '#B4BCC6', '#98A2AC', 'rgba(120,110,95,.3)');
      /* LED 바디 */
      rect3(cx - R, cy - R, R * 2, R * 2, 0.92, 4.0, '#0A121C', '#070C13', '#05090E', 'rgba(200,162,74,.35)');
      /* 두 면의 시세 패널 */
      screenFrameY(cx - R + 0.07, cx + R - 0.07, cy + R + 0.012, 1.0, 4.78, 'rgba(200,162,74,.55)');
      /* 황동 캡 */
      rect3(cx - R - 0.12, cy - R - 0.12, (R + 0.12) * 2, (R + 0.12) * 2, 4.92, 0.2, '#D8B463', '#8A6A2A', '#6B5220', 'rgba(255,235,180,.5)');
      var c = P(cx, cy, 5.36);
      ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(58,40,12,.95)';
      ctx.font = '900 ' + Math.max(6, 6.2 * s / .55).toFixed(1) + 'px ' + FONT;
      ctx.fillText('TUNNI MARKETS', c.x, c.y);
      ctx.restore();
      /* 글로우 */
      var gl = ctx.createRadialGradient(P(cx, cy, 4.9).x, P(cx, cy, 4.9).y, 1, P(cx, cy, 4.9).x, P(cx, cy, 4.9).y, 80 * s);
      gl.addColorStop(0, 'rgba(90,190,240,.26)'); gl.addColorStop(1, 'rgba(90,190,240,0)');
      ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(P(cx, cy, 4.9).x, P(cx, cy, 4.9).y, 80 * s, 0, Math.PI * 2); ctx.fill();
    });
  }


  /* 벽면 대형 지수 보드 */
  /* data.js 의 TICKER를 그대로 읽어 벽면 지수 보드 행을 만든다. 없으면 fallback 사용. */
  function tickerRows(syms, fallback) {
    var src = (typeof TICKER !== 'undefined' && TICKER) ? TICKER : null;
    if (!src) return fallback;
    var out = [];
    for (var i = 0; i < syms.length; i++) {
      for (var j = 0; j < src.length; j++) {
        if (src[j].sym === syms[i]) { out.push([src[j].sym, src[j].last, src[j].chg, !!src[j].up]); break; }
      }
    }
    return out.length === syms.length ? out : fallback;
  }
  function wallBoardY(x0, x1, y, z0, z1, title, rows) {
    screenFrameY(x0, x1, y, z0, z1, 'rgba(227,194,116,.75)');
    planeY(x0 + 0.06, x1 - 0.06, y - 0.02, z0 + 0.06, z1 - 0.06, function (w, h) {
      ledBack(w, h);
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(242,200,119,.98)';
      ctx.font = '900 ' + (h * 0.12).toFixed(3) + 'px ' + FONT;
      ctx.fillText(title, w * 0.02, h * 0.03);
      var n = rows.length, rh = (h * 0.72) / n;
      for (var i = 0; i < n; i++) {
        var r = rows[i], yy = h * 0.2 + i * rh;
        ctx.textAlign = 'left';
        ctx.fillStyle = 'rgba(226,238,246,.82)';
        ctx.font = '900 ' + (rh * 0.46).toFixed(3) + 'px ' + FONT;
        ctx.fillText(r[0], w * 0.02, yy);
        ctx.textAlign = 'right';
        ctx.fillStyle = 'rgba(244,240,228,.96)';
        ctx.font = '900 ' + (rh * 0.56).toFixed(3) + 'px ' + FONT;
        ctx.fillText(r[1], w * 0.7, yy);
        ctx.fillStyle = r[3] ? '#2FCF8B' : '#FF5F5F';
        ctx.shadowColor = r[3] ? 'rgba(47,207,139,.6)' : 'rgba(255,95,95,.6)';
        ctx.shadowBlur = 4;
        ctx.fillText(r[2], w * 0.985, yy);
        ctx.shadowBlur = 0;
      }
    });
  }
  function wallBoardX(y0, y1, x, z0, z1, title, rows) {
    var q = [P(x, y0, z0), P(x, y1, z0), P(x, y1, z1), P(x, y0, z1)];
    poly(q, '#060B12'); poly(q, null, 'rgba(227,194,116,.7)', 1.4);
    planeXx(x + 0.03, y0 + 0.05, y1 - 0.05, z0 + 0.05, z1 - 0.05, function (w, h) {
      ledBack(w, h);
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(242,200,119,.98)';
      ctx.font = '900 ' + (h * 0.12).toFixed(3) + 'px ' + FONT;
      ctx.fillText(title, w * 0.03, h * 0.03);
      var n = rows.length, rh = (h * 0.72) / n;
      for (var i = 0; i < n; i++) {
        var r = rows[i], yy = h * 0.2 + i * rh;
        ctx.textAlign = 'left';
        ctx.fillStyle = 'rgba(226,238,246,.82)';
        ctx.font = '900 ' + (rh * 0.46).toFixed(3) + 'px ' + FONT;
        ctx.fillText(r[0], w * 0.03, yy);
        ctx.textAlign = 'right';
        ctx.fillStyle = 'rgba(244,240,228,.96)';
        ctx.font = '900 ' + (rh * 0.54).toFixed(3) + 'px ' + FONT;
        ctx.fillText(r[1], w * 0.72, yy);
        ctx.fillStyle = r[3] ? '#2FCF8B' : '#FF5F5F';
        ctx.fillText(r[2], w * 0.98, yy);
      }
    });
  }

  /* ---------------- 디지털 보드 (시세·캘린더·지도) ---------------- */
  function boardY(x0, x1, y, z0, z1, title, sub, accent, bars) {
    prop((x0 + x1) / 2, y, function () {
      var q = [P(x0, y, z0), P(x1, y, z0), P(x1, y, z1), P(x0, y, z1)];
      poly(q, '#080D14');
      poly(q, null, 'rgba(200,162,74,.45)', 1.4);
      planeY(x0, x1, y - 0.01, z0, z1, function (w, h) {
        ledBack(w, h);
        ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        ctx.fillStyle = accent;
        ctx.font = '900 ' + Math.max(0.1, h * 0.2).toFixed(3) + 'px ' + FONT;
        ctx.fillText(title, w * 0.05, h * 0.1);
        ctx.fillStyle = 'rgba(226,238,246,.72)';
        ctx.font = '800 ' + Math.max(0.07, h * 0.12).toFixed(3) + 'px ' + FONT;
        ctx.fillText(sub, w * 0.05, h * 0.34);
        if (bars) {
          var n = 9, bw = (w * 0.9) / n;
          for (var i = 0; i < n; i++) {
            var up = rnd(i * 3.7) > 0.42;
            var bh = h * (0.1 + rnd(i * 5.1) * 0.3);
            ctx.fillStyle = up ? 'rgba(47,207,139,.85)' : 'rgba(255,95,95,.8)';
            ctx.fillRect(w * 0.05 + i * bw, h * 0.94 - bh, bw * 0.62, bh);
          }
        } else {
          for (var k = 0; k < 3; k++) {
            ctx.fillStyle = k === 0 ? 'rgba(47,207,139,.8)' : k === 1 ? 'rgba(242,200,119,.8)' : 'rgba(255,95,95,.7)';
            ctx.fillRect(w * 0.05, h * (0.62 + k * 0.11), w * (0.9 - k * 0.2), h * 0.045);
          }
        }
      });
    });
  }
  function boardX(y0, y1, x, z0, z1, title, sub, accent) {
    prop(x, (y0 + y1) / 2, function () {
      var q = [P(x, y0, z0), P(x, y1, z0), P(x, y1, z1), P(x, y0, z1)];
      poly(q, '#080D14');
      poly(q, null, 'rgba(200,162,74,.45)', 1.4);
      planeXx(x + 0.01, y0, y1, z0, z1, function (w, h) {
        ledBack(w, h);
        ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        ctx.fillStyle = accent;
        ctx.font = '900 ' + Math.max(0.1, h * 0.16).toFixed(3) + 'px ' + FONT;
        ctx.fillText(title, w * 0.07, h * 0.1);
        ctx.fillStyle = 'rgba(226,238,246,.7)';
        ctx.font = '800 ' + Math.max(0.07, h * 0.1).toFixed(3) + 'px ' + FONT;
        ctx.fillText(sub, w * 0.07, h * 0.32);
        for (var i = 0; i < 4; i++) {
          ctx.fillStyle = i % 2 ? 'rgba(47,207,139,.55)' : 'rgba(255,95,95,.45)';
          ctx.fillRect(w * 0.07, h * (0.5 + i * 0.11), w * (0.82 - i * 0.1), h * 0.05);
        }
      });
    });
  }

  /* ---------------- 원자재 전용 보드 (금·은·구리·WTI) ---------------- */
  function commodityBoard(x0, x1, y, z0, z1) {
    prop((x0 + x1) / 2, y, function () {
      var q = [P(x0, y, z0), P(x1, y, z0), P(x1, y, z1), P(x0, y, z1)];
      poly(q, '#080D14');
      poly(q, null, 'rgba(200,162,74,.5)', 1.4);
      var d = (typeof COMMODITY_DESK !== 'undefined' && COMMODITY_DESK) ? COMMODITY_DESK : null;
      var mk = (d && d.markets && d.markets.length) ? d.markets : [
        { name: '금', en: 'GOLD', last: '$3,805', chg: '−0.75%', up: false },
        { name: '은', en: 'SILVER', last: '$45.54', chg: '−3.62%', up: false },
        { name: '구리', en: 'COPPER', last: '$5.63', chg: '−0.49%', up: false },
        { name: 'WTI', en: 'CRUDE', last: '$82.15', chg: '+0.17%', up: true }
      ];
      planeY(x0, x1, y - 0.01, z0, z1, function (w, h) {
        ledBack(w, h);
        ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        ctx.fillStyle = '#F2C877';
        ctx.font = '900 ' + (h * 0.19).toFixed(3) + 'px ' + FONT;
        ctx.fillText('COMMODITIES LIVE', w * 0.035, h * 0.05);
        ctx.fillStyle = 'rgba(226,238,246,.62)';
        ctx.font = '800 ' + (h * 0.115).toFixed(3) + 'px ' + FONT;
        ctx.fillText('GOLD · SILVER · COPPER · WTI', w * 0.035, h * 0.25);
        var n = Math.min(4, mk.length), cw = (w * 0.93) / n;
        for (var i = 0; i < n; i++) {
          var m = mk[i], cx = w * 0.035 + i * cw;
          ctx.fillStyle = 'rgba(226,238,246,.6)';
          ctx.font = '900 ' + (h * 0.08).toFixed(3) + 'px ' + FONT;
          ctx.fillText((m.name || '') + ' ' + (m.en || ''), cx, h * 0.46);
          ctx.fillStyle = 'rgba(248,244,232,.97)';
          ctx.font = '900 ' + (h * 0.135).toFixed(3) + 'px ' + FONT;
          ctx.fillText(String(m.last || '').replace('$', ''), cx, h * 0.55);
          ctx.fillStyle = m.up ? '#2FCF8B' : '#FF5F5F';
          ctx.shadowColor = m.up ? 'rgba(47,207,139,.55)' : 'rgba(255,95,95,.55)';
          ctx.shadowBlur = 4;
          ctx.font = '900 ' + (h * 0.1).toFixed(3) + 'px ' + FONT;
          ctx.fillText(m.chg || '', cx, h * 0.76);
          ctx.shadowBlur = 0;
          if (i) {
            ctx.fillStyle = 'rgba(120,140,160,.3)';
            ctx.fillRect(cx - w * 0.015, h * 0.44, 0.006, h * 0.44);
          }
        }
        ctx.fillStyle = 'rgba(226,238,246,.38)';
        ctx.font = '700 ' + (h * 0.05).toFixed(3) + 'px ' + FONT;
        ctx.fillText((d && d.asOfLabel ? d.asOfLabel : '2026.12.05 기준') + ' · USD', w * 0.035, h * 0.93);
      });
    });
  }

  /* ---------------- 트레이딩 데스크 (멀티 모니터) ---------------- */
  function warTable(x, y, w, seats) {
    prop(x + w / 2, y, function () {
      shadowEllipse(x + w / 2, y + 0.6, w * 0.58, 0.8, 0.36);
      rect3(x, y, w, 1.2, 0, 0.74, MAT.deskTop, MAT.deskRight, MAT.deskFront, 'rgba(200,162,74,.3)');
      /* 황동 인레이 + 서류 */
      line(P(x + 0.12, y + 1.12, 0.75), P(x + w - 0.12, y + 1.12, 0.75), 'rgba(235,208,138,.45)', 1.1);
      /* 하단 전선 트레이 */
      rect3(x + 0.2, y + 1.0, w - 0.4, 0.13, 0.14, 0.13, '#1B212A', '#11161D', '#0B0F15');
      /* 좌석별 멀티 모니터 */
      seats.forEach(function (sx, i) { monitorBank(sx, y + 0.16, 1.5, 1.02, i + 1); });
      seats.forEach(function (sx) { deskChair(sx, y + 1.68); });
      /* 서류 · 전화기 · 컵 */
      var p = P(x + 0.75, y + 0.55, 0.78), s = cam.s;
      ctx.fillStyle = 'rgba(232,226,212,.9)';
      ctx.fillRect(p.x - 3 * s, p.y - 5 * s, 8 * s, 5 * s);
      ctx.fillStyle = 'rgba(200,162,74,.35)';
      ctx.fillRect(p.x - 3 * s, p.y - 5 * s, 8 * s, 1.2 * s);
      var q2 = P(x + w - 0.85, y + 0.55, 0.78);
      ctx.beginPath(); ctx.ellipse(q2.x, q2.y, 0.16 * TW * s, 0.1 * TW * s, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#EFEFEA'; ctx.fill();
      for (var i2 = 0; i2 < 2; i2++) {
        var ph = P(x + w - 0.55, y + 0.95 - i2 * 0.22, 0.8);
        ctx.fillStyle = '#151A21';
        ctx.fillRect(ph.x - 3 * s, ph.y - 2 * s, 7 * s, 3 * s);
        ctx.fillStyle = i2 ? 'rgba(47,207,139,.85)' : 'rgba(255,95,95,.8)';
        ctx.fillRect(ph.x + 2 * s, ph.y - 1.6 * s, 1.4 * s, 1.2 * s);
      }
    });
  }

  /* ---------------- 커피 · 위스키 바 ---------------- */
  function coffeeBar(x, y, w) {
    prop(x + w / 2, y, function () {
      var s = cam.s;
      shadowEllipse(x + w / 2, y + 0.45, w * 0.58, 0.6, 0.34);
      rect3(x, y, w, 0.9, 0, 1.05, '#C9A472', '#A9825A', '#8A6844', 'rgba(200,162,74,.35)');
      line(P(x + 0.08, y + 0.02, 1.06), P(x + w - 0.08, y + 0.02, 1.06), 'rgba(235,208,138,.55)', 1.4);
      /* 에스프레소 머신 */
      rect3(x + 0.2, y + 0.12, 1.15, 0.6, 1.05, 0.62, '#8C9199', '#4A5058', '#2C323A', 'rgba(0,0,0,.4)');
      ctx.fillStyle = 'rgba(242,200,119,.85)';
      ctx.fillRect(P(x + 0.28, y + 0.2, 1.5).x, P(x + 0.28, y + 0.2, 1.5).y - 2, 12 * s, 2);
      /* 병 선반 (백라이트) */
      var q = [P(x + 0.3, y + 0.02, 2.45), P(x + w - 0.3, y + 0.02, 2.45), P(x + w - 0.3, y + 0.02, 3.75), P(x + 0.3, y + 0.02, 3.75)];
      poly(q, 'rgba(10,14,20,.94)'); poly(q, null, 'rgba(200,162,74,.6)', 1.2);
      var t = P(x + w / 2, y + 0.02, 3.48);
      ctx.save(); ctx.textAlign = 'center';
      ctx.fillStyle = '#F2C877';
      ctx.font = '900 ' + Math.max(6, 6.6 * cam.s / .55).toFixed(1) + 'px ' + FONT;
      ctx.fillText('THE FLOOR BAR', t.x, t.y);
      ctx.fillStyle = 'rgba(255,255,255,.5)';
      ctx.font = '600 ' + Math.max(5, 5.2 * cam.s / .55).toFixed(1) + 'px ' + FONT;
      ctx.fillText('espresso · bourbon · sparkling', t.x, t.y + 8.5 * cam.s / .55);
      ctx.restore();
      /* 병 */
      for (var i = 0; i < 6; i++) {
        var bx = P(x + 0.45 + i * (w - 0.9) / 6, y + 0.02, 2.55);
        ctx.fillStyle = i % 3 === 0 ? 'rgba(198,126,52,.9)' : i % 3 === 1 ? 'rgba(120,160,90,.85)' : 'rgba(180,120,60,.8)';
        ctx.fillRect(bx.x - 1.4 * s, bx.y - 12 * s, 3 * s, 12 * s);
        ctx.fillRect(bx.x - 0.7 * s, bx.y - 17 * s, 1.4 * s, 5 * s);
      }
      /* 스툴 */
      [0.55, 1.35, 2.15].forEach(function (dx) {
        var sx = x + dx * w / 2.8 + 0.3, p0 = P(sx, y + 1.4, 0.66);
        line(P(sx, y + 1.4, 0), p0, '#3A4048', 2 * s);
        ctx.beginPath(); ctx.ellipse(p0.x, p0.y, 0.28 * TW * s, 0.16 * TW * s, 0, 0, Math.PI * 2);
        ctx.fillStyle = MAT.leather; ctx.fill();
        ctx.strokeStyle = 'rgba(235,208,138,.3)'; ctx.lineWidth = 1; ctx.stroke();
      });
    });
  }

  /* ---------------- 트레이딩 플로어 데스크 뱅크 ---------------- */
  function deskBank(x, y, w, d) {
    prop(x + w / 2, y + d / 2, function () {
      /* 2열 대향 데스크 */
      var rows = [y + 0.2, y + d - 1.55];
      rows.forEach(function (ry, ri) {
        rect3(x, ry, w, 0.95, 0, 0.74, MAT.deskTop, MAT.deskRight, MAT.deskFront, 'rgba(200,162,74,.28)');
        line(P(x + 0.1, ry + 0.9, 0.75), P(x + w - 0.1, ry + 0.9, 0.75), 'rgba(235,208,138,.4)', 1);
        var n = 2;
        for (var i = 0; i < n; i++) {
          var cx = x + w * (0.28 + i * 0.44);
          monitorBank(cx, ry + (ri ? -0.02 : 0.98), 1.25, 1.0, ri * 3 + i + 2);
          deskChair(cx, ry + (ri ? -0.55 : 1.5));
        }
        /* 서류 뭉치 */
        var pp = P(x + w - 0.25, ry + 0.45, 0.78), s = cam.s;
        ctx.fillStyle = 'rgba(228,222,206,.85)';
        ctx.fillRect(pp.x - 3 * s, pp.y - 4 * s, 7 * s, 4 * s);
      });
      /* 중앙 파티션 + LED 스트립 */
      rect3(x + 0.1, y + d / 2 - 0.12, w - 0.2, 0.24, 0.74, 0.75, '#1D232C', '#12171E', '#0A0E14', 'rgba(200,162,74,.25)');
      line(P(x + 0.12, y + d / 2, 1.5), P(x + w - 0.12, y + d / 2, 1.5), 'rgba(90,190,240,.55)', 1.6);
    });
  }

  /* ---------------- 글래스 월 ---------------- */
  function glassSeg(a, b, h, opts) {
    opts = opts || {};
    var q = [P(a[0], a[1], 0), P(b[0], b[1], 0), P(b[0], b[1], h), P(a[0], a[1], h)];
    poly(q, opts.tint || 'rgba(120,180,215,.10)');
    poly(q, null, 'rgba(200,162,74,.42)', 1.1);
    /* 황동 프레임 */
    line(P(a[0], a[1], h), P(b[0], b[1], h), 'rgba(216,180,99,.95)', 2.2);
    line(P(a[0], a[1], 0.06), P(b[0], b[1], 0.06), 'rgba(216,180,99,.6)', 1.6);
    var len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    var steps = Math.max(1, Math.round(len / 1.1));
    for (var i = 0; i <= steps; i++) {
      var t = i / steps;
      var mx = a[0] + (b[0] - a[0]) * t, my = a[1] + (b[1] - a[1]) * t;
      line(P(mx, my, 0.06), P(mx, my, h), 'rgba(90,104,118,.2)', 0.9);
    }
    /* 유리 반사 */
    var r0 = P(a[0], a[1], h * 0.9), r1 = P(b[0], b[1], h * 0.55);
    line(r0, r1, 'rgba(255,255,255,.55)', 3);
  }

  /* ---------------- WAR ROOM : 자산배분 전략실 ---------------- */
  function warRoom(x0, y0, x1, y1) {
    prop((x0 + x1) / 2, (y0 + y1) / 2 + 0.1, function () {
      var s = cam.s, H = 3.3;
      /* 바닥 카펫 */
      var q = [P(x0 + 0.06, y0 + 0.06), P(x1 - 0.06, y0 + 0.06), P(x1 - 0.06, y1 - 0.06), P(x0 + 0.06, y1 - 0.06)];
      poly(q, 'rgba(228,238,246,.96)');
      poly(q, null, 'rgba(120,140,160,.32)', 1.2);
      var q2 = [P(x0 + 0.5, y0 + 0.4), P(x1 - 0.5, y0 + 0.4), P(x1 - 0.5, y1 - 0.4), P(x0 + 0.5, y1 - 0.4)];
      poly(q2, null, 'rgba(120,140,160,.22)', 1);
      /* 마켓 맵 스크린 */
      screenFrameY(x0 + 0.9, x1 - 0.9, y0 + 0.1, 1.15, 3.15, 'rgba(200,162,74,.7)');
      planeY(x0 + 0.94, x1 - 0.94, y0 + 0.09, 1.19, 3.11, function (w, h) { paintMarketMap(w, h); });
      /* 회의 테이블 */
      var tx = x0 + 1.5, tw = (x1 - x0) - 3.0, ty = (y0 + y1) / 2 - 0.65;
      shadowEllipse(tx + tw / 2, ty + 0.65, tw * 0.55, 0.9, 0.4);
      rect3(tx, ty, tw, 1.3, 0, 0.76, MAT.deskTop, MAT.deskRight, MAT.deskFront, 'rgba(217,180,92,.5)');
      line(P(tx + 0.12, ty + 0.05, 0.77), P(tx + tw - 0.12, ty + 0.05, 0.77), 'rgba(235,208,138,.5)', 1.2);
      /* 테이블 위 서류 · 노트북 · 물병 */
      for (var i = 0; i < 5; i++) {
        var dx = tx + 0.5 + i * (tw - 1.0) / 5;
        var pp = P(dx, ty + 0.45 + (i % 2) * 0.35, 0.8);
        ctx.fillStyle = i % 2 ? 'rgba(232,226,212,.9)' : 'rgba(140,180,205,.35)';
        ctx.fillRect(pp.x - 4 * s, pp.y - 3 * s, 9 * s, 5 * s);
        ctx.fillStyle = 'rgba(47,207,139,.5)';
        ctx.fillRect(pp.x - 4 * s, pp.y - 3 * s, 9 * s, 1 * s);
      }
      var lap = P(tx + tw * 0.32, ty + 0.28, 0.82);
      ctx.fillStyle = '#151A21'; ctx.fillRect(lap.x - 5 * s, lap.y - 3 * s, 11 * s, 4 * s);
      ctx.fillStyle = 'rgba(90,190,240,.55)'; ctx.fillRect(lap.x - 4 * s, lap.y - 2.4 * s, 9 * s, 3 * s);
      /* 의자 */
      var seatN = 4, seatS = 4;
      for (var k = 0; k < seatN; k++) deskChair(tx + 0.7 + k * (tw - 1.4) / (seatN - 1), ty - 0.42);
      for (var m = 0; m < seatS; m++) deskChair(tx + 0.7 + m * (tw - 1.4) / (seatS - 1), ty + 1.72);
      /* 황동 펜던트 */
      [0.3, 0.5, 0.7].forEach(function (t2, idx) {
        var lx = tx + tw * t2;
        var a = P(lx, ty + 0.65, 5.0), b = P(lx, ty + 0.65, 3.95);
        line(a, b, 'rgba(216,180,99,.55)', 1.2);
        var p0 = P(lx, ty + 0.65, 3.9);
        var gl = ctx.createRadialGradient(p0.x, p0.y, 1, p0.x, p0.y, 26 * s);
        gl.addColorStop(0, 'rgba(255,214,140,.62)'); gl.addColorStop(1, 'rgba(255,214,140,0)');
        ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(p0.x, p0.y, 34 * s, 0, Math.PI * 2); ctx.fill();
        roundRect(p0.x - 9 * s, p0.y - 2 * s, 18 * s, 3.4 * s, 1.6 * s);
        ctx.fillStyle = idx === 1 ? '#F2C877' : '#D8B463'; ctx.fill();
      });
      /* 유리벽 */
      glassSeg([x0, y0], [x1, y0], H, { tint: 'rgba(120,180,215,.07)' });
      glassSeg([x0, y0], [x0, y1], H);
      glassSeg([x1, y0], [x1, y1], H);
      glassSeg([x0, y1], [16.35, y1], H);
      glassSeg([18.75, y1], [x1, y1], H);
      /* 문 프레임 */
      line(P(16.35, y1, 0), P(16.35, y1, H), 'rgba(80,94,108,.85)', 2.4);
      line(P(18.75, y1, 0), P(18.75, y1, H), 'rgba(80,94,108,.85)', 2.4);
      /* 워룸 사인 · 배분 보드 (유리벽 상단) */
      var sxp0 = x0 + 2.1, sxp1 = x1 - 2.1, zy0 = H + 0.14, zy1 = H + 0.76;
      var q3 = [P(sxp0, y1 + 0.05, zy0), P(sxp1, y1 + 0.05, zy0), P(sxp1, y1 + 0.05, zy1), P(sxp0, y1 + 0.05, zy1)];
      poly(q3, '#152230');
      poly(q3, null, 'rgba(203,214,224,.85)', 2);
      planeY(sxp0, sxp1, y1 + 0.04, zy0, zy1, function (w, h) {
        ctx.fillStyle = '#0B1520'; ctx.fillRect(0, 0, w, h);
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillStyle = '#F5DFA6';
        ctx.font = '900 ' + (h * 0.46).toFixed(3) + 'px ' + FONT;
        ctx.fillText('WAR ROOM', w * 0.025, h * 0.52);
        ctx.fillStyle = 'rgba(226,238,246,.72)';
        ctx.font = '800 ' + (h * 0.3).toFixed(3) + 'px ' + FONT;
        ctx.fillText('자산배분 전략실 · ALLOCATION / RISK / EXECUTION', w * 0.25, h * 0.54);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#2FCF8B';
        ctx.font = '900 ' + (h * 0.44).toFixed(3) + 'px ' + FONT;
        ctx.fillText('40 / 30 / 30', w * 0.975, h * 0.52);
      });
      /* 실링 LED 바 */
      line(P(x0 + 0.3, y0 + 0.05, H + 0.15), P(x1 - 0.3, y0 + 0.05, H + 0.15), 'rgba(120,210,255,.55)', 2.4);
      /* 내부 LED 띠 — 회의 테이블 위 */
      var cl = P(x0 + 1.2, (y0 + y1) / 2, H - 0.05), cr = P(x1 - 1.2, (y0 + y1) / 2, H - 0.05);
      line(cl, cr, 'rgba(190,230,255,.5)', 3);
      var cg = ctx.createRadialGradient((cl.x + cr.x) / 2, (cl.y + cr.y) / 2, 1, (cl.x + cr.x) / 2, (cl.y + cr.y) / 2, 120 * s);
      cg.addColorStop(0, 'rgba(150,215,255,.28)'); cg.addColorStop(1, 'rgba(150,215,255,0)');
      ctx.fillStyle = cg;
      ctx.beginPath(); ctx.ellipse((cl.x + cr.x) / 2, (cl.y + cr.y) / 2, 120 * s, 52 * s, 0, 0, Math.PI * 2); ctx.fill();
    });
  }

  /* ---------------- 리셉션 ---------------- */
  function receptionDesk(x, y, w) {
    prop(x + w / 2, y, function () {
      var s = cam.s;
      shadowEllipse(x + w / 2, y + 0.4, w * 0.6, 0.6, 0.34);
      rect3(x, y, w, 0.85, 0, 1.02, '#C9A472', '#A9825A', '#8A6844', 'rgba(200,162,74,.4)');
      rect3(x + 0.15, y + 0.08, w * 0.5, 0.5, 1.02, 0.4, '#20262F', '#141920', '#0C1016');
      var p = P(x + w / 2, y + 0.3, 1.55);
      ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(70,50,18,.9)';
      ctx.font = '900 ' + Math.max(5.6, 6 * s / .55).toFixed(1) + 'px ' + FONT;
      ctx.fillText('TUNNI CAPITAL', p.x, p.y);
      ctx.restore();
    });
  }

  /* ---------------- build scene ---------------- */
  function buildProps() {
    PROPS = [];

    /* ===== 👑 투니 대표실 — CEO SUITE ===== */
    rug(1.4, 1.3, 7.2, 6.1, 'rgba(74,98,122,.32)', 'rgba(180,140,80,.45)');
    prop(5.0, 2.9, function () {
      var s = cam.s;
      shadowEllipse(5.0, 2.9, 2.0, 0.95, 0.42);
      /* 다크 월넛 대표 데스크 */
      rect3(3.3, 2.2, 3.4, 1.2, 0, 0.78, MAT.deskTop, MAT.deskRight, MAT.deskFront, 'rgba(200,162,74,.4)');
      line(P(3.42, 2.26, 0.79), P(6.58, 2.26, 0.79), 'rgba(235,208,138,.5)', 1.2);
      /* 모니터 뱅크 */
      monitorBank(4.35, 2.34, 1.7, 0.82, 3);
      /* 황동 스탠드 램프 */
      var lp = P(6.2, 2.32, 0.82), lt = P(6.2, 2.32, 1.6);
      line(lp, lt, 'rgba(216,180,99,.9)', 2);
      var gl = ctx.createRadialGradient(P(6.2, 2.32, 1.66).x, P(6.2, 2.32, 1.66).y, 1, P(6.2, 2.32, 1.66).x, P(6.2, 2.32, 1.66).y, 24 * s);
      gl.addColorStop(0, 'rgba(255,214,140,.5)'); gl.addColorStop(1, 'rgba(255,214,140,0)');
      ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(P(6.2, 2.32, 1.66).x, P(6.2, 2.32, 1.66).y, 24 * s, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(P(6.2, 2.32, 1.68).x, P(6.2, 2.32, 1.68).y, 7 * s, 4 * s, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#F2C877'; ctx.fill();
      /* 명패 */
      var p = P(5.9, 2.75, 0.92);
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(-0.5);
      ctx.fillStyle = '#161A20'; ctx.fillRect(-19 * s / .55, -4 * s / .55, 38 * s / .55, 9 * s / .55);
      ctx.strokeStyle = 'rgba(235,208,138,.8)'; ctx.lineWidth = 1;
      ctx.strokeRect(-19 * s / .55, -4 * s / .55, 38 * s / .55, 9 * s / .55);
      ctx.fillStyle = '#F2C877'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '900 ' + (4.8 * s / .55).toFixed(1) + 'px ' + FONT;
      ctx.fillText('TUNNI · CEO', 0, 0.5); ctx.restore();
      /* 서류 트레이 */
      var q = P(3.9, 2.62, 0.82);
      ctx.fillStyle = 'rgba(232,226,212,.92)'; ctx.fillRect(q.x - 12 * s / .55, q.y - 2, 24 * s / .55, 7 * s / .55);
      ctx.strokeStyle = 'rgba(200,162,74,.4)'; ctx.strokeRect(q.x - 12 * s / .55, q.y - 2, 24 * s / .55, 7 * s / .55);
    });
    deskChair(5.0, 1.72);
    /* 월넛 크레덴자 */
    prop(1.15, 1.28, function () {
      rect3(1.15, 1.0, 1.9, 0.55, 0, 2.6, '#C9A472', '#A9825A', '#8A6844', 'rgba(200,162,74,.3)');
      for (var i = 0; i < 4; i++) {
        line(P(1.2, 1.0, 0.3 + i * 0.58), P(3.0, 1.0, 0.3 + i * 0.58), 'rgba(235,208,138,.22)', 1);
      }
      /* 황동 오브제 */
      var o = P(1.55, 0.96, 1.0);
      ctx.beginPath(); ctx.arc(o.x, o.y, 4.5 * cam.s, 0, Math.PI * 2); ctx.fillStyle = '#D8B463'; ctx.fill();
    });
    boardX(2.6, 5.2, 9.34, 2.3, 4.3, 'POSITION & APPROVAL', '결재 보드 · 실시간 시세', '#F2C877');
    sofa(1.4, 5.55, 2.3, 0.95, '#8E9A96');
    prop(2.55, 4.95, function () {
      shadowEllipse(2.55, 4.95, 0.7, 0.35, 0.24);
      rect3(2.0, 4.7, 1.1, 0.55, 0, 0.4, MAT.deskTop, MAT.deskRight, MAT.deskFront, 'rgba(200,162,74,.3)');
      var p = P(2.55, 4.85, 0.5);
      ctx.beginPath(); ctx.ellipse(p.x, p.y, 0.15 * TW * cam.s, 0.09 * TW * cam.s, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#EFEFEA'; ctx.fill();
    });
    roundTable(7.6, 6.0, 0.85, MAT.deskTop);
    deskChair(6.75, 6.0); deskChair(8.45, 6.0);
    plant(8.9, 1.55, 1.0); plant(1.55, 7.25, 0.85); plant(8.95, 7.25, 0.9);
    prop(4.3, 7.55, function () {
      var q = [P(3.4, 7.25), P(5.3, 7.25), P(5.3, 7.75), P(3.4, 7.75)];
      poly(q, 'rgba(200,162,74,.12)');
      var p = P(4.35, 7.45, 0.02);
      ctx.save(); ctx.textAlign = 'center';
      ctx.font = '900 ' + (6.2 * cam.s / .55).toFixed(1) + 'px ' + FONT;
      ctx.fillStyle = 'rgba(120,96,52,.55)'; ctx.fillText('CEO · 이투니', p.x, p.y); ctx.restore();
    });

    /* ===== 📈 주식 본부 — TRADING DESK ===== */
    rug(2.0, 19.9, 7.2, 2.9, 'rgba(86,112,140,.26)', 'rgba(180,140,80,.35)');
    boardY(5.9, 9.95, 17.78, 2.35, 4.35, 'KOSDAQ · NASDAQ LIVE', '1/2(토) 주말 휴장(한국 1/4 10:00 개장·미국 1/4 23:30 재개) · 최신 마감 코스피 5,177.80 −1.16%·코스닥 779.11 +2.27%·삼성전자 176,100 −2.76%·SK하이닉스 1,124,000 −2.85% · 뉴욕 12/31 다우 −0.88%·S&P500 −0.90%·나스닥 −0.96%·SOX −1.60%·VIX 17.69 +5.17% · 1/1 12월 수출 1,413억 달러 +103.3% · 1/2 오후 미·이스라엘 이란 대규모 공습 재개·이란 걸프 미군기지 보복·IRGC 유조선 접안 금지(22:30 KST 발효)·주말 24시간 WTI 85~87달러·브렌트 94~95달러·비트코인 63,776,000원 −0.97% · 구리 15% 관세·미 10년 5.21% · 원·달러 1,325.9원', '#8FE9C0', true);
    warTable(2.2, 20.4, 6.6, [3.4, 5.5, 7.6]);
    prop(2.0, 18.45, function () {
      var s = cam.s;
      rect3(2.0, 18.2, 2.4, 0.5, 0, 0.9, MAT.deskTop, MAT.deskRight, MAT.deskFront, 'rgba(200,162,74,.3)');
      /* 포지션 보드 */
      rect3(2.15, 18.25, 2.1, 0.3, 0.9, 0.75, '#0C1118', '#080C12', '#05080D', 'rgba(200,162,74,.35)');
      var p = P(3.2, 18.25, 1.75);
      ctx.save(); ctx.textAlign = 'center';
      ctx.fillStyle = '#8FE9C0';
      ctx.font = '900 ' + (5.4 * s / .55).toFixed(1) + 'px ' + FONT;
      ctx.fillText('FLOW RADAR', p.x, p.y); ctx.restore();
      for (var i = 0; i < 5; i++) {
        var b = P(2.3 + i * 0.4, 18.3, 1.05);
        ctx.fillStyle = i % 3 === 1 ? 'rgba(255,95,95,.8)' : 'rgba(47,207,139,.8)';
        ctx.fillRect(b.x - 2 * s, b.y - (3 + i * 1.6) * s, 4 * s, (3 + i * 1.6) * s);
      }
    });
    prop(9.3, 19.2, function () {
      rect3(9.3, 19.2, 0.7, 2.0, 0, 2.5, '#C9A472', '#A9825A', '#8A6844', 'rgba(200,162,74,.3)');
      for (var r = 0; r < 4; r++) {
        line(P(9.35, 19.3 + r * 0.48, 0.4), P(9.95, 19.3 + r * 0.48, 0.4), 'rgba(235,208,138,.18)', 1);
      }
      /* 터미널 */
      var t = P(9.98, 20.1, 1.7);
      ctx.fillStyle = '#0A0E14'; ctx.fillRect(t.x - 2, t.y - 16 * cam.s, 5 * cam.s, 16 * cam.s);
      ctx.fillStyle = 'rgba(47,207,139,.5)'; ctx.fillRect(t.x, t.y - 14 * cam.s, 2.4 * cam.s, 12 * cam.s);
    });
    plant(1.5, 24.3, 1.0); plant(9.9, 23.9, 0.9); plant(1.55, 18.0, 0.75);
    /* 월넛 패널 */
    prop(9.86, 22.6, function () {
      var q = [P(9.9, 21.9, 1.1), P(9.9, 23.6, 1.1), P(9.9, 23.6, 3.2), P(9.9, 21.9, 3.2)];
      poly(q, 'rgba(70,44,26,.85)'); poly(q, null, 'rgba(200,162,74,.3)', 1);
      for (var i = 0; i < 6; i++) line(P(9.9, 21.9 + i * 0.28, 1.1), P(9.9, 21.9 + i * 0.28, 3.2), 'rgba(0,0,0,.22)', 1);
    });

    /* ===== 💰 고배당 ETF 본부 ===== */
    rug(25.8, 2.7, 5.9, 2.4, 'rgba(86,120,124,.24)', 'rgba(180,140,80,.32)');
    boardY(25.6, 31.4, 1.02, 2.4, 4.4, 'DIVIDEND LADDER 12M', '매달 빈 달이 없는 배당 사다리 · 세후 3.9%', '#F2C877', false);
    prop(28.5, 1.02, function () {
      var base = P(25.9, 1.02, 2.7), s = cam.s;
      for (var i = 0; i < 12; i++) {
        var bx = base.x + i * 0.44 * TW * s;
        ctx.fillStyle = i % 3 === 0 ? '#F2C877' : i % 3 === 1 ? '#2FCF8B' : '#C8A24A';
        ctx.globalAlpha = .9;
        ctx.fillRect(bx, base.y - 0.18 * ZH * s, 0.3 * TW * s, 0.18 * ZH * s);
        ctx.globalAlpha = 1;
      }
    });
    warTable(26.2, 3.0, 5.0, [27.0, 28.7, 30.4]);
    prop(32.2, 3.2, function () {
      rect3(32.2, 2.2, 0.7, 2.2, 0, 2.2, '#C9A472', '#A9825A', '#8A6844', 'rgba(200,162,74,.3)');
      for (var i = 0; i < 3; i++) {
        var p = P(32.55, 2.5 + i * 0.6, 1.4);
        ctx.fillStyle = ['#2FCF8B', '#C8A24A', '#4C7E9F'][i];
        ctx.fillRect(p.x - 6 * cam.s / .55, p.y - 4, 12 * cam.s / .55, 8 * cam.s / .55);
      }
    });
    prop(25.4, 1.9, function () {
      for (var i = 0; i < 3; i++) {
        rect3(24.9, 1.4 + i * 0.35, 1.1, 0.33, 0, 0.4 + i * 0.3, MAT.deskTop, MAT.deskRight, MAT.deskFront, 'rgba(200,162,74,.25)');
        var p = P(25.45, 1.56 + i * 0.35, 0.55 + i * 0.3);
        ctx.save(); ctx.textAlign = 'center';
        ctx.font = '900 ' + (4.6 * cam.s / .55).toFixed(1) + 'px ' + FONT;
        ctx.fillStyle = i === 2 ? '#F2C877' : '#8FF0C4';
        ctx.fillText(['초급', '중급', '상급'][i], p.x, p.y); ctx.restore();
      }
    });
    plant(24.9, 7.2, 0.95); plant(32.6, 1.5, 0.85); plant(32.7, 6.9, 0.9);

    /* ===== 🏢 부동산 본부 ===== */
    rug(25.0, 19.9, 6.8, 2.9, 'rgba(104,104,124,.24)', 'rgba(180,140,80,.32)');
    boardY(24.2, 29.6, 17.78, 2.35, 4.35, 'SEOUL · GYEONGGI LIVE MAP', '문래자이 19.5억 · 범계 6.15억 · 화서 14.95억', '#9FD3F0', true);
    warTable(25.2, 20.4, 6.2, [26.2, 28.0, 29.8]);
    prop(23.9, 19.2, function () {
      rect3(23.9, 19.2, 0.7, 2.0, 0, 2.3, '#C9A472', '#A9825A', '#8A6844', 'rgba(200,162,74,.3)');
      for (var i = 0; i < 3; i++) {
        var p = P(24.25, 19.6 + i * 0.6, 1.1);
        ctx.fillStyle = '#2A303A'; ctx.fillRect(p.x - 5 * cam.s / .55, p.y - 5, 10 * cam.s / .55, 9 * cam.s / .55);
        ctx.fillStyle = 'rgba(242,200,119,.5)'; ctx.fillRect(p.x - 4 * cam.s / .55, p.y - 4, 8 * cam.s / .55, 2);
      }
    });
    prop(31.9, 19.1, function () { rect3(31.9, 18.6, 0.9, 1.0, 0, 0.9, MAT.deskTop, MAT.deskRight, MAT.deskFront, 'rgba(200,162,74,.3)'); });
    plant(24.2, 24.2, 0.95); plant(32.6, 24.2, 0.9); plant(32.65, 18.3, 0.8);

    /* ===== 🏦 채권·외환 데스크 ===== */
    rug(25.3, 10.4, 6.6, 3.0, 'rgba(88,102,148,.24)', 'rgba(180,140,80,.30)');
    boardY(25.5, 32.5, 7.92, 2.35, 4.35, 'BOND CURVE · FX LIVE', '미10Y 5.21% · 국고10Y 3.68% · 원·달러 1,325.9 · 원·엔 816.33', '#B9C6FF', false);
    warTable(25.6, 11.0, 5.8, [26.6, 28.4, 30.2]);
    prop(32.0, 16.2, function () {
      rect3(31.6, 15.4, 0.9, 1.6, 0, 1.1, MAT.deskTop, MAT.deskRight, MAT.deskFront, 'rgba(200,162,74,.3)');
      for (var i = 0; i < 3; i++) {
        var p = P(32.05, 15.7 + i * 0.42, 0.62 + i * 0.16);
        ctx.fillStyle = ['#F2C877', '#8FC5E9', '#B9C6FF'][i];
        ctx.fillRect(p.x - 5 * cam.s / .55, p.y - 3, 10 * cam.s / .55, 5 * cam.s / .55);
      }
    });
    plant(24.9, 16.9, 0.9); plant(32.7, 8.7, 0.85); plant(24.8, 8.5, 0.75);

    /* ===== 🪙 원자재 본부 — COMMODITY DESK ===== */
    rug(1.9, 10.2, 7.6, 6.4, 'rgba(150,116,52,.22)', 'rgba(190,150,84,.34)');
    commodityBoard(1.55, 9.75, 9.32, 2.1, 5.3);
    warTable(2.5, 11.6, 6.2, [4.0, 6.8]);
    /* 금고 · 금괴 진열 */
    prop(2.3, 10.5, function () {
      var s = cam.s;
      shadowEllipse(2.3, 10.6, 0.95, 0.55, 0.34);
      rect3(1.5, 9.95, 1.6, 0.95, 0, 1.15, '#4A515B', '#333A44', '#242A32', 'rgba(200,162,74,.5)');
      var d = P(2.3, 9.94, 0.62);
      ctx.fillStyle = 'rgba(216,180,99,.42)';
      ctx.fillRect(d.x - 13 * s / .55, d.y - 9, 26 * s / .55, 16 * s / .55);
      ctx.strokeStyle = 'rgba(235,208,138,.6)'; ctx.lineWidth = 1;
      ctx.strokeRect(d.x - 13 * s / .55, d.y - 9, 26 * s / .55, 16 * s / .55);
      for (var i = 0; i < 3; i++) {
        for (var j = 0; j < 2; j++) {
          var p = P(1.72 + i * 0.44, 10.22 + j * 0.3, 1.16);
          ctx.beginPath();
          ctx.moveTo(p.x - 7 * s / .55, p.y);
          ctx.lineTo(p.x + 7 * s / .55, p.y);
          ctx.lineTo(p.x + 5 * s / .55, p.y - 8 * s / .55);
          ctx.lineTo(p.x - 5 * s / .55, p.y - 8 * s / .55);
          ctx.closePath();
          ctx.fillStyle = '#E9C783'; ctx.fill();
          ctx.strokeStyle = 'rgba(120,86,26,.55)'; ctx.stroke();
        }
      }
    });
    /* 은바 · 구리 코일 · 원유 배럴 진열 */
    prop(9.2, 10.4, function () {
      var s = cam.s;
      shadowEllipse(9.2, 10.5, 1.0, 0.55, 0.3);
      [[8.65, 10.95, '#39404A'], [9.45, 11.2, '#2F6B5E']].forEach(function (b) {
        var p = P(b[0], b[1], 0);
        ctx.fillStyle = 'rgba(0,0,0,.18)';
        ctx.beginPath(); ctx.ellipse(p.x, p.y, 0.3 * TW * s, 0.16 * TW * s, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = b[2];
        ctx.fillRect(p.x - 0.28 * TW * s, p.y - 0.62 * ZH * s, 0.56 * TW * s, 0.62 * ZH * s);
        ctx.beginPath(); ctx.ellipse(p.x, p.y - 0.62 * ZH * s, 0.28 * TW * s, 0.15 * TW * s, 0, 0, Math.PI * 2);
        ctx.fillStyle = shade(b[2], 22); ctx.fill();
        ctx.fillStyle = 'rgba(200,140,70,.5)';
        ctx.fillRect(p.x - 0.28 * TW * s, p.y - 0.34 * ZH * s, 0.56 * TW * s, Math.max(1, 2.4 * s));
      });
      /* 은바 */
      var q = P(9.05, 10.25, 1.02);
      ctx.fillStyle = '#DDE4EA';
      ctx.fillRect(q.x - 9 * s / .55, q.y - 6 * s / .55, 18 * s / .55, 6 * s / .55);
      ctx.strokeStyle = 'rgba(120,140,160,.6)'; ctx.strokeRect(q.x - 9 * s / .55, q.y - 6 * s / .55, 18 * s / .55, 6 * s / .55);
      /* 구리 코일 */
      var c = P(8.65, 9.95, 0.14);
      for (var k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.ellipse(c.x, c.y - k * 0.11 * ZH * s, (0.32 - k * 0.05) * TW * s, (0.15 - k * 0.02) * TW * s, 0, 0, Math.PI * 2);
        ctx.strokeStyle = k ? '#B4632F' : '#D08A52';
        ctx.lineWidth = Math.max(1.2, 2.4 * s);
        ctx.stroke();
      }
    });
    sofa(1.75, 15.9, 2.3, 0.95, '#8E9A96');
    roundTable(8.6, 15.6, 0.7, MAT.deskTop);
    deskChair(7.75, 15.6); deskChair(9.45, 15.6);
    plant(9.9, 9.7, 0.85); plant(1.45, 14.5, 0.85); plant(9.9, 17.1, 0.85);
    plant(1.45, 17.1, 0.8);

    /* ===== 🛰 트레이딩 플로어 (중앙) ===== */
    tickerTower(17.2, 12.4);
    rug(12.4, 10.2, 9.6, 5.2, 'rgba(120,146,172,.22)', 'rgba(180,140,80,.26)');
    coffeeBar(19.8, 8.9, 2.8);
    deskBank(11.9, 13.4, 2.6, 3.0);
    roundTable(15.8, 9.4, 0.6, MAT.deskTop);
    roundTable(21.4, 13.6, 0.55, MAT.deskTop);
    sofa(11.85, 9.0, 1.75, 0.9, '#8E9A96');
    plant(22.4, 8.6, 0.95); plant(11.8, 12.2, 0.85); plant(22.6, 16.2, 0.95); plant(14.8, 16.6, 0.8);
    /* 플로어 로고 · 황동 인레이 */
    prop(17.0, 15.9, function () {
      var p = P(17.0, 15.9, 0.02);
      ctx.save(); ctx.textAlign = 'center';
      ctx.font = '900 ' + Math.max(7, 8.6 * cam.s / .55).toFixed(1) + 'px ' + FONT;
      ctx.fillStyle = 'rgba(120,96,52,.20)';
      ctx.fillText('T U N N I   C A P I T A L', p.x, p.y); ctx.restore();
    });
    plant(11.9, 8.4, 0.75); plant(23.0, 5.0, 0.8);

    /* ===== ☕ 라운지 · 쉼터 — COFFEE LOUNGE (주식·부동산 본부 사이) ===== */
    rug(12.4, 20.7, 8.8, 3.5, 'rgba(206,158,100,.34)', 'rgba(170,116,62,.45)');
    /* 카운터 앞 따뜻한 러그 */
    prop(14.6, 21.9, function () {
      var q = [P(12.7, 20.8), P(17.0, 20.8), P(17.0, 22.6), P(12.7, 22.6)];
      poly(q, 'rgba(214,178,132,.28)');
      poly(q, null, 'rgba(150,104,54,.22)', 1.1);
    });
    /* 바 카운터 · 에스프레소 머신 · 메뉴 보드 */
    prop(14.8, 19.4, function () {
      var s = cam.s;
      shadowEllipse(14.8, 19.85, 2.6, 0.7, 0.32);
      rect3(12.4, 19.35, 4.8, 0.9, 0, 1.04, '#D3AE7C', '#A9825A', '#8A6844', 'rgba(200,162,74,.45)');
      line(P(12.5, 19.37, 1.05), P(17.1, 19.37, 1.05), 'rgba(235,208,138,.6)', 1.6);
      for (var i = 0; i < 5; i++) line(P(12.5 + i * 0.88, 19.35, 0.99), P(12.5 + i * 0.88, 19.35, 0.06), 'rgba(90,60,30,.22)', 1);
      /* 에스프레소 머신 */
      rect3(12.7, 19.42, 1.05, 0.62, 1.04, 0.62, '#B9C0C6', '#7E878F', '#697178', 'rgba(0,0,0,.35)');
      var gp = P(12.92, 19.4, 1.42);
      ctx.beginPath(); ctx.arc(gp.x, gp.y, Math.max(1.4, 2.4 * s), 0, Math.PI * 2); ctx.fillStyle = '#F2C877'; ctx.fill();
      var gp2 = P(13.5, 19.4, 1.5);
      ctx.beginPath(); ctx.arc(gp2.x, gp2.y, Math.max(1, 1.5 * s), 0, Math.PI * 2); ctx.fillStyle = '#2FCF8B'; ctx.fill();
      /* 그라인더 */
      rect3(14.0, 19.45, 0.46, 0.46, 1.04, 0.52, '#3A3F45', '#24282D', '#16191D', 'rgba(0,0,0,.4)');
      /* 컵 트레이 */
      for (var c = 0; c < 4; c++) {
        var cp = P(15.0 + (c % 2) * 0.34, 19.6 + Math.floor(c / 2) * 0.26, 1.1);
        ctx.beginPath(); ctx.ellipse(cp.x, cp.y, Math.max(2, 3.2 * s), Math.max(1.4, 2.2 * s), 0, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFDF8'; ctx.fill();
        ctx.strokeStyle = 'rgba(120,90,55,.35)'; ctx.lineWidth = 1; ctx.stroke();
      }
      /* 메뉴 보드 */
      var q = [P(12.6, 19.29, 2.62), P(16.6, 19.29, 2.62), P(16.6, 19.29, 3.9), P(12.6, 19.29, 3.9)];
      poly(q, 'rgba(28,23,18,.95)'); poly(q, null, 'rgba(216,180,99,.78)', 1.4);
      planeY(12.65, 16.55, 19.28, 2.66, 3.86, function (w, h) {
        ctx.fillStyle = '#14100C'; ctx.fillRect(0, 0, w, h);
        ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        ctx.fillStyle = '#F2C877';
        ctx.font = '900 ' + (h * 0.21).toFixed(3) + 'px ' + FONT;
        ctx.fillText('☕ TUNNI LOUNGE', w * 0.04, h * 0.07);
        ctx.fillStyle = 'rgba(246,236,214,.85)';
        ctx.font = '800 ' + (h * 0.15).toFixed(3) + 'px ' + FONT;
        ctx.fillText('아아 · 카페라떼 · 유자차', w * 0.04, h * 0.4);
        ctx.fillStyle = 'rgba(47,207,139,.9)';
        ctx.font = '900 ' + (h * 0.125).toFixed(3) + 'px ' + FONT;
        ctx.fillText('5 MIN BREAK · SELF SERVICE', w * 0.04, h * 0.68);
      });
    });
    /* 바 스툴 */
    [13.0, 14.6, 16.2].forEach(function (sx) {
      prop(sx, 20.72, function () {
        var s = cam.s, p0 = P(sx, 20.72, 0), t0 = P(sx, 20.72, 0.66);
        shadowEllipse(sx, 20.72, 0.3, 0.22, 0.24);
        line(p0, t0, '#2E3238', Math.max(1.2, 2 * s));
        ctx.beginPath(); ctx.ellipse(p0.x, p0.y, 0.22 * TW * s, 0.11 * TW * s, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#22262B'; ctx.fill();
        ctx.beginPath(); ctx.ellipse(t0.x, t0.y, 0.31 * TW * s, 0.17 * TW * s, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#A9784C'; ctx.fill();
        ctx.strokeStyle = 'rgba(235,208,138,.45)'; ctx.lineWidth = 1; ctx.stroke();
      });
    });
    /* 동쪽 소파 · 티테이블 */
    sofa(18.7, 21.0, 2.9, 1.1, '#7E8A7A');
    prop(20.15, 21.55, function () {
      var s = cam.s;
      [[18.95, '#C08A5A'], [20.3, '#A9784C'], [21.4, '#8E9A96']].forEach(function (c) {
        var p = P(c[0], 21.5, 1.12);
        ctx.beginPath(); ctx.ellipse(p.x, p.y, Math.max(2, 0.26 * TW * s), Math.max(1.4, 0.17 * TW * s), -0.15, 0, Math.PI * 2);
        ctx.fillStyle = c[1]; ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 1; ctx.stroke();
      });
    });
    roundTable(20.15, 22.55, 0.72, MAT.deskTop);
    prop(20.15, 22.45, function () {
      var s = cam.s;
      [[-0.22, 0.16], [0.24, 0.02]].forEach(function (o) {
        var p = P(20.15 + o[0], 22.55 + o[1], 0.76);
        ctx.beginPath(); ctx.ellipse(p.x, p.y, Math.max(2, 3.4 * s), Math.max(1.4, 2.4 * s), 0, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFDF8'; ctx.fill();
        ctx.strokeStyle = 'rgba(120,90,55,.35)'; ctx.lineWidth = 1; ctx.stroke();
      });
    });
    /* 서쪽 소파 · 사이드 테이블 */
    sofa(12.05, 22.4, 2.4, 1.05, '#A8734F');
    prop(13.25, 22.95, function () {
      var s = cam.s;
      [[12.5, '#D9C3A4'], [13.9, '#8E9A96']].forEach(function (c) {
        var p = P(c[0], 22.9, 1.1);
        ctx.beginPath(); ctx.ellipse(p.x, p.y, Math.max(2, 0.24 * TW * s), Math.max(1.4, 0.16 * TW * s), -0.15, 0, Math.PI * 2);
        ctx.fillStyle = c[1]; ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 1; ctx.stroke();
      });
    });
    prop(14.95, 23.85, function () {
      shadowEllipse(14.95, 23.85, 0.5, 0.4, 0.26);
      rect3(14.55, 23.55, 0.8, 0.6, 0, 0.44, MAT.deskTop, MAT.deskRight, MAT.deskFront, 'rgba(200,162,74,.3)');
      var p = P(14.95, 23.72, 0.55);
      ctx.beginPath(); ctx.ellipse(p.x, p.y, 0.13 * TW * cam.s, 0.08 * TW * cam.s, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFDF8'; ctx.fill();
    });
    /* 스탠드 조명 — 따뜻한 빛 */
    prop(17.9, 24.35, function () {
      var s = cam.s, b = P(17.9, 24.35, 0), t = P(17.9, 24.35, 2.55);
      shadowEllipse(17.9, 24.35, 0.34, 0.3, 0.3);
      ctx.beginPath(); ctx.ellipse(b.x, b.y, Math.max(3, 6 * s), Math.max(2, 3 * s), 0, 0, Math.PI * 2);
      ctx.fillStyle = '#2A2E33'; ctx.fill();
      line(b, t, '#3A4048', Math.max(1.2, 1.8 * s));
      var gl = ctx.createRadialGradient(t.x, t.y, 1, t.x, t.y, Math.max(16, 40 * s));
      gl.addColorStop(0, 'rgba(255,206,130,.5)'); gl.addColorStop(1, 'rgba(255,206,130,0)');
      ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(t.x, t.y, Math.max(16, 40 * s), 0, Math.PI * 2); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(t.x - Math.max(5, 9 * s), t.y); ctx.lineTo(t.x + Math.max(5, 9 * s), t.y);
      ctx.lineTo(t.x + Math.max(3, 6 * s), t.y + Math.max(4, 7 * s)); ctx.lineTo(t.x - Math.max(3, 6 * s), t.y + Math.max(4, 7 * s));
      ctx.closePath(); ctx.fillStyle = '#E8C489'; ctx.fill();
      ctx.strokeStyle = 'rgba(120,90,50,.5)'; ctx.lineWidth = 1; ctx.stroke();
    });
    /* 책장 */
    prop(21.4, 20.0, function () {
      var s = cam.s;
      rect3(21.3, 19.4, 0.62, 2.0, 0, 2.3, '#5C4632', '#3E2F22', '#2C2117', 'rgba(200,162,74,.3)');
      for (var r2 = 0; r2 < 3; r2++) {
        for (var bi = 0; bi < 8; bi++) {
          var p2 = P(21.62, 19.55 + bi * 0.22, 0.55 + r2 * 0.72);
          ctx.fillStyle = ['#E6D6BC', '#B5642A', '#3E7A52', '#4C6E8F'][bi % 4];
          ctx.fillRect(p2.x - 1.5 * s / .55, p2.y - 4 * s, 3 * s / .55, 4 * s);
        }
      }
      var pp = P(21.6, 21.15, 2.4);
      ctx.beginPath(); ctx.ellipse(pp.x, pp.y, Math.max(2, 3 * s), Math.max(1.4, 2 * s), 0, 0, Math.PI * 2);
      ctx.fillStyle = '#3F8F63'; ctx.fill();
    });
    plant(11.95, 19.55, 0.72); plant(21.9, 24.55, 0.78); plant(11.85, 24.1, 0.65);
    /* 바 위 펜던트 조명 3개 */
    [13.2, 14.8, 16.4].forEach(function (lx) {
      prop(lx, 19.9, function () {
        var s = cam.s, a = P(lx, 19.9, 5.5), b = P(lx, 19.9, 4.2);
        line(a, b, 'rgba(60,48,30,.5)', 1.1);
        var gl = ctx.createRadialGradient(b.x, b.y, 1, b.x, b.y, Math.max(12, 28 * s));
        gl.addColorStop(0, 'rgba(255,208,136,.5)'); gl.addColorStop(1, 'rgba(255,208,136,0)');
        ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(b.x, b.y, Math.max(12, 28 * s), 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(b.x - Math.max(4, 8 * s), b.y); ctx.lineTo(b.x + Math.max(4, 8 * s), b.y);
        ctx.lineTo(b.x + Math.max(2, 4 * s), b.y + Math.max(3, 5 * s)); ctx.lineTo(b.x - Math.max(2, 4 * s), b.y + Math.max(3, 5 * s));
        ctx.closePath(); ctx.fillStyle = '#2E3238'; ctx.fill();
        ctx.beginPath(); ctx.ellipse(b.x, b.y + Math.max(3, 5 * s), Math.max(2, 4 * s), Math.max(1, 2 * s), 0, 0, Math.PI * 2);
        ctx.fillStyle = '#FFD79B'; ctx.fill();
      });
    });
    /* 라운지 바닥 로고 */
    prop(16.9, 22.2, function () {
      var p = P(16.9, 22.2, 0.02);
      ctx.save(); ctx.textAlign = 'center';
      ctx.font = '900 ' + Math.max(6, 7.4 * cam.s / .55).toFixed(1) + 'px ' + SERIF;
      ctx.fillStyle = 'rgba(140,100,56,.18)';
      ctx.fillText('TUNNI  LOUNGE', p.x, p.y); ctx.restore();
    });

    /* ===== 🏛 엔트런스 · WAR ROOM ===== */
    warRoom(13.4, 2.55, 20.6, 6.85);
    receptionDesk(19.4, 1.5, 2.5);
    plant(11.6, 2.2, 0.85); plant(23.2, 2.2, 0.85); plant(23.0, 7.1, 0.8); plant(11.5, 6.9, 0.8);
    /* 안내 매트 */
    /* 로비 커뮤니티 테이블 */
    prop(13.3, 1.35, function () {
      shadowEllipse(13.3, 1.35, 1.4, 0.6, 0.24);
      rect3(12.1, 1.0, 2.4, 0.9, 0, 0.72, MAT.deskTop, MAT.deskRight, MAT.deskFront, 'rgba(200,162,74,.3)');
      var p = P(13.3, 1.15, 0.74);
      ctx.fillStyle = 'rgba(242,200,119,.55)';
      ctx.fillRect(p.x - 3 * cam.s, p.y - 9 * cam.s, 6 * cam.s, 9 * cam.s);
    });
    plant(11.4, 1.4, 0.8);

    /* ===== 안내 매트 ===== */
    prop(17.0, 1.0, function () {
      var q = [P(15.4, 0.55), P(18.6, 0.55), P(18.6, 1.7), P(15.4, 1.7)];
      poly(q, 'rgba(200,162,74,.10)');
      var p = P(17.0, 1.15, 0.02);
      ctx.save(); ctx.textAlign = 'center';
      ctx.font = '800 ' + (6.6 * cam.s / .55).toFixed(1) + 'px ' + FONT;
      ctx.fillStyle = 'rgba(110,90,55,.55)'; ctx.fillText('WELCOME · TUNNI CAPITAL', p.x, p.y); ctx.restore();
    });
  }

  /* ---------- walls / shell ---------- */
  var WALL_H = 6.2;

  function drawBackdrop() {
    var g0 = ctx.createLinearGradient(0, 0, W * 0.6, H);
    g0.addColorStop(0, '#F2F7FB');
    g0.addColorStop(.42, '#E4ECF4');
    g0.addColorStop(1, '#D3DEE9');
    ctx.fillStyle = g0; ctx.fillRect(0, 0, W, H);
    /* 창밖 도시의 은은한 빛 */
    for (var i = 0; i < 14; i++) {
      var x = W * (0.02 + i * 0.075), y = H * (0.05 + (i % 4) * 0.06);
      var r = 70 + (i % 5) * 36;
      var g = ctx.createRadialGradient(x, y, 1, x, y, r);
      g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    var sg = ctx.createRadialGradient(W * 0.42, H * 0.02, 10, W * 0.46, H * 0.1, W * 0.55);
    sg.addColorStop(0, 'rgba(255,246,225,.65)'); sg.addColorStop(1, 'rgba(255,246,225,0)');
    ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H * 0.8);
    /* 미세 그리드 */
    ctx.strokeStyle = 'rgba(120,150,180,.06)'; ctx.lineWidth = 1;
    for (var gx = 0; gx < W; gx += 64) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke(); }
    for (var gy = 0; gy < H; gy += 64) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }
  }

  function wallPlane(a, b, wh, opts) {
    opts = opts || {};
    var p0 = P(a[0], a[1], 0), p1 = P(b[0], b[1], 0);
    var p2 = P(b[0], b[1], wh), p3 = P(a[0], a[1], wh);
    var g = ctx.createLinearGradient(p0.x, p0.y, p2.x, p2.y);
    g.addColorStop(0, '#FBFAF5');
    g.addColorStop(.55, '#F4F2EB');
    g.addColorStop(1, '#E9E6DC');
    poly([p0, p1, p2, p3], g);
    /* 상단 유리 밴드 */
    var gb = [P(a[0], a[1], 3.2), P(b[0], b[1], 3.2), P(b[0], b[1], wh - 0.25), P(a[0], a[1], wh - 0.25)];
    var gg = ctx.createLinearGradient(gb[0].x, gb[0].y, gb[2].x, gb[2].y);
    gg.addColorStop(0, 'rgba(196,224,236,.55)'); gg.addColorStop(1, 'rgba(214,234,242,.42)');
    poly(gb, gg);
    /* 월넛 베이스 + 황동 라인 */
    poly([P(a[0], a[1], 0), P(b[0], b[1], 0), P(b[0], b[1], 0.62), P(a[0], a[1], 0.62)], '#B08A5E');
    line(P(a[0], a[1], 0.62), P(b[0], b[1], 0.62), 'rgba(120,90,55,.55)', 1.4);
    /* LED 데이터 패널 구간 */
    (opts.panels || []).forEach(function (seg) {
      var q;
      if (a[0] === b[0]) q = [P(a[0] - 0.03, seg[0], 1.0), P(a[0] - 0.03, seg[1], 1.0), P(a[0] - 0.03, seg[1], 2.95), P(a[0] - 0.03, seg[0], 2.95)];
      else q = [P(seg[0], a[1] - 0.03, 1.0), P(seg[1], a[1] - 0.03, 1.0), P(seg[1], a[1] - 0.03, 2.95), P(seg[0], a[1] - 0.03, 2.95)];
      poly(q, 'rgba(12,20,30,.94)');
      poly(q, null, 'rgba(70,80,92,.45)', 1);
      var n = Math.round(Math.abs(seg[1] - seg[0]) * 6);
      for (var i = 0; i < n; i++) {
        var t = seg[0] + (i + 0.5) * (seg[1] - seg[0]) / n;
        var hz = 1.15 + rnd(i * 3.3 + seg[0]) * 1.6;
        var ww = 0.04 + rnd(i * 1.7) * 0.05;
        var pp = a[0] === b[0] ? P(a[0] - 0.04, t, hz) : P(t, a[1] - 0.04, hz);
        var up = rnd(i * 5.9) > 0.45;
        ctx.fillStyle = up ? 'rgba(47,207,139,.55)' : 'rgba(255,95,95,.45)';
        ctx.fillRect(pp.x - ww * TW * cam.s * 0.5, pp.y - 1.2, ww * TW * cam.s, 2.4);
      }
    });
    /* 세로 황동 멀린 */
    var len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    var steps = Math.max(1, Math.round(len / 2.4));
    for (var i2 = 0; i2 <= steps; i2++) {
      var t2 = i2 / steps;
      var mx = a[0] + (b[0] - a[0]) * t2, my = a[1] + (b[1] - a[1]) * t2;
      line(P(mx, my, 0.62), P(mx, my, wh), 'rgba(90,104,118,.20)', 0.9);
    }
    line(P(a[0], a[1], 3.2), P(b[0], b[1], 3.2), 'rgba(90,104,118,.38)', 1.4);
    line(P(a[0], a[1], wh), P(b[0], b[1], wh), '#6E7A86', 3.2);
    line(P(a[0], a[1], wh - 0.06), P(b[0], b[1], wh - 0.06), 'rgba(160,175,190,.5)', 1);
  }

  function drawWalls() {
    var wh = WALL_H;
    /* back wall y = 0 */
    wallPlane([0, 0], [FLOOR.w, 0], wh, { panels: [[1.2, 8.4], [11.2, 14.8], [19.6, 23.6], [26.6, 32.8]] });
    /* 입구 */
    var d0 = P(15.2, 0, 0), d1 = P(18.8, 0, 0), d2 = P(18.8, 0, 4.4), d3 = P(15.2, 0, 4.4);
    poly([d0, d1, d2, d3], 'rgba(70,130,170,.18)');
    poly([d0, d1, d2, d3], null, 'rgba(216,180,99,.85)', 2.4);
    line(P(17.0, 0, 0), P(17.0, 0, 4.4), 'rgba(216,180,99,.6)', 1.6);
    var c0 = P(14.4, 0, 4.6), c1 = P(19.6, 0, 4.6), c2 = P(19.6, 1.35, 4.6), c3 = P(14.4, 1.35, 4.6);
    poly([c0, c1, c2, c3], '#0A0F16'); poly([c0, c1, c2, c3], null, 'rgba(216,180,99,.5)', 1.2);
    line(P(14.6, 1.1, 0), P(14.6, 1.1, 4.6), 'rgba(216,180,99,.5)', 1.6);
    line(P(19.4, 1.1, 0), P(19.4, 1.1, 4.6), 'rgba(216,180,99,.5)', 1.6);
    var sg = P(10.4, 0, 5.3);
    ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '900 ' + Math.max(10, 10.4 * cam.s / .55).toFixed(1) + 'px ' + SERIF;
    ctx.fillStyle = '#8A6420';
    ctx.fillText('TUNNI  CAPITAL', sg.x, sg.y);
    ctx.font = '700 ' + Math.max(6, 6.4 * cam.s / .55).toFixed(1) + 'px ' + FONT;
    ctx.fillStyle = 'rgba(70,86,100,.72)';
    ctx.fillText('GLOBAL MARKETS · PRIVATE FAMILY OFFICE', sg.x, sg.y + 12 * cam.s / .55);
    ctx.restore();
    ctx.save(); ctx.globalAlpha = .16;
    poly([P(0, 0), P(FLOOR.w, 0), P(FLOOR.w, 0.85), P(0, 0.85)], '#6B5A44');
    ctx.restore();

    /* left wall x = 0 */
    wallPlane([0, 0], [0, FLOOR.d], wh, { panels: [[2.4, 7.4], [12.6, 16.4], [21.2, 24.6]] });
    ctx.save(); ctx.globalAlpha = .16;
    poly([P(0, 0), P(0, FLOOR.d), P(0.85, FLOOR.d), P(0.85, 0)], '#6B5A44');
    ctx.restore();
    /* 대형 지수 보드 — 북벽 (대표실 뒤 / ETF 뒤) */
    wallBoardY(1.6, 8.2, 0.06, 3.5, 5.55, 'KOSPI · KOSDAQ LIVE',
      tickerRows(['KOSPI', 'KOSDAQ', 'USD/KRW'],
        [['KOSPI', '5,177.80', '−1.16%', false], ['KOSDAQ', '779.11', '+2.27%', true], ['USD/KRW', '1,325.9', '−0.53%', false]]));
    wallBoardY(26.8, 32.6, 0.06, 3.5, 5.55, 'NASDAQ · S&P · DOW',
      tickerRows(['NASDAQ', 'S&P500', 'DOW'],
        [['NASDAQ', '24,493.17', '−0.96%', false], ['S&P500', '7,265.61', '−0.90%', false], ['DOW', '49,520.78', '−0.88%', false]]));
    /* CNN 공포·탐욕 게이지 (서쪽 벽) — data.js 의 fearGreed 값을 그대로 읽는다 */
    var fg = (typeof TVS !== 'undefined' && TVS.fearGreed) ? TVS.fearGreed() : {
      score: 50, shown: 50, label: 'Neutral', ratingKo: '중립', previousClose: null,
      updatedAt: '', tone: { color: '#F2C877', glow: 'rgba(242,200,119,.5)', ko: '중립', en: 'Neutral' }
    };
    var fgTone = fg.tone || { color: '#F2C877', glow: 'rgba(242,200,119,.5)', ko: '중립', en: 'Neutral' };
    planeXx(0.02, 9.6, 12.0, 3.3, 4.7, function (w, h) {
      ctx.fillStyle = 'rgba(8,12,18,.95)'; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(200,162,74,.5)'; ctx.lineWidth = 0.02; ctx.strokeRect(0, 0, w, h);

      /* 제목 */
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(242,200,119,.92)';
      ctx.font = '900 ' + (h * 0.105).toFixed(3) + 'px ' + FONT;
      ctx.fillText('CNN  FEAR & GREED', w * 0.05, h * 0.13);

      /* 점수 (0~100) */
      ctx.fillStyle = fgTone.color;
      ctx.font = '900 ' + (h * 0.34).toFixed(3) + 'px ' + FONT;
      ctx.fillText(String(fg.shown), w * 0.05, h * 0.44);
      var numW = ctx.measureText(String(fg.shown)).width;

      /* 등급 — 한글 + CNN 원문 */
      var lx = w * 0.05 + numW + w * 0.035;
      ctx.fillStyle = fgTone.color;
      ctx.font = '900 ' + (h * 0.145).toFixed(3) + 'px ' + FONT;
      ctx.fillText(fg.ratingKo || fgTone.ko, lx, h * 0.375);
      ctx.fillStyle = 'rgba(226,238,246,.72)';
      ctx.font = '800 ' + (h * 0.088).toFixed(3) + 'px ' + FONT;
      ctx.fillText(String(fg.label || fgTone.en).toUpperCase(), lx, h * 0.545);

      /* 전일 대비 */
      if (fg.previousClose != null && isFinite(fg.previousClose)) {
        var dl = fg.score - fg.previousClose;
        ctx.textAlign = 'right';
        ctx.fillStyle = 'rgba(226,238,246,.62)';
        ctx.font = '800 ' + (h * 0.085).toFixed(3) + 'px ' + FONT;
        ctx.fillText('전일 ' + Math.round(fg.previousClose) + ' · ' + (dl >= 0 ? '+' : '−') + Math.abs(dl).toFixed(1), w * 0.95, h * 0.70);
        ctx.textAlign = 'left';
      }

      /* 5단계 게이지 바 + 현재 위치 마커 */
      var bx = w * 0.05, bw = w * 0.9, by = h * 0.845, th = h * 0.075;
      var segs = [
        [25, 'rgba(255,95,95,.85)'], [20, 'rgba(255,163,60,.85)'], [10, 'rgba(242,200,119,.85)'],
        [20, 'rgba(91,217,140,.8)'], [25, 'rgba(47,207,139,.9)']
      ];
      var sx = bx;
      for (var si = 0; si < segs.length; si++) {
        var sw = bw * segs[si][0] / 100;
        ctx.fillStyle = segs[si][1];
        ctx.fillRect(sx, by - th / 2, sw - 0.008, th);
        sx += sw;
      }
      var mx = bx + bw * fg.score / 100;
      ctx.fillStyle = '#FFFDF8';
      ctx.fillRect(mx - 0.012, by - th * 0.85, 0.024, th * 1.7);
      ctx.beginPath();
      ctx.moveTo(mx - 0.05, by - th * 1.2); ctx.lineTo(mx + 0.05, by - th * 1.2); ctx.lineTo(mx, by - th * 0.6);
      ctx.closePath(); ctx.fill();

      /* 기준 시각 */
      ctx.fillStyle = 'rgba(226,238,246,.45)';
      ctx.font = '700 ' + (h * 0.058).toFixed(3) + 'px ' + FONT;
      ctx.fillText((fg.updatedAt || '') + ' · CNN BUSINESS', w * 0.05, h * 0.945);
    });

    /* 서측 지수 보드 — 자금 흐름 / 실물자산 */
    wallBoardX(2.6, 7.2, 0.06, 3.5, 5.5, 'US SECTOR · 12/18',
      [['커뮤니케이션', '+2.60%', '1위', true], ['에너지', '+2.32%', '2위', true], ['임의소비재', '+2.0%', '3위', true]]);
    wallBoardX(21.2, 24.6, 0.06, 3.5, 5.5, 'REAL ASSETS',
      [['문래자이', '19.5억', '0.0%', true], ['샛별한양4-3', '6.15억', '+2.5%', true], ['광명역써밋', '14.9억', '+0.7%', true]]);
    /* right wall x = 34 : 낮은 글래스 파라펫만 */
    var rp0 = P(FLOOR.w, 0, 0), rp1 = P(FLOOR.w, FLOOR.d, 0), rp2 = P(FLOOR.w, FLOOR.d, 1.05), rp3 = P(FLOOR.w, 0, 1.05);
    poly([rp0, rp1, rp2, rp3], 'rgba(120,180,215,.08)');
    line(P(FLOOR.w, 0, 1.05), P(FLOOR.w, FLOOR.d, 1.05), 'rgba(216,180,99,.75)', 2.4);
    line(P(FLOOR.w, 0, 0.08), P(FLOOR.w, FLOOR.d, 0.08), 'rgba(216,180,99,.35)', 1.2);
    for (var ry = 0; ry <= FLOOR.d; ry += 2.3) {
      line(P(FLOOR.w, ry, 0.08), P(FLOOR.w, ry, 1.05), 'rgba(216,180,99,.22)', 0.9);
    }
    /* south wall y = 26 : 같은 파라펫 */
    var sp0 = P(0, FLOOR.d, 0), sp1 = P(FLOOR.w, FLOOR.d, 0), sp2 = P(FLOOR.w, FLOOR.d, 1.05), sp3 = P(0, FLOOR.d, 1.05);
    poly([sp0, sp1, sp2, sp3], 'rgba(120,180,215,.07)');
    line(P(0, FLOOR.d, 1.05), P(FLOOR.w, FLOOR.d, 1.05), 'rgba(216,180,99,.7)', 2.4);
    for (var sx2 = 0; sx2 <= FLOOR.w; sx2 += 2.3) {
      line(P(sx2, FLOOR.d, 0.08), P(sx2, FLOOR.d, 1.05), 'rgba(216,180,99,.2)', 0.9);
    }
  }

  function drawFloor() {
    var pts = [P(0, 0), P(FLOOR.w, 0), P(FLOOR.w, FLOOR.d), P(0, FLOOR.d)];
    var g = ctx.createLinearGradient(P(0, 0).x, P(0, 0).y, P(FLOOR.w, FLOOR.d).x, P(FLOOR.w, FLOOR.d).y);
    g.addColorStop(0, '#F1EADC'); g.addColorStop(.5, '#E5DCCB'); g.addColorStop(1, '#D5CAB5');
    poly(pts, g);
    /* 라이트 오크 플랭크 */
    for (var x = 0; x <= FLOOR.w; x += 1.2) {
      line(P(x, 0), P(x, FLOOR.d), 'rgba(148,120,86,.13)', .8);
    }
    for (var y = 0; y <= FLOOR.d; y += 4.2) {
      line(P(0, y), P(FLOOR.w, y), 'rgba(255,255,255,.35)', .7);
    }
    /* 중앙 폴리시드 스톤 */
    var ar = roomById('atrium');
    var q = [P(ar.x + .1, ar.y + .1), P(ar.x + ar.w - .1, ar.y + .1), P(ar.x + ar.w - .1, ar.y + ar.d - .1), P(ar.x + .1, ar.y + ar.d - .1)];
    poly(q, 'rgba(236,240,244,.85)');
    poly(q, null, 'rgba(150,140,120,.22)', 1.2);
    /* 엔트런스홀 대리석 */
    poly([P(11.2, 1.0), P(23.0, 1.0), P(23.0, 2.7), P(11.2, 2.7)], 'rgba(244,246,248,.9)');
    poly([P(11.2, 1.0), P(23.0, 1.0), P(23.0, 2.7), P(11.2, 2.7)], null, 'rgba(150,140,120,.2)', 1);
    /* 룸 존 */
    ROOMS.forEach(function (r) {
      if (r.id === 'atrium') return;
      var q2 = [P(r.x + .1, r.y + .1), P(r.x + r.w - .1, r.y + .1), P(r.x + r.w - .1, r.y + r.d - .1), P(r.x + .1, r.y + r.d - .1)];
      poly(q2, r.id === 'ceo' ? 'rgba(224,199,164,.62)' : r.id === 'stock' ? 'rgba(198,215,234,.62)' : r.id === 'etf' ? 'rgba(198,222,210,.62)' : r.id === 'bond' ? 'rgba(206,211,236,.62)' : r.id === 'lounge' ? 'rgba(232,210,180,.62)' : 'rgba(220,210,190,.62)');
      poly(q2, null, 'rgba(140,120,90,.22)', 1.2);
    });
    /* 조명 풀 — 데스크·스크린 아래를 밝혀 가독성 확보 */
    lightPool(5.0, 3.3, 3.6, 'rgba(255,244,220,.55)');
    lightPool(5.5, 20.9, 3.8, 'rgba(255,250,235,.5)');
    lightPool(28.6, 3.5, 3.4, 'rgba(255,246,225,.5)');
    lightPool(28.2, 20.9, 3.6, 'rgba(255,250,235,.5)');
    lightPool(17.3, 4.7, 4.4, 'rgba(246,250,255,.55)');
    lightPool(28.4, 12.6, 3.6, 'rgba(240,244,255,.5)');
    lightPool(17.2, 12.4, 4.8, 'rgba(250,252,255,.6)');
    lightPool(13.2, 14.9, 2.4, 'rgba(248,251,255,.5)');
    lightPool(21.3, 9.4, 2.2, 'rgba(255,248,232,.5)');
    lightPool(17.3, 22.3, 3.4, 'rgba(255,240,214,.5)');
    lightPool(14.2, 20.6, 2.0, 'rgba(255,244,222,.45)');
    polyslab();
  }
  function polyslab() {
    var e1 = P(0, FLOOR.d, 0), e2 = P(FLOOR.w, FLOOR.d, 0), e3 = P(FLOOR.w, FLOOR.d, -0.6), e4 = P(0, FLOOR.d, -0.6);
    poly([e1, e2, e3, e4], 'rgba(176,160,134,.98)');
    var f1 = P(FLOOR.w, 0, 0), f2 = P(FLOOR.w, FLOOR.d, 0), f3 = P(FLOOR.w, FLOOR.d, -0.6), f4 = P(FLOOR.w, 0, -0.6);
    poly([f1, f2, f3, f4], 'rgba(150,134,108,.98)');
    line(P(0, FLOOR.d, 0), P(FLOOR.w, FLOOR.d, 0), 'rgba(255,255,255,.5)', 1.4);
    line(P(FLOOR.w, 0, 0), P(FLOOR.w, FLOOR.d, 0), 'rgba(255,255,255,.45)', 1.4);
  }

  function drawPartitions() {
    WALLS.forEach(function (wl) {
      var pts = [];
      if (wl.ax === wl.bx) {
        pts.push([[wl.ax, wl.ay], [wl.ax, wl.g[0]]]);
        pts.push([[wl.ax, wl.g[1]], [wl.ax, wl.by]]);
      } else {
        pts.push([[wl.ax, wl.ay], [wl.g[0], wl.ay]]);
        pts.push([[wl.g[1], wl.ay], [wl.bx, wl.by]]);
      }
      pts.forEach(function (sg) {
        var a = sg[0], b = sg[1];
        if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.05) return;
        var q = [P(a[0], a[1], 0), P(b[0], b[1], 0), P(b[0], b[1], wl.h), P(a[0], a[1], wl.h)];
        poly(q, 'rgba(214,236,242,.34)');
        poly(q, null, 'rgba(90,104,118,.38)', 1);
        line(P(a[0], a[1], wl.h), P(b[0], b[1], wl.h), 'rgba(80,94,108,.85)', 1.8);
        var len = Math.hypot(b[0] - a[0], b[1] - a[1]), steps = Math.max(1, Math.round(len / 1.4));
        for (var i = 0; i <= steps; i++) {
          var t = i / steps, mx = a[0] + (b[0] - a[0]) * t, my = a[1] + (b[1] - a[1]) * t;
          line(P(mx, my, 0), P(mx, my, wl.h), 'rgba(90,104,118,.18)', 0.9);
        }
        /* 유리 반사광 */
        line(P(a[0], a[1], wl.h * 0.86), P(b[0], b[1], wl.h * 0.6), 'rgba(255,255,255,.5)', 3);
        /* 문 프레임 */
        line(P(a[0], a[1], 0), P(a[0], a[1], wl.h), 'rgba(90,104,118,.55)', 1.6);
      });
    });
  }

  /* ---------- static scene cache ---------- */
  var SC = document.createElement('canvas');
  var sctx = SC.getContext('2d');
  var sceneDirty = true;
  var SC_VIEW = { panX: 0, panY: 0, zoom: 0, fx: 0, fy: 0, s: 0 };

  function drawScene() {
    sctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    sctx.clearRect(0, 0, W, H);
    var real = ctx; ctx = sctx;
    drawBackdrop();
    drawFloor();
    drawWalls();
    drawPartitions();
    var list = PROPS.slice().sort(function (a, b) { return (a.x + a.y) - (b.x + b.y); });
    list.forEach(function (p) { p.fn(); });
    drawCeilingLights();
    drawLightShaft();
    ctx = real;
    SC_VIEW.panX = cam.panX; SC_VIEW.panY = cam.panY; SC_VIEW.zoom = cam.zoom;
    SC_VIEW.fx = cam.fx; SC_VIEW.fy = cam.fy; SC_VIEW.s = cam.s;
    sceneDirty = false;
  }
  function sceneStale() {
    return sceneDirty || SC_VIEW.panX !== cam.panX || SC_VIEW.panY !== cam.panY ||
      SC_VIEW.zoom !== cam.zoom || SC_VIEW.fx !== cam.fx || SC_VIEW.fy !== cam.fy || SC_VIEW.s !== cam.s;
  }

  function drawCeilingLights() {
    var panels = [
      [4.2, 2.2, 2.6, 1.6, 'rgba(255,206,140,.20)'],
      [2.8, 19.6, 3.0, 1.8, 'rgba(150,205,255,.18)'],
      [26.8, 2.4, 2.6, 1.6, 'rgba(255,214,150,.18)'],
      [26.4, 19.8, 2.8, 1.7, 'rgba(150,205,255,.17)'],
      [13.6, 3.6, 2.4, 1.4, 'rgba(160,210,255,.18)'],
      [16.0, 11.4, 2.2, 1.3, 'rgba(170,215,255,.16)'],
      [13.0, 14.2, 1.6, 1.2, 'rgba(150,205,255,.14)'],
      [4.0, 16.3, 2.4, 1.2, 'rgba(255,206,140,.20)'],
      [13.6, 21.4, 3.4, 2.0, 'rgba(255,198,126,.22)']
    ];
    panels.forEach(function (p) {
      var x = p[0], y = p[1], w = p[2], d = p[3], col = p[4];
      var c = P(x + w / 2, y + d / 2, 6.0);
      var r = Math.max(w, d) * TW * cam.s * 0.85;
      var gl = ctx.createRadialGradient(c.x, c.y, 1, c.x, c.y, r);
      gl.addColorStop(0, col); gl.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.save(); ctx.globalAlpha = .8;
      ctx.fillStyle = gl;
      ctx.beginPath(); ctx.ellipse(c.x, c.y, r, r * 0.55, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      poly([P(x, y, 6.0), P(x + w, y, 6.0), P(x + w, y + d, 6.0), P(x, y + d, 6.0)],
        'rgba(255,255,255,.75)', 'rgba(210,220,230,.9)', 1);
    });
  }

  function drawLightShaft() {
    var lg = ctx.createLinearGradient(P(17.2, 12.4, 8.6).x, P(17.2, 12.4, 8.6).y, P(17.2, 12.4, 0).x, P(17.2, 12.4, 0).y);
    lg.addColorStop(0, 'rgba(255,250,235,.30)'); lg.addColorStop(1, 'rgba(255,250,235,0)');
    poly([P(14.2, 9.6, 8.6), P(20.2, 9.6, 8.6), P(21.4, 15.6, 0), P(13.0, 15.6, 0)], lg);
    /* 워룸 · 데스크 위 웜 라이트 */
    var wg = ctx.createLinearGradient(P(17.3, 4.8, 7.2).x, P(17.3, 4.8, 7.2).y, P(17.3, 4.8, 0).x, P(17.3, 4.8, 0).y);
    wg.addColorStop(0, 'rgba(255,248,232,.26)'); wg.addColorStop(1, 'rgba(255,248,232,0)');
    poly([P(13.4, 3.4, 7.2), P(21.2, 3.4, 7.2), P(21.9, 6.4, 0), P(12.9, 6.4, 0)], wg);
  }

  /* ---------- 실시간 시세 티커 (매 프레임 갱신) ---------- */
  var tickOff = 0;
  function tickerRows(n) {
    var rows = [], per = Math.ceil(TICKER.length / n);
    for (var r = 0; r < n; r++) rows.push(TICKER.slice(r * per, (r + 1) * per));
    return rows.filter(function (x) { return x.length; });
  }
  var TICK_ROWS3 = [], TICK_ROWS2 = [];
  function drawTicker(dt) {
    tickOff += (dt || 0) * 1.55;
    if (!TICK_ROWS3.length) { TICK_ROWS3 = tickerRows(3); TICK_ROWS2 = tickerRows(2); }
    /* 중앙 시세 기둥 */
    planeY(16.22, 18.18, 13.53, 1.06, 4.74, function (w, h) { paintTicker(w, h, tickOff, TICK_ROWS3, 0.62); });
    planeXx(18.33, 11.35, 13.45, 1.06, 4.74, function (w, h) { paintTicker(w, h, tickOff * 1.2, TICK_ROWS2, 0.66); });
    /* 워룸은 사인 패널로 표시 (동적 티커는 기둥·입구만) */
    /* 입구 상단 */
    planeY(14.45, 19.55, 0.02, 4.62, 5.16, function (w, h) { paintTicker(w, h, tickOff * 1.1, TICK_ROWS2, 0.8); });
  }

  /* ---------- moving service robot (1784) ---------- */
  var robo = {
    pts: [[17.6, 10.6], [19.4, 10.6], [22.8, 10.8], [22.9, 13.0], [22.5, 15.9], [18.6, 16.4], [15.3, 16.3], [15.1, 13.9], [15.0, 11.2]],
    seg: 0, t: 0, x: 17.6, y: 10.6, pause: 0, facing: 1
  };
  function updateRobo(dt) {
    if (robo.pause > 0) { robo.pause -= dt; return; }
    var a = robo.pts[robo.seg], b = robo.pts[(robo.seg + 1) % robo.pts.length];
    var dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
    robo.t += dt * 1.55 / d;
    if (robo.t >= 1) { robo.seg = (robo.seg + 1) % robo.pts.length; robo.t = 0; robo.pause = 0.6 + Math.random() * 1.4; }
    robo.x = a[0] + dx * Math.min(1, robo.t); robo.y = a[1] + dy * Math.min(1, robo.t);
    robo.facing = (dx - dy) >= 0 ? 1 : -1;
  }
  function drawRobo() {
    var p = P(robo.x, robo.y, 0), s = cam.s;
    var bob = Math.sin((TVE._frames || 0) * 0.12) * 1.2 * s;
    ctx.save();
    ctx.globalAlpha = .16; ctx.beginPath();
    ctx.ellipse(p.x, p.y, 10 * s, 4 * s, 0, 0, Math.PI * 2); ctx.fillStyle = '#2B1B0E'; ctx.fill();
    ctx.globalAlpha = 1;
    /* body */
    var bw = 8.5 * s, bh = 9 * s, ty = p.y - bh - 6 * s + bob;
    roundRect(p.x - bw, ty, bw * 2, bh, 4 * s);
    ctx.fillStyle = '#2A323C'; ctx.fill();
    ctx.strokeStyle = 'rgba(200,162,74,.5)'; ctx.lineWidth = 1; ctx.stroke();
    /* tray */
    ctx.fillStyle = '#C8A24A';
    ctx.fillRect(p.x - bw * 0.8, ty - 2.6 * s, bw * 1.6, 2 * s);
    /* face */
    ctx.beginPath(); ctx.arc(p.x - 2.2 * s, ty + bh * .45, 1.5 * s, 0, Math.PI * 2);
    ctx.fillStyle = '#2FCF8B'; ctx.fill();
    ctx.beginPath(); ctx.arc(p.x + 2.2 * s, ty + bh * .45, 1.5 * s, 0, Math.PI * 2);
    ctx.fillStyle = '#2FCF8B'; ctx.fill();
    /* wheels */
    ctx.beginPath(); ctx.ellipse(p.x - 4 * s, p.y - 1.5 * s, 2.2 * s, 1.6 * s, 0, 0, Math.PI * 2); ctx.fillStyle = '#33383D'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(p.x + 4 * s, p.y - 1.5 * s, 2.2 * s, 1.6 * s, 0, 0, Math.PI * 2); ctx.fillStyle = '#33383D'; ctx.fill();
    ctx.restore();
  }

  /* ---------- labels ---------- */
  var LABELS = [];
  function labelFor(id, x, y, z, text, sub, color) {
    LABELS.push({ id: id, x: x, y: y, z: z, text: text, sub: sub, color: color });
  }
  function buildLabels() {
    LABELS = [];
    var LPOS = {
      ceo: [8.55, 1.85],
      stock: [8.9, 17.95],
      etf: [25.2, 1.6],
      re: [32.6, 18.2],
      bond: [32.3, 9.0],
      cmdty: [9.5, 9.6],
      atrium: [18.8, 16.35],
      lounge: [20.6, 19.35]
    };
    ROOMS.forEach(function (r) {
      var lp = LPOS[r.id] || [r.x + r.w / 2, r.y + r.d / 2];
      labelFor(r.id, lp[0], lp[1], 0.06, r.emoji + ' ' + r.name, r.en, r.color);
    });
  }

  var STAFF_POS = STAFF_HOME;
  var userPos = { x: 5.0, y: 4.2, z: 0, moving: false, path: [], t: 0, face: 1, bob: 0 };
  var hover = null;

  /* ============================================================
     대표 아바타 — 자율 산책 + 말풍선
     ============================================================ */
  var userSay = { text: null, t: 0, dur: 4.6 };
  var vipAuto = { cool: 6.5, wait: 0, idx: 0, place: null };

  function uiBusy() {
    var r = document.getElementById('sheetRoot');
    return !!(r && r.classList && r.classList.contains('on'));
  }
  function vipSay(text, dur) {
    if (!text) return;
    userSay.text = text; userSay.dur = dur || 4.6; userSay.t = userSay.dur;
  }
  function vipHold() {
    if (vipSocial.phase) endVipSocial(true);
    vipAuto.cool = Math.max(vipAuto.cool, 9 + Math.random() * 5);
    vipAuto.wait = 0;
  }
  function updateVipStroll(dt) {
    if (userSay.t > 0) userSay.t = Math.max(0, userSay.t - dt);
    if (vipSocial.phase) return;
    vipAuto.cool -= dt;
    if (userPos.moving && userPos.path.length) return;
    if (uiBusy()) return;
    if (vipAuto.wait > 0) { vipAuto.wait -= dt; return; }
    if (vipAuto.cool > 0) return;
    for (var tries = 0; tries < VIP_STROLL.length; tries++) {
      var s = VIP_STROLL[vipAuto.idx % VIP_STROLL.length];
      vipAuto.idx++;
      if (Math.hypot(s.spot[0] - userPos.x, s.spot[1] - userPos.y) < 1.7) continue;
      var line = s.say;
      var started = walkTo(s.spot[0], s.spot[1], function (ok) {
        if (!ok) return;
        vipAuto.place = s.place;
        vipSay(line);
        vipAuto.wait = 5.5 + Math.random() * 4.0;
      });
      if (started) { vipAuto.cool = 5 + Math.random() * 6; return; }
    }
    vipAuto.cool = 4;
  }

  /* ============================================================
     대표 자율 합류 대화 — 커피바 · 아트리움 · 본부 입구
     ============================================================ */
  var vipSocial = {
    cool: 6, phase: null, t: 0, cur: null, partner: null, line: -1, idx: 0,
    sip: 0, sipT: 3.0, coffee: 0, met: {}, want: null, wantT: 0
  };
  function vipPairFace() {
    var a = AGENT[vipSocial.partner]; if (!a) return;
    a.face = (((userPos.x - a.x) - (userPos.y - a.y)) >= 0) ? 1 : -1;
  }
  function vipAtSpot(sp) {
    return (!userPos.moving || !userPos.path || !userPos.path.length) &&
      Math.hypot(userPos.x - sp[0], userPos.y - sp[1]) < 0.5;
  }
  function endVipSocial(aborted) {
    var a = AGENT[vipSocial.partner];
    if (a) {
      a.social = false; a.say = null; a.sayT = 0;
      staffWalk(a, a.home[0], a.home[1], function (ag) { ag.place = null; });
    }
    vipSocial.phase = null; vipSocial.cur = null; vipSocial.partner = null;
    vipSocial.line = -1; vipSocial.coffee = 0; vipSocial.sip = 0;
    vipSocial.t = 0;
    vipSocial.cool = aborted ? 4 + Math.random() * 3 : 5 + Math.random() * 6;
    vipAuto.cool = Math.max(vipAuto.cool, 3);
    vipAuto.wait = 0;
  }
  function vipMeetOrder() {
    var order = VIP_SOCIAL.map(function (m, i) { return { m: m, i: i }; });
    order.sort(function (a, b) {
      var am = vipSocial.met[a.m.partner] ? 1 : 0, bm = vipSocial.met[b.m.partner] ? 1 : 0;
      if (am !== bm) return am - bm;
      var ad = (a.i - vipSocial.idx + VIP_SOCIAL.length) % VIP_SOCIAL.length;
      var bd = (b.i - vipSocial.idx + VIP_SOCIAL.length) % VIP_SOCIAL.length;
      return ad - bd;
    });
    return order;
  }
  function vipReserving(id) {
    return !!(vipSocial.want === id && vipSocial.wantT > 0 && vipSocial.cool <= 0);
  }
  function startVipSocial() {
    var order = vipMeetOrder();
    if (!vipSocial.want || vipSocial.wantT <= 0) {
      vipSocial.want = order[0].m.partner; vipSocial.wantT = 26;
    }
    for (var tries = 0; tries < order.length; tries++) {
      var m = order[tries].m;
      var a = AGENT[m.partner];
      if (!a || a.group || a.guide || a.solo || a.social || a.rest || a.path.length) continue;
      if (!vipAtSpot(m.vipSpot) && !walkTo(m.vipSpot[0], m.vipSpot[1])) continue;
      if (Math.hypot(a.x - m.staffSpot[0], a.y - m.staffSpot[1]) > 0.5 &&
          !staffWalk(a, m.staffSpot[0], m.staffSpot[1])) {
        userPos.path = []; userPos.moving = false; userPos.cb = null;
        continue;
      }
      a.social = true; a.say = null; a.sayT = 0; a.place = m.place;
      vipSocial.want = null; vipSocial.wantT = 0;
      vipSocial.met[m.partner] = 1;
      if (Object.keys(vipSocial.met).length >= STAFF.length) vipSocial.met = {};
      vipSocial.idx = (order[tries].i + 1) % VIP_SOCIAL.length;
      vipSocial.cur = m; vipSocial.partner = m.partner; vipSocial.phase = 'walk';
      vipSocial.t = 0; vipSocial.line = -1; vipSocial.sip = 0; vipSocial.sipT = 3.2;
      vipSocial.coffee = m.coffee ? 1 : 0;
      vipAuto.wait = 0; vipAuto.cool = Math.max(vipAuto.cool, 4);
      return true;
    }
    return false;
  }
  function updateVipSocial(dt) {
    var s = vipSocial;
    if (s.coffee && s.phase) {
      s.sipT -= dt;
      if (s.sipT <= 0) { s.sipT = 6 + Math.random() * 4; s.sip = 1.2; }
      if (s.sip > 0) s.sip = Math.max(0, s.sip - dt);
    }
    if (!s.phase) {
      if (s.wantT > 0) s.wantT -= dt;
      if (s.cool > 0) { s.cool -= dt; return; }
      if (uiBusy() || nudge.phase) return;
      if (userPos.moving && userPos.path.length) return;
      if (vipAuto.wait > 0) return;
      if (!startVipSocial()) s.cool = 3 + Math.random() * 2;
      return;
    }
    var m = s.cur, a = AGENT[s.partner];
    if (!m) { endVipSocial(true); return; }
    s.t += dt;
    if (s.phase === 'walk') {
      var vOk = vipAtSpot(m.vipSpot);
      var aOk = a && Math.hypot(a.x - m.staffSpot[0], a.y - m.staffSpot[1]) < 0.55 && !a.path.length;
      if ((vOk && aOk) || s.t > 24) {
        s.phase = 'chat'; s.t = 0; s.line = -1;
        if (a) a.place = m.place;
        vipPairFace();
        s.sip = m.coffee ? 1.0 : 0;
      }
      return;
    }
    if (s.phase === 'chat') {
      if (!a) { endVipSocial(true); return; }
      var per = 3.4, li = Math.floor(s.t / per);
      if (li !== s.line && li < m.lines.length) {
        s.line = li;
        var ln = m.lines[li];
        if (ln[0] === 'vip') {
          vipSay(ln[1], per + 0.9);
          if (m.coffee) s.sip = 1.1;
        } else {
          a.say = ln[1]; a.sayT = per + 0.7; a.sayDur = per + 0.7;
          pushLog({ id: ln[0], who: staffName(ln[0]), color: staffColor(ln[0]), text: ln[1], place: m.place, social: m.id });
        }
        vipPairFace();
      }
      if (s.t >= m.lines.length * per + 1.0) { s.phase = 'bye'; s.t = 0; }
      return;
    }
    if (s.phase === 'bye' && s.t > 0.9) endVipSocial(false);
  }

  /* ============================================================
     자율 이동 + 자유 토의 엔진
     ============================================================ */
  var AGENT = {}, TALK = { active: [], idx: 0, cool: 0.9 };
  var TALK_LOG = [];
  var BUBBLE_BOXES = [];
  var BUBBLE_LAST = {};
  var MAX_TALKS = 3;

  function staffName(id) { for (var i = 0; i < STAFF.length; i++) if (STAFF[i].id === id) return STAFF[i].name || STAFF[i].en; return id; }
  function staffColor(id) { for (var i = 0; i < STAFF.length; i++) if (STAFF[i].id === id) return STAFF[i].color; return '#8A5A2B'; }

  function initAgents() {
    AGENT = {};
    STAFF.forEach(function (st) {
      var h = (STAFF_HOME && STAFF_HOME[st.id]) || STAFF_POS[st.id] || [FLOOR.w / 2, FLOOR.d / 2];
      AGENT[st.id] = {
        id: st.id, x: h[0], y: h[1], home: [h[0], h[1]], path: [], walking: false,
        speed: 2.85 + Math.random() * 0.65, bob: Math.random() * 6.283, face: 1,
        group: null, solo: false, soloT: 0, soloCool: 5 + Math.random() * 14,
        place: null, say: null, sayT: 0, sayDur: 3, onArrive: null, guide: false, social: false,
        cup: 0, sip: 0, sipT: 0, rest: false, restSpot: null, restT: 0,
        restCool: 6 + Math.random() * 34, loungeLine: -1
      };
    });
  }
  function staffPos(id) {
    var a = AGENT[id];
    return a ? [a.x, a.y] : (STAFF_POS[id] || null);
  }

  function stepAgent(a, dt) {
    if (!a.path.length) return false;
    var tgt = a.path[0], dx = tgt.x - a.x, dy = tgt.y - a.y;
    var d = Math.hypot(dx, dy), sp = a.speed * dt;
    a.bob += dt * 9.5;
    if (d <= sp) {
      a.x = tgt.x; a.y = tgt.y; a.path.shift();
      if (!a.path.length) {
        a.walking = false; a.bob = 0;
        if (a.onArrive) { var cb = a.onArrive; a.onArrive = null; cb(a); }
      }
    } else {
      a.x += dx / d * sp; a.y += dy / d * sp;
      a.face = (dx - dy) >= 0 ? 1 : -1;
    }
    return true;
  }
  function staffWalk(a, tx, ty, cb) {
    if (!a) return false;
    var path = findPath(a.x, a.y, tx, ty);
    if (!path || !path.length) { if (cb) cb(a); return false; }
    a.path = path; a.walking = true; a.onArrive = cb || null;
    return true;
  }
  function talkSpot(g, i) { return g.spots[Math.min(i, g.spots.length - 1)]; }
  function faceSet(g) {
    var cx = 0, cy = 0, n = 0;
    g.ids.forEach(function (id) { var a = AGENT[id]; if (a) { cx += a.x; cy += a.y; n++; } });
    if (!n) return;
    cx /= n; cy /= n;
    g.ids.forEach(function (id) {
      var a = AGENT[id]; if (!a) return;
      a.face = ((cx - a.x) - (cy - a.y)) >= 0 ? 1 : -1;
    });
  }

  function pushLog(e) {
    TALK_LOG.push(e);
    if (TALK_LOG.length > 50) TALK_LOG.shift();
    if (typeof TVE.onLog === 'function') { try { TVE.onLog(e); } catch (err) { } }
  }
  function sayLine(t, line) {
    if (!line) return;
    var a = AGENT[line[0]]; if (!a) return;
    t.speaker = line[0]; t.text = line[1];
    a.say = line[1]; a.sayT = 2.9; a.sayDur = 2.9;
    pushLog({ id: line[0], who: staffName(line[0]), color: staffColor(line[0]), text: line[1], place: t.g.place });
  }

  function launchTalk(g) {
    var t = { g: g, phase: 'walk', t: 0, dur: Math.max(8, g.lines.length * 2.9 + 1.6), line: -1, speaker: null, text: '' };
    g.ids.forEach(function (id, i) {
      var a = AGENT[id]; if (!a) return;
      releaseSolo(a); releaseGuide(a); releaseRest(a);
      a.group = g.id; a.say = null; a.sayT = 0; a.place = g.place;
      var sp = talkSpot(g, i);
      staffWalk(a, sp[0], sp[1]);
    });
    TALK.active.push(t);
  }
  function tryStartTalk() {
    if (TALK.active.length >= MAX_TALKS) { TALK.cool = 0.8; return; }
    for (var tries = 0; tries < TALK_GROUPS.length; tries++) {
      var g = TALK_GROUPS[(TALK.idx + tries) % TALK_GROUPS.length];
      var ok = true;
      g.ids.forEach(function (id) {
        var a = AGENT[id];
        if (!a || a.group || a.guide || a.social || vipReserving(id)) ok = false;
      });
      if (!ok) continue;
      var clash = false;
      TALK.active.forEach(function (t2) {
        var p0 = talkSpot(t2.g, 0), p1 = talkSpot(g, 0);
        if (Math.hypot(p0[0] - p1[0], p0[1] - p1[1]) < 3.6) clash = true;
      });
      if (clash) continue;
      TALK.idx = (TALK.idx + tries + 1) % TALK_GROUPS.length;
      launchTalk(g);
      TALK.cool = 0.7 + Math.random() * 1.4;
      return;
    }
    TALK.cool = 0.7;
  }
  function updateTalks(dt) {
    for (var i = TALK.active.length - 1; i >= 0; i--) {
      var t = TALK.active[i], g = t.g;
      t.t += dt;
      if (t.phase === 'walk') {
        var arrived = true;
        g.ids.forEach(function (id, k) {
          var a = AGENT[id]; if (!a) return;
          var sp = talkSpot(g, k);
          if (a.path.length || Math.hypot(a.x - sp[0], a.y - sp[1]) > 0.55) arrived = false;
        });
        if (arrived || t.t > 14) { t.phase = 'talk'; t.t = 0; t.line = -1; faceSet(g); }
      } else if (t.phase === 'talk') {
        var li = Math.floor(t.t / 2.9);
        if (li !== t.line && li < g.lines.length) { t.line = li; sayLine(t, g.lines[li]); }
        if (t.t >= t.dur) {
          t.phase = 'back'; t.t = 0;
          g.ids.forEach(function (id) {
            var a = AGENT[id]; if (!a) return;
            a.group = null; a.say = null; a.sayT = 0;
            var h = a.home;
            staffWalk(a, h[0], h[1], function (ag) { ag.place = null; });
          });
        }
      } else if (t.t > 7) {
        TALK.active.splice(i, 1);
        TALK.cool = Math.min(TALK.cool, 1.0 + Math.random() * 1.8);
      }
    }
    TALK.cool -= dt;
    if (TALK.cool <= 0) tryStartTalk();
  }
  function updateSolo(dt) {
    SOLO_TRIPS.forEach(function (s) {
      var a = AGENT[s.id]; if (!a || a.group || a.guide || a.social || a.rest || vipReserving(s.id)) return;
      if (a.solo) {
        if (!a.path.length) {
          a.soloT += dt;
          if (a.soloT > (s.dur || 9)) { a.solo = false; a.place = null; staffWalk(a, a.home[0], a.home[1]); }
        }
        return;
      }
      a.soloCool -= dt;
      if (a.soloCool > 0 || a.path.length) return;
      a.solo = true; a.soloT = 0; a.place = s.place; a.soloCool = 15 + Math.random() * 16;
      staffWalk(a, s.spot[0], s.spot[1], function (ag) { ag.say = s.say; ag.sayT = 4.6; ag.sayDur = 4.6; });
    });
  }
  function releaseSolo(a) {
    if (!a) return;
    if (a.solo) { a.solo = false; a.place = null; a.path = []; a.walking = false; a.onArrive = null; }
  }

  /* ============================================================
     ☕ 라운지 · 쉼터 — 13인이 번갈아 들러 커피 한 잔 하고 돌아간다
     ============================================================ */
  var loungeRest = { taken: {} };
  function loungeTaken() {
    var t = {};
    Object.keys(AGENT).forEach(function (id) {
      var a = AGENT[id];
      if (a && a.restSpot) t[a.restSpot.id] = id;
    });
    return t;
  }
  function releaseRest(a) {
    if (!a) return;
    if (a.restSpot) delete loungeRest.taken[a.restSpot.id];
    a.rest = false; a.restSpot = null; a.restT = 0; a.cup = 0; a.sip = 0;
    if (a.place && typeof LOUNGE !== 'undefined' && a.place === LOUNGE.name) a.place = null;
  }
  function loungeLine(id) {
    var own = (typeof LOUNGE !== 'undefined' && LOUNGE.byStaff && LOUNGE.byStaff[id]) || null;
    var pool = own && own.length ? own : LOUNGE.generic;
    var a = AGENT[id];
    if (!a) return pool[0];
    a.loungeLine = ((a.loungeLine || 0) + 1) % pool.length;
    return pool[a.loungeLine];
  }
  function loungeFace(a, sp) {
    var t = sp.kind === 'bar' ? [sp.x, 19.9] : sp.kind === 'table' ? [20.15, 22.55] : [sp.x, 22.95];
    a.face = (((t[0] - a.x) - (t[1] - a.y)) >= 0) ? 1 : -1;
  }
  function updateLoungeRest(dt) {
    if (typeof LOUNGE === 'undefined' || !LOUNGE || !LOUNGE.spots) return;
    var taken = loungeTaken(), resting = 0;
    Object.keys(taken).forEach(function (k) { if (taken[k]) resting++; });
    STAFF.forEach(function (st) {
      var a = AGENT[st.id]; if (!a) return;
      if (a.rest) {
        if (a.rest === 'rest') {
          a.restT -= dt;
          a.sipT = (a.sipT || 0) - dt;
          if (a.sipT <= 0) { a.sipT = 4.2 + Math.random() * 3.4; a.sip = 1.15; }
          if (a.sip > 0) a.sip = Math.max(0, a.sip - dt);
          if (a.restT <= 0) {
            var sp = a.restSpot;
            releaseRest(a);
            if (sp) delete taken[sp.id];
            staffWalk(a, a.home[0], a.home[1], function (ag) { ag.place = null; });
          }
        }
        return;
      }
      a.restCool = (a.restCool == null ? 8 + Math.random() * 30 : a.restCool) - dt;
      if (a.restCool > 0) return;
      a.restCool = 24 + Math.random() * 36;
      if (resting >= (LOUNGE.maxRest || 3)) return;
      if (a.group || a.guide || a.social || a.solo || a.path.length || a.sayT > 0.6) return;
      if (vipSocial.phase || vipReserving(st.id)) return;
      var spot = null;
      for (var i = 0; i < LOUNGE.spots.length; i++) {
        var cand = LOUNGE.spots[i];
        if (taken[cand.id]) continue;
        if (Math.hypot(userPos.x - cand.x, userPos.y - cand.y) < 0.9) continue;
        spot = cand; break;
      }
      if (!spot) return;
      taken[spot.id] = st.id; resting++;
      a.rest = 'go'; a.restSpot = spot; a.restT = 0; a.place = LOUNGE.name; a.cup = 0;
      var ok = staffWalk(a, spot.x, spot.y, function (ag) {
        if (Math.hypot(ag.x - spot.x, ag.y - spot.y) > 1.1) { releaseRest(ag); return; }
        ag.rest = 'rest'; ag.restT = 9 + Math.random() * 7;
        ag.cup = 1; ag.sipT = 1.3; ag.sip = 1.1;
        loungeFace(ag, spot);
        var line = loungeLine(ag.id);
        ag.say = line; ag.sayT = 5.4; ag.sayDur = 5.4;
        pushLog({ id: ag.id, who: staffName(ag.id), color: staffColor(ag.id), text: line, place: LOUNGE.name, lounge: true });
      });
      if (!ok) { delete taken[spot.id]; resting--; releaseRest(a); }
    });
  }

  /* ---------- 본부장 브리핑(대표님 옆으로) ---------- */
  var nudge = { cool: 22, phase: null, t: 0, lineIdx: -1 };
  var GUIDE_OFFSETS = [[1.6, 0.9], [-1.6, 0.9], [1.6, -0.9], [-1.6, -0.9], [0.2, 1.8], [0.2, -1.8]];
  var guideOff = 0;
  function nearSpotFor(x, y) {
    for (var i = 0; i < GUIDE_OFFSETS.length; i++) {
      var o = GUIDE_OFFSETS[(guideOff + i) % GUIDE_OFFSETS.length];
      var tx = x + o[0], ty = y + o[1];
      if (tx < 0.7 || ty < 0.7 || tx > FLOOR.w - 0.7 || ty > FLOOR.d - 0.7) continue;
      var c = toCell(tx, ty);
      if (walkable(c.gx, c.gy)) { guideOff = (guideOff + i + 1) % GUIDE_OFFSETS.length; return [tx, ty]; }
    }
    return null;
  }
  function releaseGuide(a) {
    if (!a) return;
    if (a.guide) { a.guide = false; }
    if (nudge.phase) { nudge.phase = null; nudge.cool = 22 + Math.random() * 14; }
  }
  function updateGuideNudge(dt) {
    var a = AGENT['efchair']; if (!a) return;
    if (nudge.phase === 'go') {
      if (!a.path.length) { nudge.phase = 'talk'; nudge.t = 5.4; }
      return;
    }
    if (nudge.phase === 'talk') {
      nudge.t -= dt;
      if (nudge.t <= 0) {
        nudge.phase = null; a.guide = false;
        staffWalk(a, a.home[0], a.home[1], function (ag) { ag.place = null; });
        nudge.cool = 55 + Math.random() * 30;
      }
      return;
    }
    nudge.cool -= dt;
    if (nudge.cool > 0 || uiBusy() || vipSocial.phase || vipReserving('efchair')) return;
    if (a.group || a.solo || a.social || a.rest || a.path.length || a.sayT > 0) return;
    if (userPos.moving && userPos.path.length) return;
    var sp = nearSpotFor(userPos.x, userPos.y);
    if (!sp) { nudge.cool = 6; return; }
    nudge.lineIdx = (nudge.lineIdx + 1) % GUIDE_NUDGES.length;
    var line = GUIDE_NUDGES[nudge.lineIdx];
    a.guide = true; nudge.phase = 'go'; a.place = '대표님 옆';
    var ok = staffWalk(a, sp[0], sp[1], function (ag) { ag.say = line; ag.sayT = 5.4; ag.sayDur = 5.4; });
    if (!ok || !a.path.length) { a.guide = false; nudge.phase = null; nudge.cool = 10; }
  }
  function updateStaff(dt) {
    var moved = false;
    Object.keys(AGENT).forEach(function (id) {
      var a = AGENT[id];
      if (stepAgent(a, dt)) moved = true;
      if (a.sayT > 0) a.sayT = Math.max(0, a.sayT - dt);
    });
    updateTalks(dt);
    updateSolo(dt);
    updateLoungeRest(dt);
    updateGuideNudge(dt);
    updateRobo(dt);
    if (moved) rebuildHotspots();
  }

  /* ---------- pin geometry ---------- */
  function pinGeom(x, y) {
    var p = P(x, y, 0);
    var s = cam.s;
    var baseR = Math.min(22, Math.max(13, 28 * s));
    var topY = p.y - 2.3 * ZH * s - baseR * 0.4;
    return { p: p, s: s, r: baseR, topY: topY };
  }
  function pinBoxAt(x, y, pad) {
    var g = pinGeom(x, y);
    var m = pad == null ? 3 : pad;
    return { x: g.p.x - g.r - m, y: g.topY - g.r - m, w: (g.r + m) * 2, h: (g.r + m) * 2 + 28 };
  }
  function pinCoreAt(x, y) {
    var g = pinGeom(x, y), m = 9;
    return { x: g.p.x - g.r - m, y: g.topY - g.r - m, w: (g.r + m) * 2, h: (g.r + m) * 2 };
  }
  function overlapArea(a, b) {
    var w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
    var h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    return (w > 0 && h > 0) ? w * h : 0;
  }

  /* ---------- HUD rects ---------- */
  var HUD_RECTS = [], hudTick = 0;
  var HUD_IDS = ['approveBadge', 'viewCtl', 'talkWrap', 'mQuick'];
  function measureHud() {
    var out = [];
    var cr = cvs.getBoundingClientRect();
    if (!cr.width || !cr.height) { HUD_RECTS = out; return; }
    HUD_IDS.forEach(function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      var st = window.getComputedStyle ? window.getComputedStyle(el) : null;
      if (st && (st.display === 'none' || st.visibility === 'hidden' || st.opacity === '0')) return;
      var r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) return;
      var x = r.left - cr.left, y = r.top - cr.top;
      if (x > W || y > H || x + r.width < 0 || y + r.height < 0) return;
      out.push({ x: x - 4, y: y - 4, w: r.width + 8, h: r.height + 8, hud: id });
    });
    HUD_RECTS = out;
  }
  function hudRects() { return HUD_RECTS; }

  /* ---------- coffee cup ---------- */
  function drawCoffeeCup(hx, hy, s, sip) {
    var k = Math.max(0.72, Math.min(1.3, (s || 0.6) / 0.6));
    var lift = sip > 0 ? Math.sin(Math.min(1, sip) * Math.PI) : 0;
    var cx = hx, cy = hy - lift * 10 * k;
    var w = 9 * k, h = 12 * k;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - w * .5, cy - h * .5);
    ctx.lineTo(cx + w * .5, cy - h * .5);
    ctx.lineTo(cx + w * .36, cy + h * .5);
    ctx.lineTo(cx - w * .36, cy + h * .5);
    ctx.closePath();
    ctx.fillStyle = '#FFFDF8'; ctx.fill();
    ctx.strokeStyle = 'rgba(90,60,30,.34)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - w * .47, cy - h * .08);
    ctx.lineTo(cx + w * .47, cy - h * .08);
    ctx.lineTo(cx + w * .4, cy + h * .3);
    ctx.lineTo(cx - w * .4, cy + h * .3);
    ctx.closePath();
    ctx.fillStyle = '#B07A46'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx, cy - h * .52, w * .54, h * .12, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#F1E6D4'; ctx.fill();
    ctx.strokeStyle = 'rgba(90,60,30,.28)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + w * .08, cy - h * .58); ctx.lineTo(cx + w * .24, cy - h * 1.02);
    ctx.strokeStyle = '#3E7A52'; ctx.lineWidth = Math.max(1.2, 1.6 * k); ctx.lineCap = 'round'; ctx.stroke();
    if (lift < 0.15) {
      var tt = (TVE._frames || 0) * 0.06;
      ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = Math.max(1, 1.1 * k); ctx.lineCap = 'round';
      for (var i = -1; i <= 1; i++) {
        var sx = cx + i * w * .28, wob = Math.sin(tt + i) * 1.6 * k;
        ctx.beginPath();
        ctx.moveTo(sx, cy - h * .66);
        ctx.quadraticCurveTo(sx + wob, cy - h * .96, sx, cy - h * 1.26);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawStaffPin(st) {
    var pos = staffPos(st.id); if (!pos) return;
    var ag = AGENT[st.id] || { bob: 0, path: [], face: 1 };
    var p = P(pos[0], pos[1], 0);
    var s = cam.s;
    var baseR = Math.min(22, Math.max(13, 28 * s));
    var walking = !!(ag.path && ag.path.length);
    var step = walking ? Math.sin(ag.bob) : 0;
    var bobY = walking ? Math.abs(step) * 2.8 * s : Math.sin(ag.bob * 0.45) * 0.9 * s;
    var topY = p.y - 2.3 * ZH * s - baseR * 0.4 - bobY;
    ctx.save(); ctx.globalAlpha = .16;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, baseR * .52, baseR * .26, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#2B1B0E'; ctx.filter = 'blur(2px)'; ctx.fill(); ctx.filter = 'none'; ctx.restore();
    if (walking) {
      var legH = 8.5 * s, sw = step * 3.2 * s;
      ctx.strokeStyle = '#3B4046'; ctx.lineWidth = Math.max(1.5, 2.4 * s); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(p.x - 2.1 * s, p.y - legH); ctx.lineTo(p.x - 2.1 * s + sw, p.y - 1); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(p.x + 2.1 * s, p.y - legH); ctx.lineTo(p.x + 2.1 * s - sw, p.y - 1); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(p.x, p.y - (walking ? 8 * s : 2)); ctx.lineTo(p.x, topY + baseR * .8);
    ctx.strokeStyle = 'rgba(40,30,20,.28)'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.beginPath(); ctx.arc(p.x, topY, baseR + 2.6, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFDF8'; ctx.shadowColor = 'rgba(50,30,10,.26)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 4; ctx.fill();
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    ctx.beginPath(); ctx.arc(p.x, topY, baseR + 2.6, 0, Math.PI * 2);
    ctx.strokeStyle = st.color; ctx.lineWidth = hover === st.id ? 3 : 2; ctx.stroke();
    var img = PORTRAIT_IMGS[st.photo];
    ctx.save(); ctx.beginPath(); ctx.arc(p.x, topY, baseR, 0, Math.PI * 2); ctx.clip();
    ctx.translate(p.x, topY); ctx.rotate(walking ? step * 0.045 * (ag.face || 1) : 0);
    if (img && img.complete && img.naturalWidth) {
      var sc = Math.max((baseR * 2) / img.naturalWidth, (baseR * 2) / img.naturalHeight) * 1.16;
      var dw = img.naturalWidth * sc, dh = img.naturalHeight * sc;
      ctx.drawImage(img, -dw / 2, -dh / 2 - dh * 0.02, dw, dh);
    } else { ctx.fillStyle = '#EADFCB'; ctx.fillRect(-baseR, -baseR, baseR * 2, baseR * 2); }
    ctx.restore();
    ctx.beginPath(); ctx.arc(p.x + baseR * .72, topY + baseR * .66, Math.max(4, baseR * .2), 0, Math.PI * 2);
    ctx.fillStyle = st.color; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.stroke();
    if (ag.social && vipSocial.coffee && vipSocial.partner === st.id && vipSocial.phase === 'chat') {
      drawCoffeeCup(p.x + baseR * 1.02, topY + baseR * .58, s, vipSocial.sip);
    } else if (ag.cup) {
      drawCoffeeCup(p.x + baseR * 1.02, topY + baseR * .56, s, ag.sip || 0);
    }
    var fs = Math.max(9, Math.min(12.5, 11 * s / .55));
    ctx.font = '900 ' + fs.toFixed(1) + 'px ' + FONT;
    var txt = st.tagName || st.name;
    var tw = ctx.measureText(txt).width;
    var padX = 7, th = fs + 8;
    var tagY = topY + baseR + 6;
    ctx.beginPath();
    roundRect(p.x - tw / 2 - padX, tagY, tw + padX * 2, th, th / 2);
    ctx.fillStyle = hover === st.id ? st.color : 'rgba(255,253,248,.94)';
    ctx.fill();
    ctx.strokeStyle = hover === st.id ? st.color : 'rgba(120,90,55,.16)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = hover === st.id ? '#FFF8EA' : '#3D2E20';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(txt, p.x, tagY + th / 2 + .5);
  }
  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  function drawUser() {
    var g = pinGeom(userPos.x, userPos.y);
    var p = g.p, s = g.s;
    var baseR = Math.max(15.5, g.r + 1.5);
    var walking = !!(userPos.moving && userPos.path && userPos.path.length);
    var step = walking ? Math.sin(userPos.bob) : 0;
    var bobY = walking ? Math.abs(step) * 2.6 * s : Math.sin(userPos.bob * 0.45) * 0.9 * s;
    var topY = g.topY - bobY;
    var hot = hover === 'user';
    ctx.save(); ctx.globalAlpha = .18;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, baseR * .6, baseR * .28, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#2B1B0E'; ctx.filter = 'blur(2.5px)'; ctx.fill(); ctx.filter = 'none'; ctx.restore();
    if (walking) {
      var legH = 9 * s, sw = step * 3.2 * s;
      ctx.strokeStyle = '#2E3440'; ctx.lineWidth = Math.max(1.5, 2.4 * s); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(p.x - 2.2 * s, p.y - legH); ctx.lineTo(p.x - 2.2 * s + sw, p.y - 1); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(p.x + 2.2 * s, p.y - legH); ctx.lineTo(p.x + 2.2 * s - sw, p.y - 1); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(p.x, p.y - (walking ? 8 * s : 2)); ctx.lineTo(p.x, topY + baseR * .82);
    ctx.strokeStyle = 'rgba(150,100,40,.42)'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(p.x, p.y, baseR * 1.12, 4.2 * s + 1.4, 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(222,138,43,.85)'; ctx.lineWidth = 1.7; ctx.stroke();
    var halo = ctx.createRadialGradient(p.x, topY, baseR * .7, p.x, topY, baseR + 13);
    halo.addColorStop(0, 'rgba(255,205,120,.32)'); halo.addColorStop(1, 'rgba(255,205,120,0)');
    ctx.beginPath(); ctx.arc(p.x, topY, baseR + 13, 0, Math.PI * 2); ctx.fillStyle = halo; ctx.fill();
    ctx.beginPath(); ctx.arc(p.x, topY, baseR + 3.2, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFDF8'; ctx.shadowColor = 'rgba(90,55,10,.32)'; ctx.shadowBlur = 13; ctx.shadowOffsetY = 4; ctx.fill();
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    var rg = ctx.createLinearGradient(p.x - baseR, topY - baseR, p.x + baseR, topY + baseR);
    rg.addColorStop(0, '#FFE1A8'); rg.addColorStop(.45, '#E9AE55'); rg.addColorStop(1, '#B57A22');
    ctx.beginPath(); ctx.arc(p.x, topY, baseR + 3.2, 0, Math.PI * 2);
    ctx.strokeStyle = rg; ctx.lineWidth = hot ? 4 : 3; ctx.stroke();
    var img = PORTRAIT_IMGS.vip;
    ctx.save(); ctx.beginPath(); ctx.arc(p.x, topY, baseR, 0, Math.PI * 2); ctx.clip();
    if (img && img.complete && img.naturalWidth) {
      var sc = Math.max((baseR * 2) / img.naturalWidth, (baseR * 2) / img.naturalHeight) * 1.1;
      var dw = img.naturalWidth * sc, dh = img.naturalHeight * sc;
      ctx.drawImage(img, p.x - dw / 2, topY - dh / 2 - dh * 0.012, dw, dh);
    } else { ctx.fillStyle = '#EADFCB'; ctx.fillRect(p.x - baseR, topY - baseR, baseR * 2, baseR * 2); }
    ctx.restore();
    var bx = p.x + baseR * .70, by = topY - baseR * .76;
    ctx.beginPath(); ctx.arc(bx, by, Math.max(6.5, baseR * .40), 0, Math.PI * 2);
    ctx.fillStyle = '#FFF6E2'; ctx.fill();
    ctx.strokeStyle = '#D79A3E'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.font = '900 ' + Math.max(7.5, baseR * .46).toFixed(1) + 'px ' + FONT;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('👑', bx, by + .5);
    if (vipSocial.coffee && vipSocial.phase === 'chat') {
      drawCoffeeCup(p.x + baseR * 1.05, topY + baseR * .55, s, vipSocial.sip);
    }
    var fs = Math.max(9, Math.min(12.5, 11.4 * s / .55));
    ctx.font = '900 ' + fs.toFixed(1) + 'px ' + FONT;
    var txt = '이투니 대표';
    var tw = ctx.measureText(txt).width;
    var padX = 9, th = fs + 9;
    var tagY = topY + baseR + 7;
    ctx.beginPath(); roundRect(p.x - tw / 2 - padX, tagY, tw + padX * 2, th, th / 2);
    ctx.fillStyle = hot ? '#2C2013' : 'rgba(38,28,16,.92)'; ctx.fill();
    ctx.strokeStyle = 'rgba(242,180,92,.9)'; ctx.lineWidth = 1.3; ctx.stroke();
    ctx.fillStyle = '#FFD79B'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(txt, p.x, tagY + th / 2 + .5);
  }

  /* ---------- bubbles ---------- */
  function wrapBubble(text, maxW, font) {
    ctx.font = font;
    var words = String(text).split(/\s+/), rows = [], cur = '';
    for (var i = 0; i < words.length; i++) {
      var cand = cur ? cur + ' ' + words[i] : words[i];
      if (ctx.measureText(cand).width > maxW && cur) {
        rows.push(cur);
        cur = words[i];
        if (rows.length === 2) {
          var rest = words.slice(i).join(' ');
          while (rest.length > 1 && ctx.measureText(rest + '…').width > maxW) rest = rest.slice(0, -1);
          rows.push(rest.replace(/[\s,·]$/, '') + '…');
          return rows;
        }
      } else cur = cand;
    }
    if (cur) rows.push(cur);
    return rows;
  }

  function drawBubbles() {
    BUBBLE_BOXES = [];
    var soft = [], hard = [];
    LABEL_BOXES.forEach(function (b) { soft.push({ x: b.x - 2, y: b.y - 2, w: b.w + 4, h: b.h + 8 }); });
    var pins = [];
    STAFF.forEach(function (st) {
      var a = AGENT[st.id]; if (!a) return;
      var fb = pinBoxAt(a.x, a.y, 8), cb = pinCoreAt(a.x, a.y);
      pins.push({ id: st.id, b: fb, c: cb });
    });
    var userPin = pinBoxAt(userPos.x, userPos.y, 8);
    var userCore = pinCoreAt(userPos.x, userPos.y);
    hudRects().forEach(function (r) { hard.push({ x: r.x, y: r.y, w: r.w, h: r.h, pen: 3400 }); });

    var list = [];
    TALK.active.forEach(function (t) {
      if (t.phase !== 'talk' || !t.speaker) return;
      var a = AGENT[t.speaker];
      if (a && a.say && a.sayT > 0) list.push({ a: a, text: a.say, who: staffName(t.speaker), color: staffColor(t.speaker), pri: 2 });
    });
    Object.keys(AGENT).forEach(function (id) {
      var a = AGENT[id];
      if (a.group || !a.say || a.sayT <= 0) return;
      list.push({ a: a, text: a.say, who: staffName(id), color: staffColor(id), pri: 1 });
    });
    if (userSay.t > 0 && userSay.text) {
      list.push({
        a: { id: 'vip', x: userPos.x, y: userPos.y, say: userSay.text, sayT: userSay.t, sayDur: userSay.dur },
        text: userSay.text, who: '이투니 대표', color: '#B0791F', pri: 3, self: 'vip'
      });
    }
    list.sort(function (p, q) { return q.pri - p.pri; });
    var cap = isMobile ? 2 : 4;
    if (list.length > cap) list = list.slice(0, cap);
    list.forEach(function (it) {
      var hb = [];
      pins.forEach(function (pb) {
        if (pb.id === it.a.id) return;
        hb.push({ x: pb.b.x, y: pb.b.y, w: pb.b.w, h: pb.b.h, pen: 900 });
        hb.push({ x: pb.c.x, y: pb.c.y, w: pb.c.w, h: pb.c.h, pen: 3200 });
      });
      var selfB = pinBoxAt(it.a.x, it.a.y, 8), selfC = pinCoreAt(it.a.x, it.a.y);
      hb.push({ x: selfB.x, y: selfB.y, w: selfB.w, h: selfB.h, pen: 700 });
      hb.push({ x: selfC.x, y: selfC.y, w: selfC.w, h: selfC.h, pen: 3200 });
      var hardBoxes = hard.concat(hb);
      if (it.self !== 'vip') {
        hardBoxes.push({ x: userPin.x, y: userPin.y, w: userPin.w, h: userPin.h, pen: 900 });
        hardBoxes.push({ x: userCore.x, y: userCore.y, w: userCore.w, h: userCore.h, pen: 3200 });
      }
      drawOneBubble(it, hardBoxes, soft);
    });
  }

  function drawOneBubble(item, hard, soft) {
    var a = item.a, s = cam.s;
    var g = pinGeom(a.x, a.y);
    var p = g.p, baseR = g.r;
    var pinTop = g.topY - baseR;
    if (p.x < -40 || p.x > W + 40 || p.y < -30 || p.y > H + 40) return;
    var maxW = isMobile ? Math.min(164, W * 0.58) : Math.min(236, W * 0.40);
    var fs = Math.max(10.4, Math.min(12.4, 11.4 * s / 0.55));
    var font = '800 ' + fs.toFixed(1) + 'px ' + FONT;
    var rows = wrapBubble(item.text, maxW, font);
    var lh = fs * 1.44;
    var nameFs = Math.max(8.6, fs * 0.8);
    ctx.font = font;
    var tw = 0;
    rows.forEach(function (r) { tw = Math.max(tw, ctx.measureText(r).width); });
    ctx.font = '900 ' + nameFs.toFixed(1) + 'px ' + FONT;
    tw = Math.max(tw, ctx.measureText(item.who).width + 6);
    var padX = 11, padT = 7, padB = 9, gapN = 4;
    var w = Math.min(maxW + padX * 2, tw + padX * 2);
    var h = padT + nameFs + gapN + rows.length * lh + padB;
    var alpha = Math.max(0, Math.min(1, Math.min((a.sayDur - a.sayT) * 4, a.sayT * 2.6)));
    if (alpha <= 0.02) return;

    var gap = 11, above = pinTop - h - gap;
    var cands = [];
    for (var lv0 = 0; lv0 < (isMobile ? 5 : 3); lv0++) {
      [-0.62, -0.32, 0, 0.32, 0.62].forEach(function (kx) {
        cands.push({ x: p.x + kx * w - w / 2, y: above - lv0 * (h + 8) });
      });
    }
    [-1, 1].forEach(function (side) {
      for (var lv1 = 0; lv1 < 3; lv1++) {
        cands.push({ x: p.x + side * (baseR + 12) + (side < 0 ? -w : 0), y: pinTop - h * 0.62 - lv1 * (h + 8) });
      }
    });
    [1, 2, 3, 4, 5, 6, 7, 8].forEach(function (lv) {
      var yy = above - lv * (h + 9);
      [-1.15, -0.72, -0.3, 0.3, 0.72, 1.15].forEach(function (kx) { cands.push({ x: p.x + kx * w - w / 2, y: yy }); });
    });
    cands.push({ x: p.x - w / 2, y: p.y - h - 18 });
    cands.push({ x: p.x - w / 2, y: p.y + 16 });

    var best = null, bestSc = 1e9, bestFree = null, bestFreeSc = 1e9, bestClean = null, bestCleanSc = 1e9;
    for (var ci = 0; ci < cands.length; ci++) {
      var rect = {
        x: Math.max(6, Math.min(W - w - 6, cands[ci].x)),
        y: Math.max(6, Math.min(H - h - 6, cands[ci].y)),
        w: w, h: h
      };
      var sc = Math.abs((rect.x + w / 2) - p.x) * 0.12 + Math.abs((rect.y + h) - (pinTop - gap)) * 0.85;
      var faceHit = false, labelHit = false, bubbleHit = false;
      for (var i2 = 0; i2 < hard.length; i2++) {
        var oa = overlapArea(rect, hard[i2]);
        if (oa) { var pen = hard[i2].pen || 1700; sc += pen + oa * 1.1; if (pen >= 3000) faceHit = true; }
      }
      for (var j2 = 0; j2 < soft.length; j2++) { var sa = overlapArea(rect, soft[j2]); if (sa) { sc += 900 + sa * 0.6; labelHit = true; } }
      for (var m2 = 0; m2 < BUBBLE_BOXES.length; m2++) { var ba = overlapArea(rect, BUBBLE_BOXES[m2]); if (ba) { sc += 1300 + ba * 0.9; bubbleHit = true; } }
      if (cands[ci].y < 6) sc += 400;
      if (sc < bestSc) { bestSc = sc; best = rect; }
      if (!faceHit && !labelHit && !bubbleHit && sc < bestCleanSc) { bestCleanSc = sc; bestClean = rect; }
      if (!faceHit && !bubbleHit && sc < bestFreeSc) { bestFreeSc = sc; bestFree = rect; }
    }
    if (bestFree) { best = bestFree; bestSc = bestFreeSc; }
    if (bestClean) { best = bestClean; bestSc = bestCleanSc; }
    if (!best) return;
    var selfB = pinBoxAt(a.x, a.y);
    if (overlapArea(best, selfB)) {
      best = { x: Math.max(6, Math.min(Math.max(6, W - w - 6), p.x - w / 2)),
        y: Math.max(6, selfB.y - h - 4), w: w, h: h };
    }
    var placed = best;
    BUBBLE_LAST[a.id] = { x: placed.x, y: placed.y, text: item.text };

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.shadowColor = 'rgba(50,32,14,.20)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 5;
    ctx.beginPath(); roundRect(placed.x, placed.y, placed.w, placed.h, 12);
    ctx.fillStyle = 'rgba(255,253,248,.97)'; ctx.fill();
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    ctx.globalAlpha = alpha * .75;
    ctx.strokeStyle = item.color; ctx.lineWidth = 1.3; ctx.stroke();
    ctx.globalAlpha = alpha;
    var tx = Math.max(placed.x + 14, Math.min(placed.x + placed.w - 14, p.x));
    var bottom = placed.y + placed.h;
    var gapY = pinTop - bottom;
    if (gapY >= 1 && gapY <= 30) {
      ctx.beginPath();
      ctx.moveTo(tx - 5, bottom - 1);
      ctx.lineTo(tx + 5, bottom - 1);
      ctx.lineTo(tx, bottom + 7);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,253,248,.97)'; ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(tx, bottom + 3);
      ctx.lineTo(p.x, pinTop - 1);
      ctx.strokeStyle = 'rgba(120,90,55,.4)'; ctx.lineWidth = 1.2; ctx.setLineDash([3.5, 3.5]); ctx.stroke(); ctx.setLineDash([]);
      ctx.beginPath(); ctx.arc(p.x, pinTop - 1, 1.9, 0, Math.PI * 2); ctx.fillStyle = 'rgba(120,90,55,.5)'; ctx.fill();
    }
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.font = '900 ' + nameFs.toFixed(1) + 'px ' + FONT;
    ctx.fillStyle = item.color;
    ctx.fillText(item.who, placed.x + padX, placed.y + padT);
    ctx.font = font; ctx.fillStyle = '#33281C';
    for (var r = 0; r < rows.length; r++) ctx.fillText(rows[r], placed.x + padX, placed.y + padT + nameFs + gapN + r * lh);
    ctx.restore();
    BUBBLE_BOXES.push({ x: placed.x, y: placed.y, w: placed.w, h: placed.h, id: a.id, text: item.text });
  }

  function staffPinBox(a) { return pinBoxAt(a.x, a.y, 2); }
  function rectsHit(a, b) { return !(a.x + a.w < b.x || a.x > b.x + b.w || a.y + a.h < b.y || a.y > b.y + b.h); }

  function drawLabels() {
    var boxes = [];
    LABELS.forEach(function (l) {
      var p = P(l.x, l.y, l.z);
      var fs = isMobile ? Math.max(8.4, Math.min(10.2, 9 * cam.s / .8)) : Math.max(9.8, Math.min(13, 11.6 * cam.s / .55));
      var active = hover === l.id;
      ctx.font = '900 ' + fs.toFixed(1) + 'px ' + FONT;
      var w = ctx.measureText(l.text).width + 22;
      var h = fs + 14;
      var TAIL = 6;
      var box = { x: p.x - w / 2, y: p.y - TAIL - h, w: w, h: h };
      if (box.x < 0 || box.x + box.w > W || box.y < 0 || box.y + box.h + TAIL > H) return;
      if (isMobile) {
        var squashed = false;
        for (var q = 0; q < boxes.length && !squashed; q++) {
          var oa = overlapArea(box, boxes[q]);
          if (oa > Math.min(box.w * box.h, boxes[q].w * boxes[q].h) * 0.3) squashed = true;
        }
        if (squashed) return;
      }
      boxes.push({ x: box.x, y: box.y, w: box.w, h: box.h, id: l.id, ax: l.x, ay: l.y, az: l.z, px: p.x, py: p.y });
      ctx.save();
      ctx.shadowColor = 'rgba(50,32,14,.16)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
      ctx.beginPath(); roundRect(box.x, box.y, box.w, box.h, box.h / 2);
      ctx.fillStyle = active ? 'rgba(36,32,28,.94)' : 'rgba(255,253,248,.93)';
      ctx.fill(); ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      ctx.strokeStyle = active ? 'rgba(255,215,155,.8)' : 'rgba(120,90,55,.18)'; ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = active ? '#FFE3B0' : '#3A2C1E';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '900 ' + fs.toFixed(1) + 'px ' + FONT;
      ctx.fillText(l.text, p.x, box.y + box.h / 2 + .5);
      ctx.beginPath();
      ctx.moveTo(p.x - 4, box.y + box.h - 1);
      ctx.lineTo(p.x + 4, box.y + box.h - 1);
      ctx.lineTo(p.x, box.y + box.h + TAIL);
      ctx.closePath();
      ctx.fillStyle = active ? 'rgba(36,32,28,.94)' : 'rgba(255,253,248,.93)';
      ctx.fill();
      ctx.restore();
    });
    LABEL_BOXES = boxes;
  }
  var LABEL_BOXES = [];

  /* ---------- hotspots ---------- */
  var HOT = [];
  function rebuildHotspots() {
    HOT = [];
    ROOMS.forEach(function (r) {
      var p = P(r.x + r.w / 2, r.y + r.d / 2, 0.2);
      HOT.push({ type: 'room', id: r.id, x: p.x, y: p.y, r: Math.max(26, 60 * cam.s) });
    });
    STAFF.forEach(function (st) {
      var a = AGENT[st.id]; if (!a) return;
      var p = P(a.x, a.y, 0);
      var baseR = Math.min(22, Math.max(13, 28 * cam.s));
      HOT.push({ type: 'staff', id: st.id, x: p.x, y: p.y - 2.3 * ZH * cam.s - baseR * 0.4, r: baseR + 7 });
    });
    LABELS.forEach(function (l) {
      var p = P(l.x, l.y, l.z);
      HOT.push({ type: 'label', id: l.id, x: p.x, y: p.y, r: 30 });
    });
    var ug = pinGeom(userPos.x, userPos.y);
    HOT.push({ type: 'user', id: 'user', x: ug.p.x, y: ug.topY, r: ug.r + 9 });
  }

  /* ---------- A* ---------- */
  var GS = 0.5, GW = Math.ceil(FLOOR.w / GS), GD = Math.ceil(FLOOR.d / GS);
  var grid = null;
  function buildGrid() {
    grid = new Uint8Array(GW * GD);
    for (var i = 0; i < grid.length; i++) grid[i] = 1;
    function block(x0, y0, x1, y1) {
      for (var gx = Math.floor(x0 / GS); gx <= Math.floor((x1 - 0.001) / GS); gx++) {
        for (var gy = Math.floor(y0 / GS); gy <= Math.floor((y1 - 0.001) / GS); gy++) {
          if (gx >= 0 && gy >= 0 && gx < GW && gy < GD) grid[gy * GW + gx] = 0;
        }
      }
    }
    function blockCircle(cx, cy, r) {
      for (var gx = 0; gx < GW; gx++) for (var gy = 0; gy < GD; gy++) {
        var wx = gx * GS + GS / 2, wy = gy * GS + GS / 2;
        if ((wx - cx) * (wx - cx) + (wy - cy) * (wy - cy) < r * r) grid[gy * GW + gx] = 0;
      }
    }
    block(-1, -1, FLOOR.w + 1, 0.5); block(-1, FLOOR.d - 0.15, FLOOR.w + 1, FLOOR.d + 1);
    block(-1, -1, 0.5, FLOOR.d + 1); block(FLOOR.w - 0.15, -1, FLOOR.w + 1, FLOOR.d + 1);
    WALLS.forEach(function (wl) {
      if (wl.ax === wl.bx) {
        block(wl.ax - 0.12, wl.ay, wl.ax + 0.12, wl.g[0]);
        block(wl.ax - 0.12, wl.g[1], wl.ax + 0.12, wl.by);
      } else {
        block(wl.ax, wl.ay - 0.12, wl.g[0], wl.ay + 0.12);
        block(wl.g[1], wl.ay - 0.12, wl.bx, wl.ay + 0.12);
      }
    });
    /* 👑 대표실 */
    block(3.3, 2.15, 6.7, 3.45);      /* desk */
    block(1.15, 0.95, 3.05, 1.6);     /* credenza */
    block(1.4, 5.55, 3.7, 6.55);      /* sofa */
    block(2.0, 4.65, 3.1, 5.3);       /* coffee table */
    block(6.7, 5.1, 8.5, 6.9);        /* meeting table */
    /* 📈 주식 본부 */
    block(2.0, 18.15, 4.4, 18.72);    /* credenza */
    block(2.2, 20.35, 8.8, 21.65);    /* war table */
    block(9.25, 19.15, 10.0, 21.25);  /* shelf */
    /* 💰 ETF 본부 */
    block(24.85, 1.35, 26.05, 2.45);  /* tier display */
    block(26.2, 2.95, 31.2, 4.25);    /* consultation table */
    block(32.15, 2.15, 32.95, 4.45);  /* cabinet */
    /* 🏢 부동산 본부 */
    block(23.85, 19.15, 24.65, 21.25);/* shelf */
    block(25.2, 20.35, 31.4, 21.65);  /* war table */
    block(31.85, 18.55, 32.85, 19.65);/* cabinet */
    /* 🏦 채권·외환 데스크 */
    block(25.6, 11.0, 31.4, 12.2);    /* war table */
    block(31.6, 15.4, 32.5, 17.0);    /* cabinet */
    /* 🪙 원자재 본부 */
    block(1.45, 9.9, 3.15, 11.0);     /* 금고 */
    block(2.5, 11.55, 8.7, 12.85);    /* war table */
    block(8.3, 9.55, 10.0, 11.55);    /* 배럴·코일 진열 */
    block(1.7, 15.85, 4.1, 16.9);     /* 소파 */
    block(7.85, 14.85, 9.4, 16.4);    /* 라운드 테이블 */
    /* 🌿 트레이딩 플로어 */
    blockCircle(17.2, 12.4, 1.28);
    block(19.8, 8.85, 22.6, 9.85);    /* floor bar */
    block(11.85, 13.35, 14.55, 16.45);/* desk bank */
    block(15.15, 8.8, 16.45, 10.0);   /* round table */
    block(20.85, 13.05, 21.95, 14.15);/* round table */
    block(11.8, 8.95, 13.6, 9.95);    /* sofa */
    /* 🏛 엔트런스 · WAR ROOM */
    block(19.35, 1.45, 21.95, 2.45);  /* reception */
    block(12.05, 0.95, 14.55, 1.95);  /* entrance table */
    block(13.3, 2.45, 20.7, 2.68);    /* war room north wall */
    block(13.3, 2.45, 13.52, 6.95);   /* war room west wall */
    block(20.48, 2.45, 20.7, 6.95);   /* war room east wall */
    block(13.3, 6.75, 16.35, 6.98);   /* war room south wall (west of door) */
    block(18.75, 6.75, 20.7, 6.98);   /* war room south wall (east of door) */
    block(14.85, 4.0, 19.15, 5.4);    /* war room table */
    /* ☕ 라운지 */
    block(12.4, 19.35, 17.2, 20.25);  /* 바 카운터 */
    block(18.65, 20.95, 21.6, 22.15); /* 동쪽 소파 */
    block(19.4, 22.2, 20.85, 22.95);  /* 티테이블 */
    block(12.0, 22.35, 14.5, 23.45);  /* 서쪽 소파 */
    block(21.25, 19.35, 21.98, 21.4); /* 책장 */
  }

  function toCell(x, y) {
    return { gx: Math.max(0, Math.min(GW - 1, Math.floor(x / GS))), gy: Math.max(0, Math.min(GD - 1, Math.floor(y / GS))) };
  }
  function walkable(gx, gy) { return gx >= 0 && gy >= 0 && gx < GW && gy < GD && grid[gy * GW + gx] === 1; }
  function findPath(sx, sy, tx, ty) {
    var s = toCell(sx, sy), t = toCell(tx, ty);
    if (!walkable(t.gx, t.gy)) {
      var best = null, bd = 1e9;
      for (var dx = -8; dx <= 8; dx++) for (var dy = -8; dy <= 8; dy++) {
        if (!walkable(t.gx + dx, t.gy + dy)) continue;
        var d = dx * dx + dy * dy;
        if (d < bd) { bd = d; best = { gx: t.gx + dx, gy: t.gy + dy }; }
      }
      if (!best) return null; t = best;
    }
    var N = GW * GD, open = [s.gy * GW + s.gx], came = new Int32Array(N).fill(-1), gs = new Float32Array(N).fill(1e9), f = new Float32Array(N).fill(1e9), closed = new Uint8Array(N);
    var start = s.gy * GW + s.gx, goal = t.gy * GW + t.gx;
    gs[start] = 0; f[start] = Math.hypot(s.gx - t.gx, s.gy - t.gy);
    var guard = 0;
    while (open.length && guard++ < 12000) {
      var bi = 0, bf = f[open[0]];
      for (var i = 1; i < open.length; i++) { if (f[open[i]] < bf) { bf = f[open[i]]; bi = i; } }
      var cur = open.splice(bi, 1)[0];
      if (cur === goal) break;
      if (closed[cur]) continue; closed[cur] = 1;
      var cx = cur % GW, cy = (cur - cx) / GW;
      for (var ox = -1; ox <= 1; ox++) for (var oy = -1; oy <= 1; oy++) {
        if (!ox && !oy) continue;
        var nx = cx + ox, ny = cy + oy;
        if (!walkable(nx, ny)) continue;
        if (ox && oy && (!walkable(cx + ox, cy) || !walkable(cx, cy + oy))) continue;
        var ni = ny * GW + nx;
        var cost = gs[cur] + (ox && oy ? 1.414 : 1);
        if (cost < gs[ni]) { gs[ni] = cost; f[ni] = cost + Math.hypot(nx - t.gx, ny - t.gy); came[ni] = cur; if (open.indexOf(ni) < 0) open.push(ni); }
      }
    }
    if (came[goal] === -1 && goal !== start) return null;
    var path = [], c = goal;
    while (c !== -1) { path.push({ x: (c % GW) * GS + GS / 2, y: Math.floor(c / GW) * GS + GS / 2 }); if (c === start) break; c = came[c]; }
    path.reverse();
    if (path.length) path.push({ x: tx, y: ty });
    return path;
  }

  function walkTo(x, y, cb) {
    var path = findPath(userPos.x, userPos.y, x, y);
    if (!path || !path.length) { if (cb) cb(false); return false; }
    userPos.path = path; userPos.moving = true; userPos.cb = cb || null;
    return true;
  }

  /* ---------- camera ---------- */
  function computeFit() {
    cam.fx = FLOOR.w / 2; cam.fy = FLOOR.d / 2;
    function raw(x, y, z) { return { x: ((x - cam.fx) - (y - cam.fy)) * TW, y: ((x - cam.fx) + (y - cam.fy)) * TH - (z || 0) * ZH }; }
    var minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    [[0, 0, 0], [FLOOR.w, 0, 0], [0, FLOOR.d, 0], [FLOOR.w, FLOOR.d, 0],
     [0, 0, 6.6], [FLOOR.w, 0, 6.6], [0, FLOOR.d, 6.6], [FLOOR.w, FLOOR.d, 3.8]].forEach(function (p) {
      var r = raw(p[0], p[1], p[2]);
      minX = Math.min(minX, r.x); maxX = Math.max(maxX, r.x); minY = Math.min(minY, r.y); maxY = Math.max(maxY, r.y);
    });
    var bw = Math.max(1, maxX - minX), bh = Math.max(1, maxY - minY);
    var padX = isMobile ? 8 : 26, padTop = isMobile ? 4 : 26, padBot = isMobile ? 150 : 34;
    cam.fit = Math.min((W - padX * 2) / bw, (H - padTop - padBot) / bh);
    cam.bcX = -(minX + maxX) / 2; cam.bcY = -(minY + maxY) / 2;
    cam.padShiftY = (padTop - padBot) / 2;
  }
  function applyCam() {
    cam.s = cam.fit * cam.zoom;
    cam.ox = W / 2 + cam.bcX * cam.s + cam.panX;
    cam.oy = (H + (cam.padShiftY || 0) * 2) / 2 + cam.bcY * cam.s + cam.panY;
  }

  function resize() {
    var r = stage.getBoundingClientRect();
    W = Math.max(100, r.width); H = Math.max(100, r.height);
    cvs.width = Math.round(W * DPR); cvs.height = Math.round(H * DPR);
    cvs.style.width = W + 'px'; cvs.style.height = H + 'px';
    SC.width = Math.round(W * DPR); SC.height = Math.round(H * DPR);
    isMobile = window.matchMedia('(max-width: 900px)').matches;
    cam.zoom = isMobile ? 1.95 : 1;
    cam.panX = 0; cam.panY = 0;
    computeFit(); applyCam();
    sceneDirty = true;
    rebuildHotspots();
    measureHud();
  }

  /* ---------- main loop ---------- */
  var last = 0, hoverFromPointer = null;
  function loop(ts) {
    var dt = Math.min(0.05, (ts - last) / 1000 || 0.016); last = ts;
    TVE._frames = (TVE._frames || 0) + 1;
    TVE._dt = dt;
    try { frame(dt); } catch (e) {
      TVE._err = (e && e.message) + ' @ ' + (e && e.stack ? String(e.stack).split('\n')[1] : '');
      if (window.console && console.error) console.error('[office]', e);
    }
    requestAnimationFrame(loop);
  }
  function frame(dt) {
    updateUser(dt);
    updateVipSocial(dt);
    updateVipStroll(dt);
    updateStaff(dt);
    hudTick += dt;
    if (hudTick > 0.7) { hudTick = 0; measureHud(); }
    if (sceneStale()) { drawScene(); TVE._sceneRenders = (TVE._sceneRenders || 0) + 1; }
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(SC, 0, 0, W, H);
    drawTicker(dt);
    drawLabels();
    drawRobo();
    STAFF.slice().sort(function (a, b) {
      var pa = staffPos(a.id) || [0, 0], pb = staffPos(b.id) || [0, 0];
      return (pa[0] + pa[1]) - (pb[0] + pb[1]);
    }).forEach(function (st) { drawStaffPin(st); });
    drawUser();
    drawBubbles();
  }

  function updateUser(dt) {
    if (!userPos.moving || !userPos.path.length) return;
    var tgt = userPos.path[0];
    var dx = tgt.x - userPos.x, dy = tgt.y - userPos.y;
    var d = Math.hypot(dx, dy);
    var sp = 3.6 * dt;
    userPos.bob += dt * 11;
    if (d <= sp) {
      userPos.x = tgt.x; userPos.y = tgt.y; userPos.path.shift();
      if (!userPos.path.length) {
        userPos.moving = false;
        if (userPos.cb) { var cb = userPos.cb; userPos.cb = null; cb(true); }
      }
    } else {
      userPos.x += dx / d * sp; userPos.y += dy / d * sp;
    }
    rebuildHotspots();
  }

  /* ---------- input ---------- */
  var drag = { on: false, x: 0, y: 0, panX: 0, panY: 0, moved: 0 };
  cvs.addEventListener('pointerdown', function (e) {
    drag.on = true; drag.x = e.clientX; drag.y = e.clientY; drag.panX = cam.panX; drag.panY = cam.panY; drag.moved = 0;
    cvs.setPointerCapture(e.pointerId);
  });
  cvs.addEventListener('pointermove', function (e) {
    var r = cvs.getBoundingClientRect();
    var mx = e.clientX - r.left, my = e.clientY - r.top;
    hoverFromPointer = hitTest(mx, my);
    hover = hoverFromPointer ? hoverFromPointer.id : null;
    cvs.style.cursor = hover ? 'pointer' : 'default';
    if (!drag.on) return;
    var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.moved = Math.max(drag.moved, Math.hypot(dx, dy));
    if (drag.moved > 6) {
      cam.panX = drag.panX + dx; cam.panY = drag.panY + dy;
      applyCam(); rebuildHotspots(); sceneDirty = true;
    }
  });
  cvs.addEventListener('pointerup', function (e) {
    drag.on = false;
    if (drag.moved > 8) return;
    var r = cvs.getBoundingClientRect();
    var hit = hitTest(e.clientX - r.left, e.clientY - r.top);
    if (hit) { activate(hit); return; }
    var p = screenToFloor(e.clientX - r.left, e.clientY - r.top);
    if (p && walkTo(p.x, p.y)) vipHold();
  });
  cvs.addEventListener('wheel', function (e) {
    e.preventDefault();
    var nn = Math.max(0.8, Math.min(3.4, cam.zoom * (e.deltaY > 0 ? 0.92 : 1.08)));
    cam.zoom = nn; applyCam(); rebuildHotspots(); sceneDirty = true;
  }, { passive: false });

  var pinch = null;
  cvs.addEventListener('touchstart', function (e) {
    if (e.touches.length === 2) {
      pinch = { d: Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY), z: cam.zoom };
    }
  }, { passive: true });
  cvs.addEventListener('touchmove', function (e) {
    if (e.touches.length === 2 && pinch) {
      var d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
      cam.zoom = Math.max(0.8, Math.min(3.4, pinch.z * (d / pinch.d)));
      applyCam(); rebuildHotspots(); sceneDirty = true;
    }
  }, { passive: true });
  cvs.addEventListener('touchend', function () { pinch = null; }, { passive: true });

  function hitTest(x, y) {
    var best = null, bd = 1e9;
    for (var i = 0; i < HOT.length; i++) {
      var h = HOT[i];
      var d = Math.hypot(h.x - x, h.y - y);
      if (d < h.r && d < bd) { bd = d; best = h; }
    }
    return best;
  }
  function screenToFloor(x, y) {
    var dx = (x - cam.ox) / (TW * cam.s), dy = (y - cam.oy) / (TH * cam.s);
    var wx = cam.fx + (dx + dy) / 2, wy = cam.fy + (dy - dx) / 2;
    if (wx < 0.5 || wy < 0.5 || wx > FLOOR.w - 0.5 || wy > FLOOR.d - 0.5) return null;
    return { x: wx, y: wy };
  }

  function activate(hit) {
    vipHold();
    if (hit.type === 'room' || hit.type === 'label') {
      var r = roomById(hit.id);
      if (r) {
        walkTo(r.x + r.w / 2, Math.min(r.y + r.d - 0.4, FLOOR.d - 0.6));
        if (window.TVEOPEN && TVEOPEN.room) TVEOPEN.room(hit.id);
      }
    } else if (hit.type === 'staff') {
      var st = staffById(hit.id);
      if (st) {
        var pos = staffPos(st.id);
        if (pos) walkTo(pos[0], pos[1] + 0.9);
        if (window.TVEOPEN && TVEOPEN.staff) TVEOPEN.staff(hit.id);
      }
    } else if (hit.type === 'user') {
      if (window.TVEOPEN && TVEOPEN.ceo) TVEOPEN.ceo();
    }
  }

  function roomById(id) { for (var i = 0; i < ROOMS.length; i++) if (ROOMS[i].id === id) return ROOMS[i]; return null; }
  function staffById(id) { for (var i = 0; i < STAFF.length; i++) if (STAFF[i].id === id) return STAFF[i]; return null; }

  /* ---------- public ---------- */
  var PORTRAIT_IMGS = {};
  function preload() {
    Object.keys(PORTRAITS).forEach(function (k) {
      var im = new Image(); im.src = PORTRAITS[k]; PORTRAIT_IMGS[k] = im;
    });
  }

  TVE.focusRoom = function (id) {
    var r = roomById(id); if (!r) return;
    cam.fx = r.x + r.w / 2; cam.fy = r.y + r.d / 2; cam.zoom = isMobile ? 2.4 : 1.45;
    cam.panX = 0; cam.panY = 0; applyCam(); rebuildHotspots(); sceneDirty = true;
  };
  TVE.resetView = function () {
    cam.fx = FLOOR.w / 2; cam.fy = FLOOR.d / 2; cam.zoom = isMobile ? 1.95 : 1;
    cam.panX = 0; cam.panY = 0; applyCam(); rebuildHotspots(); sceneDirty = true;
  };
  TVE.zoom = function (dir) {
    cam.zoom = Math.max(0.8, Math.min(3.4, cam.zoom * (dir > 0 ? 1.15 : 0.87)));
    applyCam(); rebuildHotspots(); sceneDirty = true;
  };
  TVE.walkTo = walkTo;
  TVE.spotOk = function (x, y) { var c = toCell(x, y); return walkable(c.gx, c.gy); };
  TVE.hotspots = function () { return HOT; };
  TVE.labels = function () { return LABEL_BOXES; };
  TVE.labelDrift = function () {
    return {
      s: cam.s, zoom: cam.zoom, panX: cam.panX, panY: cam.panY, w: W, h: H,
      labels: LABEL_BOXES.map(function (b) {
        var p = P(b.ax, b.ay, b.az);
        var cx = b.x + b.w / 2, tailY = b.y + b.h + 6;
        var r = roomById(b.id);
        var rig = null;
        if (r) {
          var wx = r.x, wy = r.y + r.d;
          var c = P(wx, wy, 0);
          rig = { corner: [wx, wy],
            offX: +(((cx - c.x) / cam.s)).toFixed(4),
            offY: +(((tailY - c.y) / cam.s)).toFixed(4) };
        }
        return { id: b.id, anchor: [b.ax, b.ay, b.az],
          proj: [+p.x.toFixed(3), +p.y.toFixed(3)],
          center: [+cx.toFixed(3), +tailY.toFixed(3)],
          dx: +(cx - p.x).toFixed(4), dy: +(tailY - p.y).toFixed(4), rig: rig };
      })
    };
  };
  TVE.cam = cam;
  TVE.advance = function (sec) {
    var n = Math.max(1, Math.round((sec || 1) / 0.05));
    for (var i = 0; i < n; i++) frame(0.05);
    return { frames: n, social: vipSocial.phase, partner: vipSocial.partner,
      vip: [+userPos.x.toFixed(2), +userPos.y.toFixed(2)], say: userSay.t > 0 ? userSay.text : null };
  };
  TVE.setCam = function (o) {
    o = o || {};
    if (o.panX != null) cam.panX = o.panX;
    if (o.panY != null) cam.panY = o.panY;
    if (o.zoom != null) cam.zoom = Math.max(0.8, Math.min(3.4, o.zoom));
    if (o.fx != null) cam.fx = o.fx;
    if (o.fy != null) cam.fy = o.fy;
    applyCam(); rebuildHotspots(); sceneDirty = true;
  };
  TVE.audit = function () {
    var boxes = LABEL_BOXES.map(function (b) { return { id: b.id, x: b.x, y: b.y, w: b.w, h: b.h }; });
    var staffBoxes = [];
    STAFF.forEach(function (st) {
      var a = AGENT[st.id]; if (!a) return;
      var bb = staffPinBox(a);
      staffBoxes.push({ id: st.id, x: bb.x, y: bb.y, w: bb.w, h: bb.h });
    });
    function hit(a, b) { return !(a.x + a.w < b.x || a.x > b.x + b.w || a.y + a.h < b.y || a.y > b.y + b.h); }
    var pairs = [], cross = [], outside = [];
    for (var i = 0; i < boxes.length; i++) {
      if (boxes[i].x < 0 || boxes[i].y < 0 || boxes[i].x + boxes[i].w > W || boxes[i].y + boxes[i].h > H) outside.push(boxes[i].id);
      for (var j = i + 1; j < boxes.length; j++) if (hit(boxes[i], boxes[j])) pairs.push([boxes[i].id, boxes[j].id]);
      for (var k = 0; k < staffBoxes.length; k++) if (hit(boxes[i], staffBoxes[k])) cross.push([boxes[i].id, staffBoxes[k].id]);
    }
    var ub = pinBoxAt(userPos.x, userPos.y);
    staffBoxes.push({ id: 'user', x: ub.x, y: ub.y, w: ub.w, h: ub.h });
    var bubbleBoxes = BUBBLE_BOXES.map(function (b) { return { id: b.id, x: b.x, y: b.y, w: b.w, h: b.h }; });
    var bubbleOverlap = [], bubbleLabel = [], bubbleStaff = [], bubbleOutside = [];
    for (var bi = 0; bi < bubbleBoxes.length; bi++) {
      var bb = bubbleBoxes[bi];
      if (bb.x < 0 || bb.y < 0 || bb.x + bb.w > W || bb.y + bb.h > H) bubbleOutside.push(bb.id);
      for (var bj = bi + 1; bj < bubbleBoxes.length; bj++) if (hit(bb, bubbleBoxes[bj])) bubbleOverlap.push([bb.id, bubbleBoxes[bj].id]);
      for (var bk = 0; bk < boxes.length; bk++) if (hit(bb, boxes[bk])) bubbleLabel.push([bb.id, boxes[bk].id]);
      for (var bm = 0; bm < staffBoxes.length; bm++) if (hit(bb, staffBoxes[bm])) bubbleStaff.push([bb.id, staffBoxes[bm].id]);
    }
    return { labels: boxes, staff: staffBoxes, bubbles: bubbleBoxes, labelOverlap: pairs, labelStaffOverlap: cross, outside: outside,
      bubbleOverlap: bubbleOverlap, bubbleLabelOverlap: bubbleLabel, bubbleStaffOverlap: bubbleStaff, bubbleOutside: bubbleOutside,
      w: W, h: H, s: cam.s };
  };
  TVE.diag = function () {
    function free(x, y) { var c = toCell(x, y); return walkable(c.gx, c.gy); }
    var spots = [], bad = [];
    TALK_GROUPS.forEach(function (g) {
      g.spots.forEach(function (sp, i) {
        var ok = free(sp[0], sp[1]);
        spots.push({ g: g.id, i: i, x: sp[0], y: sp[1], ok: ok });
        if (!ok) bad.push(g.id + '#' + i);
      });
    });
    SOLO_TRIPS.forEach(function (s) {
      var ok = free(s.spot[0], s.spot[1]);
      spots.push({ solo: s.id, x: s.spot[0], y: s.spot[1], ok: ok });
      if (!ok) bad.push('solo:' + s.id);
    });
    var vipSpots = VIP_STROLL.map(function (s, i) {
      var ok = free(s.spot[0], s.spot[1]);
      if (!ok) bad.push('stroll:' + i);
      return { i: i, place: s.place, x: s.spot[0], y: s.spot[1], ok: ok };
    });
    var meetSpots = VIP_SOCIAL.map(function (m) {
      var v = free(m.vipSpot[0], m.vipSpot[1]), p2 = free(m.staffSpot[0], m.staffSpot[1]);
      var st = AGENT[m.partner];
      if (!v) bad.push('meet:' + m.id + ':vip');
      if (!p2) bad.push('meet:' + m.id + ':staff');
      if (!st) bad.push('meet:' + m.id + ':partner');
      return { id: m.id, partner: m.partner, vipOk: v, staffOk: p2,
        dist: st ? +Math.hypot(st.home[0] - m.staffSpot[0], st.home[1] - m.staffSpot[1]).toFixed(2) : null };
    });
    var loungeSpots = (typeof LOUNGE !== 'undefined' && LOUNGE.spots) ? LOUNGE.spots.map(function (sp) {
      var ok = free(sp.x, sp.y);
      if (!ok) bad.push('lounge:' + sp.id);
      return { id: sp.id, kind: sp.kind, x: sp.x, y: sp.y, ok: ok };
    }) : [];
    var resting = [];
    Object.keys(AGENT).forEach(function (id) {
      var a = AGENT[id];
      if (a && a.rest) resting.push({ id: id, spot: a.restSpot ? a.restSpot.id : null, t: +a.restT.toFixed(1) });
    });
    var homes = Object.keys(AGENT).map(function (id) {
      var a = AGENT[id], ok = free(a.home[0], a.home[1]);
      if (!ok) bad.push('home:' + id);
      return { id: id, x: a.home[0], y: a.home[1], ok: ok };
    });
    var ag = Object.keys(AGENT).map(function (id) {
      var a = AGENT[id];
      return { id: id, x: +a.x.toFixed(2), y: +a.y.toFixed(2), walking: !!a.path.length, group: a.group, solo: a.solo, place: a.place };
    });
    var bubbles = BUBBLE_BOXES.map(function (b) { return { id: b.id, x: b.x, y: b.y, w: b.w, h: b.h, text: b.text }; });
    var bOverlap = [], bLabel = [], bStaff = [];
    function hit(a, b) { return !(a.x + a.w < b.x || a.x > b.x + b.w || a.y + a.h < b.y || a.y > b.y + b.h); }
    for (var i = 0; i < bubbles.length; i++) {
      for (var j = i + 1; j < bubbles.length; j++) if (hit(bubbles[i], bubbles[j])) bOverlap.push([bubbles[i].id, bubbles[j].id]);
      for (var k = 0; k < LABEL_BOXES.length; k++) if (hit(bubbles[i], LABEL_BOXES[k])) bLabel.push([bubbles[i].id, LABEL_BOXES[k].id]);
    }
    var staffBoxes = STAFF.map(function (st) { var a = AGENT[st.id]; return a ? { id: st.id, box: staffPinBox(a) } : null; }).filter(Boolean);
    for (var n = 0; n < bubbles.length; n++) for (var q = 0; q < staffBoxes.length; q++) if (hit(bubbles[n], staffBoxes[q].box)) bStaff.push([bubbles[n].id, staffBoxes[q].id]);
    return {
      badSpots: bad, spots: spots, homes: homes, agents: ag, bubbles: bubbles,
      bubbleOverlap: bOverlap, bubbleLabelOverlap: bLabel, bubbleStaffOverlap: bStaff,
      vip: {
        x: +userPos.x.toFixed(2), y: +userPos.y.toFixed(2),
        moving: !!(userPos.moving && userPos.path.length), place: vipAuto.place,
        say: userSay.t > 0 ? userSay.text : null, spots: vipSpots,
        guide: !!(AGENT['efchair'] && AGENT['efchair'].guide)
      },
      talks: TALK.active.map(function (t) { return { id: t.g.id, phase: t.phase, line: t.line, place: t.g.place }; }),
      meetSpots: meetSpots,
      lounge: { spots: loungeSpots, resting: resting, maxRest: (typeof LOUNGE !== 'undefined' ? LOUNGE.maxRest : 0) },
      social: vipSocial.phase ? {
        phase: vipSocial.phase, meet: vipSocial.cur ? vipSocial.cur.id : null,
        place: vipSocial.cur ? vipSocial.cur.place : null, partner: vipSocial.partner,
        line: vipSocial.line, coffee: !!vipSocial.coffee, sip: +vipSocial.sip.toFixed(2)
      } : null,
      socialLog: TALK_LOG.filter(function (e) { return e.social; }).slice(-4).map(function (e) { return e.place + ' · ' + e.who + ': ' + e.text; }),
      log: TALK_LOG.slice(-6).map(function (e) { return e.place + ' · ' + e.who + ': ' + e.text; }),
      robo: { x: +robo.x.toFixed(2), y: +robo.y.toFixed(2), seg: robo.seg }
    };
  };
  TVE.staffPos = staffPos;
  TVE.lounge = function () {
    var L = (typeof LOUNGE !== 'undefined' && LOUNGE) ? LOUNGE : null;
    if (!L) return null;
    var resting = [], idle = [];
    STAFF.forEach(function (st) {
      var a = AGENT[st.id], r = !!(a && a.rest);
      var row = {
        id: st.id, name: st.name, tag: st.tagName || st.name, color: st.color, photo: st.photo,
        resting: r, cup: !!(a && a.cup), spot: (a && a.restSpot) ? a.restSpot.id : null,
        say: (a && r && a.say && a.sayT > 0) ? a.say : null,
        left: (a && a.rest === 'rest') ? Math.max(0, Math.round(a.restT)) : null
      };
      (r ? resting : idle).push(row);
    });
    return {
      name: L.name, en: L.en, rule: L.rule, hours: L.hours, seats: L.spots.length, maxRest: L.maxRest,
      spots: L.spots.map(function (sp) {
        var who = null;
        STAFF.forEach(function (st) { var a = AGENT[st.id]; if (a && a.restSpot && a.restSpot.id === sp.id) who = st.name; });
        return { id: sp.id, kind: sp.kind, x: sp.x, y: sp.y, who: who };
      }),
      resting: resting, idle: idle,
      vipHere: Math.hypot(userPos.x - 17.0, userPos.y - 22.0) < 4.4
    };
  };
  TVE.sendVipToLounge = function (idx) {
    if (typeof LOUNGE === 'undefined' || !LOUNGE) return false;
    if (vipSocial.phase) endVipSocial(true);
    var sp = LOUNGE.spots[idx == null ? 0 : idx] || LOUNGE.spots[0];
    var line = LOUNGE.vip[Math.floor(Math.random() * LOUNGE.vip.length)];
    var ok = walkTo(sp.x, sp.y, function (good) {
      if (!good) return;
      vipAuto.place = LOUNGE.name;
      vipSay(line, 6.2);
      vipAuto.wait = 6.4;
    });
    vipAuto.cool = Math.max(vipAuto.cool, 9);
    vipAuto.wait = 0;
    return ok;
  };
  TVE.staffStatus = function (id) {
    var a = AGENT[id]; if (!a) return null;
    if (a.group) {
      var g = null, ph = 'walk';
      TALK.active.forEach(function (t) { if (t.g.id === a.group) { g = t.g; ph = t.phase; } });
      var others = g ? g.ids.filter(function (x) { return x !== id; }).map(staffName) : [];
      return { kind: ph === 'talk' ? 'talk' : 'gather', place: g ? g.place : a.place, others: others,
        text: (g ? g.place : a.place) + '에서 ' + others.join(' · ') + (ph === 'talk' ? '와 토의 중' : '에게 가는 중') };
    }
    if (a.social) {
      var mm = vipSocial.cur;
      return { kind: 'social', place: a.place,
        text: (a.place || '오피스') + '에서 이투니 대표님과 ' + (mm && mm.coffee ? '커피·스몰토크' : '스몰토크') + ' 중' };
    }
    if (a.rest) {
      return { kind: 'lounge', place: a.place,
        text: (a.place || LOUNGE.name) + '에서 ' + (a.cup ? '커피 한 잔 들고 ' : '') + '5분 쉬는 중' };
    }
    if (a.solo) return { kind: 'solo', place: a.place, text: (a.place || '오피스') + '에서 확인 작업 중' };
    if (a.guide) return { kind: 'guide', place: a.place || '대표님 옆', text: '대표님께 오늘의 결재 안건 브리핑 중' };
    if (a.path.length) return { kind: 'move', place: a.place, text: '좌석으로 이동 중' };
    return { kind: 'home', text: '홈 좌석에서 분석 중' };
  };
  TVE.talkLog = function () { return TALK_LOG.slice(); };
  TVE.debugTalks = function () {
    return TALK.active.map(function (t) {
      return { id: t.g.id, phase: t.phase, t: +t.t.toFixed(2), dur: +t.dur.toFixed(1), line: t.line, speaker: t.speaker };
    });
  };

  function boot() {
    preload();
    buildProps();
    buildLabels();
    initAgents();
    resize();
    applyCam();
    rebuildHotspots();
    buildGrid();
    measureHud();
    setTimeout(measureHud, 120);
    setTimeout(measureHud, 900);
    requestAnimationFrame(loop);
    window.addEventListener('resize', function () { resize(); sceneDirty = true; });
  }
  TVE.boot = boot;
  TVE.refresh = function () { sceneDirty = true; rebuildHotspots(); };
})();
