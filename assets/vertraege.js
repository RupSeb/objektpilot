/* Verträge, die Kanzleien, Vertriebe und Kunden vor der ersten Nutzung digital bestätigen.
   Jede inhaltliche Änderung bekommt eine neue Version. Dann bestätigen alle Nutzer der Rolle neu.
   Stand: Entwurf vom 09.12.2026, rechtliche Prüfung offen. */
(function () {
  'use strict';
  var ANBIETER = 'Canis Lupus Sebru Ltd., 6 Fern Road, Sandyford Business Park, Dublin 18, D18 FP98, Irland, eingetragen im Companies Registration Office Irland unter der Nummer 752835, vertreten durch den Director Sebastian Ruppert';
  var UNTERAUFTRAG = [
    'Supabase Inc., San Francisco, USA. Datenbank, Dateiablage und Anmeldung. Die Daten liegen in einem Rechenzentrum in Frankfurt am Main. Für den Zugriff aus den USA, etwa bei Wartungsarbeiten, gilt das EU-US Data Privacy Framework.',
    'Anthropic, San Francisco, USA. Texterkennung in hochgeladenen Unterlagen, nur wenn ein Nutzer sie für eine Unterlage auslöst. Die Verarbeitung kann in den USA stattfinden, dafür gilt das EU-US Data Privacy Framework. Der Anbieter wird vor dem Start des Pilotbetriebs durch einen Dienst mit Verarbeitung in der EU ersetzt.',
    'GitHub Inc., San Francisco, USA. Auslieferung der Programmdateien von Wohnnetto. GitHub erhält dabei technisch die IP-Adresse des Browsers, aber keine Daten aus den Akten.'
  ];

  var V = {};

  V.avv_kanzlei = {
    rolle: 'kanzlei',
    titel: 'Vereinbarung zur Auftragsverarbeitung und Verpflichtung zur Verschwiegenheit',
    kurz: 'Auftragsverarbeitung und Verschwiegenheit',
    version: 'avv-kanzlei-e1-2026-12',
    stand: '09.12.2026',
    intro: 'Bevor Ihre Kanzlei mit Wohnnetto Mandantendaten bearbeitet, brauchen wir diese Vereinbarung. Sie regelt, wie wir die Daten Ihrer Mandanten in Ihrem Auftrag verarbeiten (Art. 28 DSGVO) und verpflichtet uns zur Verschwiegenheit nach § 62a StBerG. Ihre Bestätigung hier erfüllt die Textform.',
    parteien: ['Verantwortlicher: {ORG}, im Folgenden „Kanzlei“', 'Auftragsverarbeiter und Dienstleister: ' + ANBIETER + ', im Folgenden „Anbieter“'],
    abschnitte: [
      ['1. Gegenstand und Dauer', [
        'Der Anbieter betreibt die Software Wohnnetto. Die Kanzlei nutzt sie, um für ihre Mandanten die Anlage V zu erstellen, zu prüfen und freizugeben. Dabei verarbeitet der Anbieter personenbezogene Daten im Auftrag der Kanzlei.',
        'Die Vereinbarung gilt, solange die Kanzlei Wohnnetto nutzt. Die Pflichten zur Verschwiegenheit und zur Löschung gelten über das Ende hinaus.'
      ]],
      ['2. Art der Verarbeitung, Daten und Betroffene', [
        'Der Anbieter speichert die Angaben und Unterlagen, berechnet daraus die Werte der Anlage V, stellt sie der Kanzlei und dem Mandanten bereit und übermittelt Nachrichten zwischen beiden. Wenn der Mandant zustimmt, sieht auch der Vertrieb, über den er gekommen ist, den Stand seines Falls.',
        'Verarbeitet werden Name, Anschrift, E-Mail-Adresse, Geburtsdatum, Steuer-Identifikationsnummer und Steuernummer, Angaben zum Ehepartner, Angaben zur Wohnung, zum Kauf, zur Finanzierung, zu Mieteinnahmen und Kosten, hochgeladene Unterlagen wie Kaufvertrag, Mietvertrag und Darlehensvertrag sowie Nachrichten und Prüfvermerke.',
        'Betroffen sind die Mandanten der Kanzlei und ihre Ehepartner, Mieter, soweit sie in Unterlagen genannt sind, die Mitarbeiter der Kanzlei und Ansprechpartner der Vertriebe.'
      ]],
      ['3. Weisungen', [
        'Der Anbieter verarbeitet die Daten nur nach dokumentierter Weisung der Kanzlei. Die Weisung ergibt sich aus dieser Vereinbarung und aus der Nutzung der Funktionen von Wohnnetto. Weitere Weisungen erteilt die Kanzlei in Textform.',
        'Hält der Anbieter eine Weisung für rechtswidrig, sagt er der Kanzlei das unverzüglich. Er darf die Ausführung aussetzen, bis die Kanzlei die Weisung bestätigt oder ändert.',
        'Der Anbieter nutzt die Daten nicht für eigene Zwecke. Zur Verbesserung des Rechenkerns wertet er nur Daten aus, aus denen keine Person mehr zu erkennen ist.'
      ]],
      ['4. Verschwiegenheit nach § 62a StBerG', [
        'Der Anbieter ist zur Verschwiegenheit über alles verpflichtet, was ihm bei der Tätigkeit für die Kanzlei bekannt wird. Er verschafft sich von fremden Geheimnissen nur insoweit Kenntnis, als das für den Betrieb von Wohnnetto erforderlich ist.',
        'Der Anbieter wurde darüber belehrt, dass er sich nach § 203 Abs. 4 StGB strafbar machen kann, wenn er ein fremdes Geheimnis unbefugt offenbart, das ihm bei dieser Tätigkeit bekannt geworden ist. Die Tat kann mit Freiheitsstrafe bis zu einem Jahr oder mit Geldstrafe bestraft werden.',
        'Der Anbieter darf weitere Personen heranziehen, nämlich eigene Mitarbeiter und die Unterauftragsverarbeiter aus der Anlage. Er verpflichtet sie vorher in Textform zur Verschwiegenheit, soweit sie Kenntnis von geschützten Daten erhalten können.'
      ]],
      ['5. Sicherheit der Verarbeitung', [
        'Der Anbieter trifft die Maßnahmen nach Art. 32 DSGVO. Dazu gehören ein Rechenzentrum in Frankfurt am Main, verschlüsselte Verbindungen, verschlüsselte Speicherung, Zugriffsregeln in der Datenbank für jeden einzelnen Datensatz, eine zweite Anmeldestufe für Kanzleien und Vertriebe und eine Protokollierung der Zugriffe. Tägliche Datensicherungen richtet der Anbieter vor dem Start des Pilotbetriebs ein.',
        'Der Anbieter darf die Maßnahmen weiterentwickeln, solange das Schutzniveau nicht sinkt. Wesentliche Änderungen teilt er der Kanzlei mit.'
      ]],
      ['6. Unterauftragsverarbeiter', [
        'Die Kanzlei ist mit den Unterauftragsverarbeitern aus der Anlage einverstanden. Will der Anbieter einen weiteren einsetzen oder einen ersetzen, informiert er die Kanzlei mindestens vier Wochen vorher. Die Kanzlei kann in dieser Zeit aus wichtigem datenschutzrechtlichem Grund widersprechen. Findet sich keine Lösung, kann sie die Nutzung von Wohnnetto beenden.',
        'Der Anbieter legt jedem Unterauftragsverarbeiter dieselben Datenschutzpflichten auf, die er selbst gegenüber der Kanzlei hat.'
      ]],
      ['7. Unterstützung der Kanzlei', [
        'Der Anbieter hilft der Kanzlei, Anfragen von Betroffenen zu beantworten, etwa auf Auskunft, Berichtigung oder Löschung. Erreicht ihn eine solche Anfrage direkt, leitet er sie an die Kanzlei weiter.',
        'Verletzungen des Schutzes personenbezogener Daten meldet der Anbieter der Kanzlei unverzüglich, spätestens 24 Stunden, nachdem er davon erfahren hat. Er unterstützt sie bei Meldungen an die Aufsichtsbehörde, bei Benachrichtigungen der Betroffenen und bei einer Datenschutz-Folgenabschätzung.'
      ]],
      ['8. Löschung und Rückgabe', [
        'Endet die Vereinbarung, kann die Kanzlei ihre Fälle innerhalb von 30 Tagen herunterladen. Danach löscht der Anbieter die Daten innerhalb von weiteren 30 Tagen, soweit ihn kein Gesetz zur Aufbewahrung verpflichtet. Die Löschung bestätigt er auf Wunsch in Textform.',
        'Die Pflicht der Kanzlei, ihre Handakten aufzubewahren, bleibt davon unberührt.'
      ]],
      ['9. Nachweise und Kontrollen', [
        'Der Anbieter gibt der Kanzlei alle Auskünfte, die sie braucht, um die Einhaltung dieser Vereinbarung nachzuweisen. Die Kanzlei darf das nach Anmeldung mit angemessener Frist auch selbst oder durch einen zur Verschwiegenheit verpflichteten Prüfer kontrollieren, ohne besonderen Anlass höchstens einmal im Jahr.'
      ]],
      ['10. Haftung und Schlussbestimmungen', [
        'Für die Haftung gilt Art. 82 DSGVO. Im Übrigen gelten die vereinbarten Bedingungen zur Nutzung von Wohnnetto.',
        'Die Vereinbarung wird durch die Bestätigung in Wohnnetto in Textform geschlossen. Änderungen bedürfen ebenfalls der Textform. Es gilt deutsches Recht. Widerspricht eine andere Vereinbarung zwischen der Kanzlei und dem Anbieter dieser Vereinbarung, geht sie beim Datenschutz und bei der Verschwiegenheit vor.'
      ]],
      ['Anlage: Unterauftragsverarbeiter', UNTERAUFTRAG]
    ],
    bestaetigung: 'Ich schließe diese Vereinbarung für {ORG} ab und bin dazu berechtigt.'
  };

  V.vertrieb = {
    rolle: 'vertrieb',
    titel: 'Vereinbarung für Vertriebspartner',
    kurz: 'Vereinbarung für Vertriebspartner',
    version: 'vertrieb-e1-2026-12',
    stand: '09.12.2026',
    intro: 'Mit Wohnnetto übergeben Sie die Daten Ihrer Käufer an ein Portal, in dem eine Steuerkanzlei die Anlage V prüft. Damit das rechtlich sauber bleibt, bestätigen Sie vorher diese Vereinbarung.',
    parteien: ['Vertriebspartner: {ORG}, im Folgenden „Vertrieb“', 'Anbieter: ' + ANBIETER + ', im Folgenden „Anbieter“'],
    abschnitte: [
      ['1. Gegenstand', [
        'Der Vertrieb nutzt Wohnnetto, um Käufern von Kapitalanlagen die Steuererklärung zu erleichtern. Er kann Käufer einladen und ihnen dabei vorhandene Angaben und Unterlagen übergeben, mit dem Rechner Beispielrechnungen erstellen und, wenn der Käufer zustimmt, den Stand seines Falls sehen.'
      ]],
      ['2. Keine Hilfe in Steuersachen', [
        'Steuerliche Beratung und die Prüfung der Anlage V übernimmt allein die Kanzlei, die der Käufer wählt. Der Vertrieb leistet keine Hilfe in Steuersachen im Sinne des Steuerberatungsgesetzes. Ergebnisse des Rechners gibt er nur als unverbindliche Beispielrechnung weiter und macht das gegenüber dem Käufer deutlich.'
      ]],
      ['3. Keine Vergütung für die Vermittlung von Mandaten', [
        'Der Käufer wählt die Kanzlei frei. Der Vertrieb verlangt und erhält weder von einer Kanzlei noch vom Anbieter eine Provision oder einen anderen Vorteil dafür, dass ein Käufer eine Kanzlei beauftragt. Steuerberater dürfen solche Vergütungen nach § 9 StBerG nicht gewähren.'
      ]],
      ['4. Daten der Käufer', [
        'Der Vertrieb übergibt nur Daten und Unterlagen, die er rechtmäßig erhalten hat und für deren Weitergabe eine Rechtsgrundlage besteht. In der Regel ist das die Einwilligung des Käufers. Der Vertrieb informiert den Käufer vorher darüber, welche Daten er an Wohnnetto übergibt.',
        'Bis der Käufer die Einladung annimmt, verarbeitet der Anbieter die übergebenen Daten im Auftrag des Vertriebs. Dafür gelten die Regeln zu Weisungen, Verschwiegenheit, Sicherheit, Unterauftragsverarbeitern, Unterstützung und Löschung aus der Vereinbarung zur Auftragsverarbeitung mit den Kanzleien entsprechend. Nimmt der Käufer die Einladung nicht an, löscht der Anbieter die Daten nach sechs Monaten.',
        'Nach der Annahme entscheidet der Käufer selbst, was mit seinen Daten geschieht. Den Stand seines Falls sieht der Vertrieb nur, solange der Käufer das erlaubt.'
      ]],
      ['5. Vertraulichkeit und Zugänge', [
        'Der Vertrieb behandelt alles, was er in Wohnnetto über Käufer erfährt, vertraulich und nutzt es nur für die Betreuung des jeweiligen Käufers. Jeder Mitarbeiter bekommt einen eigenen Zugang mit zweiter Anmeldestufe. Zugänge werden nicht weitergegeben. Scheidet ein Mitarbeiter aus, meldet der Vertrieb das, damit wir den Zugang schließen.'
      ]],
      ['6. Vergütung, Laufzeit und Haftung', [
        'Eine Vergütung für die Nutzung von Wohnnetto vereinbaren die Parteien gesondert.',
        'Die Vereinbarung läuft unbefristet. Beide Seiten können sie mit einer Frist von 30 Tagen in Textform kündigen. Verstößt der Vertrieb gegen die Abschnitte 2 bis 5, darf der Anbieter den Zugang sofort sperren.',
        'Der Anbieter haftet unbeschränkt für Vorsatz und grobe Fahrlässigkeit sowie für Schäden an Leben, Körper und Gesundheit. Bei einfacher Fahrlässigkeit haftet er nur für die Verletzung wesentlicher Pflichten und begrenzt auf den vorhersehbaren, typischen Schaden.'
      ]],
      ['7. Schlussbestimmungen', [
        'Die Vereinbarung wird durch die Bestätigung in Wohnnetto in Textform geschlossen. Es gilt deutsches Recht.'
      ]],
      ['Anlage: Unterauftragsverarbeiter', UNTERAUFTRAG]
    ],
    bestaetigung: 'Ich schließe diese Vereinbarung für {ORG} ab und bin dazu berechtigt.'
  };

  V.nutzung_kunde = {
    rolle: 'kaeufer',
    titel: 'Nutzungsbedingungen für Wohnnetto',
    kurz: 'Nutzungsbedingungen',
    version: 'nutzung-kunde-e1-2026-12',
    stand: '09.12.2026',
    intro: 'Bevor Sie loslegen, bitten wir Sie, die Nutzungsbedingungen zu bestätigen. Sie sind kurz und regeln, was Wohnnetto für Sie tut und was nicht.',
    parteien: ['Anbieter: ' + ANBIETER],
    abschnitte: [
      ['1. Was Wohnnetto ist', [
        'Wohnnetto ist eine Software. Sie hilft Ihnen, die Angaben zu Ihrer vermieteten Wohnung zu erfassen, und berechnet daraus die Werte für die Anlage V und einen möglichen Freibetrag. Das Konto ist kostenlos.',
        'Der Anbieter erbringt keine Steuerberatung. Die steuerliche Prüfung übernimmt die Kanzlei, die Sie in Wohnnetto wählen. Mit ihr schließen Sie einen eigenen Auftrag, und an sie zahlen Sie die Vergütung.'
      ]],
      ['2. Ihre Angaben', [
        'Bitte machen Sie Ihre Angaben vollständig und wahrheitsgemäß. Laden Sie nur Unterlagen hoch, die Sie selbst betreffen oder zu deren Weitergabe Sie berechtigt sind. Ihre Unterlagen bleiben Ihre. Der Anbieter nutzt sie nur, um Wohnnetto für Sie und Ihre Kanzlei zu betreiben.',
        'Ihren Zugang geben Sie nicht an andere weiter.'
      ]],
      ['3. Berechnungen', [
        'Bis eine Kanzlei Ihren Fall freigegeben hat, sind alle Ergebnisse vorläufig. Das gilt auch für die Schätzung der Steuerwirkung und den Freibetrag. Wenn Sie die Werte ohne Prüfung durch eine Kanzlei verwenden, tun Sie das in eigener Verantwortung.'
      ]],
      ['4. Verfügbarkeit', [
        'Wir bemühen uns, dass Wohnnetto ständig erreichbar ist. Für Wartung und bei Störungen kann es Unterbrechungen geben.'
      ]],
      ['5. Haftung', [
        'Der Anbieter haftet unbeschränkt für Vorsatz und grobe Fahrlässigkeit, für Schäden an Leben, Körper und Gesundheit und nach dem Produkthaftungsgesetz. Bei einfacher Fahrlässigkeit haftet er nur für die Verletzung von Pflichten, auf deren Erfüllung Sie vertrauen dürfen und die für die Nutzung wesentlich sind, und begrenzt auf den vorhersehbaren, typischen Schaden. Für die steuerliche Prüfung haftet die beauftragte Kanzlei.'
      ]],
      ['6. Konto beenden', [
        'Sie können Ihr Konto jederzeit löschen lassen, eine E-Mail an den Anbieter genügt. Der Anbieter kann die Nutzung mit einer Frist von vier Wochen beenden. Bis dahin können Sie Ihre Daten herunterladen. Hat eine Kanzlei Ihren Fall bearbeitet, bewahrt sie ihre Unterlagen nach den gesetzlichen Fristen auf.'
      ]],
      ['7. Änderungen und anwendbares Recht', [
        'Ändern sich diese Bedingungen, informieren wir Sie in Wohnnetto und bitten Sie um eine neue Bestätigung. Es gilt deutsches Recht. Zwingende Verbraucherschutzvorschriften des Staates, in dem Sie leben, bleiben unberührt.',
        'Wie wir mit Ihren Daten umgehen, steht in der Datenschutzerklärung.'
      ]]
    ],
    bestaetigung: 'Ich habe die Nutzungsbedingungen gelesen und bin einverstanden.'
  };

  function fuer(rolle) {
    return Object.keys(V).filter(function (k) { return V[k].rolle === rolle; });
  }
  function alsText(id, org) {
    var d = V[id], r = function (s) { return s.replace(/\{ORG\}/g, org || 'Ihre Organisation'); };
    return [d.titel, 'Stand ' + d.stand + ', Version ' + d.version, ''].concat(d.parteien.map(r), [''])
      .concat([].concat.apply([], d.abschnitte.map(function (a) { return [a[0]].concat(a[1].map(r), ['']); })))
      .concat([r(d.bestaetigung)]).join('\n');
  }
  window.OP_VERTRAEGE = { V: V, fuer: fuer, alsText: alsText };
})();
