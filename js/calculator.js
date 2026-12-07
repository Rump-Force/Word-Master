/* ==========================================================================
   WORDMASTER · КАЛЬКУЛЯТОР НАГРУЗКИ И РЕЗЕРВА
   Не квиз: все параметры на экране, пересчёт на каждое изменение.
   Считает: установленную / расчётную / пусковую нагрузку, инвертор,
   ёмкость и число блоков АКБ, автономию, ток, автомат, сечение кабеля.
   Формулы показываются с подставленными числами.
   Подбор моделей — из данных каталога через WMShop.
   ========================================================================== */
;(function () {
	'use strict'
	if (window.__wmCalc) return
	window.__wmCalc = true

	var SHOP = window.WMShop
	var $ = function (id) {
		return document.getElementById(id)
	}
	var esc = function (s) {
		return String(s == null ? '' : s)
			.replace(/&/g, '&amp;')
			.replace(/</g, '&lt;')
			.replace(/>/g, '&gt;')
			.replace(/"/g, '&quot;')
	}
	var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
	var KEY = 'wm-calc-v2'

	var nf = function (v, d) {
		return Number(v || 0).toLocaleString('ru-RU', {
			minimumFractionDigits: d || 0,
			maximumFractionDigits: d == null ? 2 : d,
		})
	}
	var rub = function (v) {
		return Math.round(v).toLocaleString('ru-RU')
	}
	var kw = function (w) {
		return nf(w / 1000, 2)
	}

	/* ---------------- справочные величины ---------------- */
	var U1 = 230,
		U3 = 400
	var DOD = { lifepo4: 0.9, gel: 0.6, agm: 0.5 }
	var CHEM_LABEL = { lifepo4: 'LiFePO₄', gel: 'GEL', agm: 'AGM' }
	var INV_EFF = 0.93
	var BREAKERS = [6, 10, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125]
	/* Медь, трёхжильный кабель, прокладка в воздухе — ПУЭ табл. 1.3.4 */
	var CABLE = [
		[1.5, 19],
		[2.5, 27],
		[4, 38],
		[6, 46],
		[10, 70],
		[16, 85],
		[25, 115],
		[35, 135],
		[50, 175],
		[70, 215],
		[95, 260],
	]
	var SURGES = [
		{ v: 1, t: 'без пуска' },
		{ v: 2, t: 'пуск ×2' },
		{ v: 2.5, t: 'пуск ×2,5' },
		{ v: 3, t: 'пуск ×3' },
		{ v: 3.5, t: 'пуск ×3,5' },
	]

	/* ---------------- библиотека приборов ---------------- */
	var LIB = [
		{ id: 'light', n: 'Освещение LED', w: 120, s: 1 },
		{ id: 'net', n: 'Роутер и оптика', w: 20, s: 1 },
		{ id: 'fridge', n: 'Холодильник', w: 150, s: 3 },
		{ id: 'boiler', n: 'Газовый котёл и насосы', w: 150, s: 2.5 },
		{ id: 'tv', n: 'Телевизор', w: 100, s: 1 },
		{ id: 'pc', n: 'Ноутбук и зарядки', w: 90, s: 1 },
		{ id: 'wash', n: 'Стиральная машина', w: 2000, s: 2 },
		{ id: 'micro', n: 'Микроволновка', w: 1200, s: 1 },
		{ id: 'kettle', n: 'Электрочайник', w: 2000, s: 1 },
		{ id: 'stove', n: 'Варочная панель', w: 3500, s: 1 },
		{ id: 'oven', n: 'Духовой шкаф', w: 2500, s: 1 },
		{ id: 'dish', n: 'Посудомоечная машина', w: 2000, s: 2 },
		{ id: 'water', n: 'Бойлер', w: 2000, s: 1 },
		{ id: 'ac', n: 'Кондиционер', w: 1000, s: 3 },
		{ id: 'pump', n: 'Скважинный насос', w: 1100, s: 3.5 },
		{ id: 'circ', n: 'Циркуляционный насос', w: 60, s: 2 },
		{ id: 'eheat', n: 'Электрокотёл', w: 6000, s: 1 },
		{ id: 'floor', n: 'Тёплый пол', w: 1500, s: 1 },
		{ id: 'iron', n: 'Утюг', w: 2000, s: 1 },
		{ id: 'vac', n: 'Пылесос', w: 1500, s: 2 },
		{ id: 'rack', n: 'Серверная стойка', w: 800, s: 1 },
		{ id: 'ev', n: 'Зарядка электромобиля', w: 7000, s: 1 },
	]
	var HEAVY = ['stove', 'oven', 'eheat', 'water', 'ev', 'floor', 'kettle']

	var PRESETS = [
		{
			v: 'flat',
			t: 'Квартира',
			obj: 'flat',
			ph: 1,
			ksim: 55,
			on: ['light', 'net', 'fridge', 'tv', 'pc', 'wash', 'kettle', 'micro', 'iron', 'vac'],
			rsv: ['light', 'net', 'fridge', 'tv', 'pc'],
		},
		{
			v: 'gas',
			t: 'Дом с газом',
			obj: 'house',
			ph: 1,
			ksim: 60,
			on: [
				'light',
				'net',
				'fridge',
				'boiler',
				'tv',
				'pc',
				'wash',
				'kettle',
				'micro',
				'pump',
				'circ',
				'ac',
			],
			rsv: ['light', 'net', 'fridge', 'boiler', 'tv', 'pc', 'circ'],
		},
		{
			v: 'elec',
			t: 'Электроотопление',
			obj: 'house',
			ph: 3,
			ksim: 70,
			on: [
				'light',
				'net',
				'fridge',
				'tv',
				'pc',
				'wash',
				'kettle',
				'micro',
				'stove',
				'oven',
				'dish',
				'water',
				'eheat',
				'floor',
				'pump',
				'ac',
			],
			rsv: ['light', 'net', 'fridge', 'tv', 'pc', 'circ', 'pump'],
		},
		{
			v: 'dacha',
			t: 'Дача',
			obj: 'dacha',
			ph: 1,
			ksim: 50,
			on: ['light', 'net', 'fridge', 'tv', 'pc', 'kettle', 'micro', 'pump'],
			rsv: ['light', 'net', 'fridge', 'tv', 'pump'],
		},
		{
			v: 'office',
			t: 'Офис',
			obj: 'biz',
			ph: 3,
			ksim: 75,
			on: ['light', 'net', 'tv', 'pc', 'kettle', 'micro', 'ac', 'rack'],
			rsv: ['light', 'net', 'rack', 'pc'],
		},
	]
	var OBJECTS = [
		{ v: 'flat', t: 'Квартира' },
		{ v: 'house', t: 'Частный дом' },
		{ v: 'dacha', t: 'Дача' },
		{ v: 'biz', t: 'Бизнес' },
	]

	/* ---------------- состояние ---------------- */
	function defaultRows() {
		var p = PRESETS[1]
		return LIB.map(function (a) {
			return {
				id: a.id,
				n: a.n,
				w: a.w,
				q: 1,
				s: a.s,
				on: p.on.indexOf(a.id) >= 0,
				rsv: p.rsv.indexOf(a.id) >= 0,
				custom: false,
			}
		})
	}
	var S = {
		obj: 'house',
		ph: 1,
		hours: 6,
		ksim: 60,
		margin: 25,
		cos: 95,
		chem: 'lifepo4',
		module: 5.12,
		solar: false,
		pv: 4,
		preset: 'gas',
		rows: defaultRows(),
	}
	try {
		var saved = JSON.parse(localStorage.getItem(KEY) || 'null')
		if (saved && Array.isArray(saved.rows) && saved.rows.length) {
			S = Object.assign(S, saved)
			S.rows = saved.rows.filter(function (r) {
				return r && r.id
			})
		}
	} catch (e) {}
	function persist() {
		try {
			localStorage.setItem(KEY, JSON.stringify(S))
		} catch (e) {}
	}

	var seq = 0
	function uid() {
		return 'u' + Date.now().toString(36) + ++seq
	}

	/* ---------------- расчёт ---------------- */
	var R = null
	function compute() {
		var ksim = S.ksim / 100,
			margin = S.margin / 100,
			cos = S.cos / 100
		var dod = DOD[S.chem] || 0.9
		var on = S.rows.filter(function (r) {
			return r.on && r.w > 0 && r.q > 0
		})
		var rsv = on.filter(function (r) {
			return r.rsv
		})

		var pInst = on.reduce(function (a, r) {
			return a + r.w * r.q
		}, 0)
		var pSim = pInst * ksim
		var rInst = rsv.reduce(function (a, r) {
			return a + r.w * r.q
		}, 0)
		var rSim = rInst * ksim

		/* пуск: один самый тяжёлый двигатель стартует при остальной работе */
		var startAdd = 0,
			startWho = null
		rsv.forEach(function (r) {
			var add = r.w * (r.s - 1)
			if (add > startAdd) {
				startAdd = add
				startWho = r
			}
		})
		var pPeak = rSim + startAdd

		var invNeed = (pPeak / 1000) * (1 + margin)
		var invKw = Math.max(0.5, Math.ceil(invNeed * 2) / 2)

		var eNeed = rSim > 0 ? ((rSim / 1000) * S.hours) / (dod * INV_EFF) : 0
		var modules = eNeed > 0 ? Math.max(1, Math.ceil(eNeed / S.module)) : 0
		var eInst = modules * S.module
		var autonomy = rSim > 0 ? (eInst * dod * INV_EFF) / (rSim / 1000) : 0

		var amps = pSim > 0 ? (S.ph === 3 ? pSim / (Math.sqrt(3) * U3 * cos) : pSim / (U1 * cos)) : 0
		var breaker = 0
		for (var i = 0; i < BREAKERS.length; i++) {
			if (BREAKERS[i] >= amps) {
				breaker = BREAKERS[i]
				break
			}
		}
		if (!breaker && amps > 0) breaker = BREAKERS[BREAKERS.length - 1]
		var cable = null
		for (var j = 0; j < CABLE.length; j++) {
			if (CABLE[j][1] >= breaker) {
				cable = CABLE[j]
				break
			}
		}
		if (!cable && breaker) cable = CABLE[CABLE.length - 1]

		var heavy = rsv.filter(function (r) {
			return HEAVY.indexOf(r.id) >= 0
		})
		var heavyMin =
			heavy.length && rSim > 0 ? Math.round(((eInst * dod * INV_EFF) / (rSim / 1000)) * 60) : 0

		R = {
			on: on,
			rsv: rsv,
			pInst: pInst,
			pSim: pSim,
			rInst: rInst,
			rSim: rSim,
			startAdd: startAdd,
			startWho: startWho,
			pPeak: pPeak,
			invNeed: invNeed,
			invKw: invKw,
			eNeed: eNeed,
			modules: modules,
			eInst: eInst,
			autonomy: autonomy,
			dod: dod,
			amps: amps,
			breaker: breaker,
			cable: cable,
			ksim: ksim,
			margin: margin,
			cos: cos,
			heavy: heavy,
			heavyMin: heavyMin,
		}
		return R
	}

	/* ---------------- подбор по каталогу ---------------- */
	function pick() {
		var out = { inv: [], batt: [], stab: [], pv: [], kit: [] }
		if (!SHOP || !SHOP.products.length) return out
		var P = SHOP.products
		var need = R.invNeed
		var stabNeed = R.pSim / 1000 / R.cos

		out.inv = P.filter(function (p) {
			return p.group === 'inv' && p.power != null && p.power >= need - 0.01
		})
			.sort(function (a, b) {
				return (
					a.power - b.power ||
					(a.price == null ? Infinity : a.price) - (b.price == null ? Infinity : b.price)
				)
			})
			.slice(0, 4)

		out.batt = P.filter(function (p) {
			if (p.group !== 'batt' || p.capacity == null) return false
			var chemOk = !S.chem || !p.battType || p.battType === S.chem
			return chemOk && Math.abs(p.capacity - S.module) < 0.35
		})
			.sort(function (a, b) {
				return (a.price == null ? Infinity : a.price) - (b.price == null ? Infinity : b.price)
			})
			.slice(0, 4)
		if (!out.batt.length) {
			out.batt = P.filter(function (p) {
				return p.group === 'batt' && p.capacity != null
			})
				.sort(function (a, b) {
					return Math.abs(a.capacity - S.module) - Math.abs(b.capacity - S.module)
				})
				.slice(0, 4)
		}

		out.stab = P.filter(function (p) {
			return (
				p.group === 'stab' &&
				p.power != null &&
				p.power >= stabNeed - 0.01 &&
				(!p.phases || p.phases === S.ph)
			)
		})
			.sort(function (a, b) {
				return (
					a.power - b.power ||
					(a.price == null ? Infinity : a.price) - (b.price == null ? Infinity : b.price)
				)
			})
			.slice(0, 4)

		out.pv = P.filter(function (p) {
			return p.group === 'pv'
		}).slice(0, 4)
		out.kit = P.filter(function (p) {
			return p.group === 'kit' && p.power != null && p.power >= need - 0.01
		}).slice(0, 4)
		return out
	}

	function estimate(goods) {
		var rows = [],
			total = 0,
			ask = 0
		var inv =
			goods.inv.filter(function (p) {
				return p.price != null
			})[0] || goods.inv[0]
		if (inv) {
			rows.push({
				l: 'Инвертор ' + nf(inv.power, 1) + ' кВт · ' + inv.brand + ' ' + inv.name,
				v: inv.price,
				q: 1,
			})
			if (inv.price == null) ask++
			else total += inv.price
		}
		var bat =
			goods.batt.filter(function (p) {
				return p.price != null
			})[0] || goods.batt[0]
		if (bat && R.modules > 0) {
			rows.push({
				l: 'АКБ ' + nf(bat.capacity, 2) + ' кВт·ч · ' + bat.brand + ' ' + bat.name,
				v: bat.price,
				q: R.modules,
			})
			if (bat.price == null) ask += R.modules
			else total += bat.price * R.modules
		}
		var st =
			goods.stab.filter(function (p) {
				return p.price != null
			})[0] || goods.stab[0]
		if (st) {
			rows.push({
				l: 'Стабилизатор ' + nf(st.power, 1) + ' кВА · ' + st.brand + ' ' + st.name,
				v: st.price,
				q: 1,
			})
			if (st.price == null) ask++
			else total += st.price
		}
		if (S.solar && goods.pv.length) {
			var pv =
				goods.pv.filter(function (p) {
					return p.price != null
				})[0] || goods.pv[0]
			var panels = pv.power ? Math.ceil((S.pv * 1000) / pv.power) : 0
			rows.push({
				l: 'Панели ' + (pv.power || '—') + ' Вт · ' + pv.brand + ' ' + pv.name,
				v: pv.price,
				q: panels,
			})
			if (pv.price == null) ask += panels
			else total += pv.price * panels
		}
		return { rows: rows, total: total, ask: ask }
	}

	/* ---------------- рендер: параметры ---------------- */
	function segHTML(hostId, name, items, val) {
		var host = $(hostId)
		if (!host) return
		host.innerHTML = items
			.map(function (it) {
				return (
					'<label><input type="radio" name="' +
					name +
					'" value="' +
					it.v +
					'"' +
					(String(val) === String(it.v) ? ' checked' : '') +
					'><span>' +
					esc(it.t) +
					'</span></label>'
				)
			})
			.join('')
	}

	function rowHTML(r) {
		var surgeOpts = SURGES.map(function (s) {
			return (
				'<option value="' +
				s.v +
				'"' +
				(Number(r.s) === s.v ? ' selected' : '') +
				'>' +
				s.t +
				'</option>'
			)
		}).join('')
		return (
			'<li class="calc-row' +
			(r.on ? ' is-on' : '') +
			(r.rsv ? ' is-rsv' : '') +
			'" data-row="' +
			esc(r.id) +
			'">' +
			'<div class="calc-row__top">' +
			'<label class="calc-tick"><input type="checkbox" data-on' +
			(r.on ? ' checked' : '') +
			' aria-label="Учитывать: ' +
			esc(r.n) +
			'"><span class="calc-tick__box" aria-hidden="true"></span></label>' +
			'<input class="calc-row__name" type="text" data-name value="' +
			esc(r.n) +
			'" maxlength="48" aria-label="Название прибора">' +
			'<button class="calc-row__rm" type="button" data-rm aria-label="Удалить строку ' +
			esc(r.n) +
			'">' +
			'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg></button>' +
			'</div>' +
			'<div class="calc-row__bot">' +
			'<span class="calc-num"><input type="number" data-w value="' +
			r.w +
			'" min="0" max="30000" step="10" inputmode="numeric" aria-label="Мощность, Вт"><i>Вт</i></span>' +
			'<span class="calc-step">' +
			'<button type="button" data-q="-1" aria-label="Меньше">−</button><b>' +
			r.q +
			'</b>' +
			'<button type="button" data-q="1" aria-label="Больше">+</button>' +
			'</span>' +
			'<select class="calc-surge" data-surge aria-label="Пусковой ток">' +
			surgeOpts +
			'</select>' +
			'<label class="calc-rsv"><input type="checkbox" data-rsv' +
			(r.rsv ? ' checked' : '') +
			' aria-label="В резерве: ' +
			esc(r.n) +
			'"><span>в резерве</span></label>' +
			'</div>' +
			'</li>'
		)
	}

	function renderRows() {
		var host = $('calcRows')
		if (!host) return
		host.innerHTML = S.rows.map(rowHTML).join('')
		var n = S.rows.filter(function (r) {
			return r.on
		}).length
		var nr = S.rows.filter(function (r) {
			return r.on && r.rsv
		}).length
		var el = $('calcRowsCount')
		if (el) el.textContent = n + ' учтено · ' + nr + ' в резерве'
	}

	function renderPresets() {
		var host = $('calcPresets')
		if (!host) return
		host.innerHTML = PRESETS.map(function (p) {
			return (
				'<button type="button" class="calc-preset" data-preset="' +
				p.v +
				'" aria-pressed="' +
				(S.preset === p.v) +
				'">' +
				esc(p.t) +
				'</button>'
			)
		}).join('')
	}

	function syncInputs() {
		segHTML('calcObj', 'calcObj', OBJECTS, S.obj)
		segHTML(
			'calcPh',
			'calcPh',
			[
				{ v: 1, t: '1 фаза · 230 В' },
				{ v: 3, t: '3 фазы · 400 В' },
			],
			S.ph,
		)
		var set = function (id, v) {
			var e = $(id)
			if (e) e.value = v
		}
		var out = function (id, v) {
			var e = $(id)
			if (e) e.textContent = v
		}
		set('calcHours', S.hours)
		out('outHours', S.hours + ' ч')
		set('calcKsim', S.ksim)
		out('outKsim', nf(S.ksim / 100, 2))
		set('calcMargin', S.margin)
		out('outMargin', S.margin + ' %')
		set('calcCos', S.cos)
		out('outCos', nf(S.cos / 100, 2))
		set('calcChem', S.chem)
		set('calcModule', String(S.module))
		var sol = $('calcSolar')
		if (sol) sol.checked = S.solar
		var box = $('calcSolarBox')
		if (box) box.hidden = !S.solar
		set('calcPv', S.pv)
		out('outPv', nf(S.pv, 1) + ' кВт')
		renderPresets()
	}

	/* ---------------- рендер: результат ---------------- */
	function metric(l, v, u, mod) {
		return (
			'<div class="calc-metric' +
			(mod ? ' ' + mod : '') +
			'">' +
			'<span class="calc-metric__l">' +
			esc(l) +
			'</span>' +
			'<span class="calc-metric__v">' +
			esc(v) +
			'</span>' +
			(u ? '<span class="calc-metric__u">' + esc(u) + '</span>' : '') +
			'</div>'
		)
	}

	function renderResult() {
		var goods = pick()
		var est = estimate(goods)

		var m = $('calcMetrics')
		if (m) {
			m.innerHTML =
				metric(
					'Расчётная нагрузка',
					kw(R.pSim) + ' кВт',
					'при одновременности ' + nf(R.ksim, 2),
					'calc-metric--big',
				) +
				metric(
					'Пусковой пик',
					kw(R.pPeak) + ' кВт',
					R.startWho ? 'старт: ' + R.startWho.n : 'двигателей в резерве нет',
					'calc-metric--big calc-metric--amber',
				) +
				metric(
					'Инвертор',
					nf(R.invKw, 1) + ' кВт',
					'с запасом ' + S.margin + ' %',
					'calc-metric--big calc-metric--slate',
				) +
				metric(
					'Автономия',
					nf(R.autonomy, 1) + ' ч',
					R.modules ? R.modules + ' × ' + nf(S.module, 2) + ' кВт·ч' : 'нет резервной нагрузки',
					'calc-metric--big',
				) +
				metric('Установленная', kw(R.pInst) + ' кВт', R.on.length + ' ' + 'приборов учтено') +
				metric(
					'Резервная группа',
					kw(R.rSim) + ' кВт',
					R.rsv.length + ' приборов в резерве',
					'calc-metric--amber',
				) +
				metric(
					'Запас энергии',
					nf(R.eInst, 2) + ' кВт·ч',
					CHEM_LABEL[S.chem] + ' · полезно ' + Math.round(R.dod * 100) + ' %',
					'calc-metric--brass',
				) +
				metric(
					'Ток на вводе',
					nf(R.amps, 1) + ' А',
					S.ph === 3 ? '3 фазы · 400 В' : '1 фаза · 230 В',
					'calc-metric--slate',
				) +
				metric(
					'Автомат',
					R.breaker ? R.breaker + ' А' : '—',
					'ближайший номинал выше тока',
					'calc-metric--oxide',
				) +
				metric(
					'Кабель, медь',
					R.cable ? nf(R.cable[0], 1) + ' мм²' : '—',
					R.cable ? 'допустимо ' + R.cable[1] + ' А в воздухе' : '',
					'calc-metric--oxide',
				) +
				metric(
					'Нужно энергии',
					nf(R.eNeed, 2) + ' кВт·ч',
					'на ' + S.hours + ' ч с учётом КПД ' + INV_EFF,
				) +
				metric(
					'Солнечный массив',
					S.solar ? nf(S.pv, 1) + ' кВт' : 'нет',
					S.solar ? 'заряжает АКБ днём' : 'включите, если планируете',
					'calc-metric--brass',
				)
		}

		var mx = Math.max(R.pInst, R.pPeak, 1)
		var set = function (id, v) {
			var e = $(id)
			if (e) e.textContent = v
		}
		var wid = function (id, v) {
			var e = $(id)
			if (e) e.style.width = Math.min(100, (v / mx) * 100) + '%'
		}
		wid('barInst', R.pInst)
		wid('barSim', R.pSim)
		wid('barPeak', R.pPeak)
		set('lgInst', kw(R.pInst) + ' кВт')
		set('lgSim', kw(R.pSim) + ' кВт')
		set('lgPeak', kw(R.pPeak) + ' кВт')

		set('lvLoad', kw(R.pSim) + ' кВт')
		set('lvInv', nf(R.invKw, 1) + ' кВт')
		set('lvBat', nf(R.eInst, 2) + ' кВт·ч')
		set('lvAut', nf(R.autonomy, 1) + ' ч')

		var stamp = $('calcStamp')
		if (stamp) stamp.textContent = S.ph === 3 ? 'трёхфазный ввод' : 'однофазный ввод'

		/* формулы */
		var math = $('calcMath')
		if (math) {
			var f = []
			f.push([
				'Установленная мощность',
				'P уст = Σ(Вт × кол-во) = <em>' + nf(R.pInst, 0) + ' Вт</em>',
			])
			f.push([
				'Расчётная нагрузка',
				'P расч = ' +
					nf(R.pInst, 0) +
					' × ' +
					nf(R.ksim, 2) +
					' = <em>' +
					nf(R.pSim, 0) +
					' Вт</em>',
			])
			f.push([
				'Резервная группа',
				'P рез = ' +
					nf(R.rInst, 0) +
					' × ' +
					nf(R.ksim, 2) +
					' = <em>' +
					nf(R.rSim, 0) +
					' Вт</em>',
			])
			f.push([
				'Пусковой пик',
				R.startWho
					? 'P пик = ' +
						nf(R.rSim, 0) +
						' + ' +
						nf(R.startWho.w, 0) +
						' × (' +
						nf(R.startWho.s, 1) +
						' − 1) = <em>' +
						nf(R.pPeak, 0) +
						' Вт</em>'
					: 'P пик = P рез = <em>' + nf(R.pPeak, 0) + ' Вт</em> — двигателей в резерве нет',
			])
			f.push([
				'Мощность инвертора',
				'P инв = ' +
					kw(R.pPeak) +
					' × ' +
					nf(1 + R.margin, 2) +
					' = ' +
					nf(R.invNeed, 2) +
					' → <em>' +
					nf(R.invKw, 1) +
					' кВт</em>',
			])
			f.push([
				'Требуемая энергия',
				'E = ' +
					kw(R.rSim) +
					' × ' +
					S.hours +
					' ÷ (' +
					nf(R.dod, 2) +
					' × ' +
					INV_EFF +
					') = <em>' +
					nf(R.eNeed, 2) +
					' кВт·ч</em>',
			])
			f.push([
				'Блоки аккумуляторов',
				'N = ⌈' +
					nf(R.eNeed, 2) +
					' ÷ ' +
					nf(S.module, 2) +
					'⌉ = <em>' +
					R.modules +
					'</em> · E уст = ' +
					nf(R.eInst, 2) +
					' кВт·ч',
			])
			f.push([
				'Реальная автономия',
				't = ' +
					nf(R.eInst, 2) +
					' × ' +
					nf(R.dod, 2) +
					' × ' +
					INV_EFF +
					' ÷ ' +
					kw(R.rSim) +
					' = <em>' +
					nf(R.autonomy, 1) +
					' ч</em>',
			])
			f.push([
				'Ток на вводе',
				S.ph === 3
					? 'I = ' +
						nf(R.pSim, 0) +
						' ÷ (√3 × ' +
						U3 +
						' × ' +
						nf(R.cos, 2) +
						') = <em>' +
						nf(R.amps, 1) +
						' А</em>'
					: 'I = ' +
						nf(R.pSim, 0) +
						' ÷ (' +
						U1 +
						' × ' +
						nf(R.cos, 2) +
						') = <em>' +
						nf(R.amps, 1) +
						' А</em>',
			])
			f.push([
				'Автомат и кабель',
				'I ном ≥ ' +
					nf(R.amps, 1) +
					' → <em>' +
					(R.breaker || '—') +
					' А</em>; медь в воздухе ≥ ' +
					(R.breaker || 0) +
					' А → <em>' +
					(R.cable ? nf(R.cable[0], 1) + ' мм²' : '—') +
					'</em>',
			])
			math.innerHTML = f
				.map(function (x) {
					return '<li><b>' + esc(x[0]) + '</b><code>' + x[1] + '</code></li>'
				})
				.join('')
		}

		/* предупреждения */
		var w = []
		if (!R.rsv.length)
			w.push([
				'bad',
				'Не отмечен ни один прибор «в резерве». Инвертор и аккумуляторы считать не из чего — отметьте то, что должно работать при отключении.',
			])
		if (R.heavy.length) {
			w.push([
				'bad',
				'В резерве мощные нагреватели: ' +
					R.heavy
						.map(function (r) {
							return r.n
						})
						.join(', ') +
					'. На такой нагрузке запас ' +
					nf(R.eInst, 2) +
					' кВт·ч закончится примерно за ' +
					R.heavyMin +
					' мин. Обычно их оставляют на сети, а в резерв выводят свет, связь, котёл и холодильник.',
			])
		}
		if (S.ph === 3) {
			var has3 = goods.inv.some(function (p) {
				return p.phases === 3
			})
			w.push([
				'warn',
				has3
					? 'Трёхфазный ввод: в подборке есть трёхфазные модели. Однофазный инвертор на трёхфазном вводе питает только выделенную фазу — распределение согласуем на замере.'
					: 'Трёхфазный ввод. В каталоге не отмечены трёхфазные инверторы нужной мощности — вариант с выделением одной фазы под резерв подтвердит инженер.',
			])
		}
		if (
			R.breaker &&
			(R.invKw * 1000) / (S.ph === 3 ? Math.sqrt(3) * U3 * R.cos : U1 * R.cos) > R.breaker
		) {
			w.push([
				'warn',
				'Расчётный ток инвертора на полной мощности выше номинала вводного автомата ' +
					R.breaker +
					' А. Инвертор должен ограничивать потребление из сети — настройку подтвердит инженер.',
			])
		}
		if (R.modules > 16)
			w.push([
				'warn',
				'Требуется ' +
					R.modules +
					' блоков. У большинства модулей предел параллели 16 — уменьшите нагрузку в резерве, часы автономии или выберите блок большей ёмкости.',
			])
		if (R.ksim >= 0.95 && R.on.length > 6)
			w.push([
				'warn',
				'Одновременность ' +
					nf(R.ksim, 2) +
					' при ' +
					R.on.length +
					' приборах — это почти режим «всё включено». Для жилого дома обычно 0,4–0,7.',
			])
		if (S.chem !== 'lifepo4' && R.modules > 6)
			w.push([
				'warn',
				CHEM_LABEL[S.chem] +
					' даёт лишь ' +
					Math.round(R.dod * 100) +
					' % полезной ёмкости и меньший ресурс. При ' +
					R.modules +
					' блоках LiFePO₄ обычно выгоднее по числу корпусов и сроку службы.',
			])
		if (S.solar && S.pv < R.rSim / 1000)
			w.push([
				'warn',
				'Массив ' +
					nf(S.pv, 1) +
					' кВт меньше резервной нагрузки ' +
					kw(R.rSim) +
					' кВт — днём панели будут только частично покрывать потребление.',
			])

		var wp = $('calcWarnPanel'),
			wl = $('calcWarn')
		if (wp && wl) {
			wp.hidden = !w.length
			wl.innerHTML = w
				.map(function (x) {
					return (
						'<li' +
						(x[0] === 'bad' ? ' class="is-bad"' : '') +
						'>' +
						'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 2.5 20h19z"/><path d="M12 10v4M12 17h.01"/></svg>' +
						'<span>' +
						esc(x[1]) +
						'</span></li>'
					)
				})
				.join('')
		}

		/* цена */
		var ph = $('calcPrice')
		if (ph) {
			if (!est.rows.length) {
				ph.innerHTML =
					'<p class="calc-price__note">Каталог не загружен или в нём нет подходящих позиций — стоимость посчитает инженер по вашим приборам.</p>'
			} else {
				ph.innerHTML =
					'<div class="calc-price__rows">' +
					est.rows
						.map(function (r) {
							return (
								'<div class="calc-price__row"><span>' +
								esc(r.l) +
								(r.q > 1 ? ' × ' + r.q : '') +
								'</span>' +
								'<b>' +
								(r.v == null ? 'по запросу' : rub(r.v * r.q) + ' ₽') +
								'</b></div>'
							)
						})
						.join('') +
					'</div>' +
					'<div class="calc-price__total"><span>Оборудование, ориентировочно</span>' +
					'<b>' +
					(est.total > 0 ? rub(est.total) + ' ₽' : 'по запросу') +
					(est.ask ? ' + позиции по запросу' : '') +
					'</b></div>' +
					'<p class="calc-price__note">Взяты самые доступные подходящие позиции с ценой. Щит, кабель, защита и монтаж считаются отдельно — смета фиксируется до начала работ.</p>'
			}
		}

		/* товары */
		var gh = $('calcGoods')
		if (gh) {
			gh.innerHTML = ''
			if (!SHOP || !SHOP.products.length) {
				gh.innerHTML =
					'<p class="calc-ggroup__none">Каталог не подключён на этой странице. Расчёт выше работает независимо — отправьте его инженеру, и он подберёт модели.</p>'
			} else {
				var groups = [
					{
						key: 'inv',
						t: 'Инвертор',
						href: 'catalog.html?cat=inv',
						why:
							'Мощность не меньше ' +
							nf(R.invNeed, 2) +
							' кВт — расчётный пусковой пик ' +
							kw(R.pPeak) +
							' кВт с запасом ' +
							S.margin +
							' %.',
					},
					{
						key: 'batt',
						t: 'Аккумуляторы',
						href: 'catalog.html?cat=batt',
						why:
							'Блок ' +
							nf(S.module, 2) +
							' кВт·ч, химия ' +
							CHEM_LABEL[S.chem] +
							'. Нужно ' +
							R.modules +
							' шт на ' +
							S.hours +
							' ч автономии.',
					},
					{
						key: 'stab',
						t: 'Стабилизатор',
						href: 'catalog.html?cat=stab',
						why:
							'Номинал не меньше ' +
							nf(R.pSim / 1000 / R.cos, 2) +
							' кВА — расчётная нагрузка ' +
							kw(R.pSim) +
							' кВт при cos φ ' +
							nf(R.cos, 2) +
							', ввод ' +
							S.ph +
							' фазы.',
					},
				]
				if (S.solar)
					groups.push({
						key: 'pv',
						t: 'Солнечные панели',
						href: 'catalog.html?cat=panels',
						why:
							'Массив ' +
							nf(S.pv, 1) +
							' кВт. Количество панелей считается от мощности одного модуля.',
					})
				if (goods.kit.length)
					groups.push({
						key: 'kit',
						t: 'Готовый комплект',
						href: 'catalog.html?cat=kit',
						why:
							'Собранные решения с мощностью не меньше ' +
							nf(R.invNeed, 2) +
							' кВт — компоненты уже совместимы.',
					})

				groups.forEach(function (g) {
					var sec = document.createElement('section')
					sec.className = 'calc-ggroup'
					sec.innerHTML =
						'<div class="calc-ggroup__head"><h4 class="calc-ggroup__t">' +
						esc(g.t) +
						'</h4>' +
						'<a class="calc-ggroup__link" href="' +
						g.href +
						'">Вся категория' +
						'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h13"/><path d="m12.5 6 6 6-6 6"/></svg></a></div>' +
						'<p class="calc-ggroup__why"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg><span>' +
						esc(g.why) +
						'</span></p>'
					var items = goods[g.key] || []
					if (!items.length) {
						var p = document.createElement('p')
						p.className = 'calc-ggroup__none'
						p.textContent =
							'Под эти параметры в каталоге нет готовой позиции. Инженер подберёт состав вручную — отправьте расчёт.'
						sec.appendChild(p)
					} else {
						var ul = document.createElement('ul')
						ul.className = 'shop-grid'
						items.slice(0, 2).forEach(function (p) {
							var reason =
								g.key === 'batt'
									? nf(p.capacity, 2) + ' кВт·ч · нужно ' + R.modules + ' шт'
									: g.key === 'stab'
										? nf(p.power, 1) +
											' кВА · ' +
											(p.phases ? p.phases + ' фазы' : 'фазность уточняется')
										: g.key === 'pv'
											? (p.power || '—') +
												' Вт · нужно ≈' +
												(p.power ? Math.ceil((S.pv * 1000) / p.power) : '—') +
												' шт'
											: nf(p.power, 1) + ' кВт · требуется ' + nf(R.invNeed, 2) + ' кВт'
							ul.appendChild(SHOP.card(p, reason))
						})
						sec.appendChild(ul)
					}
					gh.appendChild(sec)
				})
				SHOP.syncButtons()
			}
		}

		var live = $('calcLive')
		if (live) live.setAttribute('data-empty', R.rsv.length ? '0' : '1')
	}

	function render() {
		compute()
		renderResult()
		persist()
	}

	/* ---------------- экспорт ---------------- */
	function summary() {
		var lines = []
		lines.push('РАСЧЁТ WORDMASTER · ' + new Date().toLocaleString('ru-RU'))
		lines.push(
			'Объект: ' +
				(
					OBJECTS.filter(function (o) {
						return o.v === S.obj
					})[0] || {}
				).t,
		)
		lines.push(
			'Ввод: ' +
				S.ph +
				' фазы · cos φ ' +
				nf(S.cos / 100, 2) +
				' · одновременность ' +
				nf(S.ksim / 100, 2),
		)
		lines.push('Автономия: ' + S.hours + ' ч · запас инвертора ' + S.margin + ' %')
		lines.push('АКБ: ' + CHEM_LABEL[S.chem] + ' · блок ' + nf(S.module, 2) + ' кВт·ч')
		if (S.solar) lines.push('Панели: ' + nf(S.pv, 1) + ' кВт')
		lines.push('')
		lines.push('ПРИБОРЫ (учтено ' + R.on.length + '):')
		R.on.forEach(function (r) {
			lines.push(
				'  · ' +
					r.n +
					' — ' +
					r.w +
					' Вт × ' +
					r.q +
					(r.s > 1 ? ', пуск ×' + nf(r.s, 1) : '') +
					(r.rsv ? ' [РЕЗЕРВ]' : ''),
			)
		})
		lines.push('')
		lines.push('Установленная: ' + kw(R.pInst) + ' кВт')
		lines.push('Расчётная: ' + kw(R.pSim) + ' кВт')
		lines.push('Резервная группа: ' + kw(R.rSim) + ' кВт')
		lines.push('Пусковой пик: ' + kw(R.pPeak) + ' кВт')
		lines.push('Инвертор: ' + nf(R.invKw, 1) + ' кВт')
		lines.push('АКБ: ' + R.modules + ' × ' + nf(S.module, 2) + ' = ' + nf(R.eInst, 2) + ' кВт·ч')
		lines.push('Автономия реальная: ' + nf(R.autonomy, 1) + ' ч')
		lines.push(
			'Ток: ' +
				nf(R.amps, 1) +
				' А · автомат ' +
				(R.breaker || '—') +
				' А · кабель ' +
				(R.cable ? nf(R.cable[0], 1) + ' мм²' : '—'),
		)
		lines.push('')
		lines.push('Расчёт предварительный. Окончательный подбор — после замера сети инженером.')
		lines.push('WordMaster · +7 (949) 120-38-90 · Донецк — Макеевка')
		return lines.join('\n')
	}

	var tIn = null,
		tOut = null
	function toast(text) {
		var el = $('calcToast')
		if (!el) {
			el = document.createElement('div')
			el.className = 'calc-toast'
			el.id = 'calcToast'
			el.hidden = true
			document.body.appendChild(el)
		}
		clearTimeout(tIn)
		clearTimeout(tOut)
		el.textContent = text
		el.hidden = false
		void el.offsetWidth
		el.classList.add('is-on')
		tIn = setTimeout(function () {
			el.classList.remove('is-on')
			tOut = setTimeout(function () {
				el.hidden = true
			}, 300)
		}, 2000)
	}

	function copyText(text) {
		if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text)
		var ta = document.createElement('textarea')
		ta.value = text
		ta.style.position = 'fixed'
		ta.style.top = '-1000px'
		ta.style.opacity = '0'
		document.body.appendChild(ta)
		ta.select()
		try {
			document.execCommand('copy')
		} catch (e) {}
		document.body.removeChild(ta)
		return Promise.resolve()
	}

	/* ---------------- события ---------------- */
	function applyPreset(v) {
		var p = PRESETS.filter(function (x) {
			return x.v === v
		})[0]
		if (!p) return
		S.preset = v
		S.obj = p.obj
		S.ph = p.ph
		S.ksim = p.ksim
		S.rows = LIB.map(function (a) {
			return {
				id: a.id,
				n: a.n,
				w: a.w,
				q: 1,
				s: a.s,
				on: p.on.indexOf(a.id) >= 0,
				rsv: p.rsv.indexOf(a.id) >= 0,
				custom: false,
			}
		})
		syncInputs()
		renderRows()
		render()
		toast('Набор «' + p.t + '» загружен')
	}

	function bind() {
		/* параметры */
		var onParam = function (e) {
			var t = e.target
			if (t.name === 'calcObj') {
				S.obj = t.value
				S.preset = ''
				renderPresets()
				render()
				return
			}
			if (t.name === 'calcPh') {
				S.ph = Number(t.value)
				render()
				return
			}
			switch (t.id) {
				case 'calcHours':
					S.hours = Number(t.value)
					$('outHours').textContent = S.hours + ' ч'
					render()
					break
				case 'calcKsim':
					S.ksim = Number(t.value)
					$('outKsim').textContent = nf(S.ksim / 100, 2)
					render()
					break
				case 'calcMargin':
					S.margin = Number(t.value)
					$('outMargin').textContent = S.margin + ' %'
					render()
					break
				case 'calcCos':
					S.cos = Number(t.value)
					$('outCos').textContent = nf(S.cos / 100, 2)
					render()
					break
				case 'calcChem':
					S.chem = t.value
					render()
					break
				case 'calcModule':
					S.module = Number(t.value)
					render()
					break
				case 'calcSolar':
					S.solar = t.checked
					$('calcSolarBox').hidden = !S.solar
					render()
					break
				case 'calcPv':
					S.pv = Number(t.value)
					$('outPv').textContent = nf(S.pv, 1) + ' кВт'
					render()
					break
			}
		}
		document.addEventListener('input', onParam)
		document.addEventListener('change', onParam)

		/* пресеты */
		var pr = $('calcPresets')
		if (pr)
			pr.addEventListener('click', function (e) {
				var b = e.target.closest('[data-preset]')
				if (b) applyPreset(b.getAttribute('data-preset'))
			})

		/* таблица приборов */
		var rows = $('calcRows')
		if (rows) {
			rows.addEventListener('input', function (e) {
				var li = e.target.closest('[data-row]')
				if (!li) return
				var r = S.rows.filter(function (x) {
					return x.id === li.getAttribute('data-row')
				})[0]
				if (!r) return
				if (e.target.hasAttribute('data-name')) {
					r.n = e.target.value
					persist()
					return
				}
				if (e.target.hasAttribute('data-w')) {
					var v = Math.max(0, Math.min(30000, Number(e.target.value) || 0))
					r.w = v
					S.preset = ''
					renderPresets()
					render()
					return
				}
			})
			rows.addEventListener('change', function (e) {
				var li = e.target.closest('[data-row]')
				if (!li) return
				var r = S.rows.filter(function (x) {
					return x.id === li.getAttribute('data-row')
				})[0]
				if (!r) return
				if (e.target.hasAttribute('data-on')) {
					r.on = e.target.checked
					li.classList.toggle('is-on', r.on)
					S.preset = ''
					renderPresets()
					var n = S.rows.filter(function (x) {
						return x.on
					}).length
					var nr = S.rows.filter(function (x) {
						return x.on && x.rsv
					}).length
					$('calcRowsCount').textContent = n + ' учтено · ' + nr + ' в резерве'
					render()
					return
				}
				if (e.target.hasAttribute('data-rsv')) {
					r.rsv = e.target.checked
					li.classList.toggle('is-rsv', r.rsv)
					if (r.rsv && !r.on) {
						r.on = true
						var on = li.querySelector('[data-on]')
						if (on) on.checked = true
						li.classList.add('is-on')
					}
					S.preset = ''
					renderPresets()
					var nr2 = S.rows.filter(function (x) {
						return x.on && x.rsv
					}).length
					var n2 = S.rows.filter(function (x) {
						return x.on
					}).length
					$('calcRowsCount').textContent = n2 + ' учтено · ' + nr2 + ' в резерве'
					render()
					return
				}
				if (e.target.hasAttribute('data-surge')) {
					r.s = Number(e.target.value)
					render()
					return
				}
			})
			rows.addEventListener('click', function (e) {
				var li = e.target.closest('[data-row]')
				if (!li) return
				var id = li.getAttribute('data-row')
				var r = S.rows.filter(function (x) {
					return x.id === id
				})[0]
				if (!r) return
				var q = e.target.closest('[data-q]')
				if (q) {
					e.preventDefault()
					r.q = Math.max(1, Math.min(30, r.q + Number(q.getAttribute('data-q'))))
					li.querySelector('.calc-step b').textContent = r.q
					S.preset = ''
					renderPresets()
					render()
					return
				}
				if (e.target.closest('[data-rm]')) {
					e.preventDefault()
					S.rows = S.rows.filter(function (x) {
						return x.id !== id
					})
					S.preset = ''
					renderPresets()
					renderRows()
					render()
					toast('Строка удалена')
				}
			})
		}

		var add = $('calcAddRow')
		if (add)
			add.addEventListener('click', function () {
				S.rows.push({
					id: uid(),
					n: 'Свой прибор',
					w: 500,
					q: 1,
					s: 1,
					on: true,
					rsv: false,
					custom: true,
				})
				S.preset = ''
				renderPresets()
				renderRows()
				render()
				var last = $('calcRows').lastElementChild
				if (last) {
					var inp = last.querySelector('[data-name]')
					if (inp) {
						inp.focus()
						inp.select()
					}
				}
			})
		var bulk = function (fn, msg) {
			S.rows.forEach(fn)
			S.preset = ''
			renderPresets()
			renderRows()
			render()
			toast(msg)
		}
		var aon = $('calcAllOn')
		if (aon)
			aon.addEventListener('click', function () {
				bulk(function (r) {
					r.on = true
				}, 'Все приборы учтены')
			})
		var aoff = $('calcAllOff')
		if (aoff)
			aoff.addEventListener('click', function () {
				bulk(function (r) {
					r.on = false
					r.rsv = false
				}, 'Все приборы сняты')
			})
		var rnone = $('calcReserveNone')
		if (rnone)
			rnone.addEventListener('click', function () {
				bulk(function (r) {
					r.rsv = false
				}, 'Резервная группа очищена')
			})

		/* экспорт */
		var cp = $('calcCopy')
		if (cp)
			cp.addEventListener('click', function () {
				var b = this
				copyText(summary()).then(function () {
					b.textContent = 'Скопировано ✓'
					b.classList.add('calc-mini--done')
					setTimeout(function () {
						b.textContent = 'Скопировать расчёт'
						b.classList.remove('calc-mini--done')
					}, 1800)
				})
			})
		var dl = $('calcDownload')
		if (dl)
			dl.addEventListener('click', function () {
				var blob = new Blob([summary()], { type: 'text/plain;charset=utf-8' })
				var url = URL.createObjectURL(blob)
				var a = document.createElement('a')
				a.href = url
				a.download = 'wordmaster-raschet.txt'
				document.body.appendChild(a)
				a.click()
				document.body.removeChild(a)
				setTimeout(function () {
					URL.revokeObjectURL(url)
				}, 1500)
				toast('Расчёт сохранён в файл')
			})
		var rs = $('calcReset')
		if (rs)
			rs.addEventListener('click', function () {
				S = {
					obj: 'house',
					ph: 1,
					hours: 6,
					ksim: 60,
					margin: 25,
					cos: 95,
					chem: 'lifepo4',
					module: 5.12,
					solar: false,
					pv: 4,
					preset: 'gas',
					rows: defaultRows(),
				}
				syncInputs()
				renderRows()
				render()
				toast('Расчёт сброшен к исходному')
			})

		var send = function (trigger) {
			if (SHOP) SHOP.openOrder(trigger, { comment: summary(), context: summary() })
		}
		var st = $('calcSendTop')
		if (st)
			st.addEventListener('click', function () {
				send(this)
			})

		var go = $('calcGoResult')
		if (go)
			go.addEventListener('click', function () {
				var t = $('calcResult')
				if (!t) return
				var hdr = $('hdr')
				var live = $('calcLive')
				var off =
					(hdr ? hdr.getBoundingClientRect().height : 78) +
					(live ? live.getBoundingClientRect().height : 56) +
					14
				window.scrollTo({
					top: Math.max(0, t.getBoundingClientRect().top + window.scrollY - off),
					behavior: reduced ? 'auto' : 'smooth',
				})
			})

		window.addEventListener('wm:shop-list', function () {
			if (SHOP) SHOP.syncButtons()
		})

		/* липкая строка садится под фактическую высоту шапки */
		var syncLive = function () {
			var hdr = $('hdr'),
				live = $('calcLive')
			if (!hdr || !live) return
			var h = Math.round(hdr.getBoundingClientRect().height)
			live.style.top = h + 'px'
			document.documentElement.style.setProperty(
				'--c-live-h',
				Math.round(live.getBoundingClientRect().height) + 'px',
			)
		}
		syncLive()
		if (window.ResizeObserver) {
			var ro = new ResizeObserver(syncLive)
			var hdr = $('hdr')
			if (hdr) ro.observe(hdr)
			var live = $('calcLive')
			if (live) ro.observe(live)
		}
		window.addEventListener('resize', syncLive)
		window.addEventListener('load', syncLive)
	}

	function start() {
		syncInputs()
		renderRows()
		bind()
		render()
	}
	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start)
	else start()
})()
