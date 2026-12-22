/* Wohnnetto · App. Ohne Build-Schritt, läuft als statische Seite. Daten in Supabase (Frankfurt), Zugriff über RLS. */
(function () {
  'use strict';
  var C = window.OP_CONFIG;
  var sb = window.supabase.createClient(C.supabaseUrl, C.supabaseKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' }
  });
  var Kern = window.AnlageVKern;
  var S = { session: null, profil: null, orgs: [], timer: null, pruefStart: null, pruefAkte: null };

  /* ---------- Hilfen ---------- */
  var main = document.getElementById('inhalt');
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var nf0 = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 });
  var nf2 = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 });
  function eur(v) { return v == null || v === '' || isNaN(v) ? '' : nf0.format(Math.round(v)) + ' €'; }
  function eur2(v) { return v == null || isNaN(v) ? '' : new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v) + ' €'; }
  function parseNum(s) {
    if (s == null) return null; s = String(s).trim().replace(/[€%\s]/g, '');
    if (!s) return null;
    if (/,/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    var n = Number(s); return isFinite(n) ? n : NaN;
  }
  function dDE(s) { if (!s) return ''; var d = String(s).slice(0, 10).split('-'); return d.length === 3 ? d[2] + '.' + d[1] + '.' + d[0] : s; }
  function zeit(s) { var d = new Date(s); return d.toLocaleDateString('de-DE') + ', ' + d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }); }
  function mmss(s) { s = Math.round(s || 0); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }
  function get(o, p) { return p.split('.').reduce(function (a, k) { return a == null ? undefined : a[k]; }, o); }
  function set(o, p, v) {
    var ks = p.split('.'), cur = o;
    for (var i = 0; i < ks.length - 1; i++) {
      var k = ks[i], nk = ks[i + 1];
      if (cur[k] == null || typeof cur[k] !== 'object') cur[k] = /^\d+$/.test(nk) ? [] : {};
      cur = cur[k];
    }
    if (v === null || v === undefined || v === '') delete cur[ks[ks.length - 1]]; else cur[ks[ks.length - 1]] = v;
  }
  function clone(o) { return JSON.parse(JSON.stringify(o || {})); }
  function toast(t, bad) { var el = $('#toast'); el.textContent = t; el.className = 'toast' + (bad ? ' bad' : ''); el.hidden = false; clearTimeout(toast._t); toast._t = setTimeout(function () { el.hidden = true; }, 3200); }
  function fehler(e) { console.error(e); var m = (e && (e.message || e.error_description)) || 'Unbekannter Fehler'; toast(menschlich(m), true); }
  function menschlich(m) {
    if (/rate limit|too many/i.test(m)) return 'Zu viele Versuche in kurzer Zeit. Bitte warten Sie eine Minute.';
    if (/expired|invalid/i.test(m) && /otp|token|code/i.test(m)) return 'Der Code ist abgelaufen oder falsch. Fordern Sie einfach einen neuen an.';
    if (/Keine Berechtigung/.test(m)) return 'Dafür fehlt Ihnen die Berechtigung.';
    if (/fetch|network/i.test(m)) return 'Keine Verbindung. Prüfen Sie Ihr Internet und versuchen Sie es erneut.';
    if (/sending.*email|smtp|mail/i.test(m)) return 'Die E-Mail mit Ihrem Code konnte gerade nicht verschickt werden. Bitte versuchen Sie es in ein paar Minuten erneut oder schreiben Sie an ' + ((window.OP_CONFIG && OP_CONFIG.kontakt) || 'uns') + '.';
    if (/\b(error|failed|unable|invalid|not|unexpected)\b/i.test(m)) return 'Da ist etwas schiefgegangen. Bitte versuchen Sie es erneut.';
    return m;
  }
  function debounce(fn, ms) { var t; return function () { var a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { fn.apply(s, a); }, ms); }; }
  function mount(html, titel) {
    main.innerHTML = html;
    if (titel) document.title = titel + ' | Wohnnetto';
    var h = main.querySelector('h1'); if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
    hochzaehlen();
    einblenden();
    kopfBewegen();
    window.scrollTo(0, 0);
  }
  function hochzaehlen() {
    var ruhig = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    $$('[data-zahl]').forEach(function (el) {
      var ziel = +el.dataset.zahl; if (ruhig || !(ziel > 0)) return;
      var t0 = null, dauer = 900;
      function schritt(t) { if (!t0) t0 = t; var x = Math.min(1, (t - t0) / dauer), e = 1 - Math.pow(1 - x, 3); el.textContent = nf0.format(Math.round(ziel * e)) + ' €'; if (x < 1) requestAnimationFrame(schritt); }
      el.textContent = '0 €'; requestAnimationFrame(schritt); setTimeout(function () { el.textContent = nf0.format(ziel) + ' €'; }, dauer + 150);
    });
  }
  /* Bewegung: Einblenden beim Scrollen, 3D-Logo. Ruhig bei „Bewegung reduzieren“. */
  var RUHIG = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var IO = !RUHIG && 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('da'); IO.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -6% 0px', threshold: 0.1 }) : null;
  if (IO) document.documentElement.classList.add('bewegt');
  function einblenden() {
    $$('.rein, .rein-r').forEach(function (el) {
      if (!IO) { el.classList.add('da'); return; }
      IO.observe(el);
      el.addEventListener('transitionend', function fertig(ev) {
        if (ev.propertyName !== 'transform') return;
        el.classList.toggle('rein', false); el.classList.toggle('rein-r', false); el.classList.toggle('da', false);
        el.style.setProperty('--d', '0s');
        el.removeEventListener('transitionend', fertig);
      });
    });
    logoBewegen();
    // Absicherung: Was im Bild ist, wird spätestens nach 1,5 s sichtbar, auch wenn der Browser den Beobachter drosselt
    if (IO) setTimeout(function () {
      $$('.rein:not(.da), .rein-r:not(.da)').forEach(function (el) { if (el.getBoundingClientRect().top < (window.innerHeight || 800)) el.classList.add('da'); });
    }, 1500);
  }
  window.addEventListener('scroll', function () {
    if (!IO) return;
    $$('.rein:not(.da), .rein-r:not(.da)').forEach(function (el) { if (el.getBoundingClientRect().top < (window.innerHeight || 800) * 0.94) el.classList.add('da'); });
  }, { passive: true });
  function logo3d(cls) {
    var s = ''; for (var i = 16; i >= 1; i--) s += '<i style="--z:' + i + '"></i>';
    return '<div class="logo3d' + (cls ? ' ' + cls : '') + '" aria-hidden="true"><div class="l3">' + s + '<b></b></div></div>';
  }
  var logoRaf = 0, zeiger = { x: 0, y: 0 };
  function logoBewegen() {
    if (RUHIG || logoRaf) return;
    logoRaf = requestAnimationFrame(function () {
      logoRaf = 0;
      $$('.logo3d').forEach(function (el) {
        var r = el.getBoundingClientRect(), mitte = (r.top + r.height / 2) / (window.innerHeight || 1) - 0.5;
        el.style.setProperty('--ry', (-26 + mitte * 50 + zeiger.x * 14).toFixed(2) + 'deg');
        el.style.setProperty('--rx', (14 - mitte * 18 - zeiger.y * 10).toFixed(2) + 'deg');
      });
    });
  }
  window.addEventListener('scroll', logoBewegen, { passive: true });
  // Parallaxe für Kopfbilder: Bild läuft langsamer mit und zoomt beim Scrollen leicht heraus
  var kopfRaf = 0;
  function kopfBewegen() {
    if (RUHIG || kopfRaf) return;
    kopfRaf = requestAnimationFrame(function () {
      kopfRaf = 0;
      $$('.ok-bild').forEach(function (el) {
        var r = el.parentNode.getBoundingClientRect(), y = Math.max(-r.height, Math.min(r.height, -r.top));
        el.style.transform = 'translateY(' + (y * 0.35).toFixed(1) + 'px) scale(' + (1.14 - Math.min(1, Math.max(0, y) / 500) * 0.1).toFixed(3) + ')';
      });
    });
  }
  window.addEventListener('scroll', kopfBewegen, { passive: true });
  window.addEventListener('resize', logoBewegen, { passive: true });
  document.addEventListener('pointermove', function (e) {
    if (!$('.logo3d')) return;
    zeiger.x = e.clientX / (window.innerWidth || 1) - 0.5; zeiger.y = e.clientY / (window.innerHeight || 1) - 0.5;
    logoBewegen();
  }, { passive: true });

  function laden() { main.innerHTML = '<div class="wrap narrow"><div class="stack" aria-busy="true"><div class="skel" style="width:35%"></div><div class="skel" style="height:40px;width:70%"></div><div class="skel"></div><div class="skel"></div><div class="skel" style="width:60%"></div></div></div>'; }
  function q(r) { if (r.error) throw r.error; return r.data; }
  function steuerIdOk(s) {
    s = String(s || '').replace(/\s/g, '');
    if (!/^[1-9]\d{10}$/.test(s)) return false;
    var p = 10;
    for (var i = 0; i < 10; i++) { var sum = (Number(s[i]) + p) % 10; if (sum === 0) sum = 10; p = (sum * 2) % 11; }
    var c = 11 - p; if (c === 10) c = 0;
    return c === Number(s[10]);
  }

  /* ---------- Felder ---------- */
  var DOKTYPEN = [
    { k: 'kaufvertrag', t: 'Notarieller Kaufvertrag', req: 1 },
    { k: 'kaufpreisaufteilung', t: 'Kaufpreisaufteilung', req: 0 },
    { k: 'kaufnebenkosten', t: 'Belege zu den Kaufnebenkosten, also Grunderwerbsteuer, Notar, Grundbuch und Makler', req: 0 },
    { k: 'mietvertrag', t: 'Mietvertrag', req: 1 },
    { k: 'darlehensvertrag', t: 'Darlehensvertrag', req: 1 },
    { k: 'notar_grundschuld', t: 'Notarrechnung zur Grundschuld', req: 0 },
    { k: 'wirtschaftsplan', t: 'Wirtschaftsplan oder Hausgeldabrechnung', req: 1 },
    { k: 'zinsbescheinigung', t: 'Jahreszinsbescheinigung der Bank', req: 0 },
    { k: 'lohnsteuer', t: 'Lohnsteuerbescheinigung oder Dezember-Gehaltsabrechnung', req: 0 },
    { k: 'rnd_gutachten', t: 'Gutachten zur Restnutzungsdauer', req: 0 },
    { k: 'kontoauszug', t: 'Kontoauszüge', req: 0 },
    { k: 'sonstiges', t: 'Weitere Unterlage', req: 0 }
  ];
  var F = {
    wohnung: [
      { p: 'eingabe.objekt.adresse', l: 'Anschrift der Wohnung', t: 'text', req: 1, ac: 'off', h: 'Straße, Hausnummer und Nummer der Wohnung, zum Beispiel „Lindenweg 4, WE 7“.' },
      { p: 'eingabe.objekt.plz', l: 'Postleitzahl der Wohnung', t: 'plz', req: 1, ac: 'off' },
      { p: 'eingabe.objekt.ort', l: 'Ort der Wohnung', t: 'text', req: 1, ac: 'off' },
      { p: 'eingabe.objekt.wohnflaeche', l: 'Wohnfläche', t: 'num', suf: 'm²', req: 1, h: 'Steht im Kaufvertrag, in der Teilungserklärung oder im Mietvertrag.' },
      { p: 'eingabe.erwerb.kaufvertrag', l: 'Datum des Kaufvertrags', t: 'date', req: 1, nurKauf: 1, h: 'Das Datum der notariellen Beurkundung, ganz oben im Kaufvertrag.' },
      { p: 'eingabe.erwerb.uebergang', l: 'Übergang von Nutzen und Lasten', t: 'date', req: 1, h: 'Steht im Kaufvertrag, oft unter „Besitzübergang“. Ab diesem Tag zählen Miete und Abschreibung.' },
      { p: 'eingabe.erwerb.veraeussertUebergang', l: 'Übergabe an den neuen Eigentümer', t: 'date', req: 1, wenn: function (c) { return c.verkauft === 'ja'; }, h: 'Steht in Ihrem Verkaufsvertrag unter „Besitzübergang“ oder „Übergang von Nutzen und Lasten“. Bis zu diesem Tag zählen Miete und Abschreibung.' },
      { p: 'eingabe.objekt.eigengenutztQm', l: 'Davon selbst genutzte Fläche', t: 'num', suf: 'm²', req: 1, wenn: function (c) { return c.raeume === 'teil'; }, h: 'Die Quadratmeter, die Sie selbst nutzen oder jemandem kostenlos überlassen.' },
      { p: 'eingabe.erwerb.fertigJahr', l: 'Baujahr oder Jahr der Fertigstellung', t: 'year', req: 1 },
      { p: 'eingabe.objekt.grundsteuerAz', l: 'Aktenzeichen der Grundsteuer', t: 'text', h: 'Steht oben auf dem Grundsteuerwertbescheid oder dem Grundsteuermessbescheid vom Finanzamt, früher Einheitswert-Aktenzeichen. Es gehört zur Wohnung und gilt auch nach dem Kauf weiter. Wenn Sie es nicht finden, fragt die Kanzlei nach.' },
      { p: 'eingabe.erwerb.baubeginn', l: 'Baubeginn', t: 'date', h: 'Nur bei Neubauten nötig. Steht im Bauträgervertrag oder in der Baugenehmigung. Davon hängt die degressive Abschreibung ab.' },
      { p: 'eingabe.erwerb.kaufpreis', l: 'Kaufpreis', t: 'eur', req: 1, nurKauf: 1 },
      { p: 'eingabe.erwerb.gebaeudeanteil', l: 'Anteil des Gebäudes am Kaufpreis', t: 'pct', req: 1, nurKauf: 1, h: 'Laut Kaufvertrag oder Kaufpreisaufteilung. Nur das Gebäude wird abgeschrieben, Grund und Boden nicht.' },
      { p: 'eingabe.erwerb.nebenkosten', l: 'Kaufnebenkosten', t: 'eur', req: 1, nurKauf: 1, h: 'Grunderwerbsteuer, Notar und Grundbuch für den Kauf, Makler. Kosten für die Grundschuld gehören zur Finanzierung.' },
      { g: 'extra', p: 'eingabe.erwerb.ruecklageImKaufpreis', l: 'Anteil Erhaltungsrücklage im Kaufpreis', t: 'eur', h: 'Steht manchmal im Kaufvertrag. Wenn nicht erwähnt, leer lassen.' },
      { g: 'extra', p: 'eingabe.inventar.0.ak', l: 'Einbauküche oder Möbel im Kaufpreis', t: 'eur', h: 'Nur wenn im Kaufvertrag ein eigener Betrag genannt ist.' },
      { p: 'eingabe.erwerb.afaMethode', l: 'Abschreibung', t: 'select', req: 1, nurKauf: 1, opts: [['linear', 'Linear'], ['degressiv', 'Degressiv 5% (Neubau)']], h: 'Bei Neubauten mit Baubeginn ab Oktober 2023 ist oft die degressive Abschreibung möglich. Die Kanzlei prüft das.' },
      { g: '7b', p: 'eingabe.erwerb.sonderAfA7b', l: 'Sonderabschreibung nach § 7b nutzen', t: 'select', neubau: 1, opts: [['nein', 'Nein'], ['ja', 'Ja, bitte prüfen']], h: 'Für neue Mietwohnungen mit Bauantrag ab 2023, Effizienzhaus 40 mit QNG-Siegel und Kosten des Gebäudes bis 5.200 € je m². Dann zusätzlich 5% im Jahr, vier Jahre lang. Steht oft im Exposé oder im Bauträgervertrag.' },
      { g: '7b', p: 'eingabe.erwerb.bauantrag', l: 'Datum des Bauantrags', t: 'date', neubau: 1, h: 'Nur für die Sonderabschreibung nötig. Fragen Sie den Bauträger, wenn es nicht im Vertrag steht.' },
      { g: '7b', p: 'eingabe.erwerb.eh40qng', l: 'Effizienzhaus 40 mit QNG-Siegel', t: 'select', neubau: 1, opts: [['ja', 'Ja'], ['nein', 'Nein'], ['unklar', 'Weiß ich nicht']], h: 'Steht im Energieausweis oder im Zertifikat zum Qualitätssiegel Nachhaltiges Gebäude.' },
      { g: 'rnd', p: 'eingabe.erwerb.rndGutachten', l: 'Liegt ein Gutachten vor?', t: 'select', bestand: 1, opts: [['nein', 'Nein'], ['ja', 'Ja, liegt vor'], ['pruefen', 'Nein, aber ich möchte wissen, ob es sich lohnt']], h: 'Das Gesetz rechnet je nach Baujahr mit 33 bis 50 Jahren Nutzungsdauer. Ist die tatsächliche Restnutzungsdauer kürzer, kann ein Gutachten die Abschreibung deutlich erhöhen. Am meisten bringt das bei älteren Gebäuden.' },
      { g: 'rnd', p: 'eingabe.erwerb.restnutzungsdauer', l: 'Restnutzungsdauer laut Gutachten', t: 'num', suf: 'Jahre', bestand: 1, h: 'Steht im Ergebnis des Gutachtens. Nur ausfüllen, wenn ein Gutachten vorliegt.' },
      { g: 'boden', p: 'eingabe.erwerb.bodenrichtwert', l: 'Bodenrichtwert', t: 'num', suf: '€/m²', h: 'Freiwillig, damit prüfen wir den Gebäudeanteil. Den Wert finden Sie kostenlos in BORIS, dem Bodenrichtwert-Portal Ihres Bundeslands.' },
      { g: 'boden', p: 'eingabe.erwerb.grundstueckQm', l: 'Grundstücksfläche der ganzen Anlage', t: 'num', suf: 'm²', h: 'Steht im Kaufvertrag oder im Grundbuchauszug.' },
      { g: 'boden', p: 'eingabe.erwerb.meaZaehler', l: 'Ihr Miteigentumsanteil', t: 'num', suf: '/10.000', h: 'Steht im Kaufvertrag, zum Beispiel 312/10.000. Hier nur die erste Zahl eintragen.' }
    ],
    miete: [
      { p: 'eingabe.miete.kaltMonat', l: 'Kaltmiete pro Monat', t: 'eur', req: 1, h: 'Laut Mietvertrag, ohne Nebenkosten. Zahlt der Mieter eine Inklusivmiete, tragen Sie hier die ganze Miete ein.' },
      { p: 'eingabe.miete.umlagenMonat', l: 'Nebenkosten-Vorauszahlung des Mieters pro Monat', t: 'eur', h: 'Der Betrag, den der Mieter zusätzlich für Betriebskosten zahlt. Bei einer Inklusivmiete ohne gesonderte Nebenkosten lassen Sie das Feld leer.' },
      { p: 'eingabe.miete.nkAbrechnung', l: 'Nebenkostenabrechnung mit dem Mieter', t: 'eur', h: 'Nur wenn im Steuerjahr eine Abrechnung mit dem Mieter verrechnet wurde. Hat der Mieter nachgezahlt, tragen Sie den Betrag ein. Haben Sie ihm Geld erstattet, tragen Sie den Betrag mit Minus ein, zum Beispiel -120.' },
      { p: 'eingabe.miete.garageJahr', l: 'Miete für Garage oder Stellplatz im Jahr', t: 'eur', h: 'Nur wenn der Mieter für einen Stellplatz extra zahlt. Die Summe für das ganze Steuerjahr.' }
    ],
    finanzierung: [
      { p: 'eingabe.finanzierung.darlehen.0.betrag', l: 'Darlehensbetrag', t: 'eur', req: 1 },
      { p: 'eingabe.finanzierung.darlehen.0.zins', l: 'Sollzins', t: 'pct', req: 1, h: 'Der gebundene Sollzins laut Darlehensvertrag, nicht der Effektivzins.' },
      { p: 'eingabe.finanzierung.darlehen.0.zinsenLautBescheinigung', l: 'Gezahlte Zinsen laut Jahreszinsbescheinigung', t: 'eur', h: 'Kommt von der Bank meist im Januar. Ohne Angabe schätzen wir die Zinsen aus dem Sollzins.' },
      { p: 'eingabe.finanzierung.darlehen.0.disagio', l: 'Disagio', t: 'eur', h: 'Nur wenn bei der Auszahlung ein Abschlag einbehalten wurde.' },
      { p: 'eingabe.finanzierung.geldbeschaffungskosten', l: 'Kosten für die Grundschuld', t: 'eur', h: 'Notar und Grundbuch für die Eintragung der Grundschuld, Schätz- und Bereitstellungsgebühren.' }
    ],
    hausgeld: [
      { p: 'eingabe.hausgeld.monat', l: 'Hausgeld pro Monat', t: 'eur', req: 1, h: 'Der Betrag, den Sie monatlich an die Hausverwaltung zahlen. Steht im Wirtschaftsplan.' },
      { p: 'eingabe.hausgeld.umlagefaehigMonat', l: 'Davon umlagefähig', t: 'eur', req: 1, h: 'Der Teil, den Sie auf den Mieter umlegen dürfen. Im Wirtschaftsplan meist getrennt ausgewiesen.' },
      { p: 'eingabe.hausgeld.ruecklageMonat', l: 'Davon Zuführung zur Erhaltungsrücklage', t: 'eur', req: 1, h: 'Dieser Teil ist erst abziehbar, wenn die Rücklage für Reparaturen ausgegeben wird. Wir rechnen ihn heraus.' },
      { p: 'eingabe.hausgeld.verwaltungMonat', l: 'Sondereigentumsverwaltung pro Monat', t: 'eur', h: 'Nur wenn eine Mietverwaltung für Ihre Wohnung extra berechnet wird.' }
    ],
    person: [
      { p: 'stammdaten.vorname', l: 'Vorname', t: 'text', req: 1, ac: 'given-name' },
      { p: 'stammdaten.nachname', l: 'Nachname', t: 'text', req: 1, ac: 'family-name' },
      { p: 'stammdaten.strasse', l: 'Straße und Hausnummer', t: 'text', req: 1, ac: 'address-line1' },
      { p: 'stammdaten.plz', l: 'Postleitzahl', t: 'plz', req: 1, ac: 'postal-code' },
      { p: 'stammdaten.ort', l: 'Ort', t: 'text', req: 1, ac: 'address-level2' },
      { p: 'stammdaten.finanzamt', l: 'Zuständiges Finanzamt', t: 'text', h: 'Das Finanzamt Ihres Wohnorts. Wenn Sie es nicht wissen, leer lassen.' }
    ],
    partner: [
      { p: 'stammdaten.partner.vorname', l: 'Vorname', t: 'text', req: 1 },
      { p: 'stammdaten.partner.nachname', l: 'Nachname', t: 'text', req: 1 },
      { p: 'eingabe.personen.anteilA', l: 'Ihr Anteil an der Wohnung', t: 'pct', req: 1, h: 'Steht im Grundbuch oder im Kaufvertrag. Gehört die Wohnung Ihnen beiden je zur Hälfte, tragen Sie 50 ein.' }
    ],
    einkommen: [
      { p: 'eingabe.personen.einkommen.brutto', l: 'Bruttoarbeitslohn im Jahr', t: 'eur', h: 'Lohnsteuerbescheinigung Zeile 3 oder die Jahressumme „Steuer-Brutto“ auf Ihrer Dezember-Abrechnung. Damit rechnen wir Ihre Ersparnis genau statt geschätzt.' },
      { p: 'eingabe.personen.einkommen.rv', l: 'Rentenversicherung, Ihr Anteil im Jahr', t: 'eur', h: 'Lohnsteuerbescheinigung Zeile 23a.' },
      { p: 'eingabe.personen.einkommen.kv', l: 'Krankenversicherung, Ihr Anteil im Jahr', t: 'eur', h: 'Lohnsteuerbescheinigung Zeile 25.' },
      { p: 'eingabe.personen.einkommen.pv', l: 'Pflegeversicherung, Ihr Anteil im Jahr', t: 'eur', h: 'Lohnsteuerbescheinigung Zeile 26.' },
      { p: 'eingabe.personen.einkommen.av', l: 'Arbeitslosenversicherung, Ihr Anteil im Jahr', t: 'eur', h: 'Lohnsteuerbescheinigung Zeile 27.' },
      { p: 'eingabe.personen.einkommen.kirche', l: 'Kirchensteuer', t: 'select', opts: [['0', 'Nein'], ['0.09', 'Ja, 9%'], ['0.08', 'Ja, 8% (Bayern, Baden-Württemberg)']] },
      { p: 'eingabe.personen.einkommen.zusammen', l: 'Veranlagung', t: 'select', opts: [['', 'Einzeln'], ['1', 'Zusammen mit Ehe- oder Lebenspartner']] },
      { p: 'eingabe.personen.einkommen.partner.brutto', l: 'Bruttoarbeitslohn Partner im Jahr', t: 'eur', h: 'Nur bei Zusammenveranlagung.' },
      { p: 'eingabe.personen.einkommen.partner.svGesamt', l: 'Sozialversicherung Partner im Jahr, gesamt', t: 'eur', h: 'Nur bei Zusammenveranlagung. Summe aus Renten-, Kranken-, Pflege- und Arbeitslosenversicherung, Arbeitnehmeranteil.' },
      { p: 'eingabe.personen.grenzsteuersatz', l: 'Grenzsteuersatz, falls Sie die Werte oben nicht zur Hand haben', t: 'pct', h: 'Bei rund 60.000 € Jahresbrutto sind es meist um 40%. Mit den Werten aus der Lohnsteuerbescheinigung rechnen wir genauer.' }
    ]
  };
  var IC = {
    fallcheck: '<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/>',
    wohnung: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    miete: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9"/><path d="M17 6l3 3"/><path d="M15 8l2 2"/>',
    finanzierung: '<path d="M3 10l9-6 9 6"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8"/><path d="M3 21h18"/>',
    hausgeld: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9 7h1M14 7h1M9 11h1M14 11h1M9 15h1M14 15h1"/>',
    unterlagen: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M12 17v-6M9.5 13.5L12 11l2.5 2.5"/>',
    person: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
    auftrag: '<path d="M12 3l2.6 1.9 3.2-.1 1 3 2.6 1.9-1 3 1 3-2.6 1.9-1 3-3.2-.1L12 21l-2.6-1.9-3.2.1-1-3L2.6 14.3l1-3-1-3 2.6-1.9 1-3 3.2.1z"/><path d="M8.5 12l2.5 2.5 4.5-4.5"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
    plus: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
    liste: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
    stapel: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
    gutachten: '<path d="M9 4h6v3H9z"/><path d="M15 5.5h2a2 2 0 0 1 2 2V19a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V7.5a2 2 0 0 1 2-2h2"/><path d="M8.5 16l2.5-3 2 2 2.5-3.5"/>'
  };
  // Fotos je Schritt (Unsplash-Lizenz, liegen in assets/bilder)
  var BILD = { fallcheck: 'anmeldung', wohnung: 'kauf', miete: 'miete', finanzierung: 'finanzierung', hausgeld: 'hausgeld', unterlagen: 'unterlagen', person: 'willkommen', auftrag: 'anmeldung', konto: 'unterlagen', vertrieb: 'willkommen', uebergabe: 'kauf' };
  function bildVon(k) { return 'assets/bilder/' + (BILD[k] || 'anmeldung') + '.webp'; }
  function kopfBild(k, inhalt, art) {
    return '<header class="objektkopf ' + (art || 'schritt') + '"><div class="ok-bild" aria-hidden="true" style="background-image:linear-gradient(180deg,rgba(17,17,17,.12) 0%,rgba(17,17,17,.45) 50%,rgba(17,17,17,.93) 100%),url(\'' + bildVon(k) + '\')"></div><div class="ok-text stack-s">' + inhalt + '</div></header>';
  }
  function ico(k, cls) { return '<svg class="ico' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + (IC[k] || '') + '</svg>'; }
  var ABS = [
    { k: 'fallcheck', t: 'Passt Ihr Fall?', s: 'Neun kurze Fragen, zwei Minuten' },
    { k: 'wohnung', t: 'Wohnung und Kauf', s: 'Kaufpreis, Übergabe, Gebäudeanteil' },
    { k: 'miete', t: 'Mieteinnahmen', s: 'Kaltmiete und Nebenkosten' },
    { k: 'finanzierung', t: 'Finanzierung', s: 'Darlehen und Zinsen' },
    { k: 'hausgeld', t: 'Hausgeld und Kosten', s: 'Wirtschaftsplan, Reparaturen, weitere Kosten' },
    { k: 'unterlagen', t: 'Unterlagen', s: 'Fotos oder PDFs hochladen' },
    { k: 'person', t: 'Ihre Angaben', s: 'Name und Anschrift' },
    { k: 'auftrag', t: 'Prüfen und beauftragen', s: 'Kanzlei wählen und abschicken' }
  ];

  function anzeige(f, v) {
    if (v == null || v === '') return '';
    if (f.t === 'eur') return nf2.format(v);
    if (f.t === 'pct') return nf2.format(Math.round(v * 10000) / 100);
    if (f.t === 'num') return nf2.format(v);
    return String(v);
  }
  function wert(f, raw) {
    raw = String(raw == null ? '' : raw).trim();
    if (raw === '') return { v: null };
    if (f.t === 'eur' || f.t === 'num') { var n = parseNum(raw); return isNaN(n) ? { err: 'Bitte eine Zahl eingeben, zum Beispiel 1.250,00.' } : { v: n }; }
    if (f.t === 'pct') { var p = parseNum(raw); if (isNaN(p)) return { err: 'Bitte eine Zahl eingeben, zum Beispiel 83.' }; if (p < 0 || p > 100) return { err: 'Bitte einen Wert zwischen 0 und 100 eingeben.' }; return { v: Math.round(p * 100) / 10000 }; }
    if (f.t === 'year') { var y = parseInt(raw, 10); return (y > 1800 && y < 2100) ? { v: y } : { err: 'Bitte ein Jahr mit vier Ziffern eingeben.' }; }
    if (f.t === 'plz') return /^\d{5}$/.test(raw) ? { v: raw } : { err: 'Die Postleitzahl hat fünf Ziffern.' };
    if (f.t === 'steuerid') { var s = raw.replace(/\s/g, ''); return steuerIdOk(s) ? { v: s } : { err: 'Diese Nummer stimmt nicht. Bitte prüfen Sie die elf Ziffern.' }; }
    return { v: raw };
  }
  function feldHtml(f, D, vomV, id) {
    var v = get(D, f.p), fid = 'f_' + (id || f.p.replace(/\W/g, '_'));
    var vonVertrieb = vomV && v != null && JSON.stringify(get(vomV, f.p.replace(/^eingabe\./, ''))) === JSON.stringify(v);
    var input;
    if (f.t === 'select') {
      input = '<div class="inp"><select id="' + fid + '" data-p="' + f.p + '" data-t="select"><option value="">Bitte wählen</option>' + f.opts.map(function (o) { return '<option value="' + o[0] + '"' + (v === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div>';
    } else {
      var typ = f.t === 'date' ? 'date' : 'text';
      var im = { eur: 'decimal', pct: 'decimal', num: 'decimal', year: 'numeric', plz: 'numeric', steuerid: 'numeric' }[f.t];
      var suf = f.t === 'eur' ? '€' : f.t === 'pct' ? '%' : f.suf || '';
      input = '<div class="inp' + (suf ? ' has-suf' : '') + '"><input id="' + fid + '" type="' + typ + '" data-p="' + f.p + '" data-t="' + f.t + '"' + (im ? ' inputmode="' + im + '"' : '') + (f.ac ? ' autocomplete="' + f.ac + '"' : '') + ' value="' + esc(f.t === 'date' ? (v || '') : anzeige(f, v)) + '"' + (f.req ? ' aria-required="true"' : '') + ' aria-describedby="' + fid + '_e' + (f.h ? ' ' + fid + '_h' : '') + '">' + (suf ? '<span class="suf">' + suf + '</span>' : '') + '</div>';
    }
    return '<div class="field" data-field="' + f.p + '"><label for="' + fid + '">' + esc(f.l) + (f.req ? '' : ' <span class="muted" style="font-weight:400">(optional)</span>') + '</label>' +
      (vonVertrieb ? '<span class="src">Vom Vertrieb übernommen, bitte prüfen</span>' : '') + input +
      '<span class="errmsg" id="' + fid + '_e" aria-live="polite"></span>' +
      (f.h ? '<details class="help" id="' + fid + '_h"><summary>Wo finde ich das?</summary><p>' + esc(f.h) + '</p></details>' : '') + '</div>';
  }
  /* Pflichtfelder rund um den Kaufpreis entfallen, wenn die Wohnung geerbt, geschenkt oder selbst gebaut ist */
  function ohneKauf() { var e = ((A.daten || {}).fallcheck || {}).erwerb; return !!e && e !== 'kauf'; }
  function fehlend(fields, D) { return fields.filter(function (f) { var v = get(D, f.p); return f.req && (v == null || v === ''); }); }

  /* ---------- Kopf und Navigation ---------- */
  function nav() {
    var n = $('#nav'), p = S.profil, h = location.hash;
    if (!S.session || !p) { n.innerHTML = ''; var t0 = $('#tabbar'); if (t0) t0.remove(); document.body.classList.remove('mit-tabbar'); return; }
    var links = [];
    if (p.rolle === 'kaeufer') links.push(['#/wohnungen', 'Meine Wohnungen']);
    if (p.rolle === 'vertrieb') { links.push(['#/vertrieb', 'Käufer']); links.push(['#/vertrieb/neu', 'Übergeben']); links.push(['#/rechner', 'Rechner']); }
    if (p.rolle === 'kanzlei') { links.push(['#/kanzlei', 'Fälle']); links.push(['#/kanzlei/neu', 'Mandant einladen']); }
    if (p.rolle === 'admin' || S.verwaltung) links.push(['#/admin', 'Verwaltung']);
    n.innerHTML = links.map(function (l) { return '<a href="' + l[0] + '"' + (h === l[0] || (l[0] !== '#/' && h.indexOf(l[0]) === 0 && !(l[0] === '#/vertrieb' && h === '#/vertrieb/neu') && !(l[0] === '#/kanzlei' && h === '#/kanzlei/neu')) ? ' aria-current="page"' : '') + '>' + l[1] + '</a>'; }).join('') +
      '<span class="who" title="' + esc(p.email) + '">' + esc(p.name || p.email) + '</span><button type="button" data-act="abmelden">Abmelden</button>';
    var tr = testRolle();
    $('#kopfZusatz').textContent = tr ? 'Testansicht als ' + { kaeufer: 'Kunde', vertrieb: 'Vertrieb', kanzlei: 'Kanzlei' }[tr] : ({ kaeufer: 'Anlage V für Kapitalanleger', vertrieb: 'Für Vertriebe', kanzlei: 'Kanzlei', admin: 'Verwaltung' }[p.rolle] || '');
    var la = S.letzteAkte, tabs = {
      kaeufer: la ? [['#/akte/' + la, 'Übersicht', 'wohnung'], ['#/akte/' + la + '/unterlagen', 'Unterlagen', 'unterlagen'], ['#/wohnungen', 'Wohnungen', 'stapel'], ['#/konto', 'Konto', 'person']] : [['#/wohnungen', 'Wohnungen', 'stapel'], ['#/konto', 'Konto', 'person']],
      vertrieb: [['#/vertrieb', 'Käufer', 'liste'], ['#/vertrieb/neu', 'Übergeben', 'plus'], ['#/rechner', 'Rechner', 'finanzierung']].concat(S.verwaltung ? [['#/admin', 'Verwaltung', 'hausgeld']] : [], [['#/konto', 'Konto', 'person']]),
      kanzlei: [['#/kanzlei', 'Fälle', 'liste'], ['#/kanzlei/neu', 'Einladen', 'plus']].concat(S.verwaltung ? [['#/admin', 'Verwaltung', 'hausgeld']] : [], [['#/konto', 'Konto', 'person']]),
      admin: [['#/admin', 'Verwaltung', 'hausgeld'], ['#/konto', 'Konto', 'person']]
    }[p.rolle] || [];
    if (tr === 'kaeufer') tabs = (la ? [['#/akte/' + la, 'Übersicht', 'wohnung'], ['#/akte/' + la + '/unterlagen', 'Unterlagen', 'unterlagen']] : []).concat([['#/wohnungen', 'Wohnungen', 'stapel'], ['#/admin', 'Verwaltung', 'hausgeld']]);
    if (tr === 'vertrieb') tabs = [['#/vertrieb', 'Käufer', 'liste'], ['#/vertrieb/neu', 'Übergeben', 'plus'], ['#/rechner', 'Rechner', 'finanzierung'], ['#/admin', 'Verwaltung', 'hausgeld']];
    if (tr === 'kanzlei') tabs = [['#/kanzlei', 'Fälle', 'liste'], ['#/kanzlei/neu', 'Einladen', 'plus'], ['#/admin', 'Verwaltung', 'hausgeld']];
    var tb = $('#tabbar'); if (!tb) { tb = document.createElement('nav'); tb.id = 'tabbar'; tb.className = 'tabbar'; tb.setAttribute('aria-label', 'Schnellnavigation'); document.body.appendChild(tb); }
    var aktiv = tabs.map(function (t) { return h === t[0] ? 3 : h.indexOf(t[0] + '/') === 0 ? 2 : 0; }), best = Math.max.apply(null, aktiv.concat([0]));
    tb.innerHTML = tabs.map(function (t, j) { return '<a href="' + t[0] + '"' + (best && aktiv[j] === best ? ' aria-current="page"' : '') + '>' + ico(t[2]) + '<span>' + t[1] + '</span></a>'; }).join('');
    document.body.classList.add('mit-tabbar');
  }

  /* ---------- Anmeldung ---------- */
  function viewAnmelden() {
    var mail = (new URLSearchParams(location.search)).get('mail') || sessionStorageGet('op_mail') || '';
    mount('<div class="auth">' +
      '<section class="side" aria-label="Über Wohnnetto"><div class="side-bild" aria-hidden="true"></div><span class="eyebrow">Anlage V für Kapitalanleger</span><h1>Mehr netto<br>aus Ihrer Wohnung.<br><em>Von der Kanzlei geprüft.</em></h1>' +
      '<div class="demo" aria-hidden="true"><span>Beispiel: Ihr Netto-Plus mit Freibetrag</span><strong>+<span data-zahl="551">551 €</span></strong><small>im Monat, vorläufig</small></div>' +
      '<ul><li>Kam die Wohnung über einen Vertrieb, sind die Kaufdaten schon da. Sonst tragen Sie sie in etwa 15 Minuten selbst ein.</li><li>Eine Steuerkanzlei prüft alles und gibt die Anlage V frei.</li><li>Server in Frankfurt. Ein Vertrieb sieht keine Steuerdaten.</li></ul></section>' +
      '<section class="form"><div>' + logo3d('auf-login') + '<div class="stack" id="authBox">' + authSchritt1(mail) + '</div></div></section></div>', 'Anmelden');
  }
  function authSchritt1(mail) {
    return '<h1 class="h2">Anmelden</h1><p class="muted">Ohne Passwort. Wir schicken Ihnen einen Code per E-Mail.</p>' +
      '<form class="stack" id="fMail" novalidate><div class="field"><label for="mail">E-Mail-Adresse</label><div class="inp"><input id="mail" type="email" autocomplete="email" inputmode="email" required value="' + esc(mail) + '" aria-describedby="mail_e"></div><span class="errmsg" id="mail_e" aria-live="polite"></span></div>' +
      '<button class="btn block" type="submit">Code anfordern</button></form>' +
      '<p class="small"><button class="link" type="button" data-act="pwModus">Mit Passwort anmelden</button></p>' +
      '<p class="tiny">Mit der Anmeldung gelten unsere <a href="datenschutz.html">Datenschutzhinweise</a>.</p>';
  }
  function authPasswort(mail) {
    return '<h1 class="h2">Mit Passwort anmelden</h1><p class="muted">Das geht, wenn Sie unter „Konto“ schon ein Passwort festgelegt haben. Sonst melden Sie sich einmal mit Code an.</p>' +
      '<form class="stack" id="fPw" novalidate><div class="field"><label for="pmail">E-Mail-Adresse</label><div class="inp"><input id="pmail" type="email" autocomplete="username" inputmode="email" required value="' + esc(mail) + '"></div></div>' +
      '<div class="field"><label for="ppw">Passwort</label><div class="inp"><input id="ppw" type="password" autocomplete="current-password" required aria-describedby="ppw_e"></div><span class="errmsg" id="ppw_e" aria-live="polite"></span></div>' +
      '<button class="btn block" type="submit">Anmelden</button></form>' +
      '<p class="small"><button class="link" type="button" data-act="codeModus">Lieber mit Code per E-Mail</button></p>';
  }
  function authSchritt2(mail) {
    return '<h1 class="h2">Code eingeben</h1><p class="muted">Wir haben eine E-Mail an <b>' + esc(mail) + '</b> geschickt. Geben Sie den Code aus der E-Mail hier ein.</p>' +
      '<form class="stack" id="fCode" novalidate><div class="field"><label for="code">Code aus der E-Mail</label><div class="inp"><input id="code" class="code" inputmode="numeric" autocomplete="one-time-code" maxlength="8" required aria-describedby="code_e"></div><span class="errmsg" id="code_e" aria-live="polite"></span></div>' +
      '<button class="btn block" type="submit">Anmelden</button></form>' +
      '<div class="row small"><button class="link" type="button" data-act="neuerCode" id="btnNeu" disabled>Neuen Code senden</button><span class="muted" id="cd"></span><span class="spacer"></span><button class="link" type="button" data-act="andereMail">Andere Adresse</button></div>' +
      '<details class="help"><summary>Keine E-Mail da?</summary><p>Schauen Sie im Spam-Ordner nach. Firmenpostfächer halten neue Absender manchmal in einer Quarantäne fest, dann hilft Ihre IT oder eine private Adresse. Klappt es gar nicht, schreiben Sie an ' + esc((window.OP_CONFIG && OP_CONFIG.kontakt) || 'uns') + '. Wir schicken Ihnen dann einen persönlichen Anmeldelink.</p></details>';
  }
  function sessionStorageGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function sessionStorageSet(k, v) { try { sessionStorage.setItem(k, v); } catch (e) { } }
  var countdownIv;
  function countdown() {
    var s = 60, b = $('#btnNeu'), c = $('#cd'); clearInterval(countdownIv);
    if (b) b.disabled = true;
    countdownIv = setInterval(function () { s--; if (c) c.textContent = s > 0 ? 'in ' + s + ' s' : ''; if (s <= 0) { clearInterval(countdownIv); if (b) b.disabled = false; } }, 1000);
  }
  async function codeSenden(mail) {
    var redirect = location.origin + location.pathname;
    var r = await sb.auth.signInWithOtp({ email: mail, options: { shouldCreateUser: true, emailRedirectTo: redirect } });
    if (r.error) throw r.error;
    sessionStorageSet('op_mail', mail);
  }

  /* ---------- Zwei-Faktor für Vertrieb, Kanzlei, Verwaltung ---------- */
  async function mfaPruefen() {
    var r = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
    if (r.error) throw r.error;
    if (r.data.currentLevel === 'aal2') return true;
    if (r.data.nextLevel === 'aal2') { viewMfaCode(); return false; }
    viewMfaEinrichten(); return false;
  }
  async function viewMfaEinrichten() {
    laden();
    try {
      var f = await sb.auth.mfa.listFactors();
      (f.data && f.data.all || []).filter(function (x) { return x.status === 'unverified'; }).forEach(function (x) { sb.auth.mfa.unenroll({ factorId: x.id }); });
      var e = q(await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Wohnnetto ' + Date.now() }));
      mount('<div class="wrap narrow"><div class="card pad-l stack"><span class="eyebrow">Sicherheit</span><h1 class="h2">Zweiten Faktor einrichten</h1>' +
        '<p class="muted">Für Vertrieb und Kanzlei ist ein zweiter Faktor Pflicht. Scannen Sie den QR-Code mit einer Authenticator-App, zum Beispiel Microsoft Authenticator, Google Authenticator oder 1Password.</p>' +
        '<div class="row" style="align-items:flex-start"><img src="' + esc(e.totp.qr_code) + '" alt="QR-Code für die Authenticator-App" width="180" height="180" style="background:#fff;border-radius:12px;padding:8px">' +
        '<div class="stack-s" style="flex:1;min-width:200px"><span class="small muted">Oder diesen Schlüssel von Hand eingeben:</span><code class="mono small" style="word-break:break-all">' + esc(e.totp.secret) + '</code></div></div>' +
        '<form class="stack" id="fMfaNeu" data-factor="' + e.id + '"><div class="field"><label for="mfa">Sechsstelliger Code aus der App</label><div class="inp"><input id="mfa" class="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required></div><span class="errmsg" id="mfa_e" aria-live="polite"></span></div><button class="btn" type="submit">Bestätigen</button></form></div></div>', 'Sicherheit');
    } catch (err) { fehler(err); }
  }
  function viewMfaCode() {
    mount('<div class="wrap narrow"><div class="card pad-l stack"><span class="eyebrow">Sicherheit</span><h1 class="h2">Code aus der Authenticator-App</h1><p class="muted">Bitte bestätigen Sie die Anmeldung mit dem aktuellen Code.</p>' +
      '<form class="stack" id="fMfa"><div class="field"><label for="mfa">Sechsstelliger Code</label><div class="inp"><input id="mfa" class="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required></div><span class="errmsg" id="mfa_e" aria-live="polite"></span></div><button class="btn" type="submit">Bestätigen</button></form></div></div>', 'Sicherheit');
  }

  /* ---------- Start und Routing ---------- */
  async function profilLaden() {
    for (var i = 0; i < 5; i++) {
      var r = await sb.from('profil').select('*').eq('id', S.session.user.id).maybeSingle();
      if (r.data) return r.data;
      await new Promise(function (res) { setTimeout(res, 400); });
    }
    throw new Error('Ihr Konto wird noch eingerichtet. Bitte laden Sie die Seite in ein paar Sekunden neu.');
  }
  async function boot() {
    var th = new URLSearchParams(location.search).get('th');
    if (th) {
      history.replaceState(null, '', location.pathname + (location.hash || '#/'));
      var vr = await sb.auth.verifyOtp({ token_hash: th, type: 'magiclink' });
      if (vr.error) toast('Dieser Anmeldelink ist abgelaufen oder wurde schon benutzt. Bitte einen neuen anfordern.', true);
    }
    var r = await sb.auth.getSession();
    S.session = r.data.session;
    if (!S.session) { S.profil = null; nav(); viewAnmelden(); return; }
    try {
      S.profil = await profilLaden();
      if (S.profil.rolle !== 'kaeufer') { if (!(await mfaPruefen())) { nav(); return; } }
      S.verwaltung = S.profil.rolle === 'admin';
      S.ocr = false; sb.rpc('darf_texterkennung').then(function (r) { S.ocr = !r.error && r.data === true; }, function () { });
      if (S.profil.rolle === 'kanzlei' || S.profil.rolle === 'vertrieb') { try { var iv = await sb.rpc('ist_verwaltung'); S.verwaltung = !iv.error && iv.data === true; } catch (x) { S.verwaltung = false; } }
      var o = await sb.from('organisation').select('*').order('name'); S.orgs = o.data || [];
      await jahreLaden();
      await zustimmungenLaden();
      nav(); route();
    } catch (e) { fehler(e); }
  }
  function route() {
    stopTimer(); FK = null;
    if (route._h !== location.hash) { viewAbschnitt._alle = false; route._h = location.hash; }
    if (!S.session) { viewAnmelden(); return; }
    var h = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean), r = S.profil.rolle;
    nav();
    var vo = vertragOffen(); if (vo) return viewVertrag(vo);
    if (h[0] === 'konto') return viewKonto();
    if (h[0] === 'admin' && S.verwaltung) return viewAdmin();
    if (r === 'kaeufer' || (S.verwaltung && (h[0] === 'akte' || h[0] === 'wohnungen'))) { if (h[0] === 'akte' && h[1]) return h[2] === 'konto' ? viewKontoauszug(h[1]) : h[2] ? viewAbschnitt(h[1], h[2], h[3]) : viewAkte(h[1]); return viewKaeuferStart(); }
    if (h[0] === 'rechner' && (r === 'vertrieb' || S.verwaltung)) return viewVorabrechnung();
    if (r === 'vertrieb' || (S.verwaltung && h[0] === 'vertrieb')) { if (h[0] === 'vertrieb' && h[1] === 'neu') return viewVertriebNeu(); return viewVertrieb(); }
    if (r === 'kanzlei' || (S.verwaltung && h[0] === 'kanzlei')) { if (h[0] === 'kanzlei' && h[1] === 'neu') return viewVertriebNeu('kanzlei'); if (h[0] === 'kanzlei' && h[1] === 'datev' && C.datevExport) return viewDatev(); if (h[0] === 'kanzlei' && h[1] === 'datev') { location.replace('#/kanzlei'); return; } if (h[0] === 'kanzlei' && h[1]) return viewFall(h[1]); return viewKanzlei(); }
    if (r === 'admin') return viewAdmin();
  }

  /* ---------- Verträge ---------- */
  // Kanzleien bestätigen die Auftragsverarbeitung mit Verschwiegenheit nach § 62a StBerG, Vertriebe ihre Vereinbarung,
  // Kunden die Nutzungsbedingungen. Pflicht erst, wenn C.vertraegePflicht gesetzt ist. In der Vorschau immer.
  var VT = window.OP_VERTRAEGE;
  async function zustimmungenLaden() {
    try { var r = await sb.rpc('meine_zustimmungen'); S.zust = r.error ? null : (r.data || []); } catch (x) { S.zust = null; }
  }
  function vertragPflicht() { return !!(C.vertraegePflicht || /[?&]demo=/.test(location.search)); }
  function zustimmungZu(id) {
    var d = VT && VT.V[id]; if (!d || !S.zust) return null;
    return S.zust.filter(function (z) { return z.dokument === id && z.version === d.version; })[0] || null;
  }
  function vertragOffen() {
    if (!VT || !S.profil || !vertragPflicht() || !S.zust) return null;
    return VT.fuer(S.profil.rolle).filter(function (id) { return !zustimmungZu(id); })[0] || null;
  }
  function eigeneOrg() { var o = (S.orgs || []).filter(function (x) { return x.id === S.profil.organisation_id; })[0]; return o ? o.name : ''; }
  function vertragHtml(id) {
    var d = VT.V[id], org = eigeneOrg(), r = function (t) { return esc(t.replace(/\{ORG\}/g, org || 'Ihre Organisation')); };
    return '<div class="stack-s"><p class="tiny muted">Stand ' + esc(d.stand) + ', Version ' + esc(d.version) + '</p>' + d.parteien.map(function (t) { return '<p class="small">' + r(t) + '</p>'; }).join('') +
      d.abschnitte.map(function (a) {
        var liste = a[0].indexOf('Anlage') === 0;
        return '<h2 class="h3" style="margin-top:12px">' + esc(a[0]) + '</h2>' + (liste ? '<ul class="stack-s small" style="padding-left:18px">' + a[1].map(function (t) { return '<li>' + r(t) + '</li>'; }).join('') + '</ul>' : a[1].map(function (t) { return '<p class="small">' + r(t) + '</p>'; }).join(''));
      }).join('') + '</div>';
  }
  function viewVertrag(id) {
    var d = VT.V[id], org = eigeneOrg();
    mount('<div class="wrap narrow stack"><h1 class="title">' + esc(d.titel) + '</h1><p>' + esc(d.intro) + '</p>' +
      '<div class="card pad" style="max-height:52vh;overflow:auto" tabindex="0" aria-label="Vertragstext">' + vertragHtml(id) + '</div>' +
      '<form class="card pad stack" id="fVertrag" data-dok="' + id + '" novalidate>' +
      '<div class="field"><label for="vtName">Ihr vollständiger Name</label><div class="inp"><input id="vtName" autocomplete="name" required value="' + esc(S.profil.name || '') + '"></div><span class="errmsg" id="vtName_e" aria-live="polite"></span></div>' +
      '<label class="check"><input type="checkbox" id="vtOk"> <span>' + esc(d.bestaetigung.replace(/\{ORG\}/g, org || 'Ihre Organisation')) + '</span></label>' +
      '<span class="errmsg" id="vtOk_e" aria-live="polite"></span>' +
      '<div class="row"><button class="btn" type="submit">Zustimmen und weiter</button><button class="btn sec" type="button" data-act="vertragLaden" data-dok="' + id + '">Text speichern</button><span class="spacer"></span><button class="btn sec" type="button" data-act="abmelden">Abmelden</button></div>' +
      '<p class="tiny muted">Wir speichern Ihren Namen, den Zeitpunkt und die Version des Textes. Den Text finden Sie danach jederzeit unter „Konto“.</p></form></div>', d.kurz);
  }
  async function textHash(t) {
    try { var b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return Array.prototype.map.call(new Uint8Array(b), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); } catch (x) { return 'ohne-hash'; }
  }
  function vertragLaden(id) {
    var z = zustimmungZu(id), t = VT.alsText(id, eigeneOrg());
    if (z) t += '\n\nBestätigt von ' + z.name + ' am ' + new Date(z.created_at).toLocaleString('de-DE') + ' in Wohnnetto.';
    var blob = new Blob([t], { type: 'text/plain;charset=utf-8' }), url = URL.createObjectURL(blob), l = document.createElement('a');
    l.href = url; l.download = VT.V[id].version + '.txt'; document.body.appendChild(l); l.click(); l.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }
  function vertraegeKontoHtml() {
    if (!VT || !S.profil) return '';
    var ids = VT.fuer(S.profil.rolle); if (!ids.length) return '';
    return '<div class="card pad stack-s"><h2 class="h3">Verträge</h2>' + ids.map(function (id) {
      var z = zustimmungZu(id), d = VT.V[id];
      return '<div class="row small"><span style="flex:1">' + esc(d.titel) + '<br><span class="tiny muted">' + (z ? 'Bestätigt von ' + esc(z.name) + ' am ' + esc(dDE(z.created_at)) : 'Noch nicht bestätigt') + '</span></span><button class="btn sec sm" type="button" data-act="vertragLaden" data-dok="' + id + '">Text speichern</button></div>';
    }).join('') + '</div>';
  }

  /* ---------- Steuerjahre ---------- */
  // Ein Steuerjahr ist freigeschaltet, wenn die Zeilen der Anlage V mit dem endgültigen amtlichen Vordruck abgeglichen sind.
  // Erfassen geht in jedem Jahr, freigeben kann die Kanzlei erst danach.
  async function jahreLaden() {
    try { var r = await sb.rpc('steuerjahre'); S.jahre = r.error ? null : (r.data || []); } catch (x) { S.jahre = null; }
  }
  function jahrFrei(vz) {
    if (!S.jahre) return null;
    return S.jahre.some(function (j) { return j.jahr === +vz && j.freigegeben; });
  }
  function letzterVordruck() {
    var f = (S.jahre || []).filter(function (j) { return j.freigegeben; }).map(function (j) { return j.jahr; });
    return f.length ? Math.max.apply(null, f) : null;
  }
  function vordruckHinweis(vz) {
    var lv = letzterVordruck();
    if (jahrFrei(vz) !== false || !lv) return 'Zeilen nach dem Vordruck Anlage V ' + vz + '.';
    return 'Vorläufig mit den Zeilen des Vordrucks Anlage V ' + lv + '. Den Vordruck ' + vz + ' gleichen wir ab, sobald er endgültig vorliegt.';
  }
  function jahrGesperrtText(vz) {
    return 'Das Steuerjahr ' + vz + ' ist noch nicht freigeschaltet. Wir gleichen die Zeilen der Anlage V ' + vz + ' erst mit dem endgültigen amtlichen Vordruck ab. Bis dahin können Sie den Fall prüfen und Rückfragen stellen.';
  }

  /* ---------- Käufer ---------- */
  async function viewKaeuferStart() {
    laden();
    try {
      await sb.rpc('kaeufer_verknuepfen');
      var akten = q(await sb.from('akte').select('id,nummer,objekt_bezeichnung,vz,status,updated_at').eq('kaeufer_id', S.session.user.id).order('created_at', { ascending: false }));
      if (akten.length === 1 && !viewKaeuferStart._liste && location.hash !== '#/wohnungen') { location.replace('#/akte/' + akten[0].id); return; }
      var jahr = new Date().getFullYear();
      var neuForm = '<form class="card pad stack" id="fNeuAkte" novalidate><h2 class="h3">' + (akten.length ? 'Weitere Wohnung anlegen' : 'Wohnung anlegen') + '</h2>' +
        '<div class="grid2"><div class="field"><label for="n_obj">Wohnung</label><div class="inp"><input id="n_obj" required placeholder="Leipzig, Musterstraße 12, WE 7" autocomplete="off"></div><span class="errmsg" id="n_obj_e" aria-live="polite"></span></div>' +
        '<div class="field"><label for="n_vz">Steuerjahr</label><div class="inp"><select id="n_vz">' + [jahr - 2, jahr - 1, jahr].map(function (y) { return '<option' + (y === jahr ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select></div></div></div>' +
        '<button class="btn gold" type="submit">Anlegen und loslegen →</button></form>';
      if (!akten.length) {
        mount('<div class="wrap narrow stack"><section class="hero rein mit-logo">' + logo3d('im-hero') + '<span class="eyebrow">Willkommen</span><h1 class="title" style="color:#fff">Ihre Anlage V,<br><span style="color:var(--y)">von der Kanzlei geprüft.</span></h1>' +
          '<p>Legen Sie Ihre Wohnung an und tragen Sie die Zahlen aus Kaufvertrag, Mietvertrag und Darlehensvertrag ein. Das dauert etwa 15 Minuten. Danach prüft eine Steuerkanzlei alles zum Festpreis und gibt die Anlage V frei.</p>' +
          '<p class="small">Ihr Netto-Plus sehen Sie sofort. Die Prüfung kostet einen Festpreis ab 249 €, und Ihre Daten bleiben auf Servern in Frankfurt.</p></section>' + neuForm +
          '<div class="note info"><span class="ic" aria-hidden="true">i</span><span><b>Kommt Ihre Wohnung über einen Vertrieb?</b>Dann müssen Sie nichts anlegen. Sie erscheint hier automatisch, sobald der Vertrieb sie mit <b>' + esc(S.profil.email) + '</b> übergeben hat.</span></div></div>', 'Meine Wohnungen');
        return;
      }
      mount('<div class="wrap narrow stack"><header class="objektkopf klein"><div class="ok-bild bild-2" aria-hidden="true"></div><div class="ok-text stack-s"><span class="eyebrow">Meine Wohnungen</span><h1 class="title">Ihre Anlagen V</h1></div></header><ul class="tasks">' +
        akten.map(function (a, i) { return '<li class="rein-r" style="--d:' + (0.08 + i * 0.07).toFixed(2) + 's"><a href="#/akte/' + a.id + '"><span class="n" aria-hidden="true">' + String(a.vz).slice(2) + '</span><span class="t"><b>' + esc(a.objekt_bezeichnung) + '</b><span>Steuerjahr ' + a.vz + ', ' + a.nummer + '</span></span>' + statusChip(a.status) + '</a></li>'; }).join('') + '</ul>' +
        '<details class="help"><summary>Weitere Wohnung oder weiteres Steuerjahr anlegen</summary><div style="margin-top:10px">' + neuForm + '</div></details></div>', 'Meine Wohnungen');
    } catch (e) { fehler(e); }
  }
  var STATUS = {
    eingeladen: ['Neu', 'c-grey'], in_erfassung: ['In Bearbeitung', 'c-info'], in_pruefung: ['Bei der Kanzlei', 'c-warn'],
    rueckfrage: ['Rückfrage', 'c-bad'], freigegeben: ['Freigegeben', 'c-ok'], abgeschlossen: ['Abgeschlossen', 'c-ok'],
    eigener_stb: ['Datenpaket bereit', 'c-ok'], sonderfall: ['Angebot folgt', 'c-gold']
  };
  function statusChip(s) { var x = STATUS[s] || [s, 'c-grey']; return '<span class="chip ' + x[1] + '">' + x[0] + '</span>'; }

  var A = { akte: null, daten: null, docs: [], msgs: [], pruefung: null, mandat: null };
  async function akteLaden(id) {
    var r = await Promise.all([
      sb.from('akte').select('*').eq('id', id).maybeSingle(),
      sb.from('akte_daten').select('*').eq('akte_id', id).maybeSingle(),
      sb.from('dokument').select('*').eq('akte_id', id).order('created_at'),
      sb.from('nachricht').select('*').eq('akte_id', id).order('created_at'),
      sb.from('akte_pruefung').select('*').eq('akte_id', id).maybeSingle(),
      sb.from('mandat').select('*').eq('akte_id', id).maybeSingle()
    ]);
    A.akte = q(r[0]); if (!A.akte) throw new Error('Diese Akte gibt es nicht oder Sie haben keinen Zugriff.');
    A.daten = q(r[1]) || { akte_id: id, eingabe: {}, stammdaten: {}, fallcheck: {}, erledigt: {}, vom_vertrieb: {} };
    A.docs = q(r[2]) || []; A.msgs = q(r[3]) || []; A.pruefung = q(r[4]); A.mandat = q(r[5]);
    A.vorschlag = null;
    /* Akten von vor den neuen Fragen: Schritt 1 wieder öffnen, solange nichts beauftragt ist */
    if (['eingeladen', 'in_erfassung'].indexOf(A.akte.status) >= 0 && (A.daten.erledigt || {}).fallcheck && !fcVollst(A.daten.fallcheck)) A.daten.erledigt.fallcheck = false;
    if (['eingeladen', 'in_erfassung'].indexOf(A.akte.status) >= 0 && A.akte.kaeufer_id === S.session.user.id) {
      try { var vs = await sb.rpc('kanzlei_vorschlag', { p_akte: id }); if (!vs.error) A.vorschlag = vs.data; } catch (e) { }
    }
  }
  function kernEingabe(daten, vz, quittiert) {
    var e = clone(daten.eingabe);
    e.vz = vz;
    e.objekt = Object.assign({ nutzung: 'dauer', anAngehoerige: false, eigengenutztQm: 0, ustOption: false, denkmal: false }, e.objekt || {});
    e.personen = Object.assign({ anteilA: 1 }, e.personen || {});
    var fk = daten.fallcheck || {}; e.erwerb = e.erwerb || {}; e.miete = e.miete || {};
    if (fk.erwerb && fk.erwerb !== 'kauf') e.erwerb.art = { erbe: 'Erbschaft', schenkung: 'Schenkung oder Übertragung', bau: 'eigenen Bau' }[fk.erwerb];
    if (fk.verkauft === 'ja') e.erwerb.verkauft = true;
    if (fk.raeume === 'teil') e.objekt.teilEigengenutzt = true;
    if (fk.raeume === 'gewerbe') e.objekt.gewerbe = true;
    if (fk.guenstig === 'ja' || fk.guenstig === 'unklar') e.miete.verbilligt = fk.guenstig;
    if ((daten.fallcheck || {}).eigentum !== 'ehe' || !(e.personen.anteilA > 0 && e.personen.anteilA < 1)) e.personen.anteilA = 1;
    e.inventar = (e.inventar || []).filter(function (x) { return x && x.ak > 0; }).map(function (x) { return Object.assign({ bezeichnung: 'Einbauküche', imKaufpreis: true, nutzungsdauer: 10 }, x); });
    (e.wirtschaftsgueter || []).forEach(function (x) {
      if (x && x.brutto > 0 && x.anschaffung) e.inventar.push({ bezeichnung: x.bezeichnung || 'Wirtschaftsgut', ak: x.brutto, netto: Math.round(x.brutto / 1.19 * 100) / 100, anschaffung: x.anschaffung, nutzungsdauer: +x.nutzungsdauer || 10, imKaufpreis: false });
    });
    delete e.wirtschaftsgueter;
    e.erhaltung = (e.erhaltung || []).filter(function (x) { return x && x.datum && (x.brutto > 0 || x.netto > 0); }).map(function (x) { return x.netto != null ? x : Object.assign({ quelle: 'Eigene Angabe' }, x, { netto: Math.round(x.brutto / 1.19 * 100) / 100 }); });
    e.finanzierung = e.finanzierung || {}; e.finanzierung.darlehen = (e.finanzierung.darlehen || []).filter(Boolean);
    e.miete = e.miete || {}; e.hausgeld = e.hausgeld || {};
    if (e.miete.wechsel !== true) delete e.miete.vertraege;
    else e.miete.vertraege = (e.miete.vertraege || []).filter(function (v) { return v && v.von; });
    e.kanzlei = { quittiert: quittiert || [] };
    if (A.akte && A.daten === daten) e._dokumente = (A.docs || []).map(function (d) { return d.typ; });
    return e;
  }
  function rechne(daten, vz, quittiert) {
    try { return Kern.berechne(kernEingabe(daten, vz, quittiert)); } catch (e) { console.warn(e); return null; }
  }
  function absFertig(k) { return !!(A.daten.erledigt || {})[k]; }
  function fortschritt() { return ABS.slice(0, 7).filter(function (a) { return absFertig(a.k); }).length; }

  async function viewAkte(id) {
    laden();
    try {
      await akteLaden(id); S.letzteAkte = id; nav();
      if (A.akte.status === 'eingeladen') { await sb.rpc('kaeufer_oeffnen', { p_akte: id }); A.akte.status = 'in_erfassung'; }
      var a = A.akte, offen = a.status === 'in_erfassung';
      var kopf = '<header class="objektkopf"><div class="ok-bild" aria-hidden="true"></div><div class="ok-text stack-s"><span class="eyebrow">' + esc(a.nummer) + ', Steuerjahr ' + a.vz + '</span>' + adresseKopf(get(A.daten, 'eingabe.objekt.adresse') || a.objekt_bezeichnung) + '<div class="row">' + statusChip(a.status) + '<span id="okHinweis"></span></div></div></header>';
      if (offen) {
        var n = fortschritt(), naechste = ABS.filter(function (x) { return !absFertig(x.k); })[0] || ABS[7];
        var alleFertig = n >= 7;
        var rv = rechne(A.daten, a.vz, []), plus = rv && rv.freibetrag && rv.freibetrag.steuerwirkungMonat;
        mount('<div class="wrap narrow stack">' + kopf +
          '<section class="hero rein ueber" aria-label="Ihr Netto-Plus und Fortschritt"><span class="eyebrow">Ihr Netto-Plus' + (plus ? ' ab ' + rv.freibetrag.jahr : '') + '</span>' +
          (plus ? '<div class="big num">+<span data-zahl="' + Math.round(plus) + '">' + eur(plus) + '</span><small>im Monat, vorläufig</small></div><p class="small">So viel weniger Lohnsteuer zahlen Sie voraussichtlich mit Freibetrag. Die Kanzlei prüft die Zahl, bevor sie gilt.</p>'
            : '<div class="big">+ ? €<small>im Monat</small></div><p class="small">Sobald Wohnung, Miete und Finanzierung eingetragen sind, sehen Sie hier, wie viel mehr netto im Monat drin ist.</p>') +
          '<div class="row"><b>' + n + ' von 7 Schritten erledigt</b><span class="spacer"></span><span class="tiny">Alles wird automatisch gespeichert</span></div><div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="7" aria-valuenow="' + n + '"><i style="width:' + Math.max(3, Math.round(n / 7 * 100)) + '%"></i></div>' +
          '<a class="btn" href="#/akte/' + id + '/' + naechste.k + '">' + (n === 0 ? 'Jetzt starten' : 'Weiter mit: ' + naechste.t) + ' →</a></section>' + luftbildHtml() +
          '<ol class="tasks">' + ABS.map(function (x, i) {
            var fertig = absFertig(x.k), gesperrt = x.k === 'auftrag' && !alleFertig;
            var inner = '<span class="n bild' + (fertig ? ' fertig' : '') + '" aria-hidden="true" style="--bild:url(\'' + new URL(bildVon(x.k), location.href).href + '\')">' + ico(fertig ? 'check' : x.k) + '</span><span class="t"><b>' + x.t + '</b><span>' + x.s + '</span></span>' + (fertig ? '<span class="chip c-ok">Erledigt</span>' : gesperrt ? '<span class="chip c-grey">Zuerst Schritte 1 bis 7</span>' : '<span class="chip c-grey">Offen</span>');
            return '<li class="rein-r' + (fertig ? ' done' : '') + '" style="--d:' + (0.05 + i * 0.06).toFixed(2) + 's">' + (gesperrt ? '<span class="dis">' + inner + '</span>' : '<a href="#/akte/' + id + '/' + x.k + '">' + inner + '</a>') + '</li>';
          }).join('') + '</ol>' +
          (function () {
            var ko = get(A.daten, 'eingabe.konto'), nk = ko && ko.bewegungen ? ko.bewegungen.filter(function (b) { return !b.dup; }).length : 0;
            var offenK = nk ? ko.bewegungen.filter(function (b) { return !b.dup && b.kat === 'unklar'; }).length : 0;
            return '<ul class="tasks"><li class="rein-r" style="--d:.1s"><a href="#/akte/' + id + '/konto"><span class="n" aria-hidden="true">' + ico('liste') + '</span><span class="t"><b>Kontoauszug einlesen</b><span>' +
              (nk ? nk + ' Umsätze eingelesen' + (offenK ? ', ' + offenK + ' noch ungeklärt' : ', alle zugeordnet') : 'Freiwillig. Miete, Hausgeld und Zinsen direkt aus den Umsätzen, statt sie abzutippen.') + '</span></span>' +
              '<span class="chip ' + (nk ? (offenK ? 'c-warn' : 'c-ok') : 'c-grey') + '">' + (nk ? (offenK ? 'Klären' : 'Eingelesen') : 'Freiwillig') + '</span></a></li>' +
              (function () {
                var rg = get(A.daten, 'eingabe.erwerb.rndGutachten'), rj = get(A.daten, 'eingabe.erwerb.restnutzungsdauer');
                var txt = rg === 'ja' ? (rj ? 'Restnutzungsdauer ' + rj + ' Jahre. Bitte das Gutachten bei den Unterlagen hochladen.' : 'Bitte die Restnutzungsdauer aus dem Gutachten eintragen.') : rg === 'pruefen' ? 'Vor dem Beauftragen sehen Sie, wie viel ein Gutachten bringen könnte.' : 'Freiwillig. Eine kürzere Restnutzungsdauer kann die Abschreibung deutlich erhöhen, vor allem bei älteren Gebäuden.';
                var chip = rg === 'ja' ? (rj ? '<span class="chip c-ok">Angegeben</span>' : '<span class="chip c-warn">Ergänzen</span>') : rg === 'pruefen' ? '<span class="chip c-info">Wird geprüft</span>' : '<span class="chip c-grey">Freiwillig</span>';
                return '<li class="rein-r" style="--d:.16s"><a href="#/akte/' + id + '/wohnung/rnd"><span class="n" aria-hidden="true">' + ico('gutachten') + '</span><span class="t"><b>Gutachten zur Restnutzungsdauer</b><span>' + txt + '</span></span>' + chip + '</a></li>';
              })() + '</ul>';
          })() +
          '<div class="note info"><span class="ic" aria-hidden="true">i</span><span><b>Wer sieht was?</b>Ihre Angaben sehen nur Sie und die Kanzlei, die Sie wählen.' + (a.vertrieb_id ? ' Ihr Vertrieb sieht keine Steuerdaten.' : '') + '</span></div></div>', get(A.daten, 'eingabe.objekt.adresse') || a.objekt_bezeichnung);
        if (luftbildErlaubt()) luftbildStarten();
        return;
      }
      mount('<div class="wrap narrow stack">' + kopf + '<div class="ueber stack">' + statusInhalt() + '</div>' + luftbildHtml() + '</div>', get(A.daten, 'eingabe.objekt.adresse') || a.objekt_bezeichnung);
      if (luftbildErlaubt()) luftbildStarten();
    } catch (e) { fehler(e); }
  }
  function werktagePlus(s, n) {
    var d = s ? new Date(s) : new Date();
    while (n > 0) { d.setDate(d.getDate() + 1); if (d.getDay() !== 0 && d.getDay() !== 6) n--; }
    return d.toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' });
  }
  function meineOrg(typ) {
    if (S.profil.rolle === typ) return S.orgs.filter(function (o) { return o.id === S.profil.organisation_id; })[0];
    return S.orgs.filter(function (o) { return o.intern && o.typ === typ; })[0];
  }
  function testRolle() {
    if (!S.verwaltung || !S.profil) return '';
    var h = location.hash, r = S.profil.rolle;
    if (/^#\/(akte|wohnungen)/.test(h) && r !== 'kaeufer') return 'kaeufer';
    if (/^#\/(vertrieb|rechner)/.test(h) && r !== 'vertrieb') return 'vertrieb';
    if (/^#\/kanzlei/.test(h) && r !== 'kanzlei') return 'kanzlei';
    return '';
  }
  function kanzleiName(id) { var o = S.orgs.filter(function (x) { return x.id === id; })[0]; return o ? o.name : 'Ihre Kanzlei'; }
  // Ansprechpartner einer Kanzlei: Foto, sonst Initialen, damit alle Kanzleien gleich aussehen
  function avatarHtml(o, gr) {
    var cls = 'avatar' + (gr ? ' ' + gr : '');
    if (o && o.kontakt_bild) return '<img class="' + cls + '" src="' + esc(o.kontakt_bild) + '" alt="" loading="lazy" decoding="async">';
    var ini = String((o && (o.kontakt_name || o.name)) || 'K').split(/\s+/).filter(function (w) { return /^[A-ZÄÖÜ]/.test(w); }).slice(0, 2).map(function (w) { return w.charAt(0); }).join('');
    return '<span class="' + cls + ' ini" aria-hidden="true">' + esc(ini || 'K') + '</span>';
  }
  function ansprechKarte(o, text) {
    if (!o || !o.kontakt_name) return '';
    return '<section class="card pad ansprech" aria-label="Ihr Ansprechpartner">' + avatarHtml(o, 'lg') + '<div class="stack-s" style="gap:2px"><span class="eyebrow">Ihr Ansprechpartner</span><b class="a-name">' + esc(o.kontakt_name) + '</b><span class="a-rolle">' + esc((o.kontakt_titel ? o.kontakt_titel + ', ' : '') + o.name) + '</span>' + (text ? '<p class="small muted" style="margin-top:6px">' + text + '</p>' : '') + '</div></section>';
  }
  function nachrichtenHtml(msgs, ich) {
    if (!msgs.length) return '';
    return '<div class="stack-s" role="log" aria-label="Nachrichten">' + msgs.map(function (m) { return '<div class="msg ' + m.von_rolle + '">' + esc(m.text) + '<small>' + (m.von_rolle === ich ? 'Sie' : m.von_rolle === 'kanzlei' ? 'Kanzlei' : 'Käufer') + ', ' + zeit(m.created_at) + '</small></div>'; }).join('') + '</div>';
  }
  // Der Kunde kann der Kanzlei jederzeit schreiben, Unterlagen nachreichen nur bei Rückfrage oder Sonderfall
  function antwortForm(id, nachreichen) {
    var rf = A.akte.status === 'rueckfrage';
    return '<form class="stack" id="fAntwort"><div class="field"><label for="antwort">' + (rf ? 'Ihre Antwort' : 'Nachricht an die Kanzlei') + '</label><textarea class="ta" id="antwort" rows="3" required></textarea></div><div class="row"><button class="btn" type="submit">' + (rf ? 'Antwort senden' : 'Nachricht senden') + '</button>' + (nachreichen ? '<a class="btn sec" href="#/akte/' + id + '/unterlagen">Unterlage nachreichen</a>' : '') + '</div></form>';
  }
  function statusInhalt() {
    var a = A.akte, s = a.status, kname = kanzleiName(a.kanzlei_id), korg = S.orgs.filter(function (x) { return x.id === a.kanzlei_id; })[0];
    var schritte = [['Angaben und Unterlagen vollständig', 1], ['Beauftragt bei ' + esc(kname), 1], ['Prüfung durch die Kanzlei', s === 'freigegeben' || s === 'abgeschlossen' ? 1 : 2], ['Anlage V freigegeben', s === 'freigegeben' || s === 'abgeschlossen' ? 1 : 0]];
    var html = '';
    if (s === 'eigener_stb') return datenpaketHtml();
    if (s === 'sonderfall') {
      html += '<div class="note warn"><span class="ic" aria-hidden="true">!</span><span><b>Ihr Fall braucht eine individuelle Prüfung</b>' + esc(kname) + ' sieht sich Ihre Angaben an und meldet sich mit einem Angebot. Das kann ein paar Tage dauern.</span></div>';
      html += ansprechKarte(korg, 'Die Kanzlei meldet sich hier im Portal bei Ihnen.');
      html += '<section class="card pad stack" aria-labelledby="nh"><h2 class="h3" id="nh">Nachrichten mit der Kanzlei</h2>' + nachrichtenHtml(A.msgs, 'kaeufer') + antwortForm(a.id, true) + '</section>';
      return html;
    }
    html += '<div class="card pad"><div class="tl">' + schritte.map(function (x) { return '<div class="' + (x[1] === 1 ? 'd' : x[1] === 2 ? 'now' : '') + '"><span><b>' + x[0] + '</b>' + (x[1] === 2 ? '<small>' + (s === 'rueckfrage' ? 'Die Kanzlei hat eine Frage an Sie' : 'Voraussichtlich fertig bis ' + werktagePlus(a.updated_at, 5)) + '</small>' : '') + '</span></div>'; }).join('') + '</div></div>';
    html += ansprechKarte(korg, s === 'freigegeben' || s === 'abgeschlossen' ? 'Ihre Anlage V ist geprüft. Fragen dazu stellen Sie der Kanzlei direkt.' : 'Rückfragen zu Ihrer Anlage V klärt die Kanzlei direkt hier im Portal mit Ihnen.');
    if (s === 'rueckfrage' || s === 'in_pruefung' || A.msgs.length) {
      html += '<section class="card pad stack" aria-labelledby="nh"><h2 class="h3" id="nh">Nachrichten mit der Kanzlei</h2>' + nachrichtenHtml(A.msgs, 'kaeufer') + antwortForm(a.id, s === 'rueckfrage') + '</section>';
    }
    if ((s === 'freigegeben' || s === 'abgeschlossen') && A.pruefung && A.pruefung.ergebnis) html += ergebnisHtml(A.pruefung.ergebnis, true);
    if (s === 'freigegeben' || s === 'abgeschlossen') html += folgejahrHtml();
    if (s === 'rueckfrage') html += '<p class="small"><a class="link" href="#/akte/' + a.id + '/konto">Kontoauszug einlesen oder Zuordnung ändern</a></p>';
    return html;
  }
  function anlageVTabelle(r) {
    var E = r.zeilen.filter(function (l) { return l.art === 'E' && l.betrag; }), W = r.zeilen.filter(function (l) { return l.art === 'W' && l.betrag; });
    var nr = 0, row = function (l) { nr++; return '<tr class="rein" style="--d:' + (0.15 + nr * 0.07).toFixed(2) + 's"><td class="zl">' + esc(l.zeile) + '</td><td>' + esc(l.feld) + '</td><td class="r">' + nf0.format(l.betrag) + '</td></tr>'; };
    return '<div class="tw"><table><thead><tr><th>Zeile</th><th>Eintrag</th><th class="r">Euro</th></tr></thead><tbody>' + E.map(row).join('') +
      '<tr class="sum"><td class="zl">32</td><td>Summe der Einnahmen</td><td class="r">' + nf0.format(r.summen.einnahmen) + '</td></tr>' + W.map(row).join('') +
      '<tr class="sum"><td class="zl">83</td><td>Summe der Werbungskosten</td><td class="r">' + nf0.format(r.summen.werbungskosten) + '</td></tr>' +
      '<tr class="sum"><td class="zl">85</td><td>Überschuss</td><td class="r">' + nf0.format(r.summen.ueberschuss) + '</td></tr></tbody></table></div>';
  }
  function freibetragHtml(fb) {
    if (!fb || !fb.freibetrag) return '';
    return '<div class="hero"><span class="eyebrow">Ihr Netto-Plus ab ' + fb.jahr + '</span>' +
      (fb.steuerwirkungMonat ? '<div class="big num">+<span data-zahl="' + Math.round(fb.steuerwirkungMonat) + '">' + eur(fb.steuerwirkungMonat) + '</span><small>im Monat</small></div><p>Mit einem Freibetrag von <b style="color:#fff">' + eur(fb.freibetrag) + '</b> zahlen Sie voraussichtlich so viel weniger Lohnsteuer.</p>' : '<div class="big num">' + eur(fb.freibetrag) + '<small>Freibetrag</small></div><p>Tragen Sie Ihren Grenzsteuersatz ein, dann zeigen wir die monatliche Wirkung.</p>') +
      '<p class="small muted">Den Antrag auf Lohnsteuer-Ermäßigung stellen Sie in Mein ELSTER. Viele Finanzämter tragen den Freibetrag erst ein, wenn sie Ihre erste Steuererklärung mit der Wohnung bearbeitet haben. Rechnen Sie deshalb mit etwa zwölf Monaten nach dem Kauf. Mit Freibetrag ist jedes Jahr eine Steuererklärung Pflicht.</p>' + freibetragAnfrageHtml() + '</div>';
  }
  var FB_ANFRAGE = 'Bitte machen Sie mir ein Angebot für den Antrag auf Lohnsteuer-Ermäßigung (Freibetrag).';
  function freibetragAnfrageHtml() {
    var a = A.akte; if (!a || !a.kanzlei_id || (S.profil || {}).rolle !== 'kaeufer' || ['freigegeben', 'abgeschlossen'].indexOf(a.status) < 0) return '';
    var schon = (A.msgs || []).filter(function (m) { return m.von_rolle === 'kaeufer' && m.text === FB_ANFRAGE; })[0];
    return schon ? '<p class="small" style="color:#fff">Angebot für den Antrag angefragt am ' + dDE(schon.created_at) + '. Die Kanzlei meldet sich bei Ihnen.</p>' :
      '<div class="row"><button class="btn sec sm" type="button" data-act="fbAnfrage">Antrag von der Kanzlei stellen lassen</button></div><p class="small muted">Die Kanzlei übernimmt den Antrag gern für Sie. Beim Freibetrag zählt Ihre gesamte steuerliche Situation, deshalb fragt sie Sie dafür nach einigen weiteren Angaben, zum Beispiel zu Arbeitslohn, anderen Einkünften und Ehepartner. Danach bekommen Sie ein Angebot.</p>';
  }
  function ergebnisHtml(r, freigegeben) {
    var a = A.akte, sd = (A.daten && A.daten.stammdaten) || {};
    PDF_STAND = { r: r, frei: !!freigegeben };
    return '<section class="stack" aria-labelledby="erg"><h2 class="h2" id="erg">Ihre Anlage V ' + r.vz + '</h2>' +
      '<div class="sheet"><span class="stamp' + (freigegeben ? '' : ' draft') + '">' + (freigegeben ? 'Geprüft und freigegeben<br>' + esc(kanzleiName(a.kanzlei_id)) : 'Entwurf<br>nicht geprüft') + '</span>' +
      '<div class="stack-s" style="margin-bottom:12px"><b>' + esc([sd.vorname, sd.nachname].filter(Boolean).join(' ')) + '</b><span class="small muted">' + esc(a.objekt_bezeichnung) + (freigegeben && A.pruefung ? ', freigegeben am ' + dDE(A.pruefung.freigabe_am) : '') + '</span></div>' +
      anlageVTabelle(r) + '<p class="tiny" style="margin-top:12px">' + vordruckHinweis(r.vz) + ' Beträge in vollen Euro.</p></div>' +
      freibetragHtml(r.freibetrag) +
      '<div class="card pad stack noprint"><h3 class="h3">So geht es weiter</h3><ol class="small" style="margin:0;padding-left:20px;display:flex;flex-direction:column;gap:6px"><li>Speichern Sie die Anlage V als PDF.</li><li>Tragen Sie die Werte in Mein ELSTER in die Anlage V Ihrer Einkommensteuererklärung ein oder geben Sie das PDF Ihrem Steuerberater.</li></ol>' +
      '<div class="row"><button class="btn" type="button" data-act="pdf">PDF herunterladen</button><button class="btn ghost" type="button" data-act="drucken">Drucken</button></div></div></section>';
  }
  var PDF_STAND = null;
  /* Allgemeine Angaben der Anlage V, Zeilen 1 bis 12 */
  function allgemeineAngaben(D, akte, r) {
    var sd = D.stammdaten || {}, e = D.eingabe || {}, o = e.objekt || {}, er = e.erwerb || {}, c = D.fallcheck || {};
    var lage = adresseTeile(o.adresse || akte.objekt_bezeichnung), plzOrt = [o.plz, o.ort].filter(Boolean).join(' ');
    var zl = function (n) { return r && (r.zeilen || []).filter(function (l) { return l.zeile === n; })[0]; };
    var z33 = zl('33'), z13 = zl('13'), z20 = zl('20'), afa = '';
    if (z33 && z33.satz) afa = (z33.methode === 'degressiv' ? 'Degressiv' : 'Linear') + ', ' + nf2.format(Math.round(z33.satz * 10000) / 100).replace(/,00$/, '') + '%';
    else if (er.afaMethode) afa = er.afaMethode === 'degressiv' ? 'Degressiv, 5%' : 'Linear';
    var qm = function (v) { return v == null || v === '' ? '' : nf2.format(v).replace(/,00$/, '') + ' m²'; };
    var fewo = o.nutzung === 'fewo' || c.nutzung === 'fewo', ang = !!o.anAngehoerige || c.nutzung === 'ang';
    var degr = er.afaMethode === 'degressiv' || er.sonderAfA7b === 'ja';
    return [
      ['1', 'Name', sd.nachname || ''],
      ['2', 'Vorname', sd.vorname || ''],
      ['3', 'Steuernummer', sd.steuernummer || ''],
      ['3', 'Laufende Nummer der Anlage', String(o.lfdNr || 1)],
      ['4', 'Straße und Hausnummer', [lage.strasse, lage.we].filter(Boolean).join(', ')],
      ['5', 'Postleitzahl und Ort', plzOrt || lage.rest || ''],
      ['6', 'Aktenzeichen Grundsteuer', o.grundsteuerAz || ''],
      ['7', 'Kaufvertrag vom', er.kaufvertrag ? dDE(er.kaufvertrag) : ''],
      ['7', 'Eigentumsübergang am', er.uebergang ? dDE(er.uebergang) : ''],
      degr ? ['7', 'Bauantrag oder Baubeginn vom', (er.bauantrag || er.baubeginn) ? dDE(er.bauantrag || er.baubeginn) : ''] : null,
      ['10', 'Als Ferienwohnung genutzt', fewo ? 'Ja' : 'Nein'],
      ['10', 'Kurzfristig vermietet', o.kurzfristig || o.nutzung === 'kurzfristig' ? 'Ja' : 'Nein'],
      ['10', 'An Angehörige vermietet', ang ? 'Ja' : 'Nein'],
      ['11', 'Gesamtwohnfläche', qm(o.wohnflaeche)],
      ['12', 'Davon selbst genutzt oder unentgeltlich überlassen', qm(o.eigengenutztQm || 0)],
      ['12', 'Davon als Ferienwohnung genutzt', fewo ? qm(o.wohnflaeche) : '0 m²'],
      ['13', 'Anzahl der Wohnungen und Fläche', o.wohnflaeche ? '1, ' + qm(o.wohnflaeche) : ''],
      z13 && z13.betrag ? ['24', 'Nebenkosten gesondert vereinbart', z20 && z20.betrag ? 'Ja' : 'Nein, Inklusivmiete'] : null,
      ['33', 'Art und Satz der AfA', afa]
    ].filter(Boolean);
  }
  function pdfLaden() {
    if (!PDF_STAND || !window.OP_PDF) { toast('Das PDF ist gerade nicht verfügbar.', true); return; }
    var a = A.akte, sd = (A.daten && A.daten.stammdaten) || {}, r = PDF_STAND.r;
    var name = [sd.vorname, sd.nachname].filter(Boolean).join(' ') || a.kaeufer_name || '';
    var blob = OP_PDF.anlageV({
      r: r, vz: r.vz || a.vz, name: name, steuerId: sd.steuerId,
      anschrift: [sd.strasse, [sd.plz, sd.ort].filter(Boolean).join(' ')].filter(Boolean).join(', '),
      objekt: (function () { var o = get(A.daten, 'eingabe.objekt') || {}, t = adresseTeile(o.adresse || a.objekt_bezeichnung); return [[t.strasse, t.we].filter(Boolean).join(', '), [o.plz, o.ort].filter(Boolean).join(' ') || t.rest].filter(Boolean).join(', '); })(),
      lfdNr: get(A.daten, 'eingabe.objekt.lfdNr') || 1, nummer: a.nummer, kanzlei: kanzleiName(a.kanzlei_id),
      freigegeben: PDF_STAND.frei, freigabeAm: A.pruefung && A.pruefung.freigabe_am ? dDE(A.pruefung.freigabe_am) : '',
      kernVersion: (A.pruefung && A.pruefung.kern_version) || Kern.version,
      steuernummer: sd.steuernummer,
      partner: r.summen.personB && sd.partner ? [sd.partner.vorname, sd.partner.nachname].filter(Boolean).join(' ') : '',
      allgemein: allgemeineAngaben(A.daten, a, r).filter(function (z) { return z[2] && ['1', '2', '3', '4', '5'].indexOf(z[0]) < 0; }).map(function (z) {
        var kurz = { 'Davon selbst genutzt oder unentgeltlich überlassen': 'Selbst genutzt, unentgeltlich', 'Davon als Ferienwohnung genutzt': 'Davon Ferienwohnung', 'Als Ferienwohnung genutzt': 'Ferienwohnung', 'Bauantrag oder Baubeginn vom': 'Bauantrag, Baubeginn', 'Kurzfristig vermietet': 'Kurzfristig vermietet' }[z[1]];
        return [z[0], kurz || z[1], z[2]];
      })
    });
    var url = URL.createObjectURL(blob), l = document.createElement('a');
    l.href = url; l.download = ('Anlage-V-' + (r.vz || a.vz) + '-' + (sd.nachname || a.nummer || 'Wohnung')).replace(/[^\wäöüÄÖÜß.-]+/g, '-') + '.pdf';
    document.body.appendChild(l); l.click(); l.parentNode.removeChild(l);
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    if (PDF_STAND.frei && a.status === 'freigegeben' && S.profil.rolle === 'kaeufer') sb.rpc('kaeufer_abschliessen', { p_akte: a.id }).then(function () { });
  }
  function datenpaketHtml() {
    var r = rechne(A.daten, A.akte.vz, []);
    return '<div class="note ok"><span class="ic" aria-hidden="true">✓</span><span><b>Ihr Datenpaket ist bereit</b>Geben Sie das PDF und die Unterlagen Ihrem Steuerberater. Die Werte sind vorbereitet, aber von keiner Kanzlei geprüft.</span></div>' +
      (r ? ergebnisHtml(r, false) : '') + (fahrtenTabelle() ? '<section class="card pad stack">' + fahrtenTabelle() + '</section>' : '') +
      '<section class="card pad stack"><h2 class="h3">Ihre Unterlagen</h2>' + dokListe(A.docs, false) + '</section>' + folgejahrHtml();
  }
  function dokListe(docs, loeschen) {
    if (!docs.length) return '<p class="small muted">Noch keine Unterlagen.</p>';
    return '<ul class="docs">' + docs.map(function (d) {
      var t = (DOKTYPEN.filter(function (x) { return x.k === d.typ; })[0] || {}).t || d.typ;
      var ext = (d.dateiname.split('.').pop() || '').slice(0, 4).toUpperCase();
      return '<li><span class="ic" aria-hidden="true">' + esc(ext) + '</span><span style="flex:1;min-width:0"><b class="small">' + esc(t) + '</b><br><span class="tiny">' + esc(d.dateiname) + ', ' + (d.quelle === 'vertrieb' ? 'vom Vertrieb' : d.quelle === 'kanzlei' ? 'von der Kanzlei' : 'von Ihnen') + '</span></span>' +
        '<button class="btn ghost sm" type="button" data-act="dokOeffnen" data-pfad="' + esc(d.pfad) + '">Öffnen</button>' +
        (loeschen && d.quelle === 'kaeufer' && d.hochgeladen_von === S.session.user.id ? '<button class="btn ghost sm" type="button" data-act="dokLoeschen" data-id="' + d.id + '" data-pfad="' + esc(d.pfad) + '" aria-label="' + esc(d.dateiname) + ' löschen">Löschen</button>' : '') + '</li>';
    }).join('') + '</ul>';
  }

  /* Abschnitte */
  var FK = null;
  function fokusLeer(el) {
    if (el.matches('fieldset')) return !el.querySelector('[aria-pressed="true"]');
    return $$('[data-p]', el).some(function (inp) { return !inp.value; });
  }
  function fokusInit(k, nachAuswahl) {
    FK = null;
    if (k === 'unterlagen' || k === 'auftrag' || viewAbschnitt._alle) return;
    var box = $('#fAbs > .stack'); if (!box) return;
    var steps = Array.prototype.filter.call(box.children, function (el) { return el.matches('.field, .grid2, fieldset, .note'); });
    if (steps.length < 2) return;
    var start = steps.findIndex(fokusLeer); if (start < 0) start = nachAuswahl ? steps.length - 1 : 0;
    if (fokusInit._ziel) { var zi = steps.findIndex(function (el) { return el.querySelector('[data-p="' + fokusInit._ziel + '"]'); }); if (zi >= 0) start = zi; fokusInit._ziel = null; }
    FK = { k: k, steps: steps, i: start };
    box.classList.add('fokus');
    var segs = document.createElement('div'); segs.className = 'fsegs'; segs.setAttribute('role', 'group'); segs.setAttribute('aria-label', 'Fragen in diesem Schritt');
    segs.innerHTML = steps.map(function (el, j) {
      var lb = el.querySelector('legend, .legend, label'), t = lb ? lb.textContent.replace(/\(optional\)/g, '').replace(/\s+/g, ' ').trim() : 'Frage ' + (j + 1);
      return '<button type="button" class="fseg" data-act="fSprung" data-i="' + j + '" aria-label="' + esc('Frage ' + (j + 1) + ': ' + t) + '"><i></i><span class="fseg-tip">' + esc(t) + '</span></button>';
    }).join(''); box.parentNode.insertBefore(segs, box);
    var bar = $('.savebar .inner');
    if (bar && !$('#fWeiter')) {
      bar.insertAdjacentHTML('afterbegin', '<button class="btn sec" type="button" data-act="fZurueck" id="fZurueck">Zurück</button><button class="btn gold" type="button" data-act="fWeiter" id="fWeiter">Weiter</button>');
      var orig = $('[data-act="absWeiter"]'); if (orig) orig.classList.add('fk-aus');
      bar.insertAdjacentHTML('beforeend', '<button class="link small" type="button" data-act="fAlle">Alle Fragen auf einmal</button>');
    }
    fokusZeigen(!nachAuswahl);
  }
  function fokusZeigen(fokus) {
    if (!FK) return;
    FK.steps.forEach(function (el, j) { el.classList.toggle('fk-aus', j !== FK.i); });
    $$('.fsegs .fseg i').forEach(function (el, j) { el.className = j < FK.i ? 'd' : j === FK.i ? 'now' : ''; });
    var letzte = FK.i >= FK.steps.length - 1, w = $('#fWeiter'), z = $('#fZurueck');
    if (w) w.textContent = letzte ? 'Speichern und weiter' : 'Weiter';
    if (z) { z.disabled = false; z.title = FK.i === 0 ? 'Zum vorigen Schritt' : 'Zur vorigen Frage'; }
    var cur = FK.steps[FK.i]; cur.classList.remove('fk-rein'); void cur.offsetWidth; cur.classList.add('fk-rein');
    if (fokus) { var f = cur.querySelector('input,select,button'); if (f) f.focus({ preventScroll: true }); }
  }
  function fokusWeiter() {
    if (!FK) return;
    var cur = FK.steps[FK.i], ok = true;
    $$('[data-p]', cur).forEach(function (inp) { if (!pruefeFeld(inp, true).ok) ok = false; });
    if (cur.matches('fieldset') && fokusLeer(cur)) { toast('Bitte wählen Sie eine Antwort.', true); return; }
    if (cur.matches('[data-fahrten]') && fahrtenPruefen()) { toast(fahrtenPruefen(), true); return; }
    if (!ok) { var e = cur.querySelector('[aria-invalid="true"]'); if (e) e.focus(); return; }
    if (FK.i >= FK.steps.length - 1) { var orig = $('[data-act="absWeiter"]'); if (orig) orig.click(); return; }
    FK.i++; fokusZeigen(true); window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  var aktAbs = null;
  async function viewAbschnitt(id, k, ziel) {
    fokusInit._ziel = ziel === 'rnd' ? 'eingabe.erwerb.rndGutachten' : null;
    laden();
    try {
      if (!A.akte || A.akte.id !== id) await akteLaden(id);
      else { var d = await sb.from('dokument').select('*').eq('akte_id', id).order('created_at'); A.docs = d.data || []; }
      var a = A.akte;
      if (['in_erfassung', 'eingeladen', 'rueckfrage'].indexOf(a.status) < 0 && !(a.status === 'sonderfall' && k === 'unterlagen')) { location.replace('#/akte/' + id); return; }
      var i = ABS.findIndex(function (x) { return x.k === k; }); if (i < 0) { location.replace('#/akte/' + id); return; }
      aktAbs = k;
      var abs = ABS[i], body = '';
      if (k === 'fallcheck') body = fallcheckHtml();
      else if (k === 'unterlagen') body = unterlagenHtml();
      else if (k === 'auftrag') body = auftragHtml();
      else if (k === 'miete') body = mieteHtml();
      else if (k === 'hausgeld') body = kostenHtml();
      else body = '<div class="stack">' + (k === 'wohnung' ? wohnungVorbelegen() + '<div class="grid2">' + F.wohnung.slice(0, 4).map(function (f) { return feldHtml(f, A.daten, A.daten.vom_vertrieb); }).join('') + '</div>' + gruppiert(F.wohnung.slice(4).map(function (f) { return f.nurKauf && ohneKauf() ? Object.assign({}, f, { req: 0 }) : f; }).filter(function (f) { var fc = A.daten.fallcheck || {}, art = fc.art; return (!f.wenn || f.wenn(fc)) && (!f.neubau || art === 'neubau' || get(A.daten, 'eingabe.erwerb.sonderAfA7b') === 'ja'); })) :
        k === 'person' ? '<div class="grid2">' + F.person.slice(0, 2).map(function (f) { return feldHtml(f, A.daten); }).join('') + '</div>' + feldHtml(F.person[2], A.daten) + '<div class="grid2">' + F.person.slice(3, 5).map(function (f) { return feldHtml(f, A.daten); }).join('') + '</div>' + F.person.slice(5).map(function (f) { return feldHtml(f, A.daten); }).join('') + partnerHtml() + ((A.daten.fallcheck || {}).angestellt === 'nein' ? feldHtml(Object.assign({}, F.einkommen[9], { l: 'Ihr Grenzsteuersatz' }), A.daten) : einkommenHtml(A.daten)) :
          F[k].map(function (f) { return feldHtml(f, A.daten, A.daten.vom_vertrieb); }).join('')) + '</div>';
      var intro = {
        wohnung: ohneKauf() ? 'Tragen Sie ein, was Sie wissen. Beim Übergang zählt der Tag, ab dem die Wohnung Ihnen gehört. Angaben zum Kauf können Sie leer lassen, die Kanzlei fragt nach, was sie noch braucht.' : 'Die meisten Angaben stehen im Kaufvertrag.' + (a.vertrieb_id ? ' Was Ihr Vertrieb schon eingetragen hat, ist markiert. Bitte prüfen Sie es kurz.' : ' Unter jedem Feld steht, wo Sie die Zahl finden.'),
        miete: 'Laut Mietvertrag. Gerechnet wird ab dem Übergang der Wohnung.',
        finanzierung: 'Laut Darlehensvertrag. Tilgung spielt für die Steuer keine Rolle, nur die Zinsen.',
        hausgeld: 'Das Hausgeld steht im Wirtschaftsplan Ihrer Hausverwaltung. Danach fragen wir nach Kosten, die Sie selbst bezahlt haben.',
        person: 'Name und Anschrift braucht die Kanzlei für die Vergütungsvereinbarung und die Rechnung. Gehört die Wohnung Ihnen beiden, fragen wir auch nach Ihrem Ehepartner und den Anteilen. Steuer-ID und Steuernummer brauchen wir nicht, alles andere ist freiwillig.'
      }[k];
      var weiter = k === 'auftrag' ? '' : a.status === 'sonderfall' ? '<div class="savebar noprint"><div class="inner"><span class="small muted">Die Kanzlei sieht neue Unterlagen sofort.</span><span class="spacer"></span><a class="btn" href="#/akte/' + id + '">Zurück zur Übersicht</a></div></div>' : '<div class="savebar noprint"><div class="inner"><button class="btn" type="button" data-act="absWeiter" data-k="' + k + '">Speichern und weiter</button><span class="spacer"></span><span class="saved" id="saved" aria-live="polite"></span><a class="btn sec zur-uebersicht" href="#/akte/' + id + '">' + ico('stapel') + 'Zur Übersicht</a></div></div>';
      mount('<div class="wrap narrow stack">' +
        '<header class="objektkopf schritt"><div class="ok-bild" aria-hidden="true" style="background-image:linear-gradient(180deg,rgba(17,17,17,.12) 0%,rgba(17,17,17,.45) 50%,rgba(17,17,17,.93) 100%),url(\'' + bildVon(k) + '\')"></div><div class="ok-text stack-s"><span class="eyebrow abs-kopf">' + ico(k) + 'Schritt ' + (i + 1) + ' von 8</span><h1 class="title">' + abs.t + '</h1></div></header>' + (intro ? '<p class="lead">' + intro + '</p>' : '') +
        '<div id="errsum"></div><form class="stack" id="fAbs" novalidate onsubmit="return false">' + body + '</form>' + weiter + '</div>', abs.t);
      fokusInit(k);
    } catch (e) { fehler(e); }
  }
  // Felder mit gleicher Gruppe stehen zusammen auf einer Seite, damit der Schritt nicht zu viele Einzelfragen hat
  var GRUPPEN = { extra: 'Rücklage und Einrichtung im Kaufpreis', '7b': 'Sonderabschreibung für Neubauten', rnd: 'Gutachten zur Restnutzungsdauer', boden: 'Grundstück, für die Prüfung des Gebäudeanteils' };
  function gruppiert(felder) {
    var out = '', i = 0;
    while (i < felder.length) {
      var g = felder[i].g;
      if (!g) { out += feldHtml(felder[i], A.daten, A.daten.vom_vertrieb); i++; continue; }
      var teil = [];
      while (i < felder.length && felder[i].g === g) teil.push(felder[i++]);
      out += '<div class="grid2 gruppe"><p class="legend" style="grid-column:1/-1;margin:0">' + GRUPPEN[g] + ' <span class="muted" style="font-weight:400">(freiwillig)</span></p>' + teil.map(function (f) { return feldHtml(f, A.daten, A.daten.vom_vertrieb); }).join('') + (g === 'rnd' ? '<div style="grid-column:1/-1">' + rndUploadHtml() + '</div>' : '') + '</div>';
    }
    return out;
  }
  function rndUploadHtml() {
    var da = A.docs.filter(function (d) { return d.typ === 'rnd_gutachten'; });
    return '<div class="field rnd-upload"><label>Gutachten hochladen <span class="muted" style="font-weight:400">(falls vorhanden)</span></label>' +
      '<div class="row"><label class="btn sec sm">' + (da.length ? 'Weitere Datei' : 'Datei auswählen') + '<input type="file" class="sr" data-act="upload" data-typ="rnd_gutachten" accept="application/pdf,image/*"></label>' +
      '<span class="small muted" id="rndDok">' + (da.length ? 'Hochgeladen: ' + da.map(function (d) { return esc(d.dateiname); }).join(', ') : 'Noch keine Datei') + '</span></div>' +
      '<span class="tiny">' + (S.ocr ? 'Nach dem Hochladen lesen wir die Restnutzungsdauer aus, Sie bestätigen sie. ' : '') + 'Die Kanzlei prüft das Gutachten.</span></div>';
  }
  /* Texterkennung: Werte aus Unterlagen lesen, der Kunde bestätigt jeden Wert */
  var LESBAR = { kaufvertrag: 'Ihrem Kaufvertrag', kaufpreisaufteilung: 'der Kaufpreisaufteilung', mietvertrag: 'dem Mietvertrag', darlehensvertrag: 'dem Darlehensvertrag', notar_grundschuld: 'der Notarrechnung', wirtschaftsplan: 'dem Wirtschaftsplan', zinsbescheinigung: 'der Zinsbescheinigung', lohnsteuer: 'der Lohnsteuerbescheinigung', rnd_gutachten: 'dem Gutachten' };
  var OCR = null;
  function kurzName(n) { n = String(n || ''); return n.length > 28 ? n.slice(0, 18) + '…' + n.slice(-8) : n; }
  function ocrRahmen(inhalt) {
    var hg = $('#ocrHg');
    if (!hg) { hg = document.createElement('div'); hg.id = 'ocrHg'; hg.className = 'ocr-hg'; hg.innerHTML = '<div class="ocr-karte card pad stack" role="dialog" aria-modal="true" aria-labelledby="ocrTitel" tabindex="-1"></div>'; document.body.appendChild(hg); hg.addEventListener('click', function (e) { if (e.target === hg) ocrSchliessen(); }); }
    var k = hg.querySelector('.ocr-karte'); k.innerHTML = inhalt; k.focus();
  }
  function ocrSchliessen() { var hg = $('#ocrHg'); if (hg) hg.remove(); OCR = null; }
  function ocrWert(f, w) {
    w = String(w).trim();
    if (!f || f.t === 'text' || f.t === 'date' || f.t === 'select') return w;
    var n = parseFloat(w.replace(/\s/g, '').replace(/,(?=\d{1,2}$)/, '.').replace(/[^\d.\-]/g, ''));
    if (isNaN(n)) return null;
    if (f.t === 'pct') return Math.round(n * 100) / 10000;
    if (f.t === 'year') return Math.round(n);
    return n;
  }
  async function auslesen(id, typ, name) {
    OCR = { id: id, typ: typ, laeuft: true };
    ocrRahmen('<span class="eyebrow">Texterkennung</span><h2 class="h3" id="ocrTitel">Wir lesen ' + esc(kurzName(name)) + '</h2><p class="small muted">Das dauert meist 10 bis 30 Sekunden. Testbetrieb: Bitte vorerst nur Musterunterlagen verwenden.</p><div class="ocr-laden" aria-hidden="true"><i></i></div><div class="row"><span class="spacer"></span><button class="btn ghost sm" type="button" data-act="ocrZu">Abbrechen</button></div>');
    try {
      var r = await sb.functions.invoke('auslesen', { body: { dokument_id: id } });
      if (!OCR || OCR.id !== id) return;
      var d = r.data;
      if (r.error) { try { d = await r.error.context.json(); } catch (x) { d = null; } }
      if (!d || d.fehler || r.error) throw new Error((d && d.fehler) || 'Das Auslesen hat nicht geklappt.');
      OCR.erg = d; OCR.laeuft = false;
      var zeilen = (d.felder || []).map(function (x, i) {
        var f = feldDef(x.p) || { p: x.p, l: x.p, t: 'text' }, v = ocrWert(f, x.wert);
        if (v == null) return '';
        var alt = get(A.daten, x.p), gleich = alt != null && alt !== '' && JSON.stringify(alt) === JSON.stringify(v);
        var an = !gleich && (alt == null || alt === '');
        x._v = v;
        return '<label class="ocr-z' + (x.sicher ? '' : ' unsicher') + '"><input type="checkbox" data-i="' + i + '"' + (an ? ' checked' : '') + (gleich ? ' disabled' : '') + '><span class="ocr-t"><span class="ocr-k">' + esc(f.l) + '</span><b>' + esc(f.t === 'date' ? dDE(v) : anzeige(f, v) + (f.t === 'eur' ? ' €' : f.t === 'pct' ? '%' : f.suf ? ' ' + f.suf : '')) + '</b>' +
          (gleich ? '<span class="tiny">Stimmt mit Ihrer Angabe überein</span>' : alt != null && alt !== '' ? '<span class="tiny">Bisher: ' + esc(f.t === 'date' ? dDE(alt) : anzeige(f, alt)) + '</span>' : '') +
          (x.sicher ? '' : '<span class="tiny warn-t">Bitte genau prüfen, nicht eindeutig lesbar</span>') +
          '<q class="tiny">' + esc(x.fundstelle) + '</q><span class="tiny muted">Seite ' + (x.seite || 1) + '</span></span></label>';
      }).join('');
      var titel = 'Aus ' + (LESBAR[typ] || 'der Unterlage') + ' gelesen';
      ocrRahmen('<span class="eyebrow">Texterkennung</span><h2 class="h3" id="ocrTitel">' + titel + '</h2>' +
        (d.hinweis ? '<div class="note info"><span>' + esc(d.hinweis) + '</span></div>' : '') +
        (zeilen ? '<p class="small">Bitte vergleichen Sie jeden Wert mit dem Dokument. Übernommen wird nur, was Sie anhaken.</p><div class="ocr-liste">' + zeilen + '</div>' : '<p class="small">In diesem Dokument haben wir keine passenden Werte gefunden.</p>') +
        '<div class="row"><button class="btn ghost sm" type="button" data-act="ocrZu">' + (zeilen ? 'Verwerfen' : 'Schließen') + '</button><span class="spacer"></span>' + (zeilen ? '<button class="btn" type="button" data-act="ocrUebernehmen">Angehakte übernehmen</button>' : '') + '</div>');
    } catch (e) {
      if (!OCR || OCR.id !== id) return;
      ocrRahmen('<span class="eyebrow">Texterkennung</span><h2 class="h3" id="ocrTitel">Das hat nicht geklappt</h2><p class="small">' + esc(e.message || String(e)) + '</p><div class="row"><span class="spacer"></span><button class="btn sm" type="button" data-act="ocrZu">Schließen</button></div>');
    }
  }
  async function ocrUebernehmen() {
    if (!OCR || !OCR.erg) return;
    var n = 0;
    $$('#ocrHg input[type="checkbox"][data-i]').forEach(function (c) {
      if (!c.checked || c.disabled) return;
      var x = OCR.erg.felder[+c.dataset.i]; if (!x || x._v == null) return;
      set(A.daten, x.p, x._v); n++;
      if (x.p === 'eingabe.erwerb.restnutzungsdauer') set(A.daten, 'eingabe.erwerb.rndGutachten', 'ja');
    });
    if (!n) { ocrSchliessen(); return; }
    try {
      q(await sb.from('akte_daten').update({ eingabe: A.daten.eingabe }).eq('akte_id', A.akte.id));
      ocrSchliessen(); toast(n === 1 ? 'Ein Wert übernommen' : n + ' Werte übernommen');
      if (aktAbs && location.hash.indexOf('/' + aktAbs) > 0) viewAbschnitt(A.akte.id, aktAbs); else viewAkte(A.akte.id);
    } catch (e) { fehler(e); }
  }
  function fallcheckHtml() {
    var c = A.daten.fallcheck || {};
    var frage = function (key, label, opts, hilfe) { return '<fieldset class="stack-s" style="border:0;padding:0;margin:0"><legend class="legend">' + label + '</legend>' + (hilfe ? '<p class="small muted" style="margin:0 0 6px">' + hilfe + '</p>' : '') + '<div class="choice">' + opts.map(function (o) { return '<button type="button" data-act="fc" data-k="' + key + '" data-v="' + o[0] + '" aria-pressed="' + (c[key] === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div></fieldset>'; };
    var vollst = fcVollst(c), vz = A.akte.vz;
    var sf = sonderfall(c);
    return '<div class="stack">' + frage('nutzung', 'Wie vermieten Sie die Wohnung?', [['dauer', 'Dauerhaft an Fremde'], ['ang', 'An Angehörige'], ['fewo', 'Als Ferienwohnung'], ['kurz', 'Kurzfristig, tage- oder wochenweise']]) +
      frage('eigentum', 'Wem gehört die Wohnung laut Grundbuch?', [['allein', 'Mir allein'], ['ehe', 'Mir und meinem Ehepartner'], ['andere', 'Mehreren Personen oder einer GbR']], 'Eingetragene Lebenspartner zählen wie Ehepartner. Unverheiratete Paare wählen die dritte Antwort.') +
      frage('erwerb', 'Wie haben Sie die Wohnung bekommen?', [['kauf', 'Gekauft'], ['erbe', 'Geerbt'], ['schenkung', 'Geschenkt oder in der Familie übertragen'], ['bau', 'Selbst gebaut']], 'Ein Neubau vom Bauträger zählt als Kauf.') +
      frage('verkauft', 'Haben Sie die Wohnung ' + vz + ' wieder verkauft?', [['nein', 'Nein'], ['ja', 'Ja']], 'Entscheidend ist, ob sie noch im Jahr ' + vz + ' auf den neuen Eigentümer übergegangen ist.') +
      frage('raeume', 'Vermieten Sie die ganze Wohnung zum Wohnen?', [['ganz', 'Ja, die ganze Wohnung'], ['teil', 'Nein, einen Teil nutze ich selbst'], ['gewerbe', 'Nein, als Büro, Praxis oder Laden']]) +
      frage('guenstig', 'Vermieten Sie deutlich günstiger als ortsüblich?', [['nein', 'Nein'], ['ja', 'Ja, um mehr als ein Drittel'], ['unklar', 'Weiß ich nicht']], 'Vergleichen Sie die Miete mit Nebenkosten mit ähnlichen Wohnungen in der Gegend, zum Beispiel im Mietspiegel.') +
      frage('wohnungen', 'Wie viele Wohnungen vermieten Sie insgesamt?', [['1', 'Eine'], ['2-3', 'Zwei oder drei'], ['4+', 'Vier oder mehr']]) +
      frage('art', 'Was für ein Objekt ist es?', [['neubau', 'Neubau'], ['bestand', 'Bestand'], ['denkmal', 'Denkmal oder Sanierungsgebiet']]) +
      frage('angestellt', 'Sind Sie angestellt?', [['ja', 'Ja'], ['nein', 'Nein, selbstständig oder anderes']]) +
      (vollst ? (sf ? '<div class="note warn"><span class="ic" aria-hidden="true">!</span><span><b>Ihr Fall braucht eine individuelle Prüfung</b>Der Grund: ' + sfGruende(c, vz).join(', ') + '. Sie können trotzdem alles eintragen. Die Kanzlei meldet sich dann mit einem eigenen Angebot statt des Festpreises.</span></div>' :
        '<div class="note ok"><span class="ic" aria-hidden="true">✓</span><span><b>Standardfall</b>Ihre Anlage V gibt es zum Festpreis. ' + (c.angestellt === 'ja' ? 'Weil Sie angestellt sind, rechnen wir zusätzlich aus, welchen Freibetrag Sie beim Finanzamt eintragen lassen können. Dann zahlen Sie schon im laufenden Jahr weniger Lohnsteuer.' : 'Statt eines Freibetrags passt bei Ihnen eine Anpassung der Vorauszahlungen, das klärt die Kanzlei.') + '</span></div>') : '') + '</div>';
  }
  var FC_FRAGEN = ['nutzung', 'eigentum', 'erwerb', 'verkauft', 'raeume', 'guenstig', 'wohnungen', 'art', 'angestellt'];
  function fcVollst(c) { return FC_FRAGEN.every(function (k) { return !!(c || {})[k]; }); }
  function sfGruende(c, vz) {
    return [[c.nutzung === 'ang', 'Vermietung an Angehörige'], [c.nutzung === 'fewo', 'Ferienwohnung'], [c.nutzung === 'kurz', 'kurzfristige Vermietung'],
      [c.eigentum === 'andere', 'mehrere Eigentümer'], [c.erwerb === 'erbe', 'Erbschaft'], [c.erwerb === 'schenkung', 'Schenkung oder Übertragung'], [c.erwerb === 'bau', 'selbst gebaut'],
      [c.verkauft === 'ja', 'Verkauf' + (vz ? ' ' + vz : '')], [c.raeume === 'teil', 'teilweise selbst genutzt'], [c.raeume === 'gewerbe', 'gewerbliche Nutzung'], [c.guenstig === 'ja', 'Miete deutlich unter dem ortsüblichen Niveau'],
      [c.wohnungen === '4+', 'vier oder mehr Wohnungen'], [c.art === 'denkmal', 'Denkmal oder Sanierungsgebiet']].filter(function (x) { return x[0]; }).map(function (x) { return x[1]; });
  }
  function sonderfall(c) { return sfGruende(c || {}).length > 0; }

  /* 3D-Luftbild der Wohnung (Google Maps, lädt erst nach Einwilligung) */
  var MAPS = null;
  function mapsLaden() {
    if (MAPS) return MAPS;
    MAPS = new Promise(function (ok, nein) {
      window.__opMaps = function () { ok(window.google.maps); };
      var s = document.createElement('script');
      s.src = 'https://maps.googleapis.com/maps/api/js?key=' + encodeURIComponent(C.googleMapsKey) + '&loading=async&libraries=maps3d,geocoding,elevation&language=de&region=DE&callback=__opMaps';
      s.async = true;
      s.onerror = function () { MAPS = null; nein(new Error('Karten konnten nicht geladen werden')); };
      document.head.appendChild(s);
    });
    return MAPS;
  }
  // PLZ und Ort der Wohnung aus der Geokodierung vorschlagen, ELSTER braucht sie getrennt
  function wohnungVorbelegen() {
    var adr = get(A.daten || {}, 'eingabe.objekt.adresse'), gc = adr ? geoCache(String(adr)) : null;
    if (gc) {
      if (!get(A.daten, 'eingabe.objekt.plz') && /^\d{5}$/.test(gc.plz || '')) set(A.daten, 'eingabe.objekt.plz', gc.plz);
      if (!get(A.daten, 'eingabe.objekt.ort') && gc.ort) set(A.daten, 'eingabe.objekt.ort', gc.ort);
    }
    return '';
  }
  function adresseTeile(adr) {
    adr = String(adr || '').trim();
    var we = (adr.match(/(WE|Whg\.?|Wohnung|App\.?|Apartment|Einheit)\s*[\w\/.-]+/i) || [''])[0];
    var ohne = adr.replace(/[,;]?\s*(WE|Whg\.?|Wohnung|App\.?|Apartment|Einheit)\s*[\w\/.-]+/i, '').trim();
    var t = ohne.split(','), strasse = t.shift().trim(), rest = t.join(',').replace(/,?\s*(Deutschland|Germany)\s*$/i, '').trim();
    return { strasse: strasse || adr, rest: rest, we: we };
  }
  function adresseKopf(adr) {
    var a = adresseTeile(adr), unter = [a.rest, a.we].filter(Boolean).join(', ');
    return '<h1 class="title" id="okTitel">' + esc(a.strasse) + '</h1><p class="ok-adr" id="okAdr"' + (unter ? '' : ' hidden') + '>' + esc(unter) + '</p>';
  }
  // Ort aus der Geokodierung in den Kopf übernehmen, fehlende Hausnummer melden
  function kopfAdresse(geo) {
    var el = $('#okAdr'); if (!el || !geo) return;
    var a = adresseTeile(get(A.daten || {}, 'eingabe.objekt.adresse') || (A.akte && A.akte.objekt_bezeichnung));
    var ort = [geo.plz, geo.ort].filter(Boolean).join(' ');
    var unter = [ort || a.rest, a.we].filter(Boolean).join(', ');
    if (unter) { el.textContent = unter; el.hidden = false; }
    if (geo.str && geo.nr && !/\d/.test(a.strasse)) { var t = $('#okTitel'); if (t) t.textContent = geo.str + ' ' + geo.nr; }
    var h = $('#okHinweis');
    if (h && !geo.nr && A.akte && ['eingeladen', 'in_erfassung', 'rueckfrage'].indexOf(A.akte.status) >= 0) h.innerHTML = '<a class="chip c-warn" href="#/akte/' + A.akte.id + '/wohnung">Hausnummer ergänzen</a>';
  }
  async function geoHolen(adr) {
    var geo = geoCache(adr);
    if (geo) return geo;
    var g = await mapsLaden();
    var gl = await g.importLibrary('geocoding');
    var r = await new gl.Geocoder().geocode({ address: adr, region: 'de' });
    if (!r.results || !r.results.length) throw new Error('Adresse nicht gefunden');
    var e0 = r.results[0], loc = e0.geometry.location, k = {};
    (e0.address_components || []).forEach(function (c) { (c.types || []).forEach(function (t) { if (!k[t]) k[t] = c.long_name; }); });
    geo = { lat: loc.lat(), lng: loc.lng(), alt: 0, plz: k.postal_code || '', ort: k.locality || k.postal_town || '', str: k.route || '', nr: k.street_number || '', genau: e0.geometry.location_type === 'ROOFTOP' || !!k.street_number };
    try { var el = await g.importLibrary('elevation'); var er = await new el.ElevationService().getElevationForLocations({ locations: [loc] }); if (er.results && er.results[0]) geo.alt = er.results[0].elevation; } catch (x) { }
    return geoCache(adr, geo);
  }
  function peilung(a, b) {
    var r = Math.PI / 180, f1 = a.lat * r, f2 = b.lat * r, dl = (b.lng - a.lng) * r;
    var y = Math.sin(dl) * Math.cos(f2), x = Math.cos(f1) * Math.sin(f2) - Math.sin(f1) * Math.cos(f2) * Math.cos(dl);
    return (Math.atan2(y, x) / r + 360) % 360;
  }
  // Echte Fassade aus Google Street View als Kopfbild, nur mit Hausnummer und nach Einwilligung
  async function fassadeStarten(geo) {
    var kopf = $('.objektkopf:not(.schritt):not(.klein)'); if (!kopf || !geo || !geo.nr || kopf.querySelector('.ok-sv')) return;
    try {
      var g = await mapsLaden(), sv = await g.importLibrary('streetView');
      var ziel = { lat: geo.lat, lng: geo.lng };
      var res = await new sv.StreetViewService().getPanorama({ location: ziel, radius: 60, source: sv.StreetViewSource ? sv.StreetViewSource.OUTDOOR : 'outdoor', preference: sv.StreetViewPreference ? sv.StreetViewPreference.NEAREST : 'nearest' });
      var d = res && res.data; if (!d || !d.location || !d.location.pano) return;
      var von = { lat: d.location.latLng.lat(), lng: d.location.latLng.lng() };
      kopf = $('.objektkopf:not(.schritt):not(.klein)'); if (!kopf || kopf.querySelector('.ok-sv')) return;
      var box = document.createElement('div'); box.className = 'ok-sv'; box.setAttribute('aria-hidden', 'true');
      kopf.insertBefore(box, kopf.firstChild);
      new sv.StreetViewPanorama(box, { pano: d.location.pano, pov: { heading: peilung(von, ziel), pitch: 12 }, zoom: 0.6, disableDefaultUI: true, clickToGo: false, scrollwheel: false, linksControl: false, panControl: false, zoomControl: false, addressControl: false, fullscreenControl: false, motionTracking: false, motionTrackingControl: false, showRoadLabels: false, keyboardShortcuts: false, disableDoubleClickZoom: true });
      setTimeout(function () { kopf.classList.add('mit-fassade'); }, 900);
    } catch (e) { console.warn(e); }
  }
  function luftbildErlaubt() { try { return localStorage.getItem('op_luftbild') === '1'; } catch (e) { return false; } }
  function luftbildSetzen(ja) { try { if (ja) localStorage.setItem('op_luftbild', '1'); else localStorage.removeItem('op_luftbild'); } catch (e) { } }
  function luftbildAdresse() {
    var a = get(A.daten || {}, 'eingabe.objekt.adresse') || (A.akte && A.akte.objekt_bezeichnung) || '';
    a = String(a).replace(/\s+/g, ' ');
    return String(a).replace(/[,;]?\s*(WE|Whg\.?|Wohnung|App\.?|Apartment|Einheit)\s*[\w\/.-]+.*$/i, '').trim();
  }
  function luftbildHtml() {
    var adr = luftbildAdresse();
    if (!C.googleMapsKey || !adr) return '';
    return '<figure class="luftbild" id="luftbild" data-adresse="' + esc(adr) + '">' + (luftbildErlaubt() ? '<div class="lb-frage"><span>Luftbild wird geladen …</span></div>' :
      '<div class="lb-frage"><b>Ihre Wohnung von oben</b><span>Für das 3D-Luftbild und das Foto der Fassade lädt Ihr Browser Karten und Bilder von Google und überträgt dabei die Adresse der Wohnung an Google.</span><button class="btn sm" type="button" data-act="luftbild">3D-Luftbild anzeigen</button></div>') + '</figure>';
  }
  function geoCache(adr, wert) {
    var k = 'op_geo2_' + adr.toLowerCase();
    try { if (wert) { localStorage.setItem(k, JSON.stringify(wert)); return wert; } return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return wert || null; }
  }
  async function luftbildStarten() {
    var fig = $('#luftbild'); if (!fig) return;
    var adr = fig.dataset.adresse;
    try {
      var g = await mapsLaden();
      var geo = await geoHolen(adr);
      kopfAdresse(geo); fassadeStarten(geo);
      var m3 = await g.importLibrary('maps3d');
      if (!$('#luftbild')) return;
      var center = { lat: geo.lat, lng: geo.lng, altitude: geo.alt + 12 };
      var map = new m3.Map3DElement({ center: center, range: 280, tilt: 62, heading: 25, mode: m3.MapMode ? m3.MapMode.HYBRID : 'HYBRID', defaultUIHidden: true, gestureHandling: 'COOPERATIVE' });
      fig.innerHTML = ''; fig.appendChild(map);
      if (m3.Marker3DElement) { try { map.append(new m3.Marker3DElement({ position: { lat: geo.lat, lng: geo.lng, altitude: 40 }, altitudeMode: 'RELATIVE_TO_GROUND', extruded: true })); } catch (x) { } }
      setTimeout(function () { try { map.flyCameraAround({ camera: { center: center, range: 280, tilt: 62, heading: 25 }, durationMillis: 45000, repeatCount: Infinity }); } catch (x) { } }, 2500);
    } catch (e) {
      console.warn(e);
      var f2 = $('#luftbild'); if (f2) f2.innerHTML = '<div class="lb-frage"><span>Das Luftbild ist für diese Adresse gerade nicht verfügbar.</span></div>';
    }
  }

  function partnerHtml() {
    if ((A.daten.fallcheck || {}).eigentum !== 'ehe') return '';
    var f = function (x) { return feldHtml(x, A.daten); };
    return '<div class="grid2 gruppe"><p class="legend" style="grid-column:1/-1;margin:0">Ihr Ehepartner als Miteigentümer</p>' + F.partner.slice(0, 2).map(f).join('') + '</div>' + f(F.partner[2]);
  }
  function einkommenHtml(D) {
    var E = F.einkommen, f = function (x) { return feldHtml(x, D); };
    return '<div class="note info"><span><b>Genau statt geschätzt</b>Mit den Werten aus Ihrer Lohnsteuerbescheinigung rechnen wir Ihre Steuerersparnis exakt, mit Solidaritätszuschlag und Kirchensteuer. Alles freiwillig.</span></div>' +
      f(E[0]) + '<div class="grid2">' + f(E[1]) + f(E[2]) + '</div><div class="grid2">' + f(E[3]) + f(E[4]) + '</div><div class="grid2">' + f(E[5]) + f(E[6]) + '</div>' +
      '<div class="grid2">' + f(E[7]) + f(E[8]) + '</div>' + f(E[9]);
  }

  /* Vorabrechnung für Vertriebe: exakt rechnen statt Circa-Werte, nichts wird gespeichert */
  var VRF = [
    { p: 'eingabe.erwerb.kaufpreis', l: 'Kaufpreis', t: 'eur' },
    { p: 'eingabe.erwerb.nebenkosten', l: 'Kaufnebenkosten', t: 'eur', h: 'Grunderwerbsteuer, Notar, Grundbuch, Makler.' },
    { p: 'eingabe.erwerb.gebaeudeanteil', l: 'Gebäudeanteil laut Kaufvertrag', t: 'pct', h: 'Leer lassen, wenn noch offen. Dann schätzen wir ihn aus dem Bodenrichtwert.' },
    { p: 'eingabe.erwerb.bodenrichtwert', l: 'Bodenrichtwert', t: 'num', suf: '€/m²', h: 'Aus BORIS, dem Bodenrichtwert-Portal Ihres Bundeslands.' },
    { p: 'eingabe.erwerb.grundstueckQm', l: 'Grundstücksfläche gesamt', t: 'num', suf: 'm²' },
    { p: 'eingabe.erwerb.meaZaehler', l: 'Miteigentumsanteil', t: 'num', suf: '/10.000', h: 'Aus der Teilungserklärung, zum Beispiel 312 für 312/10.000.' },
    { p: 'eingabe.objekt.wohnflaeche', l: 'Wohnfläche', t: 'num', suf: 'm²' },
    { p: 'eingabe.erwerb.fertigJahr', l: 'Baujahr oder Fertigstellung', t: 'year' },
    { p: 'eingabe.erwerb.uebergang', l: 'Übergang von Nutzen und Lasten', t: 'date' },
    { p: 'eingabe.erwerb.afaMethode', l: 'Abschreibung', t: 'select', opts: [['linear', 'Linear'], ['degressiv', 'Degressiv 5% (Neubau)']] },
    { p: 'eingabe.erwerb.baubeginn', l: 'Baubeginn (für degressiv)', t: 'date' },
    { p: 'eingabe.erwerb.kaufvertrag', l: 'Datum Kaufvertrag (für degressiv)', t: 'date' },
    { p: 'eingabe.miete.kaltMonat', l: 'Kaltmiete pro Monat', t: 'eur' },
    { p: 'eingabe.miete.umlagenMonat', l: 'Nebenkosten-Vorauszahlung pro Monat', t: 'eur' },
    { p: 'eingabe.finanzierung.darlehen.0.betrag', l: 'Darlehen', t: 'eur' },
    { p: 'eingabe.finanzierung.darlehen.0.zins', l: 'Sollzins', t: 'pct' },
    { p: 'eingabe.finanzierung.darlehen.0.tilgung', l: 'Anfängliche Tilgung', t: 'pct' },
    { p: 'eingabe.hausgeld.monat', l: 'Hausgeld pro Monat', t: 'eur' },
    { p: 'eingabe.hausgeld.umlagefaehigMonat', l: 'davon umlagefähig', t: 'eur' },
    { p: 'eingabe.hausgeld.ruecklageMonat', l: 'davon Erhaltungsrücklage', t: 'eur' },
    { p: 'eingabe.personen.einkommen.brutto', l: 'Bruttojahresgehalt des Käufers', t: 'eur' },
    { p: 'eingabe.personen.einkommen.svGesamt', l: 'Sozialversicherung im Jahr, Arbeitnehmeranteil gesamt', t: 'eur', h: 'Von der Gehaltsabrechnung. Leer lassen, dann rechnen wir mit rund 20% vom Brutto.' },
    { p: 'eingabe.personen.einkommen.kirche', l: 'Kirchensteuer', t: 'select', opts: [['0', 'Nein'], ['0.09', 'Ja, 9%'], ['0.08', 'Ja, 8%']] },
    { p: 'eingabe.personen.einkommen.zusammen', l: 'Veranlagung', t: 'select', opts: [['', 'Einzeln'], ['1', 'Zusammen']] },
    { p: 'eingabe.personen.einkommen.partner.brutto', l: 'Bruttojahresgehalt Partner', t: 'eur' },
    { p: 'eingabe.erwerb.restnutzungsdauer', l: 'Restnutzungsdauer laut Gutachten', t: 'num', suf: 'Jahre', h: 'Nur bei Bestandsgebäuden. Tragen Sie den Wert aus einem Gutachten oder einer Ersteinschätzung ein, dann zeigen wir den Unterschied zur gesetzlichen Abschreibung.' }
  ];
  var VR = null;
  function vrNeu() {
    var j = new Date().getFullYear();
    return { eingabe: { vz: j + 1, objekt: { nutzung: 'dauer' }, erwerb: { uebergang: (j + 1) + '-01-01', afaMethode: 'linear', fertigJahr: j + 1 }, miete: {}, finanzierung: { darlehen: [{ tilgung: 0.02 }] }, hausgeld: {}, personen: { anteilA: 1, einkommen: { kirche: '0' } } } };
  }
  function vrRechnen() {
    var ein = clone(VR.eingabe), e = ein.erwerb || {};
    var ueJ = parseInt(String(e.uebergang || '').slice(0, 4), 10) || new Date().getFullYear() + 1;
    var ek = ein.personen.einkommen || {};
    if (num(ek.brutto) && ek.svGesamt == null) ek.svGesamt = Math.min(num(ek.brutto), 101400) * 0.2;
    if (ek.partner && num(ek.partner.brutto) && ek.partner.svGesamt == null) ek.partner.svGesamt = Math.min(num(ek.partner.brutto), 101400) * 0.2;
    if (!e.kaufvertrag) e.kaufvertrag = e.uebergang;
    ein.vz = ueJ + 1; ein.kanzlei = { quittiert: [] }; ein._ohneFreibetrag = true;
    var ohneRnd = clone(ein);
    var r = Kern.berechne(ein);
    var dl = (ein.finanzierung.darlehen || [])[0] || {};
    var rate = num(dl.betrag) * (num(dl.zins) + num(dl.tilgung)) / 12;
    var steuer = null;
    if (num(ek.brutto)) { var o = Kern.steuer.ausEinkommen(ek, 0), m = Kern.steuer.ausEinkommen(ek, r.summen.ueberschuss); steuer = { ohne: o, mit: m, ersparnis: r2(o.summe - m.summe) }; }
    // Wirkung eines Gutachtens zur Restnutzungsdauer: einmal mit, einmal ohne rechnen
    var rnd = null;
    if (num(e.restnutzungsdauer) > 0) {
      delete ohneRnd.erwerb.restnutzungsdauer;
      var r0 = Kern.berechne(ohneRnd), afaMit = r.betrag('33'), afaOhne = r0.betrag('33');
      rnd = { jahre: num(e.restnutzungsdauer), afaMit: afaMit, afaOhne: afaOhne, genutzt: !!(r.afa && r.afa.rnd) };
      if (steuer) { var m0 = Kern.steuer.ausEinkommen(ek, r0.summen.ueberschuss); rnd.mehrMonat = r2((m0.summe - steuer.mit.summe) / 12); }
    }
    var mieteMonat = num(ein.miete.kaltMonat) + num(ein.miete.umlagenMonat);
    var vorSteuer = mieteMonat - num(ein.hausgeld.monat) - rate;
    return { r: r, jahr: ueJ + 1, rate: rate, steuer: steuer, vorSteuer: vorSteuer, nachSteuer: steuer ? vorSteuer + steuer.ersparnis / 12 : null, rnd: rnd, alter: e.fertigJahr ? ueJ - num(e.fertigJahr) : null };
  }
  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
  function r2(x) { return Math.round(x * 100) / 100; }
  function vrErgebnisHtml() {
    var x; try { x = vrRechnen(); } catch (err) { return '<p class="small muted">Für die Rechnung fehlen noch Angaben.</p>'; }
    var r = x.r, s = x.steuer;
    if (!num(get(VR, 'eingabe.erwerb.kaufpreis'))) return '<p class="small muted">Tragen Sie mindestens Kaufpreis, Miete und Finanzierung ein. Das Ergebnis erscheint dann hier.</p>';
    var wichtig = r.hinweise.filter(function (h) { return (h.ampel === 'gelb' || h.ampel === 'rot') && !/^P03|^K|^P06|^P05|^P15|^P10[bdf]/.test(h.id); });
    var rx = x.rnd, rndHtml = '';
    if (rx && rx.genutzt) rndHtml = '<div class="note ok"><span><b>Mit Gutachten zur Restnutzungsdauer' + (rx.mehrMonat != null ? ': ' + eur(rx.mehrMonat) + ' mehr im Monat' : '') + '</b>Bei ' + rx.jahre + ' Jahren Restnutzungsdauer steigt die Abschreibung von ' + eur(rx.afaOhne) + ' auf ' + eur(rx.afaMit) + ' im Jahr. Das Gutachten muss die Kanzlei später prüfen und anerkennen.</span></div>';
    else if (rx) rndHtml = '<div class="note info"><span><b>Gutachten ohne Vorteil</b>Bei ' + rx.jahre + ' Jahren Restnutzungsdauer liegt die Abschreibung nicht über dem gesetzlichen Satz. Gerechnet wird mit dem gesetzlichen Satz.</span></div>';
    else if (x.alter != null && x.alter >= 25) rndHtml = '<div class="note info"><span><b>Gutachten zur Restnutzungsdauer prüfen</b>Das Gebäude ist beim Kauf ' + x.alter + ' Jahre alt. Ein Gutachten kann eine kürzere Restnutzungsdauer belegen und die Abschreibung deutlich erhöhen. Tragen Sie unten einen Wert ein, dann sehen Sie den Unterschied.</span></div>';
    return '<div class="kpis">' +
      '<div class="card kpi dark"><strong class="num">' + (s ? eur(s.ersparnis / 12) : '?') + '</strong><span>Steuerersparnis im Monat, ' + x.jahr + '</span></div>' +
      '<div class="card kpi"><strong class="num">' + eur(x.vorSteuer) + '</strong><span>Monatlich vor Steuern</span></div>' +
      '<div class="card kpi"><strong class="num">' + (x.nachSteuer != null ? eur(x.nachSteuer) : '?') + '</strong><span>Monatlich nach Steuern</span></div></div>' +
      '<div class="card pad stack"><h3 class="h3">So kommt das Ergebnis zustande</h3><div class="tw"><table><tbody>' +
      [['Mieteinnahmen im Jahr', r.summen.einnahmen], ['Werbungskosten im Jahr', -r.summen.werbungskosten], ['davon Abschreibung', -(r.betrag('35') + r.betrag('45'))], ['davon Schuldzinsen', -r.betrag('48')], ['Ergebnis Vermietung', r.summen.ueberschuss]].map(function (z) { return '<tr><td>' + z[0] + '</td><td class="r num">' + eur(z[1]) + '</td></tr>'; }).join('') +
      (s ? '<tr><td>Steuer ohne Wohnung</td><td class="r num">' + eur(s.ohne.summe) + '</td></tr><tr><td>Steuer mit Wohnung</td><td class="r num">' + eur(s.mit.summe) + '</td></tr><tr class="sum"><td>Ersparnis im Jahr</td><td class="r num">' + eur(s.ersparnis) + '</td></tr>' : '') +
      '<tr><td>Darlehensrate im Monat</td><td class="r num">' + eur(x.rate) + '</td></tr></tbody></table></div>' +
      rndHtml + '<p class="tiny">Erstes volles Jahr ' + x.jahr + '. Einkommensteuer nach Tarif 2026 mit Solidaritätszuschlag' + (num(get(VR, 'eingabe.personen.einkommen.kirche')) ? ' und Kirchensteuer' : '') + '. Ohne weitere Einkünfte, Kinder und Sonderausgaben. Vorabrechnung, keine Steuerberatung.</p></div>' +
      (wichtig.length ? '<div class="stack-s">' + wichtig.map(function (h) { return '<div class="note ' + (h.ampel === 'rot' ? 'bad' : 'warn') + '"><span><b>' + esc(h.titel) + '</b>' + esc(h.text) + '</span></div>'; }).join('') + '</div>' : '');
  }
  function viewVorabrechnung() {
    if (!VR) VR = vrNeu();
    var D = VR, f = function (x) { return feldHtml(x, D, null, 'vr' + x.p.replace(/\W/g, '_')); }, V = VRF;
    var grp = function (t, felder) { return '<section class="card pad stack"><h2 class="h3">' + t + '</h2><div class="grid2">' + felder.map(f).join('') + '</div></section>'; };
    mount('<div class="wrap stack">' + kopfBild('finanzierung', '<span class="eyebrow">Vorabrechnung</span><h1 class="title">Was bringt die Wohnung wirklich?</h1>', 'klein') +
      '<p class="lead">Rechnen Sie mit den echten Zahlen Ihres Kunden statt mit einem pauschalen Steuersatz. Nichts wird gespeichert.</p>' +
      '<div class="split"><form class="stack" id="fVR" novalidate onsubmit="return false">' +
      grp('Kauf', [V[0], V[1], V[6], V[7], V[8], V[9]]) + grp('Gebäudeanteil', [V[2], V[3], V[4], V[5]]) + grp('Neubau, nur für degressive AfA', [V[10], V[11]]) +
      grp('Miete und Hausgeld', [V[12], V[13], V[17], V[18], V[19]]) + grp('Finanzierung', [V[14], V[15], V[16]]) + grp('Einkommen des Käufers', [V[20], V[21], V[22], V[23], V[24]]) + grp('Gutachten zur Restnutzungsdauer, falls Bestand', [V[25]]) +
      '<div class="row"><button class="btn sec" type="button" data-act="vrNeu">Neu beginnen</button><button class="btn ghost" type="button" data-act="drucken">Drucken oder als PDF</button></div></form>' +
      '<div class="stack vr-ergebnis" id="vrErg">' + vrErgebnisHtml() + '</div></div>' +
      '<a class="vr-kurz" id="vrKurz" href="#vrErg">' + vrKurzHtml() + '</a></div>', 'Vorabrechnung');
  }
  function vrKurzHtml() {
    var x; try { x = vrRechnen(); } catch (err) { return '<span>Ergebnis</span><b>noch offen</b>'; }
    if (!num(get(VR, 'eingabe.erwerb.kaufpreis'))) return '<span>Ergebnis</span><b>noch offen</b>';
    return '<span>Ersparnis ' + (x.steuer ? eur(x.steuer.ersparnis / 12) : '?') + ' im Monat</span><b>' + (x.nachSteuer != null ? eur(x.nachSteuer) : eur(x.vorSteuer)) + ' nach Steuern</b>';
  }
  var vrAktualisieren = debounce(function () { var b = $('#vrErg'); if (b) b.innerHTML = vrErgebnisHtml(); var k = $('#vrKurz'); if (k) k.innerHTML = vrKurzHtml(); }, 250);

  /* Miete mit Mieterwechsel oder Leerstand */
  function mieteHtml() {
    var D = A.daten, w = get(D, 'eingabe.miete.wechsel');
    var frage = '<fieldset class="stack-s" style="border:0;padding:0;margin:0"><legend class="legend">War die Wohnung im Steuerjahr durchgehend an denselben Mieter vermietet?</legend><div class="choice">' +
      '<button type="button" data-act="mw" data-v="nein" aria-pressed="' + (w === false) + '">Ja, durchgehend</button><button type="button" data-act="mw" data-v="ja" aria-pressed="' + (w === true) + '">Nein, Mieterwechsel oder Leerstand</button></div></fieldset>';
    if (w !== true) return '<div class="stack">' + frage + F.miete.map(function (f) { return feldHtml(f, D, D.vom_vertrieb); }).join('') + '</div>';
    var vs = get(D, 'eingabe.miete.vertraege') || [], n = Math.max(2, vs.length), bl = '';
    for (var k = 0; k < n; k++) {
      bl += '<div class="grid2 mv"><p class="legend" style="grid-column:1/-1;margin:0">' + (k === 0 ? 'Erstes Mietverhältnis im Jahr' : k === 1 ? 'Nächstes Mietverhältnis' : 'Weiteres Mietverhältnis') + '</p>' +
        [['von', 'Beginn', 'date'], ['bis', 'Ende', 'date'], ['kaltMonat', 'Kaltmiete pro Monat', 'eur'], ['umlagenMonat', 'Nebenkosten-Vorauszahlung pro Monat', 'eur']].map(function (x) {
          return feldHtml({ p: 'eingabe.miete.vertraege.' + k + '.' + x[0], l: x[1], t: x[2], req: k === 0 && x[0] !== 'bis' ? 1 : 0 }, D, null, 'mv' + k + x[0]);
        }).join('') + '</div>';
    }
    return '<div class="stack">' + frage + bl +
      (n < 4 ? '<div class="row"><button class="btn sec sm" type="button" data-act="mwPlus">+ Weiteres Mietverhältnis</button><span class="small muted">Zeiten ohne Mietverhältnis zählen als Leerstand. Läuft ein Mietverhältnis noch, lassen Sie das Ende leer.</span></div>' : '') +
      F.miete.slice(2).map(function (f) { return feldHtml(f, D, D.vom_vertrieb); }).join('') + '</div>';
  }
  /* Hausgeld und weitere Kosten: Reparaturen, Möbel und Geräte, sonstige Werbungskosten */
  var LISTEN = {
    erhaltung: { dk: 'datum', t: 'Reparatur oder Instandhaltung', plus: '+ Weitere Rechnung', felder: [['bezeichnung', 'Was wurde gemacht?', 'text'], ['datum', 'Bezahlt am', 'date'], ['brutto', 'Rechnungsbetrag mit Umsatzsteuer', 'eur'], ['verteilenJahre', 'Abziehen', 'select', [['1', 'Sofort im Steuerjahr'], ['2', 'Verteilt auf 2 Jahre'], ['3', 'Verteilt auf 3 Jahre'], ['4', 'Verteilt auf 4 Jahre'], ['5', 'Verteilt auf 5 Jahre']], 'Größere Reparaturen können Sie auf zwei bis fünf Jahre verteilen. Die Kanzlei prüft, was sich lohnt.']] },
    wirtschaftsgueter: { dk: 'anschaffung', t: 'Möbel, Küche oder Geräte', plus: '+ Weiterer Gegenstand', felder: [['bezeichnung', 'Was haben Sie gekauft?', 'text'], ['anschaffung', 'Gekauft am', 'date'], ['brutto', 'Kaufpreis mit Umsatzsteuer', 'eur'], ['nutzungsdauer', 'Nutzungsdauer', 'num', null, 'Laut amtlicher AfA-Tabelle, zum Beispiel Einbauküche 10, Möbel 13 und Waschmaschine 10 Jahre. Bis 952 € mit Umsatzsteuer ziehen wir den Betrag sofort ab.']] }
  };
  var SONST = [['fahrtkosten', 'Fahrten zur Wohnung', ''], ['steuerberatung', 'Steuerberatung', 'Was Sie im Steuerjahr für die Steuerberatung zur Wohnung bezahlt haben.'], ['kontofuehrung', 'Kontoführung', 'Nur für ein Konto, das Sie für die Wohnung nutzen.'], ['rechtskosten', 'Anwalt und Gericht', 'Zum Beispiel wegen des Mietverhältnisses.'], ['sonstiges', 'Sonstige Kosten', 'Zum Beispiel Inserate für die Mietersuche, Porto oder der Beitrag zum Eigentümerverein.']];
  function listeIdx(l) {
    var arr = get(A.daten, 'eingabe.' + l) || [], dk = LISTEN[l].dk, idx = [];
    arr.forEach(function (x, k) { if (!x) return; var j = +String(x[dk] || '').slice(0, 4); if (!j || j >= A.akte.vz) idx.push(k); });
    if (!idx.length) idx.push(arr.length);
    return idx;
  }
  /* Belegpflicht (Termin vom 22.12.2026): Zu jeder Ausgabe gehört ein Beleg, weil die Kanzlei prüft und haftet.
     Fahrten haben keine Rechnung, dafür genügt eine eigene Aufstellung mit Datum, Strecke, Anlass und
     Kosten (Marvin Bauer, 22.12.2026). Die Aufstellung entsteht im Formular, abgezogen werden nur vollständige Fahrten. */
  var KM_SATZ = 0.3;
  function fahrtenListe() { return (get(A.daten, 'eingabe.fahrten') || []).map(function (x, k) { return { x: x || {}, k: k }; }).filter(function (z) { return z.x.datum || z.x.anlass || z.x.mittel || z.x.km != null || z.x.ticket != null; }); }
  function fahrtBetrag(x) { return x.mittel === 'auto' ? Math.round((+x.km || 0) * KM_SATZ * 100) / 100 : x.mittel === 'oepnv' ? +x.ticket || 0 : 0; }
  function fahrtFehler(x) {
    if (!x.datum) return 'das Datum'; if (!String(x.anlass || '').trim()) return 'der Anlass'; if (!x.mittel) return 'das Verkehrsmittel';
    if (!(x.km > 0)) return 'die gefahrene Strecke'; if (x.mittel === 'oepnv' && !(x.ticket > 0)) return 'der Ticketpreis';
    return '';
  }
  function fahrtZaehlt(x) { return !fahrtFehler(x) && String(x.datum).slice(0, 4) === String(A.akte.vz); }
  function fahrtenSumme() { return Math.round(fahrtenListe().filter(function (z) { return fahrtZaehlt(z.x); }).reduce(function (s, z) { return s + fahrtBetrag(z.x); }, 0) * 100) / 100; }
  function fahrtenRechnen() {
    set(A.daten, 'eingabe.sonstige.fahrtkosten', fahrtenSumme() || null);
    (get(A.daten, 'eingabe.fahrten') || []).forEach(function (x, k) {
      var t = $('[data-field="eingabe.fahrten.' + k + '.ticket"]'), o = $('[data-fahrt="' + k + '"]');
      if (t) t.hidden = (x || {}).mittel !== 'oepnv'; if (o) o.textContent = eur2(fahrtBetrag(x || {}));
    });
    var g = $('#fahrtSumme'); if (g) g.textContent = eur2(fahrtenSumme());
  }
  function fahrtenPruefen() {
    var arr = get(A.daten, 'eingabe.fahrten') || [], text = '';
    fahrtenListe().some(function (z) {
      var f = fahrtFehler(z.x), nr = arr.length > 1 ? 'Bei Fahrt ' + (z.k + 1) : 'Bei Ihrer Fahrt';
      if (f) text = nr + ' fehlt noch ' + f + '.'; else if (!fahrtZaehlt(z.x)) text = nr + ' liegt das Datum nicht im Steuerjahr ' + A.akte.vz + '.';
      return !!text;
    });
    return text;
  }
  function fahrtenHtml() {
    var arr = get(A.daten, 'eingabe.fahrten') || [], n = Math.max(1, arr.length), out = '';
    for (var k = 0; k < n; k++) {
      var x = arr[k] || {}, p = 'eingabe.fahrten.' + k + '.', id = 'fahrt' + k;
      out += (n > 1 ? '<div class="row" style="grid-column:1/-1"><b>Fahrt ' + (k + 1) + '</b><span class="spacer"></span><button class="link small" type="button" data-act="fahrtWeg" data-i="' + k + '" aria-label="Fahrt ' + (k + 1) + ' entfernen">Entfernen</button></div>' : '') +
        feldHtml({ p: p + 'datum', l: 'Datum', t: 'date', req: 1 }, A.daten, null, id + 'datum') +
        feldHtml({ p: p + 'anlass', l: 'Anlass', t: 'text', req: 1, ac: 'off', h: 'Zum Beispiel Übergabe der Wohnung, Eigentümerversammlung, Besichtigung mit einem Mieter oder Termin mit einem Handwerker.' }, A.daten, null, id + 'anlass') +
        feldHtml({ p: p + 'mittel', l: 'Verkehrsmittel', t: 'select', req: 1, opts: [['auto', 'Eigenes Auto'], ['oepnv', 'Bahn oder Bus']] }, A.daten, null, id + 'mittel') +
        feldHtml({ p: p + 'km', l: 'Gefahrene Strecke', t: 'num', suf: 'km', req: 1, h: 'Die ganze Strecke, also Hin- und Rückfahrt zusammen. Beim eigenen Auto rechnen wir 30 Cent je Kilometer. Bei Bahn oder Bus genügt die ungefähre Entfernung.' }, A.daten, null, id + 'km') +
        feldHtml({ p: p + 'ticket', l: 'Preis der Tickets', t: 'eur', req: 1, h: 'Hin- und Rückfahrt zusammen.' }, A.daten, null, id + 'ticket').replace('<div class="field"', '<div class="field"' + (x.mittel === 'oepnv' ? '' : ' hidden')) +
        '<p class="small" style="grid-column:1/-1;margin:0">Kosten dieser Fahrt: <b data-fahrt="' + k + '">' + eur2(fahrtBetrag(x)) + '</b></p>';
    }
    return '<div class="grid2 gruppe" data-fahrten><p class="legend" style="grid-column:1/-1;margin:0">Fahrten zur Wohnung <span class="muted" style="font-weight:400">(freiwillig)</span></p>' +
      '<p class="small muted" style="grid-column:1/-1;margin:0">Einen Beleg brauchen Sie hier nicht. Der Kanzlei genügt diese Aufstellung, wenn jede Fahrt vollständig eingetragen ist.</p>' + out +
      '<div class="row" style="grid-column:1/-1">' + (n < 60 ? '<button class="btn sec sm" type="button" data-act="fahrtPlus">+ Weitere Fahrt</button>' : '') + (n > 1 ? '<span class="spacer"></span><span class="small">Alle Fahrten zusammen: <b id="fahrtSumme">' + eur2(fahrtenSumme()) + '</b></span>' : '') + '</div></div>';
  }
  function fahrtenTabelle() {
    var fl = fahrtenListe().filter(function (z) { return fahrtZaehlt(z.x); }); if (!fl.length) return '';
    fl.sort(function (a, b) { return a.x.datum < b.x.datum ? -1 : 1; });
    return '<h3 class="h3">Aufstellung der Fahrten</h3><p class="small muted">Mit dem Auto 0,30 € je gefahrenem Kilometer, bei Bahn oder Bus der Ticketpreis.</p><div class="tw"><table><thead><tr><th>Datum</th><th>Anlass</th><th>Strecke</th><th class="r">Kosten</th></tr></thead><tbody>' + fl.map(function (z) {
      return '<tr><td>' + dDE(z.x.datum) + '</td><td>' + esc(z.x.anlass) + '</td><td>' + nf2.format(z.x.km) + ' km mit ' + (z.x.mittel === 'auto' ? 'dem Auto' : 'Bahn oder Bus') + '</td><td class="r">' + eur2(fahrtBetrag(z.x)) + '</td></tr>';
    }).join('') + '<tr><td colspan="3"><b>Summe</b></td><td class="r"><b>' + eur2(fahrtenSumme()) + '</b></td></tr></tbody></table></div>';
  }
  function belegPfad(b) { return b.indexOf('sonstige.') === 0 ? 'eingabe.sonstigeBelege.' + b.slice(9) : 'eingabe.' + b + '.belege'; }
  function belegDocs(b) { var ids = get(A.daten, belegPfad(b)) || []; return A.docs.filter(function (d) { return ids.indexOf(d.id) >= 0; }); }
  function belegInhalt(b) {
    var da = belegDocs(b);
    return (da.length ? '<ul class="docs">' + da.map(function (d) {
      return '<li><span style="flex:1;min-width:0" class="small">' + esc(d.dateiname) + '</span><button class="btn ghost sm" type="button" data-act="dokOeffnen" data-pfad="' + esc(d.pfad) + '">Öffnen</button>' +
        '<button class="btn ghost sm" type="button" data-act="belegWeg" data-b="' + b + '" data-id="' + d.id + '" aria-label="' + esc(d.dateiname) + ' entfernen">Entfernen</button></li>';
    }).join('') + '</ul>' : '') +
      '<div class="row"><label class="btn sec sm">' + (da.length ? 'Weiteren Beleg hochladen' : 'Beleg hochladen') + '<input type="file" class="sr" data-act="belegUp" data-b="' + b + '" accept="application/pdf,image/*" multiple></label>' + (da.length ? '' : '<span class="small muted">Rechnung oder Quittung als PDF oder Foto</span>') + '</div>';
  }
  function belegHtml(b, titel, zu) {
    return '<div class="stack-s" style="grid-column:1/-1" data-beleg="' + b + '"' + (zu ? ' hidden' : '') + '><b class="small">' + titel + '</b><div class="stack-s" data-beleg-inhalt>' + belegInhalt(b) + '</div></div>';
  }
  function belegNeuZeichnen(b) { var x = $('[data-beleg="' + b + '"] [data-beleg-inhalt]'); if (x) x.innerHTML = belegInhalt(b); }
  // Alle einzeln eingetragenen Ausgaben des Steuerjahrs mit ihren Belegen
  function ausgabenMitBeleg() {
    var out = [], D = A.daten;
    Object.keys(LISTEN).forEach(function (l) {
      (get(D, 'eingabe.' + l) || []).forEach(function (x, k) {
        if (!x || !(x.brutto > 0)) return;
        var j = +String(x[LISTEN[l].dk] || '').slice(0, 4); if (j && j !== A.akte.vz) return;
        out.push({ t: x.bezeichnung || LISTEN[l].t, betrag: x.brutto, docs: belegDocs(l + '.' + k), abs: 'hausgeld' });
      });
    });
    SONST.forEach(function (x) {
      var v = +get(D, 'eingabe.sonstige.' + x[0]) || 0; if (!(v > 0)) return;
      out.push({ t: x[1], betrag: v, docs: belegDocs('sonstige.' + x[0]), abs: 'hausgeld', ohne: x[0] === 'fahrtkosten' });
    });
    var kaufJ = +String(get(D, 'eingabe.erwerb.uebergang') || '').slice(0, 4) === A.akte.vz;
    (kaufJ ? [['erwerb.nebenkosten', 'Kaufnebenkosten', 'kaufnebenkosten', 'Belege zu den Kaufnebenkosten']] : []).concat([['hausgeld.monat', 'Hausgeld', 'wirtschaftsplan', 'Wirtschaftsplan oder Hausgeldabrechnung'],
      ['finanzierung.darlehen.0.zinsenLautBescheinigung', 'Zinsen laut Bescheinigung', 'zinsbescheinigung', 'Jahreszinsbescheinigung der Bank'],
      ['finanzierung.geldbeschaffungskosten', 'Kosten der Grundschuld', 'notar_grundschuld', 'Notarrechnung zur Grundschuld']]).forEach(function (z) {
      var v = +get(D, 'eingabe.' + z[0]) || 0; if (!(v > 0)) return;
      out.push({ t: z[1], betrag: v, monat: z[0] === 'hausgeld.monat', docs: A.docs.filter(function (d) { return d.typ === z[2]; }), abs: 'unterlagen', dok: z[3] });
    });
    return out;
  }
  // Handwerker und andere Zahlungen aus dem Kontoauszug, für die es keinen eigenen Beleg-Knopf gibt
  function kontoBelegHinweis() {
    var ko = get(A.daten, 'eingabe.konto'); if (!ko || ko.uebernehmen === false) return '';
    var n = (ko.bewegungen || []).filter(function (b) { return !b.dup && b.betrag < 0 && ['erhaltung', 'versicherung', 'grundsteuer', 'steuerberatung', 'verwaltung', 'hg_abrechnung'].indexOf(b.kat) >= 0 && Kern.konto.jahr(b, b.kat).jahr === A.akte.vz; }).length;
    return n ? '<p class="small muted">Aus dem Kontoauszug kommen dazu ' + n + (n === 1 ? ' Zahlung' : ' Zahlungen') + ' an Handwerker, Versicherung, Verwaltung und ähnliche Empfänger. Die Rechnungen dafür gehören unter „Weitere Unterlage“ zu den Unterlagen.</p>' : '';
  }
  function belegeFehlen() {
    var f = ausgabenMitBeleg().filter(function (x) { return !x.docs.length && (!x.ohne || !fahrtenListe().length); });
    // Eine halb ausgefüllte Fahrt zählt nicht mit, deshalb hier melden statt sie still wegzulassen
    if (get(A.daten, 'eingabe.weitereKosten') === true && fahrtenPruefen()) f.push({ dok: 'Fahrten zur Wohnung: ' + fahrtenPruefen(), abs: 'hausgeld' });
    return f;
  }
  function belegeFehlenHtml() {
    var f = belegeFehlen(); if (!f.length) return '';
    return '<div class="note warn" id="belegFehlt"><span><b>' + (f.length === 1 ? 'Ein Nachweis fehlt noch' : f.length + ' Nachweise fehlen noch') + '</b>Die Kanzlei haftet für Ihre Anlage V und prüft deshalb jede Ausgabe anhand eines Belegs. Laden Sie die Belege hoch oder nehmen Sie die Ausgabe heraus, dann können Sie den Auftrag erteilen.' +
      f.map(function (x) { return '<a class="link" style="display:block" href="#/akte/' + A.akte.id + '/' + x.abs + '">' + esc(x.dok || (x.ohne ? 'Aufstellung für ' : 'Beleg für ') + x.t) + (x.betrag ? ', ' + eur2(x.betrag) : '') + (x.monat ? ' im Monat' : '') + '</a>'; }).join('') + '</span></div>';
  }
  function belegeKanzleiHtml() {
    var a = ausgabenMitBeleg(); if (!a.length) return '';
    return '<section class="card pad stack" aria-labelledby="blk"><h2 class="h3" id="blk">Ausgaben und Belege</h2><div class="tw"><table><thead><tr><th>Ausgabe</th><th class="r">Betrag</th><th>Beleg</th></tr></thead><tbody>' + a.map(function (x) {
      return '<tr><td>' + esc(x.t) + '</td><td class="r">' + eur2(x.betrag) + (x.monat ? ' im Monat' : '') + '</td><td>' + (x.docs.length ? x.docs.map(function (d) { return '<button class="link" type="button" data-act="dokOeffnen" data-pfad="' + esc(d.pfad) + '">' + esc(kurzName(d.dateiname)) + '</button>'; }).join('<br>') : x.ohne ? (fahrtenListe().length ? '<span class="muted">Eigene Aufstellung, siehe unten</span>' : '<span class="chip c-warn">Aufstellung fehlt</span>') : '<span class="chip c-warn">Fehlt</span>') + '</td></tr>';
    }).join('') + '</tbody></table></div>' + fahrtenTabelle() + kontoBelegHinweis() + '</section>';
  }
  function listeHtml(l) {
    var L = LISTEN[l], idx = listeIdx(l);
    return idx.map(function (k, n) {
      return '<div class="grid2 gruppe"><p class="legend" style="grid-column:1/-1;margin:0">' + L.t + (idx.length > 1 ? ' ' + (n + 1) : '') + ' <span class="muted" style="font-weight:400">(freiwillig)</span></p>' +
        L.felder.map(function (x) { return feldHtml({ p: 'eingabe.' + l + '.' + k + '.' + x[0], l: x[1], t: x[2], opts: x[3] || undefined, suf: x[2] === 'num' ? 'Jahre' : '', h: x[4] }, A.daten, null, l + k + x[0]); }).join('') + belegHtml(l + '.' + k, 'Beleg') +
        (n === idx.length - 1 && idx.length < 10 ? '<div style="grid-column:1/-1"><button class="btn sec sm" type="button" data-act="listePlus" data-l="' + l + '">' + L.plus + '</button></div>' : '') + '</div>';
    }).join('');
  }
  function kostenHtml() {
    var D = A.daten, w = get(D, 'eingabe.weitereKosten');
    var basis = F.hausgeld.map(function (f) { return feldHtml(f, D, D.vom_vertrieb); }).join('');
    var konto = (get(D, 'eingabe.konto.bewegungen') || []).length;
    var frage = '<fieldset class="stack-s" style="border:0;padding:0;margin:0"><legend class="legend">Hatten Sie im Steuerjahr weitere Kosten für die Wohnung?</legend><p class="small muted" style="margin:0 0 6px">Zum Beispiel Reparaturen, Möbel, Fahrten zur Wohnung oder Steuerberatung. Zu jeder Ausgabe laden Sie einen Beleg hoch, weil die Kanzlei sie prüft und dafür haftet. Für Fahrten genügt eine Aufstellung, die Sie gleich hier ausfüllen.' + (konto ? ' Zahlungen aus Ihrem Kontoauszug zählen wir schon mit, bitte nicht noch einmal eintragen.' : '') + '</p><div class="choice">' +
      '<button type="button" data-act="wk" data-v="nein" aria-pressed="' + (w === false) + '">Nein</button><button type="button" data-act="wk" data-v="ja" aria-pressed="' + (w === true) + '">Ja</button></div></fieldset>';
    if (w !== true) return '<div class="stack">' + basis + frage + '</div>';
    var sonst = '<div class="grid2 gruppe"><p class="legend" style="grid-column:1/-1;margin:0">Weitere Werbungskosten im Steuerjahr <span class="muted" style="font-weight:400">(freiwillig)</span></p>' +
      SONST.filter(function (x) { return x[0] !== 'fahrtkosten'; }).map(function (x) { return feldHtml({ p: 'eingabe.sonstige.' + x[0], l: x[1], t: 'eur', h: x[2] }, D, null, 'so' + x[0]); }).join('') +
      SONST.filter(function (x) { return x[0] !== 'fahrtkosten'; }).map(function (x) { return belegHtml('sonstige.' + x[0], 'Beleg für ' + x[1], !(get(D, 'eingabe.sonstige.' + x[0]) > 0)); }).join('') + '</div>';
    return '<div class="stack">' + basis + frage + listeHtml('erhaltung') + listeHtml('wirtschaftsgueter') + fahrtenHtml() + sonst + '</div>';
  }
  function kostenNeuZeichnen(ziel) {
    $('#fAbs').innerHTML = kostenHtml(); $$('.fsegs').forEach(function (x) { x.remove(); });
    fokusInit('hausgeld', true);
    if (FK) { FK.i = Math.min(ziel, FK.steps.length - 1); fokusZeigen(true); }
  }
  function kostenPruefen() {
    if (get(A.daten, 'eingabe.weitereKosten') !== true) return '';
    var fehlt = [];
    Object.keys(LISTEN).forEach(function (l) { listeIdx(l).forEach(function (k) { var x = get(A.daten, 'eingabe.' + l + '.' + k); if (x && x.brutto && !x[LISTEN[l].dk]) fehlt.push(LISTEN[l].t); }); });
    return fehlt.length ? 'Bitte tragen Sie bei jeder Rechnung und jedem Gegenstand das Datum ein.' : fahrtenPruefen();
  }
  function mieteNeuZeichnen(ziel) {
    $('#fAbs').innerHTML = mieteHtml(); $$('.fsegs').forEach(function (x) { x.remove(); });
    fokusInit('miete', true);
    if (FK) { FK.i = Math.min(ziel, FK.steps.length - 1); fokusZeigen(true); }
  }

  /* Kontoauszug */
  var KFILTER = 'alle';
  async function viewKontoauszug(id) {
    laden();
    try {
      if (!A.akte || A.akte.id !== id) await akteLaden(id);
      var a = A.akte; S.letzteAkte = id; nav();
      if (['in_erfassung', 'eingeladen', 'rueckfrage'].indexOf(a.status) < 0) { location.replace('#/akte/' + id); return; }
      mount('<div class="wrap stack"><a class="link small noprint" href="#/akte/' + id + '">← ' + esc(a.objekt_bezeichnung) + '</a>' +
        kopfBild('konto', '<span class="eyebrow abs-kopf">' + ico('liste') + 'Freiwillig</span><h1 class="title">Kontoauszug einlesen</h1>') +
        '<p class="lead">Laden Sie die Umsätze des Kontos hoch, über das Miete, Hausgeld und Darlehen laufen. Wir ordnen jede Zahlung zu, prüfen die Salden und rechnen daraus die Jahreswerte.</p>' +
        '<div id="kontoBox">' + kontoHtml(true, true) + '</div>' +
        '<div class="savebar noprint"><div class="inner"><a class="btn" href="#/akte/' + id + '">Fertig</a><span class="spacer"></span><span class="saved" id="saved" aria-live="polite"></span></div></div></div>', 'Kontoauszug');
    } catch (e) { fehler(e); }
  }
  function kontoAnzeigeNeu() {
    var box = $('#kontoBox'); if (!box) return;
    var kanzlei = S.profil.rolle === 'kanzlei' && location.hash.indexOf('#/kanzlei') === 0;
    box.innerHTML = kontoHtml(kanzlei ? (A.akte.status === 'in_pruefung' || A.akte.status === 'rueckfrage') : true, !kanzlei);
  }
  function kontoHtml(edit, upload) {
    var ko = get(A.daten, 'eingabe.konto'), vz = A.akte.vz, KK = Kern.konto, KAT = KK.KAT;
    var hoch = upload ? '<div class="drop" id="kdrop"><p class="small"><b>CSV- oder CAMT-Datei</b> hierher ziehen oder <label class="link" style="cursor:pointer">auswählen<input type="file" class="sr" data-act="kontoDatei" accept=".csv,.txt,.xml,.camt,text/csv,text/xml,application/xml" multiple></label></p></div>' +
      '<details class="help"><summary>So bekommen Sie die Datei</summary><p>Im Onlinebanking unter Umsätze den Zeitraum vom 22.12.' + (vz - 1) + ' bis 31.12.' + vz + ' wählen und als CSV oder CAMT exportieren. Ein PDF-Auszug lässt sich nicht einlesen. Die Datei selbst laden wir nicht hoch, in Ihrer Akte gespeichert werden nur die eingelesenen Umsätze.</p></details>' : '';
    if (!ko || !(ko.bewegungen || []).length) return '<div class="stack">' + hoch + (upload ? '' : '<p class="small muted">Kein Kontoauszug eingelesen.</p>') + '</div>';
    var ctx = KK.kontext(kernEingabe(A.daten, vz, [])), R = KK.verdichten(ko, vz, ctx);
    var abgl = R.dateien.map(function (f, k) {
      var kl = f.stimmt === true ? 'ok' : f.stimmt === false ? 'bad' : 'warn', ic = f.stimmt === true ? '✓' : '!';
      var txt = f.stimmt === true ? 'Anfangssaldo ' + eur2(f.anfang) + ' plus ' + f.n + ' Umsätze ergibt genau den Endsaldo ' + eur2(f.ende) + '.'
        : f.stimmt === false ? 'Anfangssaldo ' + eur2(f.anfang) + ' plus Umsätze ' + eur2(f.summe) + ' ergibt ' + eur2(f.anfang + f.summe) + ', laut Auszug ' + eur2(f.ende) + '. Es fehlen Umsätze oder ein Betrag stimmt nicht.'
          : (ko.dateien[k].anfang == null && ko.dateien[k].ende == null ? 'Die Datei enthält keine Salden. Tragen Sie Anfangs- und Endsaldo vom Auszug ein' : 'In der Datei fehlt der ' + (ko.dateien[k].anfang == null ? 'Anfangssaldo' : 'Endsaldo') + '. Tragen Sie ihn vom Auszug ein') + ', dann prüfen wir, ob alle Umsätze da sind.';
      return '<div class="note ' + kl + '"><span class="ic" aria-hidden="true">' + ic + '</span><span><b>' + esc(f.name) + (f.von ? ', ' + dDE(f.von) + ' bis ' + dDE(f.bis) : '') + '</b>' + txt +
        (f.stimmt !== true && edit ? '<span class="row" style="margin-top:8px"><span class="inp" style="max-width:180px"><input inputmode="decimal" data-act="saldo" data-f="' + k + '" data-w="anfang" aria-label="Anfangssaldo" placeholder="Anfangssaldo" value="' + (ko.dateien[k].anfang != null ? esc(eur2(ko.dateien[k].anfang).replace(' €', '')) : '') + '"></span><span class="inp" style="max-width:180px"><input inputmode="decimal" data-act="saldo" data-f="' + k + '" data-w="ende" aria-label="Endsaldo" placeholder="Endsaldo" value="' + (ko.dateien[k].ende != null ? esc(eur2(ko.dateien[k].ende).replace(' €', '')) : '') + '"></span></span>' : '') + '</span></div>';
    }).join('');
    var su = R.summe;
    var kpi = '<div class="kpis"><div class="card kpi"><strong class="num">' + eur(su.miete || 0) + '</strong><span>Miete ' + vz + '</span></div><div class="card kpi"><strong class="num">' + eur(-(su.hausgeld || 0)) + '</strong><span>Hausgeld</span></div><div class="card kpi"><strong class="num">' + eur(-(su.zinsen || 0)) + '</strong><span>Zinsen</span></div><div class="card kpi' + (R.unklar.length ? ' dark' : '') + '"><strong>' + R.unklar.length + '</strong><span>ungeklärt</span></div></div>';
    var opts = function (sel) { return Object.keys(KAT).map(function (k) { return '<option value="' + k + '"' + (k === sel ? ' selected' : '') + '>' + KAT[k].t + '</option>'; }).join(''); };
    var zeilen = ko.bewegungen.map(function (b, idx) { return { b: b, idx: idx }; }).filter(function (x) { return !x.b.dup; })
      .sort(function (x, y) { return x.b.datum < y.b.datum ? -1 : x.b.datum > y.b.datum ? 1 : x.idx - y.idx; });
    var mitJahr = zeilen.map(function (x) { var kat = x.b.kat || 'unklar'; x.kat = kat; x.zj = KK.jahr(x.b, kat); return x; });
    var imJahr = mitJahr.filter(function (x) { return x.zj.jahr === vz; }), sonst = mitJahr.filter(function (x) { return x.zj.jahr !== vz; });
    var liste = KFILTER === 'unklar' ? imJahr.filter(function (x) { return x.kat === 'unklar'; }) : imJahr;
    var zeile = function (x, anders) {
      var b = x.b, dj = +String(b.datum).slice(0, 4);
      var zt = x.zj.regel || x.b.zj ? '<span class="chip ' + (x.zj.annahme ? 'c-warn' : 'c-info') + '" title="Zehn-Tage-Regel">zählt für ' + x.zj.jahr + '</span>' : '';
      var jahrSel = edit && (x.zj.regel || /-(12-(2[2-9]|3[01])|01-(0[1-9]|10))$/.test(b.datum)) ? '<select class="mini" data-act="kzj" data-i="' + x.idx + '" aria-label="Steuerjahr der Zahlung">' + [dj - 1, dj, dj + 1].map(function (y) { return '<option' + (y === x.zj.jahr ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select>' : zt;
      return '<tr class="' + (x.kat === 'unklar' ? 'kx-unklar' : '') + (anders ? ' kx-anders' : '') + '"><td class="small num" style="white-space:nowrap">' + dDE(b.datum) + '</td><td><b class="small">' + esc(b.name || '') + '</b><div class="rw">' + esc(b.text || '') + '</div></td><td class="r num" style="white-space:nowrap">' + eur2(b.betrag) + '</td>' +
        '<td>' + (edit ? '<select class="mini" data-act="kat" data-i="' + x.idx + '" aria-label="Zuordnung">' + opts(x.kat) + '</select>' : esc(KAT[x.kat] ? KAT[x.kat].t : x.kat)) + '</td><td>' + jahrSel + '</td></tr>';
    };
    var tab = '<div class="tabs" role="tablist"><button role="tab" type="button" data-act="kfilter" data-v="alle" aria-selected="' + (KFILTER === 'alle') + '">Alle ' + vz + ' <span class="muted">' + imJahr.length + '</span></button><button role="tab" type="button" data-act="kfilter" data-v="unklar" aria-selected="' + (KFILTER === 'unklar') + '">Ungeklärt <span class="muted">' + R.unklar.length + '</span></button></div>';
    return '<div class="stack">' + hoch + abgl + kpi +
      '<label class="check"><input type="checkbox" data-act="kontoUebernehmen"' + (ko.uebernehmen !== false ? ' checked' : '') + (edit ? '' : ' disabled') + '> <span>Werte aus dem Kontoauszug für die Anlage V verwenden. Sie ersetzen dann die Monatswerte aus Mietvertrag und Wirtschaftsplan.</span></label>' +
      '<section class="card pad stack">' + tab +
      (liste.length ? '<div class="tw"><table class="kt"><thead><tr><th>Datum</th><th>Zahlung</th><th class="r">Betrag</th><th>Zuordnung</th><th>Jahr</th></tr></thead><tbody>' + liste.map(function (x) { return zeile(x, false); }).join('') + '</tbody></table></div>' : '<p class="small muted">Keine Zahlungen in dieser Ansicht.</p>') +
      (sonst.length ? '<details class="help"><summary>' + sonst.length + ' Umsätze gehören zu einem anderen Jahr</summary><div class="tw" style="margin-top:8px"><table class="kt"><tbody>' + sonst.map(function (x) { return zeile(x, true); }).join('') + '</tbody></table></div></details>' : '') +
      (edit ? '<div class="row">' + (R.unklar.length ? '<button class="btn sec sm" type="button" data-act="kontoPrivat">Ungeklärte als privat markieren</button>' : '') + '<span class="spacer"></span>' + (upload ? '<button class="btn ghost sm" type="button" data-act="kontoEntfernen">Kontoauszug entfernen</button>' : '') + '</div>' : '') +
      '</section></div>';
  }
  async function kontoImport(files) {
    var ko = clone(get(A.daten, 'eingabe.konto') || { dateien: [], bewegungen: [], uebernehmen: true });
    ko.dateien = ko.dateien || []; ko.bewegungen = ko.bewegungen || [];
    var neu = 0, probleme = [];
    for (var i = 0; i < files.length; i++) {
      var f = files[i];
      if (f.size > 5 * 1024 * 1024) { probleme.push(f.name + ' ist größer als 5 MB'); continue; }
      if (/\.pdf$/i.test(f.name)) { probleme.push(f.name + ' ist ein PDF. Bitte als CSV oder CAMT exportieren'); continue; }
      var buf = await f.arrayBuffer(), text;
      try { text = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (x) { text = new TextDecoder('windows-1252').decode(buf); }
      var r;
      try { r = Kern.konto.einlesen(text, f.name); } catch (x) { probleme.push(f.name + ': ' + x.message); continue; }
      if (!r.bewegungen.length) { probleme.push(f.name + ': keine Umsätze gefunden'); continue; }
      var k = ko.dateien.length, vorh = {};
      ko.bewegungen.forEach(function (b) { if (!b.dup) vorh[b.datum + '|' + b.betrag + '|' + b.text] = 1; });
      ko.dateien.push({ name: f.name.slice(0, 80), format: r.format, anfang: r.anfang, ende: r.ende, von: r.von, bis: r.bis, n: r.bewegungen.length });
      r.bewegungen.forEach(function (b) { b.f = k; if (vorh[b.datum + '|' + b.betrag + '|' + b.text]) b.dup = true; else neu++; ko.bewegungen.push(b); });
    }
    if (ko.bewegungen.length > 3000) { toast('Das sind zu viele Umsätze. Bitte nur das Konto der Wohnung und ein Jahr einlesen.', true); return; }
    Kern.konto.zuordnen(ko.bewegungen, Kern.konto.kontext(kernEingabe(A.daten, A.akte.vz, [])));
    set(A.daten, 'eingabe.konto', ko); speichern();
    if (probleme.length) toast(probleme.join('. ') + '.', true); else if (neu) toast(neu + ' Umsätze eingelesen und zugeordnet');
    kontoAnzeigeNeu();
  }
  var kontoKanzleiSpeichern = debounce(async function () {
    try { q(await sb.from('akte_daten').update({ eingabe: A.daten.eingabe }).eq('akte_id', A.akte.id)); var y = window.scrollY; fallRender(); window.scrollTo(0, y); }
    catch (e) { fehler(e); }
  }, 500);
  function kontoGeaendert() { kontoAnzeigeNeu(); if (S.profil.rolle === 'kanzlei' && location.hash.indexOf('#/kanzlei') === 0) kontoKanzleiSpeichern(); else speichern(); }

  /* Weitere Wohnung: Person, Anstellung und Einkommen aus der zuletzt bearbeiteten Wohnung übernehmen */
  async function angabenUebernehmen(nid, nvz) {
    try {
      var akten = (q(await sb.from('akte').select('id,vz,created_at').eq('kaeufer_id', S.session.user.id).order('created_at', { ascending: false })) || []).filter(function (x) { return x.id !== nid; });
      for (var i = 0; i < akten.length; i++) {
        var ad = (q(await sb.from('akte_daten').select('stammdaten,fallcheck,eingabe').eq('akte_id', akten[i].id)) || [])[0];
        if (!ad || !ad.stammdaten || !ad.stammdaten.nachname) continue;
        var neu = (q(await sb.from('akte_daten').select('eingabe,fallcheck,erledigt').eq('akte_id', nid)) || [])[0] || {};
        var fc = Object.assign({}, neu.fallcheck || {}), alt = ad.fallcheck || {};
        if (alt.angestellt && !fc.angestellt) fc.angestellt = alt.angestellt;
        if (alt.wohnungen && !fc.wohnungen) fc.wohnungen = alt.wohnungen === '1' ? '2-3' : alt.wohnungen;
        var ein = neu.eingabe || {};
        if (akten[i].vz === nvz && ad.eingabe && ad.eingabe.personen) ein.personen = Object.assign({}, ad.eingabe.personen, ein.personen || {});
        q(await sb.from('akte_daten').update({ stammdaten: ad.stammdaten, fallcheck: fc, eingabe: ein, erledigt: Object.assign({}, neu.erledigt || {}, { person: true }) }).eq('akte_id', nid));
        return true;
      }
    } catch (x) { console.warn(x); }
    return false;
  }
  /* Folgejahr */
  function folgejahrEingabe(alt, altVz) {
    var e = clone(alt), nvz = altVz + 1;
    delete e.konto; delete e.kostenDirekt; delete e.sonstige; delete e.sonstigeBelege; delete e.fahrten;
    var m = e.miete || {};
    delete e.weitereKosten;
    if (e.erwerb) delete e.erwerb.veraeussertUebergang;
    ['kaltJahr', 'umlagenJahr', 'nkAbrechnung', 'garageJahr', 'fruehereJahre', 'monate', 'quelle'].forEach(function (k) { delete m[k]; });
    if (Array.isArray(m.vertraege)) {
      m.vertraege = m.vertraege.filter(function (v) { return v && v.von && (!v.bis || +String(v.bis).slice(0, 4) >= nvz); });
      var last = m.vertraege[m.vertraege.length - 1];
      if (last) { if (last.kaltMonat != null) m.kaltMonat = last.kaltMonat; if (last.umlagenMonat != null) m.umlagenMonat = last.umlagenMonat; }
      if (m.vertraege.length <= 1) { delete m.vertraege; delete m.wechsel; }
    }
    var f = e.finanzierung || {}; delete f.geldbeschaffungskosten;
    (f.darlehen || []).forEach(function (d) { if (d) { delete d.zinsenLautBescheinigung; delete d.disagio; delete d.monate; } });
    var h = e.hausgeld || {};
    ['gezahltJahr', 'umlagefaehigJahr', 'ruecklageJahr', 'verwaltungJahr', 'monate', 'vorjahresabrechnung', 'ruecklageVerwendetFuerErhaltung'].forEach(function (k) { delete h[k]; });
    var vj = (e.erhaltungVorjahre || []).filter(function (v) { return v && !v.auto; });
    (e.erhaltung || []).forEach(function (r) {
      var j = +String(r.datum || '').slice(0, 4), n = +r.verteilenJahre || 1;
      if (n > 1 && j && j < nvz && nvz - j < n) vj.push({ jahr: j, betragImJahr: (r.brutto != null ? +r.brutto : +r.netto * 1.19) / n, auto: true });
    });
    e.erhaltungVorjahre = vj;
    return e;
  }
  function folgejahrHtml() {
    var n = A.akte.vz + 1;
    if (n > new Date().getFullYear() + 1) return '';
    return '<section class="card pad stack noprint"><h2 class="h3">Steuerjahr ' + n + '</h2><p class="small">Wohnung, Kauf und Ihre Angaben übernehmen wir. Sie ergänzen nur Miete, Zinsen und Hausgeld des neuen Jahres. Die Abschreibung läuft automatisch weiter.</p><div class="row"><button class="btn sec" type="button" data-act="folgejahr">Steuerjahr ' + n + ' anlegen</button></div></section>';
  }
  function unterlagenHtml() {
    return '<div class="stack"><p class="small muted">PDF oder Foto, bis 20 MB je Datei. Am Handy können Sie direkt die Kamera nutzen.</p><ul class="tasks">' + DOKTYPEN.filter(function (t) { return t.k !== 'sonstiges' && (!t.nurWenn || t.nurWenn() || A.docs.some(function (d) { return d.typ === t.k; })); }).map(function (t) {
      var da = A.docs.filter(function (d) { return d.typ === t.k; });
      return '<li><div class="dis" style="opacity:1"><span class="n" aria-hidden="true" style="' + (da.length ? 'background:var(--ok);border-color:var(--ok);color:#fff' : '') + '">' + (da.length ? '✓' : '') + '</span><span class="t"><b>' + t.t + (t.req ? '' : ' <span class="muted" style="font-weight:400">(falls vorhanden)</span>') + '</b><span>' + (da.length ? da.map(function (d) { return esc(d.dateiname) + (d.quelle === 'vertrieb' ? ', vom Vertrieb' : ''); }).join(', ') : 'Noch nicht vorhanden') +
        (t.k === 'kontoauszug' ? '<br><a class="link" href="#/akte/' + A.akte.id + '/konto">Buchungen als CSV oder CAMT automatisch zuordnen</a>' : '') +
        (S.ocr && LESBAR[t.k] && da.length && A.akte.status !== 'sonderfall' ? '<br>' + da.map(function (d) { return '<button class="link" type="button" data-act="auslesen" data-id="' + d.id + '">Werte aus ' + esc(kurzName(d.dateiname)) + ' auslesen</button>'; }).join(' ') : '') + '</span></span>' +
        '<label class="btn sec sm">' + (da.length ? 'Weitere' : 'Hochladen') + '<input type="file" class="sr" data-act="upload" data-typ="' + t.k + '" accept="application/pdf,image/*' + (t.k === 'kontoauszug' ? ',.csv,.xml,text/csv' : '') + '" multiple></label></div></li>';
    }).join('') + '</ul>' +
      '<div class="drop" id="drop"><p class="small"><b>Weitere Unterlagen</b> hierher ziehen oder <label class="link" style="cursor:pointer">auswählen<input type="file" class="sr" data-act="upload" data-typ="sonstiges" accept="application/pdf,image/*" multiple></label></p></div>' +
      '<div id="uplStatus" class="small muted" aria-live="polite"></div>' +
      '<details class="help"><summary>Ihre Dateien</summary><div style="margin-top:8px">' + dokListe(A.docs, true) + '</div></details></div>';
  }
  function zusammenfassungHtml() {
    var D = A.daten, g = function (p) { return get(D, p); }, e2 = function (v) { return v == null || v === '' ? '' : eur2(v); };
    var summe = function (l) { return (g('eingabe.' + l) || []).filter(function (x) { return x && x.brutto > 0 && String(x[LISTEN[l].dk] || '').slice(0, 4) === String(A.akte.vz); }); };
    var erh = summe('erhaltung'), wg = summe('wirtschaftsgueter'), so = g('eingabe.sonstige') || {};
    var soS = SONST.reduce(function (s, x) { return s + (+so[x[0]] || 0); }, 0);
    var sd = D.stammdaten || {};
    var bl = [
      ['wohnung', 'Wohnung und Kauf', [['Wohnung', g('eingabe.objekt.adresse')], ['Kaufpreis', e2(g('eingabe.erwerb.kaufpreis'))], ['Übergang', g('eingabe.erwerb.uebergang') ? dDE(g('eingabe.erwerb.uebergang')) : ''], ['Gebäudeanteil', g('eingabe.erwerb.gebaeudeanteil') != null ? nf2.format(Math.round(g('eingabe.erwerb.gebaeudeanteil') * 10000) / 100) + '%' : ''], ['Abschreibung', g('eingabe.erwerb.afaMethode') === 'degressiv' ? 'Degressiv' : g('eingabe.erwerb.afaMethode') ? 'Linear' : '']]],
      ['miete', 'Mieteinnahmen', [['Kaltmiete im Monat', g('eingabe.miete.wechsel') === true ? 'mehrere Mietverhältnisse' : e2(g('eingabe.miete.kaltMonat'))], ['Nebenkosten im Monat', g('eingabe.miete.wechsel') === true ? '' : e2(g('eingabe.miete.umlagenMonat'))], ['Nebenkostenabrechnung', e2(g('eingabe.miete.nkAbrechnung'))], ['Garage oder Stellplatz', e2(g('eingabe.miete.garageJahr'))]]],
      ['finanzierung', 'Finanzierung', [['Darlehen', e2(g('eingabe.finanzierung.darlehen.0.betrag'))], ['Sollzins', g('eingabe.finanzierung.darlehen.0.zins') != null ? nf2.format(Math.round(g('eingabe.finanzierung.darlehen.0.zins') * 10000) / 100) + '%' : ''], ['Zinsen laut Bescheinigung', e2(g('eingabe.finanzierung.darlehen.0.zinsenLautBescheinigung'))]]],
      ['hausgeld', 'Hausgeld und Kosten', [['Hausgeld im Monat', e2(g('eingabe.hausgeld.monat'))], ['Reparaturen', erh.length ? erh.length + (erh.length === 1 ? ' Rechnung, ' : ' Rechnungen, ') + eur2(erh.reduce(function (s, x) { return s + x.brutto; }, 0)) : ''], ['Möbel und Geräte', wg.length ? eur2(wg.reduce(function (s, x) { return s + x.brutto; }, 0)) : ''], ['Weitere Werbungskosten', soS ? eur2(soS) : '']]],
      ['unterlagen', 'Unterlagen', [['Hochgeladen', A.docs.length ? A.docs.length + (A.docs.length === 1 ? ' Datei' : ' Dateien') : 'keine']]],
      ['person', 'Ihre Angaben', [['Name', [sd.vorname, sd.nachname].filter(Boolean).join(' ')], ['Anschrift', [sd.strasse, [sd.plz, sd.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ')], ['Ehepartner', (D.fallcheck || {}).eigentum === 'ehe' ? [(sd.partner || {}).vorname, (sd.partner || {}).nachname].filter(Boolean).join(' ') : ''], ['Ihr Anteil', (D.fallcheck || {}).eigentum === 'ehe' && g('eingabe.personen.anteilA') != null ? nf2.format(Math.round(g('eingabe.personen.anteilA') * 10000) / 100).replace(/,00$/, '') + '%' : '']]]
    ];
    return '<section class="card pad stack" aria-labelledby="zf"><h2 class="h3" id="zf">Ihre Angaben im Überblick</h2><p class="small muted">Bitte prüfen Sie alles noch einmal. Nach dem Absenden können Sie nur noch etwas ändern, wenn die Kanzlei Ihnen eine Rückfrage stellt.</p>' +
      bl.map(function (b) {
        var z = b[2].filter(function (x) { return x[1]; });
        return '<div class="stack-s"><div class="row"><b class="small">' + b[1] + '</b><span class="spacer"></span><a class="link small" href="#/akte/' + A.akte.id + '/' + b[0] + '">Ändern</a></div>' +
          (z.length ? '<dl class="grid2 small" style="margin:0">' + z.map(function (x) { return '<div><dt class="muted">' + x[0] + '</dt><dd style="margin:0">' + esc(x[1]) + '</dd></div>'; }).join('') + '</dl>' : '<p class="small muted" style="margin:0">Keine Angaben</p>') + '</div>';
      }).join('') + '</section>';
  }
  function auftragHtml() {
    var r = rechne(A.daten, A.akte.vz, []), c = A.daten.fallcheck || {}, sf = sonderfall(c);
    var kanzleien = S.orgs.filter(function (o) { return o.typ === 'kanzlei' && o.aktiv && (!o.intern || S.verwaltung); });
    var eigeneK = A.akte.quelle === 'kanzlei' && A.akte.kanzlei_id;
    if (eigeneK) kanzleien = kanzleien.filter(function (o) { return o.id === A.akte.kanzlei_id; });
    if (!A.daten._wahl && A.vorschlag && kanzleien.some(function (o) { return o.id === A.vorschlag; })) A.daten._wahl = A.vorschlag;
    var uebJahr = parseInt(String(get(A.daten, 'eingabe.erwerb.uebergang') || '').slice(0, 4), 10);
    var kaufjahr = uebJahr === A.akte.vz;
    var preis = function (o) { return kaufjahr ? (o.preis_kaufjahr || 349) : (o.preis_folgejahr || 249); };
    var w = A.daten._wahl || '';
    var vorschau = r ? '<section class="card pad stack" aria-labelledby="vs"><div class="row"><h2 class="h3" id="vs">Vorschau Ihrer Anlage V</h2><span class="chip c-gold">Wird von der Kanzlei geprüft</span></div>' +
      '<div class="kpis"><div class="kpi card"><strong class="num">' + eur(r.summen.einnahmen) + '</strong><span>Einnahmen ' + A.akte.vz + '</span></div><div class="kpi card"><strong class="num">' + eur(r.summen.werbungskosten) + '</strong><span>Werbungskosten</span></div><div class="kpi card"><strong class="num">' + eur(r.summen.ueberschuss) + '</strong><span>Ergebnis</span></div></div>' +
      (r.freibetrag && r.freibetrag.steuerwirkungMonat ? '<p class="small">Mit Freibetrag ab ' + r.freibetrag.jahr + ' voraussichtlich rund <b>' + eur(r.freibetrag.steuerwirkungMonat) + ' mehr netto im Monat</b>.</p>' : '') +
      r.hinweise.filter(function (h) { return h.id === 'P10c'; }).map(function (h) { return '<div class="note info"><span><b>' + esc(h.titel) + '</b>' + esc(h.text) + ' Die Kanzlei kann Ihnen dazu ein Angebot machen.</span></div>'; }).join('') + '</section>' : '';
    var opts = kanzleien.map(function (o) { return '<button type="button" class="opt mit-person" data-act="wahl" data-v="' + o.id + '" aria-pressed="' + (w === o.id) + '"><i class="dot" aria-hidden="true"></i>' + avatarHtml(o) + '<span><b>' + esc(o.name) + (o.id === A.vorschlag && !eigeneK ? ' <span class="chip c-gold vorschlag">Vorgeschlagen</span>' : '') + '</b>' + (o.kontakt_name ? '<span class="o-person">' + esc(o.kontakt_name + (o.kontakt_titel ? ', ' + o.kontakt_titel : '')) + '</span>' : '') + '<span>' + (sf ? 'Prüft Ihren Fall und macht Ihnen ein Angebot' : 'Prüft und gibt frei. Festpreis ' + eur2(preis(o)) + ' inkl. 19% USt, Rückfragen inklusive') + '</span></span></button>'; }).join('') +
      (eigeneK ? '' : '<button type="button" class="opt" data-act="wahl" data-v="eigen" aria-pressed="' + (w === 'eigen') + '"><i class="dot" aria-hidden="true"></i><span><b>Mein eigener Steuerberater</b><span>Sie bekommen die vorbereitete Anlage V und alle Unterlagen als Datenpaket</span></span></button>');
    var gew = kanzleien.filter(function (o) { return o.id === w; })[0];
    var mandatText = gew ? 'Ich beauftrage ' + gew.name + ' mit der Prüfung und Erstellung der Anlage V für die Wohnung ' + A.akte.objekt_bezeichnung + ' für das Steuerjahr ' + A.akte.vz + ' auf Grundlage meiner Angaben und Unterlagen. ' +
      (sf ? 'Die Kanzlei macht mir zuerst ein Angebot. Ein Auftrag kommt erst zustande, wenn ich das Angebot annehme.' : 'Vergütung: Festpreis ' + eur2(preis(gew)) + ' einschließlich 19% Umsatzsteuer, abweichend von der gesetzlichen Vergütung nach der Steuerberatervergütungsverordnung (Vergütungsvereinbarung in Textform nach § 4 StBVV). Rückfragen der Kanzlei zur Anlage V sind enthalten. Stellt sich nach der Freigabe der Anlage V heraus, dass meine Angaben falsch oder unvollständig waren, berechnet die Kanzlei für jede Korrektur ' + eur2(C.korrekturPauschale || 49) + ' einschließlich Umsatzsteuer. Fehler des Portals korrigiert sie ohne Aufpreis. Nicht enthalten sind die Einkommensteuererklärung und die Übermittlung an das Finanzamt. Die Rechnung stellt die Kanzlei direkt an mich.') : '';
    return '<div class="stack">' + vorschau + zusammenfassungHtml() +
      '<fieldset class="stack-s" style="border:0;padding:0;margin:0"><legend class="h3" style="margin-bottom:8px">Wer soll Ihre Anlage V prüfen?</legend><p class="small muted" style="margin-bottom:8px">' + (eigeneK ? 'Ihre Kanzlei hat Sie zu Wohnnetto eingeladen und prüft Ihre Anlage V.' : A.vorschlag ? 'Wir haben Ihnen eine Kanzlei vorgeschlagen. Sie können frei wechseln' + (A.akte.vertrieb_id ? ', und Ihr Vertrieb erfährt nicht, wen Sie wählen.' : '.') : 'Sie wählen frei.' + (A.akte.vertrieb_id ? ' Ihr Vertrieb erfährt nicht, wen Sie wählen.' : '')) + '</p>' + opts + '</fieldset>' +
      (w ? '<div class="card pad stack">' +
        (w === 'eigen' ? '<label class="check"><input type="checkbox" id="c1"> <span>Ich möchte die vorbereitete Anlage V und meine Unterlagen als Datenpaket für meinen Steuerberater.</span></label>' :
          '<details class="help" open><summary>Auftrag und Vergütung</summary><p>' + esc(mandatText) + '</p></details><label class="check"><input type="checkbox" id="c1"> <span>' + (sf ? 'Ich bitte um ein Angebot zu den genannten Bedingungen.' : 'Ich erteile den Auftrag zu diesen Bedingungen.') + '</span></label>') +
        '<label class="check"><input type="checkbox" id="c0"> <span>Ich habe meine Angaben geprüft. Sie sind vollständig und richtig.' + (w !== 'eigen' && !sf ? ' <span class="muted">Korrekturen nach der Freigabe wegen falscher oder fehlender Angaben kosten ' + eur2(C.korrekturPauschale || 49) + ' je Korrektur.</span>' : '') + '</span></label>' +
        '<label class="check"><input type="checkbox" id="c2"> <span>Ich habe die <a href="datenschutz.html" target="_blank" rel="noopener">Datenschutzhinweise</a> gelesen.</span></label>' +
        (A.akte.vertrieb_id ? '<label class="check"><input type="checkbox" id="c3"> <span>Mein Vertrieb darf sehen, dass der Steuerservice läuft. <span class="muted">Freiwillig, ohne Zahlen und ohne Kanzleiname.</span></span></label>' : '') +
        (w !== 'eigen' && !sf ? belegeFehlenHtml() + kontoBelegHinweis() : '') +
        '<button class="btn gold block" type="button" data-act="beauftragen"' + (w !== 'eigen' && !sf && belegeFehlen().length ? ' disabled aria-describedby="belegFehlt"' : '') + '>' + (w === 'eigen' ? 'Datenpaket erstellen' : sf ? 'Angebot anfordern' : 'Verbindlich beauftragen') + '</button></div>' : '') + '</div>';
  }

  /* Speichern */
  var speichern = debounce(async function () {
    var el = $('#saved'); if (el) { el.className = 'saved'; el.textContent = 'Speichert …'; }
    try {
      var d = A.daten;
      q(await sb.from('akte_daten').update({ eingabe: d.eingabe, stammdaten: d.stammdaten, fallcheck: d.fallcheck, erledigt: d.erledigt }).eq('akte_id', A.akte.id));
      if (el) { el.className = 'saved ok'; el.textContent = 'Gespeichert'; }
    } catch (e) { if (el) { el.className = 'saved'; el.textContent = 'Nicht gespeichert'; } fehler(e); }
  }, 600);
  var KZF = [{ p: 'eingabe.objekt.lfdNr', l: 'Laufende Nummer der Anlage V', t: 'num' }, { p: 'stammdaten.steuernummer', l: 'Steuernummer', t: 'text' }];
  function feldDef(p) { var all = [].concat(F.wohnung, F.miete, F.finanzierung, F.hausgeld, F.person, F.partner, F.einkommen, VRF, KZF); return all.filter(function (f) { return f.p === p; })[0]; }
  function pruefeFeld(input, final) {
    var f = feldDef(input.dataset.p) || { t: input.dataset.t, p: input.dataset.p };
    var box = input.closest('.field'), msg = box && box.querySelector('.errmsg');
    var r = f.t === 'select' || f.t === 'date' ? { v: input.value || null } : wert(f, input.value);
    if (r.err) { if (final) { box.classList.add('err'); input.setAttribute('aria-invalid', 'true'); msg.textContent = r.err; } return { ok: false, f: f }; }
    if (final && f.req && !(f.nurKauf && ohneKauf() && input.closest('#fAbs')) && (r.v == null)) { box.classList.add('err'); input.setAttribute('aria-invalid', 'true'); msg.textContent = 'Bitte ausfüllen.'; return { ok: false, f: f, v: r.v }; }
    box.classList.remove('err'); input.removeAttribute('aria-invalid'); msg.textContent = '';
    return { ok: true, f: f, v: r.v };
  }

  /* ---------- Vertrieb ---------- */
  var VSTAT = { eingeladen: ['Eingeladen', 'c-grey'], angenommen: ['Einladung angenommen', 'c-info'], aktiv: ['Steuerservice aktiv', 'c-gold'], erledigt: ['Erledigt', 'c-ok'] };
  async function viewVertrieb() {
    laden();
    try {
      var rows = q(await sb.rpc('vertrieb_akten'));
      var org = meineOrg('vertrieb');
      mount('<div class="wrap stack">' + kopfBild('vertrieb', '<span class="eyebrow">' + esc(org ? org.name : 'Vertrieb') + '</span><h1 class="title">Ihre Käufer</h1><div class="row" style="margin-top:6px"><a class="btn gold" href="#/vertrieb/neu">+ Käufer übergeben</a></div>', 'klein') +
        (rows.length ? (function () {
          var an = rows.filter(function (a) { return a.status !== 'eingeladen'; }).length, fe = rows.filter(function (a) { return a.status === 'erledigt'; }).length;
          return '<div class="kpis"><div class="card kpi"><strong>' + rows.length + '</strong><span>übergeben</span></div><div class="card kpi"><strong>' + an + '</strong><span>angenommen, ' + Math.round(an / rows.length * 100) + '%</span></div><div class="card kpi dark"><strong>' + fe + '</strong><span>erledigt</span></div></div>';
        })() : '') + vertriebAnsprech() +
        (rows.length ? '<div class="card tw"><table><thead><tr><th>Akte</th><th>Käufer</th><th>Wohnung</th><th>Jahr</th><th>Unterlagen</th><th>Status</th></tr></thead><tbody>' +
          rows.map(function (a) { var s = VSTAT[a.status] || [a.status, 'c-grey']; return '<tr><td class="mono small">' + esc(a.nummer) + '</td><td><b>' + esc(a.kaeufer_name) + '</b><br><span class="tiny">' + esc(a.kaeufer_email) + '</span></td><td>' + esc(a.objekt_bezeichnung) + '</td><td class="num">' + a.vz + '</td><td class="num">' + a.dokumente + '</td><td><span class="chip ' + s[1] + '">' + s[0] + '</span></td></tr>'; }).join('') + '</tbody></table></div>' :
          '<div class="card empty"><div class="ill" aria-hidden="true"></div><h2 class="h2">Noch keine Käufer übergeben</h2><p class="muted" style="max-width:46ch">Am besten direkt nach dem Notartermin. Das dauert zwei Minuten, die Unterlagen haben Sie ja schon.</p><a class="btn" href="#/vertrieb/neu">Ersten Käufer übergeben</a></div>') +
        '<div class="note info"><span class="ic" aria-hidden="true">i</span><span><b>Datenwand</b>Sie sehen nur, ob Ihr Käufer die Einladung angenommen hat. Steuerdaten, Ergebnisse und die gewählte Kanzlei sehen Sie nicht. Den Status „Steuerservice aktiv“ sehen Sie nur, wenn Ihr Käufer zustimmt.</span></div></div>', 'Ihre Käufer');
    } catch (e) { fehler(e); }
  }
  function vertriebAnsprech() {
    var p = C && C.ansprechpartner; if (!p) return '';
    return '<section class="card ansprech gross" aria-label="Ihr Ansprechpartner"><img class="avatar xl" src="' + esc(p.bild) + '" alt="' + esc(p.name) + '" loading="lazy" decoding="async"><div class="stack-s"><span class="eyebrow">Ihr Ansprechpartner im Pilotprogramm</span><b class="a-name">' + esc(p.name) + '</b><span class="a-rolle">' + esc(p.titel + ', ' + p.firma) + '</span><p class="small muted" style="max-width:52ch">Fragen zum Ablauf, zur Übergabe Ihrer Käufer oder zum Rechner beantwortet Ihnen ' + esc(p.name) + ' persönlich.</p><div class="row"><a class="btn sec sm" href="mailto:' + esc(p.mail) + '?subject=' + encodeURIComponent('Wohnnetto Pilotprogramm') + '">E-Mail schreiben</a></div></div></section>';
  }
  var VNEU = { eingabe: {}, files: [] };
  function viewVertriebNeu(modus) {
    var kz = modus === 'kanzlei';
    VNEU = { eingabe: { erwerb: { afaMethode: 'linear' } }, files: [] };
    var jahr = new Date().getFullYear();
    var kauf = F.wohnung.filter(function (f) { return !f.neubau && !f.bestand && !f.wenn && ['eingabe.objekt.adresse', 'eingabe.objekt.plz', 'eingabe.objekt.ort', 'eingabe.objekt.grundsteuerAz', 'eingabe.erwerb.afaMethode'].indexOf(f.p) < 0; });
    var mk = function (f) { var g = Object.assign({}, f, { req: f.req && /kaufpreis|uebergang|kaufvertrag/.test(f.p) ? 1 : 0, p: f.p }); return feldHtml(g, { eingabe: VNEU.eingabe }, null, 'v' + f.p.replace(/\W/g, '_')); };
    mount('<div class="wrap narrow stack"><a class="link small" href="' + (kz ? '#/kanzlei">← Alle Fälle' : '#/vertrieb">← Ihre Käufer') + '</a>' + kopfBild('uebergabe', kz ? '<span class="eyebrow">Bestandsmandat</span><h1 class="title">Mandant einladen</h1>' : '<span class="eyebrow">Übergabe</span><h1 class="title">Käufer übergeben</h1>', 'schritt') +
      '<p class="lead">' + (kz ? 'Tragen Sie ein, was Sie aus der Vorjahreserklärung schon kennen. Ihr Mandant pflegt den Rest im Laufe des Jahres, und am Ende liegt die Anlage V zur Prüfung bei Ihnen. Alles außer Name, E-Mail und Wohnung ist freiwillig.' : 'Was Sie hier eintragen, muss Ihr Käufer nicht mehr suchen. Alles außer Name, E-Mail und Wohnung ist freiwillig.') + '</p>' +
      '<form class="stack" id="fUeb" data-modus="' + (kz ? 'kanzlei' : 'vertrieb') + '" novalidate>' +
      '<section class="card pad stack"><h2 class="h3">' + (kz ? 'Mandant' : 'Käufer') + '</h2><div class="grid2">' +
      '<div class="field"><label for="u_name">Name</label><div class="inp"><input id="u_name" required autocomplete="off"></div><span class="errmsg"></span></div>' +
      '<div class="field"><label for="u_mail">E-Mail</label><div class="inp"><input id="u_mail" type="email" inputmode="email" required autocomplete="off"></div><span class="errmsg"></span></div></div>' +
      '<div class="grid2"><div class="field"><label for="u_obj">Wohnung</label><div class="inp"><input id="u_obj" required placeholder="Leipzig, Musterstraße 12, WE 7"></div><span class="errmsg"></span></div>' +
      '<div class="field"><label for="u_vz">Steuerjahr</label><div class="inp"><select id="u_vz">' + [jahr - 1, jahr, jahr + 1].map(function (y) { return '<option' + (y === jahr ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select></div></div></div></section>' +
      '<section class="card pad stack"><h2 class="h3">Kauf</h2>' + kauf.map(mk).join('') + feldHtml(Object.assign({}, feldDef('eingabe.erwerb.afaMethode')), { eingabe: VNEU.eingabe }, null, 'v_afa') + '</section>' +
      '<section class="card pad stack"><h2 class="h3">Miete und Finanzierung</h2><div class="grid2">' + [F.miete[0], F.miete[1], F.finanzierung[0], F.finanzierung[1]].map(function (f) { return feldHtml(Object.assign({}, f, { req: 0 }), { eingabe: VNEU.eingabe }, null, 'v' + f.p.replace(/\W/g, '_')); }).join('') + '</div>' + feldHtml(Object.assign({}, F.finanzierung[4], { req: 0 }), { eingabe: VNEU.eingabe }, null, 'v_gb') + '</section>' +
      (kz ? '<p class="small muted">Unterlagen lädt Ihr Mandant nach der Anmeldung selbst hoch.</p>' : '<section class="card pad stack"><h2 class="h3">Unterlagen</h2><p class="small muted">Kaufvertrag, Kaufpreisaufteilung, Mietvertrag, Darlehensvertrag. PDF, bis 20 MB je Datei.</p>' +
      '<div class="drop" id="drop"><p class="small"><b>Dateien hierher ziehen</b> oder <label class="link" style="cursor:pointer">auswählen<input type="file" class="sr" id="u_files" accept="application/pdf,image/*" multiple></label></p></div><ul class="docs" id="u_list"></ul></section>') +
      '<label class="check"><input type="checkbox" id="u_ok"> <span>' + (kz ? 'Mein Mandant ist damit einverstanden, dass ich ihn zu Wohnnetto einlade und die bekannten Daten dort hinterlege.' : 'Mein Käufer hat in die Weitergabe seiner Kaufunterlagen an Wohnnetto eingewilligt.') + '</span></label>' +
      '<div class="savebar"><div class="inner"><button class="btn" type="submit">' + (kz ? 'Einladen' : 'Übergeben') + '</button><a class="btn ghost" href="' + (kz ? '#/kanzlei' : '#/vertrieb') + '">Abbrechen</a></div></div></form></div>', kz ? 'Mandant einladen' : 'Käufer übergeben');
  }
  function vListe() {
    var ul = $('#u_list'); if (!ul) return;
    ul.innerHTML = VNEU.files.map(function (x, i) {
      return '<li><span class="ic" aria-hidden="true">' + esc((x.file.name.split('.').pop() || '').slice(0, 4).toUpperCase()) + '</span><span style="flex:1;min-width:0" class="small">' + esc(x.file.name) + '</span><div class="inp" style="width:220px"><select data-act="vTyp" data-i="' + i + '" aria-label="Art der Unterlage">' + DOKTYPEN.map(function (t) { return '<option value="' + t.k + '"' + (x.typ === t.k ? ' selected' : '') + '>' + t.t + '</option>'; }).join('') + '</select></div><button class="btn ghost sm" type="button" data-act="vEntf" data-i="' + i + '">Entfernen</button></li>';
    }).join('');
  }
  function rateTyp(n) { n = n.toLowerCase(); if (/kaufpreisauf|aufteilung/.test(n)) return 'kaufpreisaufteilung'; if (/kauf|notar.*vertrag|urkunde/.test(n)) return 'kaufvertrag'; if (/miet/.test(n)) return 'mietvertrag'; if (/darlehen|kredit|finanz/.test(n)) return 'darlehensvertrag'; if (/grundschuld/.test(n)) return 'notar_grundschuld'; if (/wirtschaftsplan|hausgeld/.test(n)) return 'wirtschaftsplan'; if (/zins/.test(n)) return 'zinsbescheinigung'; return 'sonstiges'; }
  function kanzleiEinladungText(name, mail, kanzlei) {
    var link = location.origin + location.pathname + '?mail=' + encodeURIComponent(mail);
    return 'Hallo ' + name.split(' ')[0] + ',\n\nfür Ihre vermietete Wohnung nutzen wir ab sofort Wohnnetto. Dort tragen Sie Mieten, Hausgeld und Belege im Laufe des Jahres ein, und wir haben am Jahresende alles für Ihre Anlage V beisammen. Was wir aus dem Vorjahr kennen, haben wir schon hinterlegt.\n\nSo geht es los:\n1. Öffnen Sie ' + link + '\n2. Melden Sie sich mit dieser E-Mail-Adresse an, Sie bekommen einen Code.\n3. Prüfen und ergänzen Sie die Angaben.\n\nIhre Daten sehen nur Sie und wir.\n\nViele Grüße\n' + (kanzlei || '');
  }
  function einladungText(name, mail) {
    var link = location.origin + location.pathname + '?mail=' + encodeURIComponent(mail);
    return 'Hallo ' + name.split(' ')[0] + ',\n\nherzlichen Glückwunsch zu Ihrer Wohnung. Damit die Steuerersparnis bei Ihnen ankommt, haben wir Ihre Kaufunterlagen an Wohnnetto übergeben. Dort ist Ihre Anlage V schon zum großen Teil vorbereitet, eine Steuerkanzlei prüft sie und gibt sie frei.\n\nSo geht es los:\n1. Öffnen Sie ' + link + '\n2. Melden Sie sich mit dieser E-Mail-Adresse an, Sie bekommen einen Code.\n3. Prüfen und ergänzen Sie Ihre Angaben, das dauert etwa zehn Minuten.\n\nIhre Steuerdaten sehen nur Sie und die Kanzlei, die Sie wählen.\n\nViele Grüße';
  }

  /* ---------- Kanzlei ---------- */
  var KTAB = 'pruefen';
  async function viewKanzlei() {
    laden();
    try {
      var akten = q(await sb.from('akte').select('id,nummer,kaeufer_name,objekt_bezeichnung,vz,status,updated_at,kanzlei_id,akte_pruefung(pruefzeit_sek,freigabe_am)').order('updated_at', { ascending: true }));
      var kOrg = meineOrg('kanzlei'), kTest = S.verwaltung ? (S.orgs.filter(function (o) { return o.intern && o.typ === 'kanzlei'; })[0] || {}).id : null;
      akten = akten.filter(function (a) { return a.kanzlei_id && ((kOrg && a.kanzlei_id === kOrg.id) || a.kanzlei_id === kTest); });
      // Fälle, in denen die letzte Nachricht vom Käufer kommt
      var neuMsg = {};
      if (akten.length) { try { var nm = await sb.from('nachricht').select('akte_id,von_rolle,created_at').in('akte_id', akten.map(function (a) { return a.id; })).order('created_at'); (nm.data || []).forEach(function (m) { neuMsg[m.akte_id] = m.von_rolle === 'kaeufer'; }); } catch (x) { } }
      var mitNeu = akten.filter(function (a) { return neuMsg[a.id]; });
      var gruppen = { pruefen: ['in_pruefung'], rueckfrage: ['rueckfrage'], sonderfall: ['sonderfall'], fertig: ['freigegeben', 'abgeschlossen'] };
      var zahl = function (g) { return akten.filter(function (a) { return gruppen[g].indexOf(a.status) >= 0; }).length; };
      var fertig = akten.filter(function (a) { return gruppen.fertig.indexOf(a.status) >= 0 && a.akte_pruefung && a.akte_pruefung.pruefzeit_sek; });
      var schnitt = fertig.length ? fertig.reduce(function (s, a) { return s + a.akte_pruefung.pruefzeit_sek; }, 0) / fertig.length : 0;
      var liste = akten.filter(function (a) { return gruppen[KTAB].indexOf(a.status) >= 0; });
      var org = meineOrg('kanzlei');
      var offeneJahre = akten.map(function (a) { return a.vz; }).filter(function (v, i, l) { return l.indexOf(v) === i && jahrFrei(v) === false; }).sort();
      var jahrHinweis = offeneJahre.length ? '<div class="hint gelb"><b>Steuerjahr ' + offeneJahre.join(' und ') + ' noch nicht freigeschaltet</b><span>Sie können diese Fälle schon prüfen und Rückfragen stellen. Freigeben geht erst, wenn die Zeilen der Anlage V mit dem endgültigen amtlichen Vordruck abgeglichen sind. Wir melden uns, sobald es so weit ist.</span></div>' : '';
      var einl = []; try { var er = await sb.rpc('kanzlei_einladungen'); if (!er.error) einl = er.data || []; } catch (x) { }
      var EST = { eingeladen: ['Eingeladen', 'c-grey'], in_erfassung: ['Trägt ein', 'c-info'], beauftragt: ['Beauftragt', 'c-ok'], anders_entschieden: ['Anders entschieden', 'c-grey'] };
      var einlHtml = einl.length ? '<section class="card pad stack" aria-labelledby="einlh"><h2 class="h3" id="einlh">Eingeladene Mandanten</h2><div class="tw"><table><thead><tr><th>Akte</th><th>Mandant</th><th>Wohnung</th><th>Jahr</th><th>Eingeladen</th><th>Stand</th></tr></thead><tbody>' +
        einl.map(function (a) { var st = EST[a.status] || [a.status, 'c-grey']; return '<tr><td class="mono small">' + esc(a.nummer) + '</td><td><b>' + esc(a.kaeufer_name) + '</b><br><span class="tiny">' + esc(a.kaeufer_email) + '</span></td><td>' + esc(a.objekt_bezeichnung) + '</td><td class="num">' + a.vz + '</td><td class="small">' + dDE(a.created_at) + '</td><td><span class="chip ' + st[1] + '">' + st[0] + '</span></td></tr>'; }).join('') +
        '</tbody></table></div><p class="tiny">Sobald Ihr Mandant beauftragt, steht der Fall oben unter „Zu prüfen“.</p></section>' : '';
      mount('<div class="wrap stack"><div class="row" style="align-items:flex-end"><div class="stack-s"><span class="eyebrow">' + esc(org ? org.name : 'Kanzlei') + '</span><h1 class="title">Fälle</h1></div><span class="spacer"></span><a class="btn gold sm" href="#/kanzlei/neu">+ Mandant einladen</a>' + (C.datevExport ? '<a class="btn ghost sm" href="#/kanzlei/datev">DATEV-Einstellungen</a>' : '') + '</div>' + jahrHinweis +
        (mitNeu.length ? '<div class="hint gelb"><b>' + (mitNeu.length === 1 ? 'Neue Nachricht von einem Käufer' : mitNeu.length + ' neue Nachrichten von Käufern') + '</b><span>' + mitNeu.map(function (a) { return '<a class="link" href="#/kanzlei/' + a.id + '">' + esc(a.kaeufer_name || a.nummer) + ', ' + esc(a.objekt_bezeichnung) + '</a>'; }).join('<br>') + '</span></div>' : '') +
        '<div class="kpis"><div class="card kpi dark"><strong>' + zahl('pruefen') + '</strong><span>warten auf Prüfung</span></div><div class="card kpi"><strong>' + zahl('rueckfrage') + '</strong><span>Rückfrage beim Käufer</span></div><div class="card kpi"><strong>' + zahl('fertig') + '</strong><span>freigegeben</span></div><div class="card kpi"><strong>' + (schnitt ? mmss(schnitt) : '0:00') + '</strong><span>Prüfzeit im Schnitt, Minuten</span></div></div>' +
        '<div class="card pad"><div class="tabs" role="tablist">' + [['pruefen', 'Zu prüfen'], ['rueckfrage', 'Rückfrage'], ['sonderfall', 'Sonderfälle'], ['fertig', 'Freigegeben']].map(function (t) { return '<button role="tab" type="button" data-act="ktab" data-v="' + t[0] + '" aria-selected="' + (KTAB === t[0]) + '">' + t[1] + ' <span class="muted">' + zahl(t[0]) + '</span></button>'; }).join('') + '</div>' +
        (liste.length ? '<div class="tw"><table><thead><tr><th>Akte</th><th>Käufer</th><th>Wohnung</th><th>Jahr</th><th>Seit</th><th class="r">Prüfzeit</th></tr></thead><tbody>' +
          liste.map(function (a) { return '<tr class="click" data-act="fallOeffnen" data-id="' + a.id + '" tabindex="0"><td class="mono small">' + esc(a.nummer) + '</td><td><b>' + esc(a.kaeufer_name) + '</b>' + (neuMsg[a.id] ? ' <span class="chip c-warn">Neue Nachricht</span>' : '') + '</td><td>' + esc(a.objekt_bezeichnung) + '</td><td class="num">' + a.vz + '</td><td class="small">' + dDE(a.updated_at) + '</td><td class="r mono small">' + (a.akte_pruefung && a.akte_pruefung.pruefzeit_sek ? mmss(a.akte_pruefung.pruefzeit_sek) : '') + '</td></tr>'; }).join('') + '</tbody></table></div>' :
          '<div class="empty"><div class="ill" aria-hidden="true"></div><p class="muted">Hier ist gerade nichts.</p></div>') + (liste.length ? '<p class="tiny" style="margin-top:12px">Tastatur: <b class="mono">J</b> und <b class="mono">K</b> blättern, <b class="mono">Enter</b> öffnet den Fall.</p>' : '') + '</div>' + einlHtml + '</div>', 'Fälle');
    } catch (e) { fehler(e); }
  }
  function kopierKnopf(betrag, zeile, mitVorzeichen) {
    var n = Math.round(Number(betrag) || 0), wert = String(mitVorzeichen ? n : Math.abs(n));
    return '<button class="kopier" type="button" data-act="kopieren" data-wert="' + wert + '" aria-label="Zeile ' + esc(zeile) + ' kopieren, ' + wert + ' Euro" title="' + wert + ' kopieren"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8" fill="none" stroke="currentColor" stroke-width="2"/></svg></button>';
  }
  async function kopieren(b) {
    var wert = b.dataset.wert;
    try { await navigator.clipboard.writeText(wert); }
    catch (e) {
      var t = document.createElement('textarea'); t.value = wert; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0';
      document.body.appendChild(t); t.select(); try { document.execCommand('copy'); } catch (e2) { } t.remove();
    }
    document.querySelectorAll('.kopier.ok').forEach(function (x) { x.classList.remove('ok'); });
    b.classList.add('ok'); var tr = b.closest('tr'); if (tr) tr.classList.add('kopiert');
    toast(wert + ' kopiert');
  }
  /* ---------- DATEV ---------- */
  var DATEV_ZEILEN = [['13', 'Mieteinnahmen Wohnung', 'E'], ['20', 'Umlagen', 'E'], ['21', 'Nachzahlungen und Erstattungen aus Nebenkosten', 'E'], ['25', 'Mieten für frühere Jahre, Kaution', 'E'], ['26', 'Garagen und Stellplätze', 'E'],
    ['33', 'AfA Gebäude', 'W'], ['36', 'Sonderabschreibung § 7b', 'W'], ['42', 'AfA bewegliche Wirtschaftsgüter', 'W'], ['46', 'Schuldzinsen', 'W'], ['49', 'Geldbeschaffungskosten', 'W'], ['55', 'Erhaltungsaufwand, sofort abziehbar', 'W'],
    ['58', 'Verteilte Erhaltung des Jahres', 'W'], ['60', 'Verteilte Erhaltung aus Vorjahren, Zeilen 60 bis 72', 'W'], ['73', 'Umgelegte Kosten', 'W'], ['76', 'Nicht umgelegte Kosten', 'W'], ['80', 'Sonstige Kosten', 'W']];
  function datevSchluessel(z) { var n = parseInt(z, 10); return n >= 60 && n <= 72 ? '60' : String(z); }
  function datevFeld(id, label, wert, attr, hinweis) {
    return '<div class="field"><label for="' + id + '">' + label + '</label><div class="inp"><input id="' + id + '" value="' + esc(wert == null ? '' : wert) + '" ' + (attr || '') + '></div>' + (hinweis ? '<span class="tiny muted">' + hinweis + '</span>' : '') + '<span class="errmsg"></span></div>';
  }
  async function viewDatev() {
    laden();
    try {
      var cfg = q(await sb.rpc('kanzlei_datev')) || {}, k = cfg.konten || {};
      mount('<div class="wrap narrow stack"><a class="link small" href="#/kanzlei">← Alle Fälle</a><div class="stack-s"><span class="eyebrow">Export</span><h1 class="title">DATEV-Einstellungen</h1></div>' +
        '<p class="lead">Nach der Freigabe lässt sich jeder Fall als Buchungsstapel für Kanzlei-Rechnungswesen herunterladen. Dafür braucht Wohnnetto Ihre Beraternummer und die Konten, auf die die Zeilen der Anlage V gebucht werden.</p>' +
        '<div class="note warn"><span class="ic" aria-hidden="true">!</span><span><b>Vorläufiges Format</b>Wir gleichen die Datei noch mit einer Beispieldatei aus Ihrem Rechnungswesen ab. Lesen Sie den ersten Export bitte in einem Testmandanten ein.</span></div>' +
        '<form class="stack" id="fDatev" novalidate><section class="card pad stack"><h2 class="h3">Kanzlei</h2><div class="grid2">' +
        datevFeld('d_berater', 'Beraternummer', cfg.beraternummer, 'class="mono" inputmode="numeric" maxlength="7" autocomplete="off"') +
        datevFeld('d_laenge', 'Sachkontenlänge', cfg.sachkontenlaenge || 4, 'class="mono" inputmode="numeric" maxlength="1"') +
        datevFeld('d_gegen', 'Gegenkonto', cfg.gegenkonto, 'class="mono" inputmode="numeric" maxlength="9"', 'Gegen dieses Konto wird jede Zeile gebucht, zum Beispiel ein Verrechnungskonto.') +
        datevFeld('d_skr', 'Kontenrahmen', cfg.skr, 'maxlength="12" placeholder="SKR 04"', 'Nur zur Information, wird nicht exportiert.') +
        '</div></section><section class="card pad stack"><h2 class="h3">Konten je Zeile der Anlage V</h2><div class="tw"><table><thead><tr><th>Zeile</th><th>Eintrag</th><th class="r">Konto</th></tr></thead><tbody>' +
        DATEV_ZEILEN.map(function (z) { return '<tr><td class="zl">' + z[0] + '</td><td>' + esc(z[1]) + '<div class="tiny muted">' + (z[2] === 'E' ? 'Einnahme, Haben' : 'Werbungskosten, Soll') + '</div></td><td class="r"><div class="inp" style="max-width:120px;margin-left:auto"><input class="mono" data-konto="' + z[0] + '" value="' + esc(k[z[0]] || '') + '" inputmode="numeric" maxlength="9" aria-label="Konto für Zeile ' + z[0] + '"></div></td></tr>'; }).join('') +
        '</tbody></table></div><p class="tiny">Zeilen ohne Betrag bleiben beim Export einfach weg. Fehlt ein Konto für eine Zeile mit Betrag, weist der Export darauf hin.</p></section>' +
        '<div class="savebar"><div class="inner"><button class="btn" type="submit">Speichern</button><a class="btn ghost" href="#/kanzlei">Zurück</a></div></div></form></div>', 'DATEV-Einstellungen');
    } catch (e) { fehler(e); }
  }
  function cp1252(str) {
    var map = { '€': 0x80, '‚': 0x82, '„': 0x84, '…': 0x85, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '–': 0x96, '—': 0x97, '−': 0x2D }, out = new Uint8Array(str.length);
    for (var i = 0; i < str.length; i++) { var c = str.charCodeAt(i); out[i] = c < 256 ? c : (map[str[i]] != null ? map[str[i]] : 0x3F); }
    return out;
  }
  function datevDatei(r, cfg, mandant, a) {
    var jetzt = new Date(), pad = function (n, l) { return String(n).padStart(l || 2, '0'); };
    var erzeugt = '' + jetzt.getFullYear() + pad(jetzt.getMonth() + 1) + pad(jetzt.getDate()) + pad(jetzt.getHours()) + pad(jetzt.getMinutes()) + pad(jetzt.getSeconds()) + pad(jetzt.getMilliseconds(), 3);
    var t = function (x) { return '"' + String(x == null ? '' : x).replace(/"/g, '""') + '"'; };
    var k = cfg.konten || {};
    var kopf = ['"EXTF"', 700, 21, '"Buchungsstapel"', 13, erzeugt, '', '"WN"', '"Wohnnetto"', '""', cfg.beraternummer, mandant, a.vz + '0101', cfg.sachkontenlaenge || 4, a.vz + '0101', a.vz + '1231', t(('Anlage V ' + a.nummer).slice(0, 30)), '""', 1, 0, 0, '"EUR"', '', '""', '', '', '""', '""', '', '', '""'];
    var spalten = ['Umsatz (ohne Soll/Haben-Kz)', 'Soll/Haben-Kennzeichen', 'WKZ Umsatz', 'Kurs', 'Basis-Umsatz', 'WKZ Basis-Umsatz', 'Konto', 'Gegenkonto (ohne BU-Schlüssel)', 'BU-Schlüssel', 'Belegdatum', 'Belegfeld 1', 'Belegfeld 2', 'Skonto', 'Buchungstext'];
    var zeilen = r.zeilen.filter(function (l) { return (l.art === 'E' || l.art === 'W') && l.betrag; }).map(function (l) {
      return [Math.abs(Number(l.betrag)).toFixed(2).replace('.', ','), t((l.art === 'E') !== (Number(l.betrag) < 0) ? 'H' : 'S'), t('EUR'), '', '', '', k[datevSchluessel(l.zeile)], cfg.gegenkonto, '', '3112', t(a.nummer), '', '', t(('Zeile ' + l.zeile + ' ' + l.feld).slice(0, 60))].join(';');
    });
    return [kopf.join(';'), spalten.join(';')].concat(zeilen).join('\r\n') + '\r\n';
  }
  async function datevExport() {
    var r = PDF_STAND && PDF_STAND.r, a = A.akte; if (!r || !a) return;
    var mandant = ($('#d_mandant') && $('#d_mandant').value || '').trim();
    if (!/^\d{1,5}$/.test(mandant)) { toast('Bitte die Mandantennummer eintragen, bis zu fünf Ziffern.', true); if ($('#d_mandant')) $('#d_mandant').focus(); return; }
    var cfg; try { cfg = q(await sb.rpc('kanzlei_datev')) || {}; } catch (e) { fehler(e); return; }
    var k = cfg.konten || {};
    var fehlt = r.zeilen.filter(function (l) { return (l.art === 'E' || l.art === 'W') && l.betrag && !k[datevSchluessel(l.zeile)]; }).map(function (l) { return l.zeile; });
    if (!cfg.beraternummer || !cfg.gegenkonto || fehlt.length) { toast('Bitte erst die DATEV-Einstellungen ergänzen' + (fehlt.length ? ', es fehlt ein Konto für Zeile ' + fehlt.join(', ') : '') + '.', true); location.hash = '#/kanzlei/datev'; return; }
    try { localStorage.setItem('wn_datev_mn_' + a.id, mandant); } catch (e) { }
    var blob = new Blob([cp1252(datevDatei(r, cfg, mandant, a))], { type: 'text/csv' });
    var url = URL.createObjectURL(blob), link = document.createElement('a');
    link.href = url; link.download = 'EXTF_Buchungsstapel_' + a.nummer + '_' + a.vz + '.csv'; document.body.appendChild(link); link.click(); link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    toast('Buchungsstapel heruntergeladen');
  }
  function datevKarte() {
    var mn = ''; try { mn = localStorage.getItem('wn_datev_mn_' + A.akte.id) || ''; } catch (e) { }
    return '<section class="card pad stack" aria-labelledby="dvh"><h2 class="h3" id="dvh">DATEV-Export</h2><div class="row" style="align-items:flex-end"><div class="field" style="max-width:190px;margin:0"><label for="d_mandant">Mandantennummer</label><div class="inp"><input id="d_mandant" class="mono" inputmode="numeric" maxlength="5" value="' + esc(mn) + '" autocomplete="off"></div></div><button class="btn sec" type="button" data-act="datev">Buchungsstapel herunterladen</button></div>' +
      '<p class="tiny">Beraternummer und Konten stehen in den <a class="link" href="#/kanzlei/datev">DATEV-Einstellungen</a>. Das Format ist vorläufig, lesen Sie den ersten Export bitte in einem Testmandanten ein.</p></section>';
  }
  var K = { quittiert: [] };
  async function viewFall(id) {
    laden();
    try {
      await akteLaden(id);
      K.quittiert = (A.pruefung && A.pruefung.quittiert) || [];
      fallRender();
      if (A.akte.status === 'in_pruefung') startTimer(id);
    } catch (e) { fehler(e); }
  }
  function fallRender() {
    var a = A.akte, sd = A.daten.stammdaten || {}, r = rechne(A.daten, a.vz, K.quittiert);
    var frei = a.status === 'freigegeben' || a.status === 'abgeschlossen';
    var res = frei && A.pruefung && A.pruefung.ergebnis ? A.pruefung.ergebnis : r;
    var editierbar = a.status === 'in_pruefung' || a.status === 'rueckfrage';
    var zeilen = res ? res.zeilen.filter(function (l) { return (l.art === 'E' || l.art === 'W') && l.betrag; }).map(function (l) {
      return '<tr><td class="zl">' + esc(l.zeile) + '</td><td>' + esc(l.feld) + '<div class="rw">' + esc(l.rechenweg || '') + '</div></td><td class="small muted">' + esc(l.quelle || '') + '</td><td class="r">' + (l.art === 'W' ? '−' : '') + nf0.format(l.betrag) + ' €</td><td class="kp">' + kopierKnopf(l.betrag, l.zeile, l.art === 'E') + '</td></tr>';
    }).join('') + '<tr class="sum"><td class="zl">85</td><td>Einkünfte aus Vermietung</td><td></td><td class="r">' + nf0.format(res.summen.ueberschuss) + ' €</td><td class="kp">' + kopierKnopf(res.summen.ueberschuss, '85', true) + '</td></tr>' +
      (res.summen.personB ? [['86A', 'Zurechnung ' + ([sd.vorname, sd.nachname].filter(Boolean).join(' ') || 'Person A'), res.summen.personA], ['86B', 'Zurechnung ' + ([(sd.partner || {}).vorname, (sd.partner || {}).nachname].filter(Boolean).join(' ') || 'Person B'), res.summen.personB]].map(function (x) { return '<tr><td class="zl">86</td><td>' + esc(x[1]) + '</td><td></td><td class="r">' + nf0.format(x[2]) + ' €</td><td class="kp">' + kopierKnopf(x[2], x[0], true) + '</td></tr>'; }).join('') : '') : '';
    var hinweise = res ? res.hinweise.filter(function (h) { return h.ampel !== 'ok' || true; }).map(function (h) {
      var q_ = K.quittiert.indexOf(h.id) >= 0;
      return '<div class="hint ' + h.ampel + '"><b>' + esc(h.titel) + '</b><span>' + esc(h.text) + '</span>' + (h.rechtsgrundlage ? '<span class="rg">' + esc(h.rechtsgrundlage) + '</span>' : '') +
        (h.ampel === 'rot' && editierbar ? '<label class="check" style="padding:4px 0 0"><input type="checkbox" data-act="quitt" data-id="' + h.id + '"' + (q_ ? ' checked' : '') + '> <span class="small">Geprüft, Freigabe trotzdem möglich</span></label>' : '') + '</div>';
    }).join('') : '<p class="small">Die Berechnung braucht noch Angaben.</p>';
    var korr = editierbar ? '<details class="card pad"><summary class="h3" style="cursor:pointer">Werte korrigieren</summary><form class="stack" id="fKorr" novalidate onsubmit="return false" style="margin-top:14px"><div class="grid2">' +
      ['eingabe.erwerb.gebaeudeanteil', 'eingabe.erwerb.afaMethode', 'eingabe.erwerb.kaufpreis', 'eingabe.erwerb.nebenkosten', 'eingabe.erwerb.fertigJahr', 'eingabe.erwerb.baubeginn', 'eingabe.miete.kaltMonat', 'eingabe.miete.umlagenMonat', 'eingabe.finanzierung.darlehen.0.zinsenLautBescheinigung', 'eingabe.finanzierung.geldbeschaffungskosten', 'eingabe.hausgeld.monat', 'eingabe.hausgeld.umlagefaehigMonat', 'eingabe.hausgeld.ruecklageMonat', 'eingabe.erwerb.ruecklageImKaufpreis', 'eingabe.objekt.wohnflaeche', 'eingabe.erwerb.sonderAfA7b', 'eingabe.erwerb.bauantrag', 'eingabe.erwerb.eh40qng', 'eingabe.erwerb.rndGutachten', 'eingabe.erwerb.restnutzungsdauer', 'eingabe.erwerb.bodenrichtwert', 'eingabe.erwerb.grundstueckQm', 'eingabe.erwerb.meaZaehler', 'stammdaten.steuernummer', 'eingabe.objekt.lfdNr', 'eingabe.objekt.grundsteuerAz', 'eingabe.objekt.plz', 'eingabe.objekt.ort'].map(function (p) { var f = Object.assign({}, feldDef(p)); delete f.h; return feldHtml(f, A.daten, null, 'k' + p.replace(/\W/g, '_')); }).join('') +
      '</div><p class="tiny" id="saved" aria-live="polite">Änderungen werden gespeichert und protokolliert.</p></form></details>' : '';
    var blockiert = res && res.freigabe && !res.freigabe.moeglich;
    var jahrZu = jahrFrei(a.vz) === false;
    if (res) PDF_STAND = { r: res, frei: frei };
    mount('<div class="wrap stack"><a class="link small" href="#/kanzlei">← Alle Fälle</a>' +
      '<div class="row" style="align-items:flex-end"><div class="stack-s"><span class="eyebrow">' + esc(a.nummer) + ', Anlage V ' + a.vz + '</span><h1 class="title">' + esc(a.kaeufer_name) + '</h1><span class="muted">' + esc(a.objekt_bezeichnung) + '</span></div><span class="spacer"></span>' + statusChip(a.status) + (a.status === 'in_pruefung' ? '<span class="timer" id="timer">Prüfzeit ' + mmss((A.pruefung && A.pruefung.pruefzeit_sek) || 0) + '</span>' : '') + '</div>' +
      '<div class="split"><div class="stack">' +
      '<section class="card pad stack"><h2 class="h3">Anlage V ' + a.vz + (frei ? ', freigegeben' : ', Entwurf') + '</h2><div class="tw"><table><thead><tr><th>Zeile</th><th>Position und Rechenweg</th><th>Quelle</th><th class="r">Betrag</th><th class="kp"><span class="sr">Kopieren</span></th></tr></thead><tbody>' + zeilen + '</tbody></table></div><p class="tiny">Mit dem Kopierknopf landet der Betrag in vollen Euro in der Zwischenablage. Einnahmen und Werbungskosten kommen ohne Vorzeichen, ein Verlust in Zeile 85 mit Minus.</p>' +
      (res && res.freibetrag && res.freibetrag.freibetrag ? '<p class="small">Freibetrag ' + res.freibetrag.jahr + ': <b>' + eur(res.freibetrag.freibetrag) + '</b>' + (res.freibetrag.steuerwirkungMonat ? ', Wirkung rund ' + eur(res.freibetrag.steuerwirkungMonat) + ' im Monat' : '') + '</p>' : '') + '</section>' +
      '<section class="card pad stack"><h2 class="h3">Allgemeine Angaben</h2>' + '<div class="tw"><table><thead><tr><th>Zeile</th><th>Angabe</th><th>Wert</th></tr></thead><tbody>' +
      allgemeineAngaben(A.daten, a, res).map(function (z) { return '<tr><td class="zl">' + z[0] + '</td><td>' + esc(z[1]) + '</td><td>' + (z[2] ? esc(z[2]) : '<span class="muted">nicht erfasst</span>') + '</td></tr>'; }).join('') + '</tbody></table></div></section>' +
      belegeKanzleiHtml() + korr + rndPruefHtml(res, editierbar) +
      (get(A.daten, 'eingabe.konto.bewegungen') ? '<section class="card pad stack"><h2 class="h3">Kontoauszug</h2><div id="kontoBox">' + kontoHtml(editierbar, false) + '</div></section>' : '') +
      '<section class="card pad stack"><h2 class="h3">Steuerpflichtige Person</h2><dl class="grid2 small" style="margin:0">' +
      [['Name', [sd.vorname, sd.nachname].filter(Boolean).join(' ')], ['Geburtsdatum', dDE(sd.geburtsdatum)], ['Anschrift', [sd.strasse, [sd.plz, sd.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ')], ['Steuer-ID', sd.steuerId], ['Finanzamt', sd.finanzamt], ['Steuernummer', sd.steuernummer]].concat((A.daten.fallcheck || {}).eigentum === 'ehe' && sd.partner ? [['Ehepartner', [sd.partner.vorname, sd.partner.nachname].filter(Boolean).join(' ')], ['Steuer-ID Ehepartner', sd.partner.steuerId]] : []).filter(function (x) { return x[1] || ['Geburtsdatum', 'Steuer-ID', 'Steuer-ID Ehepartner', 'Steuernummer'].indexOf(x[0]) < 0; }).map(function (x) { return '<div><dt class="muted">' + x[0] + '</dt><dd style="margin:0"' + (x[0] === 'Steuer-ID' ? ' class="mono"' : '') + '>' + esc(x[1] || 'nicht angegeben') + '</dd></div>'; }).join('') + '</dl>' +
      (A.mandat ? '<p class="tiny">Mandat vom ' + dDE(A.mandat.vereinbart_am) + ', Festpreis ' + eur2(A.mandat.verguetung_brutto) + ' brutto</p>' : '') + '</section>' +
      '</div><div class="stack">' +
      '<section class="card pad stack" aria-labelledby="hw"><h2 class="h3" id="hw">Hinweise der Prüfung</h2>' + hinweise + '</section>' +
      '<section class="card pad stack"><h2 class="h3">Unterlagen</h2>' + dokListe(A.docs, false) + '</section>' +
      '<section class="card pad stack"><h2 class="h3">Nachrichten</h2>' + (nachrichtenHtml(A.msgs, 'kanzlei') || '<p class="small muted">Noch keine Nachrichten.</p>') +
      (['in_pruefung', 'rueckfrage', 'sonderfall', 'freigegeben', 'abgeschlossen'].indexOf(a.status) >= 0 ? '<form class="stack" id="fFrage"><div class="field"><label for="frage">' + (a.status === 'sonderfall' ? 'Nachricht oder Angebot an den Käufer' : a.status === 'in_pruefung' || a.status === 'rueckfrage' ? 'Rückfrage an den Käufer' : 'Nachricht an den Käufer') + '</label><textarea class="ta" id="frage" rows="3" required></textarea></div><button class="btn sec" type="submit"' + (a.status === 'rueckfrage' ? ' disabled' : '') + '>Senden</button></form>' : '') + '</section>' +
      (a.status === 'in_pruefung' ? '<div class="card pad stack"><button class="btn gold block" type="button" data-act="freigeben"' + (blockiert || jahrZu ? ' disabled' : '') + '>Anlage V freigeben</button>' + (jahrZu ? '<p class="tiny">' + jahrGesperrtText(a.vz) + '</p>' : blockiert ? '<p class="tiny">Erst alle roten Hinweise prüfen und abhaken.</p>' : '<p class="tiny">Der Käufer bekommt die Anlage V und die Zahlen für den Freibetrag. Ihre Freigabe wird mit Datum und Rechenstand gespeichert.</p>') + '</div>' : '') +
      (frei && res && C.datevExport ? datevKarte() : '') +
      (frei && A.pruefung ? '<div class="row"><button class="btn sec" type="button" data-act="pdf">PDF der Anlage V</button></div><div class="note ok"><span class="ic" aria-hidden="true">✓</span><span><b>Freigegeben am ' + dDE(A.pruefung.freigabe_am) + '</b>Prüfzeit ' + mmss(A.pruefung.pruefzeit_sek) + ' Minuten. Rechenkern ' + esc(A.pruefung.kern_version || '') + '.</span></div>' : '') +
      '</div></div></div>', a.kaeufer_name);
  }
  var RND_PUNKTE = [
    ['vorliegend', 'Gutachten liegt vollständig vor und betrifft genau dieses Gebäude'],
    ['gutachter', 'Gutachter ist sachkundig, zum Beispiel öffentlich bestellt, zertifiziert oder vergleichbar qualifiziert'],
    ['stichtag', 'Stichtag des Gutachtens passt zur Anschaffung'],
    ['zustand', 'Zustand des Gebäudes ist erfasst, möglichst mit Besichtigung vor Ort'],
    ['herleitung', 'Restnutzungsdauer ist nachvollziehbar hergeleitet, etwa aus Bauteilen und Modernisierung']
  ];
  function rndPruefHtml(res, edit) {
    if (!res || !res.afa || !res.afa.rnd) return '';
    var rp = get(A.daten, 'eingabe.erwerb.rndPruefung') || {}, gut = A.docs.filter(function (d) { return d.typ === 'rnd_gutachten'; });
    return '<section class="card pad stack" aria-labelledby="rndh"><h2 class="h3" id="rndh">Gutachten zur Restnutzungsdauer</h2>' +
      '<p class="small">Restnutzungsdauer laut Gutachten ' + res.afa.rnd + ' Jahre, daraus ' + nf2.format(Math.round(res.afa.satz * 10000) / 100) + '% AfA im Jahr. ' + (gut.length ? 'Das Gutachten liegt bei den Unterlagen.' : 'Das Gutachten ist noch nicht hochgeladen.') + '</p>' +
      (gut.length ? '<div class="row">' + gut.map(function (d) { return '<button class="btn ghost sm" type="button" data-act="dokOeffnen" data-pfad="' + esc(d.pfad) + '">' + esc(d.dateiname) + ' öffnen</button>'; }).join('') + '</div>' : '') +
      '<div class="stack-s">' + RND_PUNKTE.map(function (p) { return '<label class="check"><input type="checkbox" data-act="rndPunkt" data-k="' + p[0] + '"' + (rp[p[0]] ? ' checked' : '') + (edit ? '' : ' disabled') + '> <span>' + esc(p[1]) + '</span></label>'; }).join('') + '</div>' +
      '<p class="tiny">Erst wenn alle fünf Punkte abgehakt sind, verschwindet der rote Hinweis. Ihre Prüfung wird mit dem Fall gespeichert.</p></section>';
  }
  function startTimer(id) {
    stopTimer(); S.pruefAkte = id; S.pruefStart = Date.now();
    var basis = (A.pruefung && A.pruefung.pruefzeit_sek) || 0, gemeldet = 0;
    S.timer = setInterval(function () {
      if (document.hidden) return;
      var lauf = Math.round((Date.now() - S.pruefStart) / 1000);
      var el = $('#timer'); if (el) el.textContent = 'Prüfzeit ' + mmss(basis + lauf);
      if (lauf - gemeldet >= 30) { var d = lauf - gemeldet; gemeldet = lauf; sb.rpc('kanzlei_pruefzeit', { p_akte: id, p_sek: d }).then(function () { }); }
    }, 1000);
    S._timerRest = function () { var lauf = Math.round((Date.now() - S.pruefStart) / 1000); var d = lauf - gemeldet; gemeldet = lauf; if (d > 0) return sb.rpc('kanzlei_pruefzeit', { p_akte: id, p_sek: d }).then(function () { }); };
  }
  function stopTimer() { var p = null; if (S.timer) { clearInterval(S.timer); S.timer = null; if (S._timerRest) p = S._timerRest(); S._timerRest = null; } return Promise.resolve(p); }
  var korrSpeichern = debounce(async function () {
    var el = $('#saved'); if (el) el.textContent = 'Speichert …';
    try { q(await sb.from('akte_daten').update({ eingabe: A.daten.eingabe, stammdaten: A.daten.stammdaten || {} }).eq('akte_id', A.akte.id)); var y = window.scrollY; fallRender(); window.scrollTo(0, y); var e2 = $('#saved'); if (e2) e2.textContent = 'Gespeichert und neu gerechnet'; var d = $('details.card'); if (d) d.open = true; }
    catch (e) { fehler(e); }
  }, 700);

  /* ---------- Verwaltung ---------- */
  async function viewAdmin() {
    laden();
    try {
      var r = await Promise.all([sb.from('organisation').select('*').order('typ'), sb.from('team_einladung').select('*').order('created_at', { ascending: false }), sb.rpc('admin_uebersicht'), sb.from('profil').select('email,name,rolle,organisation_id').neq('rolle', 'kaeufer')]);
      var orgs = q(r[0]), einl = q(r[1]), ueb = q(r[2]) || [], team = q(r[3]) || [];
      var anfr = []; try { var ar = await sb.rpc('anfragen_liste'); if (!ar.error) anfr = ar.data || []; } catch (x) { }
      var anfrNeu = anfr.filter(function (a) { return a.status === 'neu'; }).length;
      var anfrHtml = '<section class="card pad stack" id="anfragen" aria-labelledby="anfh"><div class="row"><h2 class="h3" id="anfh">Anfragen von der Website</h2><span class="spacer"></span><span class="chip ' + (anfrNeu ? 'c-gold' : 'c-grey') + '">' + anfrNeu + ' neu</span></div>' +
        (anfr.length ? '<ul class="docs">' + anfr.map(function (a) {
          return '<li><span style="flex:1;min-width:0"><b class="small">' + esc(a.name) + (a.firma ? ', ' + esc(a.firma) : '') + '</b><br><span class="tiny"><a class="link" href="mailto:' + esc(a.email) + '">' + esc(a.email) + '</a>' + (a.telefon ? ', ' + esc(a.telefon) : '') + ', ' + dDE(a.created_at) + '</span>' + (a.nachricht ? '<br><span class="small">' + esc(a.nachricht) + '</span>' : '') + '</span>' +
            '<div class="inp" style="width:150px"><select data-act="anfrStatus" data-id="' + a.id + '" aria-label="Stand der Anfrage von ' + esc(a.name) + '">' + [['neu', 'Neu'], ['in_arbeit', 'In Arbeit'], ['erledigt', 'Erledigt']].map(function (o) { return '<option value="' + o[0] + '"' + (a.status === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div></li>';
        }).join('') + '</ul>' : '<p class="small muted">Noch keine Anfragen. Das Formular steht auf der Landingpage im Abschnitt Kontakt.</p>') + '</section>';
      S.orgs = orgs;
      await jahreLaden();
      var jetztJ = new Date().getFullYear();
      var jliste = (S.jahre || []).slice();
      [jetztJ - 1, jetztJ].forEach(function (y) { if (!jliste.some(function (j) { return j.jahr === y; })) jliste.push({ jahr: y, freigegeben: false }); });
      jliste.sort(function (a, b) { return a.jahr - b.jahr; });
      var jOffen = jliste.filter(function (j) { return !j.freigegeben; });
      var jahreHtml = '<section class="card pad stack" id="steuerjahre" aria-labelledby="sjh"><div class="row"><h2 class="h3" id="sjh">Steuerjahre</h2><span class="spacer"></span><span class="chip ' + (jOffen.length ? 'c-gold' : 'c-ok') + '">' + (jOffen.length ? jOffen.length + ' offen' : 'alles abgeglichen') + '</span></div>' +
        '<p class="small">Die Zeilen der Anlage V ändern sich von Jahr zu Jahr teilweise. Erfassen können Kunden in jedem Jahr, freigeben kann die Kanzlei ein Jahr aber erst, wenn es hier freigeschaltet ist.</p>' +
        '<div class="tw"><table><thead><tr><th>Jahr</th><th>Stand</th><th>Abgeglichen</th><th>Notiz</th></tr></thead><tbody>' + jliste.map(function (j) {
          return '<tr><td class="num"><b>' + j.jahr + '</b></td><td><span class="chip ' + (j.freigegeben ? 'c-ok">Freigeschaltet' : 'c-gold">Abgleich offen') + '</span></td><td class="small">' + (j.freigegeben ? esc(j.geprueft_von || '') + (j.geprueft_am ? ', ' + dDE(j.geprueft_am) : '') : '–') + '</td><td class="small muted">' + esc(j.notiz || '') + '</td></tr>';
        }).join('') + '</tbody></table></div>' +
        jOffen.map(function (j) {
          return '<details class="card pad"><summary class="h3" style="cursor:pointer">Steuerjahr ' + j.jahr + ' freischalten</summary><form class="stack" id="fJahr" data-jahr="' + j.jahr + '" novalidate style="margin-top:14px">' +
            '<p class="small">Das geht erst, wenn der amtliche Vordruck Anlage V ' + j.jahr + ' endgültig vorliegt. Meist ist das zu Beginn des Folgejahres der Fall. Bitte vorher mit Marvin oder Florian abstimmen und die Review-Liste ergänzen.</p>' +
            '<label class="check"><input type="checkbox" id="j_z" required> <span class="small">Jede Zeile im Portal stimmt mit dem endgültigen Vordruck Anlage V ' + j.jahr + ' und der Anleitung dazu überein.</span></label>' +
            '<label class="check"><input type="checkbox" id="j_a" required> <span class="small">Geänderte Zeilennummern sind im Rechenkern, in der Anlage-V-Ansicht, im PDF und in der DATEV-Zuordnung angepasst.</span></label>' +
            '<div class="grid2"><div class="field"><label for="j_von">Abgeglichen von</label><div class="inp"><input id="j_von" required placeholder="Marvin Bauer"></div></div>' +
            '<div class="field"><label for="j_notiz">Notiz (freiwillig)</label><div class="inp"><input id="j_notiz" placeholder="z. B. Zeile 21 neu, Rest unverändert"></div></div></div>' +
            '<button class="btn gold" type="submit">Steuerjahr ' + j.jahr + ' freischalten</button></form></details>';
        }).join('') + '</section>';
      var jahrErinnerung = jOffen.length ? '<div class="hint gelb"><b>Erinnerung: Anlage V ' + jOffen.map(function (j) { return j.jahr; }).join(' und ') + ' noch nicht abgeglichen</b><span>Bevor die Kanzleien Fälle aus diesem Jahr freigeben können, müssen die Zeilen mit dem endgültigen amtlichen Vordruck abgeglichen werden. <button type="button" class="link" data-act="zuJahren" style="background:none;border:0;padding:0;font:inherit;cursor:pointer">Zu den Steuerjahren</button></span></div>' : '';
      var oname = function (id) { var o = orgs.filter(function (x) { return x.id === id; })[0]; return o ? o.name : '–'; };
      var akten = ueb.filter(function (u) { return u.status; }).reduce(function (s, u) { return s + u.anzahl; }, 0);
      var em = String(S.profil.email || ''), at = em.indexOf('@'), alias = function (r) { return at > 0 ? em.slice(0, at).split('+')[0] + '+' + r + em.slice(at) : r; };
      var rollen = [['kaeufer', 'Kapitalanleger', 'Wohnung anlegen, Daten eintragen, Netto-Plus sehen, Kanzlei beauftragen.'], ['vertrieb', 'Vertrieb', 'Käufer übergeben und sehen, wer die Einladung angenommen hat.'], ['kanzlei', 'Kanzlei', 'Fälle prüfen, Rückfragen stellen, Anlage V freigeben.']];
      var probe = '<section class="hero"><span class="eyebrow">Ansichten ausprobieren</span><h2 class="h2" style="color:#fff">So sieht es für Ihre Kunden aus</h2>' +
        '<p class="small">Die Vorschau zeigt jede Ansicht mit Beispieldaten, gespeichert wird nichts. Mit „Selbst eingeben“ arbeiten Sie mit Ihrem eigenen Zugang in der jeweiligen Rolle und speichern echt. Dafür gibt es einen internen Testvertrieb und eine interne Testkanzlei, die Kunden nicht sehen.</p>' +
        '<div class="grid3">' + rollen.map(function (r) { return '<div class="stack-s" style="background:#222;border-radius:16px;padding:16px"><b style="color:var(--y)">' + r[1] + '</b><span class="small">' + r[2] + '</span><div class="row"><a class="btn sm" href="' + ({ kaeufer: '#/wohnungen', vertrieb: '#/vertrieb', kanzlei: '#/kanzlei' })[r[0]] + '">' + (r[0] === 'kanzlei' ? (S.profil.rolle === 'kanzlei' ? 'Meine Fälle' : 'Selbst prüfen') : 'Selbst eingeben') + '</a><a class="btn sec sm" href="?demo=' + r[0] + '#/" target="_blank" rel="noopener">Vorschau öffnen</a></div></div>'; }).join('') + '</div></section>';
      mount('<div class="wrap stack"><div class="stack-s"><span class="eyebrow">Betrieb</span><h1 class="title">Verwaltung</h1><p class="muted">Hier legen Sie Vertriebe und Kanzleien an und laden Mitarbeiter ein. Steuerdaten sind hier nicht sichtbar.</p></div>' + jahrErinnerung + anfrHtml + jahreHtml + probe +
        '<div class="kpis"><div class="card kpi"><strong>' + orgs.filter(function (o) { return o.typ === 'vertrieb'; }).length + '</strong><span>Vertriebe</span></div><div class="card kpi"><strong>' + orgs.filter(function (o) { return o.typ === 'kanzlei'; }).length + '</strong><span>Kanzleien</span></div><div class="card kpi"><strong>' + team.length + '</strong><span>Teammitglieder</span></div></div>' +
        '<div class="split"><section class="card pad stack"><h2 class="h3">Organisationen</h2><div class="tw"><table><thead><tr><th>Name</th><th>Typ</th><th>Ort</th></tr></thead><tbody>' + orgs.map(function (o) { return '<tr><td><b>' + esc(o.name) + '</b></td><td>' + esc(o.typ) + '</td><td class="small">' + esc(o.anschrift || '') + '</td></tr>'; }).join('') + '</tbody></table></div>' +
        '<form class="stack" id="fOrg"><h3 class="h3">Neue Organisation</h3><div class="grid2"><div class="field"><label for="o_name">Name</label><div class="inp"><input id="o_name" required></div></div><div class="field"><label for="o_typ">Typ</label><div class="inp"><select id="o_typ"><option value="vertrieb">Vertrieb</option><option value="kanzlei">Kanzlei</option><option value="hausverwaltung">Hausverwaltung</option></select></div></div></div><div class="field"><label for="o_ort">Anschrift oder Ort</label><div class="inp"><input id="o_ort"></div></div><button class="btn sec" type="submit">Anlegen</button></form></section>' +
        '<section class="card pad stack"><h2 class="h3">Team</h2><ul class="docs">' + team.map(function (t) { return '<li><span style="flex:1"><b class="small">' + esc(t.name || t.email) + '</b><br><span class="tiny">' + esc(t.email) + ', ' + esc(t.rolle) + ', ' + esc(oname(t.organisation_id)) + '</span></span><span class="chip c-ok">aktiv</span>' + (t.rolle !== 'admin' ? '<button class="btn ghost sm" type="button" data-act="anmeldelink" data-mail="' + esc(t.email) + '">Anmeldelink</button>' : '') + '</li>'; }).join('') +
        einl.filter(function (e) { return !team.some(function (t) { return String(t.email).toLowerCase() === String(e.email).toLowerCase(); }); }).map(function (e) { return '<li><span style="flex:1"><b class="small">' + esc(e.name || e.email) + '</b><br><span class="tiny">' + esc(e.email) + ', ' + esc(e.rolle) + ', ' + esc(oname(e.organisation_id)) + '</span></span><span class="chip c-grey">eingeladen</span><button class="btn ghost sm" type="button" data-act="anmeldelink" data-mail="' + esc(e.email) + '">Anmeldelink</button></li>'; }).join('') + '</ul>' +
        '<form class="stack" id="fTeam"><h3 class="h3">Mitarbeiter einladen</h3><p class="tiny">Die Person meldet sich danach einfach mit dieser E-Mail an und bekommt automatisch die Rolle.</p><div class="grid2"><div class="field"><label for="t_mail">E-Mail</label><div class="inp"><input id="t_mail" type="email" required></div></div><div class="field"><label for="t_name">Name</label><div class="inp"><input id="t_name"></div></div><div class="field"><label for="t_rolle">Rolle</label><div class="inp"><select id="t_rolle"><option value="vertrieb">Vertrieb</option><option value="kanzlei">Kanzlei</option><option value="hausverwaltung">Hausverwaltung</option><option value="admin">Verwaltung</option></select></div></div><div class="field"><label for="t_org">Organisation</label><div class="inp"><select id="t_org">' + orgs.map(function (o) { return '<option value="' + o.id + '">' + esc(o.name) + '</option>'; }).join('') + '</select></div></div></div><button class="btn sec" type="submit">Einladen</button></form></section></div></div>', 'Verwaltung');
    } catch (e) { fehler(e); }
  }
  function viewKonto() {
    var rn = { kaeufer: 'Kapitalanleger', vertrieb: 'Vertrieb', kanzlei: 'Kanzlei', admin: 'Verwaltung' }[S.profil.rolle] || '';
    mount('<div class="wrap narrow stack"><h1 class="title">Ihr Konto</h1><div class="card pad stack"><div class="row"><span class="tasks" style="display:contents"><span class="n" style="width:48px;height:48px;border-radius:16px;display:grid;place-items:center;background:var(--y);color:#111">' + ico('person') + '</span></span><span class="stack-s" style="gap:2px"><b>' + esc(S.profil.name || S.profil.email) + '</b><span class="small muted">' + esc(S.profil.email) + ', ' + rn + '</span></span></div></div>' +
      '<form class="card pad stack" id="fPwNeu" novalidate><h2 class="h3">Passwort für die Anmeldung</h2><p class="small">Freiwillig. Mit Passwort melden Sie sich an, ohne auf eine E-Mail zu warten. Der Code per E-Mail bleibt als zweiter Weg.' + (S.profil.rolle !== 'kaeufer' ? ' Der Code aus Ihrer Authenticator-App wird weiter abgefragt.' : '') + '</p>' +
      '<input type="email" autocomplete="username" value="' + esc(S.profil.email) + '" hidden>' +
      '<div class="grid2"><div class="field"><label for="pw1">Neues Passwort</label><div class="inp"><input id="pw1" type="password" autocomplete="new-password" minlength="10" required></div></div><div class="field"><label for="pw2">Wiederholen</label><div class="inp"><input id="pw2" type="password" autocomplete="new-password" minlength="10" required></div></div></div>' +
      '<span class="errmsg" id="pw_e" aria-live="polite"></span><div class="row"><button class="btn sec" type="submit">Passwort speichern</button><span class="tiny">Mindestens 10 Zeichen.</span></div></form>' +
      (C.googleMapsKey && luftbildErlaubt() ? '<div class="card pad row"><span class="small" style="flex:1">Das 3D-Luftbild Ihrer Wohnung ist eingeschaltet. Dafür lädt Ihr Browser Karten von Google.</span><button class="btn sec sm" type="button" data-act="luftbildAus">Ausschalten</button></div>' : '') +
      vertraegeKontoHtml() +
      '<div class="row small"><a class="link" href="impressum.html">Impressum</a><a class="link" href="datenschutz.html">Datenschutz</a><span class="spacer"></span><button class="btn sec" data-act="abmelden">Abmelden</button></div></div>', 'Konto');
  }

  /* ---------- Hochladen ---------- */
  function dateiname(n) { return n.normalize('NFKD').replace(/[^\w.\-]+/g, '_').slice(-80); }
  async function hochladen(files, typ, quelle, akteId) {
    var st = $('#uplStatus'); var ok = 0; hochladen.neu = [];
    for (var i = 0; i < files.length; i++) {
      var f = files[i];
      if (f.size > 20 * 1024 * 1024) { toast(f.name + ' ist größer als 20 MB.', true); continue; }
      if (st) st.textContent = 'Lädt ' + f.name + ' hoch …';
      var pfad = akteId + '/' + (crypto.randomUUID ? crypto.randomUUID() : Date.now() + '' + i) + '-' + dateiname(f.name);
      var up = await sb.storage.from('unterlagen').upload(pfad, f, { contentType: f.type || 'application/octet-stream', upsert: false });
      if (up.error) { fehler(up.error); continue; }
      var ins = await sb.from('dokument').insert({ akte_id: akteId, typ: typ, dateiname: f.name, pfad: pfad, groesse: f.size, quelle: quelle }).select('id').single();
      if (ins.error) { await sb.storage.from('unterlagen').remove([pfad]); fehler(ins.error); continue; }
      if (ins.data && ins.data.id) hochladen.neu.push({ id: ins.data.id, typ: typ, name: f.name });
      ok++;
    }
    if (st) st.textContent = ok ? ok + (ok === 1 ? ' Datei hochgeladen' : ' Dateien hochgeladen') : '';
    return ok;
  }

  /* ---------- Ereignisse ---------- */
  document.addEventListener('click', async function (e) {
    var b = e.target.closest('[data-act]'); if (!b || b.tagName === 'INPUT') return;
    var act = b.dataset.act;
    try {
      if (act === 'fWeiter') { fokusWeiter(); return; }
      if (act === 'fbAnfrage') { b.disabled = true; q(await sb.rpc('kaeufer_antworten', { p_akte: A.akte.id, p_text: FB_ANFRAGE })); toast('Anfrage an die Kanzlei gesendet'); viewAkte(A.akte.id); return; }
      if (act === 'fSprung') { if (FK) { FK.i = Math.max(0, Math.min(FK.steps.length - 1, +b.dataset.i)); fokusZeigen(true); } return; }
      if (act === 'fZurueck') {
        if (FK && FK.i > 0) { FK.i--; fokusZeigen(true); return; }
        var ai = ABS.findIndex(function (x) { return x.k === aktAbs; });
        location.hash = '#/akte/' + A.akte.id + (ai > 0 ? '/' + ABS[ai - 1].k : '');
        return;
      }
      if (act === 'fAlle') { viewAbschnitt._alle = true; route(); return; }
      if (act === 'aliasKopieren') { try { await navigator.clipboard.writeText(b.dataset.v); toast('Kopiert: ' + b.dataset.v); } catch (x) { toast(b.dataset.v); } return; }
      if (act === 'vertragLaden') { vertragLaden(b.dataset.dok); return; }
      if (act === 'abmelden') { stopTimer(); await sb.auth.signOut(); A = { akte: null, daten: null, docs: [], msgs: [], pruefung: null, mandat: null }; location.hash = '#/'; boot(); return; }
      if (act === 'pwModus') { $('#authBox').innerHTML = authPasswort(sessionStorageGet('op_mail') || ''); var pm = $('#pmail'); (pm.value ? $('#ppw') : pm).focus(); return; }
      if (act === 'codeModus') { $('#authBox').innerHTML = authSchritt1(sessionStorageGet('op_mail') || ''); $('#mail').focus(); return; }
      if (act === 'andereMail') { $('#authBox').innerHTML = authSchritt1(''); $('#mail').focus(); return; }
      if (act === 'neuerCode') { var m = sessionStorageGet('op_mail'); await codeSenden(m); toast('Neuer Code ist unterwegs.'); countdown(); return; }
      if (act === 'fc') {
        A.daten.fallcheck = A.daten.fallcheck || {}; A.daten.fallcheck[b.dataset.k] = b.dataset.v;
        var c = A.daten.fallcheck; c.sonderfall = !!sonderfall(c);
        set(A.daten, 'eingabe.objekt.nutzung', c.nutzung === 'fewo' ? 'fewo' : c.nutzung === 'kurz' ? 'kurzfristig' : 'dauer');
        set(A.daten, 'eingabe.objekt.anAngehoerige', c.nutzung === 'ang');
        set(A.daten, 'eingabe.objekt.denkmal', c.art === 'denkmal');
        if (c.verkauft !== 'ja' && get(A.daten, 'eingabe.erwerb.veraeussertUebergang')) set(A.daten, 'eingabe.erwerb.veraeussertUebergang', null);
        if (c.raeume !== 'teil' && get(A.daten, 'eingabe.objekt.eigengenutztQm')) set(A.daten, 'eingabe.objekt.eigengenutztQm', 0);
        if ((b.dataset.k === 'verkauft' && c.verkauft === 'ja') || (b.dataset.k === 'raeume' && c.raeume === 'teil')) { A.daten.erledigt = A.daten.erledigt || {}; A.daten.erledigt.wohnung = false; }
        set(A.daten, 'eingabe.objekt.gemeinschaft', c.eigentum === 'andere');
        if (b.dataset.k === 'eigentum') set(A.daten, 'eingabe.personen.anteilA', c.eigentum === 'ehe' ? (get(A.daten, 'eingabe.personen.anteilA') < 1 ? get(A.daten, 'eingabe.personen.anteilA') : 0.5) : 1);
        var vorher = FK ? FK.i : 0;
        $('#fAbs').innerHTML = fallcheckHtml(); $$('.fsegs').forEach(function (x) { x.remove(); });
        fokusInit('fallcheck', true);
        if (FK) { FK.i = vorher; fokusZeigen(false); var nb = $('[data-k="' + b.dataset.k + '"][data-v="' + b.dataset.v + '"]'); if (nb) nb.focus(); setTimeout(function () { if (FK && FK.i === vorher && FK.i < FK.steps.length - 1) { FK.i++; fokusZeigen(true); } }, 280); }
        speichern(); return;
      }
      if (act === 'mw') {
        var ja = b.dataset.v === 'ja'; set(A.daten, 'eingabe.miete.wechsel', ja);
        if (ja && !(get(A.daten, 'eingabe.miete.vertraege') || []).filter(Boolean).length) {
          var m0 = get(A.daten, 'eingabe.miete') || {}, u0 = String(get(A.daten, 'eingabe.erwerb.uebergang') || '');
          set(A.daten, 'eingabe.miete.vertraege', [{ von: u0.slice(0, 4) === String(A.akte.vz) ? u0 : A.akte.vz + '-01-01', kaltMonat: m0.kaltMonat, umlagenMonat: m0.umlagenMonat }]);
        }
        speichern(); mieteNeuZeichnen(1); return;
      }
      if (act === 'wk') {
        var jaK = b.dataset.v === 'ja'; set(A.daten, 'eingabe.weitereKosten', jaK);
        if (!jaK) {
          Object.keys(LISTEN).forEach(function (l) { var arr = get(A.daten, 'eingabe.' + l); if (Array.isArray(arr)) set(A.daten, 'eingabe.' + l, arr.filter(function (x) { if (!x) return false; var j = +String(x[LISTEN[l].dk] || '').slice(0, 4); return j && j < A.akte.vz; })); });
          set(A.daten, 'eingabe.sonstige', {}); set(A.daten, 'eingabe.sonstigeBelege', {}); set(A.daten, 'eingabe.fahrten', []);
        }
        speichern(); kostenNeuZeichnen(F.hausgeld.length + (jaK ? 1 : 0)); return;
      }
      if (act === 'fahrtPlus' || act === 'fahrtWeg') {
        var fa = (get(A.daten, 'eingabe.fahrten') || []).slice(); if (!fa.length) fa.push({});
        if (act === 'fahrtPlus') fa.push({}); else fa.splice(+b.dataset.i, 1);
        set(A.daten, 'eingabe.fahrten', fa); fahrtenRechnen(); speichern();
        kostenNeuZeichnen(F.hausgeld.length + 1 + listeIdx('erhaltung').length + listeIdx('wirtschaftsgueter').length);
        var ff = $('#f_fahrt' + (fa.length - 1) + 'datum'); if (ff) { ff.focus({ preventScroll: true }); ff.scrollIntoView({ block: 'center' }); } return;
      }
      if (act === 'listePlus') {
        var ll = b.dataset.l, ix = listeIdx(ll), last = ix[ix.length - 1];
        if (!get(A.daten, 'eingabe.' + ll + '.' + last)) set(A.daten, 'eingabe.' + ll + '.' + last, {});
        var arr2 = get(A.daten, 'eingabe.' + ll); set(A.daten, 'eingabe.' + ll + '.' + Math.max(arr2.length, last + 1), {});
        speichern();
        kostenNeuZeichnen(F.hausgeld.length + 1 + (ll === 'erhaltung' ? ix.length : listeIdx('erhaltung').length + ix.length)); return;
      }
      if (act === 'mwPlus') { var vs = get(A.daten, 'eingabe.miete.vertraege') || [], nn = Math.max(2, vs.length); set(A.daten, 'eingabe.miete.vertraege.' + nn, {}); speichern(); mieteNeuZeichnen(nn + 1); return; }
      if (act === 'luftbild') { luftbildSetzen(true); var lf = $('#luftbild'); if (lf) lf.innerHTML = '<div class="lb-frage"><span>Luftbild wird geladen …</span></div>'; luftbildStarten(); return; }
      if (act === 'luftbildAus') { luftbildSetzen(false); toast('Das Luftbild wird nicht mehr geladen.'); viewKonto(); return; }
      if (act === 'anmeldelink') {
        b.disabled = true; var alt = b.textContent; b.textContent = 'Wird erzeugt …';
        var fr = await sb.functions.invoke('anmeldelink', { body: { email: b.dataset.mail } });
        b.disabled = false; b.textContent = alt;
        if (fr.error) {
          var fm = 'Der Link konnte nicht erzeugt werden.';
          try { var fj = await fr.error.context.json(); if (fj && fj.error) fm = fj.error; } catch (x) { }
          toast(fm, true); return;
        }
        var link = location.origin + location.pathname + '?th=' + encodeURIComponent(fr.data.token_hash);
        var li = b.closest('li'), alt2 = li.nextElementSibling;
        if (alt2 && alt2.classList.contains('linkbox')) alt2.parentNode.removeChild(alt2);
        li.insertAdjacentHTML('afterend', '<li class="linkbox"><div class="note ok" style="width:100%"><span class="ic" aria-hidden="true">✓</span><span><b>Anmeldelink für ' + esc(fr.data.email) + '</b>Gilt eine Stunde und nur einmal. Schicken Sie ihn direkt an diese Person, zum Beispiel per WhatsApp. Es geht keine E-Mail raus.' +
          '<span class="row" style="margin-top:8px"><span class="inp" style="flex:1;min-width:0"><input readonly value="' + esc(link) + '" aria-label="Anmeldelink" onclick="this.select()"></span><button class="btn sm" type="button" data-act="aliasKopieren" data-v="' + esc(link) + '">Kopieren</button></span></span></div></li>');
        return;
      }
      if (act === 'vrNeu') { VR = vrNeu(); viewVorabrechnung(); return; }
      if (act === 'kfilter') { KFILTER = b.dataset.v; kontoAnzeigeNeu(); return; }
      if (act === 'kontoPrivat') {
        var kp = get(A.daten, 'eingabe.konto'), np = 0;
        kp.bewegungen.forEach(function (x) { if (!x.dup && x.kat === 'unklar') { x.kat = 'privat'; x.manuell = true; np++; } });
        toast(np + ' Zahlungen als privat markiert'); kontoGeaendert(); return;
      }
      if (act === 'kontoEntfernen') {
        if (b.dataset.sicher !== '1') { b.dataset.sicher = '1'; b.textContent = 'Wirklich entfernen?'; return; }
        set(A.daten, 'eingabe.konto', null); speichern(); KFILTER = 'alle'; kontoAnzeigeNeu(); toast('Kontoauszug entfernt'); return;
      }
      if (act === 'folgejahr') {
        b.disabled = true;
        var nvz = A.akte.vz + 1, obj0 = A.akte.objekt_bezeichnung;
        var vorh = (q(await sb.from('akte').select('id,vz,objekt_bezeichnung').eq('kaeufer_id', S.session.user.id)) || []).filter(function (x) { return x.vz === nvz && x.objekt_bezeichnung === obj0; })[0];
        if (vorh) { location.hash = '#/akte/' + vorh.id; return; }
        var nid0 = q(await sb.rpc('kaeufer_akte_anlegen', { p_objekt: obj0, p_vz: nvz }));
        var fcNeu = Object.assign({}, A.daten.fallcheck || {}); delete fcNeu.verkauft; fcNeu.sonderfall = sonderfall(fcNeu);
        q(await sb.from('akte_daten').update({ eingabe: folgejahrEingabe(A.daten.eingabe, A.akte.vz), stammdaten: A.daten.stammdaten || {}, fallcheck: fcNeu, erledigt: { wohnung: true, person: true } }).eq('akte_id', nid0));
        toast('Steuerjahr ' + nvz + ' angelegt. Kauf und Ihre Angaben sind übernommen.'); A.akte = null; location.hash = '#/akte/' + nid0; return;
      }
      if (act === 'absWeiter') {
        var k = b.dataset.k, fehl = [];
        $$('#fAbs [data-p]').forEach(function (inp) { var r = pruefeFeld(inp, true); if (!r.ok) fehl.push(r.f); });
        if (k === 'miete' && get(A.daten, 'eingabe.miete.wechsel') === true) {
          var v0 = (get(A.daten, 'eingabe.miete.vertraege') || []).filter(function (v) { return v && (v.von || v.kaltMonat != null); });
          if (!v0.length || v0.some(function (v) { return !v.von || v.kaltMonat == null; })) { toast('Bitte für jedes Mietverhältnis Beginn und Kaltmiete eintragen.', true); return; }
        }
        if (k === 'hausgeld') { var kp = kostenPruefen(); if (kp) { toast(kp, true); return; } }
        if (k === 'fallcheck') { if (!fcVollst(A.daten.fallcheck)) { toast('Bitte beantworten Sie alle Fragen.', true); return; } }
        if (k === 'unterlagen') { var fehlt = DOKTYPEN.filter(function (t) { return t.req && !A.docs.some(function (d) { return d.typ === t.k; }); }); if (fehlt.length && !b.dataset.trotzdem) { b.dataset.trotzdem = '1'; toast('Es fehlen noch: ' + fehlt.map(function (t) { return t.t; }).join(', ') + '. Nochmal tippen, um trotzdem weiterzugehen.', true); return; } }
        if (fehl.length) {
          $('#errsum').innerHTML = '<div class="note bad" role="alert" tabindex="-1" id="errbox"><span class="ic" aria-hidden="true">!</span><span><b>Bitte prüfen Sie ' + (fehl.length === 1 ? 'ein Feld' : fehl.length + ' Felder') + '</b>' + fehl.map(function (f) { return '<a href="#f_' + f.p.replace(/\W/g, '_') + '" class="link" style="display:block">' + esc(f.l || 'Betrag oder Datum') + '</a>'; }).join('') + '</span></div>';
          $('#errbox').focus(); return;
        }
        A.daten.erledigt = A.daten.erledigt || {}; A.daten.erledigt[k] = true;
        var adrNeu = String(get(A.daten, 'eingabe.objekt.adresse') || '').trim();
        if (k === 'wohnung' && adrNeu && adrNeu !== A.akte.objekt_bezeichnung) { try { var ru = await sb.rpc('kaeufer_objekt_umbenennen', { p_akte: A.akte.id, p_objekt: adrNeu }); if (!ru.error) A.akte.objekt_bezeichnung = adrNeu; } catch (x) { } }
        q(await sb.from('akte_daten').update({ eingabe: A.daten.eingabe, stammdaten: A.daten.stammdaten, fallcheck: A.daten.fallcheck, erledigt: A.daten.erledigt }).eq('akte_id', A.akte.id));
        var i = ABS.findIndex(function (x) { return x.k === k; });
        toast(ABS[i].t + ' erledigt. Noch ' + Math.max(0, 7 - fortschritt()) + ' von 7.');
        var naechste = ABS.slice(i + 1).filter(function (x) { return !absFertig(x.k); })[0];
        if (A.akte.status === 'rueckfrage') { location.hash = '#/akte/' + A.akte.id; return; }
        location.hash = '#/akte/' + A.akte.id + (naechste && (naechste.k !== 'auftrag' || fortschritt() >= 7) ? '/' + naechste.k : '');
        return;
      }
      if (act === 'wahl') { A.daten._wahl = b.dataset.v; $('#fAbs').innerHTML = auftragHtml(); var nb2 = $('[data-act="wahl"][data-v="' + b.dataset.v + '"]'); if (nb2) nb2.focus(); return; }
      if (act === 'beauftragen') {
        if (!$('#c0').checked || !$('#c1').checked || !$('#c2').checked) { toast('Bitte bestätigen Sie Ihre Angaben, den Auftrag und die Datenschutzhinweise.', true); return; }
        if (!fcVollst(A.daten.fallcheck)) { toast('Bitte beantworten Sie zuerst alle Fragen bei „Passt Ihr Fall?“.', true); location.hash = '#/akte/' + A.akte.id + '/fallcheck'; return; }
        b.disabled = true; b.textContent = 'Wird gesendet …';
        var w = A.daten._wahl;
        var st = q(await sb.rpc('kaeufer_beauftragen', { p_akte: A.akte.id, p_wahl: w === 'eigen' ? 'eigen' : 'kanzlei', p_kanzlei: w === 'eigen' ? null : w, p_status_an_vertrieb: !!($('#c3') && $('#c3').checked), p_text_version: C.textVersionMandat }));
        toast(st === 'eigener_stb' ? 'Ihr Datenpaket ist bereit.' : st === 'sonderfall' ? 'Anfrage an die Kanzlei gesendet.' : 'Auftrag erteilt. Die Kanzlei prüft jetzt.');
        A.akte = null; location.hash = '#/akte/' + A.daten.akte_id; return;
      }
      if (act === 'dokOeffnen') { var w2 = window.open('', '_blank'); var s = q(await sb.storage.from('unterlagen').createSignedUrl(b.dataset.pfad, 120)); if (w2) w2.location = s.signedUrl; else location.href = s.signedUrl; return; }
      if (act === 'belegWeg') {
        if (b.dataset.sicher !== '1') { b.dataset.sicher = '1'; b.textContent = 'Wirklich entfernen?'; return; }
        var bk = b.dataset.b, bd = A.docs.filter(function (d) { return d.id === b.dataset.id; })[0];
        q(await sb.from('dokument').delete().eq('id', b.dataset.id)); if (bd) await sb.storage.from('unterlagen').remove([bd.pfad]);
        A.docs = A.docs.filter(function (d) { return d.id !== b.dataset.id; });
        set(A.daten, belegPfad(bk), (get(A.daten, belegPfad(bk)) || []).filter(function (x) { return x !== b.dataset.id; })); speichern(); belegNeuZeichnen(bk); toast('Beleg entfernt'); return;
      }
      if (act === 'dokLoeschen') {
        if (b.dataset.sicher !== '1') { b.dataset.sicher = '1'; b.textContent = 'Wirklich löschen?'; return; }
        q(await sb.from('dokument').delete().eq('id', b.dataset.id)); await sb.storage.from('unterlagen').remove([b.dataset.pfad]); toast('Gelöscht'); viewAbschnitt(A.akte.id, 'unterlagen'); return;
      }
      if (act === 'pdf') { pdfLaden(); return; }
      if (act === 'kopieren') { kopieren(b); return; }
      if (act === 'datev') { datevExport(); return; }
      if (act === 'auslesen') { var dk = A.docs.filter(function (d) { return d.id === b.dataset.id; })[0]; if (dk) auslesen(dk.id, dk.typ, dk.dateiname); return; }
      if (act === 'ocrZu') { ocrSchliessen(); return; }
      if (act === 'ocrUebernehmen') { ocrUebernehmen(); return; }
      if (act === 'drucken') { window.print(); if (A.akte && A.akte.status === 'freigegeben') sb.rpc('kaeufer_abschliessen', { p_akte: A.akte.id }).then(function () { }); return; }
      if (act === 'zuJahren') { var sj = document.getElementById('steuerjahre'); if (sj) { sj.scrollIntoView({ behavior: 'smooth' }); var dd = sj.querySelector('details'); if (dd) dd.open = true; } return; }
      if (act === 'ktab') { KTAB = b.dataset.v; viewKanzlei(); return; }
      if (act === 'fallOeffnen') { location.hash = '#/kanzlei/' + b.dataset.id; return; }
      if (act === 'freigeben') {
        var r = rechne(A.daten, A.akte.vz, K.quittiert);
        if (!r || !r.freigabe.moeglich) { toast('Erst alle roten Hinweise prüfen.', true); return; }
        if (jahrFrei(A.akte.vz) === false) { toast(jahrGesperrtText(A.akte.vz), true); return; }
        b.disabled = true; b.textContent = 'Wird freigegeben …';
        await stopTimer();
        q(await sb.rpc('kanzlei_freigeben', { p_akte: A.akte.id, p_ergebnis: JSON.parse(JSON.stringify(r)), p_kern_version: Kern.version, p_quittiert: K.quittiert }));
        toast('Freigegeben. Der Käufer sieht jetzt seine Anlage V.'); viewFall(A.akte.id); return;
      }
      if (act === 'vEntf') { VNEU.files.splice(+b.dataset.i, 1); vListe(); return; }
    } catch (err) { fehler(err); b.disabled = false; }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.matches('tr.click')) e.target.click(); });
  document.addEventListener('keydown', function (e) {
    if (FK && e.key === 'Enter' && e.target.matches('#fAbs input')) { e.preventDefault(); fokusWeiter(); }
  });
  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    var rows = $$('tr.click'); if (!rows.length) return;
    var i = rows.indexOf(document.activeElement);
    if (e.key === 'j' || e.key === 'ArrowDown') { e.preventDefault(); rows[Math.min(rows.length - 1, i + 1)].focus(); }
    else if (e.key === 'k' || e.key === 'ArrowUp') { e.preventDefault(); rows[Math.max(0, i - 1)].focus(); }
  });

  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t.matches('#fAbs [data-p], #fKorr [data-p]')) {
      var r = pruefeFeld(t, false);
      if (r.ok) { set(A.daten, t.dataset.p, r.v); if (t.closest('#fKorr')) korrSpeichern(); else speichern();
        if (t.dataset.p.indexOf('eingabe.fahrten.') === 0) fahrtenRechnen();
        if (t.dataset.p.indexOf('eingabe.sonstige.') === 0) { var bz = $('[data-beleg="' + t.dataset.p.slice(8) + '"]'); if (bz) bz.hidden = !(r.v > 0); } }
    }
    if (t.matches('#fUeb [data-p]')) { var r2 = pruefeFeld(t, false); if (r2.ok) set(VNEU, t.dataset.p, r2.v); }
    if (t.matches('#fVR [data-p]')) { var r3 = pruefeFeld(t, false); if (r3.ok) { set(VR, t.dataset.p, r3.v); vrAktualisieren(); } }
  });
  document.addEventListener('focusout', function (e) {
    var t = e.target;
    if (!(t.matches && t.matches('[data-p]'))) return;
    var leer = !String(t.value || '').trim();
    var r = pruefeFeld(t, !leer);
    if (r.ok && r.v != null && ['eur', 'pct', 'num'].indexOf(t.dataset.t) >= 0) t.value = anzeige(r.f, r.v);
  });
  document.addEventListener('change', async function (e) {
    var t = e.target;
    try {
      if (t.matches('#fVR select[data-p]')) { set(VR, t.dataset.p, t.value || null); vrAktualisieren(); return; }
      if (t.matches('select[data-p]')) { var r = pruefeFeld(t, false); if (t.closest('#fUeb')) set(VNEU, t.dataset.p, r.v); else { set(A.daten, t.dataset.p, r.v); if (t.closest('#fKorr')) korrSpeichern(); else speichern();
        if (t.dataset.p.indexOf('eingabe.fahrten.') === 0) fahrtenRechnen();
        if (t.dataset.p.indexOf('eingabe.sonstige.') === 0) { var bz = $('[data-beleg="' + t.dataset.p.slice(8) + '"]'); if (bz) bz.hidden = !(r.v > 0); } } }
      if (t.matches('[data-act="belegUp"]')) {
        var bu = t.dataset.b, bn = await hochladen(t.files, 'sonstiges', 'kaeufer', A.akte.id);
        if (bn) {
          set(A.daten, belegPfad(bu), (get(A.daten, belegPfad(bu)) || []).concat(hochladen.neu.map(function (x) { return x.id; }))); speichern();
          var bdd = await sb.from('dokument').select('*').eq('akte_id', A.akte.id).order('created_at'); A.docs = bdd.data || [];
          toast(bn === 1 ? 'Beleg hochgeladen' : bn + ' Belege hochgeladen');
        }
        belegNeuZeichnen(bu); return;
      }
      if (t.matches('[data-act="upload"]')) {
        var n = await hochladen(t.files, t.dataset.typ, 'kaeufer', A.akte.id); t.value = '';
        if (n) {
          toast(n === 1 ? 'Datei hochgeladen' : n + ' Dateien hochgeladen');
          var neu = (hochladen.neu || []).filter(function (x) { return LESBAR[x.typ] && !/\.(csv|xml|heic)$/i.test(x.name); });
          if (aktAbs === 'unterlagen') await viewAbschnitt(A.akte.id, 'unterlagen');
          else { var dd = await sb.from('dokument').select('*').eq('akte_id', A.akte.id).order('created_at'); A.docs = dd.data || []; var rd = $('#rndDok'); if (rd) rd.textContent = 'Hochgeladen: ' + A.docs.filter(function (d) { return d.typ === 'rnd_gutachten'; }).map(function (d) { return d.dateiname; }).join(', '); }
          if (S.ocr && neu.length && ['eingeladen', 'in_erfassung', 'rueckfrage'].indexOf(A.akte.status) >= 0) auslesen(neu[0].id, neu[0].typ, neu[0].name);
        }
      }
      if (t.id === 'u_files') { Array.prototype.forEach.call(t.files, function (f) { VNEU.files.push({ file: f, typ: rateTyp(f.name) }); }); t.value = ''; vListe(); }
      if (t.matches('[data-act="vTyp"]')) VNEU.files[+t.dataset.i].typ = t.value;
      if (t.matches('[data-act="anfrStatus"]')) sb.rpc('anfrage_status', { p_id: t.dataset.id, p_status: t.value }).then(function (x) { if (x.error) fehler(x.error); else toast('Gespeichert'); });
      if (t.matches('[data-act="rndPunkt"]')) { set(A.daten, 'eingabe.erwerb.rndPruefung.' + t.dataset.k, t.checked ? true : null); kontoKanzleiSpeichern(); }
      if (t.matches('[data-act="kontoDatei"]')) { var fl = Array.prototype.slice.call(t.files); t.value = ''; await kontoImport(fl); }
      var kx = get(A.daten || {}, 'eingabe.konto');
      if (kx && t.matches('[data-act="kat"]')) { var bk = kx.bewegungen[+t.dataset.i]; bk.kat = t.value; bk.manuell = true; kontoGeaendert(); }
      if (kx && t.matches('[data-act="kzj"]')) { kx.bewegungen[+t.dataset.i].zj = +t.value; kontoGeaendert(); }
      if (kx && t.matches('[data-act="kontoUebernehmen"]')) { kx.uebernehmen = t.checked; kontoGeaendert(); }
      if (kx && t.matches('[data-act="saldo"]')) { var ns = parseNum(t.value); kx.dateien[+t.dataset.f][t.dataset.w] = ns == null || isNaN(ns) ? null : ns; kontoGeaendert(); }
      if (t.matches('[data-act="quitt"]')) {
        var id = t.dataset.id; K.quittiert = K.quittiert.filter(function (x) { return x !== id; }); if (t.checked) K.quittiert.push(id);
        await sb.rpc('kanzlei_quittieren', { p_akte: A.akte.id, p_quittiert: K.quittiert }); fallRender();
      }
    } catch (err) { fehler(err); }
  });
  ['dragover', 'dragleave', 'drop'].forEach(function (ev) {
    document.addEventListener(ev, async function (e) {
      var d = e.target.closest && e.target.closest('#drop, #kdrop'); if (!d) return;
      e.preventDefault();
      if (ev === 'dragover') d.classList.add('over');
      if (ev === 'dragleave') d.classList.remove('over');
      if (ev === 'drop') {
        d.classList.remove('over');
        if (d.id === 'kdrop') { await kontoImport(Array.prototype.slice.call(e.dataTransfer.files)); return; }
        if ($('#fUeb')) { Array.prototype.forEach.call(e.dataTransfer.files, function (f) { VNEU.files.push({ file: f, typ: rateTyp(f.name) }); }); vListe(); return; }
        var n = await hochladen(e.dataTransfer.files, 'sonstiges', 'kaeufer', A.akte.id); if (n) viewAbschnitt(A.akte.id, 'unterlagen');
      }
    });
  });

  document.addEventListener('submit', async function (e) {
    var f = e.target; e.preventDefault();
    try {
      if (f.id === 'fVertrag') {
        var vn = $('#vtName').value.trim(), id = f.dataset.dok, ok = true;
        $('#vtName_e').textContent = ''; $('#vtOk_e').textContent = '';
        if (vn.length < 3 || vn.indexOf(' ') < 0) { $('#vtName_e').textContent = 'Bitte Vor- und Nachnamen eingeben.'; $('#vtName').focus(); ok = false; }
        if (!$('#vtOk').checked) { $('#vtOk_e').textContent = 'Bitte bestätigen Sie den Text mit dem Häkchen.'; ok = false; }
        if (!ok) return;
        var vb = f.querySelector('button[type=submit]'); vb.disabled = true;
        var vr = await sb.rpc('zustimmung_erteilen', { p_dokument: id, p_version: VT.V[id].version, p_name: vn, p_hash: await textHash(VT.alsText(id, eigeneOrg())) });
        if (vr.error) { vb.disabled = false; fehler(vr.error); return; }
        await zustimmungenLaden(); toast('Danke, Ihre Bestätigung ist gespeichert.'); route(); return;
      }
      if (f.id === 'fMail') {
        var mail = $('#mail').value.trim(), em = $('#mail_e');
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) { em.textContent = 'Bitte eine gültige E-Mail-Adresse eingeben.'; $('#mail').setAttribute('aria-invalid', 'true'); $('#mail').focus(); return; }
        var btn = f.querySelector('button'); btn.disabled = true; btn.textContent = 'Wird gesendet …';
        try { await codeSenden(mail); } catch (err) { btn.disabled = false; btn.textContent = 'Code anfordern'; throw err; }
        $('#authBox').innerHTML = authSchritt2(mail); $('#code').focus(); countdown(); return;
      }
      if (f.id === 'fPw') {
        var pmail = $('#pmail').value.trim(), ppw = $('#ppw').value;
        if (!pmail || !ppw) { $('#ppw_e').textContent = 'Bitte E-Mail und Passwort eingeben.'; return; }
        var pb = f.querySelector('button[type="submit"]'); pb.disabled = true;
        var pr = await sb.auth.signInWithPassword({ email: pmail, password: ppw });
        pb.disabled = false;
        if (pr.error) { $('#ppw_e').textContent = /invalid/i.test(pr.error.message) ? 'E-Mail oder Passwort stimmt nicht. Noch kein Passwort? Dann zuerst mit Code anmelden.' : menschlich(pr.error.message); $('#ppw').focus(); return; }
        sessionStorageSet('op_mail', pmail); return;
      }
      if (f.id === 'fPwNeu') {
        var p1 = $('#pw1').value, p2 = $('#pw2').value, pe = $('#pw_e');
        if (p1.length < 10) { pe.textContent = 'Das Passwort braucht mindestens 10 Zeichen.'; return; }
        if (p1 !== p2) { pe.textContent = 'Die beiden Eingaben sind nicht gleich.'; return; }
        var ur = await sb.auth.updateUser({ password: p1 });
        if (ur.error) { pe.textContent = /reauth/i.test(ur.error.message) ? 'Bitte melden Sie sich einmal neu mit Code an und versuchen es dann erneut.' : /weak|pwned|leak/i.test(ur.error.message) ? 'Dieses Passwort ist zu unsicher oder schon in einem Datenleck aufgetaucht. Bitte ein anderes wählen.' : menschlich(ur.error.message); return; }
        $('#pw1').value = ''; $('#pw2').value = ''; pe.textContent = '';
        toast('Passwort gespeichert. Ab jetzt können Sie sich auch damit anmelden.'); return;
      }
      if (f.id === 'fCode') {
        var code = $('#code').value.replace(/\s/g, '');
        if (!/^\d{6,8}$/.test(code)) { $('#code_e').textContent = 'Der Code besteht aus Ziffern.'; return; }
        var r = await sb.auth.verifyOtp({ email: sessionStorageGet('op_mail'), token: code, type: 'email' });
        if (r.error) { $('#code_e').textContent = menschlich(r.error.message); $('#code').focus(); return; }
        return;
      }
      if (f.id === 'fMfaNeu' || f.id === 'fMfa') {
        var c = $('#mfa').value.replace(/\s/g, ''), fid = f.dataset.factor;
        if (!fid) { var l = q(await sb.auth.mfa.listFactors()); fid = (l.totp[0] || {}).id; }
        var v = await sb.auth.mfa.challengeAndVerify({ factorId: fid, code: c });
        if (v.error) { $('#mfa_e').textContent = 'Der Code passt nicht. Bitte den aktuellen Code aus der App eingeben.'; return; }
        toast('Bestätigt'); boot(); return;
      }
      if (f.id === 'fNeuAkte') {
        var obj = $('#n_obj').value.trim();
        if (!obj) { $('#n_obj_e').textContent = 'Bitte geben Sie Ort, Straße und Wohnungsnummer an.'; $('#n_obj').focus(); return; }
        var nvzA = parseInt($('#n_vz').value, 10);
        var nid = q(await sb.rpc('kaeufer_akte_anlegen', { p_objekt: obj, p_vz: nvzA }));
        var uebern = await angabenUebernehmen(nid, nvzA);
        toast(uebern ? 'Wohnung angelegt. Ihre persönlichen Angaben sind übernommen.' : 'Wohnung angelegt'); location.hash = '#/akte/' + nid; return;
      }
      if (f.id === 'fAntwort') { var t = $('#antwort').value.trim(); if (!t) return; q(await sb.rpc('kaeufer_antworten', { p_akte: A.akte.id, p_text: t })); toast(A.akte.status === 'rueckfrage' ? 'Antwort gesendet' : 'Nachricht gesendet'); viewAkte(A.akte.id); return; }
      if (f.id === 'fFrage') { var t2 = $('#frage').value.trim(); if (!t2) return; await stopTimer(); q(await sb.rpc('kanzlei_rueckfrage', { p_akte: A.akte.id, p_text: t2 })); toast('Nachricht an den Käufer gesendet'); viewFall(A.akte.id); return; }
      if (f.id === 'fUeb') {
        var name = $('#u_name').value.trim(), mail2 = $('#u_mail').value.trim(), obj = $('#u_obj').value.trim(), fehl = [];
        if (!name) fehl.push('Name'); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail2)) fehl.push('E-Mail'); if (!obj) fehl.push('Wohnung');
        var kzM = f.dataset.modus === 'kanzlei';
        if (!$('#u_ok').checked) fehl.push(kzM ? 'Einverständnis des Mandanten' : 'Einwilligung des Käufers');
        if (fehl.length) { toast('Bitte prüfen: ' + fehl.join(', '), true); return; }
        var sbtn = f.querySelector('button[type="submit"]'); sbtn.disabled = true; sbtn.textContent = kzM ? 'Wird angelegt …' : 'Wird übergeben …';
        var ein = clone(VNEU.eingabe); set(ein, 'objekt.adresse', obj);
        if (kzM) {
          q(await sb.rpc('kanzlei_mandant_einladen', { p_name: name, p_email: mail2, p_objekt: obj, p_vz: +$('#u_vz').value, p_eingabe: ein }));
          var ko = meineOrg('kanzlei'), ktxt = kanzleiEinladungText(name, mail2, ko ? ko.name : '');
          mount('<div class="wrap narrow stack"><div class="note ok"><span class="ic" aria-hidden="true">✓</span><span><b>' + esc(name) + ' ist angelegt</b>Jetzt nur noch die Einladung schicken, am besten aus Ihrem Kanzleipostfach.</span></div>' +
            '<h1 class="h2">Einladung an ' + esc(name) + '</h1><textarea class="ta" id="einl" rows="14" readonly>' + esc(ktxt) + '</textarea>' +
            '<div class="row"><button class="btn" type="button" id="kopieren">Text kopieren</button><a class="btn sec" href="mailto:' + encodeURIComponent(mail2) + '?subject=' + encodeURIComponent('Ihre Anlage V mit Wohnnetto') + '&body=' + encodeURIComponent(ktxt) + '">Im Mailprogramm öffnen</a><a class="btn ghost" href="#/kanzlei">Zu den Fällen</a></div></div>', 'Einladung');
          $('#kopieren').onclick = function () { var ta = $('#einl'); (navigator.clipboard ? navigator.clipboard.writeText(ta.value) : Promise.reject()).then(function () { toast('Kopiert'); }, function () { ta.select(); document.execCommand('copy'); toast('Kopiert'); }); };
          return;
        }
        var id = q(await sb.rpc('uebergabe_anlegen', { p_name: name, p_email: mail2, p_objekt: obj, p_vz: +$('#u_vz').value, p_eingabe: ein }));
        for (var i = 0; i < VNEU.files.length; i++) await hochladen([VNEU.files[i].file], VNEU.files[i].typ, 'vertrieb', id);
        var txt = einladungText(name, mail2);
        mount('<div class="wrap narrow stack"><div class="note ok"><span class="ic" aria-hidden="true">✓</span><span><b>' + esc(name) + ' ist übergeben</b>Jetzt nur noch die Einladung schicken. Am besten von Ihrer eigenen Adresse, Ihr Käufer kennt Sie.</span></div>' +
          '<h1 class="h2">Einladung an ' + esc(name) + '</h1><textarea class="ta" id="einl" rows="14" readonly>' + esc(txt) + '</textarea>' +
          '<div class="row"><button class="btn" type="button" id="kopieren">Text kopieren</button><a class="btn sec" href="mailto:' + encodeURIComponent(mail2) + '?subject=' + encodeURIComponent('Ihre Anlage V zur neuen Wohnung') + '&body=' + encodeURIComponent(txt) + '">Im Mailprogramm öffnen</a><a class="btn ghost" href="#/vertrieb">Zur Übersicht</a></div></div>', 'Einladung');
        $('#kopieren').onclick = function () { var ta = $('#einl'); (navigator.clipboard ? navigator.clipboard.writeText(ta.value) : Promise.reject()).then(function () { toast('Kopiert'); }, function () { ta.select(); document.execCommand('copy'); toast('Kopiert'); }); };
        return;
      }
      if (f.id === 'fDatev') {
        var nur = function (id) { return ($(id).value || '').replace(/\s/g, ''); };
        var konten = {}; Array.prototype.forEach.call(f.querySelectorAll('[data-konto]'), function (i) { var v = i.value.replace(/\s/g, ''); if (v) konten[i.dataset.konto] = v; });
        var cfgN = { beraternummer: nur('#d_berater'), sachkontenlaenge: +nur('#d_laenge') || 4, gegenkonto: nur('#d_gegen'), skr: $('#d_skr').value.trim(), konten: konten };
        var falsch = [];
        if (cfgN.beraternummer && !/^\d{4,7}$/.test(cfgN.beraternummer)) falsch.push('Beraternummer');
        if (cfgN.gegenkonto && !/^\d{4,9}$/.test(cfgN.gegenkonto)) falsch.push('Gegenkonto');
        Object.keys(konten).forEach(function (z) { if (!/^\d{4,9}$/.test(konten[z])) falsch.push('Konto Zeile ' + z); });
        if (falsch.length) { toast('Bitte prüfen: ' + falsch.join(', '), true); return; }
        q(await sb.rpc('kanzlei_datev_speichern', { p_datev: cfgN })); toast('Gespeichert'); location.hash = '#/kanzlei'; return;
      }
      if (f.id === 'fJahr') {
        var jj = +f.dataset.jahr, von = $('#j_von').value.trim();
        if (!$('#j_z').checked || !$('#j_a').checked) { toast('Bitte beide Punkte des Abgleichs bestätigen.', true); return; }
        if (von.length < 3) { toast('Bitte eintragen, wer den Abgleich gemacht hat.', true); return; }
        q(await sb.rpc('steuerjahr_freischalten', { p_jahr: jj, p_geprueft_von: von, p_bestaetigt: true, p_notiz: $('#j_notiz').value.trim() || null }));
        toast('Steuerjahr ' + jj + ' ist freigeschaltet.'); viewAdmin(); return;
      }
      if (f.id === 'fOrg') { q(await sb.from('organisation').insert({ name: $('#o_name').value.trim(), typ: $('#o_typ').value, anschrift: $('#o_ort').value.trim() || null })); toast('Angelegt'); viewAdmin(); return; }
      if (f.id === 'fTeam') { q(await sb.from('team_einladung').upsert({ email: $('#t_mail').value.trim().toLowerCase(), name: $('#t_name').value.trim() || null, rolle: $('#t_rolle').value, organisation_id: $('#t_org').value })); toast('Eingeladen. Die Person meldet sich einfach mit ihrer E-Mail an.'); viewAdmin(); return; }
    } catch (err) { fehler(err); var b = f.querySelector('button[type="submit"],button:not([type])'); if (b) b.disabled = false; }
  });

  // Automatisch aktualisieren: Die Version steht im Script-Pfad (?v=), die aktuelle in assets/version.json
  var APP_V = (function () { var s = document.querySelector('script[src*="assets/app.js"]'), m = s && /[?&]v=(\d+)/.exec(s.src); return m ? +m[1] : 0; })();
  function versionPruefen() {
    if (!APP_V || location.search.indexOf('demo=') >= 0 && location.hostname === 'localhost') return;
    fetch('assets/version.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (!j || !(+j.v > APP_V)) return;
      var tippt = document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
      if (tippt || sessionStorageGet('op_neu_v') === String(j.v)) return; // höchstens einmal je Version neu laden
      sessionStorageSet('op_neu_v', String(j.v));
      var q2 = location.search.replace(/([?&])v=\d+&?/, '$1').replace(/[?&]$/, '');
      location.replace(location.pathname + (q2 ? q2 + '&' : '?') + 'v=' + j.v + location.hash);
    }).catch(function () { });
  }
  setTimeout(versionPruefen, 4000);
  setInterval(versionPruefen, 5 * 60 * 1000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) versionPruefen(); });
  window.addEventListener('hashchange', function () { if (S.session && S.profil) route(); });
  window.addEventListener('beforeunload', function () { if (S._timerRest) S._timerRest(); });
  sb.auth.onAuthStateChange(function (ev) { if (ev === 'SIGNED_IN' || ev === 'SIGNED_OUT') { if (ev === 'SIGNED_IN' && S.session) return; setTimeout(boot, 0); } });
  if (location.search.indexOf('code=') >= 0 || location.search.indexOf('error') >= 0) {
    setTimeout(function () { history.replaceState(null, '', location.pathname + (location.hash || '#/')); }, 1500);
  }
  boot();
})();
