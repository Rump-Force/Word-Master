/* ==========================================================================
   WORDMASTER · СТРАНИЦА «КОНТАКТЫ»
   Данные берутся из window.WM_CONTACTS (единый источник).
   Отправка формы: WM_CONTACTS_CONFIG.submitEndpoint → сервер,
   иначе общее хранилище сайта wm-leads-v1 (то же, что у forms.js).
   Защита от спама: honeypot + время заполнения + лимит частоты.
   Шапку, подвал, формы-модалки и другие страницы не изменяет.
   ========================================================================== */
;(function () {
	'use strict'
	if (window.__wmContacts) return
	window.__wmContacts = true

	var D = window.WM_CONTACTS || {}
	var CFG = Object.assign(
		{ submitEndpoint: '', minFillMs: 3000, maxPerWindow: 3, windowMs: 600000 },
		window.WM_CONTACTS_CONFIG || {},
	)
	var LEADS = 'wm-leads-v1'
	var RATE = 'wm-contacts-rate'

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
	var pad = function (n) {
		return String(n).padStart(2, '0')
	}

	/* ==========================================================================
	   1. ПРИВЯЗКА КОНТАКТНЫХ ДАННЫХ
	   ========================================================================== */
	function mailHref(extra) {
		var base = D.emailHref || 'mailto:zakaz@wordmaster.ru'
		var subject = encodeURIComponent(D.emailSubject || 'Обращение с сайта WordMaster')
		var body = encodeURIComponent(
			'Здравствуйте!\n\nОпишите задачу:\n— тип объекта (квартира, дом, бизнес)\n— что должно работать при отключении сети\n— какое оборудование рассматриваете\n\nИмя:\nТелефон:\nГород: ' +
				(D.regionShort || 'Донецк и Макеевка') +
				'\n',
		)
		return base + '?subject=' + subject + '&body=' + body + (extra || '')
	}

	function bindData() {
		document.querySelectorAll('[data-ct-bind]').forEach(function (el) {
			var key = el.getAttribute('data-ct-bind')
			if (D[key] != null && typeof D[key] === 'string') el.textContent = D[key]
		})
		document.querySelectorAll('[data-ct-href]').forEach(function (el) {
			var key = el.getAttribute('data-ct-href')
			if (D[key]) el.setAttribute('href', D[key])
		})
		document.querySelectorAll('[data-ct-mail]').forEach(function (el) {
			el.setAttribute('href', mailHref())
		})
		document.querySelectorAll('[data-ct-copy]').forEach(function (el) {
			var key = el.getAttribute('data-ct-copy')
			if (D[key]) el.setAttribute('data-ct-value', D[key])
		})
	}

	/* ==========================================================================
	   2. СТАТУС ПРИЁМА ЗАЯВОК + НЕДЕЛЯ
	   ========================================================================== */
	var DAYS = [
		{ s: 'Пн', n: 1 },
		{ s: 'Вт', n: 2 },
		{ s: 'Ср', n: 3 },
		{ s: 'Чт', n: 4 },
		{ s: 'Пт', n: 5 },
		{ s: 'Сб', n: 6 },
		{ s: 'Вс', n: 0 },
	]

	function buildWeek() {
		var host = $('ctWeek')
		if (!host) return
		var today = new Date().getDay()
		host.innerHTML = DAYS.map(function (d) {
			return (
				'<li' +
				(d.n === today ? ' class="is-today"' : '') +
				'>' +
				'<i aria-hidden="true"></i><span>' +
				d.s +
				'</span></li>'
			)
		}).join('')
	}

	function paintState() {
		var now = new Date()
		var h = now.getHours()
		var from = D.openFrom == null ? 9 : D.openFrom
		var to = D.openTo == null ? 21 : D.openTo
		var open = h >= from && h < to
		var label = open
			? 'Приём открыт'
			: h < from
				? 'Откроемся в ' + pad(from) + ':00'
				: 'Приём закрыт · с ' + pad(from) + ':00'
		var clock = pad(h) + ':' + pad(now.getMinutes())

		document.querySelectorAll('.ct-state').forEach(function (el) {
			el.setAttribute('data-state', open ? 'open' : 'closed')
			var t = el.querySelector('[data-ct-state-text]')
			if (t) t.textContent = label
			var c = el.querySelector('[data-ct-clock]')
			if (c) c.textContent = clock
		})
	}

	function nextIntake() {
		var from = D.openFrom == null ? 9 : D.openFrom
		var to = D.openTo == null ? 21 : D.openTo
		var now = new Date()
		var t = new Date(now.getTime() + 15 * 60000)
		var h = t.getHours()
		if (h >= to || h < from) {
			if (h >= to) t = new Date(now.getTime() + 864e5)
			t.setHours(from, 15, 0, 0)
			return (
				pad(t.getHours()) +
				':' +
				pad(t.getMinutes()) +
				(t.getDate() !== now.getDate() ? ' (завтра)' : '')
			)
		}
		return pad(t.getHours()) + ':' + pad(t.getMinutes())
	}

	/* ==========================================================================
	   3. КОПИРОВАНИЕ
	   ========================================================================== */
	function copyText(text) {
		if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text)
		return new Promise(function (resolve) {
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
			resolve()
		})
	}

	function paintCopy(el) {
		var done = el.getAttribute('data-done') === '1'
		var i = el.querySelector('.ct-copy__i')
		var ok = el.querySelector('.ct-copy__ok')
		if (i) i.style.display = done ? 'none' : 'block'
		if (ok) ok.style.display = done ? 'block' : 'none'
		var lbl = el.querySelector('[data-ct-copy-label]')
		if (lbl) lbl.textContent = done ? 'Скопировано' : 'Скопировать'
	}

	function bindCopy() {
		document.querySelectorAll('[data-ct-copy]').forEach(paintCopy)
		document.addEventListener('click', function (e) {
			var el = e.target.closest('[data-ct-copy]')
			if (!el) return
			e.preventDefault()
			var value = el.getAttribute('data-ct-value') || el.getAttribute('data-ct-copy')
			copyText(value).then(function () {
				el.setAttribute('data-done', '1')
				paintCopy(el)
				clearTimeout(el.__ctT)
				el.__ctT = setTimeout(function () {
					el.setAttribute('data-done', '0')
					paintCopy(el)
				}, 1700)
			})
		})
	}

	/* ==========================================================================
	   4. ФОРМА
	   ========================================================================== */
	var renderedAt = Date.now()
	var leadText = ''

	function buildTopics() {
		var host = $('ctTopics')
		if (!host || !Array.isArray(D.topics)) return
		host.innerHTML = D.topics
			.map(function (t, i) {
				return (
					'<label class="ct-topic"><input type="radio" name="ctTopic" value="' +
					esc(t.v) +
					'"' +
					(i === 1 ? ' checked' : '') +
					' data-topic-label="' +
					esc(t.t) +
					'"><span>' +
					esc(t.t) +
					'</span></label>'
				)
			})
			.join('')
	}

	function topicLabel() {
		var el = document.querySelector('input[name="ctTopic"]:checked')
		return el ? el.getAttribute('data-topic-label') : 'Консультация'
	}

	function bad(id, on) {
		var g = $(id)
		if (!g) return
		g.classList.toggle('ct-field--bad', !!on)
		var input = g.querySelector('.ct-input')
		if (input) input.setAttribute('aria-invalid', on ? 'true' : 'false')
	}

	function alertBox(text) {
		var el = $('ctFormAlert')
		if (!el) return
		if (text) {
			el.textContent = text
			el.hidden = false
		} else {
			el.hidden = true
			el.textContent = ''
		}
	}

	function maskPhone(input) {
		if (!input) return
		input.addEventListener('input', function () {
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
			bad('gCtPhone', false)
		})
	}

	/* --- антиспам --- */
	function rateRead() {
		try {
			var a = JSON.parse(localStorage.getItem(RATE) || '[]')
			if (!Array.isArray(a)) return []
			var cut = Date.now() - CFG.windowMs
			return a.filter(function (t) {
				return typeof t === 'number' && t > cut
			})
		} catch (e) {
			return []
		}
	}
	function ratePush() {
		try {
			var a = rateRead()
			a.push(Date.now())
			localStorage.setItem(RATE, JSON.stringify(a))
		} catch (e) {}
	}
	function spamReason() {
		var hp = $('ctCompany')
		if (hp && hp.value.trim())
			return 'Заявка отклонена автоматической защитой от спама. Если вы человек — обновите страницу и попробуйте снова или позвоните нам.'
		if (Date.now() - renderedAt < CFG.minFillMs)
			return 'Форма заполнена слишком быстро. Пожалуйста, проверьте данные и отправьте ещё раз.'
		if (rateRead().length >= CFG.maxPerWindow)
			return 'Слишком много заявок за короткое время. Подождите несколько минут или свяжитесь с нами по телефону.'
		return ''
	}

	function storeLead(rec) {
		try {
			var all = JSON.parse(localStorage.getItem(LEADS) || '[]')
			if (!Array.isArray(all)) all = []
			all.unshift(rec)
			localStorage.setItem(LEADS, JSON.stringify(all.slice(0, 60)))
		} catch (e) {}
	}

	function send(rec) {
		if (CFG.submitEndpoint) {
			return fetch(CFG.submitEndpoint, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
				body: JSON.stringify(rec),
			}).then(function (r) {
				if (!r.ok) throw new Error('HTTP ' + r.status)
				storeLead(rec)
				return { remote: true }
			})
		}
		storeLead(rec)
		return Promise.resolve({ remote: false })
	}

	function setStage(stage) {
		var form = $('ctFormStage')
		var done = $('ctDone')
		var isDone = stage === 'done'
		if (form) {
			form.hidden = isDone
			form.style.display = isDone ? 'none' : ''
		}
		if (done) {
			done.hidden = !isDone
			done.style.display = isDone ? 'flex' : 'none'
		}
		var box = document.querySelector('.ct-formwrap__main')
		if (box) box.scrollTop = 0
	}

	function resetForm() {
		var f = $('ctForm')
		if (f) f.reset()
		var ok = $('ctOk')
		if (ok) ok.checked = false
		var hp = $('ctCompany')
		if (hp) hp.value = ''
		var n = $('ctMsgN')
		if (n) n.textContent = '0'
		var sp = $('ctSpin')
		if (sp) sp.classList.remove('is-on')
		var b = $('ctSubmit')
		if (b) b.disabled = false
		var t = $('ctSubmitText')
		if (t) t.textContent = 'Отправить заявку'
		;['gCtName', 'gCtPhone', 'gCtEmail', 'gCtMsg', 'gCtOk'].forEach(function (id) {
			bad(id, false)
		})
		alertBox('')
		buildTopics()
		renderedAt = Date.now()
		setStage('form')
	}

	function initForm() {
		var form = $('ctForm')
		if (!form) return
		buildTopics()

		var name = $('ctName'),
			phone = $('ctPhone'),
			email = $('ctEmail'),
			msg = $('ctMsg'),
			ok = $('ctOk')
		maskPhone(phone)
		if (name)
			name.addEventListener('input', function () {
				if (this.value.trim().length >= 2) bad('gCtName', false)
			})
		if (email)
			email.addEventListener('input', function () {
				bad('gCtEmail', false)
			})
		if (msg)
			msg.addEventListener('input', function () {
				var n = $('ctMsgN')
				if (n) n.textContent = String(this.value.length)
				bad('gCtMsg', false)
			})
		if (ok)
			ok.addEventListener('change', function () {
				if (this.checked) bad('gCtOk', false)
			})

		form.addEventListener('submit', function (e) {
			e.preventDefault()
			alertBox('')

			var valid = true,
				first = null
			if (!name || name.value.trim().length < 2) {
				bad('gCtName', true)
				valid = false
				first = first || name
			}
			if (!phone || phone.value.replace(/\D/g, '').length !== 11) {
				bad('gCtPhone', true)
				valid = false
				first = first || phone
			}
			if (
				email &&
				email.value.trim() &&
				!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim())
			) {
				bad('gCtEmail', true)
				valid = false
				first = first || email
			}
			if (msg && msg.value.length > 1200) {
				bad('gCtMsg', true)
				valid = false
				first = first || msg
			}
			if (!ok || !ok.checked) {
				bad('gCtOk', true)
				valid = false
				first = first || ok
			}
			if (!valid) {
				if (first && first.focus) first.focus()
				return
			}

			var spam = spamReason()
			if (spam) {
				alertBox(spam)
				return
			}

			var btn = $('ctSubmit')
			if (btn) btn.disabled = true
			var st = $('ctSubmitText')
			if (st) st.textContent = 'Отправляем…'
			var sp = $('ctSpin')
			if (sp) sp.classList.add('is-on')

			var now = new Date()
			var no = 'WM-' + now.getFullYear() + '-' + String(1000 + Math.floor(Math.random() * 8999))
			var topic = topicLabel()
			var rec = {
				no: no,
				kind: 'Обращение со страницы контактов',
				name: name.value.trim(),
				phone: phone.value,
				email: email ? email.value.trim() : '',
				topic: topic,
				message: msg ? msg.value.trim() : '',
				region: D.regionShort || 'Донецк и Макеевка',
				created: now.toISOString(),
				source: 'contacts-page',
			}

			leadText =
				'Обращение ' +
				no +
				'\nИмя: ' +
				rec.name +
				'\nТелефон: ' +
				rec.phone +
				(rec.email ? '\nПочта: ' + rec.email : '') +
				'\nТема: ' +
				topic +
				(rec.message ? '\nСообщение: ' + rec.message : '') +
				'\nРегион: ' +
				rec.region +
				'\nСоздано: ' +
				now.toLocaleString('ru-RU')

			send(rec)
				.then(function (res) {
					ratePush()
					var set = function (id, v) {
						var el = $(id)
						if (el) el.textContent = v
					}
					set('ctDoneNo', no)
					set('ctDoneCall', nextIntake())
					set('ctDoneName', rec.name)
					set('ctDonePhone', rec.phone)
					set('ctDoneTopic', topic)
					var row = $('ctDoneMsgRow')
					if (row) {
						row.hidden = !rec.message
						if (rec.message) set('ctDoneMsg', rec.message)
					}
					var hint = $('ctDoneHint')
					if (hint)
						hint.textContent = res.remote
							? 'Заявка ушла на сервер. Копия сохранена в этом браузере — можно скопировать текст и отправить в мессенджер.'
							: 'Обращение сохранено в этом браузере под номером ' +
								no +
								'. Чтобы оно уходило на сервер автоматически, задайте адрес обработчика в WM_CONTACTS_CONFIG.submitEndpoint. Пока можно скопировать текст заявки или позвонить нам.'
					setStage('done')
					var d = $('ctDone')
					if (d) {
						var f = d.querySelector('a,button')
						if (f) f.focus()
					}
					var box = document.querySelector('.ct-formwrap')
					if (box) {
						var off = offset()
						var y = Math.max(0, box.getBoundingClientRect().top + window.scrollY - off)
						if (Math.abs(window.scrollY - y) > 60)
							window.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' })
					}
				})
				.catch(function () {
					alertBox(
						'Не удалось отправить заявку. Проверьте соединение и попробуйте ещё раз или позвоните: ' +
							(D.phone || '+7 (949) 120-38-90') +
							'.',
					)
				})
				.finally(function () {
					if (btn) btn.disabled = false
					if (st) st.textContent = 'Отправить заявку'
					if (sp) sp.classList.remove('is-on')
				})
		})

		var again = $('ctAgain')
		if (again)
			again.addEventListener('click', function () {
				resetForm()
				var n = $('ctName')
				if (n) n.focus()
			})

		var copy = $('ctCopyLead')
		if (copy)
			copy.addEventListener('click', function () {
				var b = this
				copyText(leadText).then(function () {
					b.textContent = 'Скопировано ✓'
					b.classList.add('ct-mini--done')
					setTimeout(function () {
						b.textContent = 'Скопировать заявку'
						b.classList.remove('ct-mini--done')
					}, 1800)
				})
			})
	}

	/* ==========================================================================
	   5. FAQ
	   ========================================================================== */
	function initFaq() {
		var host = $('ctFaq')
		if (!host) return
		document.body.classList.add('ct-js')
		var items = Array.prototype.slice.call(host.querySelectorAll('.ct-faq__i'))
		var buttons = items.map(function (i) {
			return i.querySelector('.ct-faq__b')
		})

		function setOpen(item, open) {
			if (open) item.setAttribute('data-open', '1')
			else item.removeAttribute('data-open')
			var b = item.querySelector('.ct-faq__b')
			if (b) b.setAttribute('aria-expanded', String(open))
		}
		items.forEach(function (i) {
			setOpen(i, i.getAttribute('data-open') === '1')
		})

		host.addEventListener('click', function (e) {
			var b = e.target.closest('.ct-faq__b')
			if (!b) return
			var item = b.closest('.ct-faq__i')
			if (!item) return
			setOpen(item, b.getAttribute('aria-expanded') !== 'true')
		})
		host.addEventListener('keydown', function (e) {
			var b = e.target.closest('.ct-faq__b')
			if (!b) return
			var i = buttons.indexOf(b)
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
	   6. ЯКОРЯ
	   ========================================================================== */
	function headerH() {
		var h = $('hdr')
		if (h && getComputedStyle(h).position === 'fixed')
			return Math.round(h.getBoundingClientRect().height)
		return 0
	}
	function offset() {
		return headerH() + 18
	}

	var FALLBACK = {
		etapy: 'stages.html',
		otzyvy: 'index.html#otzyvy',
		uslugi: 'index.html#uslugi',
		kalkulyator: 'calculator.html',
	}

	function initAnchors() {
		document.addEventListener('click', function (e) {
			var a = e.target.closest('a[href^="#"]')
			if (!a) return
			if (a.closest('.wfm')) return
			var id = (a.getAttribute('href') || '').slice(1)
			if (!id) return
			if (id === 'top') {
				e.preventDefault()
				window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })
				return
			}
			var el = document.getElementById(id)
			if (!el) {
				if (FALLBACK[id]) {
					e.preventDefault()
					window.location.href = FALLBACK[id]
				}
				return
			}
			e.preventDefault()
			var y = Math.max(0, el.getBoundingClientRect().top + window.scrollY - offset())
			window.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' })
			if (history.replaceState) history.replaceState(null, '', '#' + id)
			if (id === 'zayavka') {
				setTimeout(
					function () {
						var n = $('ctName')
						if (n && $('ctFormStage') && !$('ctFormStage').hidden) n.focus({ preventScroll: true })
					},
					reduced ? 0 : 420,
				)
			}
		})
	}

	/* ==========================================================================
	   7. ПОЯВЛЕНИЕ
	   ========================================================================== */
	function initReveal() {
		var els = Array.prototype.slice.call(document.querySelectorAll('.ct-rv'))
		if (!els.length) return
		if (reduced || !('IntersectionObserver' in window)) {
			els.forEach(function (el) {
				el.classList.add('ct-rv--in')
			})
			return
		}
		document.body.classList.add('ct-js')
		var io = new IntersectionObserver(
			function (entries) {
				entries.forEach(function (en) {
					if (!en.isIntersecting) return
					en.target.classList.add('ct-rv--in')
					io.unobserve(en.target)
				})
			},
			{ threshold: 0.06, rootMargin: '0px 0px -5% 0px' },
		)
		els.forEach(function (el) {
			io.observe(el)
		})
	}

	function syncOffsets() {
		document.documentElement.style.setProperty('--c-off', offset() + 'px')
	}

	/* ==========================================================================
	   СТАРТ
	   ========================================================================== */
	function start() {
		bindData()
		buildWeek()
		paintState()
		bindCopy()
		initForm()
		initFaq()
		initAnchors()
		initReveal()
		syncOffsets()
		setStage('form')

		setInterval(paintState, 30000)
		document.addEventListener('visibilitychange', function () {
			if (!document.hidden) paintState()
		})

		var rt = null
		window.addEventListener('resize', function () {
			clearTimeout(rt)
			rt = setTimeout(syncOffsets, 120)
		})
		if (window.ResizeObserver) {
			var h = $('hdr')
			if (h) new ResizeObserver(syncOffsets).observe(h)
		}
		window.addEventListener('load', syncOffsets)
		if (document.fonts && document.fonts.ready) document.fonts.ready.then(syncOffsets)

		var hash = location.hash.slice(1)
		if (hash && document.getElementById(hash)) {
			setTimeout(function () {
				var el = document.getElementById(hash)
				window.scrollTo({
					top: Math.max(0, el.getBoundingClientRect().top + window.scrollY - offset()),
					behavior: 'auto',
				})
			}, 90)
		}
	}

	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start)
	else start()
})()
