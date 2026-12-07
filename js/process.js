/* ==========================================================================
   WORDMASTER · СТРАНИЦА «ЭТАПЫ РАБОТЫ»
   Подсветка этапов по мере прокрутки и «протекание» линии, как ток по цепи.
   При prefers-reduced-motion всё показывается сразу, без движения.
   Формы (#wmConsultModal / #wmEngineerModal) обслуживает существующий forms.js.
   ========================================================================== */
;(function () {
	'use strict'
	if (window.__wmProcess) return
	window.__wmProcess = true

	var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
	var stages = Array.prototype.slice.call(document.querySelectorAll('.prc-stage'))
	var timeline = document.querySelector('.prc-timeline')
	if (!stages.length) return

	/* при отключённой анимации показываем всё сразу */
	if (reduced || !('IntersectionObserver' in window)) {
		stages.forEach(function (s) {
			s.classList.add('is-visible')
			var node = s.querySelector('.prc-stage__node')
			if (node) node.classList.add('is-lit')
		})
		if (timeline) timeline.style.setProperty('--prc-fill', '100%')
		return
	}

	/* появление карточек и зажигание узлов */
	var io = new IntersectionObserver(
		function (entries) {
			entries.forEach(function (en) {
				if (!en.isIntersecting) return
				en.target.classList.add('is-visible')
				var node = en.target.querySelector('.prc-stage__node')
				if (node) node.classList.add('is-lit')
				io.unobserve(en.target)
			})
		},
		{ threshold: 0.22, rootMargin: '0px 0px -8% 0px' },
	)
	stages.forEach(function (s) {
		io.observe(s)
	})

	/* заполнение линии по мере прокрутки */
	var ticking = false
	function updateFill() {
		ticking = false
		if (!timeline) return
		var rect = timeline.getBoundingClientRect()
		if (!rect.height) return
		var trigger = window.innerHeight * 0.62
		var passed = trigger - rect.top
		var p = Math.max(0, Math.min(1, passed / rect.height))
		timeline.style.setProperty('--prc-fill', (p * 100).toFixed(1) + '%')
	}
	function onScroll() {
		if (!ticking) {
			ticking = true
			requestAnimationFrame(updateFill)
		}
	}
	window.addEventListener('scroll', onScroll, { passive: true })
	window.addEventListener('resize', onScroll)
	window.addEventListener('load', onScroll)
	updateFill()
})()
