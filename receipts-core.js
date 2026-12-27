/*! © 2026 Jeffery Watson / Watson Agency LLC. All rights reserved. Proprietary and confidential. */
/* weave-fp: build=v15.8.1-v35b owner=Jeffery Watson / Watson Agency LLC */
/* Weave Time — receipt helpers: jobs, payment, validation, payload, optional OCR parse. Everyone may log a receipt. */
(function (root) {
  'use strict';
  var JOBS = ['Office - 1510 E Three Notch St', 'Flip house', 'Amazon routes/vehicles', 'Insurance agency', 'Other'];
  var PAYS = [{ id: 'company', label: 'Company card' }, { id: 'personal', label: 'My own money (pay me back)' }, { id: 'unsure', label: 'Other' }];   // v34 Dec 16: required "Paid with"
  var PAID = ['personal card', 'cash', 'other'];
  function jobs(list) { return (list && list.length) ? list : JOBS; }
  function todayCt(ms) { return (root.WT && WT.dateKey) ? WT.dateKey(ms || Date.now()) : ''; }
  function money(v) {
    var n = Number(String(v == null ? '' : v).replace(/[$,\s]/g, ''));
    return isFinite(n) && n > 0 && n < 1000000 ? (Math.round(n * 100) / 100).toFixed(2) : '';
  }
  function last4(v) { var d = String(v || '').replace(/\D/g, ''); return d.slice(0, 5); }
  function validLast4(v) { var d = last4(v); return d.length === 4 || d.length === 5 ? d : ''; }
  function cardLabel(c) {
    if (!c) return '';
    if (c.label) return c.label;
    var prod = String(c.product || '').trim().split(/\s+/)[0] || '', d = last4(c.last4);
    var tag = (c.id_kind === 'amex_suffix' || d.length === 5) ? ('6-' + d) : ('••' + d);
    return [c.issuer, prod, tag].filter(Boolean).join(' ');
  }
  function validate(f, jobList) {
    f = f || {};
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.charge_date || '')) return 'Choose the charge date.';
    if (f.charge_date > todayCt()) return 'Charge date cannot be in the future.';
    if (!money(f.amount)) return 'Enter the amount.';
    if (String(f.merchant || '').trim().length < 2) return 'Enter the merchant.';
    if (['company', 'personal', 'unsure'].indexOf(f.payment_type) === -1) return 'Choose what it was paid with.';
    var d = last4(f.card_last4);
    if (d && !validLast4(d)) return 'Card last 4 must be 4 or 5 digits.';
    if (f.payment_type === 'company' && !validLast4(d)) return 'Enter the card last 4 (or the 5-digit Amex suffix).';
    if (String(f.purpose || '').trim().length < 2) return 'Say what it was for.';
    if (jobs(jobList).indexOf(f.job_property) === -1) return 'Choose a job / property.';
    if (f.job_property === 'Other' && String(f.note || '').trim().length < 3) return 'Add a note for "Other".';
    if (!(f.photos && f.photos.length)) return 'Add at least one receipt photo.';
    return '';
  }
  function payload(f, isTest) {
    return {
      charge_date: f.charge_date, amount: money(f.amount), merchant: String(f.merchant || '').trim(),
      payment_type: f.payment_type, paid_with: f.paid_with || '', card_id: f.card_id || '',
      card_last4: validLast4(f.card_last4) || '', purpose: String(f.purpose || '').trim(), job_property: f.job_property,
      note: String(f.note || '').trim(), is_test: !!isTest, client_id: f.cid
    };
  }
  // Safekeeping sends every field already entered; only the photo is required.
  function reviewPayload(f, isTest) {
    var body = payload(f, isTest);
    body.stash_for_review = true;
    body.charge_date = f.charge_date || '';
    body.amount = money(f.amount) || String(f.amount == null ? '' : f.amount).trim();
    var digits = String(f.card_last4 || '').replace(/\D/g, '');
    body.card_last4 = digits.length > 5 ? digits.slice(-4) : digits;
    return body;
  }
  // ===== OCR text -> receipt fields. Only CONFIDENT values are returned (never a guess); the person checks every one before submitting. =====
  var MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
  var TOTAL_WORD = /(grand\s*total|total\s*due|amount\s*due|balance\s*due|fuel\s*total|sale\s*total|order\s*total|total\s*sale|\btotal\b|\bamount\b|\bsale\b)/i;
  var NOT_TOTAL = /(sub\s*-?\s*total|\btax\b|saving|discount|\btip\b|gratuity|change|tender|\bcash\b|points|reward|\bitems?\b|per\s*gal|\/\s*gal|price|\bqty\b|\bbalance\s*forward)/i;
  function amountsIn(line) {
    var out = [], re = /(\d{1,3}(?:,\d{3})+|\d{1,5})\s?[.,]\s?(\d{2})(?!\d)/g, m;   // 47.83  1,234.56  47,83 (comma read as the dot)  never 12.481 (gallons)
    while ((m = re.exec(line))) {
      var whole = m[1].replace(/,/g, ''), a = money(whole + '.' + m[2]);
      if (a) out.push(a);
    }
    return out;
  }
  function pickAmount(lines) {
    var strong = [], all = {};
    for (var i = 0; i < lines.length; i++) {
      var ln = lines[i], am = amountsIn(ln), label = TOTAL_WORD.test(ln) && !NOT_TOTAL.test(ln);
      am.forEach(function (a) { all[a] = 1; });
      if (label) {
        if (am.length) strong.push(am[am.length - 1]);
        else if (i + 1 < lines.length) { var nx = amountsIn(lines[i + 1]); if (nx.length && !NOT_TOTAL.test(lines[i + 1])) strong.push(nx[0]); }   // "TOTAL" and the amount on the next line
      }
    }
    if (strong.length) return strong.reduce(function (x, y) { return Number(y) > Number(x) ? y : x; });
    var k = Object.keys(all); return k.length === 1 ? k[0] : '';
  }
  function pickDate(raw, lines) {
    var today = todayCt(), found = [];
    function okDate(y, mo, d) {
      var mm = String(mo).padStart(2, '0'), dd = String(d).padStart(2, '0');
      if (+mm < 1 || +mm > 12 || +dd < 1 || +dd > 31) return '';
      var iso = y + '-' + mm + '-' + dd;
      return iso <= today && iso >= String(+today.slice(0, 4) - 2) + today.slice(4) ? iso : '';
    }
    lines.forEach(function (ln, idx) {
      var labeled = /date|dt\b|\bon\b/i.test(ln), m, iso;
      var reUs = /(?:^|[^\d])(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4}|\d{2})(?!\d)/g;
      while ((m = reUs.exec(ln))) { var y = +m[3]; if (y < 100) y += 2000; if ((iso = okDate(String(y), m[1], m[2]))) found.push({ iso: iso, labeled: labeled, idx: idx }); }
      var reYmd = /(?:^|[^\d])(20\d{2})[\/\-.](\d{1,2})[\/\-.](\d{1,2})(?!\d)/g;
      while ((m = reYmd.exec(ln))) { if ((iso = okDate(m[1], m[2], m[3]))) found.push({ iso: iso, labeled: labeled, idx: idx }); }
      var reMon = /\b(jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(20\d{2}|\d{2})\b/gi;
      while ((m = reMon.exec(ln))) { var yy = +m[3]; if (yy < 100) yy += 2000; if ((iso = okDate(String(yy), MONTHS[m[1].toLowerCase()], m[2]))) found.push({ iso: iso, labeled: labeled, idx: idx }); }
      var reDmy = /\b(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\.?,?\s+(20\d{2})\b/gi;
      while ((m = reDmy.exec(ln))) { if ((iso = okDate(m[3], MONTHS[m[2].toLowerCase()], m[1]))) found.push({ iso: iso, labeled: labeled, idx: idx }); }
    });
    if (!found.length) return '';
    var lab = found.filter(function (f) { return f.labeled; });
    return (lab.length ? lab : found)[0].iso;   // a line that says "date" wins; otherwise the first date on the receipt
  }
  var MERCH_SKIP = /^(receipt|tax|total|subtotal|change|thank|visa|mastercard|amex|debit|credit|tel|phone|date|time|welcome|www|http|store|cashier|order|invoice|customer|merchant|ref|auth|approval|terminal|server|table|guest|check|sale|duplicate|copy|#)/i;
  function pickMerchant(lines) {
    for (var i = 0; i < Math.min(lines.length, 10); i++) {
      var s = lines[i].replace(/[^A-Za-z0-9 &.'-]/g, ' ').replace(/\s+/g, ' ').trim(), letters = (lines[i].match(/[A-Za-z]/g) || []).length, nonsp = lines[i].replace(/\s/g, '').length;
      if (nonsp && letters / nonsp < 0.5) continue;   // mostly symbols / digits = scanner noise, not a store name
      if (s.length >= 3 && s.length <= 40 && /[A-Za-z]{3}/.test(s) && !MERCH_SKIP.test(s) && (!/^\d/.test(s) || /^\d{1,3}-?[A-Za-z]{4,}/.test(s)) && !/\b[A-Z]{2}\s+\d{5}\b/.test(s)) return s;
    }
    return '';
  }
  function pickCardLast4(raw) {
    var found = {}, m, re1 = /(?:[*xX•]{2,}|\.{3,}|#)\s*(\d{4})(?!\d)/g, re2 = /(?:ending(?:\s+in)?|ends?\s+in|last\s*4(?:\s+digits)?|acct|account|card\s*#?)\s*[:#]?\s*(?:[*xX•.\s-]*)(\d{4})(?!\d)/gi;
    while ((m = re1.exec(raw))) found[m[1]] = 1;
    while ((m = re2.exec(raw))) found[m[1]] = 1;
    var k = Object.keys(found); return k.length === 1 ? k[0] : '';
  }
  function pickFuel(raw) {
    var m = /(\d{1,3}\.\d{2,3})\s*(?:gal\b|gallons?\b)/i.exec(raw) || /(?:gallons?|gal|volume)\s*[:=]?\s*(\d{1,3}\.\d{2,3})/i.exec(raw);
    var gal = m ? m[1] : '';
    var fuel = !!gal || /\b(unleaded|diesel|fuel)\b/i.test(raw);
    return fuel ? { gallons: gal } : null;
  }
  function parseReceipt(text) {
    var raw = String(text || ''), out = {}, lines = raw.split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
    var amount = pickAmount(lines); if (amount) out.amount = amount;
    var date = pickDate(raw, lines); if (date) out.charge_date = date;
    var merchant = pickMerchant(lines); if (merchant) out.merchant = merchant;
    var c4 = pickCardLast4(raw); if (c4) out.card_last4 = c4;
    var fuel = pickFuel(raw);
    if (fuel) { out.purpose = 'Fuel' + (fuel.gallons ? ' (' + fuel.gallons + ' gal)' : ''); if (fuel.gallons) out.gallons = fuel.gallons; }
    return out;
  }
  // The fields that are copied into the form (gallons is only a detail inside the purpose text).
  var SCAN_FIELDS = ['charge_date', 'amount', 'merchant', 'card_last4', 'purpose'];
  var FIELD_LABELS = { charge_date: 'date', amount: 'amount', merchant: 'merchant', card_last4: 'card last 4', purpose: 'what it was for' };

  // ===== upload verification (pure, unit-tested) =====
  // A saved receipt matches by receipt id or by the phone-made client id.
  function findSaved(items, ref) {
    ref = ref || {}; var list = items || [];
    for (var i = 0; i < list.length; i++) {
      var x = list[i] || {};
      if ((ref.receipt_id && x.receipt_id === ref.receipt_id) || (ref.client_id && x.client_id === ref.client_id)) return x;
    }
    return null;
  }
  // resp = the receipt_add / receipt_verify reply, items = a fresh receipt_list, ref = { receipt_id, client_id }, nPhotos = photos the person attached.
  // -> { state: 'verified' | 'unconfirmed' | 'failed', problems: [text], item, photos }
  // verified = the server re-read its row AND every photo (or, on an older server, the fresh list shows the row with that many photo links).
  function assess(resp, items, ref, nPhotos) {
    if (!resp || !resp.ok) return { state: 'failed', problems: [(resp && resp.error) || 'The server did not accept the receipt.'], item: null, photos: 0 };
    var item = findSaved(items, ref), problems = [], photos;
    var haveVerifyFields = typeof resp.file_saved === 'boolean';
    if (haveVerifyFields) {
      photos = Number(resp.photo_saved) || 0;
      if (resp.row_saved === false) problems.push('The server could not find the saved row.');
      if (resp.file_saved === false) problems.push(photos + ' of ' + (Number(resp.photos_expected) || nPhotos) + ' photos are stored.');
    } else {
      photos = item ? (item.photo_urls || []).length : 0;   // older server: only the fresh list can confirm
      if (!item) problems.push('The receipt did not show up in your list yet.');
      else if (photos < nPhotos) problems.push(photos + ' of ' + nPhotos + ' photos are stored.');
    }
    if (haveVerifyFields && items && !item) problems.push('It is not in your saved receipts list yet.');
    return { state: problems.length ? 'unconfirmed' : 'verified', problems: problems, item: item || (resp.item || null), photos: photos };
  }
  function whenCt(iso) {
    var ms = Date.parse(iso); if (isNaN(ms)) return '';
    return new Date(ms).toLocaleString('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' CT';
  }
  root.WTReceipts = { JOBS: JOBS, PAYS: PAYS, PAID: PAID, jobs: jobs, todayCt: todayCt, money: money, last4: last4, validLast4: validLast4, cardLabel: cardLabel, validate: validate, payload: payload, reviewPayload: reviewPayload, parseReceipt: parseReceipt, SCAN_FIELDS: SCAN_FIELDS, FIELD_LABELS: FIELD_LABELS, findSaved: findSaved, assess: assess, whenCt: whenCt };
})(typeof window !== 'undefined' ? window : global);
