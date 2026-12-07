/* ==========================================================================
   WORDMASTER · HEADER
   Закрепление при прокрутке, живой статус приёмки заявок, копирование
   контактов, выезжающая панель, подсветка активного раздела.
   Никаких циклических анимаций и мерцания.
   ========================================================================== */
;(function () {
	'use strict'
	if (window.__wmHeader) return
	window.__wmHeader = true

	var root = document.documentElement
	var $ = function (id) {
		return document.getElementById(id)
	}
	var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

	var hdr = $('hdr')
	var hdrTop = $('hdrTop')
	var spacer = $('hdrSpacer')
	var burger = $('burger')
	var drawer = $('drawer')
	var nav = $('nav')
	if (!hdr) return

	var cfg = {
		sticky: hdr.dataset.sticky !== 'off',
		collapse: hdr.dataset.collapse !== 'off',
		topbar: hdr.dataset.topbar !== 'off',
		open: 9,
		close: 21,
	}

	/* ------------------------------ метрики ------------------------------ */
	function cssNum(name, fallback) {
		var v = parseFloat(getComputedStyle(root).getPropertyValue(name))
		return isNaN(v) ? fallback : v
	}

	function measureFull() {
		var topVisible = cfg.topbar && hdrTop && getComputedStyle(hdrTop).display !== 'none'
		var full =
			(topVisible ? cssNum('--tb-h', 38) : 0) + cssNum('--mb-h', 76) + cssNum('--bus', 2) + 1
		full = Math.round(full)
		root.style.setProperty('--hdr-full', full + 'px')
		if (spacer) spacer.style.height = cfg.sticky ? full + 'px' : '0px'
		return full
	}

	function measureCurrent() {
		var h = Math.round(hdr.getBoundingClientRect().height)
		root.style.setProperty('--hdr-h', h + 'px')
		root.style.setProperty('--anchor-off', (cfg.sticky ? h + 16 : 16) + 'px')
		return h
	}

	function anchorOffset() {
		return cfg.sticky ? Math.round(hdr.getBoundingClientRect().height) + 16 : 16
	}

	/* ------------------------------ статус приёмки ------------------------------ */
	function openState() {
		var h = new Date().getHours()
		if (h >= cfg.open && h < cfg.close) {
			return {
				open: true,
				full: 'Сейчас открыто',
				short: 'Открыто',
				drawer: 'Сейчас открыто · заявки принимаем',
			}
		}
		var next = h < cfg.open ? 'сегодня в ' + cfg.open + ':00' : 'завтра в ' + cfg.open + ':00'
		return {
			open: false,
			full: 'Закрыто · ' + next,
			short: 'Закрыто',
			drawer: 'Сейчас закрыто · откроемся ' + next,
		}
	}

	function paintStatus() {
		var s = openState()
		var badge = $('statusBadge')
		if (badge) badge.dataset.state = s.open ? 'open' : 'closed'
		var full = $('statusFull'),
			short = $('statusShort'),
			dr = $('drawerStatus')
		if (full) full.textContent = s.full
		if (short) short.textContent = s.short
		if (dr) dr.textContent = s.drawer
	}

	/* ------------------------------ копирование ------------------------------ */
	function copyText(text) {
		if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text)
		return new Promise(function (resolve, reject) {
			var ta = document.createElement('textarea')
			ta.value = text
			ta.setAttribute('readonly', '')
			ta.style.position = 'fixed'
			ta.style.top = '-1000px'
			ta.style.opacity = '0'
			document.body.appendChild(ta)
			ta.select()
			var ok = false
			try {
				ok = document.execCommand('copy')
			} catch (e) {
				ok = false
			}
			document.body.removeChild(ta)
			ok ? resolve() : reject(new Error('copy failed'))
		})
	}

	document.addEventListener('click', function (e) {
		var btn = e.target.closest('[data-copy]')
		if (!btn) return
		e.preventDefault()
		var value = btn.getAttribute('data-copy')
		var label = btn.getAttribute('data-copy-label') || 'Значение'
		var base = btn.getAttribute('aria-label') || ''
		copyText(value)
			.then(function () {
				btn.dataset.done = '1'
				btn.setAttribute('aria-label', label + ' скопирован')
				clearTimeout(btn.__copyTimer)
				btn.__copyTimer = setTimeout(function () {
					btn.dataset.done = '0'
					btn.setAttribute('aria-label', base)
				}, 1700)
			})
			.catch(function () {
				btn.dataset.done = '0'
				btn.setAttribute('aria-label', 'Не удалось скопировать — выделите вручную')
				clearTimeout(btn.__copyTimer)
				btn.__copyTimer = setTimeout(function () {
					btn.setAttribute('aria-label', base)
				}, 2200)
			})
	})

	/* ------------------------------ выезжающая панель ------------------------------ */
	var drawerOpen = false
	var lastFocus = null
	var FOCUS =
		'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])'

	function focusables(el) {
		return Array.prototype.slice.call(el.querySelectorAll(FOCUS)).filter(function (n) {
			return n.offsetParent !== null
		})
	}

	function lockBody(on) {
		if (on) {
			var gap = window.innerWidth - root.clientWidth
			document.body.style.paddingRight = gap > 0 ? gap + 'px' : ''
			document.body.classList.add('hdr-locked')
		} else {
			document.body.classList.remove('hdr-locked')
			document.body.style.paddingRight = ''
		}
	}

	function openDrawer() {
		if (!drawer || drawerOpen) return
		drawerOpen = true
		lastFocus = document.activeElement
		measureCurrent()
		paintStatus()
		drawer.classList.add('is-open')
		drawer.setAttribute('aria-hidden', 'false')
		if (burger) {
			burger.setAttribute('aria-expanded', 'true')
			burger.setAttribute('aria-label', 'Закрыть меню и контакты')
		}
		lockBody(true)
		setTimeout(function () {
			var f = focusables(drawer)
			if (f[0]) f[0].focus()
		}, 130)
	}

	function closeDrawer() {
		if (!drawer || !drawerOpen) return
		drawerOpen = false
		drawer.classList.remove('is-open')
		drawer.setAttribute('aria-hidden', 'true')
		if (burger) {
			burger.setAttribute('aria-expanded', 'false')
			burger.setAttribute('aria-label', 'Открыть меню и контакты')
		}
		lockBody(false)
		if (lastFocus && lastFocus.focus) lastFocus.focus()
		lastFocus = null
	}

	if (burger)
		burger.addEventListener('click', function () {
			drawerOpen ? closeDrawer() : openDrawer()
		})
	if (drawer)
		drawer.addEventListener('click', function (e) {
			if (e.target.closest('[data-drawer-close]')) closeDrawer()
		})

	document.addEventListener('keydown', function (e) {
		if (!drawerOpen) return
		if (e.key === 'Escape') {
			e.preventDefault()
			closeDrawer()
			return
		}
		if (e.key === 'Tab' && drawer) {
			var f = focusables(drawer)
			if (!f.length) return
			var first = f[0],
				last = f[f.length - 1]
			if (!drawer.contains(document.activeElement)) {
				first.focus()
				e.preventDefault()
				return
			}
			if (e.shiftKey && document.activeElement === first) {
				last.focus()
				e.preventDefault()
			} else if (!e.shiftKey && document.activeElement === last) {
				first.focus()
				e.preventDefault()
			}
		}
	})

	/* ------------------------------ якоря и активный раздел ------------------------------ */
	var navLinks = nav ? Array.prototype.slice.call(nav.querySelectorAll('.nav__a')) : []
	var drawerLinks = Array.prototype.slice.call(document.querySelectorAll('.dnav__a'))
	var sections = []

	function collectSections() {
		sections = []
		navLinks.forEach(function (a) {
			var id = (a.getAttribute('href') || '').slice(1)
			var el = id && document.getElementById(id)
			if (el) sections.push({ id: id, el: el })
		})
	}

	var activeId = ''
	function setActive(id) {
		if (activeId === id) return
		activeId = id
		navLinks.concat(drawerLinks).forEach(function (a) {
			var on = a.getAttribute('href') === '#' + id
			a.classList.toggle('is-active', on)
			if (on) a.setAttribute('aria-current', 'true')
			else a.removeAttribute('aria-current')
		})
	}

	function spy() {
		if (!sections.length) return
		var off = anchorOffset() + 8
		var best = ''
		for (var i = 0; i < sections.length; i++) {
			if (sections[i].el.getBoundingClientRect().top - off <= 0) best = sections[i].id
		}
		if (window.innerHeight + window.scrollY >= document.body.scrollHeight - 4) {
			best = sections[sections.length - 1].id
		}
		setActive(best)
	}

	function scrollToId(id) {
		if (id === 'top') {
			window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })
			setActive('')
			return true
		}
		var el = document.getElementById(id)
		if (!el) return false
		var y = Math.max(0, el.getBoundingClientRect().top + window.scrollY - anchorOffset())
		window.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' })
		setActive(id)
		return true
	}

	document.addEventListener('click', function (e) {
		var a = e.target.closest('a[href^="#"]')
		if (!a) return
		var id = (a.getAttribute('href') || '').slice(1)
		if (!id) return
		var moved = scrollToId(id)
		if (!moved && id !== 'top') return
		e.preventDefault()
		if (drawerOpen) closeDrawer()
		if (history.replaceState) history.replaceState(null, '', '#' + id)
	})

	/* ------------------------------ прокрутка ------------------------------ */
	var raf = 0
	function onScroll() {
		if (raf) return
		raf = requestAnimationFrame(function () {
			raf = 0
			if (cfg.sticky) hdr.dataset.stuck = window.scrollY > 6 ? 'true' : 'false'
			spy()
		})
	}
	window.addEventListener('scroll', onScroll, { passive: true })

	/* ------------------------------ жизненный цикл ------------------------------ */
	if (window.ResizeObserver) {
		new ResizeObserver(function () {
			measureCurrent()
		}).observe(hdr)
	}

	var resizeTimer = null
	window.addEventListener('resize', function () {
		if (window.innerWidth > 1200 && drawerOpen) closeDrawer()
		clearTimeout(resizeTimer)
		resizeTimer = setTimeout(function () {
			measureFull()
			measureCurrent()
			collectSections()
			spy()
		}, 120)
	})

	function init() {
		measureFull()
		measureCurrent()
		paintStatus()
		collectSections()
		onScroll()
		var hash = location.hash.slice(1)
		if (hash)
			setTimeout(function () {
				scrollToId(hash)
			}, 80)
	}

	init()

	if (document.fonts && document.fonts.ready) {
		document.fonts.ready.then(function () {
			measureFull()
			measureCurrent()
		})
	}
	window.addEventListener('load', function () {
		measureFull()
		measureCurrent()
		collectSections()
		spy()
	})

	setInterval(paintStatus, 30000)

	/* Публичный доступ для будущей наполняемой главной */
	window.WMHeader = {
		measure: function () {
			measureFull()
			measureCurrent()
			collectSections()
			spy()
		},
		openMenu: openDrawer,
		closeMenu: closeDrawer,
		goTo: scrollToId,
	}
})()
