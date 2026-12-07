/* ==========================================================================
   WORDMASTER · СТРАНИЦА «ОТЗЫВЫ»
   Публичная лента показывает только status === 'approved'.
   Форма отправляет отзыв со статусом pending и никогда не публикует его сама.
   Локальная консоль модерации — инструмент тестовой версии; в продакшене
   заменяется серверной админкой (адреса задаются в WM_REVIEWS_CONFIG).
   ========================================================================== */
;(function () {
	'use strict'
	if (window.__wmReviews) return
	window.__wmReviews = true

	var D = window.WMReviewsData
	if (!D) return
	var CFG = D.config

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

	var approved = []
	var view = { q: '', cat: 'all', city: 'all', sort: 'new' }
	var photo = null
	var renderedAt = Date.now()
	var lastLeadText = ''
	var lastReview = null
	var adminTab = 'pending'
	var editingId = null
	var adminPhoto = null

	/* ==========================================================================
	   ТОСТ
	   ========================================================================== */
	var tIn = null,
		tOut = null
	function toast(text, bad) {
		var el = $('rwToast')
		if (!el) {
			el = document.createElement('div')
			el.id = 'rwToast'
			el.className = 'rw-toast'
			el.hidden = true
			el.setAttribute('role', 'status')
			document.body.appendChild(el)
		}
		clearTimeout(tIn)
		clearTimeout(tOut)
		el.textContent = text
		el.classList.toggle('rw-toast--no', !!bad)
		el.hidden = false
		void el.offsetWidth
		el.classList.add('is-on')
		tIn = setTimeout(function () {
			el.classList.remove('is-on')
			tOut = setTimeout(function () {
				el.hidden = true
			}, 320)
		}, 2800)
	}

	/* ==========================================================================
	   РЕЖИМ РАБОТЫ
	   ========================================================================== */
	function paintMode() {
		var server = D.isServer()
		var boxes = document.querySelectorAll('[data-rw-mode]')
		Array.prototype.forEach.call(boxes, function (box) {
			box.classList.toggle('rw-mode--server', server)
			var icon = box.querySelector('svg')
			var body = box.querySelector('[data-rw-mode-text]')
			if (!body) return
			body.innerHTML = server
				? '<b>Сервер подключён.</b> Отзыв уходит на модерацию со статусом «ожидает проверки» и публикуется только после одобрения администратором.'
				: '<b>Тестовая версия: сервер отзывов не подключён.</b> Отправленные и добавленные вручную записи сохраняются только в этом браузере (<code>localStorage</code>) и никуда не передаются. Чтобы включить настоящую отправку и модерацию, задайте адреса в <code>WM_REVIEWS_CONFIG</code>.'
			if (icon) icon.style.color = server ? '' : ''
		})
	}

	/* ==========================================================================
	   ПУБЛИЧНАЯ ЛЕНТА
	   ========================================================================== */
	function hueOf(cat) {
		if (['stab', 'stab-1', 'stab-3'].indexOf(cat) >= 0) return 'stab'
		if (['inv', 'inv-hybrid', 'inv-offgrid', 'inv-ongrid'].indexOf(cat) >= 0) return 'inv'
		if (['batt', 'batt-lfp', 'batt-agm'].indexOf(cat) >= 0) return 'batt'
		if (cat === 'kit') return 'kit'
		if (cat === 'part') return 'part'
		return 'other'
	}
	function initial(name) {
		var t = String(name || '').trim()
		return t ? t.charAt(0).toUpperCase() : '·'
	}
	function uniq(list, key) {
		var seen = {},
			out = []
		list.forEach(function (r) {
			var v = r[key]
			if (v && !seen[v]) {
				seen[v] = 1
				out.push(v)
			}
		})
		return out.sort(function (a, b) {
			return String(a).localeCompare(String(b), 'ru')
		})
	}

	function filtered() {
		var out = approved.slice()
		if (view.cat !== 'all')
			out = out.filter(function (r) {
				return r.category === view.cat
			})
		if (view.city !== 'all')
			out = out.filter(function (r) {
				return r.cityPublic && r.city === view.city
			})
		if (view.q) {
			var words = view.q.toLowerCase().split(/\s+/).filter(Boolean)
			out = out.filter(function (r) {
				var hay = (r.equipment + ' ' + r.brand + ' ' + D.catLabel(r.category)).toLowerCase()
				return words.every(function (w) {
					return hay.indexOf(w) >= 0
				})
			})
		}
		out.sort(function (a, b) {
			var da = new Date(a.publishedAt || a.createdAt).getTime()
			var db = new Date(b.publishedAt || b.createdAt).getTime()
			return view.sort === 'old' ? da - db : db - da
		})
		return out
	}

	function buildCard(r) {
		var li = document.createElement('li')
		var long = r.text.length > 420 || r.text.split('\n').length > 6
		var where = r.cityPublic && r.city ? r.city : ''
		var date = D.fmtDate(r.publishedAt || r.createdAt)
		var brand = r.brand ? '<p class="rw-card__brand">' + esc(r.brand) + '</p>' : ''
		var cat = r.category
			? '<span class="rw-card__cat">' + esc(D.catLabel(r.category)) + '</span>'
			: ''
		var pic =
			r.photo && r.photoPublic
				? '<figure class="rw-card__photo"><img src="' +
					esc(r.photo.src) +
					'" alt="Фотография оборудования из отзыва: ' +
					esc(r.equipment) +
					'" loading="lazy" decoding="async"><figcaption>Фото автора отзыва</figcaption></figure>'
				: ''

		li.innerHTML =
			'<article class="rw-card rw-card--' +
			hueOf(r.category) +
			'" data-id="' +
			esc(r.id) +
			'" data-clamped="' +
			(long ? '1' : '0') +
			'">' +
			'<div class="rw-card__gear">' +
			cat +
			'<h3 class="rw-card__name">' +
			esc(r.equipment) +
			'</h3>' +
			brand +
			'</div>' +
			pic +
			'<div class="rw-card__body">' +
			(long ? '<p class="rw-card__preview">' + esc(r.text) + '</p>' : '') +
			'<div class="rw-card__wrap"><div class="rw-card__clip"><p class="rw-card__text">' +
			esc(r.text) +
			'</p></div></div>' +
			(long
				? '<button type="button" class="rw-card__more" data-rw-more aria-expanded="false"><span data-rw-more-label>Читать полностью</span>' +
					'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9.5 6 6 6-6"/></svg></button>'
				: '') +
			'<div class="rw-card__foot">' +
			'<div class="rw-card__author">' +
			'<span class="rw-card__ava" aria-hidden="true">' +
			esc(initial(r.author)) +
			'</span>' +
			'<span class="rw-card__who"><b>' +
			esc(r.author) +
			'</b>' +
			(where ? '<span>' + esc(where) + '</span>' : '') +
			'</span>' +
			'</div>' +
			'<time class="rw-card__date" datetime="' +
			esc(r.publishedAt || r.createdAt) +
			'">' +
			esc(date) +
			'</time>' +
			'</div>' +
			'</div>' +
			'</article>'
		return li
	}

	function paintTools() {
		var tools = $('rwTools')
		if (!tools) return
		var enough = approved.length >= 3
		tools.hidden = !enough
		if (!enough) return

		var cats = uniq(approved, 'category')
		var cities = uniq(
			approved.filter(function (r) {
				return r.cityPublic
			}),
			'city',
		)

		var catBox = $('rwCatBox')
		if (catBox) {
			catBox.hidden = cats.length < 2
			var sel = $('rwCat')
			if (sel && !catBox.hidden) {
				sel.innerHTML =
					'<option value="all">Все категории</option>' +
					cats
						.map(function (c) {
							return (
								'<option value="' +
								esc(c) +
								'"' +
								(view.cat === c ? ' selected' : '') +
								'>' +
								esc(D.catLabel(c)) +
								'</option>'
							)
						})
						.join('')
			}
		}
		var cityBox = $('rwCityBox')
		if (cityBox) {
			cityBox.hidden = cities.length < 2
			var cs = $('rwCity')
			if (cs && !cityBox.hidden) {
				cs.innerHTML =
					'<option value="all">Все города</option>' +
					cities
						.map(function (c) {
							return (
								'<option value="' +
								esc(c) +
								'"' +
								(view.city === c ? ' selected' : '') +
								'>' +
								esc(c) +
								'</option>'
							)
						})
						.join('')
			}
		}
		var sortBox = $('rwSortBox')
		if (sortBox) sortBox.hidden = approved.length < 2
		var reset = $('rwReset')
		if (reset)
			reset.hidden = !(view.q || view.cat !== 'all' || view.city !== 'all' || view.sort !== 'new')
	}

	function paintList() {
		var empty = $('rwEmpty')
		var grid = $('rwGrid')
		var none = $('rwNoResult')
		var count = $('rwCount')
		var list = filtered()

		if (!approved.length) {
			if (empty) empty.hidden = false
			if (grid) {
				grid.hidden = true
				grid.innerHTML = ''
			}
			if (none) none.hidden = true
			if (count) count.textContent = ''
			paintTools()
			return
		}
		if (empty) empty.hidden = true
		paintTools()

		if (count)
			count.innerHTML =
				'<b>' + list.length + '</b> ' + plural(list.length, ['история', 'истории', 'историй'])
		if (none) none.hidden = list.length > 0
		if (grid) {
			grid.hidden = list.length === 0
			grid.innerHTML = ''
			list.forEach(function (r) {
				grid.appendChild(buildCard(r))
			})
		}
	}

	function plural(n, f) {
		var a = Math.abs(n) % 100,
			b = a % 10
		if (a > 10 && a < 20) return f[2]
		if (b > 1 && b < 5) return f[1]
		if (b === 1) return f[0]
		return f[2]
	}

	function loadPublic() {
		return D.listApproved()
			.then(function (rows) {
				approved = rows
				paintList()
			})
			.catch(function () {
				approved = []
				paintList()
				toast('Не удалось загрузить отзывы с сервера', true)
			})
	}

	/* ==========================================================================
	   ФОРМА
	   ========================================================================== */
	function paintCats() {
		var host = $('rwCats')
		if (!host) return
		host.innerHTML = D.categories()
			.map(function (c) {
				return (
					'<label class="rw-cat"><input type="radio" name="rwCategory" value="' +
					esc(c.id) +
					'"><span>' +
					esc(c.label) +
					'</span></label>'
				)
			})
			.join('')
	}
	function paintAdminCats() {
		var sel = $('adCategory')
		if (!sel) return
		sel.innerHTML =
			'<option value="">— не указана —</option>' +
			D.categories()
				.map(function (c) {
					return '<option value="' + esc(c.id) + '">' + esc(c.label) + '</option>'
				})
				.join('')
	}

	function bad(id, on) {
		var g = $(id)
		if (!g) return
		g.classList.toggle('rw-f--bad', !!on)
		var input = g.querySelector('.rw-in, .rw-select')
		if (input) input.setAttribute('aria-invalid', on ? 'true' : 'false')
	}
	function alertBox(text) {
		var el = $('rwFormAlert')
		if (!el) return
		var span = el.querySelector('[data-rw-alert-text]')
		if (text) {
			if (span) span.textContent = text
			el.hidden = false
		} else {
			el.hidden = true
			if (span) span.textContent = ''
		}
	}

	function setPhoto(p) {
		photo = p
		var box = $('rwPreview')
		var drop = $('rwDrop')
		if (!box) return
		if (!p) {
			box.hidden = true
			box.innerHTML = ''
			if (drop) drop.hidden = false
			return
		}
		if (drop) drop.hidden = true
		box.hidden = false
		box.innerHTML =
			'<span class="rw-preview__img"><img src="' +
			esc(p.src) +
			'" alt="Предпросмотр приложенной фотографии"></span>' +
			'<span class="rw-preview__b"><b>' +
			esc(p.name) +
			'</b>' +
			'<span>' +
			p.w +
			'×' +
			p.h +
			' · ≈' +
			Math.round(p.bytes / 1024) +
			' КБ · готово к отправке</span></span>' +
			'<button type="button" class="rw-preview__x" id="rwPhotoRemove" aria-label="Удалить фотографию">' +
			'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg></button>'
		var x = $('rwPhotoRemove')
		if (x)
			x.addEventListener('click', function () {
				setPhoto(null)
				var input = $('rwPhoto')
				if (input) input.value = ''
				toast('Фотография удалена')
			})
	}

	function handleFile(file) {
		var err = D.validatePhoto(file)
		if (err) {
			alertBox(err)
			return
		}
		alertBox('')
		D.processPhoto(file)
			.then(function (p) {
				setPhoto(p)
				toast('Фотография подготовлена')
			})
			.catch(function (e) {
				alertBox(e.message || 'Не удалось обработать фотографию.')
			})
	}

	function setStage(stage) {
		var form = $('rwFormStage')
		var done = $('rwDone')
		var isDone = stage === 'done'
		if (form) {
			form.hidden = isDone
			form.style.display = isDone ? 'none' : ''
		}
		if (done) {
			done.hidden = !isDone
			done.style.display = isDone ? 'flex' : 'none'
		}
		var box = document.querySelector('.rw-formwrap__main')
		if (box) box.scrollTop = 0
	}

	function resetForm() {
		var f = $('rwForm')
		if (f) f.reset()
		;['rwOkData', 'rwOkPublish'].forEach(function (id) {
			var e = $(id)
			if (e) e.checked = false
		})
		var hp = $('rwCompany')
		if (hp) hp.value = ''
		var n = $('rwTextN')
		if (n) n.textContent = '0'
		var sp = $('rwSpin')
		if (sp) sp.classList.remove('is-on')
		var b = $('rwSubmit')
		if (b) b.disabled = false
		var t = $('rwSubmitText')
		if (t) t.textContent = 'Отправить отзыв'
		;['gRwAuthor', 'gRwEquipment', 'gRwText', 'gRwContact', 'gRwOkData', 'gRwOkPublish'].forEach(
			function (id) {
				bad(id, false)
			},
		)
		alertBox('')
		setPhoto(null)
		var input = $('rwPhoto')
		if (input) input.value = ''
		renderedAt = Date.now()
		setStage('form')
	}

	function spamReason(text) {
		var hp = $('rwCompany')
		if (hp && hp.value.trim())
			return 'Заявка отклонена защитой от спама. Обновите страницу и попробуйте снова.'
		if (Date.now() - renderedAt < CFG.minFillMs)
			return 'Форма заполнена слишком быстро. Проверьте текст и отправьте ещё раз.'
		if (D.rateRead().length >= CFG.rateMax)
			return 'Слишком много отправок за короткое время. Подождите несколько минут или свяжитесь с нами по телефону.'
		if (D.isDuplicate(text))
			return 'Такой отзыв уже отправлен недавно. Повторная отправка не нужна.'
		return ''
	}

	function initForm() {
		var form = $('rwForm')
		if (!form) return
		paintCats()

		var author = $('rwAuthor'),
			equipment = $('rwEquipment'),
			text = $('rwText'),
			contact = $('rwContact'),
			okData = $('rwOkData'),
			okPub = $('rwOkPublish')

		if (author)
			author.addEventListener('input', function () {
				if (this.value.trim().length >= 2) bad('gRwAuthor', false)
			})
		if (equipment)
			equipment.addEventListener('input', function () {
				if (this.value.trim().length >= 2) bad('gRwEquipment', false)
			})
		if (text)
			text.addEventListener('input', function () {
				var n = $('rwTextN')
				if (n) n.textContent = String(this.value.length)
				if (this.value.trim().length >= 40) bad('gRwText', false)
			})
		if (contact)
			contact.addEventListener('input', function () {
				bad('gRwContact', false)
			})
		if (okData)
			okData.addEventListener('change', function () {
				if (this.checked) bad('gRwOkData', false)
			})
		if (okPub)
			okPub.addEventListener('change', function () {
				if (this.checked) bad('gRwOkPublish', false)
			})

		var input = $('rwPhoto'),
			drop = $('rwDrop')
		if (input)
			input.addEventListener('change', function () {
				if (this.files && this.files[0]) handleFile(this.files[0])
			})
		if (drop) {
			;['dragenter', 'dragover'].forEach(function (ev) {
				drop.addEventListener(ev, function (e) {
					e.preventDefault()
					drop.classList.add('is-over')
				})
			})
			;['dragleave', 'drop'].forEach(function (ev) {
				drop.addEventListener(ev, function (e) {
					e.preventDefault()
					drop.classList.remove('is-over')
				})
			})
			drop.addEventListener('drop', function (e) {
				var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]
				if (f) handleFile(f)
			})
		}

		form.addEventListener('submit', function (e) {
			e.preventDefault()
			alertBox('')

			var valid = true,
				first = null
			if (!author || author.value.trim().length < 2) {
				bad('gRwAuthor', true)
				valid = false
				first = first || author
			}
			if (!equipment || equipment.value.trim().length < 2) {
				bad('gRwEquipment', true)
				valid = false
				first = first || equipment
			}
			if (!text || text.value.trim().length < 40) {
				bad('gRwText', true)
				valid = false
				first = first || text
			}

			var cv = contact ? contact.value.trim() : ''
			if (cv) {
				var isMail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cv)
				var isTel = cv.replace(/\D/g, '').length >= 10 && cv.replace(/\D/g, '').length <= 15
				if (!isMail && !isTel) {
					bad('gRwContact', true)
					valid = false
					first = first || contact
				}
			}
			if (!okData || !okData.checked) {
				bad('gRwOkData', true)
				valid = false
				first = first || okData
			}
			if (!okPub || !okPub.checked) {
				bad('gRwOkPublish', true)
				valid = false
				first = first || okPub
			}
			if (!valid) {
				alertBox('Проверьте отмеченные поля — без них отзыв не отправить.')
				if (first && first.focus) first.focus()
				return
			}

			var spam = spamReason(text.value)
			if (spam) {
				alertBox(spam)
				return
			}

			var btn = $('rwSubmit')
			if (btn) btn.disabled = true
			var st = $('rwSubmitText')
			if (st) st.textContent = 'Отправляем…'
			var sp = $('rwSpin')
			if (sp) sp.classList.add('is-on')

			var catInput = document.querySelector('input[name="rwCategory"]:checked')
			var payload = {
				author: author.value.trim(),
				city: ($('rwCityInput') && $('rwCityInput').value.trim()) || '',
				cityPublic: !($('rwCityHide') && $('rwCityHide').checked),
				equipment: equipment.value.trim(),
				brand: ($('rwBrand') && $('rwBrand').value.trim()) || '',
				category: catInput ? catInput.value : '',
				text: text.value.trim(),
				photo: photo ? { src: photo.src, name: photo.name } : null,
				photoPublic: !($('rwPhotoHide') && $('rwPhotoHide').checked),
				contact: {
					email: cv.indexOf('@') >= 0 ? cv : '',
					phone: cv.indexOf('@') >= 0 ? '' : cv,
				},
				consentData: true,
				consentPublish: true,
			}

			D.uploadPhoto(payload.photo)
				.then(function (p) {
					payload.photo = p
					return D.submit(payload)
				})
				.then(function (res) {
					D.ratePush()
					lastReview = res.review
					showDone(res)
				})
				.catch(function (err) {
					alertBox(
						err && err.message
							? err.message
							: 'Не удалось отправить отзыв. Попробуйте ещё раз или позвоните нам.',
					)
				})
				.finally(function () {
					if (btn) btn.disabled = false
					if (st) st.textContent = 'Отправить отзыв'
					if (sp) sp.classList.remove('is-on')
				})
		})

		var again = $('rwAgain')
		if (again)
			again.addEventListener('click', function () {
				resetForm()
				var a = $('rwAuthor')
				if (a) a.focus()
			})
		var done = $('rwDoneClose')
		if (done)
			done.addEventListener('click', function () {
				resetForm()
				scrollToId('otzyvy')
			})
		var dl = $('rwDownload')
		if (dl)
			dl.addEventListener('click', function () {
				if (!lastReview) return
				D.download(
					'wordmaster-review-' + lastReview.id + '.json',
					JSON.stringify(lastReview, null, 2),
				)
				toast('Файл отзыва сохранён')
			})
		var copy = $('rwCopy')
		if (copy)
			copy.addEventListener('click', function () {
				var b = this
				copyText(lastLeadText).then(function () {
					b.textContent = 'Скопировано ✓'
					b.classList.add('rw-mini--done')
					setTimeout(function () {
						b.textContent = 'Скопировать текст'
						b.classList.remove('rw-mini--done')
					}, 1800)
				})
			})
	}

	function showDone(res) {
		var r = res.review
		var server = res.mode === 'server'
		var set = function (id, v) {
			var e = $(id)
			if (e) e.textContent = v
		}

		set('rwDoneAuthor', r.author)
		set('rwDoneEquipment', r.equipment)
		set('rwDoneCat', r.category ? D.catLabel(r.category) : 'не указана')
		set('rwDoneId', r.id)

		var chip = $('rwDoneChip')
		if (chip) {
			chip.className = 'rw-chip ' + (server ? 'rw-chip--pending' : 'rw-chip--info')
			chip.innerHTML =
				'<i aria-hidden="true"></i>' +
				(server ? 'Отправлено на модерацию' : 'Тестовый режим · не отправлено на сервер')
		}
		var lead = $('rwDoneLead')
		if (lead) {
			lead.textContent = server
				? 'Ваш отзыв успешно отправлен и будет опубликован после проверки модерацией.'
				: 'Отзыв записан в этом браузере со статусом «ожидает проверки».'
		}
		var warn = $('rwDoneWarn')
		if (warn) {
			warn.hidden = server
			var wt = warn.querySelector('[data-rw-mode-text]')
			if (wt && !server) {
				wt.innerHTML =
					'<b>Отзыв не ушёл на модерацию.</b> Сервер не подключён, поэтому запись сохранена только локально. Скачайте файл и передайте администратору — или задайте адреса в <code>WM_REVIEWS_CONFIG</code>, чтобы включить настоящую отправку.'
			}
		}
		var dl = $('rwDownload')
		if (dl) dl.hidden = server

		lastLeadText =
			'Отзыв ' +
			r.id +
			'\nАвтор: ' +
			r.author +
			(r.city ? '\nГород: ' + r.city : '') +
			'\nОборудование: ' +
			r.equipment +
			(r.brand ? '\nПроизводитель: ' + r.brand : '') +
			(r.category ? '\nКатегория: ' + D.catLabel(r.category) : '') +
			'\nСтатус: ' +
			r.status +
			'\n\n' +
			r.text +
			'\n\nСоздан: ' +
			new Date(r.createdAt).toLocaleString('ru-RU')

		setStage('done')
		var d = $('rwDone')
		if (d) {
			var f = d.querySelector('a,button')
			if (f) f.focus()
		}
		toast(server ? 'Отзыв отправлен на модерацию' : 'Отзыв сохранён локально (тестовый режим)')
	}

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

	/* ==========================================================================
	   КОНСОЛЬ МОДЕРАЦИИ
	   ========================================================================== */
	function adminVisible() {
		var sec = $('rwAdmin')
		return sec && !sec.hidden
	}
	function openAdmin() {
		var sec = $('rwAdmin')
		if (!sec) return
		sec.hidden = false
		paintAdminCats()
		loadAdmin()
		scrollToId('rwAdmin')
	}
	function closeAdmin() {
		var sec = $('rwAdmin')
		if (sec) sec.hidden = true
		if (location.hash === '#moderation' && history.replaceState)
			history.replaceState(null, '', location.pathname + location.search)
	}

	function loadAdmin() {
		if (!adminVisible()) return Promise.resolve()
		return D.listAll()
			.then(function (rows) {
				var counts = { pending: 0, approved: 0, rejected: 0 }
				rows.forEach(function (r) {
					counts[r.status] = (counts[r.status] || 0) + 1
				})
				var tabs = $('rwTabs')
				if (tabs) {
					var defs = [
						{ v: 'pending', t: 'Ожидают', n: counts.pending },
						{ v: 'approved', t: 'Опубликованы', n: counts.approved },
						{ v: 'rejected', t: 'Отклонены', n: counts.rejected },
						{ v: 'all', t: 'Все', n: rows.length },
					]
					tabs.innerHTML = defs
						.map(function (d) {
							return (
								'<button type="button" class="rw-tab" data-rw-tab="' +
								d.v +
								'" aria-pressed="' +
								(adminTab === d.v) +
								'">' +
								esc(d.t) +
								' <b>' +
								d.n +
								'</b></button>'
							)
						})
						.join('')
				}
				var host = $('rwModList')
				if (!host) return
				var shown =
					adminTab === 'all'
						? rows
						: rows.filter(function (r) {
								return r.status === adminTab
							})
				if (!shown.length) {
					host.innerHTML = '<li class="rw-mod__empty">В этой группе пока нет записей.</li>'
					return
				}
				host.innerHTML = shown
					.map(function (r) {
						var label = { pending: 'Ожидает', approved: 'Опубликован', rejected: 'Отклонён' }[
							r.status
						]
						var meta = [
							r.city ? 'Город: ' + esc(r.city) + (r.cityPublic ? '' : ' (не публиковать)') : '',
							r.brand ? 'Бренд: ' + esc(r.brand) : '',
							r.category ? 'Категория: ' + esc(D.catLabel(r.category)) : '',
							'Источник: ' + (r.source === 'manual' ? 'добавлен вручную' : 'форма сайта'),
							'Создан: ' + esc(D.fmtDate(r.createdAt)),
							r.publishedAt ? 'Опубликован: ' + esc(D.fmtDate(r.publishedAt)) : '',
							r.contact && (r.contact.email || r.contact.phone)
								? 'Контакт (не публикуется): ' + esc(r.contact.email || r.contact.phone)
								: '',
						]
							.filter(Boolean)
							.join('<br>')
						var acts = []
						if (r.status !== 'approved')
							acts.push(
								'<button type="button" class="rw-mini rw-mini--ok" data-rw-approve="' +
									esc(r.id) +
									'">Одобрить</button>',
							)
						if (r.status !== 'rejected')
							acts.push(
								'<button type="button" class="rw-mini rw-mini--no" data-rw-reject="' +
									esc(r.id) +
									'">Отклонить</button>',
							)
						if (r.status !== 'pending')
							acts.push(
								'<button type="button" class="rw-mini" data-rw-pending="' +
									esc(r.id) +
									'">Вернуть в ожидание</button>',
							)
						acts.push(
							'<button type="button" class="rw-mini" data-rw-edit="' +
								esc(r.id) +
								'">Редактировать</button>',
						)
						acts.push(
							'<button type="button" class="rw-mini rw-mini--no" data-rw-delete="' +
								esc(r.id) +
								'">Удалить</button>',
						)
						return (
							'<li class="rw-mod" data-status="' +
							esc(r.status) +
							'">' +
							'<div class="rw-mod__top"><span class="rw-mod__who">' +
							esc(r.author) +
							'</span>' +
							'<span class="rw-chip rw-chip--' +
							esc(r.status) +
							'"><i aria-hidden="true"></i>' +
							label +
							'</span></div>' +
							'<p class="rw-mod__gear">' +
							esc(r.equipment) +
							'</p>' +
							'<p class="rw-mod__meta">' +
							meta +
							'</p>' +
							(r.photo
								? '<span class="rw-mod__photo"><img src="' +
									esc(r.photo.src) +
									'" alt="Фото из отзыва"></span>'
								: '') +
							'<p class="rw-mod__text">' +
							esc(r.text) +
							'</p>' +
							(r.moderation && r.moderation.note
								? '<p class="rw-mod__note">Причина отклонения: ' + esc(r.moderation.note) + '</p>'
								: '') +
							'<div class="rw-mod__acts">' +
							acts.join('') +
							'</div>' +
							'</li>'
						)
					})
					.join('')
			})
			.catch(function () {
				toast('Не удалось загрузить список для модерации', true)
			})
	}

	function resetAdminForm() {
		editingId = null
		adminPhoto = null
		var f = $('adForm')
		if (f) f.reset()
		var box = $('adEditing')
		if (box) box.hidden = true
		var pv = $('adPreview')
		if (pv) {
			pv.hidden = true
			pv.innerHTML = ''
		}
		var dr = $('adDrop')
		if (dr) dr.hidden = false
		var t = $('adSaveText')
		if (t) t.textContent = 'Сохранить отзыв'
		var st = $('adStatus')
		if (st) st.value = 'approved'
		var err = $('adAlert')
		if (err) err.hidden = true
	}

	function setAdminPhoto(p) {
		adminPhoto = p
		var box = $('adPreview'),
			drop = $('adDrop')
		if (!box) return
		if (!p) {
			box.hidden = true
			box.innerHTML = ''
			if (drop) drop.hidden = false
			return
		}
		if (drop) drop.hidden = true
		box.hidden = false
		box.innerHTML =
			'<span class="rw-preview__img"><img src="' +
			esc(p.src) +
			'" alt="Предпросмотр фотографии"></span>' +
			'<span class="rw-preview__b"><b>' +
			esc(p.name) +
			'</b><span>' +
			p.w +
			'×' +
			p.h +
			'</span></span>' +
			'<button type="button" class="rw-preview__x" id="adPhotoRemove" aria-label="Удалить фотографию">' +
			'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg></button>'
		var x = $('adPhotoRemove')
		if (x)
			x.addEventListener('click', function () {
				setAdminPhoto(null)
				var i = $('adPhoto')
				if (i) i.value = ''
			})
	}

	function initAdmin() {
		var sec = $('rwAdmin')
		if (!sec) return

		var open = $('rwAdminOpen')
		if (open)
			open.addEventListener('click', function (e) {
				e.preventDefault()
				openAdmin()
			})
		var close = $('rwAdminClose')
		if (close) close.addEventListener('click', closeAdmin)

		var tabs = $('rwTabs')
		if (tabs)
			tabs.addEventListener('click', function (e) {
				var b = e.target.closest('[data-rw-tab]')
				if (!b) return
				adminTab = b.getAttribute('data-rw-tab')
				loadAdmin()
			})

		var list = $('rwModList')
		if (list)
			list.addEventListener('click', function (e) {
				var ap = e.target.closest('[data-rw-approve]')
				if (ap) {
					D.setStatus(ap.getAttribute('data-rw-approve'), 'approved')
						.then(function () {
							toast('Отзыв одобрен и опубликован')
							return refreshAll()
						})
						.catch(function (err) {
							toast(err.message || 'Не удалось одобрить', true)
						})
					return
				}
				var rj = e.target.closest('[data-rw-reject]')
				if (rj) {
					var note = window.prompt('Причина отклонения (видна только администратору):', '')
					if (note === null) return
					D.setStatus(rj.getAttribute('data-rw-reject'), 'rejected', note)
						.then(function () {
							toast('Отзыв отклонён')
							return refreshAll()
						})
						.catch(function (err) {
							toast(err.message || 'Не удалось отклонить', true)
						})
					return
				}
				var pd = e.target.closest('[data-rw-pending]')
				if (pd) {
					D.setStatus(pd.getAttribute('data-rw-pending'), 'pending')
						.then(function () {
							toast('Возвращён в ожидание проверки')
							return refreshAll()
						})
						.catch(function (err) {
							toast(err.message || 'Не удалось изменить статус', true)
						})
					return
				}
				var ed = e.target.closest('[data-rw-edit]')
				if (ed) {
					startEdit(ed.getAttribute('data-rw-edit'))
					return
				}
				var del = e.target.closest('[data-rw-delete]')
				if (del) {
					if (!window.confirm('Удалить отзыв безвозвратно?')) return
					D.remove(del.getAttribute('data-rw-delete'))
						.then(function () {
							toast('Отзыв удалён')
							return refreshAll()
						})
						.catch(function (err) {
							toast(err.message || 'Не удалось удалить', true)
						})
				}
			})

		var input = $('adPhoto'),
			drop = $('adDrop')
		if (input)
			input.addEventListener('change', function () {
				var f = this.files && this.files[0]
				if (!f) return
				var err = D.validatePhoto(f)
				if (err) {
					showAdAlert(err)
					return
				}
				D.processPhoto(f)
					.then(setAdminPhoto)
					.catch(function (er) {
						showAdAlert(er.message)
					})
			})
		if (drop) {
			;['dragenter', 'dragover'].forEach(function (ev) {
				drop.addEventListener(ev, function (e) {
					e.preventDefault()
					drop.classList.add('is-over')
				})
			})
			;['dragleave', 'drop'].forEach(function (ev) {
				drop.addEventListener(ev, function (e) {
					e.preventDefault()
					drop.classList.remove('is-over')
				})
			})
			drop.addEventListener('drop', function (e) {
				var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]
				if (!f) return
				var err = D.validatePhoto(f)
				if (err) {
					showAdAlert(err)
					return
				}
				D.processPhoto(f)
					.then(setAdminPhoto)
					.catch(function (er) {
						showAdAlert(er.message)
					})
			})
		}

		var cancel = $('adCancel')
		if (cancel)
			cancel.addEventListener('click', function () {
				resetAdminForm()
				toast('Форма очищена')
			})

		var form = $('adForm')
		if (form)
			form.addEventListener('submit', function (e) {
				e.preventDefault()
				var author = $('adAuthor'),
					gear = $('adEquipment'),
					text = $('adText')
				var ok = true
				if (!author.value.trim()) {
					ok = false
					author.focus()
				} else if (!gear.value.trim()) {
					ok = false
					gear.focus()
				} else if (text.value.trim().length < 20) {
					ok = false
					text.focus()
				}
				if (!ok) {
					showAdAlert(
						'Заполните имя автора, название оборудования и текст истории (не короче 20 символов).',
					)
					return
				}
				if (!$('adConsent').checked) {
					showAdAlert('Подтвердите, что история реальная и получено разрешение на публикацию.')
					return
				}
				showAdAlert('')

				var dateVal = $('adDate').value
				var payload = {
					author: author.value.trim(),
					city: $('adCity').value.trim(),
					cityPublic: !$('adCityHide').checked,
					equipment: gear.value.trim(),
					brand: $('adBrand').value.trim(),
					category: $('adCategory').value,
					text: text.value.trim(),
					photo: adminPhoto ? { src: adminPhoto.src, name: adminPhoto.name } : null,
					photoPublic: !$('adPhotoHide').checked,
					contact: { email: '', phone: '' },
					consentData: true,
					consentPublish: true,
					status: $('adStatus').value,
					publishedAt: dateVal ? new Date(dateVal + 'T12:00:00').toISOString() : null,
				}

				var btn = $('adSave')
				if (btn) btn.disabled = true
				var task = editingId ? D.updateManual(editingId, payload) : D.createManual(payload)
				task
					.then(function () {
						toast(
							editingId
								? 'Отзыв обновлён'
								: payload.status === 'approved'
									? 'Отзыв добавлен и опубликован'
									: 'Отзыв сохранён',
						)
						resetAdminForm()
						return refreshAll()
					})
					.catch(function (err) {
						showAdAlert(err.message || 'Не удалось сохранить отзыв.')
					})
					.finally(function () {
						if (btn) btn.disabled = false
					})
			})

		var exp = $('adExport')
		if (exp)
			exp.addEventListener('click', function () {
				D.download('wordmaster-reviews.json', D.exportJSON())
				toast('Файл отзывов сохранён')
			})
		var imp = $('adImport')
		if (imp)
			imp.addEventListener('change', function () {
				var f = this.files && this.files[0]
				if (!f) return
				var reader = new FileReader()
				reader.onload = function () {
					try {
						var n = D.importJSON(String(reader.result), false)
						toast('Загружено записей: ' + n)
						refreshAll()
					} catch (err) {
						toast(err.message || 'Файл не удалось прочитать', true)
					}
				}
				reader.readAsText(f)
				this.value = ''
			})
	}

	function showAdAlert(text) {
		var box = $('adAlert')
		if (!box) return
		var span = box.querySelector('[data-rw-alert-text]')
		if (text) {
			if (span) span.textContent = text
			box.hidden = false
		} else box.hidden = true
	}

	function startEdit(id) {
		D.listAll().then(function (rows) {
			var r = rows.filter(function (x) {
				return x.id === id
			})[0]
			if (!r) return
			editingId = id
			$('adAuthor').value = r.author
			$('adCity').value = r.city
			$('adCityHide').checked = !r.cityPublic
			$('adEquipment').value = r.equipment
			$('adBrand').value = r.brand
			$('adCategory').value = r.category
			$('adText').value = r.text
			$('adStatus').value = r.status
			$('adConsent').checked = true
			$('adDate').value = (r.publishedAt || r.createdAt).slice(0, 10)
			setAdminPhoto(
				r.photo ? { src: r.photo.src, name: r.photo.name || 'photo.jpg', w: 0, h: 0 } : null,
			)
			var box = $('adEditing')
			if (box) {
				box.hidden = false
				var span = box.querySelector('[data-rw-editing-id]')
				if (span) span.textContent = r.id
			}
			var t = $('adSaveText')
			if (t) t.textContent = 'Сохранить изменения'
			var panel = $('adFormPanel')
			if (panel) panel.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })
			$('adAuthor').focus()
		})
	}

	function refreshAll() {
		return Promise.all([loadPublic(), loadAdmin()])
	}

	/* ==========================================================================
	   НАВИГАЦИЯ
	   ========================================================================== */
	function headerH() {
		var h = $('hdr')
		if (h && getComputedStyle(h).position === 'fixed')
			return Math.round(h.getBoundingClientRect().height)
		return 0
	}
	function scrollToId(id) {
		var el = $(id)
		if (!el) return
		var y = Math.max(0, el.getBoundingClientRect().top + window.scrollY - headerH() - 18)
		window.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' })
	}

	var FALLBACK = { etapy: 'stages.html', uslugi: 'service.html', kalkulyator: 'calculator.html' }

	function initAnchors() {
		document.addEventListener('click', function (e) {
			var a = e.target.closest('a[href^="#"]')
			if (!a) return
			if (a.closest('.wfm')) return
			var id = (a.getAttribute('href') || '').slice(1)
			if (!id) return
			if (id === 'moderation') {
				e.preventDefault()
				openAdmin()
				return
			}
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
			if (window.__wmHeader) return
			e.preventDefault()
			scrollToId(id)
			if (history.replaceState) history.replaceState(null, '', '#' + id)
			if (id === 'zayavka-otzyv') {
				setTimeout(
					function () {
						var f = $('rwAuthor')
						if (f && $('rwFormStage') && !$('rwFormStage').hidden) f.focus({ preventScroll: true })
					},
					reduced ? 0 : 420,
				)
			}
		})
	}

	function initReveal() {
		var els = Array.prototype.slice.call(document.querySelectorAll('.rw-rv'))
		if (!els.length) return
		if (reduced || !('IntersectionObserver' in window)) {
			els.forEach(function (el) {
				el.classList.add('rw-rv--in')
			})
			return
		}
		document.body.classList.add('rw-js')
		var io = new IntersectionObserver(
			function (entries) {
				entries.forEach(function (en) {
					if (!en.isIntersecting) return
					en.target.classList.add('rw-rv--in')
					io.unobserve(en.target)
				})
			},
			{ threshold: 0.06, rootMargin: '0px 0px -5% 0px' },
		)
		els.forEach(function (el) {
			io.observe(el)
		})
	}

	function initListEvents() {
		var grid = $('rwGrid')
		if (grid)
			grid.addEventListener('click', function (e) {
				var b = e.target.closest('[data-rw-more]')
				if (!b) return
				var card = b.closest('.rw-card')
				if (!card) return
				var clamped = card.getAttribute('data-clamped') === '1'
				card.setAttribute('data-clamped', clamped ? '0' : '1')
				b.setAttribute('aria-expanded', String(clamped))
				var lbl = b.querySelector('[data-rw-more-label]')
				if (lbl) lbl.textContent = clamped ? 'Свернуть' : 'Читать полностью'
			})

		var q = $('rwSearch'),
			timer = null
		if (q)
			q.addEventListener('input', function () {
				var v = this.value
				var cl = $('rwSearchClear')
				if (cl) cl.hidden = !v
				clearTimeout(timer)
				timer = setTimeout(function () {
					view.q = v.trim()
					paintList()
				}, 200)
			})
		var cl = $('rwSearchClear')
		if (cl)
			cl.addEventListener('click', function () {
				var s = $('rwSearch')
				if (s) {
					s.value = ''
					s.focus()
				}
				this.hidden = true
				view.q = ''
				paintList()
			})
		var cat = $('rwCat')
		if (cat)
			cat.addEventListener('change', function () {
				view.cat = this.value
				paintList()
			})
		var city = $('rwCity')
		if (city)
			city.addEventListener('change', function () {
				view.city = this.value
				paintList()
			})
		var sort = $('rwSort')
		if (sort)
			sort.addEventListener('change', function () {
				view.sort = this.value
				paintList()
			})

		function reset() {
			view = { q: '', cat: 'all', city: 'all', sort: 'new' }
			var s = $('rwSearch')
			if (s) s.value = ''
			var c = $('rwSearchClear')
			if (c) c.hidden = true
			var so = $('rwSort')
			if (so) so.value = 'new'
			paintList()
		}
		var rs = $('rwReset')
		if (rs) rs.addEventListener('click', reset)
		var nr = $('rwNoReset')
		if (nr) nr.addEventListener('click', reset)
	}

	/* ==========================================================================
	   СТАРТ
	   ========================================================================== */
	function start() {
		paintMode()
		paintCats()
		initForm()
		initAdmin()
		initListEvents()
		initAnchors()
		initReveal()
		setStage('form')
		setPhoto(null)
		loadPublic()

		window.addEventListener('wm:reviews-changed', function () {
			refreshAll()
		})
		window.addEventListener('storage', function (e) {
			if (e.key === CFG.storageKey) refreshAll()
		})

		document.documentElement.style.setProperty('--w-off', headerH() + 18 + 'px')
		var rt = null
		window.addEventListener('resize', function () {
			clearTimeout(rt)
			rt = setTimeout(function () {
				document.documentElement.style.setProperty('--w-off', headerH() + 18 + 'px')
			}, 120)
		})
		if (window.ResizeObserver) {
			var h = $('hdr')
			if (h)
				new ResizeObserver(function () {
					document.documentElement.style.setProperty('--w-off', headerH() + 18 + 'px')
				}).observe(h)
		}

		if (location.hash === '#moderation') openAdmin()
		else if (location.hash && document.getElementById(location.hash.slice(1))) {
			setTimeout(function () {
				scrollToId(location.hash.slice(1))
			}, 90)
		}
	}

	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start)
	else start()
})()
