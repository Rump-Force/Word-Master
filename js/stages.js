/* ==========================================================================
   WORDMASTER · СТРАНИЦА «ЭТАПЫ РАБОТЫ»
   Навигатор этапов с текущим состоянием, заполнение линии по прокрутке,
   спокойное появление блоков, интерактивный чек-лист подготовки.
   Шапку, формы и подвал не затрагивает.
   ========================================================================== */
;(function () {
	'use strict'
	if (window.__wmStages) return
	window.__wmStages = true

	var root = document.documentElement
	var body = document.body
	var $ = function (id) {
		return document.getElementById(id)
	}
	var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

	var STAGES = [
		{ n: 1, t: 'Заявка' },
		{ n: 2, t: 'Подбор' },
		{ n: 3, t: 'Расчёт' },
		{ n: 4, t: 'Согласование' },
		{ n: 5, t: 'Поставка' },
		{ n: 6, t: 'Монтаж' },
		{ n: 7, t: 'Сдача' },
	]

	var rail = $('stRail')
	var railList = $('stRailList')
	var railBar = $('stRailBar')
	var railCount = $('stRailCount')
	var spineFill = $('stSpineFill')
	var line = document.querySelector('.st-line')
	var steps = Array.prototype.slice.call(document.querySelectorAll('.st-step'))
	var buttons = []

	/* ------------------------------ отступы ------------------------------ */
	function headerH() {
		var h = $('hdr')
		if (h && getComputedStyle(h).position === 'fixed')
			return Math.round(h.getBoundingClientRect().height)
		return 0
	}
	function railH() {
		return rail ? Math.round(rail.getBoundingClientRect().height) : 0
	}
	function offset() {
		return headerH() + railH() + 16
	}

	function syncOffsets() {
		var hh = headerH()
		if (rail) rail.style.top = hh + 'px'
		root.style.setProperty('--st-rail-h', railH() + 'px')
		root.style.setProperty('--st-off', offset() + 'px')
	}

	/* ------------------------------ навигатор ------------------------------ */
	function buildRail() {
		if (!railList) return
		railList.innerHTML = STAGES.map(function (s) {
			var num = s.n < 10 ? '0' + s.n : String(s.n)
			return (
				'<button type="button" class="st-rail__b" data-go="' +
				s.n +
				'">' +
				'<i>' +
				num +
				'</i><span>' +
				s.t +
				'</span></button>'
			)
		}).join('')
		buttons = Array.prototype.slice.call(railList.querySelectorAll('[data-go]'))

		railList.addEventListener('click', function (e) {
			var b = e.target.closest('[data-go]')
			if (!b) return
			var el = $('st-' + b.getAttribute('data-go'))
			if (!el) return
			var y = Math.max(0, el.getBoundingClientRect().top + window.scrollY - offset())
			window.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' })
		})
	}

	var activeN = 0
	function paintRail(n) {
		if (n === activeN) return
		activeN = n
		buttons.forEach(function (b) {
			var v = Number(b.getAttribute('data-go'))
			b.classList.toggle('is-active', v === n)
			b.classList.toggle('is-done', v < n)
			if (v === n) b.setAttribute('aria-current', 'step')
			else b.removeAttribute('aria-current')
		})
		steps.forEach(function (li) {
			var v = Number(li.getAttribute('data-step'))
			li.classList.toggle('is-current', v === n)
			li.classList.toggle('is-past', v < n)
		})
		if (railCount) {
			var cur = n < 10 ? '0' + n : String(n)
			railCount.textContent = cur + ' / 07'
		}
		var act = railList && railList.querySelector('.is-active')
		if (act && railList) {
			var l = act.offsetLeft,
				r = l + act.offsetWidth
			var vl = railList.scrollLeft,
				vw = railList.clientWidth
			if (l < vl + 8)
				railList.scrollTo({ left: Math.max(0, l - 12), behavior: reduced ? 'auto' : 'smooth' })
			else if (r > vl + vw - 8)
				railList.scrollTo({ left: r - vw + 12, behavior: reduced ? 'auto' : 'smooth' })
		}
	}

	/* ------------------------------ прокрутка ------------------------------ */
	function onScroll() {
		if (!steps.length) return
		var off = offset() + 24
		var n = 0
		for (var i = 0; i < steps.length; i++) {
			if (steps[i].getBoundingClientRect().top - off <= 0)
				n = Number(steps[i].getAttribute('data-step'))
		}
		if (!n) {
			var first = steps[0].getBoundingClientRect()
			if (first.top < window.innerHeight) n = 1
		}
		if (n) paintRail(n)

		if (line && spineFill) {
			var box = line.getBoundingClientRect()
			var total = box.height
			var passed = Math.min(Math.max(off + 40 - box.top, 0), total)
			var pct = total > 0 ? (passed / total) * 100 : 0
			spineFill.style.height = pct + '%'
			if (railBar) railBar.style.width = pct + '%'
		}
	}

	var raf = 0
	function schedule() {
		if (raf) return
		raf = requestAnimationFrame(function () {
			raf = 0
			onScroll()
		})
	}

	/* ------------------------------ появление ------------------------------ */
	function initReveal() {
		var els = Array.prototype.slice.call(document.querySelectorAll('.st-rv'))
		if (!els.length) return
		if (reduced || !('IntersectionObserver' in window)) {
			els.forEach(function (el) {
				el.classList.add('st-rv--in')
			})
			return
		}
		body.classList.add('st-js')
		var io = new IntersectionObserver(
			function (entries) {
				entries.forEach(function (en) {
					if (!en.isIntersecting) return
					en.target.classList.add('st-rv--in')
					io.unobserve(en.target)
				})
			},
			{ threshold: 0.06, rootMargin: '0px 0px -5% 0px' },
		)
		els.forEach(function (el) {
			io.observe(el)
		})
	}

	/* ------------------------------ чек-лист ------------------------------ */
	var PREP_KEY = 'wm-stages-prep'
	var PREP_LABEL = {
		area: 'Примерная площадь помещения или дома',
		gear: 'Информация о том, какое оборудование требуется',
		photo: 'Фотографии помещения или существующей системы',
		wishes: 'Пожелания и дополнительные требования',
	}
	var MSG = [
		'Ничего не отмечено — это нормально. Обращайтесь как есть, разберёмся вместе.',
		'Один пункт из четырёх. Этого уже достаточно для первого разговора.',
		'Половина готова. Инженер быстрее сориентируется по вашей задаче.',
		'Почти всё собрано. Осталось уточнить детали — и можно переходить к расчёту.',
		'Всё готово. Отправляйте заявку — первый этап пройдёт максимально быстро.',
	]

	function initPrep() {
		var host = $('stPrepList')
		if (!host) return
		var boxes = Array.prototype.slice.call(host.querySelectorAll('[data-prep]'))
		var count = $('stPrepCount'),
			bar = $('stPrepBar'),
			msg = $('stPrepMsg')

		var saved = {}
		try {
			saved = JSON.parse(localStorage.getItem(PREP_KEY) || '{}') || {}
		} catch (e) {
			saved = {}
		}
		boxes.forEach(function (b) {
			if (saved[b.getAttribute('data-prep')]) b.checked = true
		})

		function paint() {
			var n = boxes.filter(function (b) {
				return b.checked
			}).length
			if (count) count.textContent = n + ' / 4'
			if (bar) bar.style.width = (n / boxes.length) * 100 + '%'
			if (msg) msg.textContent = MSG[n] || MSG[0]
			var state = {}
			boxes.forEach(function (b) {
				state[b.getAttribute('data-prep')] = b.checked
			})
			try {
				localStorage.setItem(PREP_KEY, JSON.stringify(state))
			} catch (e) {}
		}

		host.addEventListener('change', paint)
		paint()

		var copy = $('stPrepCopy')
		if (copy)
			copy.addEventListener('click', function () {
				var text =
					'Что подготовить перед обращением в WordMaster:\n' +
					boxes
						.map(function (b) {
							var k = b.getAttribute('data-prep')
							return (b.checked ? '[✓] ' : '[ ] ') + PREP_LABEL[k]
						})
						.join('\n') +
					'\n\nОтсутствие этих данных не мешает первому обращению.' +
					'\nWordMaster · +7 (949) 120-38-90 · Донецк — Макеевка'

				var btn = this
				var done = function () {
					btn.textContent = 'Скопировано ✓'
					btn.classList.add('st-mini--done')
					setTimeout(function () {
						btn.textContent = 'Скопировать список'
						btn.classList.remove('st-mini--done')
					}, 1800)
				}
				if (navigator.clipboard && window.isSecureContext) {
					navigator.clipboard.writeText(text).then(done, done)
				} else {
					var ta = document.createElement('textarea')
					ta.value = text
					ta.setAttribute('readonly', '')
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
	}

	/* ------------------------------ старт ------------------------------ */
	function start() {
		buildRail()
		syncOffsets()
		initReveal()
		initPrep()
		onScroll()

		window.addEventListener('scroll', schedule, { passive: true })

		var rt = null
		window.addEventListener('resize', function () {
			clearTimeout(rt)
			rt = setTimeout(function () {
				syncOffsets()
				onScroll()
			}, 120)
		})

		if (window.ResizeObserver) {
			var ro = new ResizeObserver(function () {
				syncOffsets()
				schedule()
			})
			var h = $('hdr')
			if (h) ro.observe(h)
			if (rail) ro.observe(rail)
			if (line) ro.observe(line)
		}

		window.addEventListener('load', function () {
			syncOffsets()
			onScroll()
		})
		if (document.fonts && document.fonts.ready) {
			document.fonts.ready.then(function () {
				syncOffsets()
				onScroll()
			})
		}
	}

	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start)
	else start()
})()
