/* WORDMASTER · подвал: год, статус приёмки, копирование, «Наверх» */
;(function () {
	'use strict'
	if (window.__wmFooter) return
	window.__wmFooter = true

	var $ = function (id) {
		return document.getElementById(id)
	}

	/* иконка ↔ галочка: инлайн-стиль, чтобы не зависеть от порядка CSS */
	function paintCopy(btn) {
		var done = btn.dataset.done === '1'
		var i = btn.querySelector('.ft-copy__i')
		var ok = btn.querySelector('.ft-copy__ok')
		if (i) i.style.display = done ? 'none' : 'block'
		if (ok) ok.style.display = done ? 'block' : 'none'
	}

	function status() {
		var d = new Date(),
			h = d.getHours(),
			open = h >= 9 && h < 21
		var b = $('ftStatus')
		if (b) b.dataset.state = open ? 'open' : 'closed'
		var t = $('ftStatusText')
		if (t) t.textContent = open ? 'Сейчас открыто' : 'Закрыто · откроемся в 9:00'
		var c = $('ftClock')
		if (c)
			c.textContent = String(h).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0')
	}

	function copy(text) {
		if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text)
		var ta = document.createElement('textarea')
		ta.value = text
		ta.style.position = 'fixed'
		ta.style.opacity = '0'
		document.body.appendChild(ta)
		ta.select()
		try {
			document.execCommand('copy')
		} catch (e) {}
		document.body.removeChild(ta)
		return Promise.resolve()
	}

	document.addEventListener('click', function (e) {
		var btn = e.target.closest('[data-ft-copy]')
		if (btn) {
			copy(btn.dataset.ftCopy).then(function () {
				btn.dataset.done = '1'
				paintCopy(btn)
				clearTimeout(btn.__t)
				btn.__t = setTimeout(function () {
					btn.dataset.done = '0'
					paintCopy(btn)
				}, 1600)
			})
			return
		}
		if (e.target.closest('#ftTop')) {
			var soft = !matchMedia('(prefers-reduced-motion: reduce)').matches
			window.scrollTo({ top: 0, behavior: soft ? 'smooth' : 'auto' })
		}
	})

	function start() {
		var y = $('ftYear')
		if (y) y.textContent = new Date().getFullYear()
		document.querySelectorAll('[data-ft-copy]').forEach(paintCopy)
		status()
		setInterval(status, 60000)
	}

	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start)
	else start()
})()
