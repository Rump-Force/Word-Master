/* ==========================================================================
   WORDMASTER · ОТЗЫВЫ — КОНФИГУРАЦИЯ И СЛОЙ ДАННЫХ
   --------------------------------------------------------------------------
   ЕДИНАЯ СТРУКТУРА ОТЗЫВА (используется и формой, и ручным добавлением):
   {
     id, status: 'pending' | 'approved' | 'rejected',
     author, city, cityPublic,
     equipment, brand, category,
     text, photo: { src, name } | null, photoPublic,
     contact: { email, phone },          // никогда не публикуется
     consentData, consentPublish,
     createdAt, publishedAt,
     source: 'form' | 'manual',
     moderation: { note, at }
   }

   ПОДКЛЮЧЕНИЕ СЕРВЕРА (без переделки страницы):
     window.WM_REVIEWS_CONFIG = {
       endpoint:        '/wp-json/wordmaster/v1/reviews',          // GET approved
       submitEndpoint:  '/wp-json/wordmaster/v1/reviews',          // POST pending
       uploadEndpoint:  '/wp-json/wordmaster/v1/reviews/photo',    // POST file
       adminEndpoint:   '/wp-json/wordmaster/v1/reviews/admin',    // GET all / PATCH / DELETE
       adminToken:      '…'                                        // Bearer
     }
   Пока адреса не заданы, страница работает в ТЕСТОВОМ режиме: данные живут
   только в localStorage этого браузера. Интерфейс явно об этом сообщает
   и не выдаёт локальное сохранение за отправку на модерацию.

   РЕАЛЬНЫХ ОТЗЫВОВ В КОМПЛЕКТЕ НЕТ. Хранилище создаётся пустым.
   ========================================================================== */

window.WM_REVIEWS_CONFIG = Object.assign(
	{
		mode: 'auto', // 'auto' | 'server' | 'local'
		endpoint: '',
		submitEndpoint: '',
		uploadEndpoint: '',
		adminEndpoint: '',
		adminToken: '',

		maxPhotoBytes: 5 * 1024 * 1024,
		photoTypes: ['image/jpeg', 'image/png', 'image/webp'],
		photoMaxEdge: 1400,
		photoQuality: 0.82,

		minFillMs: 4000,
		rateWindowMs: 10 * 60 * 1000,
		rateMax: 2,
		dupWindowMs: 5 * 60 * 1000,

		storageKey: 'wm-reviews-v1',
		rateKey: 'wm-reviews-rate',
	},
	window.WM_REVIEWS_CONFIG || {},
)

