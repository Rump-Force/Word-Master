/* ==========================================================================
   WORDMASTER · КАТАЛОГ
   Подбор → карточка → «Подробнее» (модалка) → заявка на несколько позиций.
   Карточки не раскрываются: вся подробность в модальном окне.
   Заявка уходит на WM_SHOP_CONFIG.submitEndpoint, либо сохраняется
   в общее хранилище сайта wm-leads-v1 (то же, что у forms.js).
   ========================================================================== */
;(function () {
	'use strict'
	if (window.__wmShop) return
	window.__wmShop = true

	var DATA = window.WM_SHOP
	if (!DATA || !Array.isArray(DATA.products)) return
	var CFG = Object.assign({ submitEndpoint: '', perPage: 12 }, window.WM_SHOP_CONFIG || {})
	var LEADS_KEY = 'wm-leads-v1'
	var LIST_KEY = 'wm-shop-request'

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
	var PER = Math.max(3, Number(CFG.perPage) || 12)
	var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

	var PRODUCTS = DATA.products
	var CATS = DATA.categories
	var LABELS = DATA.labels
	var SCHEMA = DATA.schema
	var byId = function (id) {
		for (var i = 0; i < PRODUCTS.length; i++) if (PRODUCTS[i].id === id) return PRODUCTS[i]
		return null
	}
	var catById = function (id) {
		for (var i = 0; i < CATS.length; i++) if (CATS[i].id === id) return CATS[i]
		return null
	}
	var hueClass = function (p) {
		var c = catById(p.cat)
		return 'shop-hue--' + ((c && c.hue) || 'pa')
	}
	var BRANDS = (function () {
		var seen = {},
			out = []
		PRODUCTS.forEach(function (p) {
			if (!seen[p.brand]) {
				seen[p.brand] = 1
				out.push(p.brand)
			}
		})
		return out.sort(function (a, b) {
			return a.localeCompare(b, 'ru')
		})
	})()
	var STOCK = { in: 'В наличии', low: 'Осталось мало', order: 'Под заказ, 3–14 дней' }

	/* ==========================================================================
	   ГРАФИКА КАТЕГОРИИ (заглушка до реальных фото)
	   ========================================================================== */
	var uid = 0
	function art(p) {
		var n = ++uid
		var head =
			'<svg viewBox="0 0 400 300" role="img" aria-label="' +
			esc(p.name + ' — схематичное изображение') +
			'">' +
			'<defs><linearGradient id="bg' +
			n +
			'" x1="0" y1="0" x2=".3" y2="1">' +
			'<stop offset="0" stop-color="#FFFCF6"/><stop offset="1" stop-color="#EDE4D6"/></linearGradient>' +
			'<linearGradient id="bx' +
			n +
			'" x1="0" y1="0" x2=".3" y2="1">' +
			'<stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#E4DACA"/></linearGradient>' +
			'<linearGradient id="sc' +
			n +
			'" x1="0" y1="0" x2=".2" y2="1">' +
			'<stop offset="0" stop-color="#2A3138"/><stop offset="1" stop-color="#141A20"/></linearGradient></defs>' +
			'<rect width="400" height="300" fill="url(#bg' +
			n +
			')"/>' +
			'<ellipse cx="200" cy="266" rx="120" ry="11" fill="#6B5A3E" opacity=".1"/>'
		var B = 'url(#bx' + n + ')',
			S = 'url(#sc' + n + ')'
		var body = ''

		if (p.cat === 'stabilizers') {
			body =
				'<rect x="132" y="46" width="136" height="206" rx="10" fill="' +
				B +
				'" stroke="#C6B9A5" stroke-width="1.4"/>' +
				'<rect x="144" y="46" width="112" height="4" rx="2" fill="#C08A2A"/>' +
				'<rect x="148" y="72" width="104" height="54" rx="6" fill="' +
				S +
				'"/>' +
				'<text x="162" y="108" font-family="monospace" font-size="26" font-weight="700" fill="#E8C87A">220</text>' +
				'<text x="228" y="108" font-family="monospace" font-size="11" fill="#9A8B72">В</text>' +
				'<g fill="#5FA894"><rect x="148" y="136" width="14" height="8" rx="2"/><rect x="166" y="136" width="14" height="8" rx="2"/><rect x="184" y="136" width="14" height="8" rx="2"/></g>' +
				'<g fill="#D9CDBB"><rect x="202" y="136" width="14" height="8" rx="2"/><rect x="220" y="136" width="14" height="8" rx="2"/><rect x="238" y="136" width="14" height="8" rx="2"/></g>' +
				'<circle cx="200" cy="176" r="17" fill="#EFE7DA" stroke="#C6B9A5"/><circle cx="200" cy="176" r="11" fill="#A8873F"/>' +
				'<path d="M200 176v-8" stroke="#43310A" stroke-width="2.2" stroke-linecap="round"/>' +
				'<g fill="#D6CAB8"><rect x="148" y="206" width="104" height="4" rx="2"/><rect x="148" y="216" width="104" height="4" rx="2"/><rect x="148" y="226" width="104" height="4" rx="2"/><rect x="148" y="236" width="104" height="4" rx="2"/></g>'
		} else if (p.cat === 'inverters') {
			body =
				'<g fill="#C6B9A5"><rect x="272" y="60" width="4" height="180" rx="2"/><rect x="280" y="60" width="4" height="180" rx="2"/><rect x="288" y="60" width="4" height="180" rx="2"/><rect x="296" y="60" width="4" height="180" rx="2"/></g>' +
				'<rect x="112" y="42" width="160" height="206" rx="10" fill="' +
				B +
				'" stroke="#C6B9A5" stroke-width="1.4"/>' +
				'<rect x="124" y="42" width="136" height="4" rx="2" fill="#35618C"/>' +
				'<rect x="128" y="66" width="128" height="66" rx="6" fill="' +
				S +
				'"/>' +
				'<path d="M140 106q10-18 20 0t20 0t20 0t20 0" fill="none" stroke="#7FC8E8" stroke-width="2.4" stroke-linecap="round"/>' +
				'<text x="140" y="88" font-family="monospace" font-size="12" font-weight="700" fill="#A8CCE8">220 В · 50 Гц</text>' +
				'<g><rect x="128" y="146" width="38" height="42" rx="5" fill="#EFE7DA" stroke="#C6B9A5"/><rect x="173" y="146" width="38" height="42" rx="5" fill="#EFE7DA" stroke="#C6B9A5"/><rect x="218" y="146" width="38" height="42" rx="5" fill="#EFE7DA" stroke="#C6B9A5"/></g>' +
				'<g><circle cx="141" cy="162" r="5" fill="#A8873F"/><circle cx="153" cy="162" r="5" fill="#A8873F"/><circle cx="186" cy="162" r="5" fill="#2F6F5E"/><circle cx="198" cy="162" r="5" fill="#2F6F5E"/><circle cx="231" cy="162" r="5" fill="#9C3B2E"/><circle cx="243" cy="162" r="5" fill="#35618C"/></g>' +
				'<g font-family="monospace" font-size="7.5" font-weight="700" fill="#6E675D" text-anchor="middle"><text x="147" y="182">PV</text><text x="192" y="182">BAT</text><text x="237" y="182">AC</text></g>' +
				'<g fill="#D6CAB8"><rect x="128" y="202" width="128" height="4" rx="2"/><rect x="128" y="212" width="128" height="4" rx="2"/><rect x="128" y="222" width="128" height="4" rx="2"/></g>' +
				'<circle cx="134" cy="238" r="3.2" fill="#2F6F5E"/><circle cx="146" cy="238" r="3.2" fill="#C08A2A"/>'
		} else if (p.cat === 'batteries') {
			body =
				'<rect x="98" y="76" width="204" height="10" rx="3" fill="#CFC3B0"/>' +
				'<rect x="168" y="66" width="64" height="12" rx="6" fill="#D8CDBB" stroke="#B7AB97"/>' +
				'<rect x="110" y="86" width="180" height="142" rx="9" fill="' +
				B +
				'" stroke="#C6B9A5" stroke-width="1.4"/>' +
				'<rect x="122" y="86" width="156" height="4" rx="2" fill="#2F6F5E"/>' +
				'<rect x="126" y="106" width="106" height="52" rx="6" fill="' +
				S +
				'"/>' +
				'<text x="134" y="124" font-family="monospace" font-size="12" font-weight="700" fill="#7FE3C4">51.2 В</text>' +
				'<g><rect x="134" y="134" width="14" height="14" rx="2" fill="#5FA894"/><rect x="152" y="134" width="14" height="14" rx="2" fill="#5FA894"/><rect x="170" y="134" width="14" height="14" rx="2" fill="#5FA894"/><rect x="188" y="134" width="14" height="14" rx="2" fill="#5FA894"/><rect x="206" y="134" width="14" height="14" rx="2" fill="#3A4A44"/></g>' +
				'<circle cx="258" cy="118" r="11" fill="#9C3B2E"/><path d="M253 118h10M258 113v10" stroke="#FFF3EC" stroke-width="2" stroke-linecap="round"/>' +
				'<circle cx="258" cy="148" r="11" fill="#2C3540"/><path d="M253 148h10" stroke="#E8EEF4" stroke-width="2" stroke-linecap="round"/>' +
				'<path d="M126 174h148" stroke="#D6CAB8" stroke-width="1.2"/>' +
				'<circle cx="132" cy="190" r="3.4" fill="#2F6F5E"/>' +
				'<text x="142" y="193" font-family="monospace" font-size="8" font-weight="700" fill="#4A453D">LiFePO4 · BMS</text>' +
				'<g fill="#D6CAB8"><rect x="126" y="204" width="60" height="4" rx="2"/><rect x="126" y="212" width="92" height="4" rx="2"/></g>' +
				'<rect x="238" y="186" width="36" height="26" rx="4" fill="#EFE7DA" stroke="#C6B9A5"/><text x="256" y="202" font-family="monospace" font-size="7" font-weight="700" fill="#6E675D" text-anchor="middle">CAN</text>'
		} else if (p.cat === 'panels') {
			body =
				'<circle cx="332" cy="54" r="15" fill="#FFE3B0" stroke="#E8A94E" stroke-width="1.2"/>' +
				'<g stroke="#E8A94E" stroke-width="1.5" stroke-linecap="round" opacity=".5"><path d="M332 28v-8M332 88v8M306 54h-8M366 54h8"/></g>' +
				'<polygon points="60,230 250,230 280,120 90,120" fill="#22303F"/>' +
				'<g stroke="#5A708C" stroke-width="1" opacity=".7"><path d="M91.7 230 121.7 120M123.3 230 153.3 120M155 230 185 120M186.7 230 216.7 120M218.3 230 248.3 120"/><path d="M67.5 202.5h190M75 175h190M82.5 147.5h190"/></g>' +
				'<g stroke="#C9B98F" stroke-width="1.4" opacity=".5"><path d="M76 230 106 120M139 230 169 120M202 230 232 120"/></g>' +
				'<polygon points="60,230 250,230 280,120 90,120" fill="#FFFFFF" opacity=".08"/>' +
				'<polygon points="60,230 250,230 280,120 90,120" fill="none" stroke="#B9B2A4" stroke-width="4"/>' +
				'<path d="M96 230v26M232 230v26" stroke="#B7AB97" stroke-width="6" stroke-linecap="round"/>' +
				'<path d="M84 256h30M220 256h30" stroke="#A99C88" stroke-width="4" stroke-linecap="round"/>'
		} else if (p.cat === 'kits') {
			body =
				'<rect x="40" y="52" width="320" height="192" rx="8" fill="#EFE7DA" stroke="#C0B39E" stroke-width="1.4"/>' +
				'<g fill="#B0A38E"><circle cx="52" cy="64" r="3"/><circle cx="348" cy="64" r="3"/><circle cx="52" cy="232" r="3"/><circle cx="348" cy="232" r="3"/></g>' +
				'<rect x="56" y="74" width="88" height="120" rx="5" fill="' +
				B +
				'" stroke="#C6B9A5"/>' +
				'<rect x="64" y="88" width="72" height="7" rx="2" fill="#D6CAB8"/>' +
				'<g><rect x="66" y="98" width="15" height="30" rx="2.5" fill="#EFE7DA" stroke="#C6B9A5"/><rect x="84" y="98" width="15" height="30" rx="2.5" fill="#EFE7DA" stroke="#C6B9A5"/><rect x="102" y="98" width="15" height="30" rx="2.5" fill="#EFE7DA" stroke="#C6B9A5"/><rect x="120" y="98" width="14" height="30" rx="2.5" fill="#EFE7DA" stroke="#C6B9A5"/></g>' +
				'<g><rect x="70" y="105" width="7" height="11" rx="1.5" fill="#9C3B2E"/><rect x="88" y="105" width="7" height="11" rx="1.5" fill="#C08A2A"/><rect x="106" y="105" width="7" height="11" rx="1.5" fill="#35618C"/><rect x="123" y="105" width="7" height="11" rx="1.5" fill="#2F6F5E"/></g>' +
				'<rect x="64" y="136" width="72" height="7" rx="2" fill="#D6CAB8"/>' +
				'<g><rect x="66" y="146" width="15" height="26" rx="2.5" fill="#EFE7DA" stroke="#C6B9A5"/><rect x="84" y="146" width="15" height="26" rx="2.5" fill="#EFE7DA" stroke="#C6B9A5"/><rect x="102" y="146" width="15" height="26" rx="2.5" fill="#EFE7DA" stroke="#C6B9A5"/><rect x="120" y="146" width="14" height="26" rx="2.5" fill="#EFE7DA" stroke="#C6B9A5"/></g>' +
				'<rect x="160" y="74" width="76" height="120" rx="5" fill="' +
				B +
				'" stroke="#C6B9A5"/>' +
				'<rect x="168" y="88" width="60" height="34" rx="4" fill="' +
				S +
				'"/>' +
				'<text x="176" y="110" font-family="monospace" font-size="12" font-weight="700" fill="#A8CCE8">5 кВт</text>' +
				'<g fill="#D6CAB8"><rect x="168" y="130" width="60" height="4" rx="2"/><rect x="168" y="140" width="60" height="4" rx="2"/><rect x="168" y="150" width="60" height="4" rx="2"/></g>' +
				'<rect x="252" y="96" width="92" height="98" rx="5" fill="' +
				B +
				'" stroke="#C6B9A5"/>' +
				'<rect x="260" y="110" width="60" height="30" rx="4" fill="' +
				S +
				'"/>' +
				'<text x="266" y="128" font-family="monospace" font-size="9" font-weight="700" fill="#7FE3C4">51.2 В</text>' +
				'<circle cx="332" cy="116" r="6" fill="#9C3B2E"/><circle cx="332" cy="134" r="6" fill="#2C3540"/>' +
				'<g fill="#D6CAB8"><rect x="260" y="150" width="52" height="4" rx="2"/><rect x="260" y="160" width="70" height="4" rx="2"/></g>' +
				'<path d="M144 132h16M236 132h16" stroke="#2F6F5E" stroke-width="2.4" stroke-linecap="round"/>' +
				'<path d="M100 194v18h198v-18" fill="none" stroke="#35618C" stroke-width="2" stroke-dasharray="6 4" stroke-linecap="round"/>' +
				'<text x="200" y="228" font-family="monospace" font-size="7.5" font-weight="700" fill="#6E675D" text-anchor="middle">ЩИТ · ИНВЕРТОР · АККУМУЛЯТОРЫ</text>'
		} else {
			body =
				'<rect x="96" y="46" width="208" height="204" rx="8" fill="' +
				B +
				'" stroke="#C6B9A5" stroke-width="1.4"/>' +
				'<rect x="108" y="46" width="184" height="4" rx="2" fill="#9C3B2E"/>' +
				'<rect x="112" y="66" width="176" height="164" rx="5" fill="#F3EBDE" stroke="#C0B39E"/>' +
				'<g><rect x="124" y="82" width="152" height="9" rx="3" fill="#CFC3B0"/><rect x="124" y="150" width="152" height="9" rx="3" fill="#CFC3B0"/></g>' +
				'<g>' +
				'<rect x="126" y="94" width="22" height="46" rx="3" fill="#FFFDF8" stroke="#C6B9A5"/><rect x="132" y="106" width="10" height="16" rx="2" fill="#9C3B2E"/>' +
				'<rect x="152" y="94" width="22" height="46" rx="3" fill="#FFFDF8" stroke="#C6B9A5"/><rect x="158" y="106" width="10" height="16" rx="2" fill="#C08A2A"/>' +
				'<rect x="178" y="94" width="22" height="46" rx="3" fill="#FFFDF8" stroke="#C6B9A5"/><rect x="184" y="106" width="10" height="16" rx="2" fill="#35618C"/>' +
				'<rect x="204" y="94" width="22" height="46" rx="3" fill="#FFFDF8" stroke="#C6B9A5"/><rect x="210" y="106" width="10" height="16" rx="2" fill="#2F6F5E"/>' +
				'<rect x="230" y="94" width="22" height="46" rx="3" fill="#FFFDF8" stroke="#C6B9A5"/><rect x="236" y="106" width="10" height="16" rx="2" fill="#A8873F"/>' +
				'<rect x="256" y="94" width="20" height="46" rx="3" fill="#FFFDF8" stroke="#C6B9A5"/><rect x="261" y="106" width="10" height="16" rx="2" fill="#B4652A"/>' +
				'</g>' +
				'<rect x="126" y="162" width="70" height="16" rx="4" fill="#35618C" opacity=".85"/>' +
				'<rect x="206" y="162" width="70" height="16" rx="4" fill="#2F6F5E" opacity=".85"/>' +
				'<g font-family="monospace" font-size="8" font-weight="700" fill="#FFFDF8" text-anchor="middle"><text x="161" y="174">N</text><text x="241" y="174">PE</text></g>' +
				'<text x="200" y="208" font-family="monospace" font-size="8" font-weight="700" fill="#6E675D" text-anchor="middle">ЩИТ · ЗАЩИТА · БАЙПАС</text>'
		}
		return head + body + '</svg>'
	}
	function media(p, cls) {
		if (p.image) {
			return (
				'<img class="' +
				cls +
				'" src="' +
				esc(p.image) +
				'" alt="' +
				esc(p.name + ' — ' + p.brand) +
				'" loading="lazy" decoding="async">'
			)
		}
		return art(p)
	}

	/* ==========================================================================
	   СОСТОЯНИЕ
	   ========================================================================== */
	var state = { q: '', cat: 'all', brand: 'all', sort: 'pop', shown: PER }
	var list = []
	try {
		list = (JSON.parse(localStorage.getItem(LIST_KEY) || '[]') || [])
			.filter(function (l) {
				return l && byId(l.id)
			})
			.map(function (l) {
				return { id: l.id, qty: Math.max(1, Math.min(20, Number(l.qty) || 1)) }
			})
	} catch (e) {
		list = []
	}
	var saveList = function () {
		try {
			localStorage.setItem(LIST_KEY, JSON.stringify(list))
		} catch (e) {}
	}
	var inList = function (id) {
		return list.some(function (l) {
			return l.id === id
		})
	}

	function matches(p, skip) {
		if (skip !== 'cat' && state.cat !== 'all' && p.cat !== state.cat) return false
		if (skip !== 'brand' && state.brand !== 'all' && p.brand !== state.brand) return false
		if (state.q) {
			var hay = (
				p.name +
				' ' +
				p.brand +
				' ' +
				(p.short || '') +
				' ' +
				(catById(p.cat) || {}).label +
				' ' +
				(p.purpose || []).join(' ')
			).toLowerCase()
			var words = state.q.toLowerCase().split(/\s+/).filter(Boolean)
			for (var i = 0; i < words.length; i++) if (hay.indexOf(words[i]) < 0) return false
		}
		return true
	}
	function results() {
		var out = PRODUCTS.filter(function (p) {
			return matches(p)
		})
		var s = state.sort
		var price = function (p) {
			return p.price == null ? Infinity : p.price
		}
		out.sort(function (a, b) {
			if (s === 'price-asc') return price(a) - price(b) || a.name.localeCompare(b.name, 'ru')
			if (s === 'price-desc') return price(b) - price(a) || a.name.localeCompare(b.name, 'ru')
			if (s === 'name') return a.name.localeCompare(b.name, 'ru')
			var av = a.stock === 'in' ? 0 : 1,
				bv = b.stock === 'in' ? 0 : 1
			return av - bv || a.name.localeCompare(b.name, 'ru')
		})
		return out
	}
	function activeFilters() {
		var n = 0
		if (state.q) n++
		if (state.cat !== 'all') n++
		if (state.brand !== 'all') n++
		if (state.sort !== 'pop') n++
		return n
	}

	/* ==========================================================================
	   КАРТОЧКА
	   ========================================================================== */
	function specRows(p) {
		var sc = SCHEMA[p.cat]
		if (!sc) return ''
		return sc.cardKeys
			.map(function (k) {
				var v = p.specs[k]
				if (v == null || v === '') return ''
				return '<div><dt>' + esc(LABELS[k] || k) + '</dt><dd>' + esc(v) + '</dd></div>'
			})
			.join('')
	}
	function priceHTML(p, big) {
		if (p.price == null) {
			return (
				'<p class="' +
				(big
					? 'shop-detail__price shop-detail__price--ask'
					: 'shop-card__price shop-card__price--ask') +
				'">' +
				'<b>Под заказ</b>' +
				(big ? '<span>Стоимость уточнит инженер</span>' : '<i>уточнить стоимость</i>') +
				'</p>'
			)
		}
		return (
			'<p class="' +
			(big ? 'shop-detail__price' : 'shop-card__price') +
			'">' +
			'<b>' +
			money(p.price) +
			'</b><i>' +
			esc(STOCK[p.stock] || '') +
			'</i>' +
			(big ? '<span>' + esc(STOCK[p.stock] || '') + '</span>' : '') +
			'</p>'
		)
	}
	function buildCard(p) {
		var li = document.createElement('li')
		var c = catById(p.cat)
		li.innerHTML =
			'<article class="shop-card ' +
			hueClass(p) +
			'" data-id="' +
			esc(p.id) +
			'">' +
			'<div class="shop-card__media">' +
			media(p, 'shop-card__img') +
			'<span class="shop-card__tag">' +
			esc(c ? c.label : '') +
			'</span>' +
			(p.image ? '' : '<span class="shop-card__demo">демо-фото</span>') +
			'</div>' +
			'<div class="shop-card__body">' +
			'<h3 class="shop-card__name">' +
			esc(p.name) +
			'</h3>' +
			'<p class="shop-card__brand">' +
			esc(p.brand) +
			'</p>' +
			'<p class="shop-card__desc">' +
			esc(p.short) +
			'</p>' +
			'<dl class="shop-card__specs">' +
			specRows(p) +
			'</dl>' +
			'<div class="shop-card__foot">' +
			priceHTML(p, false) +
			'<div class="shop-card__acts">' +
			'<button type="button" class="shop-btn shop-btn--ghost" data-shop-detail="' +
			esc(p.id) +
			'">Подробнее</button>' +
			'<button type="button" class="shop-btn shop-btn--primary" data-shop-add="' +
			esc(p.id) +
			'"><span data-shop-add-label>Заказать</span></button>' +
			'</div>' +
			'</div>' +
			'</div>' +
			'</article>'
		return li
	}
	function syncAddButtons() {
		document.querySelectorAll('[data-shop-add]').forEach(function (b) {
			var on = inList(b.getAttribute('data-shop-add'))
			var l = b.querySelector('[data-shop-add-label]')
			var t = on ? 'В заявке ✓' : 'Заказать'
			if (l) {
				if (l.textContent !== t) l.textContent = t
			} else if (b.textContent.trim() !== t) b.textContent = t
		})
	}

	/* ==========================================================================
	   РЕНДЕР
	   ========================================================================== */
	function paintCats() {
		var host = $('shopCats')
		if (!host) return
		host.innerHTML = CATS.map(function (c) {
			var n = PRODUCTS.filter(function (p) {
				return matches(p, 'cat') && (c.id === 'all' || p.cat === c.id)
			}).length
			return (
				'<button type="button" class="shop-cat shop-hue--' +
				c.hue +
				'" data-shop-cat="' +
				c.id +
				'" aria-pressed="' +
				(state.cat === c.id) +
				'"><i aria-hidden="true"></i><span>' +
				esc(c.label) +
				'</span><b>' +
				n +
				'</b></button>'
			)
		}).join('')
	}
	function paintBrands() {
		var sel = $('shopBrand')
		if (!sel) return
		var counts = {}
		BRANDS.forEach(function (b) {
			counts[b] = PRODUCTS.filter(function (p) {
				return matches(p, 'brand') && p.brand === b
			}).length
		})
		sel.innerHTML =
			'<option value="all">Все производители</option>' +
			BRANDS.map(function (b) {
				return (
					'<option value="' +
					esc(b) +
					'"' +
					(state.brand === b ? ' selected' : '') +
					'>' +
					esc(b) +
					' (' +
					counts[b] +
					')</option>'
				)
			}).join('')
	}
	function syncURL() {
		var q = new URLSearchParams()
		if (state.cat !== 'all') q.set('cat', state.cat)
		if (state.q) q.set('q', state.q)
		if (state.brand !== 'all') q.set('brand', state.brand)
		if (state.sort !== 'pop') q.set('sort', state.sort)
		var s = q.toString()
		history.replaceState(null, '', location.pathname + (s ? '?' + s : '') + location.hash)
	}
	function readURL() {
		var q = new URLSearchParams(location.search)
		if (q.get('cat') && catById(q.get('cat'))) state.cat = q.get('cat')
		state.q = q.get('q') || ''
		state.brand = BRANDS.indexOf(q.get('brand')) >= 0 ? q.get('brand') : 'all'
		var s = q.get('sort')
		if (['price-asc', 'price-desc', 'name'].indexOf(s) >= 0) state.sort = s
	}

	function render() {
		var all = results()
		var shown = all.slice(0, state.shown)
		var grid = $('shopGrid')
		if (grid) {
			var want = {}
			shown.forEach(function (p) {
				want[p.id] = 1
			})
			Array.prototype.slice.call(grid.children).forEach(function (li) {
				var a = li.querySelector('[data-id]')
				if (!a || !want[a.getAttribute('data-id')]) li.remove()
			})
			shown.forEach(function (p, i) {
				var li = grid.querySelector('[data-id="' + p.id + '"]')
				var holder = li ? li.parentNode : null
				if (!holder) {
					holder = buildCard(p)
					li = holder.firstChild
				}
				if (grid.children[i] !== holder) grid.insertBefore(holder, grid.children[i] || null)
			})
			grid.hidden = all.length === 0
		}
		var em = $('shopEmpty')
		if (em) em.hidden = all.length > 0

		var cnt = $('shopCount')
		if (cnt)
			cnt.innerHTML =
				'<b>' + all.length + '</b> ' + plural(all.length, ['модель', 'модели', 'моделей'])
		var c = catById(state.cat)
		txt('shopHint', c && c.hint ? c.hint : 'Выберите категорию или найдите модель по названию')

		var more = $('shopMore')
		if (more) more.hidden = all.length <= state.shown
		if (all.length > state.shown) {
			txt('shopMoreText', 'Показано ' + shown.length + ' из ' + all.length)
			txt('shopMoreBtn', 'Показать ещё ' + Math.min(PER, all.length - state.shown))
		}
		var rs = $('shopReset')
		if (rs) rs.hidden = activeFilters() === 0

		paintCats()
		paintBrands()
		syncAddButtons()
		syncURL()
	}
	function apply(reset) {
		if (reset !== false) state.shown = PER
		render()
	}

	/* ==========================================================================
	   СЛОИ: модалки
	   ========================================================================== */
	var layers = { detail: $('shopDetailModal'), order: $('shopOrderModal') }
	var current = null,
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
	function openLayer(name, trigger) {
		var el = layers[name]
		if (!el || current === name) return
		if (current && layers[current]) {
			layers[current].classList.remove('is-open')
			layers[current].setAttribute('aria-hidden', 'true')
		}
		if (!current) lastFocus = trigger || document.activeElement
		current = name
		if (name === 'order') renderOrder()
		el.classList.add('is-open')
		el.setAttribute('aria-hidden', 'false')
		lock(true)
		setTimeout(function () {
			var f = focusables(el)
			var t = f[1] || f[0]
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
		if (name === 'order') setTimeout(resetOrder, 260)
	}
	Object.keys(layers).forEach(function (k) {
		var el = layers[k]
		if (!el) return
		el.addEventListener('click', function (e) {
			if (e.target === el || e.target.closest('[data-shop-close]')) {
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

	/* ==========================================================================
	   ПОДРОБНЕЕ
	   ========================================================================== */
	function openDetail(id, trigger) {
		var p = byId(id),
			host = $('shopDetailBody')
		if (!p || !host) return
		var c = catById(p.cat),
			sc = SCHEMA[p.cat]
		var groups = (sc ? sc.groups : [])
			.map(function (g) {
				var rows = g.keys
					.map(function (k) {
						var v = p.specs[k]
						if (v == null || v === '') return ''
						return (
							'<tr><th scope="row">' + esc(LABELS[k] || k) + '</th><td>' + esc(v) + '</td></tr>'
						)
					})
					.join('')
				if (!rows) return ''
				return (
					'<div class="shop-specs__group"><h3 class="shop-specs__t">' +
					esc(g.title) +
					'</h3><table class="shop-specs__table"><tbody>' +
					rows +
					'</tbody></table></div>'
				)
			})
			.join('')

		host.className = 'shop-detail shop-scroll ' + hueClass(p)
		host.innerHTML =
			'<div class="shop-detail__head">' +
			'<div><p class="shop-detail__eyebrow">' +
			esc(c ? c.label : '') +
			'</p>' +
			'<h2 class="shop-detail__name" id="shopDetailTitle">' +
			esc(p.name) +
			'</h2>' +
			'<p class="shop-detail__brand">' +
			esc(p.brand) +
			'</p></div>' +
			'<button class="wfm__x" type="button" data-shop-close aria-label="Закрыть карточку" style="position:static;margin-left:auto">' +
			'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>' +
			'</button>' +
			'</div>' +
			'<div class="shop-detail__grid">' +
			'<div><div class="shop-detail__media">' +
			media(p, 'shop-detail__img') +
			'</div>' +
			'<p class="shop-detail__medianote">' +
			(p.image
				? 'Фотография оборудования. Комплектация может отличаться партией.'
				: 'Схематичное изображение категории. Реальное фото добавляется в карточку товара.') +
			'</p></div>' +
			'<div>' +
			priceHTML(p, true) +
			'<p class="shop-detail__about">' +
			esc(p.about || p.short) +
			'</p>' +
			(p.purpose && p.purpose.length
				? '<p class="shop-detail__sub">Для каких задач</p><ul class="shop-chips">' +
					p.purpose
						.map(function (x) {
							return '<li>' + esc(x) + '</li>'
						})
						.join('') +
					'</ul>'
				: '') +
			(p.features && p.features.length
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
			'"><span data-shop-add-label>Заказать</span></button>' +
			'<button type="button" class="shop-btn shop-btn--ghost" data-shop-close>Продолжить выбор</button>' +
			'</div>' +
			'<p class="shop-detail__ship"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>' +
			'<span>Онлайн-оплаты и курьерской доставки нет. Оборудование привозит бригада в день монтажа, вы принимаете его на месте.</span></p>' +
			'</div>' +
			'</div>' +
			'<div class="shop-specs"><h3 class="shop-specs__t">Все характеристики</h3>' +
			groups +
			'</div>'

		syncAddButtons()
		openLayer('detail', trigger)
	}

	/* ==========================================================================
	   ЗАЯВКА: список позиций
	   ========================================================================== */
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
	function addItem(id) {
		var p = byId(id)
		if (!p) return
		var l = null
		list.forEach(function (x) {
			if (x.id === id) l = x
		})
		if (l) l.qty = Math.min(20, l.qty + 1)
		else list.push({ id: id, qty: 1 })
		saveList()
		paintPill()
		syncAddButtons()
		if (current === 'order') renderOrder()
		toast('Добавлено в заявку: ' + p.name)
	}
	function setQty(id, q) {
		var i = -1
		list.forEach(function (x, k) {
			if (x.id === id) i = k
		})
		if (i < 0) return
		if (q <= 0) {
			list.splice(i, 1)
		} else list[i].qty = Math.min(20, q)
		saveList()
		paintPill()
		syncAddButtons()
		renderOrder()
	}
	function paintPill() {
		var pill = $('shopPill'),
			n = $('shopPillN')
		var t = totals()
		if (n) n.textContent = t.positions
		if (pill) pill.hidden = t.positions === 0
		var hn = $('shopOrderCount')
		if (hn) {
			hn.textContent = t.positions
			hn.hidden = t.positions === 0
		}
	}
	function renderOrder() {
		var host = $('shopItems'),
			t = totals()
		if (host) {
			if (!list.length) {
				host.innerHTML =
					'<li><p class="shop-order__empty">Пока ничего не выбрано. Нажмите «Заказать» на карточке — позиция появится здесь. Можно отправить заявку и без списка: инженер подберёт состав сам.</p></li>'
			} else {
				host.innerHTML = list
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
							' из заявки">' +
							'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/><path d="M10 11v6M14 11v6"/></svg>' +
							'</button>' +
							'</div>' +
							'</div>' +
							'</li>'
						)
					})
					.join('')
			}
		}
		txt('shopSumPos', t.positions + ' ' + plural(t.positions, ['позиция', 'позиции', 'позиций']))
		txt('shopSumUnits', t.units + ' шт')
		txt('shopSumPrice', t.sum > 0 ? money(t.sum) : '—')
		txt(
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

	/* ==========================================================================
	   ОТПРАВКА
	   ========================================================================== */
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
	function storeLocal(rec) {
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
				storeLocal(rec)
				return { remote: true }
			})
		}
		storeLocal(rec)
		return Promise.resolve({ remote: false })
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
			var g = $(groupId)
			if (g) g.classList.remove('wf--bad')
		})
	}
	function resetOrder() {
		var done = $('shopOrderDone')
		if (!done || done.hidden) return
		var f = $('shopOrderForm')
		if (f) f.reset()
		var ok = $('shopOk')
		if (ok) ok.checked = false
		txt('shopChars', '0')
		txt('shopSubmitText', 'Отправить заявку')
		var sp = $('shopSpin')
		if (sp) sp.classList.remove('is-on')
		var b = $('shopSubmit')
		if (b) b.disabled = false
		;['gShopName', 'gShopPhone', 'gShopEmail', 'gShopOk'].forEach(function (id) {
			var g = $(id)
			if (g) g.classList.remove('wf--bad')
		})
		var err = $('shopFormError')
		if (err) err.hidden = true
		var w = $('shopOrderWrap'),
			d = done
		if (w) w.hidden = false
		d.hidden = true
		renderOrder()
	}

	var leadText = ''
	function initOrder() {
		var name = $('shopName'),
			phone = $('shopPhone'),
			email = $('shopEmail'),
			note = $('shopNote'),
			ok = $('shopOk'),
			form = $('shopOrderForm')
		if (!form) return
		maskPhone(phone, 'gShopPhone')
		if (name)
			name.addEventListener('input', function () {
				if (this.value.trim().length >= 2) {
					var g = $('gShopName')
					if (g) g.classList.remove('wf--bad')
				}
			})
		if (email)
			email.addEventListener('input', function () {
				var g = $('gShopEmail')
				if (g) g.classList.remove('wf--bad')
			})
		if (note)
			note.addEventListener('input', function () {
				txt('shopChars', String(this.value.length))
			})
		if (ok)
			ok.addEventListener('change', function () {
				if (this.checked) {
					var g = $('gShopOk')
					if (g) g.classList.remove('wf--bad')
				}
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
		on('shopClearList', 'click', function () {
			list = []
			saveList()
			paintPill()
			syncAddButtons()
			renderOrder()
			toast('Список заявки очищен')
		})

		form.addEventListener('submit', function (e) {
			e.preventDefault()
			var valid = true,
				first = null
			if (!name || name.value.trim().length < 2) {
				var g1 = $('gShopName')
				if (g1) g1.classList.add('wf--bad')
				valid = false
				first = first || name
			}
			if (!phone || phone.value.replace(/\D/g, '').length !== 11) {
				var g2 = $('gShopPhone')
				if (g2) g2.classList.add('wf--bad')
				valid = false
				first = first || phone
			}
			if (
				email &&
				email.value.trim() &&
				!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim())
			) {
				var g3 = $('gShopEmail')
				if (g3) g3.classList.add('wf--bad')
				valid = false
				first = first || email
			}
			if (!ok || !ok.checked) {
				var g4 = $('gShopOk')
				if (g4) g4.classList.add('wf--bad')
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
			var items = list.map(function (l) {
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
				items: items,
				positions: t.positions,
				units: t.units,
				estimate: t.sum,
				created: new Date().toISOString(),
				source: 'catalog',
			}

			var btn = $('shopSubmit')
			if (btn) btn.disabled = true
			txt('shopSubmitText', 'Отправляем…')
			var sp = $('shopSpin')
			if (sp) sp.classList.add('is-on')
			var err = $('shopFormError')
			if (err) err.hidden = true

			leadText =
				'Заявка ' +
				no +
				'\nИмя: ' +
				rec.name +
				'\nТелефон: ' +
				rec.phone +
				(rec.email ? '\nПочта: ' + rec.email : '') +
				(items.length
					? '\nОборудование:\n' +
						items
							.map(function (i) {
								return '  · ' + i.brand + ' ' + i.name + ' × ' + i.qty
							})
							.join('\n')
					: '\nОборудование: подберёт инженер') +
				(rec.note ? '\nКомментарий: ' + rec.note : '') +
				'\nПерезвоним до: ' +
				call +
				'\nРегион: Донецк / Макеевка'

			send(rec)
				.then(function (res) {
					txt('shopDoneNo', no)
					txt('shopDoneName', rec.name)
					txt('shopDonePhone', rec.phone)
					txt('shopDoneCall', call)
					txt(
						'shopDonePos',
						t.positions
							? t.positions +
									' ' +
									plural(t.positions, ['позиция', 'позиции', 'позиций']) +
									' · ' +
									t.units +
									' шт'
							: 'подберёт инженер',
					)
					var hint = $('shopDoneHint')
					if (hint)
						hint.textContent = res.remote
							? 'Заявка отправлена инженеру. Копия сохранена в этом браузере.'
							: 'Заявка сохранена в этом браузере. Чтобы она уходила инженеру автоматически, задайте адрес обработчика в WM_SHOP_CONFIG.submitEndpoint.'
					list = []
					saveList()
					paintPill()
					syncAddButtons()
					var w = $('shopOrderWrap'),
						d = $('shopOrderDone')
					if (w) w.hidden = true
					if (d) {
						d.hidden = false
						var f = d.querySelector('a,button')
						if (f) f.focus()
					}
				})
				.catch(function () {
					if (err) {
						err.hidden = false
						err.textContent =
							'Не удалось отправить заявку. Проверьте соединение и попробуйте ещё раз или позвоните нам.'
					}
				})
				.finally(function () {
					if (btn) btn.disabled = false
					txt('shopSubmitText', 'Отправить заявку')
					if (sp) sp.classList.remove('is-on')
				})
		})

		on('shopDoneClose', 'click', closeLayer)
		on('shopCopy', 'click', function () {
			var btn = this
			var done = function () {
				btn.textContent = 'Скопировано ✓'
				btn.classList.add('shop-mini--done')
				setTimeout(function () {
					btn.textContent = 'Скопировать заявку'
					btn.classList.remove('shop-mini--done')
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
	}

	/* ==========================================================================
	   ТОСТ
	   ========================================================================== */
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
			}, 300)
		}, 2000)
	}

	/* ==========================================================================
	   ПРИВЯЗКА
	   ========================================================================== */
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
				if (!inList(id)) addItem(id)
				openLayer('order', a)
				return
			}
			var o = e.target.closest('[data-shop-order]')
			if (o) {
				e.preventDefault()
				openLayer('order', o)
				return
			}
			var c = e.target.closest('[data-shop-cat]')
			if (c) {
				e.preventDefault()
				state.cat = c.getAttribute('data-shop-cat')
				apply()
				return
			}
		})

		var qT = null
		on('shopSearch', 'input', function () {
			var v = this.value,
				cl = $('shopSearchClear')
			if (cl) cl.hidden = !v
			clearTimeout(qT)
			qT = setTimeout(function () {
				state.q = v.trim()
				apply()
			}, 220)
		})
		on('shopSearchClear', 'click', function () {
			var s = $('shopSearch')
			if (s) {
				s.value = ''
				s.focus()
			}
			this.hidden = true
			state.q = ''
			apply()
		})
		on('shopBrand', 'change', function () {
			state.brand = this.value
			apply()
		})
		on('shopSort', 'change', function () {
			state.sort = this.value
			apply()
		})

		function resetAll() {
			state.q = ''
			state.cat = 'all'
			state.brand = 'all'
			state.sort = 'pop'
			state.shown = PER
			var s = $('shopSearch')
			if (s) s.value = ''
			var cl = $('shopSearchClear')
			if (cl) cl.hidden = true
			var so = $('shopSort')
			if (so) so.value = 'pop'
			render()
		}
		on('shopReset', 'click', resetAll)
		on('shopEmptyReset', 'click', resetAll)
		on('shopMoreBtn', 'click', function () {
			var prev = state.shown
			state.shown += PER
			render()
			var g = $('shopGrid')
			var li = g && g.children[prev]
			if (li && !reduced) li.scrollIntoView({ behavior: 'smooth', block: 'center' })
		})
		on('shopPill', 'click', function () {
			openLayer('order', this)
		})

		window.addEventListener('popstate', function () {
			readURL()
			var s = $('shopSearch')
			if (s) s.value = state.q
			var cl = $('shopSearchClear')
			if (cl) cl.hidden = !state.q
			var so = $('shopSort')
			if (so) so.value = state.sort
			render()
		})
	}

	/* ==========================================================================
	   СТАРТ
	   ========================================================================== */
	function start() {
		readURL()
		var s = $('shopSearch')
		if (s) s.value = state.q
		var cl = $('shopSearchClear')
		if (cl) cl.hidden = !state.q
		var so = $('shopSort')
		if (so) so.value = state.sort
		bind()
		initOrder()
		renderOrder()
		paintPill()
		render()
	}
	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start)
	else start()
})()
