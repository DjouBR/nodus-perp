/**
 * public/monitor/coach-chart.js — Tela 3, etapa C: gráfico de FC por atleta.
 *
 * Script independente do coach.html. Acrescenta "Gráfico de FC" ao menu ⋮ do atleta
 * e abre um modal com a curva de FC da sessão. Os dados vêm de
 * GET /api/sessions/[id]/hr-series (session_hr_series, 1 amostra a cada 5 s) e são
 * recarregados a cada 5 s enquanto o modal está aberto.
 *
 * Coluna da direita: um card pequeno para cada variável que a Tela 3 está exibindo
 * para o atleta. Os valores são lidos do próprio card/linha do atleta na Tela 3
 * (elementos [data-v] dentro de [data-aid]) e atualizados a cada 1 s.
 *
 * Usa as classes .modal, .mbox, .mh, .mbd e .btn do coach.html.
 * O eixo X usa o tempo decorrido desde a primeira amostra (evita erro de fuso).
 */
;(function () {
  'use strict'
  var SID = window.__SESSION_ID__
  if (!SID) return

  var ZC = ['#9e9e9e', '#8bc34a', '#00bcd4', '#ffeb3b', '#ff9800', '#f44336']
  var ZL = ['#616161', '#558b2f', '#00838f', '#f9a825', '#ef6c00', '#c62828']
  var $ = function (id) { return document.getElementById(id) }
  var pad = function (n) { return String(n).padStart(2, '0') }
  var mmss = function (sec) { sec = Math.max(0, Math.round(sec)); return pad(Math.floor(sec / 60)) + ':' + pad(sec % 60) }

  var cur = null, timer = null, ptimer = null, pts = [], info = null, range = 0, hv = null, geo = null, lastAid = null

  var st = document.createElement('style')
  st.textContent =
    '#chm{z-index:65}' +
    '#chm .mbd{display:flex;gap:16px;align-items:flex-start}' +
    '.chmain{flex:1;min-width:0}' +
    '.chr{display:flex;gap:6px;margin-bottom:10px}' +
    '.chr button{border:1px solid #d1d5db;background:#f9fafb;border-radius:8px;padding:5px 12px;font-size:12px;font-weight:600;cursor:pointer;font-family:inherit}' +
    '.chr button.on{background:#111827;color:#fff;border-color:#111827}' +
    '.chs{display:flex;gap:18px;flex-wrap:wrap;font-size:13px;margin-bottom:8px;color:#374151}' +
    '.chs b{font-size:15px;color:#111827}' +
    '#chC{display:block;width:100%;border:1px solid #e5e7eb;border-radius:8px;background:#fff}' +
    '.chl{display:flex;gap:12px;flex-wrap:wrap;font-size:11px;margin-top:8px;color:#4b5563}' +
    '.chl i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:4px;vertical-align:-1px}' +
    '.chn{font-size:12px;color:#6b7280;margin-top:6px}' +
    '.chp{width:270px;flex:none;max-height:calc(90vh - 120px);overflow:auto}' +
    '.chph{font-size:13px;font-weight:700;margin-bottom:8px;color:#111827}' +
    '.chph small{display:block;font-weight:500;color:#6b7280;margin-top:2px}' +
    '.chg{display:grid;grid-template-columns:1fr 1fr;gap:8px}' +
    '.chk{border:1px solid #e5e7eb;border-radius:10px;padding:8px 6px;text-align:center;background:#f9fafb;min-width:0}' +
    '.chk i{font-size:16px}' +
    '.chk b{display:block;font-size:20px;font-weight:800;line-height:1.2;font-variant-numeric:tabular-nums;color:#111827}' +
    '.chk small{display:block;font-size:10px;color:#6b7280;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '@media(max-width:900px){#chm .mbd{flex-direction:column}.chp{width:100%;max-height:none}}'
  document.head.appendChild(st)

  var m = document.createElement('div')
  m.id = 'chm'
  m.className = 'modal'
  m.hidden = true
  m.innerHTML =
    "<div class='mbox' style='width:min(1240px,96vw)'>" +
    "<div class='mh'><b id='chT'>Gráfico de FC</b><button class='btn' id='chX'>Fechar</button></div>" +
    "<div class='mbd'>" +
    "<div class='chmain'>" +
    "<div class='chr' id='chR'><button data-r='5'>5 min</button><button data-r='15'>15 min</button><button data-r='30'>30 min</button><button data-r='0' class='on'>Tudo</button></div>" +
    "<div class='chs' id='chS'></div>" +
    "<canvas id='chC' height='320'></canvas>" +
    "<div class='chl'><span><i style='background:#8bc34a'></i>Z1 &lt; 60%</span><span><i style='background:#00bcd4'></i>Z2 60-70%</span><span><i style='background:#ffeb3b'></i>Z3 70-80%</span><span><i style='background:#ff9800'></i>Z4 80-90%</span><span><i style='background:#f44336'></i>Z5 ≥ 90%</span></div>" +
    "<div class='chn' id='chN'></div>" +
    '</div>' +
    "<aside class='chp' id='chP'></aside>" +
    '</div></div>'
  document.body.appendChild(m)

  var menu = $('menu')
  if (menu) {
    var item = document.createElement('button')
    item.dataset.m = 'chart'
    item.innerHTML = "<i class='fa-solid fa-chart-line'></i> Gráfico de FC"
    menu.insertBefore(item, menu.firstChild)
  }

  function view() {
    if (!pts.length || !range) return pts
    var cut = pts[pts.length - 1].t - range * 60000
    return pts.filter(function (p) { return p.t >= cut })
  }

  function stats(data) {
    var el = $('chS')
    if (!data.length) { el.innerHTML = ''; return }
    var sum = 0, hi = 0, lo = Infinity
    data.forEach(function (p) { sum += p.hr; if (p.hr > hi) hi = p.hr; if (p.hr < lo) lo = p.hr })
    var last = data[data.length - 1]
    el.innerHTML =
      '<span>Última <b>' + last.hr + '</b> bpm (Z' + last.zone + ')</span>' +
      '<span>Média <b>' + Math.round(sum / data.length) + '</b></span>' +
      '<span>Máx <b>' + hi + '</b></span>' +
      '<span>Mín <b>' + lo + '</b></span>' +
      '<span>' + data.length + ' amostras</span>'
  }

  function hostOf(id) {
    var key = window.CSS && CSS.escape ? CSS.escape(id) : String(id).replace(/"/g, '')
    return document.querySelector('[data-aid="' + key + '"]')
  }

  function kcard(icon, value, label) {
    var c = document.createElement('div')
    c.className = 'chk'
    if (icon) c.appendChild(icon.cloneNode(true))
    var b = document.createElement('b')
    b.textContent = value
    c.appendChild(b)
    var s = document.createElement('small')
    s.textContent = label
    c.appendChild(s)
    return c
  }

  function panel() {
    var el = $('chP')
    if (!cur) return
    var keep = el.scrollTop
    el.textContent = ''
    var host = hostOf(cur)
    if (!host) {
      el.textContent = 'Este atleta não está visível na Tela 3.'
      return
    }
    var head = document.createElement('div')
    head.className = 'chph'
    head.textContent = 'Dados do atleta'
    var zb = host.querySelector('.zb'), sub = host.querySelector('.nm small')
    var line = ((zb ? zb.textContent.trim() : '') + (sub ? (zb && zb.textContent.trim() ? ' · ' : '') + sub.textContent : '')).trim()
    if (line) {
      var sm = document.createElement('small')
      sm.textContent = line
      head.appendChild(sm)
    }
    el.appendChild(head)

    var grid = document.createElement('div')
    grid.className = 'chg'
    var seen = {}
    host.querySelectorAll('[data-v]').forEach(function (c) {
      var v = c.querySelector('b'), lab = c.querySelector('small') || c.querySelector('.tl span')
      seen[c.dataset.v] = 1
      grid.appendChild(kcard(c.querySelector('i'), v ? v.textContent : '—', lab ? lab.textContent : (c.title || c.dataset.v)))
    })
    var k = host.querySelector('[data-k]')
    if (k && !seen.kcal) grid.appendChild(kcard(host.querySelector('.th .tk i'), k.textContent, 'kcal'))
    el.appendChild(grid)
    el.scrollTop = keep
  }

  function draw() {
    var cv = $('chC')
    var W = cv.parentNode.clientWidth || 800
    var H = Math.max(260, Math.min(420, window.innerHeight - 340))
    var dpr = window.devicePixelRatio || 1
    cv.width = W * dpr
    cv.height = H * dpr
    cv.style.height = H + 'px'
    var g = cv.getContext('2d')
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    g.clearRect(0, 0, W, H)
    g.font = '12px system-ui, sans-serif'

    var data = view()
    stats(data)
    if (data.length < 2) {
      geo = null
      g.fillStyle = '#6b7280'
      g.textAlign = 'center'
      g.fillText('Aguardando dados de FC desta sessão…', W / 2, H / 2)
      return
    }

    var hrMax = (info && info.hrMax) || 190
    var lo = Infinity, hi = 0
    data.forEach(function (p) { if (p.hr < lo) lo = p.hr; if (p.hr > hi) hi = p.hr })
    var yMin = Math.max(30, Math.floor(Math.min(lo, hrMax * 0.5) / 10) * 10)
    var yMax = Math.ceil(Math.max(hi, hrMax) / 10) * 10
    var L = 46, R = 14, T = 12, B = 28
    var pw = W - L - R, ph = H - T - B
    var t0 = data[0].t, t1 = data[data.length - 1].t, span = Math.max(1, t1 - t0)
    var base = pts[0].t
    var X = function (t) { return L + (t - t0) / span * pw }
    var Y = function (v) { return T + (1 - (v - yMin) / (yMax - yMin)) * ph }

    var cuts = [yMin, hrMax * 0.6, hrMax * 0.7, hrMax * 0.8, hrMax * 0.9, yMax]
    for (var z = 1; z <= 5; z++) {
      var a = Math.max(yMin, Math.min(yMax, cuts[z - 1]))
      var b = Math.max(yMin, Math.min(yMax, cuts[z]))
      if (b > a) { g.fillStyle = ZC[z] + '33'; g.fillRect(L, Y(b), pw, Y(a) - Y(b)) }
    }

    g.strokeStyle = '#d1d5db'
    g.lineWidth = 1
    g.fillStyle = '#6b7280'
    g.textAlign = 'right'
    for (var v = Math.ceil(yMin / 20) * 20; v <= yMax; v += 20) {
      g.beginPath(); g.moveTo(L, Y(v)); g.lineTo(L + pw, Y(v)); g.stroke()
      g.fillText(String(v), L - 6, Y(v) + 4)
    }
    g.textAlign = 'center'
    for (var i = 0; i <= 4; i++) {
      var tt = t0 + span * i / 4
      g.fillText(mmss((tt - base) / 1000), X(tt), H - 8)
    }

    g.lineWidth = 2
    g.lineJoin = 'round'
    g.lineCap = 'round'
    for (var k = 1; k < data.length; k++) {
      g.strokeStyle = ZL[data[k].zone] || '#111827'
      g.beginPath()
      g.moveTo(X(data[k - 1].t), Y(data[k - 1].hr))
      g.lineTo(X(data[k].t), Y(data[k].hr))
      g.stroke()
    }

    geo = { data: data, L: L, pw: pw, t0: t0, span: span }

    if (hv != null && data[hv]) {
      var p = data[hv], x = X(p.t), y = Y(p.hr)
      g.strokeStyle = 'rgba(17,24,39,.55)'
      g.lineWidth = 1
      g.beginPath(); g.moveTo(x, T); g.lineTo(x, T + ph); g.stroke()
      g.fillStyle = '#111827'
      g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill()
      var txt = mmss((p.t - base) / 1000) + '  ·  ' + p.hr + ' bpm  ·  Z' + p.zone
      var tw = g.measureText(txt).width + 16
      var bx = Math.min(Math.max(x - tw / 2, L), L + pw - tw)
      g.fillStyle = '#111827'
      g.fillRect(bx, T + 2, tw, 22)
      g.fillStyle = '#fff'
      g.textAlign = 'left'
      g.fillText(txt, bx + 8, T + 17)
    }
  }

  function load() {
    if (!cur) return
    var id = cur
    fetch('/api/sessions/' + encodeURIComponent(SID) + '/hr-series?athleteId=' + encodeURIComponent(id), { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json() })
      .then(function (j) {
        if (cur !== id) return
        info = j.athlete || {}
        pts = j.points || []
        $('chT').textContent = 'FC — ' + (info.name || 'Atleta')
        $('chN').textContent = 'Zonas pelas faixas de 60/70/80/90% da FC máxima (' + (info.hrMax || 190) + ' bpm). Amostras gravadas a cada 5 s; o gráfico atualiza sozinho.'
        draw()
      })
      .catch(function (e) { $('chN').textContent = 'Não foi possível carregar o histórico (' + e.message + ').' })
  }

  function openChart(id) {
    cur = id
    pts = []
    info = null
    hv = null
    $('chT').textContent = 'Gráfico de FC'
    $('chN').textContent = 'Carregando…'
    m.hidden = false
    draw()
    panel()
    load()
    clearInterval(timer)
    clearInterval(ptimer)
    timer = setInterval(load, 5000)
    ptimer = setInterval(panel, 1000)
  }

  function closeChart() {
    m.hidden = true
    cur = null
    clearInterval(timer)
    clearInterval(ptimer)
  }

  $('chX').addEventListener('click', closeChart)
  m.addEventListener('click', function (e) { if (e.target === m) closeChart() })
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !m.hidden) closeChart() })
  window.addEventListener('resize', function () { if (!m.hidden) draw() })

  $('chR').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-r]')
    if (!b) return
    range = Number(b.dataset.r)
    hv = null
    Array.prototype.forEach.call($('chR').children, function (x) { x.classList.toggle('on', x === b) })
    draw()
  })

  var cv = $('chC')
  cv.addEventListener('mousemove', function (e) {
    if (!geo) return
    var r = cv.getBoundingClientRect()
    var tx = geo.t0 + (e.clientX - r.left - geo.L) / geo.pw * geo.span
    var best = 0, bd = Infinity
    geo.data.forEach(function (p, i) { var d = Math.abs(p.t - tx); if (d < bd) { bd = d; best = i } })
    hv = best
    draw()
  })
  cv.addEventListener('mouseleave', function () { hv = null; draw() })

  document.addEventListener('click', function (e) {
    var kb = e.target.closest('.kb')
    if (kb) {
      var host = kb.closest('[data-aid]')
      lastAid = host ? host.dataset.aid : null
      setTimeout(function () {
        var mm = $('menu')
        if (mm && !mm.hidden) {
          var bottom = mm.getBoundingClientRect().bottom
          if (bottom > window.innerHeight - 8) mm.style.top = Math.max(8, window.innerHeight - mm.offsetHeight - 8) + 'px'
        }
      }, 0)
      return
    }
    var mi = e.target.closest('#menu button[data-m="chart"]')
    if (mi && lastAid) openChart(lastAid)
  }, true)
})()
