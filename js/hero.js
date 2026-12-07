/* ==========================================================================
   WORDMASTER · HERO
   Статичный ночной квартал, подбор системы с живым расчётом,
   форма консультации с валидацией и сохранением заявки.
   Никаких циклических анимаций, таймеров декора и мерцания.
   ========================================================================== */
;(function () {
	'use strict'
	if (window.__wmHero) return
	window.__wmHero = true

	var $ = function (id) {
		return document.getElementById(id)
	}
	var on = function (id, ev, fn) {
		var e = $(id)
		if (e) e.addEventListener(ev, fn)
		return e
	}
	var txt = function (id, v) {
		var e = $(id)
		if (e) e.textContent = v
	}
	var esc = function (s) {
		return String(s == null ? '' : s)
			.replace(/&/g, '&amp;')
			.replace(/</g, '&lt;')
			.replace(/>/g, '&gt;')
			.replace(/"/g, '&quot;')
	}
	var rub = function (v) {
		return Math.round(v).toLocaleString('ru-RU')
	}
	var nf1 = function (v) {
		return Number(v).toLocaleString('ru-RU', { minimumFractionDigits: 0, maximumFractionDigits: 1 })
	}

	/* ==========================================================================
	   1. НОЧНОЙ КВАРТАЛ — статичная раскладка окон
	   Светящиеся окна = адреса из актов. Остальные — квартал без сети.
	   ========================================================================== */
	var BUILDINGS = [
		{ x: 30, y: 110, w: 150, h: 210, cols: 5, rows: 7 },
		{ x: 196, y: 52, w: 190, h: 268, cols: 6, rows: 9 },
		{ x: 402, y: 144, w: 130, h: 176, cols: 4, rows: 6 },
		{ x: 548, y: 84, w: 172, h: 236, cols: 5, rows: 8 },
	]

	function buildDistrict() {
		var host = $('rvWindows')
		if (!host) return
		var seed = 20260405
		var rnd = function () {
			seed = (seed * 1103515245 + 12345) & 0x7fffffff
			return seed / 0x7fffffff
		}
		var lit = 0,
			parts = []

		BUILDINGS.forEach(function (b) {
			var pad = 12
			var innerW = b.w - pad * 2
			var innerH = b.h - pad * 2 - 6
			var stepX = innerW / b.cols
			var stepY = innerH / b.rows
			var winW = stepX * 0.833
			var winH = stepY * 0.78
			var buildingLit = 0

			for (var r = 0; r < b.rows; r++) {
				for (var c = 0; c < b.cols; c++) {
					var x = (b.x + pad + c * stepX).toFixed(1)
					var y = (b.y + pad + 6 + r * stepY).toFixed(1)
					var w = winW.toFixed(1)
					var h = winH.toFixed(1)
					var isLit = rnd() < 0.245
					if (isLit) {
						buildingLit++
						lit++
					}
					if (isLit) {
						parts.push(
							'<rect x="' +
								(x - 2.5).toFixed(1) +
								'" y="' +
								(y - 2.5).toFixed(1) +
								'" width="' +
								(winW + 5).toFixed(1) +
								'" height="' +
								(winH + 5).toFixed(1) +
								'" rx="3" fill="#FFC46B" opacity=".14"/>',
						)
						parts.push(
							'<rect x="' +
								x +
								'" y="' +
								y +
								'" width="' +
								w +
								'" height="' +
								h +
								'" rx="1.5" fill="#FFC46B"/>',
						)
						parts.push(
							'<rect x="' +
								x +
								'" y="' +
								y +
								'" width="' +
								w +
								'" height="' +
								(winH * 0.34).toFixed(1) +
								'" rx="1.5" fill="#FFE7B8" opacity=".55"/>',
						)
					} else {
						parts.push(
							'<rect x="' +
								x +
								'" y="' +
								y +
								'" width="' +
								w +
								'" height="' +
								h +
								'" rx="1.5" fill="#1E1830"/>',
						)
					}
				}
			}
			/* гарантируем хотя бы два защищённых адреса в каждом доме */
			if (buildingLit < 2) {
				for (var k = 0; k < 2 - buildingLit; k++) {
					var gx = (b.x + pad + ((k * 2) % b.cols) * stepX).toFixed(1)
					var gy = (b.y + pad + 6 + (b.rows - 1 - k) * stepY).toFixed(1)
					parts.push(
						'<rect x="' +
							gx +
							'" y="' +
							gy +
							'" width="' +
							winW.toFixed(1) +
							'" height="' +
							winH.toFixed(1) +
							'" rx="1.5" fill="#FFC46B"/>',
					)
					lit++
				}
			}
		})

		host.innerHTML = parts.join('')
		txt('rvLitCount', lit)
	}

	/* ==========================================================================
	   2. СЛОИ (модалки): один активный, focus-trap, Esc, блокировка скролла
	   ========================================================================== */
	var layers = { picker: $('pickerModal'), consult: $('consultModal') }
	var current = null,
		returnFocus = null
	var FOCUS =
		'a[href],button:not([disabled]),input:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'

	function focusables(el) {
		return Array.prototype.slice.call(el.querySelectorAll(FOCUS)).filter(function (n) {
			return n.offsetParent !== null
		})
	}
	function lockBody(v) {
		if (v) {
			var gap = window.innerWidth - document.documentElement.clientWidth
			document.body.style.paddingRight = gap > 0 ? gap + 'px' : ''
			document.body.classList.add('is-locked')
		} else {
			document.body.classList.remove('is-locked')
			document.body.style.paddingRight = ''
		}
	}
	function openLayer(name, trigger) {
		var el = layers[name]
		if (!el) return
		if (current && current !== name) {
			layers[current].classList.remove('is-open')
			layers[current].setAttribute('aria-hidden', 'true')
		}
		if (!current) returnFocus = trigger || document.activeElement
		current = name
		el.classList.add('is-open')
		el.setAttribute('aria-hidden', 'false')
		lockBody(true)
		setTimeout(function () {
			var f = focusables(el)
			var target = f[1] || f[0]
			if (target) target.focus()
		}, 120)
	}
	function closeLayer() {
		if (!current) return
		var el = layers[current]
		el.classList.remove('is-open')
		el.setAttribute('aria-hidden', 'true')
		current = null
		lockBody(false)
		if (returnFocus && returnFocus.focus) returnFocus.focus()
		returnFocus = null
	}

	Object.keys(layers).forEach(function (k) {
		var el = layers[k]
		if (!el) return
		el.addEventListener('click', function (e) {
			if (e.target === el || e.target.closest('[data-close]')) {
				e.preventDefault()
				closeLayer()
			}
		})
	})
	document.addEventListener('keydown', function (e) {
		if (!current) return
		if (e.key === 'Escape') {
			e.preventDefault()
			closeLayer()
			return
		}
		if (e.key === 'Tab') {
			var f = focusables(layers[current])
			if (!f.length) return
			var a = f[0],
				b = f[f.length - 1]
			if (!layers[current].contains(document.activeElement)) {
				a.focus()
				e.preventDefault()
				return
			}
			if (e.shiftKey && document.activeElement === a) {
				b.focus()
				e.preventDefault()
			} else if (!e.shiftKey && document.activeElement === b) {
				a.focus()
				e.preventDefault()
			}
		}
	})

	/* ==========================================================================
	   3. ПОДБОР СИСТЕМЫ — живой расчёт
	   ========================================================================== */
	var TASKS = [
		{
			v: 'light',
			t: 'Свет и связь',
			n: 'роутер, лампы, зарядки',
			load: 0.35,
			surge: 1.3,
			list: [
				'LED-освещение 4–6 комнат',
				'Роутер и оптический терминал',
				'Зарядки телефонов и ноутбука',
				'Телевизор 60–120 Вт',
			],
		},
		{
			v: 'boiler',
			t: 'Котёл и насосы',
			n: 'отопление не встаёт',
			load: 0.65,
			surge: 2.4,
			list: [
				'Газовый котёл с электроникой',
				'Два циркуляционных насоса',
				'Автоматика и датчики',
				'Свет в котельной и на кухне',
			],
		},
		{
			v: 'home',
			t: 'Весь дом',
			n: 'обычная жизнь без сети',
			load: 1.9,
			surge: 2.0,
			list: [
				'Котёл, насосы, автоматика',
				'Холодильник и морозильник',
				'Свет во всех комнатах',
				'Скважинный насос до 1.1 кВт',
				'Роутер, ТВ, рабочие ноутбуки',
			],
		},
		{
			v: 'biz',
			t: 'Бизнес / серверная',
			n: 'простой недопустим',
			load: 3.2,
			surge: 1.7,
			list: [
				'Серверная стойка и коммутаторы',
				'Кассы и терминалы',
				'Аварийное освещение',
				'Видеонаблюдение и СКУД',
				'Вентиляция оборудования',
			],
		},
	]
	var OBJECTS = [
		{
			v: 'flat',
			t: 'Квартира',
			mult: 0.85,
			note: 'Однофазный ввод, размещение в щите или на лоджии',
		},
		{
			v: 'house',
			t: 'Частный дом',
			mult: 1.0,
			note: 'Возможен трёхфазный ввод и солнечный массив на крыше',
		},
		{ v: 'dacha', t: 'Дача', mult: 0.7, note: 'Часто достаточно автономного инвертора без сети' },
		{
			v: 'office',
			t: 'Офис',
			mult: 1.25,
			note: 'Стоечное исполнение 19″, приоритет на бесперебойность',
		},
	]
	var INV_SIZES = [1, 2, 3, 3.6, 5, 6, 8, 12]
	var INV_PRICE = {
		1: 29000,
		2: 42000,
		3: 62400,
		3.6: 71300,
		5: 93000,
		6: 145000,
		8: 168000,
		12: 246000,
	}
	var MODULE_KWH = 5.12
	var MODULE_PRICE = 138000
	var WORK_PRICE = 55000
	var PV_PRICE_PER_KW = 22000

	var pk = { task: 'home', object: 'house', hours: 6, solar: false }
	try {
		var saved = JSON.parse(localStorage.getItem('wm-hero-picker') || 'null')
		if (
			saved &&
			TASKS.some(function (t) {
				return t.v === saved.task
			}) &&
			OBJECTS.some(function (o) {
				return o.v === saved.object
			})
		) {
			pk.task = saved.task
			pk.object = saved.object
			pk.hours = Math.min(12, Math.max(2, Number(saved.hours) || 6))
			pk.solar = !!saved.solar
		}
	} catch (e) {}

	var lastCalc = null

	function radios(hostId, items, name, key) {
		var host = $(hostId)
		if (!host) return
		host.innerHTML = items
			.map(function (it) {
				return (
					'<span class="opt">' +
					'<input class="opt__in" type="radio" name="' +
					name +
					'" id="' +
					name +
					'-' +
					it.v +
					'" value="' +
					it.v +
					'"' +
					(pk[key] === it.v ? ' checked' : '') +
					'>' +
					'<label class="opt__l" for="' +
					name +
					'-' +
					it.v +
					'"><b>' +
					esc(it.t) +
					'</b>' +
					(it.n ? '<i>' + esc(it.n) + '</i>' : '') +
					'</label>' +
					'</span>'
				)
			})
			.join('')
		host.addEventListener('change', function (e) {
			if (e.target.name !== name) return
			pk[key] = e.target.value
			calc()
		})
	}

	function calc() {
		var task = TASKS.filter(function (t) {
			return t.v === pk.task
		})[0]
		var obj = OBJECTS.filter(function (o) {
			return o.v === pk.object
		})[0]
		var load = Math.round(task.load * obj.mult * 100) / 100

		var need = load * task.surge
		var inv = INV_SIZES[INV_SIZES.length - 1]
		for (var i = 0; i < INV_SIZES.length; i++) {
			if (INV_SIZES[i] >= need) {
				inv = INV_SIZES[i]
				break
			}
		}

		var needKwh = (load * pk.hours) / 0.9
		var modules = Math.max(1, Math.ceil(needKwh / MODULE_KWH))
		var kwh = Math.round(modules * MODULE_KWH * 100) / 100
		var realHours = Math.floor((kwh * 0.9) / load)

		var pvKw = 0
		if (pk.solar) {
			var pvNeed = load * 1.7
			pvKw = Math.max(2, Math.ceil(pvNeed * 2) / 2)
		}

		var total =
			INV_PRICE[inv] + modules * MODULE_PRICE + WORK_PRICE + (pvKw ? pvKw * PV_PRICE_PER_KW : 0)
		var lo = Math.round((total * 0.92) / 1000) * 1000
		var hi = Math.round((total * 1.1) / 1000) * 1000

		lastCalc = {
			task: task,
			object: obj,
			load: load,
			inv: inv,
			modules: modules,
			kwh: kwh,
			hours: realHours,
			pvKw: pvKw,
			lo: lo,
			hi: hi,
		}

		txt('pkInv', nf1(inv) + ' кВт')
		txt('pkInvNote', obj.note)
		var bar = $('pkInvBar')
		if (bar) bar.style.width = Math.min(100, Math.round((need / inv) * 100)) + '%'

		txt('pkBatt', modules + ' × 5.12')
		txt('pkBattKwh', nf1(kwh) + ' кВт·ч LiFePO₄')
		txt('pkHoursReal', '≈ ' + realHours + ' ч')
		txt('pkLoad', 'при нагрузке ' + nf1(load) + ' кВт')
		txt('pkPrice', rub(lo) + ' – ' + rub(hi) + ' ₽')
		txt('pkMode', pk.solar ? 'Гибрид + солнце' : 'Резерв от сети')

		var pvBlock = $('pkPvBlock')
		if (pvBlock) pvBlock.hidden = !pk.solar
		if (pk.solar) txt('pkPv', nf1(pvKw) + ' кВт')

		var loads = $('pkLoads')
		if (loads)
			loads.innerHTML = task.list
				.map(function (l) {
					return '<li>' + esc(l) + '</li>'
				})
				.join('')

		try {
			localStorage.setItem('wm-hero-picker', JSON.stringify(pk))
		} catch (e) {}
	}

	function pickerSummary() {
		if (!lastCalc) return ''
		var c = lastCalc
		return (
			c.task.t +
			' · ' +
			c.object.t +
			' · инвертор ' +
			nf1(c.inv) +
			' кВт · ' +
			c.modules +
			'×5.12 = ' +
			nf1(c.kwh) +
			' кВт·ч · ≈' +
			c.hours +
			' ч' +
			(c.pvKw ? ' · PV ' + nf1(c.pvKw) + ' кВт' : '') +
			' · ориентир ' +
			rub(c.lo) +
			'–' +
			rub(c.hi) +
			' ₽'
		)
	}

	function initPicker() {
		radios('pkTask', TASKS, 'pkTask', 'task')
		radios('pkObject', OBJECTS, 'pkObject', 'object')

		var hrs = $('pkHours')
		if (hrs) {
			hrs.value = pk.hours
			txt('pkHoursOut', pk.hours + ' ч')
			hrs.addEventListener('input', function () {
				pk.hours = Number(this.value)
				txt('pkHoursOut', pk.hours + ' ч')
				calc()
			})
		}
		var sol = $('pkSolar')
		if (sol) {
			sol.checked = pk.solar
			sol.addEventListener('change', function () {
				pk.solar = this.checked
				calc()
			})
		}

		on('pkReset', 'click', function () {
			pk = { task: 'home', object: 'house', hours: 6, solar: false }
			;['pkTask-home', 'pkObject-house'].forEach(function (id) {
				var e = $(id)
				if (e) e.checked = true
			})
			if (hrs) hrs.value = 6
			if (sol) sol.checked = false
			txt('pkHoursOut', '6 ч')
			calc()
		})

		on('pkSend', 'click', function (e) {
			attached = pickerSummary()
			showAttach()
			var note = $('csNote')
			if (note && !note.value.trim()) note.value = 'Интересует система: ' + attached
			openLayer('consult', e.currentTarget)
		})

		calc()
	}

	/* ==========================================================================
	   4. КОНСУЛЬТАЦИЯ
	   ========================================================================== */
	var attached = ''

	function showAttach() {
		var box = $('csAttach')
		if (!box) return
		box.hidden = !attached
		if (attached) txt('csAttachText', attached)
	}

	function initConsult() {
		var name = $('csName'),
			phone = $('csPhone'),
			ok = $('csOk'),
			form = $('csForm')

		if (phone)
			phone.addEventListener('input', function () {
				var v = this.value.replace(/\D/g, '')
				if (!v) {
					this.value = ''
					return
				}
				if (v[0] === '8') v = '7' + v.slice(1)
				else if (v[0] !== '7') v = '7' + v
				v = v.slice(0, 11)
				var f = '+7'
				if (v.length > 1) f += ' (' + v.slice(1, 4)
				if (v.length >= 4) f += ') '
				if (v.length > 4) f += v.slice(4, 7)
				if (v.length >= 7) f += '-' + v.slice(7, 9)
				if (v.length >= 9) f += '-' + v.slice(9, 11)
				this.value = f
				var g = $('gPhone')
				if (g) g.classList.remove('field--bad')
				this.classList.remove('input--bad')
			})
		if (name)
			name.addEventListener('input', function () {
				if (this.value.trim().length >= 2) {
					var g = $('gName')
					if (g) g.classList.remove('field--bad')
					this.classList.remove('input--bad')
				}
			})
		if (ok)
			ok.addEventListener('change', function () {
				if (this.checked) {
					var g = $('gOk')
					if (g) g.classList.remove('field--bad')
				}
			})

		on('csAttachRemove', 'click', function () {
			attached = ''
			showAttach()
		})

		var leadText = ''

		if (form)
			form.addEventListener('submit', function (e) {
				e.preventDefault()
				var valid = true,
					first = null
				if (!name || name.value.trim().length < 2) {
					var g1 = $('gName')
					if (g1) g1.classList.add('field--bad')
					if (name) name.classList.add('input--bad')
					valid = false
					first = first || name
				}
				if (!phone || phone.value.replace(/\D/g, '').length !== 11) {
					var g2 = $('gPhone')
					if (g2) g2.classList.add('field--bad')
					if (phone) phone.classList.add('input--bad')
					valid = false
					first = first || phone
				}
				if (!ok || !ok.checked) {
					var g3 = $('gOk')
					if (g3) g3.classList.add('field--bad')
					valid = false
					first = first || ok
				}
				if (!valid) {
					if (first && first.focus) first.focus()
					return
				}

				var btn = $('csSubmit')
				if (btn) btn.disabled = true
				txt('csSubmitText', 'Формируем наряд…')

				var now = new Date()
				var no = 'WM-' + now.getFullYear() + '-' + String(1000 + Math.floor(Math.random() * 8999))
				var note = $('csNote')
				var taskLabel =
					attached ||
					(lastCalc ? lastCalc.task.t + ' · ' + lastCalc.object.t : 'Консультация инженера')

				leadText =
					'Заявка ' +
					no +
					'\n' +
					'Имя: ' +
					name.value.trim() +
					'\n' +
					'Телефон: ' +
					phone.value +
					'\n' +
					'Задача: ' +
					taskLabel +
					'\n' +
					(note && note.value.trim() ? 'Комментарий: ' + note.value.trim() + '\n' : '') +
					'Регион: Донецк / Макеевка\n' +
					'Создана: ' +
					now.toLocaleString('ru-RU')

				var record = {
					no: no,
					name: name.value.trim(),
					phone: phone.value,
					task: taskLabel,
					note: note ? note.value.trim() : '',
					created: now.toISOString(),
				}
				try {
					var all = JSON.parse(localStorage.getItem('wm-hero-leads') || '[]')
					all.unshift(record)
					localStorage.setItem('wm-hero-leads', JSON.stringify(all.slice(0, 30)))
				} catch (err) {}

				setTimeout(function () {
					if (btn) btn.disabled = false
					txt('csSubmitText', 'Отправить заявку')
					txt('csNo', no)
					txt('csDoneName', record.name)
					txt('csDonePhone', record.phone)
					txt('csDoneTask', record.task)
					var fw = $('csFormWrap'),
						dn = $('csDone')
					if (fw) fw.hidden = true
					if (dn) dn.hidden = false
					if (dn) {
						var f = dn.querySelector('a,button')
						if (f) f.focus()
					}
				}, 550)
			})

		on('csCopy', 'click', function () {
			var btn = this
			var done = function () {
				btn.textContent = 'Скопировано ✓'
				btn.classList.add('mini--done')
				setTimeout(function () {
					btn.textContent = 'Скопировать заявку'
					btn.classList.remove('mini--done')
				}, 1800)
			}
			if (navigator.clipboard && window.isSecureContext)
				navigator.clipboard.writeText(leadText).then(done, done)
			else {
				var ta = document.createElement('textarea')
				ta.value = leadText
				ta.style.position = 'fixed'
				ta.style.top = '-1000px'
				ta.style.opacity = '0'
				document.body.appendChild(ta)
				ta.select()
				try {
					document.execCommand('copy')
				} catch (e) {}
				document.body.removeChild(ta)
				done()
			}
		})

		on('csClose', 'click', function () {
			closeLayer()
			setTimeout(function () {
				if (form) form.reset()
				if (ok) ok.checked = false
				attached = ''
				showAttach()
				var fw = $('csFormWrap'),
					dn = $('csDone')
				if (fw) fw.hidden = false
				if (dn) dn.hidden = true
				;['gName', 'gPhone', 'gOk'].forEach(function (id) {
					var g = $(id)
					if (g) g.classList.remove('field--bad')
				})
				;['csName', 'csPhone'].forEach(function (id) {
					var i = $(id)
					if (i) i.classList.remove('input--bad')
				})
			}, 240)
		})
	}

	/* ==========================================================================
	   5. CTA
	   ========================================================================== */
	function initCta() {
		document.addEventListener('click', function (e) {
			var a = e.target.closest('[data-open]')
			if (!a) return
			e.preventDefault()
			var which = a.getAttribute('data-open')
			if (which === 'consult') showAttach()
			openLayer(which, a)
		})
	}

	/* ==========================================================================
	   СТАРТ
	   ========================================================================== */
	function start() {
		buildDistrict()
		initPicker()
		initConsult()
		initCta()
	}
	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start)
	else start()
})()
