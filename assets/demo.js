/* Vorschau mit Beispieldaten. Aktiv nur mit ?demo=kaeufer|vertrieb|kanzlei|hausverwaltung in der Adresse.
   hausverwaltung zeigt die Kundenansicht im Design einer Partner-App (White Label).
   Ersetzt die Datenbankverbindung durch einen Speicher im Browser-Tab. Nichts wird an den Server geschickt. */
(function () {
  'use strict';
  var m = /[?&]demo=(kaeufer|vertrieb|kanzlei|hausverwaltung)\b/.exec(location.search);
  if (!m) return;
  var WL = m[1] === 'hausverwaltung';
  var ROLLE = WL ? 'kaeufer' : m[1];
  var KEY = 'op_demo_db_v5';
  var jetzt = function () { return new Date().toISOString(); };
  var tage = function (n) { var d = new Date(); d.setDate(d.getDate() + n); return d.toISOString(); };
  var nid = function () { return 'd' + Math.random().toString(36).slice(2, 10); };

  var KAUF = { miete: { kaltMonat: 750, umlagenMonat: 160 }, erwerb: { baubeginn: '2024-05-01', kaufpreis: 300000, uebergang: '2026-04-01', afaMethode: 'degressiv', fertigJahr: 2026, kaufvertrag: '2026-02-10', nebenkosten: 21000, gebaeudeanteil: 0.83, ruecklageImKaufpreis: 1500 }, objekt: { adresse: 'Musterstraße 12, WE 7', plz: '04109', ort: 'Leipzig', wohnflaeche: 58, grundsteuerAz: '3250/123/4567-8' }, inventar: [{ ak: 8000 }], finanzierung: { darlehen: [{ zins: 0.037, betrag: 270000 }], geldbeschaffungskosten: 1150 } };
  function kopie(o) { return JSON.parse(JSON.stringify(o)); }
  function voll(adresse, extra) {
    var e = kopie(KAUF), t = adresse.split(', '); e.objekt.adresse = adresse;
    if (t.length > 1 && !/\d/.test(t[0])) { var st = t[0].split('-')[0]; e.objekt.adresse = t.slice(1).join(', '); e.objekt.ort = st; e.objekt.plz = { Leipzig: '04229', Dresden: '01099', Potsdam: '14471', Berlin: '13187' }[st] || '04109'; } e.objekt.nutzung = 'dauer'; e.objekt.denkmal = false; e.objekt.anAngehoerige = false;
    e.hausgeld = { monat: 290, ruecklageMonat: 35, verwaltungMonat: 30, umlagefaehigMonat: 150 }; e.personen = { grenzsteuersatz: 0.42 };
    return Object.assign(e, extra || {});
  }
  var FC = { art: 'neubau', nutzung: 'dauer', eigentum: 'allein', wohnungen: '1', angestellt: 'ja', erwerb: 'kauf', verkauft: 'nein', raeume: 'ganz', guenstig: 'nein', sonderfall: false };
  var ALLE = { fallcheck: true, wohnung: true, miete: true, finanzierung: true, hausgeld: true, unterlagen: true, person: true };

  function startDaten() {
    var db = {
      organisation: [
        { id: 'k1', name: 'Bauer & Weigl Steuerberater', typ: 'kanzlei', aktiv: true, preis_kaufjahr: 349, preis_folgejahr: 249, anschrift: '' },
        { id: 'k2', name: 'Mack GmbH Steuerberatungsgesellschaft', typ: 'kanzlei', aktiv: true, preis_kaufjahr: 349, preis_folgejahr: 249, anschrift: 'Fulda', kontakt_name: 'Florian Mack', kontakt_titel: 'Steuerberater', kontakt_bild: 'assets/team/florian-mack.jpg' },
        { id: 'v1', name: 'Musterhaus Kapitalanlagen GmbH', typ: 'vertrieb', aktiv: true, anschrift: '' }
      ],
      profil: [
        { id: 'u-kaeufer', email: 'anna.weber@beispiel.de', name: 'Anna Weber', rolle: 'kaeufer', organisation_id: null },
        { id: 'u-vertrieb', email: 'vertrieb@beispiel.de', name: 'Tom Berater', rolle: 'vertrieb', organisation_id: 'v1' },
        { id: 'u-kanzlei', email: 'kanzlei@beispiel.de', name: 'Kanzlei Bauer & Weigl', rolle: 'kanzlei', organisation_id: 'k1' }
      ],
      akte: [], akte_daten: [], dokument: [], nachricht: [], akte_pruefung: [], mandat: [], team_einladung: []
    };
    function akte(id, nr, name, mail, kid, obj, status, kanzlei, daten, tageAlt) {
      db.akte.push({ id: id, nummer: nr, vertrieb_id: 'v1', quelle: 'vertrieb', kaeufer_email: mail, kaeufer_name: name, kaeufer_id: kid, objekt_bezeichnung: obj, vz: 2026, status: status, wahl: kanzlei ? 'kanzlei' : null, kanzlei_id: kanzlei, status_an_vertrieb: true, created_at: tage(-tageAlt), updated_at: tage(-Math.max(0, tageAlt - 3)) });
      db.akte_daten.push(Object.assign({ akte_id: id, vom_vertrieb: kopie(KAUF) }, daten));
      ['kaufvertrag', 'mietvertrag', 'darlehensvertrag'].forEach(function (t) { db.dokument.push({ id: nid(), akte_id: id, typ: t, dateiname: t[0].toUpperCase() + t.slice(1) + '.pdf', pfad: id + '/' + t + '.pdf', groesse: 120000, quelle: 'vertrieb', created_at: tage(-tageAlt) }); });
    }
    // Anna Weber: Kapitalanlegerin, mitten in der Erfassung
    akte('a-anna', 'WN-2041', 'Anna Weber', 'anna.weber@beispiel.de', 'u-kaeufer', 'Leipzig, Musterstraße 12, WE 7', 'in_erfassung', null,
      { eingabe: voll('Leipzig, Musterstraße 12, WE 7', { hausgeld: {}, personen: {} }), stammdaten: {}, fallcheck: kopie(FC), erledigt: { fallcheck: true, wohnung: true, miete: true } }, 6);
    // Für die Kanzlei: zwei Fälle in Prüfung, einer mit Rückfrage, einer freigegeben
    var sd = function (v, n) { return { vorname: v, nachname: n, strasse: 'Beispielweg 3', plz: '80331', ort: 'München', geburtsdatum: '1986-03-14', steuerId: '57302946185', finanzamt: 'München' }; };
    akte('a-markus', 'WN-2038', 'Markus Krüger', 'm.krueger@beispiel.de', 'u-x1', 'Dresden-Neustadt, Alaunstraße 40, WE 3', 'in_pruefung', 'k1', { eingabe: voll('Dresden-Neustadt, Alaunstraße 40, WE 3'), stammdaten: sd('Markus', 'Krüger'), fallcheck: kopie(FC), erledigt: kopie(ALLE) }, 9);
    akte('a-selin', 'WN-2035', 'Selin Yilmaz', 's.yilmaz@beispiel.de', 'u-x2', 'Potsdam-West, Zeppelinstraße 21, WE 21', 'in_pruefung', 'k1', { eingabe: voll('Potsdam-West, Zeppelinstraße 21, WE 21', { erwerb: Object.assign(kopie(KAUF.erwerb), { kaufpreis: 289000, baubeginn: null }) }), stammdaten: sd('Selin', 'Yilmaz'), fallcheck: kopie(FC), erledigt: kopie(ALLE) }, 11);
    akte('a-thomas', 'WN-2031', 'Thomas Hoffmann', 't.hoffmann@beispiel.de', 'u-x3', 'Leipzig-Plagwitz, Karl-Heine-Straße 7, WE 7', 'rueckfrage', 'k1', { eingabe: voll('Leipzig-Plagwitz, Karl-Heine-Straße 7, WE 7'), stammdaten: sd('Thomas', 'Hoffmann'), fallcheck: kopie(FC), erledigt: kopie(ALLE) }, 14);
    db.nachricht.push({ id: nid(), akte_id: 'a-thomas', von_rolle: 'kanzlei', text: 'Gehört der Stellplatz zur Wohnung oder wurde er separat gekauft?', created_at: tage(-2) });
    akte('a-julia', 'WN-2024', 'Julia Brandt', 'j.brandt@beispiel.de', 'u-x4', 'Berlin-Pankow, Florastraße 9, WE 12', 'freigegeben', 'k1', { eingabe: voll('Berlin-Pankow, Florastraße 9, WE 12'), stammdaten: sd('Julia', 'Brandt'), fallcheck: kopie(FC), erledigt: kopie(ALLE) }, 20);
    // Nur beim Vertrieb sichtbar
    akte('a-neu1', 'WN-2043', 'Lena Vogt', 'l.vogt@beispiel.de', null, 'Leipzig-Gohlis, Lindenthaler Straße 2, WE 4', 'eingeladen', null, { eingabe: kopie(KAUF), stammdaten: {}, fallcheck: {}, erledigt: {} }, 1);
    db.mandat.push({ id: nid(), akte_id: 'a-julia', vereinbart_am: tage(-15), verguetung_brutto: 349 });
    // Bestandsmandant, von der Kanzlei eingeladen
    akte('a-peter', 'WN-2029', 'Peter Lang', 'p.lang@beispiel.de', 'u-x5', 'Kassel, Wilhelmshöher Allee 88, WE 2', 'in_erfassung', null, { eingabe: kopie(KAUF), stammdaten: {}, fallcheck: {}, erledigt: { wohnung: true } }, 5);
    var pl = db.akte[db.akte.length - 1]; pl.vertrieb_id = null; pl.quelle = 'kanzlei'; pl.kanzlei_id = 'k1'; pl.angelegt_von = 'u-kanzlei';
    db.anfrage = [
      { id: 'q1', name: 'Sabine Koch', firma: 'Koch Immobilienberatung', email: 's.koch@beispiel.de', telefon: '0171 0000000', nachricht: 'Wir verkaufen etwa 40 Wohnungen im Jahr und würden das gern einmal sehen.', status: 'neu', created_at: tage(-1) },
      { id: 'q2', name: 'Jan Becker', firma: 'Becker Kapitalanlagen', email: 'j.becker@beispiel.de', telefon: null, nachricht: null, status: 'in_arbeit', created_at: tage(-4) }
    ];
    db.datev = {};
    return db;
  }
  var DB;
  try { DB = JSON.parse(sessionStorage.getItem(KEY)); } catch (e) { DB = null; }
  if (!DB || !DB.akte) DB = startDaten();
  function sichern() { try { sessionStorage.setItem(KEY, JSON.stringify(DB)); } catch (e) { } }

  var ICH = DB.profil.filter(function (p) { return p.rolle === ROLLE; })[0];
  var meinOrg = ICH.organisation_id;

  function sichtbar(tab) {
    var rows = DB[tab] || [];
    if (tab !== 'akte') return rows;
    return rows.filter(function (a) {
      if (ROLLE === 'kaeufer') return a.kaeufer_id === ICH.id;
      if (ROLLE === 'kanzlei') return a.kanzlei_id === meinOrg && ['in_pruefung', 'rueckfrage', 'sonderfall', 'freigegeben', 'abgeschlossen'].indexOf(a.status) >= 0;
      return a.vertrieb_id === meinOrg;
    });
  }
  function schmuecken(tab, r) {
    if (tab !== 'akte') return r;
    var p = DB.akte_pruefung.filter(function (x) { return x.akte_id === r.id; })[0] || null;
    return Object.assign({}, r, { akte_pruefung: p });
  }
  function antwort(d) { return Promise.resolve({ data: d, error: null }); }
  function Q(tab) {
    var f = [], einzel = false, op = 'select', last = null;
    var o = {
      select: function () { return o; }, order: function () { return o; }, limit: function () { return o; }, in: function () { return o; },
      eq: function (c, v) { f.push([c, v, true]); return o; }, neq: function (c, v) { f.push([c, v, false]); return o; },
      maybeSingle: function () { einzel = true; return o; }, single: function () { einzel = true; return o; },
      update: function (p) { op = 'update'; last = p; return o; }, insert: function (p) { op = 'insert'; last = p; return o; },
      upsert: function (p) { op = 'insert'; last = p; return o; }, delete: function () { op = 'delete'; return o; },
      then: function (a, b) { return antwort(lauf()).then(function (d) { return d; }).then(a, b); }
    };
    function passt(r) { return f.every(function (x) { return (String(r[x[0]]) === String(x[1])) === x[2]; }); }
    function lauf() {
      DB[tab] = DB[tab] || [];
      if (op === 'insert') { var neu = [].concat(last).map(function (p) { return Object.assign({ id: nid(), created_at: jetzt() }, p, tab === 'dokument' ? { hochgeladen_von: ICH.id } : {}); }); DB[tab] = DB[tab].concat(neu); sichern(); return einzel ? kopie(neu[0]) : null; }
      if (op === 'update') { DB[tab].filter(passt).forEach(function (r) { Object.assign(r, kopie(last)); }); sichern(); return null; }
      if (op === 'delete') { DB[tab] = DB[tab].filter(function (r) { return !passt(r); }); sichern(); return null; }
      var d = sichtbar(tab).filter(passt).map(function (r) { return schmuecken(tab, r); });
      return einzel ? (d[0] || null) : d;
    }
    return o;
  }
  function akteVon(id) { return DB.akte.filter(function (a) { return a.id === id; })[0]; }
  function datenVon(id) { return DB.akte_daten.filter(function (a) { return a.akte_id === id; })[0]; }
  var nr = 2050;
  function neueAkte(name, mail, kid, obj, vz, status, ein, vomVertrieb) {
    var id = nid();
    DB.akte.push({ id: id, nummer: 'WN-' + (nr++), quelle: vomVertrieb ? 'vertrieb' : 'kaeufer', vertrieb_id: vomVertrieb ? meinOrg : null, kaeufer_email: mail, kaeufer_name: name, kaeufer_id: kid, objekt_bezeichnung: obj, vz: vz, status: status, wahl: null, kanzlei_id: null, status_an_vertrieb: false, created_at: jetzt(), updated_at: jetzt() });
    DB.akte_daten.push({ akte_id: id, eingabe: ein || {}, vom_vertrieb: vomVertrieb ? kopie(ein || {}) : {}, stammdaten: {}, fallcheck: {}, erledigt: {} });
    return id;
  }
  var RPC = {
    kaeufer_verknuepfen: function () { return 0; },
    kaeufer_oeffnen: function (p) { var a = akteVon(p.p_akte); if (a && a.status === 'eingeladen') a.status = 'in_erfassung'; },
    kaeufer_akte_anlegen: function (p) { return neueAkte(ICH.name, ICH.email, ICH.id, p.p_objekt, p.p_vz, 'in_erfassung', { objekt: { adresse: p.p_objekt } }, false); },
    kaeufer_beauftragen: function (p) {
      var a = akteVon(p.p_akte), d = datenVon(p.p_akte), sf = d && d.fallcheck && d.fallcheck.sonderfall;
      a.status = p.p_wahl === 'eigen' ? 'eigener_stb' : sf ? 'sonderfall' : 'in_pruefung'; a.kanzlei_id = p.p_kanzlei; a.wahl = p.p_wahl; a.status_an_vertrieb = p.p_status_an_vertrieb; a.updated_at = jetzt();
      if (p.p_kanzlei && !sf) DB.mandat.push({ id: nid(), akte_id: a.id, vereinbart_am: jetzt(), verguetung_brutto: 349 });
      return a.status;
    },
    kaeufer_antworten: function (p) { DB.nachricht.push({ id: nid(), akte_id: p.p_akte, von_rolle: 'kaeufer', text: p.p_text, created_at: jetzt() }); var a = akteVon(p.p_akte); if (a.status === 'rueckfrage') a.status = 'in_pruefung'; },
    kaeufer_abschliessen: function (p) { akteVon(p.p_akte).status = 'abgeschlossen'; },
    vertrieb_akten: function () {
      return sichtbar('akte').map(function (a) {
        var st = a.status === 'eingeladen' ? 'eingeladen' : ['freigegeben', 'abgeschlossen', 'eigener_stb'].indexOf(a.status) >= 0 ? 'erledigt' : ['in_pruefung', 'rueckfrage', 'sonderfall'].indexOf(a.status) >= 0 && a.status_an_vertrieb ? 'aktiv' : 'angenommen';
        return { id: a.id, nummer: a.nummer, kaeufer_name: a.kaeufer_name, kaeufer_email: a.kaeufer_email, objekt_bezeichnung: a.objekt_bezeichnung, vz: a.vz, status: st, dokumente: DB.dokument.filter(function (d) { return d.akte_id === a.id && d.quelle === 'vertrieb'; }).length };
      }).reverse();
    },
    uebergabe_anlegen: function (p) { return neueAkte(p.p_name, p.p_email, null, p.p_objekt, p.p_vz, 'eingeladen', p.p_eingabe, true); },
    kanzlei_pruefzeit: function (p) { var x = pruefung(p.p_akte); x.pruefzeit_sek = (x.pruefzeit_sek || 0) + p.p_sek; },
    kanzlei_quittieren: function (p) { pruefung(p.p_akte).quittiert = p.p_quittiert; },
    kanzlei_rueckfrage: function (p) { DB.nachricht.push({ id: nid(), akte_id: p.p_akte, von_rolle: 'kanzlei', text: p.p_text, created_at: jetzt() }); var a = akteVon(p.p_akte); if (a.status !== 'sonderfall') a.status = 'rueckfrage'; },
    kanzlei_freigeben: function (p) { var x = pruefung(p.p_akte); x.ergebnis = p.p_ergebnis; x.kern_version = p.p_kern_version; x.quittiert = p.p_quittiert; x.freigabe_am = jetzt(); x.pruefzeit_sek = x.pruefzeit_sek || 420; akteVon(p.p_akte).status = 'freigegeben'; },
    admin_uebersicht: function () { return []; },
    kanzlei_vorschlag: function (p) {
      var a = akteVon(p.p_akte); if (a && a.quelle === 'kanzlei') return a.kanzlei_id;
      var k = DB.organisation.filter(function (o) { return o.typ === 'kanzlei' && o.aktiv; });
      k.sort(function (x, y) { var n = function (o) { return DB.akte.filter(function (b) { return b.kanzlei_id === o.id && b.wahl === 'kanzlei'; }).length; }; return n(x) - n(y); });
      return k[0] ? k[0].id : null;
    },
    kanzlei_mandant_einladen: function (p) { var id = neueAkte(p.p_name, p.p_email, null, p.p_objekt, p.p_vz, 'eingeladen', p.p_eingabe, false); var a = akteVon(id); a.quelle = 'kanzlei'; a.kanzlei_id = meinOrg; a.angelegt_von = ICH.id; return id; },
    kanzlei_einladungen: function () {
      return DB.akte.filter(function (a) { return a.quelle === 'kanzlei' && (a.kanzlei_id === meinOrg || a.angelegt_von === ICH.id); }).map(function (a) {
        var st = a.status === 'eingeladen' && !a.kaeufer_id ? 'eingeladen' : ['eingeladen', 'in_erfassung'].indexOf(a.status) >= 0 ? 'in_erfassung' : a.wahl === 'kanzlei' && a.kanzlei_id === meinOrg ? 'beauftragt' : 'anders_entschieden';
        return { id: a.id, nummer: a.nummer, kaeufer_name: a.kaeufer_name, kaeufer_email: a.kaeufer_email, objekt_bezeichnung: a.objekt_bezeichnung, vz: a.vz, status: st, created_at: a.created_at };
      }).reverse();
    },
    kanzlei_datev: function () { return DB.datev || {}; },
    kanzlei_datev_speichern: function (p) { DB.datev = p.p_datev; },
    // In der Vorschau sind alle Jahre freigeschaltet, damit sich jeder Fall freigeben lässt.
    steuerjahre: function () { return DB.steuerjahr || (DB.steuerjahr = [2024, 2025, 2026].map(function (j) { return { jahr: j, freigegeben: true, geprueft_von: 'Vorschau', geprueft_am: jetzt(), notiz: null }; })); },
    steuerjahr_freischalten: function (p) { var l = RPC.steuerjahre(), j = l.filter(function (x) { return x.jahr === p.p_jahr; })[0]; if (!j) l.push(j = { jahr: p.p_jahr }); j.freigegeben = true; j.geprueft_von = p.p_geprueft_von; j.geprueft_am = jetzt(); j.notiz = p.p_notiz; },
    anfragen_liste: function () { return DB.anfrage || []; },
    meine_zustimmungen: function () { return (DB.zustimmung || []).filter(function (z) { return z.profil_id === ICH.id; }); },
    zustimmung_erteilen: function (p) { var z = { id: nid(), profil_id: ICH.id, organisation_id: ICH.organisation_id, rolle: ICH.rolle, dokument: p.p_dokument, version: p.p_version, name: p.p_name, text_hash: p.p_hash, created_at: jetzt() }; (DB.zustimmung || (DB.zustimmung = [])).push(z); return z; },
    anfrage_status: function (p) { (DB.anfrage || []).forEach(function (a) { if (a.id === p.p_id) a.status = p.p_status; }); }
  };
  function pruefung(id) { var x = DB.akte_pruefung.filter(function (r) { return r.akte_id === id; })[0]; if (!x) { x = { akte_id: id, quittiert: [], pruefzeit_sek: 0 }; DB.akte_pruefung.push(x); } return x; }

  var BEISPIEL = URL.createObjectURL(new Blob(['<!doctype html><meta charset="utf-8"><title>Beispielunterlage</title><body style="font:16px system-ui;padding:40px;max-width:640px"><h1>Beispielunterlage</h1><p>In der Vorschau gibt es keine echten Dateien. Im echten Betrieb öffnet sich hier das hochgeladene PDF.</p></body>'], { type: 'text/html' }));
  var client = {
    auth: {
      getSession: function () { return antwort({ session: { user: { id: ICH.id, email: ICH.email } } }); },
      onAuthStateChange: function () { return { data: { subscription: { unsubscribe: function () { } } } }; },
      signOut: function () { location.href = location.pathname; return antwort(null); },
      mfa: { getAuthenticatorAssuranceLevel: function () { return antwort({ currentLevel: 'aal2', nextLevel: 'aal2' }); } }
    },
    from: Q,
    rpc: function (n, p) { try { var r = RPC[n] ? RPC[n](p || {}) : null; sichern(); return antwort(r === undefined ? null : r); } catch (e) { return Promise.resolve({ data: null, error: e }); } },
    storage: { from: function () { return {
      upload: function () { return antwort({}); }, remove: function () { return antwort({}); },
      createSignedUrl: function () { return antwort({ signedUrl: BEISPIEL }); }
    }; } }
  };
  window.supabase = { createClient: function () { return client; } };

  // Hinweisleiste oben
  var NAMEN = { kaeufer: 'Kapitalanleger', vertrieb: 'Vertrieb', kanzlei: 'Kanzlei', hausverwaltung: 'Hausverwaltung' };
  var AKTIV = WL ? 'hausverwaltung' : ROLLE;
  function leiste() {
    var d = document.createElement('div'); d.className = 'demo-leiste'; d.setAttribute('role', 'note');
    d.innerHTML = '<b>Vorschau mit Beispieldaten</b><span class="demo-weg">Nichts wird gespeichert oder verschickt.</span><span class="demo-rollen">' +
      ['kaeufer', 'vertrieb', 'kanzlei', 'hausverwaltung'].map(function (r) { return '<a href="?demo=' + r + '#/"' + (r === AKTIV ? ' aria-current="true"' : '') + '>' + NAMEN[r] + '</a>'; }).join('') + '</span>' +
      '<button type="button" id="demoReset">Zurücksetzen</button><a href="' + location.pathname + '#/admin">Beenden</a>';
    document.body.insertBefore(d, document.body.firstChild);
    document.getElementById('demoReset').onclick = function () { try { sessionStorage.removeItem(KEY); } catch (e) { } location.reload(); };
    if (WL) partner();
  }

  // White Label: Kundenansicht im Design einer Hausverwaltungs-App
  var FARBEN = [['#3CC8C8', 'Türkis'], ['#8BD46E', 'Grün'], ['#FF9F5A', 'Orange'], ['#7FB2FF', 'Blau']];
  function leuchte(hex) { var n = parseInt(hex.slice(1), 16), r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255; var f = function (c) { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); }
  function lesbar(hex) {
    // so lange mit Weiß mischen, bis dunkle Schrift darauf gut lesbar ist (Kontrast mindestens 4,5)
    var n = parseInt(hex.slice(1), 16), r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255, i = 0;
    var h = function () { return '#' + [r, g, b].map(function (c) { return ('0' + Math.round(c).toString(16)).slice(-2); }).join(''); };
    while ((leuchte(h()) + 0.05) / (0.0056 + 0.05) < 4.5 && i++ < 20) { r += (255 - r) * 0.12; g += (255 - g) * 0.12; b += (255 - b) * 0.12; }
    return h();
  }
  function wlLaden() { try { return JSON.parse(sessionStorage.getItem('wn_wl')) || {}; } catch (e) { return {}; } }
  function wlAnwenden(w) {
    var farbe = lesbar(w.farbe || FARBEN[0][0]), name = (w.name || 'Musterverwaltung').slice(0, 30), root = document.documentElement;
    root.classList.add('wl'); root.style.setProperty('--y', farbe); root.style.setProperty('--y-2', farbe); root.style.setProperty('--y-soft', 'color-mix(in srgb, ' + farbe + ' 20%, var(--surface))'); root.style.setProperty('--y-ink', 'color-mix(in srgb, ' + farbe + ' 55%, var(--ink))');
    var br = document.querySelector('.brand'); if (br) {
      var wn = br.querySelector('.wl-name'); if (!wn) { wn = document.createElement('span'); wn.className = 'wl-name'; br.appendChild(wn); }
      wn.innerHTML = '<b></b><small>Steuerservice</small>'; wn.firstChild.textContent = name;
      var mk = br.querySelector('.mark'); if (mk) mk.textContent = name.trim().charAt(0).toUpperCase();
      br.setAttribute('aria-label', name + ' Startseite');
    }
    try { sessionStorage.setItem('wn_wl', JSON.stringify({ name: name, farbe: w.farbe || FARBEN[0][0] })); } catch (e) { }
  }
  function partner() {
    var w = wlLaden(), d = document.createElement('div'); d.className = 'wl-leiste';
    d.innerHTML = '<span class="wl-titel"><b>So sähe Wohnnetto in Ihrer App aus</b><span>Name und Farbe ändern sich sofort. Die Rechenlogik und die Prüfung durch die Kanzlei bleiben gleich.</span></span>' +
      '<label class="wl-feld">Name Ihrer App<input id="wlName" maxlength="30" value="' + String(w.name || 'Musterverwaltung').replace(/"/g, '&quot;') + '"></label>' +
      '<span class="wl-farben" role="group" aria-label="Hausfarbe">' + FARBEN.map(function (f) { return '<button type="button" data-farbe="' + f[0] + '" style="background:' + f[0] + '" aria-label="' + f[1] + '"></button>'; }).join('') +
      '<label class="wl-eigen" title="Eigene Farbe"><input type="color" id="wlFarbe" value="' + (w.farbe || FARBEN[0][0]) + '" aria-label="Eigene Farbe"></label></span>';
    var leiste0 = document.querySelector('.demo-leiste'); leiste0.parentNode.insertBefore(d, leiste0.nextSibling);
    var jetzt0 = function () { return { name: document.getElementById('wlName').value, farbe: document.getElementById('wlFarbe').value }; };
    document.getElementById('wlName').addEventListener('input', function () { wlAnwenden(jetzt0()); });
    document.getElementById('wlFarbe').addEventListener('input', function () { wlAnwenden(jetzt0()); });
    Array.prototype.forEach.call(d.querySelectorAll('[data-farbe]'), function (b) { b.onclick = function () { document.getElementById('wlFarbe').value = b.dataset.farbe; wlAnwenden(jetzt0()); }; });
    wlAnwenden(w);
  }
  if (document.body) leiste(); else document.addEventListener('DOMContentLoaded', leiste);
})();
