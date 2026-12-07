/* ==========================================================================
   WORDMASTER · ОБЩИЙ СЛОЙ ТОВАРОВ
   Один источник данных, одна разметка карточек, одно окно «Подробнее»,
   один список выбора. Ключи совпадают с каталогом:
     wm-shop-request — общий список выбранных позиций
     wm-leads-v1     — общее хранилище заявок
   --------------------------------------------------------------------------
   ИСПРАВЛЕНО: экран подтверждения заявки.
   Раньше после отправки панель оставалась прокрученной и с обрезкой,
   поэтому вместо подтверждения была видна пустая полоса. Теперь стадия
   окна переключается одной функцией, прокрутка сбрасывается, а сам экран
   подтверждения имеет собственные стили (.shop-done) и инлайн-страховку.
   ========================================================================== */
;(function () {
	'use strict'
	if (window.WMShop || window.__wmShop) return

	var CFG = Object.assign({ submitEndpoint: '' }, window.WM_SHOP_CONFIG || {})
	var LIST_KEY = 'wm-shop-request'
	var LEADS_KEY = 'wm-leads-v1'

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
	var money = function (v) {
		return Math.round(v).toLocaleString('ru-RU') + ' ₽'
	}
	function plural(n, f) {
		var a = Math.abs(n) % 100,
			b = a % 10
		if (a > 10 && a < 20) return f[2]
		if (b > 1 && b < 5) return f[1]
		if (b === 1) return f[0]
		return f[2]
	}
	function num(v) {
		if (v == null || v === '') return null
		if (typeof v === 'number') return isFinite(v) ? v : null
		var m = String(v)
			.replace(/\s/g, '')
			.replace(',', '.')
			.match(/-?\d+(\.\d+)?/)
		return m ? parseFloat(m[0]) : null
	}

	/* ---------------- ярлыки характеристик ---------------- */
	var LABELS = {
		power: 'Мощность',
		input: 'Входное напряжение',
		range: 'Диапазон входного напряжения',
		out: 'Выходное напряжение',
		accuracy: 'Точность стабилизации',
		acc: 'Точность стабилизации',
		response: 'Скорость реакции',
		speed: 'Быстродействие',
		steps: 'Число ступеней',
		eff: 'КПД',
		overload: 'Перегрузочная способность',
		bypass: 'Байпас',
		noise: 'Шум',
		transfer: 'Переключение на резерв',
		switch: 'Переключение на резерв',
		battery: 'Напряжение АКБ',
		batt: 'Батарея: напряжение / ток',
		pv: 'Солнечный вход',
		mppt: 'MPPT',
		ac: 'Выход AC',
		parallel: 'Параллельная работа',
		com: 'Интерфейсы и связь',
		energy: 'Запас энергии',
		voltage: 'Напряжение',
		volt: 'Номинальное напряжение',
		capacityAh: 'Ёмкость',
		ah: 'Ёмкость',
		chemistry: 'Тип элементов',
		chem: 'Химия элементов',
		cycles: 'Ресурс циклов',
		dod: 'Полезная глубина разряда',
		current: 'Ток заряда / разряда',
		bms: 'BMS и связь',
		runtime: 'Автономия',
		composition: 'Состав комплекта',
		protection: 'Защита в щите',
		cable: 'Кабельная линия',
		install: 'Срок монтажа',
		term: 'Срок монтажа',
		cells: 'Тип ячеек',
		voc: 'Напряжение холостого хода',
		isc: 'Ток короткого замыкания',
		rated: 'Номинальный ток',
		poles: 'Полюсность',
		curve: 'Характеристика',
		breaking: 'Отключающая способность',
		impulse: 'Импульсный ток',
		up: 'Уровень защиты Up',
		positions: 'Положения',
		cores: 'Жилы и сечение',
		material: 'Материал',
		insulation: 'Изоляция',
		ampacity: 'Допустимый ток',
		length: 'Длина',
		modules: 'Модульность',
		buses: 'Шины',
		std: 'Стандарт',
		type: 'Тип устройства',
		mount: 'Исполнение',
		ip: 'Степень защиты',
		temp: 'Рабочая температура',
		size: 'Габариты (Ш×В×Г)',
		weight: 'Масса',
		warranty: 'Гарантия',
		width: 'Ширина на рейке',
	}
	var CARD_KEYS = {
		stab: ['power', 'range', 'acc', 'mount'],
		inv: ['power', 'batt', 'switch', 'mount'],
		batt: ['energy', 'volt', 'cycles', 'mount'],
		kit: ['power', 'energy', 'runtime', 'mount'],
		pv: ['power', 'cells', 'eff', 'size'],
		part: ['rated', 'poles', 'ip', 'width'],
	}
	var GROUP_OF_CAT = {
		stabilizers: 'stab',
		inverters: 'inv',
		batteries: 'batt',
		kits: 'kit',
		panels: 'pv',
		automation: 'part',
		'stab-1': 'stab',
		'stab-3': 'stab',
		'inv-hybrid': 'inv',
		'inv-offgrid': 'inv',
		'inv-ongrid': 'inv',
		'batt-lfp': 'batt',
		'batt-agm': 'batt',
		kit: 'kit',
		part: 'part',
	}
	var GROUP_LABEL = {
		stab: 'Стабилизаторы напряжения',
		inv: 'Инверторы и резерв',
		batt: 'Аккумуляторы',
		kit: 'Готовые комплекты',
		pv: 'Солнечные панели',
		part: 'Щиты и автоматика',
	}
	var GROUP_HUE = {
		stab: 'amber',
		inv: 'slate',
		batt: 'pa',
		kit: 'copper',
		pv: 'brass',
		part: 'oxide',
	}
	var STOCK = { in: 'В наличии', low: 'Осталось мало', order: 'Под заказ' }

	/* ---------------- нормализация ---------------- */
	function normalize() {
		var out = []
		var shop = window.WM_SHOP
		if (shop && Array.isArray(shop.products) && shop.products.length) {
			out = shop.products.map(function (p) {
				var s = p.specs || {}
				return {
					id: String(p.id),
					brand: p.brand || '—',
					name: p.name || p.model || String(p.id),
					cat: p.cat,
					group: GROUP_OF_CAT[p.cat] || 'part',
					price: p.price == null ? null : Number(p.price),
					stock: p.stock || 'order',
					image: p.image || '',
					power: num(s.power) != null ? num(s.power) : num(s.ac),
					capacity: num(s.energy),
					volt: num(s.voltage) != null ? num(s.voltage) : num(s.volt),
					ah: num(s.capacityAh) != null ? num(s.capacityAh) : num(s.ah),
					phases: p.phases || (s.poles ? (/3/.test(String(s.poles)) ? 3 : 1) : null),
					battType: /lifepo/i.test(String(s.chemistry || ''))
						? 'lifepo4'
						: /gel/i.test(String(s.chemistry || ''))
							? 'gel'
							: /agm/i.test(String(s.chemistry || ''))
								? 'agm'
								: null,
					purpose: Array.isArray(p.purpose) ? p.purpose : [],
					desc: p.short || p.desc || '',
					about: p.about || p.short || p.desc || '',
					features: Array.isArray(p.features) ? p.features : [],
					specs: s,
					warranty: num(s.warranty),
				}
			})
		} else if (window.VM_CATALOG && Array.isArray(window.VM_CATALOG.products)) {
			out = window.VM_CATALOG.products.map(function (p) {
				var s = p.s || {}
				return {
					id: String(p.id),
					brand: p.brand || '—',
					name: p.model || String(p.id),
					cat: p.cat,
					group: p.group || GROUP_OF_CAT[p.cat] || 'part',
					price: p.price == null ? null : Number(p.price),
					stock: p.stock || 'order',
					image: (p.images && p.images[0] && p.images[0].src) || '',
					power: num(p.power),
					capacity: num(p.capacity),
					volt: num(p.volt),
					ah: num(p.ah),
					phases: p.phases || null,
					battType: p.battType || null,
					purpose: Array.isArray(p.purpose) ? p.purpose : [],
					desc: p.desc || '',
					about: p.desc || '',
					features: [],
					specs: s,
					warranty: num(p.warranty),
				}
			})
		}
		return out
	}

	var PRODUCTS = normalize()
	var byId = function (id) {
		for (var i = 0; i < PRODUCTS.length; i++) if (PRODUCTS[i].id === String(id)) return PRODUCTS[i]
		return null
	}
	var hueClass = function (p) {
		return 'shop-hue--' + (GROUP_HUE[p.group] || 'pa')
	}

	/* ---------------- графика категорий ---------------- */
	var uid = 0
	function art(p) {
		var n = ++uid
		var head =
			'<svg viewBox="0 0 400 300" role="img" aria-label="' +
			esc(p.name + ' — схематичное изображение') +
			'">' +
			'<defs><linearGradient id="kbg' +
			n +
			'" x1="0" y1="0" x2=".3" y2="1">' +
			'<stop offset="0" stop-color="#FFFCF6"/><stop offset="1" stop-color="#EDE4D6"/></linearGradient>' +
			'<linearGradient id="kbx' +
			n +
			'" x1="0" y1="0" x2=".3" y2="1">' +
			'<stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#E4DACA"/></linearGradient>' +
			'<linearGradient id="ksc' +
			n +
			'" x1="0" y1="0" x2=".2" y2="1">' +
			'<stop offset="0" stop-color="#2A3138"/><stop offset="1" stop-color="#141A20"/></linearGradient></defs>' +
			'<rect width="400" height="300" fill="url(#kbg' +
			n +
			')"/>' +
			'<ellipse cx="200" cy="264" rx="118" ry="11" fill="#6B5A3E" opacity=".1"/>'
		var B = 'url(#kbx' + n + ')',
			S = 'url(#ksc' + n + ')'
		var body = ''
		if (p.group === 'stab') {
			body =
				'<rect x="132" y="46" width="136" height="204" rx="10" fill="' +
				B +
				'" stroke="#C6B9A5" stroke-width="1.4"/>' +
				'<rect x="144" y="46" width="112" height="4" rx="2" fill="#C08A2A"/>' +
				'<rect x="148" y="72" width="104" height="52" rx="6" fill="' +
				S +
				'"/>' +
				'<text x="162" y="108" font-family="monospace" font-size="25" font-weight="700" fill="#E8C87A">220</text>' +
				'<text x="228" y="108" font-family="monospace" font-size="11" fill="#9A8B72">В</text>' +
				'<g fill="#5FA894"><rect x="148" y="134" width="14" height="8" rx="2"/><rect x="166" y="134" width="14" height="8" rx="2"/><rect x="184" y="134" width="14" height="8" rx="2"/></g>' +
				'<g fill="#D9CDBB"><rect x="202" y="134" width="14" height="8" rx="2"/><rect x="220" y="134" width="14" height="8" rx="2"/><rect x="238" y="134" width="14" height="8" rx="2"/></g>' +
				'<circle cx="200" cy="174" r="17" fill="#EFE7DA" stroke="#C6B9A5"/><circle cx="200" cy="174" r="11" fill="#A8873F"/>' +
				'<path d="M200 174v-8" stroke="#43310A" stroke-width="2.2" stroke-linecap="round"/>' +
				'<g fill="#D6CAB8"><rect x="148" y="204" width="104" height="4" rx="2"/><rect x="148" y="214" width="104" height="4" rx="2"/><rect x="148" y="224" width="104" height="4" rx="2"/><rect x="148" y="234" width="104" height="4" rx="2"/></g>'
		} else if (p.group === 'inv') {
			body =
				'<g fill="#C6B9A5"><rect x="272" y="60" width="4" height="178" rx="2"/><rect x="280" y="60" width="4" height="178" rx="2"/><rect x="288" y="60" width="4" height="178" rx="2"/><rect x="296" y="60" width="4" height="178" rx="2"/></g>' +
				'<rect x="112" y="42" width="160" height="204" rx="10" fill="' +
				B +
				'" stroke="#C6B9A5" stroke-width="1.4"/>' +
				'<rect x="124" y="42" width="136" height="4" rx="2" fill="#35618C"/>' +
				'<rect x="128" y="66" width="128" height="64" rx="6" fill="' +
				S +
				'"/>' +
				'<path d="M140 106q10-18 20 0t20 0t20 0t20 0" fill="none" stroke="#7FC8E8" stroke-width="2.4" stroke-linecap="round"/>' +
				'<text x="140" y="88" font-family="monospace" font-size="12" font-weight="700" fill="#A8CCE8">220 В · 50 Гц</text>' +
				'<g><rect x="128" y="144" width="38" height="42" rx="5" fill="#EFE7DA" stroke="#C6B9A5"/><rect x="173" y="144" width="38" height="42" rx="5" fill="#EFE7DA" stroke="#C6B9A5"/><rect x="218" y="144" width="38" height="42" rx="5" fill="#EFE7DA" stroke="#C6B9A5"/></g>' +
				'<g><circle cx="141" cy="160" r="5" fill="#A8873F"/><circle cx="153" cy="160" r="5" fill="#A8873F"/><circle cx="186" cy="160" r="5" fill="#2F6F5E"/><circle cx="198" cy="160" r="5" fill="#2F6F5E"/><circle cx="231" cy="160" r="5" fill="#9C3B2E"/><circle cx="243" cy="160" r="5" fill="#35618C"/></g>' +
				'<g font-family="monospace" font-size="7.5" font-weight="700" fill="#6E675D" text-anchor="middle"><text x="147" y="180">PV</text><text x="192" y="180">BAT</text><text x="237" y="180">AC</text></g>' +
				'<g fill="#D6CAB8"><rect x="128" y="200" width="128" height="4" rx="2"/><rect x="128" y="210" width="128" height="4" rx="2"/><rect x="128" y="220" width="128" height="4" rx="2"/></g>'
		} else if (p.group === 'batt') {
			body =
				'<rect x="98" y="76" width="204" height="10" rx="3" fill="#CFC3B0"/>' +
				'<rect x="168" y="66" width="64" height="12" rx="6" fill="#D8CDBB" stroke="#B7AB97"/>' +
				'<rect x="110" y="86" width="180" height="140" rx="9" fill="' +
				B +
				'" stroke="#C6B9A5" stroke-width="1.4"/>' +
				'<rect x="122" y="86" width="156" height="4" rx="2" fill="#2F6F5E"/>' +
				'<rect x="126" y="106" width="106" height="50" rx="6" fill="' +
				S +
				'"/>' +
				'<text x="134" y="124" font-family="monospace" font-size="12" font-weight="700" fill="#7FE3C4">51.2 В</text>' +
				'<g><rect x="134" y="132" width="14" height="14" rx="2" fill="#5FA894"/><rect x="152" y="132" width="14" height="14" rx="2" fill="#5FA894"/><rect x="170" y="132" width="14" height="14" rx="2" fill="#5FA894"/><rect x="188" y="132" width="14" height="14" rx="2" fill="#5FA894"/><rect x="206" y="132" width="14" height="14" rx="2" fill="#3A4A44"/></g>' +
				'<circle cx="258" cy="118" r="11" fill="#9C3B2E"/><path d="M253 118h10M258 113v10" stroke="#FFF3EC" stroke-width="2" stroke-linecap="round"/>' +
				'<circle cx="258" cy="148" r="11" fill="#2C3540"/><path d="M253 148h10" stroke="#E8EEF4" stroke-width="2" stroke-linecap="round"/>' +
				'<path d="M126 172h148" stroke="#D6CAB8" stroke-width="1.2"/>' +
				'<circle cx="132" cy="188" r="3.4" fill="#2F6F5E"/>' +
				'<text x="142" y="191" font-family="monospace" font-size="8" font-weight="700" fill="#4A453D">BMS</text>' +
				'<g fill="#D6CAB8"><rect x="126" y="202" width="60" height="4" rx="2"/><rect x="126" y="210" width="92" height="4" rx="2"/></g>'
		} else if (p.group === 'pv') {
			body =
				'<circle cx="332" cy="54" r="15" fill="#FFE3B0" stroke="#E8A94E" stroke-width="1.2"/>' +
				'<polygon points="238,206 372,206 392,128 258,128" fill="#1B2530"/>' +
				'<polygon points="238,206 372,206 392,128 258,128" fill="none" stroke="#ADA494" stroke-width="3"/>' +
				'<polygon points="60,230 250,230 280,120 90,120" fill="#22303F"/>' +
				'<g stroke="#5A708C" stroke-width="1" opacity=".7"><path d="M91.7 230 121.7 120M123.3 230 153.3 120M155 230 185 120M186.7 230 216.7 120M218.3 230 248.3 120"/><path d="M67.5 202.5h190M75 175h190M82.5 147.5h190"/></g>' +
				'<polygon points="60,230 250,230 280,120 90,120" fill="#FFFFFF" opacity=".08"/>' +
				'<polygon points="60,230 250,230 280,120 90,120" fill="none" stroke="#B9B2A4" stroke-width="4"/>' +
				'<path d="M96 230v26M232 230v26" stroke="#B7AB97" stroke-width="6" stroke-linecap="round"/>'
		} else if (p.group === 'kit') {
			body =
				'<rect x="40" y="52" width="320" height="190" rx="8" fill="#EFE7DA" stroke="#C0B39E" stroke-width="1.4"/>' +
				'<rect x="56" y="74" width="88" height="118" rx="5" fill="' +
				B +
				'" stroke="#C6B9A5"/>' +
				'<rect x="64" y="88" width="72" height="7" rx="2" fill="#D6CAB8"/>' +
				'<g><rect x="66" y="98" width="15" height="30" rx="2.5" fill="#EFE7DA" stroke="#C6B9A5"/><rect x="84" y="98" width="15" height="30" rx="2.5" fill="#EFE7DA" stroke="#C6B9A5"/><rect x="102" y="98" width="15" height="30" rx="2.5" fill="#EFE7DA" stroke="#C6B9A5"/><rect x="120" y="98" width="14" height="30" rx="2.5" fill="#EFE7DA" stroke="#C6B9A5"/></g>' +
				'<g><rect x="70" y="105" width="7" height="11" rx="1.5" fill="#9C3B2E"/><rect x="88" y="105" width="7" height="11" rx="1.5" fill="#C08A2A"/><rect x="106" y="105" width="7" height="11" rx="1.5" fill="#35618C"/><rect x="123" y="105" width="7" height="11" rx="1.5" fill="#2F6F5E"/></g>' +
				'<rect x="160" y="74" width="76" height="118" rx="5" fill="' +
				B +
				'" stroke="#C6B9A5"/>' +
				'<rect x="168" y="88" width="60" height="32" rx="4" fill="' +
				S +
				'"/>' +
				'<g fill="#D6CAB8"><rect x="168" y="128" width="60" height="4" rx="2"/><rect x="168" y="138" width="60" height="4" rx="2"/><rect x="168" y="148" width="60" height="4" rx="2"/></g>' +
				'<rect x="252" y="96" width="92" height="96" rx="5" fill="' +
				B +
				'" stroke="#C6B9A5"/>' +
				'<rect x="260" y="110" width="60" height="28" rx="4" fill="' +
				S +
				'"/>' +
				'<circle cx="332" cy="116" r="6" fill="#9C3B2E"/><circle cx="332" cy="134" r="6" fill="#2C3540"/>' +
				'<path d="M144 130h16M236 130h16" stroke="#2F6F5E" stroke-width="2.4" stroke-linecap="round"/>'
		} else {
			body =
				'<rect x="96" y="46" width="208" height="200" rx="8" fill="' +
				B +
				'" stroke="#C6B9A5" stroke-width="1.4"/>' +
				'<rect x="108" y="46" width="184" height="4" rx="2" fill="#9C3B2E"/>' +
				'<rect x="112" y="66" width="176" height="160" rx="5" fill="#F3EBDE" stroke="#C0B39E"/>' +
				'<g><rect x="124" y="82" width="152" height="9" rx="3" fill="#CFC3B0"/><rect x="124" y="148" width="152" height="9" rx="3" fill="#CFC3B0"/></g>' +
				'<g><rect x="126" y="94" width="22" height="46" rx="3" fill="#FFFDF8" stroke="#C6B9A5"/><rect x="132" y="106" width="10" height="16" rx="2" fill="#9C3B2E"/>' +
				'<rect x="152" y="94" width="22" height="46" rx="3" fill="#FFFDF8" stroke="#C6B9A5"/><rect x="158" y="106" width="10" height="16" rx="2" fill="#C08A2A"/>' +
				'<rect x="178" y="94" width="22" height="46" rx="3" fill="#FFFDF8" stroke="#C6B9A5"/><rect x="184" y="106" width="10" height="16" rx="2" fill="#35618C"/>' +
				'<rect x="204" y="94" width="22" height="46" rx="3" fill="#FFFDF8" stroke="#C6B9A5"/><rect x="210" y="106" width="10" height="16" rx="2" fill="#2F6F5E"/>' +
				'<rect x="230" y="94" width="22" height="46" rx="3" fill="#FFFDF8" stroke="#C6B9A5"/><rect x="236" y="106" width="10" height="16" rx="2" fill="#A8873F"/>' +
				'<rect x="256" y="94" width="20" height="46" rx="3" fill="#FFFDF8" stroke="#C6B9A5"/><rect x="261" y="106" width="10" height="16" rx="2" fill="#B4652A"/></g>' +
				'<rect x="126" y="160" width="70" height="16" rx="4" fill="#35618C" opacity=".85"/>' +
				'<rect x="206" y="160" width="70" height="16" rx="4" fill="#2F6F5E" opacity=".85"/>'
		}
		return head + body + '</svg>'
	}
	function media(p, cls) {
		if (p.image)
			return (
				'<img class="' +
				cls +
				'" src="' +
				esc(p.image) +
				'" alt="' +
				esc(p.name + ' — ' + p.brand) +
				'" loading="lazy" decoding="async">'
			)
		return art(p)
	}

	/* ---------------- карточка ---------------- */
	function specRows(p) {
		var keys = CARD_KEYS[p.group] || []
		var out = ''
		keys.forEach(function (k) {
			var v = p.specs[k]
			if (v == null || v === '') return
			out += '<div><dt>' + esc(LABELS[k] || k) + '</dt><dd>' + esc(v) + '</dd></div>'
		})
		if (!out) {
			if (p.power != null) out += '<div><dt>Мощность</dt><dd>' + p.power + '</dd></div>'
			if (p.capacity != null) out += '<div><dt>Ёмкость</dt><dd>' + p.capacity + ' кВт·ч</dd></div>'
		}
		return out
	}
	function priceHTML(p, big) {
		var cls = big ? 'shop-detail__price' : 'shop-card__price'
		if (p.price == null) {
			return (
				'<p class="' +
				cls +
				' ' +
				cls +
				'--ask"><b>Под заказ</b>' +
				(big ? '<span>Стоимость уточнит инженер</span>' : '<i>уточнить стоимость</i>') +
				'</p>'
			)
		}
		return (
			'<p class="' +
			cls +
			'"><b>' +
			money(p.price) +
			'</b><i>' +
			esc(STOCK[p.stock] || '') +
			'</i>' +
			(big ? '<span>' + esc(STOCK[p.stock] || '') + '</span>' : '') +
			'</p>'
		)
	}
	function card(p, reason) {
		var li = document.createElement('li')
		li.className = 'shop-cell'
		li.innerHTML =
			'<article class="shop-card ' +
			hueClass(p) +
			'" data-id="' +
			esc(p.id) +
			'">' +
			'<div class="shop-card__media">' +
			media(p, 'shop-card__img') +
			'<span class="shop-card__tag">' +
			esc(GROUP_LABEL[p.group] || '') +
			'</span>' +
			(p.image ? '' : '<span class="shop-card__demo">схема</span>') +
			'</div>' +
			'<div class="shop-card__body">' +
			'<h3 class="shop-card__name">' +
			esc(p.name) +
			'</h3>' +
			'<p class="shop-card__brand">' +
			esc(p.brand) +
			'</p>' +
			'<p class="shop-card__desc">' +
			esc(p.desc) +
			'</p>' +
			'<dl class="shop-card__specs">' +
			specRows(p) +
			'</dl>' +
			(reason
				? '<p class="calc-why"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg><span>' +
					esc(reason) +
					'</span></p>'
				: '') +
			'<div class="shop-card__foot">' +
			priceHTML(p, false) +
			'<div class="shop-card__acts">' +
			'<button type="button" class="shop-btn shop-btn--ghost" data-shop-detail="' +
			esc(p.id) +
			'">Подробнее</button>' +
			'<button type="button" class="shop-btn shop-btn--primary" data-shop-add="' +
			esc(p.id) +
			'"><span data-shop-add-label>В заявку</span></button>' +
			'</div>' +
			'</div>' +
			'</div>' +
			'</article>'
		return li
	}

	/* ---------------- список выбора ---------------- */
	var list = []
	try {
		list = (JSON.parse(localStorage.getItem(LIST_KEY) || '[]') || [])
			.filter(function (l) {
				return l && byId(l.id)
			})
			.map(function (l) {
				return { id: String(l.id), qty: Math.max(1, Math.min(20, Number(l.qty) || 1)) }
			})
	} catch (e) {
		list = []
	}

	function save() {
		try {
			localStorage.setItem(LIST_KEY, JSON.stringify(list))
		} catch (e) {}
		try {
			window.dispatchEvent(new CustomEvent('wm:shop-list'))
		} catch (e) {}
	}
	function inList(id) {
		return list.some(function (l) {
			return l.id === String(id)
		})
	}
	function totals() {
		var sum = 0,
			ask = 0,
			units = 0
		list.forEach(function (l) {
			var p = byId(l.id)
			if (!p) return
			units += l.qty
			if (p.price == null) ask += l.qty
			else sum += p.price * l.qty
		})
		return { positions: list.length, units: units, sum: sum, ask: ask }
	}
	function add(id, qty) {
		var p = byId(id)
		if (!p) return
		var l = null
		list.forEach(function (x) {
			if (x.id === String(id)) l = x
		})
		if (l) l.qty = Math.min(20, l.qty + (qty || 1))
		else list.push({ id: String(id), qty: qty || 1 })
		save()
		paintPill()
		syncButtons()
		if (current === 'order') renderOrder()
		toast('Добавлено: ' + p.name)
	}
	function setQty(id, q) {
		var i = -1
		list.forEach(function (x, k) {
			if (x.id === String(id)) i = k
		})
		if (i < 0) return
		if (q <= 0) list.splice(i, 1)
		else list[i].qty = Math.min(20, q)
		save()
		paintPill()
		syncButtons()
		renderOrder()
	}
	function syncButtons() {
		document.querySelectorAll('[data-shop-add]').forEach(function (b) {
			var on = inList(b.getAttribute('data-shop-add'))
			var l = b.querySelector('[data-shop-add-label]')
			var t = on ? 'В заявке ✓' : 'В заявку'
			if (l) {
				if (l.textContent !== t) l.textContent = t
			} else if (b.textContent.trim() !== t) b.textContent = t
		})
	}

	/* ---------------- окна ---------------- */
	var layers = {},
		current = null,
		lastFocus = null
	var FOCUS =
		'a[href],button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])'
	function focusables(el) {
		return Array.prototype.slice.call(el.querySelectorAll(FOCUS)).filter(function (n) {
			return n.offsetParent !== null
		})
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
	function resetScroll(el) {
		if (!el) return
		el.scrollTop = 0
		Array.prototype.forEach.call(el.querySelectorAll('*'), function (n) {
			if (n.scrollTop) n.scrollTop = 0
		})
	}
	function openLayer(name, trigger) {
		var el = layers[name]
		if (!el || current === name) return
		if (current && layers[current]) {
			layers[current].classList.remove('is-open')
			layers[current].setAttribute('aria-hidden', 'true')
		}
		if (!current) lastFocus = trigger || document.activeElement
		current = name
		if (name === 'order') {
			setStage('form')
			renderOrder()
		}
		el.classList.add('is-open')
		el.setAttribute('aria-hidden', 'false')
		lock(true)
		var panel = el.querySelector('.wfm__panel')
		if (panel) panel.scrollTop = 0
		setTimeout(function () {
			var f = focusables(el),
				t = f[1] || f[0]
			if (t) t.focus()
		}, 120)
	}
	function closeLayer() {
		if (!current) return
		var name = current,
			el = layers[name]
		el.classList.remove('is-open')
		el.setAttribute('aria-hidden', 'true')
		current = null
		lock(false)
		if (lastFocus && lastFocus.focus) lastFocus.focus()
		lastFocus = null
		if (name === 'order') setTimeout(resetOrder, 280)
	}
	var X =
		'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>'

	/* ---------- стадия окна заявки: форма / подтверждение ---------- */
	var orderStage = 'form'
	function setStage(stage) {
		orderStage = stage
		var wrap = $('shopOrderWrap'),
			done = $('shopOrderDone')
		var isDone = stage === 'done'
		if (wrap) {
			wrap.hidden = !isDone ? false : true
			wrap.style.display = isDone ? 'none' : ''
		}
		if (done) {
			done.hidden = !isDone
			done.style.display = isDone ? 'flex' : 'none'
		}
		var panel = $('shopOrderPanel')
		if (panel) {
			panel.style.overflowY = 'auto'
			panel.scrollTop = 0
			resetScroll(panel)
		}
	}

	function build() {
		if (!$('shopDetailModal')) {
			var d = document.createElement('div')
			d.className = 'wfm'
			d.id = 'shopDetailModal'
			d.setAttribute('role', 'dialog')
			d.setAttribute('aria-modal', 'true')
			d.setAttribute('aria-labelledby', 'shopDetailTitle')
			d.setAttribute('aria-hidden', 'true')
			d.innerHTML =
				'<div class="wfm__panel wfm__panel--shop"><div id="shopDetailBody" class="shop-detail shop-scroll"></div></div>'
			document.body.appendChild(d)
		}
		if (!$('shopOrderModal')) {
			var o = document.createElement('div')
			o.className = 'wfm'
			o.id = 'shopOrderModal'
			o.setAttribute('role', 'dialog')
			o.setAttribute('aria-modal', 'true')
			o.setAttribute('aria-labelledby', 'shopOrderTitle')
			o.setAttribute('aria-hidden', 'true')
			o.innerHTML =
				'<div class="wfm__panel wfm__panel--shop" id="shopOrderPanel">' +
				'<button class="wfm__x" type="button" data-shop-close aria-label="Закрыть">' +
				X +
				'</button>' +
				'<div id="shopOrderWrap">' +
				'<div class="wfm__head"><span class="wfm__eyebrow">Мой выбор</span>' +
				'<h2 class="wfm__title" id="shopOrderTitle">Отправить заявку инженеру</h2>' +
				'<p class="wfm__sub">Проверим наличие и совместимость с вашей сетью, подтвердим срок и посчитаем смету. Замер и расчёт — бесплатно.</p></div>' +
				'<div class="shop-order">' +
				'<div class="shop-order__form shop-scroll">' +
				'<p class="wf__err" id="shopFormError" hidden style="display:block;margin-bottom:.9rem"></p>' +
				'<form id="shopOrderForm" novalidate>' +
				'<div class="wf"><label class="wf__l" for="shopAutoName">Первая позиция <i>подставляется автоматически</i></label>' +
				'<input class="wf__in" type="text" id="shopAutoName" readonly tabindex="-1" placeholder="Подберёт инженер"></div>' +
				'<div class="wf" id="gShopName"><label class="wf__l" for="shopName">Как вас зовут</label>' +
				'<input class="wf__in" type="text" id="shopName" autocomplete="given-name" placeholder="Например, Александр">' +
				'<span class="wf__err">Введите имя — хотя бы две буквы</span></div>' +
				'<div class="wf__row">' +
				'<div class="wf" id="gShopPhone"><label class="wf__l" for="shopPhone">Номер телефона</label>' +
				'<input class="wf__in" type="tel" id="shopPhone" inputmode="tel" placeholder="+7 (___) ___-__-__">' +
				'<span class="wf__err">11 цифр</span></div>' +
				'<div class="wf" id="gShopEmail"><label class="wf__l" for="shopEmail">Почта <i>необязательно</i></label>' +
				'<input class="wf__in" type="email" id="shopEmail" autocomplete="email" placeholder="you@mail.ru">' +
				'<span class="wf__err">Проверьте адрес почты</span></div>' +
				'</div>' +
				'<div class="wf"><label class="wf__l" for="shopNote">Комментарий <i><span id="shopChars">0</span> / 1600</i></label>' +
				'<textarea class="wf__in" id="shopNote" maxlength="1600" placeholder="Адрес, что должно работать при отключении, удобное время выезда…"></textarea></div>' +
				'<div class="wf" id="gShopOk"><label class="wf-ok" for="shopOk">' +
				'<input type="checkbox" id="shopOk"><span class="wf-ok__box" aria-hidden="true"></span>' +
				'<span>Согласен на обработку персональных данных</span></label>' +
				'<span class="wf__err">Без согласия мы не можем принять заявку</span></div>' +
				'<button class="shop-btn shop-btn--primary shop-btn--full" type="submit" id="shopSubmit">' +
				'<span id="shopSubmitText">Отправить заявку</span><span class="wf-spin" id="shopSpin" aria-hidden="true"></span></button>' +
				'<p class="wf__privacy">Перезвоним в течение 15 минут в рабочее время. Никаких рассылок.</p>' +
				'</form>' +
				'</div>' +
				'<aside class="shop-order__side shop-scroll" aria-label="Выбранное оборудование">' +
				'<p class="shop-order__t">Оборудование в заявке</p>' +
				'<ul class="shop-items" id="shopItems"></ul>' +
				'<div class="shop-total">' +
				'<div class="shop-total__row"><span>Позиций</span><b id="shopSumPos">0</b></div>' +
				'<div class="shop-total__row"><span>Всего единиц</span><b id="shopSumUnits">0 шт</b></div>' +
				'<div class="shop-total__row shop-total__row--sum"><span>Оборудование, ориентировочно</span><b id="shopSumPrice">—</b></div>' +
				'<p class="shop-total__note" id="shopSumNote"></p>' +
				'</div>' +
				'<button class="shop-mini" type="button" id="shopClearList" style="width:100%;margin-top:.7rem">Очистить список</button>' +
				'<a class="shop-mini" href="catalog.html" style="display:block;width:100%;margin-top:.45rem;text-align:center;text-decoration:none">Вернуться в каталог</a>' +
				'</aside>' +
				'</div>' +
				'</div>' +
				/* ---------- ПОДТВЕРЖДЕНИЕ ---------- */
				'<div class="shop-done" id="shopOrderDone" hidden style="display:none">' +
				'<div class="shop-done__badge">' +
				'<span class="shop-done__i" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></span>' +
				'<span class="shop-done__stamp">Отправлено</span>' +
				'</div>' +
				'<h2 class="shop-done__t" id="shopDoneTitle">Расчёт отправлен инженеру</h2>' +
				'<p class="shop-done__s">Наряд сформирован. Перезвоним с номера <b class="mono">+7 (949) 120-38-90</b> и подтвердим состав, наличие и смету.</p>' +
				'<dl class="shop-done__grid">' +
				'<div><dt>Номер наряда</dt><dd class="mono" id="shopDoneNo">—</dd></div>' +
				'<div><dt>Позвоним до</dt><dd class="mono" id="shopDoneCall">—</dd></div>' +
				'<div><dt>Имя</dt><dd id="shopDoneName">—</dd></div>' +
				'<div><dt>Телефон</dt><dd class="mono" id="shopDonePhone">—</dd></div>' +
				'<div class="wide"><dt>Оборудование</dt><dd id="shopDonePos">—</dd></div>' +
				'<div class="wide" id="shopDoneCalcRow" hidden><dt>Что передано инженеру</dt><dd class="shop-done__calc mono" id="shopDoneCalc">—</dd></div>' +
				'</dl>' +
				'<div class="shop-done__acts">' +
				'<a class="shop-btn shop-btn--primary shop-btn--full" href="tel:+79491203890">' +
				'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.4 3.5h3.1l1.5 4-2 1.4a11.2 11.2 0 0 0 5.1 5.1l1.4-2 4 1.5v3.1a2 2 0 0 1-2.2 2A16.6 16.6 0 0 1 4.4 5.7a2 2 0 0 1 2-2.2z"/></svg>' +
				'<span>Позвонить сейчас</span></a>' +
				'<div class="shop-done__sub">' +
				'<button class="shop-mini" type="button" id="shopCopy">Скопировать заявку</button>' +
				'<button class="shop-mini shop-mini--ok" type="button" id="shopDoneClose">Готово</button>' +
				'</div>' +
				'</div>' +
				'<p class="shop-done__hint" id="shopDoneHint"></p>' +
				'</div>' +
				'</div>'
			document.body.appendChild(o)
		}
		if (!$('shopPill')) {
			var p = document.createElement('button')
			p.className = 'shop-pill'
			p.id = 'shopPill'
			p.type = 'button'
			p.hidden = true
			p.innerHTML =
				'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h2l2.4 10.4a2 2 0 0 0 2 1.6h7.2a2 2 0 0 0 2-1.6L21 8H7"/><circle cx="10" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/></svg>' +
				'<span>Мой выбор</span><b id="shopPillN">0</b>'
			document.body.appendChild(p)
		}
		if (!$('shopToast')) {
			var t = document.createElement('div')
			t.className = 'shop-toast'
			t.id = 'shopToast'
			t.hidden = true
			t.setAttribute('role', 'status')
			document.body.appendChild(t)
		}
		layers.detail = $('shopDetailModal')
		layers.order = $('shopOrderModal')
		Object.keys(layers).forEach(function (k) {
			layers[k].addEventListener('click', function (e) {
				if (e.target === layers[k] || e.target.closest('[data-shop-close]')) {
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
				var el = layers[current],
					f = focusables(el)
				if (!f.length) return
				var a = f[0],
					b = f[f.length - 1]
				if (!el.contains(document.activeElement)) {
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
	}

	/* ---------------- подробнее ---------------- */
	function openDetail(id, trigger) {
		var p = byId(id),
			host = $('shopDetailBody')
		if (!p || !host) return
		var rows = Object.keys(p.specs)
			.map(function (k) {
				var v = p.specs[k]
				if (v == null || v === '') return ''
				return '<tr><th scope="row">' + esc(LABELS[k] || k) + '</th><td>' + esc(v) + '</td></tr>'
			})
			.join('')
		host.className = 'shop-detail shop-scroll ' + hueClass(p)
		host.innerHTML =
			'<div class="shop-detail__head">' +
			'<div><p class="shop-detail__eyebrow">' +
			esc(GROUP_LABEL[p.group] || '') +
			'</p>' +
			'<h2 class="shop-detail__name" id="shopDetailTitle">' +
			esc(p.name) +
			'</h2>' +
			'<p class="shop-detail__brand">' +
			esc(p.brand) +
			'</p></div>' +
			'<button class="wfm__x" type="button" data-shop-close aria-label="Закрыть карточку" style="position:static;margin-left:auto">' +
			X +
			'</button>' +
			'</div>' +
			'<div class="shop-detail__grid">' +
			'<div><div class="shop-detail__media">' +
			media(p, 'shop-detail__img') +
			'</div>' +
			'<p class="shop-detail__medianote">' +
			(p.image
				? 'Фотография оборудования.'
				: 'Схематичное изображение категории. Фото конкретной модели отправим по запросу.') +
			'</p></div>' +
			'<div>' +
			priceHTML(p, true) +
			'<p class="shop-detail__about">' +
			esc(p.about || p.desc) +
			'</p>' +
			(p.purpose.length
				? '<p class="shop-detail__sub">Для каких задач</p><ul class="shop-chips">' +
					p.purpose
						.map(function (x) {
							return '<li>' + esc(x) + '</li>'
						})
						.join('') +
					'</ul>'
				: '') +
			(p.features.length
				? '<p class="shop-detail__sub">Особенности</p><ul class="shop-feats">' +
					p.features
						.map(function (x) {
							return (
								'<li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg><span>' +
								esc(x) +
								'</span></li>'
							)
						})
						.join('') +
					'</ul>'
				: '') +
			'<div class="shop-detail__acts">' +
			'<button type="button" class="shop-btn shop-btn--primary" data-shop-add="' +
			esc(p.id) +
			'"><span data-shop-add-label>В заявку</span></button>' +
			'<button type="button" class="shop-btn shop-btn--ghost" data-shop-close>Продолжить выбор</button>' +
			'</div>' +
			'<p class="shop-detail__ship"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>' +
			'<span>Онлайн-оплаты и курьерской доставки нет. Оборудование привозит бригада в день монтажа.</span></p>' +
			'</div>' +
			'</div>' +
			'<div class="shop-specs"><h3 class="shop-specs__t">Все характеристики</h3>' +
			(rows
				? '<div class="shop-specs__group"><table class="shop-specs__table"><tbody>' +
					rows +
					'</tbody></table></div>'
				: '<p class="shop-detail__medianote">Характеристики уточняются у инженера.</p>') +
			'</div>'
		syncButtons()
		openLayer('detail', trigger)
	}

	/* ---------------- заявка ---------------- */
	function paintPill() {
		var t = totals(),
			pill = $('shopPill'),
			n = $('shopPillN')
		if (n) n.textContent = t.positions
		if (pill) pill.hidden = t.positions === 0
	}
	function renderOrder() {
		var host = $('shopItems'),
			t = totals()
		if (host) {
			host.innerHTML = list.length
				? list
						.map(function (l) {
							var p = byId(l.id)
							if (!p) return ''
							return (
								'<li class="shop-item ' +
								hueClass(p) +
								'">' +
								'<span class="shop-item__art">' +
								media(p, '') +
								'</span>' +
								'<div class="shop-item__b">' +
								'<p class="shop-item__brand">' +
								esc(p.brand) +
								'</p>' +
								'<p class="shop-item__name">' +
								esc(p.name) +
								'</p>' +
								'<div class="shop-item__row">' +
								'<span class="shop-step">' +
								'<button type="button" data-shop-qty="-1" data-shop-id="' +
								esc(p.id) +
								'" aria-label="Уменьшить количество: ' +
								esc(p.name) +
								'">−</button>' +
								'<b>' +
								l.qty +
								'</b>' +
								'<button type="button" data-shop-qty="1" data-shop-id="' +
								esc(p.id) +
								'" aria-label="Увеличить количество: ' +
								esc(p.name) +
								'"' +
								(l.qty >= 20 ? ' disabled' : '') +
								'>+</button>' +
								'</span>' +
								'<span class="shop-item__price">' +
								(p.price == null ? 'по запросу' : money(p.price * l.qty)) +
								'</span>' +
								'<button type="button" class="shop-item__rm"  data-shop-rm="' +
								esc(p.id) +
								'" aria-label="Убрать ' +
								esc(p.name) +
								'">' +
								'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/><path d="M10 11v6M14 11v6"/></svg></button>' +
								'</div>' +
								'</div></li>'
							)
						})
						.join('')
				: '<li><p class="shop-order__empty">Пока ничего не выбрано. Нажмите «В заявку» на карточке — позиция появится здесь. Можно отправить заявку и без списка: инженер подберёт состав сам.</p></li>'
		}
		var set = function (id, v) {
			var e = $(id)
			if (e) e.textContent = v
		}
		set('shopSumPos', t.positions + ' ' + plural(t.positions, ['позиция', 'позиции', 'позиций']))
		set('shopSumUnits', t.units + ' шт')
		set('shopSumPrice', t.sum > 0 ? money(t.sum) : '—')
		set(
			'shopSumNote',
			t.ask > 0
				? t.ask +
						' ' +
						plural(t.ask, ['позиция', 'позиции', 'позиций']) +
						' — стоимость уточнит инженер. Сумма ориентировочная, монтаж считается отдельно.'
				: 'Сумма ориентировочная. Монтаж и материалы считаются отдельно, смета фиксируется до начала работ.',
		)
		var auto = $('shopAutoName')
		if (auto) {
			var first = list.length ? byId(list[0].id) : null
			auto.value = first ? first.brand + ' ' + first.name : ''
		}
		paintPill()
	}

	function callTime() {
		var now = new Date(),
			t = new Date(now.getTime() + 15 * 60000),
			h = t.getHours()
		if (h >= 21 || h < 9) {
			t = new Date(now.getTime() + 864e5)
			t.setHours(9, 15, 0, 0)
		}
		return String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0')
	}
	function storeLead(rec) {
		try {
			var all = JSON.parse(localStorage.getItem(LEADS_KEY) || '[]')
			if (!Array.isArray(all)) all = []
			all.unshift(rec)
			localStorage.setItem(LEADS_KEY, JSON.stringify(all.slice(0, 60)))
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

	var leadText = '',
		orderContext = null
	function openOrder(trigger, prefill) {
		orderContext = prefill && prefill.context ? prefill.context : null
		if (prefill && prefill.comment) {
			var note = $('shopNote')
			if (note && !note.value.trim()) {
				note.value = String(prefill.comment).slice(0, 1600)
				var c = $('shopChars')
				if (c) c.textContent = String(note.value.length)
			}
		}
		if (current === 'order') {
			setStage('form')
			renderOrder()
			return
		}
		openLayer('order', trigger)
	}
	function resetOrder() {
		if (orderStage !== 'done') return
		var f = $('shopOrderForm')
		if (f) f.reset()
		var ok = $('shopOk')
		if (ok) ok.checked = false
		var sp = $('shopSpin')
		if (sp) sp.classList.remove('is-on')
		var b = $('shopSubmit')
		if (b) b.disabled = false
		var t = $('shopSubmitText')
		if (t) t.textContent = 'Отправить заявку'
		var c = $('shopChars')
		if (c) c.textContent = '0'
		;['gShopName', 'gShopPhone', 'gShopEmail', 'gShopOk'].forEach(function (id) {
			var g = $(id)
			if (g) g.classList.remove('wf--bad')
		})
		var err = $('shopFormError')
		if (err) {
			err.hidden = true
			err.textContent = ''
		}
		orderContext = null
		setStage('form')
		renderOrder()
	}

	function initOrder() {
		var name = $('shopName'),
			phone = $('shopPhone'),
			email = $('shopEmail'),
			note = $('shopNote'),
			ok = $('shopOk'),
			form = $('shopOrderForm')
		if (!form) return
		var bad = function (id, v) {
			var e = $(id)
			if (e) e.classList.toggle('wf--bad', v)
		}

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
				bad('gShopPhone', false)
			})
		if (name)
			name.addEventListener('input', function () {
				if (this.value.trim().length >= 2) bad('gShopName', false)
			})
		if (email)
			email.addEventListener('input', function () {
				bad('gShopEmail', false)
			})
		if (note)
			note.addEventListener('input', function () {
				var c = $('shopChars')
				if (c) c.textContent = String(this.value.length)
			})
		if (ok)
			ok.addEventListener('change', function () {
				if (this.checked) bad('gShopOk', false)
			})

		var items = $('shopItems')
		if (items)
			items.addEventListener('click', function (e) {
				var q = e.target.closest('[data-shop-qty]')
				if (q) {
					e.preventDefault()
					var id = q.getAttribute('data-shop-id'),
						l = null
					list.forEach(function (x) {
						if (x.id === id) l = x
					})
					if (l) setQty(id, l.qty + Number(q.getAttribute('data-shop-qty')))
					return
				}
				var rm = e.target.closest('[data-shop-rm]')
				if (rm) {
					e.preventDefault()
					setQty(rm.getAttribute('data-shop-rm'), 0)
				}
			})
		var clear = $('shopClearList')
		if (clear)
			clear.addEventListener('click', function () {
				list = []
				save()
				paintPill()
				syncButtons()
				renderOrder()
				toast('Список очищен')
			})

		form.addEventListener('submit', function (e) {
			e.preventDefault()
			var valid = true,
				first = null
			if (!name || name.value.trim().length < 2) {
				bad('gShopName', true)
				valid = false
				first = first || name
			}
			if (!phone || phone.value.replace(/\D/g, '').length !== 11) {
				bad('gShopPhone', true)
				valid = false
				first = first || phone
			}
			if (
				email &&
				email.value.trim() &&
				!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim())
			) {
				bad('gShopEmail', true)
				valid = false
				first = first || email
			}
			if (!ok || !ok.checked) {
				bad('gShopOk', true)
				valid = false
				first = first || ok
			}
			if (!valid) {
				if (first && first.focus) first.focus()
				return
			}

			var t = totals()
			var no =
				'WM-' + new Date().getFullYear() + '-' + String(1000 + Math.floor(Math.random() * 8999))
			var call = callTime()
			var goods = list.map(function (l) {
				var p = byId(l.id)
				return { id: p.id, name: p.name, brand: p.brand, qty: l.qty, price: p.price }
			})
			var rec = {
				no: no,
				kind: 'Заявка на оборудование',
				name: name.value.trim(),
				phone: phone.value,
				email: email ? email.value.trim() : '',
				note: note ? note.value.trim() : '',
				items: goods,
				positions: t.positions,
				units: t.units,
				estimate: t.sum,
				context: orderContext,
				created: new Date().toISOString(),
				source: 'calculator',
			}

			var btn = $('shopSubmit')
			if (btn) btn.disabled = true
			var st = $('shopSubmitText')
			if (st) st.textContent = 'Отправляем…'
			var sp = $('shopSpin')
			if (sp) sp.classList.add('is-on')
			var err = $('shopFormError')
			if (err) {
				err.hidden = true
				err.textContent = ''
			}
			toast('Отправляем заявку…')

			leadText =
				'Заявка ' +
				no +
				'\nИмя: ' +
				rec.name +
				'\nТелефон: ' +
				rec.phone +
				(rec.email ? '\nПочта: ' + rec.email : '') +
				(goods.length
					? '\nОборудование:\n' +
						goods
							.map(function (i) {
								return '  · ' + i.brand + ' ' + i.name + ' × ' + i.qty
							})
							.join('\n')
					: '\nОборудование: подберёт инженер') +
				(orderContext ? '\n\n' + orderContext : '') +
				(rec.note ? '\nКомментарий: ' + rec.note : '') +
				'\nПерезвоним до: ' +
				call +
				'\nРегион: Донецк / Макеевка'

			var posText = t.positions
				? t.positions +
					' ' +
					plural(t.positions, ['позиция', 'позиции', 'позиций']) +
					' · ' +
					t.units +
					' шт' +
					(t.sum > 0 ? ' · ориентир ' + money(t.sum) : '')
				: 'подберёт инженер по расчёту'
			var calcText = orderContext || ''

			send(rec)
				.then(function (res) {
					var set = function (id, v) {
						var el = $(id)
						if (el) el.textContent = v
					}
					set('shopDoneNo', no)
					set('shopDoneName', rec.name)
					set('shopDonePhone', rec.phone)
					set('shopDoneCall', call)
					set('shopDonePos', posText)

					var calcRow = $('shopDoneCalcRow')
					if (calcRow) {
						calcRow.hidden = !calcText
						if (calcText) set('shopDoneCalc', calcText)
					}
					var title = $('shopDoneTitle')
					if (title)
						title.textContent = calcText
							? 'Расчёт отправлен инженеру'
							: 'Заявка отправлена инженеру'

					var hint = $('shopDoneHint')
					if (hint)
						hint.textContent = res.remote
							? 'Заявка ушла инженеру на сервер. Копия сохранена в этом браузере — можно скопировать текст и отправить в мессенджер.'
							: 'Заявка сохранена в этом браузере под номером ' +
								no +
								'. Чтобы она уходила инженеру автоматически, задайте адрес обработчика в WM_SHOP_CONFIG.submitEndpoint. Пока можно скопировать текст заявки или позвонить.'

					list = []
					save()
					paintPill()
					syncButtons()
					setStage('done')

					var d = $('shopOrderDone')
					if (d) {
						d.scrollTop = 0
						var f = d.querySelector('a,button')
						if (f) f.focus()
					}
					toast('Отправлено · наряд ' + no)
				})
				.catch(function () {
					if (err) {
						err.hidden = false
						err.textContent =
							'Не удалось отправить заявку. Проверьте соединение и попробуйте ещё раз или позвоните: +7 (949) 120-38-90.'
					}
					toast('Не отправилось — попробуйте ещё раз')
				})
				.finally(function () {
					if (btn) btn.disabled = false
					if (st) st.textContent = 'Отправить заявку'
					if (sp) sp.classList.remove('is-on')
				})
		})

		var copy = $('shopCopy')
		if (copy)
			copy.addEventListener('click', function () {
				var b = this
				var done = function () {
					b.textContent = 'Скопировано ✓'
					b.classList.add('shop-mini--done')
					setTimeout(function () {
						b.textContent = 'Скопировать заявку'
						b.classList.remove('shop-mini--done')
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
		var dc = $('shopDoneClose')
		if (dc) dc.addEventListener('click', closeLayer)
	}

	/* ---------------- тост ---------------- */
	var tIn = null,
		tOut = null
	function toast(text) {
		var el = $('shopToast')
		if (!el) return
		clearTimeout(tIn)
		clearTimeout(tOut)
		el.textContent = text
		el.hidden = false
		void el.offsetWidth
		el.classList.add('is-on')
		tIn = setTimeout(function () {
			el.classList.remove('is-on')
			tOut = setTimeout(function () {
				el.hidden = true
			}, 320)
		}, 2600)
	}

	function bind() {
		document.addEventListener('click', function (e) {
			var d = e.target.closest('[data-shop-detail]')
			if (d) {
				e.preventDefault()
				openDetail(d.getAttribute('data-shop-detail'), d)
				return
			}
			var a = e.target.closest('[data-shop-add]')
			if (a) {
				e.preventDefault()
				var id = a.getAttribute('data-shop-add')
				if (!inList(id)) add(id, 1)
				else openOrder(a)
				return
			}
			var o = e.target.closest('[data-shop-order]')
			if (o) {
				e.preventDefault()
				openOrder(o)
				return
			}
		})
		var pill = $('shopPill')
		if (pill)
			pill.addEventListener('click', function () {
				openOrder(this)
			})
		window.addEventListener('storage', function (e) {
			if (e.key !== LIST_KEY) return
			try {
				list = (JSON.parse(e.newValue || '[]') || [])
					.filter(function (l) {
						return l && byId(l.id)
					})
					.map(function (l) {
						return { id: String(l.id), qty: Math.max(1, Math.min(20, Number(l.qty) || 1)) }
					})
			} catch (err) {
				list = []
			}
			paintPill()
			syncButtons()
			if (current === 'order' && orderStage === 'form') renderOrder()
		})
		window.addEventListener('wm:shop-list', function () {
			paintPill()
			syncButtons()
		})
	}

	window.WMShop = {
		products: PRODUCTS,
		groupLabel: GROUP_LABEL,
		groupHue: GROUP_HUE,
		byId: byId,
		hueClass: hueClass,
		card: card,
		list: function () {
			return list.slice()
		},
		totals: totals,
		inList: inList,
		add: add,
		setQty: setQty,
		syncButtons: syncButtons,
		openDetail: openDetail,
		openOrder: openOrder,
		toast: toast,
		refresh: function () {
			paintPill()
			syncButtons()
		},
	}

	function start() {
		build()
		bind()
		initOrder()
		setStage('form')
		renderOrder()
		paintPill()
		syncButtons()
	}
	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start)
	else start()
})()