window.WMReviewsData = (function () {
	'use strict'

	var CFG = window.WM_REVIEWS_CONFIG
	var $ = function (id) {
		return document.getElementById(id)
	}

	/* ------------------------------ категории ------------------------------ */
	function categories() {
		var src = window.VM_CATALOG
		if (src && Array.isArray(src.cats) && src.cats.length) {
			return src.cats
				.filter(function (c) {
					return c.depth === 0 && c.id !== 'all'
				})
				.map(function (c) {
					return { id: c.id, label: c.label }
				})
		}
		return [
			{ id: 'stab', label: 'Стабилизаторы напряжения' },
			{ id: 'inv', label: 'Инверторы' },
			{ id: 'batt', label: 'Аккумуляторные батареи' },
			{ id: 'kit', label: 'Комплекты резервного питания' },
			{ id: 'part', label: 'Комплектующие и автоматика' },
		]
	}
	function catLabel(id) {
		if (!id) return ''
		var list = categories()
		for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i].label
		var src = window.VM_CATALOG
		if (src && Array.isArray(src.cats)) {
			for (var j = 0; j < src.cats.length; j++) if (src.cats[j].id === id) return src.cats[j].label
		}
		return id
	}

	/* ------------------------------ режим ------------------------------ */
	function mode() {
		if (CFG.mode === 'server') return 'server'
		if (CFG.mode === 'local') return 'local'
		return CFG.endpoint && CFG.submitEndpoint ? 'server' : 'local'
	}
	function isServer() {
		return mode() === 'server'
	}

	/* ------------------------------ утилиты ------------------------------ */
	function uid() {
		return 'rv-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8)
	}
	function now() {
		return new Date().toISOString()
	}

	function normalize(r) {
		r = r || {}
		var status = ['pending', 'approved', 'rejected'].indexOf(r.status) >= 0 ? r.status : 'pending'
		return {
			id: String(r.id || uid()),
			status: status,
			author: String(r.author || '').trim(),
			city: String(r.city || '').trim(),
			cityPublic: r.cityPublic !== false,
			equipment: String(r.equipment || '').trim(),
			brand: String(r.brand || '').trim(),
			category: String(r.category || '').trim(),
			text: String(r.text || '').trim(),
			photo:
				r.photo && r.photo.src
					? { src: String(r.photo.src), name: String(r.photo.name || '') }
					: null,
			photoPublic: r.photoPublic !== false,
			contact: {
				email: String((r.contact && r.contact.email) || '').trim(),
				phone: String((r.contact && r.contact.phone) || '').trim(),
			},
			consentData: !!r.consentData,
			consentPublish: !!r.consentPublish,
			createdAt: r.createdAt || now(),
			publishedAt: r.publishedAt || null,
			source: r.source === 'manual' ? 'manual' : 'form',
			moderation: {
				note: String((r.moderation && r.moderation.note) || ''),
				at: (r.moderation && r.moderation.at) || null,
			},
		}
	}

	/* ------------------------------ локальное хранилище ------------------------------ */
	function readLocal() {
		try {
			var raw = JSON.parse(localStorage.getItem(CFG.storageKey) || '[]')
			if (!Array.isArray(raw)) return []
			return raw.map(normalize)
		} catch (e) {
			return []
		}
	}
	function writeLocal(list) {
		try {
			localStorage.setItem(CFG.storageKey, JSON.stringify(list))
			return true
		} catch (e) {
			return false
		}
	}
	function emit() {
		try {
			window.dispatchEvent(new CustomEvent('wm:reviews-changed'))
		} catch (e) {}
	}

	/* ------------------------------ HTTP ------------------------------ */
	function headers(json) {
		var h = { Accept: 'application/json' }
		if (json) h['Content-Type'] = 'application/json'
		if (CFG.adminToken) h.Authorization = 'Bearer ' + CFG.adminToken
		return h
	}
	function req(url, opts) {
		return fetch(url, opts).then(function (res) {
			if (!res.ok) throw new Error('HTTP ' + res.status)
			return res.status === 204
				? null
				: res.json().catch(function () {
						return null
					})
		})
	}

	/* ------------------------------ публичное чтение ------------------------------ */
	function listApproved() {
		if (isServer()) {
			var url = CFG.endpoint + (CFG.endpoint.indexOf('?') >= 0 ? '&' : '?') + 'status=approved'
			return req(url, { headers: headers(false) }).then(function (json) {
				var rows = Array.isArray(json) ? json : (json && json.reviews) || []
				return rows.map(normalize).filter(function (r) {
					return r.status === 'approved'
				})
			})
		}
		return Promise.resolve(
			readLocal()
				.filter(function (r) {
					return r.status === 'approved'
				})
				.sort(function (a, b) {
					return new Date(b.publishedAt || b.createdAt) - new Date(a.publishedAt || a.createdAt)
				}),
		)
	}

	/* ------------------------------ отправка формы ------------------------------ */
	function submit(payload) {
		var rec = normalize(
			Object.assign({}, payload, { status: 'pending', source: 'form', createdAt: now() }),
		)
		if (isServer()) {
			return req(CFG.submitEndpoint, {
				method: 'POST',
				headers: headers(true),
				body: JSON.stringify(rec),
			}).then(function (json) {
				return { mode: 'server', review: normalize((json && json.review) || json || rec) }
			})
		}
		var list = readLocal()
		list.unshift(rec)
		if (!writeLocal(list)) {
			return Promise.reject(
				new Error(
					'Хранилище браузера переполнено. Уменьшите фотографию или очистите старые записи.',
				),
			)
		}
		emit()
		return Promise.resolve({ mode: 'local', review: rec })
	}

	/* ------------------------------ администрирование ------------------------------ */
	function listAll() {
		if (isServer() && CFG.adminEndpoint) {
			return req(CFG.adminEndpoint, { headers: headers(false) }).then(function (json) {
				var rows = Array.isArray(json) ? json : (json && json.reviews) || []
				return rows.map(normalize)
			})
		}
		return Promise.resolve(
			readLocal().sort(function (a, b) {
				return new Date(b.createdAt) - new Date(a.createdAt)
			}),
		)
	}

	function patch(id, changes) {
		if (isServer() && CFG.adminEndpoint) {
			return req(CFG.adminEndpoint + '/' + encodeURIComponent(id), {
				method: 'PATCH',
				headers: headers(true),
				body: JSON.stringify(changes),
			}).then(function (json) {
				return normalize((json && json.review) || json || changes)
			})
		}
		var list = readLocal()
		var i = list.findIndex(function (r) {
			return r.id === id
		})
		if (i < 0) return Promise.reject(new Error('Отзыв не найден'))
		list[i] = normalize(Object.assign({}, list[i], changes))
		if (!writeLocal(list)) return Promise.reject(new Error('Не удалось сохранить в браузере'))
		emit()
		return Promise.resolve(list[i])
	}

	function setStatus(id, status, note) {
		var changes = {
			status: status,
			moderation: { note: note || '', at: now() },
		}
		if (status === 'approved') changes.publishedAt = now()
		return patch(id, changes)
	}

	function createManual(payload) {
		var rec = normalize(Object.assign({}, payload, { source: 'manual' }))
		if (rec.status === 'approved' && !rec.publishedAt)
			rec.publishedAt = payload.publishedAt || now()
		if (isServer() && CFG.adminEndpoint) {
			return req(CFG.adminEndpoint, {
				method: 'POST',
				headers: headers(true),
				body: JSON.stringify(rec),
			}).then(function (json) {
				return normalize((json && json.review) || json || rec)
			})
		}
		var list = readLocal()
		list.unshift(rec)
		if (!writeLocal(list)) return Promise.reject(new Error('Хранилище браузера переполнено'))
		emit()
		return Promise.resolve(rec)
	}

	function updateManual(id, payload) {
		return patch(id, payload)
	}

	function remove(id) {
		if (isServer() && CFG.adminEndpoint) {
			return req(CFG.adminEndpoint + '/' + encodeURIComponent(id), {
				method: 'DELETE',
				headers: headers(false),
			}).then(function () {
				return true
			})
		}
		var list = readLocal().filter(function (r) {
			return r.id !== id
		})
		writeLocal(list)
		emit()
		return Promise.resolve(true)
	}

	function exportJSON() {
		return JSON.stringify({ version: 1, exportedAt: now(), reviews: readLocal() }, null, 2)
	}
	function importJSON(text, replace) {
		var data = JSON.parse(text)
		var rows = Array.isArray(data) ? data : data && data.reviews
		if (!Array.isArray(rows)) throw new Error('В файле нет массива reviews')
		var incoming = rows.map(normalize)
		var list = replace ? [] : readLocal()
		incoming.forEach(function (r) {
			var i = list.findIndex(function (x) {
				return x.id === r.id
			})
			if (i >= 0) list[i] = r
			else list.unshift(r)
		})
		if (!writeLocal(list)) throw new Error('Хранилище браузера переполнено')
		emit()
		return incoming.length
	}

	/* ------------------------------ антиспам ------------------------------ */
	function rateRead() {
		try {
			var a = JSON.parse(localStorage.getItem(CFG.rateKey) || '[]')
			if (!Array.isArray(a)) return []
			var cut = Date.now() - CFG.rateWindowMs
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
			localStorage.setItem(CFG.rateKey, JSON.stringify(a))
		} catch (e) {}
	}
	function fingerprint(text) {
		return String(text).toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 400)
	}
	function isDuplicate(text) {
		var fp = fingerprint(text)
		if (!fp) return false
		var cut = Date.now() - CFG.dupWindowMs
		return readLocal().some(function (r) {
			return new Date(r.createdAt).getTime() > cut && fingerprint(r.text) === fp
		})
	}

	/* ------------------------------ фотография ------------------------------ */
	function validatePhoto(file) {
		if (!file) return ''
		if (CFG.photoTypes.indexOf(file.type) < 0) {
			return 'Допустимые форматы фотографии: JPG, PNG или WebP.'
		}
		if (file.size > CFG.maxPhotoBytes) {
			return (
				'Фотография больше ' +
				Math.round(CFG.maxPhotoBytes / 1024 / 1024) +
				' МБ. Выберите файл поменьше.'
			)
		}
		return ''
	}

	function processPhoto(file) {
		var err = validatePhoto(file)
		if (err) return Promise.reject(new Error(err))
		return new Promise(function (resolve, reject) {
			var reader = new FileReader()
			reader.onerror = function () {
				reject(new Error('Не удалось прочитать файл.'))
			}
			reader.onload = function () {
				var img = new Image()
				img.onerror = function () {
					reject(new Error('Файл повреждён или не является изображением.'))
				}
				img.onload = function () {
					var max = CFG.photoMaxEdge
					var w = img.naturalWidth || img.width
					var h = img.naturalHeight || img.height
					if (!w || !h) {
						reject(new Error('Не удалось определить размер изображения.'))
						return
					}
					var k = Math.min(1, max / Math.max(w, h))
					var cw = Math.max(1, Math.round(w * k))
					var ch = Math.max(1, Math.round(h * k))
					var canvas = document.createElement('canvas')
					canvas.width = cw
					canvas.height = ch
					var ctx = canvas.getContext('2d')
					ctx.fillStyle = '#FFFFFF'
					ctx.fillRect(0, 0, cw, ch)
					ctx.drawImage(img, 0, 0, cw, ch)
					var src
					try {
						src = canvas.toDataURL('image/jpeg', CFG.photoQuality)
					} catch (e) {
						reject(new Error('Браузер не смог обработать изображение.'))
						return
					}
					resolve({
						src: src,
						name: file.name || 'photo.jpg',
						w: cw,
						h: ch,
						bytes: Math.round(src.length * 0.75),
					})
				}
				img.src = String(reader.result)
			}
			reader.readAsDataURL(file)
		})
	}

	function uploadPhoto(photo) {
		if (!isServer() || !CFG.uploadEndpoint) return Promise.resolve(photo)
		return req(CFG.uploadEndpoint, {
			method: 'POST',
			headers: headers(true),
			body: JSON.stringify(photo),
		}).then(function (json) {
			var src = (json && (json.src || json.url)) || photo.src
			return { src: src, name: photo.name }
		})
	}

	/* ------------------------------ прочее ------------------------------ */
	function fmtDate(iso) {
		if (!iso) return ''
		var d = new Date(iso)
		if (isNaN(d)) return ''
		return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })
	}
	function download(filename, text, mime) {
		var blob = new Blob([text], { type: mime || 'application/json;charset=utf-8' })
		var url = URL.createObjectURL(blob)
		var a = document.createElement('a')
		a.href = url
		a.download = filename
		document.body.appendChild(a)
		a.click()
		document.body.removeChild(a)
		setTimeout(function () {
			URL.revokeObjectURL(url)
		}, 1500)
	}

	return {
		config: CFG,
		categories: categories,
		catLabel: catLabel,
		mode: mode,
		isServer: isServer,
		normalize: normalize,
		listApproved: listApproved,
		listAll: listAll,
		submit: submit,
		setStatus: setStatus,
		createManual: createManual,
		updateManual: updateManual,
		remove: remove,
		exportJSON: exportJSON,
		importJSON: importJSON,
		rateRead: rateRead,
		ratePush: ratePush,
		isDuplicate: isDuplicate,
		validatePhoto: validatePhoto,
		processPhoto: processPhoto,
		uploadPhoto: uploadPhoto,
		fmtDate: fmtDate,
		download: download,
		uid: uid,
		now: now,
	}
})()
