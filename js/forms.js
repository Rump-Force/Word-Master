/* ==========================================================================
   WORDMASTER · ДВЕ НЕЗАВИСИМЫЕ ФОРМЫ
   «Вызвать инженера»     — имя, телефон, комментарий, согласие
   «Получить консультацию» — способ связи, темы, объект, время
   --------------------------------------------------------------------------
   Стадия окна («форма» / «успех») управляется одной функцией setStage().
   Экран успеха скрыт классом по умолчанию и получает .is-shown только
   после реальной отправки — надписи не могут просвечивать в форме.
   ========================================================================== */
;(function () {
	'use strict'
	if (window.__wmForms) return
	window.__wmForms = true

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
	var STORE = 'wm-leads-v1'

	/* ------------------------------ КОНФИГ ОКОН ------------------------------ */
	var CFG = {
		engineer: {
			modal: 'wmEngineerModal',
			form: 'engForm',
			wrap: 'engFormWrap',
			done: 'engDone',
			name: 'engName',
			phone: 'engPhone',
			note: 'engNote',
			ok: 'engOk',
			btn: 'engSubmit',
			label: 'engSubmitText',
			spin: 'engSpin',
			chars: 'engChars',
			idle: 'Вызвать инженера',
			busy: 'Вызываем инженера…',
			gName: 'gEngName',
			gPhone: 'gEngPhone',
			gOk: 'gEngOk',
			copy: 'engCopy',
			close: 'engClose',
			doneNo: 'engDoneNo',
			doneName: 'engDoneName',
			donePhone: 'engDonePhone',
			doneCall: 'engDoneCall',
		},
		consult: {
			modal: 'wmConsultModal',
			form: 'conForm',
			wrap: 'conFormWrap',
			done: 'conDone',
			name: 'conName',
			phone: 'conPhone',
			note: 'conNote',
			ok: 'conOk',
			btn: 'conSubmit',
			label: 'conSubmitText',
			spin: 'conSpin',
			chars: 'conChars',
			idle: 'Получить консультацию',
			busy: 'Отправляем…',
			gName: 'gConName',
			gPhone: 'gConPhone',
			gOk: 'gConOk',
			gTopics: 'gConTopics',
			copy: 'conCopy',
			close: 'conClose',
			doneNo: 'conDoneNo',
			doneName: 'conDoneName',
			donePhone: 'conDonePhone',
			doneWay: 'conDoneWay',
			doneSummary: 'conDoneSummary',
		},
	}

	var modals = { engineer: $(CFG.engineer.modal), consult: $(CFG.consult.modal) }
	var current = null,
		lastFocus = null
	var FOCUS =
		'a[href],button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])'

	function focusables(el) {
		return Array.prototype.slice.call(el.querySelectorAll(FOCUS)).filter(function (n) {
			return n.offsetParent !== null
		})
	}

	/* ------------------------------ СТАДИЯ ОКНА ------------------------------ */
	function setStage(name, stage) {
		var c = CFG[name]
		var wrap = $(c.wrap),
			done = $(c.done)
		var isDone = stage === 'done'
		if (wrap) {
			wrap.hidden = isDone
			wrap.style.display = isDone ? 'none' : ''
		}
		if (done) {
			done.hidden = !isDone
			done.classList.toggle('is-shown', isDone)
			done.style.display = isDone ? 'flex' : 'none'
		}
	}

	function lock(v) {
		if (v) {
			var gap = window.innerWidth - document.documentElement.clientWidth
			document.body.style.paddingRight = gap > 0 ? gap + 'px' : ''
			document.body.classList.add('wf-locked')
		} else {
			document.body.classList.remove('wf-locked')
			document.body.style.paddingRight = ''
		}
	}

	function open(name, trigger) {
		var el = modals[name]
		if (!el || current === name) return
		if (current && modals[current]) {
			modals[current].classList.remove('is-open')
			modals[current].setAttribute('aria-hidden', 'true')
		}
		if (!current) lastFocus = trigger || document.activeElement
		current = name
		setStage(name, 'form')
		el.classList.add('is-open')
		el.setAttribute('aria-hidden', 'false')
		lock(true)
		setTimeout(function () {
			var f = focusables(el)
			var target = f[1] || f[0]
			if (target) target.focus()
		}, 120)
	}

	function close() {
		if (!current) return
		var name = current,
			el = modals[name]
		el.classList.remove('is-open')
		el.setAttribute('aria-hidden', 'true')
		current = null
		lock(false)
		if (lastFocus && lastFocus.focus) lastFocus.focus()
		lastFocus = null
		setTimeout(function () {
			resetForm(name)
		}, 260)
	}

	Object.keys(modals).forEach(function (k) {
		var el = modals[k]
		if (!el) return
		el.addEventListener('click', function (e) {
			if (e.target === el || e.target.closest('[data-wf-close]')) {
				e.preventDefault()
				close()
			}
		})
	})

	document.addEventListener('click', function (e) {
		var t = e.target.closest('[data-form]')
		if (!t) return
		e.preventDefault()
		open(t.getAttribute('data-form'), t)
	})

	document.addEventListener('keydown', function (e) {
		if (!current) return
		if (e.key === 'Escape') {
			e.preventDefault()
			close()
			return
		}
		if (e.key === 'Tab') {
			var f = focusables(modals[current])
			if (!f.length) return
			var a = f[0],
				b = f[f.length - 1]
			if (!modals[current].contains(document.activeElement)) {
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

	/* ------------------------------ ОБЩЕЕ ------------------------------ */
	function clearBad(id) {
		var e = $(id)
		if (e) e.classList.remove('wf--bad')
	}
	function setBad(id) {
		var e = $(id)
		if (e) e.classList.add('wf--bad')
	}

	function maskPhone(input, groupId) {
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
			clearBad(groupId)
		})
	}
	function bindName(input, groupId) {
		if (!input) return
		input.addEventListener('input', function () {
			if (this.value.trim().length >= 2) clearBad(groupId)
		})
	}
	function bindNote(input, counterId) {
		if (!input) return
		input.addEventListener('input', function () {
			txt(counterId, String(this.value.length))
		})
	}
	function bindOk(input, groupId) {
		if (!input) return
		input.addEventListener('change', function () {
			if (this.checked) clearBad(groupId)
		})
	}

	function callTime() {
		var now = new Date()
		var t = new Date(now.getTime() + 15 * 60000)
		var h = t.getHours()
		if (h >= 21 || h < 9) {
			t = new Date(now.getTime() + 864e5)
			t.setHours(9, 15, 0, 0)
		}
		return String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0')
	}

	function saveLead(rec) {
		var no =
			'WM-' + new Date().getFullYear() + '-' + String(1000 + Math.floor(Math.random() * 8999))
		rec.no = no
		rec.created = new Date().toISOString()
		try {
			var all = JSON.parse(localStorage.getItem(STORE) || '[]')
			if (!Array.isArray(all)) all = []
			all.unshift(rec)
			localStorage.setItem(STORE, JSON.stringify(all.slice(0, 40)))
		} catch (e) {}
		return no
	}

	function copyBtn(btn, text, idle) {
		if (!btn) return
		btn.addEventListener('click', function () {
			var done = function () {
				btn.textContent = 'Скопировано ✓'
				btn.classList.add('wfm__mini--done')
				setTimeout(function () {
					btn.textContent = idle
					btn.classList.remove('wfm__mini--done')
				}, 1800)
			}
			if (navigator.clipboard && window.isSecureContext)
				navigator.clipboard.writeText(text()).then(done, done)
			else {
				var ta = document.createElement('textarea')
				ta.value = text()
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

	function resetForm(name) {
		var c = CFG[name]
		var f = $(c.form)
		if (f) f.reset()
		var ok = $(c.ok)
		if (ok) ok.checked = false
		var sp = $(c.spin)
		if (sp) sp.classList.remove('is-on')
		var b = $(c.btn)
		if (b) b.disabled = false
		txt(c.label, c.idle)
		txt(c.chars, '0')
		;[c.gName, c.gPhone, c.gOk, c.gTopics].forEach(function (id) {
			if (id) clearBad(id)
		})
		setStage(name, 'form')
		if (name === 'consult') {
			syncConsultDefaults()
			paintConsultHint()
		}
	}

	function busy(name, on_) {
		var c = CFG[name]
		var b = $(c.btn)
		if (b) b.disabled = on_
		var sp = $(c.spin)
		if (sp) sp.classList.toggle('is-on', on_)
		txt(c.label, on_ ? c.busy : c.idle)
	}

	/* ============================ ВЫЗВАТЬ ИНЖЕНЕРА ============================ */
	var engLead = ''
	function initEngineer() {
		var c = CFG.engineer
		var name = $(c.name),
			phone = $(c.phone),
			note = $(c.note),
			ok = $(c.ok),
			form = $(c.form)
		if (!form) return

		maskPhone(phone, c.gPhone)
		bindName(name, c.gName)
		bindNote(note, c.chars)
		bindOk(ok, c.gOk)

		form.addEventListener('submit', function (e) {
			e.preventDefault()
			var valid = true,
				first = null
			if (!name || name.value.trim().length < 2) {
				setBad(c.gName)
				valid = false
				first = first || name
			}
			if (!phone || phone.value.replace(/\D/g, '').length !== 11) {
				setBad(c.gPhone)
				valid = false
				first = first || phone
			}
			if (!ok || !ok.checked) {
				setBad(c.gOk)
				valid = false
				first = first || ok
			}
			if (!valid) {
				if (first && first.focus) first.focus()
				return
			}

			busy('engineer', true)

			var rec = {
				kind: 'Вызов инженера',
				name: name.value.trim(),
				phone: phone.value,
				note: note ? note.value.trim() : '',
			}
			var no = saveLead(rec)
			var call = callTime()

			engLead =
				'Наряд ' +
				no +
				'\nВызов инженера\nИмя: ' +
				rec.name +
				'\nТелефон: ' +
				rec.phone +
				(rec.note ? '\nКомментарий: ' + rec.note : '') +
				'\nПерезвоним до: ' +
				call +
				'\nРегион: Донецк / Макеевка'

			setTimeout(function () {
				busy('engineer', false)
				txt(c.doneNo, no)
				txt(c.doneName, rec.name)
				txt(c.donePhone, rec.phone)
				txt(c.doneCall, call)
				setStage('engineer', 'done')
				var d = $(c.done)
				if (d) {
					var f = d.querySelector('a,button')
					if (f) f.focus()
				}
			}, 620)
		})

		copyBtn(
			$(c.copy),
			function () {
				return engLead
			},
			'Скопировать заявку',
		)
		on(c.close, 'click', close)
	}

	/* ============================ КОНСУЛЬТАЦИЯ ============================ */
	var TOPICS = [
		{ v: 'sags', t: 'Скачки и просадки' },
		{ v: 'outage', t: 'Отключают свет' },
		{ v: 'boiler', t: 'Котёл встаёт с ошибкой' },
		{ v: 'reserve', t: 'Нужен резерв на дом' },
		{ v: 'solar', t: 'Солнечные панели' },
		{ v: 'unknown', t: 'Не знаю, что нужно' },
	]
	var OBJECTS = [
		{ v: 'flat', t: 'Квартира' },
		{ v: 'house', t: 'Частный дом' },
		{ v: 'dacha', t: 'Дача' },
		{ v: 'biz', t: 'Бизнес' },
	]
	var METHOD_LABEL = { tel: 'Позвоним', tg: 'Напишем в Telegram', wa: 'Напишем в WhatsApp' }
	var TIME_LABEL = {
		now: 'в течение 15 минут',
		am: 'сегодня до 12:00',
		day: 'сегодня с 12:00 до 17:00',
		eve: 'сегодня с 17:00 до 21:00',
	}

	function radioVal(name, def) {
		var el = document.querySelector('input[name="' + name + '"]:checked')
		return el ? el.value : def
	}
	function checkedTopics() {
		return Array.prototype.slice
			.call(document.querySelectorAll('#conTopics input:checked'))
			.map(function (i) {
				return i.parentNode.querySelector('span').textContent.trim()
			})
	}
	function syncConsultDefaults() {
		var m = document.querySelector('input[name="conMethod"][value="tel"]')
		if (m) m.checked = true
		var t = document.querySelector('input[name="conTime"][value="now"]')
		if (t) t.checked = true
		var o = document.querySelector('input[name="conObject"][value="house"]')
		if (o) o.checked = true
	}
	function whenText(t) {
		if (t === 'now') {
			var h = new Date().getHours()
			if (h >= 21 || h < 9) return 'завтра с 9:00'
		}
		return TIME_LABEL[t]
	}
	function paintConsultHint() {
		var hint = $('conHint')
		if (!hint) return
		var span = hint.querySelector('span')
		if (span)
			span.textContent =
				METHOD_LABEL[radioVal('conMethod', 'tel')] +
				' ' +
				whenText(radioVal('conTime', 'now')) +
				' · консультация бесплатна'
	}

	var conLead = ''
	function initConsult() {
		var c = CFG.consult
		var topicsHost = $('conTopics'),
			objHost = $('conObject')

		if (topicsHost) {
			topicsHost.innerHTML = TOPICS.map(function (x) {
				return (
					'<label class="wf-chip"><input type="checkbox" name="conTopic" value="' +
					x.v +
					'"><span>' +
					x.t +
					'</span></label>'
				)
			}).join('')
		}
		if (objHost) {
			objHost.innerHTML = OBJECTS.map(function (x) {
				return (
					'<label class="wf-chip"><input type="radio" name="conObject" value="' +
					x.v +
					'"' +
					(x.v === 'house' ? ' checked' : '') +
					'><span>' +
					x.t +
					'</span></label>'
				)
			}).join('')
		}

		var name = $(c.name),
			phone = $(c.phone),
			note = $(c.note),
			ok = $(c.ok),
			form = $(c.form)
		if (!form) return

		maskPhone(phone, c.gPhone)
		bindName(name, c.gName)
		bindNote(note, c.chars)
		bindOk(ok, c.gOk)

		var modal = modals.consult
		if (modal) {
			modal.addEventListener('change', function (e) {
				if (e.target.name === 'conTopic') clearBad(c.gTopics)
				if (e.target.name === 'conMethod' || e.target.name === 'conTime') paintConsultHint()
			})
		}
		paintConsultHint()

		form.addEventListener('submit', function (e) {
			e.preventDefault()
			var valid = true,
				first = null
			if (!name || name.value.trim().length < 2) {
				setBad(c.gName)
				valid = false
				first = first || name
			}
			if (!phone || phone.value.replace(/\D/g, '').length !== 11) {
				setBad(c.gPhone)
				valid = false
				first = first || phone
			}
			var topics = checkedTopics()
			if (!topics.length) {
				setBad(c.gTopics)
				valid = false
				first = first || (topicsHost && topicsHost.querySelector('input'))
			}
			if (!ok || !ok.checked) {
				setBad(c.gOk)
				valid = false
				first = first || ok
			}
			if (!valid) {
				if (first && first.focus) first.focus()
				return
			}

			busy('consult', true)

			var objInput = document.querySelector('input[name="conObject"]:checked')
			var obj = objInput ? objInput.parentNode.querySelector('span').textContent.trim() : '—'
			var m = radioVal('conMethod', 'tel')
			var when = whenText(radioVal('conTime', 'now'))

			var rec = {
				kind: 'Консультация',
				name: name.value.trim(),
				phone: phone.value,
				topics: topics,
				object: obj,
				method: METHOD_LABEL[m],
				time: when,
				note: note ? note.value.trim() : '',
			}
			var no = saveLead(rec)
			var summary = topics.join(', ') + ' · ' + obj

			conLead =
				'Наряд ' +
				no +
				'\nКонсультация\nИмя: ' +
				rec.name +
				'\nТелефон: ' +
				rec.phone +
				'\nТемы: ' +
				topics.join(', ') +
				'\nОбъект: ' +
				obj +
				'\nСвязь: ' +
				METHOD_LABEL[m] +
				' ' +
				when +
				(rec.note ? '\nКомментарий: ' + rec.note : '') +
				'\nРегион: Донецк / Макеевка'

			setTimeout(function () {
				busy('consult', false)
				txt(c.doneNo, no)
				txt(c.doneName, rec.name)
				txt(c.donePhone, rec.phone)
				txt(c.doneSummary, summary)
				txt(c.doneWay, METHOD_LABEL[m] + ' ' + when)
				setStage('consult', 'done')
				var d = $(c.done)
				if (d) {
					var f = d.querySelector('a,button')
					if (f) f.focus()
				}
			}, 620)
		})

		copyBtn(
			$(c.copy),
			function () {
				return conLead
			},
			'Скопировать заявку',
		)
		on(c.close, 'click', close)
	}

	/* ------------------------------ СТАРТ ------------------------------ */
	function start() {
		/* гарантированная стартовая стадия — форма видна, успех скрыт */
		setStage('engineer', 'form')
		setStage('consult', 'form')
		initEngineer()
		initConsult()
	}

	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start)
	else start()
})()
