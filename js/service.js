/* ==========================================================================
   WORDMASTER · СТРАНИЦА УСЛУГИ
   1) FAQ-аккордеон по паттерну ARIA APG (клавиатура, прогрессивное улучшение)
   2) Липкая навигация по разделам: подсветка активного + точный отступ якорей
   3) Аккуратная замена отсутствующих фото векторной схемой
   Формы (#wmConsultModal / #wmEngineerModal) обслуживает существующий forms.js.
   ========================================================================== */
;(function () {
	'use strict'
	if (window.__wmService) return
	window.__wmService = true

	var root = document.documentElement
	var $ = function (id) {
		return document.getElementById(id)
	}
	var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

	/* ==========================================================================
	   1. FAQ
	   ========================================================================== */
	function initFaq() {
		var host = $('svcFaq')
		if (!host) return

		var items = Array.prototype.slice.call(host.querySelectorAll('.svc-faq__item'))
		var buttons = items.map(function (it) {
			return it.querySelector('.svc-faq__btn')
		})

		function setOpen(item, open) {
			var btn = item.querySelector('.svc-faq__btn')
			if (open) item.setAttribute('data-open', '1')
			else item.removeAttribute('data-open')
			if (btn) btn.setAttribute('aria-expanded', String(open))
		}

		/* без JS все ответы раскрыты; с JS оставляем открытым первый */
		items.forEach(function (it, i) {
			setOpen(it, i === 0)
		})

		host.addEventListener('click', function (e) {
			var btn = e.target.closest('.svc-faq__btn')
			if (!btn) return
			var item = btn.closest('.svc-faq__item')
			if (!item) return
			setOpen(item, btn.getAttribute('aria-expanded') !== 'true')
		})

		host.addEventListener('keydown', function (e) {
			var btn = e.target.closest('.svc-faq__btn')
			if (!btn) return
			var i = buttons.indexOf(btn)
			if (i < 0) return
			var next = -1
			switch (e.key) {
				case 'ArrowDown':
					next = (i + 1) % buttons.length
					break
				case 'ArrowUp':
					next = (i - 1 + buttons.length) % buttons.length
					break
				case 'Home':
					next = 0
					break
				case 'End':
					next = buttons.length - 1
					break
				default:
					return
			}
			e.preventDefault()
			if (buttons[next]) buttons[next].focus()
		})
	}

	/* ==========================================================================
	   2. НАВИГАЦИЯ ПО РАЗДЕЛАМ
	   ========================================================================== */
	var toc = null,
		links = [],
		sections = [],
		tocH = 52

	function headerHeight() {
		var hdr = $('hdr')
		if (hdr && getComputedStyle(hdr).position === 'fixed') {
			return Math.round(hdr.getBoundingClientRect().height)
		}
		return 0
	}

	function measure() {
		var hh = headerHeight()
		tocH = toc ? Math.round(toc.getBoundingClientRect().height) : 0
		root.style.setProperty('--svc-toc-h', tocH + 'px')
		root.style.setProperty('--svc-off', hh + tocH + 14 + 'px')
		if (toc) toc.style.top = hh + 'px'
		return hh + tocH + 14
	}

	function setActive(id) {
		links.forEach(function (a) {
			var on = a.getAttribute('href') === '#' + id
			a.classList.toggle('is-active', on)
			if (on) a.setAttribute('aria-current', 'true')
			else a.removeAttribute('aria-current')
		})
		if (!toc) return
		var active = toc.querySelector('.svc-toc__a.is-active')
		if (!active) return
		var l = active.offsetLeft
		var r = l + active.offsetWidth
		var vl = toc.querySelector('.svc-toc__in').scrollLeft
		var box = toc.querySelector('.svc-toc__in')
		if (l < vl + 8)
			box.scrollTo({ left: Math.max(0, l - 12), behavior: reduced ? 'auto' : 'smooth' })
		else if (r > vl + box.clientWidth - 8)
			box.scrollTo({ left: r - box.clientWidth + 12, behavior: reduced ? 'auto' : 'smooth' })
	}

	function spy() {
		if (!sections.length) return
		var off = headerHeight() + tocH + 20
		var current = ''
		for (var i = 0; i < sections.length; i++) {
			if (sections[i].el.getBoundingClientRect().top - off <= 0) current = sections[i].id
		}
		if (window.innerHeight + window.scrollY >= document.body.scrollHeight - 4) {
			current = sections[sections.length - 1].id
		}
		setActive(current || sections[0].id)
	}

	function initToc() {
		toc = $('svcToc')
		if (!toc) return
		links = Array.prototype.slice.call(toc.querySelectorAll('.svc-toc__a'))
		links.forEach(function (a) {
			var id = (a.getAttribute('href') || '').slice(1)
			var el = id && document.getElementById(id)
			if (el) sections.push({ id: id, el: el })
		})
		measure()
		spy()

		var raf = 0
		window.addEventListener(
			'scroll',
			function () {
				if (raf) return
				raf = requestAnimationFrame(function () {
					raf = 0
					spy()
				})
			},
			{ passive: true },
		)

		if (window.ResizeObserver) {
			var ro = new ResizeObserver(function () {
				measure()
				spy()
			})
			var hdr = $('hdr')
			if (hdr) ro.observe(hdr)
			ro.observe(toc)
		}

		var rt = null
		window.addEventListener('resize', function () {
			clearTimeout(rt)
			rt = setTimeout(function () {
				measure()
				spy()
			}, 120)
		})

		window.addEventListener('load', function () {
			measure()
			spy()
		})
		if (document.fonts && document.fonts.ready) {
			document.fonts.ready.then(function () {
				measure()
				spy()
			})
		}
	}

	/* точный переход по внутренним якорям с учётом шапки и липкой навигации */
	function initAnchors() {
		document.addEventListener('click', function (e) {
			var a = e.target.closest('a[href^="#"]')
			if (!a) return
			var id = (a.getAttribute('href') || '').slice(1)
			if (!id) return
			if (id === 'top') {
				e.preventDefault()
				window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })
				return
			}
			var el = document.getElementById(id)
			if (!el) return
			/* модальные окна и формы не перехватываем */
			if (a.closest('.wfm')) return
			e.preventDefault()
			var off = headerHeight() + tocH + 14
			var y = Math.max(0, el.getBoundingClientRect().top + window.scrollY - off)
			window.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' })
			setActive(id)
			if (history.replaceState) history.replaceState(null, '', '#' + id)
		})
	}

	/* ==========================================================================
	   3. ИЗОБРАЖЕНИЯ
	   Фото лежит поверх векторной схемы. Если файла нет — схема остаётся,
	   страница не показывает «битую» картинку.
	   ========================================================================== */
	function initMedia() {
		var imgs = document.querySelectorAll('.svc-media__img')
		Array.prototype.forEach.call(imgs, function (img) {
			var drop = function () {
				if (img.parentNode) img.parentNode.removeChild(img)
			}
			if (img.complete) {
				if (img.naturalWidth === 0) drop()
				return
			}
			img.addEventListener('error', drop, { once: true })
		})
	}

	/* ==========================================================================
	   СТАРТ
	   ========================================================================== */
	function start() {
		initFaq()
		initToc()
		initAnchors()
		initMedia()
		var hash = location.hash.slice(1)
		if (hash && document.getElementById(hash)) {
			setTimeout(function () {
				var el = document.getElementById(hash)
				var off = headerHeight() + tocH + 14
				window.scrollTo({
					top: Math.max(0, el.getBoundingClientRect().top + window.scrollY - off),
					behavior: 'auto',
				})
				setActive(hash)
			}, 90)
		}
	}

	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start)
	else start()
})()
