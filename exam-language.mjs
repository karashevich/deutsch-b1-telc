export const originalRules = [
  '„Die Fotos“ sind das Objekt von „geschickt hast“. Im Akkusativ Plural heißt das Relativpronomen „die“.',
  'Man denkt an jemanden oder etwas. Nach „an“ steht hier der Akkusativ.',
  'Man sucht nach etwas. „Nach“ verlangt den Dativ, also „nach unserem kleinen Hotel“.',
  'Bei einem Unterschied steht nach dem Komparativ „als“. Bei Gleichheit sagt man „so groß wie“.',
  'Zuerst sitzt Sven auf dem Balkon, danach fährt er los. „Bevor“ leitet den Satz mit der späteren Handlung ein.',
  '„Sich mit jemandem verstehen“ ist reflexiv. Zu „ich“ gehört im Akkusativ „mich“.',
  'Nach „hat“ braucht man das Partizip II. Bei „einladen“ steht „ge“ zwischen „ein“ und „laden“.',
  'Der Regen spricht gegen die Wanderung. „Obwohl“ zeigt diesen Gegensatz und das Verb steht am Ende.',
  'Nach „Lust haben“ folgt der Infinitiv mit „zu“. Man sagt „Lust haben, jemanden zu besuchen“.',
  'Man erzählt von etwas. „Von“ verlangt den Dativ und „das Café“ wird im Relativsatz zu „dem“.',
  'Man interessiert sich für etwas. Das Angebot steht im Akkusativ.',
  '„Noch einige Fragen“ bedeutet, dass vor der Anmeldung weitere Informationen fehlen.',
  'Ein Kurs beginnt an einem bestimmten Tag. Im Satz mit „dass“ steht „beginnt“ am Ende.',
  '„Nämlich“ nennt den Grund für die Frage nach der Uhrzeit. Es steht hier hinter „kann“.',
  'Ist die Übernachtung im Preis enthalten? Eine indirekte Ja-Nein-Frage beginnt mit „ob“.',
  'Das Einzelzimmer ist ein Wunsch unter einer Bedingung. „Falls“ bedeutet hier „wenn“.',
  'Das Ziel ist das Seminarhaus. „Zu“ verlangt den Dativ, aus „zu dem“ wird „zum“.',
  'Der Arbeitgeber bezahlt einen Teil. Die Folge beginnt mit „deshalb“, direkt danach steht „brauche“.',
  'Eine Bestätigung offiziell schreiben und übergeben heißt „eine Bestätigung ausstellen“.',
  'Wer sich schon vor der Antwort bedankt, schreibt „Vielen Dank im Voraus“. „Voraus“ schreibt man hier groß.',
];

function createSet(number, incoming, points, grammar, tasks, vocabulary, bank, gaps) {
  const choices = tasks.map(([options]) => options.split(' '));
  const key = (word, options) => 'abcdefghijklmno'[options.indexOf(word)];
  return {
    letter: { id: `exam-0${number}-letter`, incoming, points: points.map(question => ({ question })) },
    grammar, choices, vocabulary, bank,
    keys: [
      tasks.map(([,word],i) => key(word,choices[i])).join(''),
      gaps.map(([word]) => key(word,bank)).join(''),
    ],
    rules: [...tasks, ...gaps].map(row => row.at(-1)),
  };
}

export const languages = [
  createSet(2, `Hallo Alex,

endlich ist der Vertrag unterschrieben! In drei Wochen ziehe ich mit meiner Tochter in eine größere Wohnung. Am Samstag wollen wir die Möbel transportieren. Mein Bruder hat einen Lieferwagen, aber für die vielen Kisten brauchen wir noch Hilfe. Außerdem weiß ich nicht, wie ich meine vierjährige Tochter an diesem Tag beschäftigen soll. Hast du eine Idee? Wenn alles fertig ist, möchte ich die neuen Nachbarn einladen.

Liebe Grüße
Nina`, [
    'Wann Sie Nina helfen können',
    'Welche Aufgabe Sie beim Umzug übernehmen möchten',
    'Was die Tochter am Umzugstag machen könnte',
    'Wie Nina das Treffen mit den Nachbarn gestalten könnte',
  ], `Lieber Ben,

stell dir vor, seit [21] Monat habe ich einen kleinen Garten! Er gehört einer älteren Dame, [22] nicht mehr so viel draußen arbeiten kann. Ein Kollege hat mir [23] Adresse gegeben. Am Anfang wusste ich überhaupt nicht, [24] ich mit dem ganzen Platz machen sollte.

Zum Glück hat mir die Besitzerin gezeigt, wie man Kartoffeln [25]. Die ersten Tomaten habe ich schon geerntet. Sie schmecken viel [26] als die aus dem Supermarkt. Jeden Abend fahre ich mit dem Rad hin, [27] die Pflanzen zu gießen. Manchmal bleibt meine Nachbarin am Zaun stehen und wir unterhalten [28] eine Weile.

Wie wäre es, wenn du am Sonntag [29]? Bring doch deine Gitarre mit! Ich freue mich schon [30] deinen Besuch.

Bis bald
Ella`, [
    ['einen einem einer','einem','„Seit“ verlangt den Dativ. Der Monat ist männlich, also „seit einem Monat“.'],
    ['die der denen','die','Die Dame ist das Subjekt von „arbeiten kann“. Das Relativpronomen steht im Nominativ Singular.'],
    ['ihrem ihres ihre','ihre','Die Adresse gehört der Dame. „Geben“ hat hier ein weibliches Akkusativobjekt, also „ihre Adresse“.'],
    ['wo was wer','was','„Etwas mit dem Platz machen“ fragt man mit „Was mache ich mit dem Platz?“'],
    ['pflanzen pflanzt pflanze','pflanzt','„Man“ steht wie „er“ in der dritten Person Singular. Man pflanzt Kartoffeln.'],
    ['gut bestens besser','besser','Vor „als“ braucht man hier den Komparativ. Die Steigerung von „gut“ ist „besser“.'],
    ['um damit weil','um','Ella fährt und Ella gießt. Bei gleichem Subjekt drückt „um … zu“ das Ziel aus.'],
    ['sich uns euch','uns','Man unterhält sich mit jemandem. Bei „wir“ heißt es „wir unterhalten uns“.'],
    ['vorbeikommst vorbeikommen vorbeikommt','vorbeikommst','Im Nebensatz mit „wenn“ steht das Verb am Ende. „Vorbei“ bleibt mit „kommst“ verbunden.'],
    ['auf an für','auf','Der Besuch kommt erst noch. Bei Vorfreude sagt man „sich auf etwas freuen“.'],
  ], `Sehr geehrte Damen und Herren,

vor einer Woche habe ich in Ihrem Online-Shop ein Bücherregal bestellt. Das Paket wurde gestern [31]. Beim Öffnen habe ich leider [32], dass zwei Bretter beschädigt sind. Auf den Fotos im [33] können Sie die Kratzer gut erkennen.

Ich möchte das Regal gern behalten und bitte Sie [34] Ersatz für die beiden Bretter. Wie lange wird es [35], bis die neuen Teile bei mir sind? Ich brauche das Regal dringend, [36] ich nächste Woche mein Büro eröffne.

Bitte teilen Sie mir mit, [37] ich die kaputten Teile zurückschicken soll. In diesem Fall schicken Sie mir bitte einen Aufkleber für die kostenlose [38]. Unter der Telefonnummer auf der Rechnung bin ich werktags [39] acht und zwölf Uhr erreichbar.

Ich freue mich auf eine schnelle [40].

Mit freundlichen Grüßen
Jan Lorenz`, 'Antwort dauern falls Anhang geliefert über Rücksendung ob seit festgestellt um seitdem weil zwischen bestellt'.split(' '), [
    ['geliefert','Das Paket ist angekommen. Im Passiv steht „wurde“ mit dem Partizip „geliefert“.'],
    ['festgestellt','Beim Öffnen bemerkt Jan den Schaden. „Ich habe festgestellt, dass …“ beschreibt diese Entdeckung.'],
    ['Anhang','Fotos, die man mit einer E-Mail schickt, findet man „im Anhang“.'],
    ['um','Man bittet jemanden um etwas. Hier bittet Jan die Firma um Ersatz.'],
    ['dauern','Die Frage nach der Länge einer Wartezeit lautet „Wie lange wird es dauern?“'],
    ['weil','Die Eröffnung ist der Grund für die Eile. „Weil“ leitet den Grund ein und „eröffne“ steht am Ende.'],
    ['ob','Muss Jan die Teile zurückschicken oder nicht? Die indirekte Frage mit zwei Möglichkeiten beginnt mit „ob“.'],
    ['Rücksendung','Die Ware geht zurück zum Verkäufer. Der Aufkleber ist für diese Rücksendung bestimmt.'],
    ['zwischen','Zu zwei Uhrzeiten mit „und“ passt „zwischen“. Bei „von“ müsste danach „bis“ stehen.'],
    ['Antwort','Jan hat der Firma Fragen gestellt und wartet nun auf ihre Antwort.'],
  ]),
  createSet(3, `Liebe Alex,

meine Eltern feiern im August ihren dreißigsten Hochzeitstag. Meine Schwester und ich möchten sie mit einem Fest überraschen. Du kennst die beiden ja seit Jahren. Was würde ihnen wohl gefallen? Wir haben an ein Picknick am See gedacht, aber bei Regen gibt es dort keinen Schutz. Außerdem suchen wir alte Fotos für ein Album. Hast du noch Bilder von unserem gemeinsamen Urlaub?

Viele Grüße
Jonas`, [
    'Was Sie von der Idee mit dem Picknick halten',
    'Was man bei schlechtem Wetter tun könnte',
    'Wie Sie beim Fotoalbum helfen können',
    'Welches Geschenk zu den Eltern passt und warum',
  ], `Hallo Luisa,

erinnerst du dich [21] den kleinen Bahnhof in unserem Dorf? Früher war das Gebäude leer, jetzt ist dort eine Musikschule. [22] ich letzte Woche zum ersten Mal hineinging, konnte ich kaum glauben, wie schön die Räume geworden sind.

Ich habe [23] gleich für einen Gitarrenkurs angemeldet. Der Lehrer, bei [24] ich Unterricht habe, spielt auch in einer Band. Wir treffen uns jeden Dienstag [25] sieben Uhr. Zum Üben darf ich eine Gitarre mit nach Hause [26]. Das ist praktisch, denn eine eigene kann ich [27] im Moment nicht leisten.

Im Juni findet unser erstes Konzert statt. Ich bin jetzt schon nervös, [28] wir nur zwei Lieder spielen werden. Es wäre schön, [29] du im Publikum sitzen würdest. Du musst übrigens keine Karte kaufen. Der Eintritt ist für [30] Besucher kostenlos.

Alles Liebe
David`, [
    ['über für an','an','Man erinnert sich an etwas. Nach „an“ steht hier der Akkusativ „den kleinen Bahnhof“.'],
    ['Wann Wenn Als','Als','Der erste Besuch war ein einmaliges Ereignis in der Vergangenheit. Dafür nimmt man „als“.'],
    ['mir mich sich','mich','„Sich anmelden“ braucht ein Reflexivpronomen im Akkusativ. Ich melde mich an.'],
    ['den der dem','dem','„Bei“ steht mit Dativ. Aus „bei dem Lehrer“ wird im Relativsatz „bei dem“.'],
    ['im um am','um','Für eine genaue Uhrzeit nimmt man „um“. „Am“ passt zu einem Tag.'],
    ['genommen nehmen nimmt','nehmen','Nach „darf“ steht der Infinitiv ohne „zu“. Man darf etwas mit nach Hause nehmen.'],
    ['mir mich sich','mir','Man leistet sich etwas. Die Gitarre ist das Akkusativobjekt, die Person steht im Dativ „mir“.'],
    ['obwohl trotzdem deshalb','obwohl','Nur zwei Lieder und trotzdem nervös! „Obwohl“ verbindet den Gegensatz mit einem Nebensatz.'],
    ['wenn ob als','wenn','„Es wäre schön, wenn …“ drückt einen Wunsch aus. Dazu passt „würdest“.'],
    ['allen allem alle','alle','„Für“ verlangt den Akkusativ. Im Plural sagt man „für alle Besucher“.'],
  ], `Sehr geehrte Frau Beck,

im Herbst möchte ich für sechs Monate als Praktikant in Hamburg arbeiten. Auf der Internetseite Ihrer Schule habe ich gelesen, dass Sie Zimmer an Praktikanten [31]. Ich bin auf der [32] nach einem möblierten Zimmer in der Nähe des Hafens.

Mein Praktikum beginnt [33] ersten Oktober. Könnte ich schon zwei Tage vorher [34]? Ich würde gern wissen, wie hoch die monatliche [35] ist und welche Kosten noch dazukommen. Muss ich [36] Strom und Heizung extra bezahlen?

Da ich kein Auto besitze, bin ich auf öffentliche Verkehrsmittel [37]. Gibt es eine direkte [38] zum Hafen? Nächsten Freitag bin ich in Hamburg und hätte am Nachmittag [39], mir das Zimmer anzusehen. Bitte geben Sie mir bis Mittwoch [40], damit ich die Reise planen kann.

Mit freundlichen Grüßen
Pavel Nowak`, 'Zeit vermieten an angewiesen Verbindung Suche Bescheid für ausziehen Miete am über einziehen hoch seit'.split(' '), [
    ['vermieten','Die Schule bietet Zimmer gegen Geld an. Sie vermietet Zimmer an Praktikanten. Die Praktikanten mieten sie.'],
    ['Suche','„Auf der Suche nach etwas sein“ bedeutet „etwas suchen“.'],
    ['am','Bei einem genauen Datum sagt man „am ersten Oktober“. „Im Oktober“ nennt nur den Monat.'],
    ['einziehen','Am Anfang des Aufenthalts zieht man ein, am Ende zieht man aus.'],
    ['Miete','Der Betrag, den man jeden Monat für ein Zimmer zahlt, heißt „Miete“.'],
    ['für','Man bezahlt für eine Leistung. Hier geht es um die Kosten für Strom und Heizung.'],
    ['angewiesen','„Auf etwas angewiesen sein“ heißt, dass man etwas unbedingt braucht. Pavel hat kein Auto.'],
    ['Verbindung','Eine Fahrt ohne Umsteigen nennt man eine direkte Verbindung.'],
    ['Zeit','„Zeit haben, etwas zu tun“ passt zu dem freien Nachmittag für die Besichtigung.'],
    ['Bescheid','„Jemandem Bescheid geben“ bedeutet, jemanden zu informieren. Pavel braucht die Information bis Mittwoch.'],
  ]),
  createSet(4, `Hallo Alex,

ich habe eine Stelle in einer Bäckerei bekommen! Die Arbeit macht mir Spaß, aber meine Schicht beginnt morgens um fünf. Um diese Zeit fährt noch kein Bus. Mit dem Fahrrad brauche ich eine halbe Stunde. Abends bin ich oft so müde, dass ich gleich nach dem Essen einschlafe. Wie schaffst du es eigentlich, so früh aufzustehen? Wir haben uns lange nicht gesehen. Am Mittwoch habe ich frei.

Dein Karim`, [
    'Wie Sie die Nachricht über Karims neue Stelle finden',
    'Welchen Weg zur Arbeit Sie empfehlen und warum',
    'Was Karim gegen die Müdigkeit tun könnte',
    'Wann und wo Sie sich treffen möchten',
  ], `Liebe Anja,

ich schreibe dir aus Wien, [21] ich gerade meine Schwester besuche. Sie wohnt seit einem Jahr hier und kennt schon die [22] Cafés der Stadt. Gestern hat sie mich in ein Lokal [23], das früher ein Kino war. Dort hängen noch die alten Bilder an [24] Wänden.

Bei einem Stück Kuchen haben wir lange [25] unsere Kindheit gesprochen. Meine Schwester hat mir erzählt, [26] sie damals unbedingt Schauspielerin werden wollte. Das habe ich gar nicht gewusst!

Morgen machen wir einen Ausflug mit dem Schiff. Hoffentlich ist das Wetter so schön [27] heute. Ich möchte unterwegs viele Fotos machen und [28] später ein paar davon schicken. [29] du Lust hast, können wir nächstes Jahr zusammen herfahren. Dann bleiben wir aber mindestens eine Woche, denn drei Tage [30] viel zu kurz.

Liebe Grüße
Sofia`, [
    ['wohin wo woher','wo','Die Schwester wird in Wien besucht. Die Frage lautet „Wo?“. „Wohin?“ fragt nach einem Ziel.'],
    ['schönsten schönstes schönste','schönsten','Nach „die“ im Plural hat das Adjektiv die Endung „-en“. Der Superlativ lautet „die schönsten Cafés“.'],
    ['mitnimmt mitnehmen mitgenommen','mitgenommen','Im Perfekt heißt es „sie hat mich mitgenommen“. Bei „mitnehmen“ steht „ge“ nach „mit“.'],
    ['die den der','den','Wo hängen die Bilder? Bei einem festen Ort steht „an“ mit Dativ. Der Plural lautet „an den Wänden“.'],
    ['über zu bei','über','Ein Thema nennt man mit „über“ und Akkusativ. Wir sprechen über unsere Kindheit.'],
    ['denn dass damit','dass','Der zweite Satz gibt den Inhalt der Erzählung wieder. „Sie hat erzählt, dass …“ leitet ihn ein.'],
    ['als wie so','wie','Bei Gleichheit benutzt man „so … wie“. Für einen Unterschied sagt man „schöner als“.'],
    ['du dich dir','dir','Man schickt jemandem etwas. Anja bekommt die Fotos, deshalb steht „dir“ im Dativ.'],
    ['Wenn Ob Als','Wenn','Die Reise hängt davon ab, ob Anja Lust hat. Eine solche Bedingung formuliert man mit „wenn“.'],
    ['ist sind seid','sind','Das Subjekt „drei Tage“ steht im Plural. Die dritte Person Plural von „sein“ ist „sind“.'],
  ], `Sehr geehrte Damen und Herren,

mit großem [31] habe ich Ihren Bericht über die Arbeit im Tierheim gelesen. Ich würde gern in meiner Freizeit bei Ihnen [32]. Früher hatte meine Familie selbst zwei Hunde. Deshalb habe ich schon viel [33] im Umgang mit Tieren.

Zurzeit arbeite ich von Montag bis Freitag in einem Geschäft. Ich könnte also nur am Wochenende zur [34] stehen. Ist es möglich, regelmäßig mit den Hunden spazieren zu [35]? Auf Ihrer Webseite steht, dass neue Helfer zuerst an einer kurzen Schulung [36] müssen. Wann findet der nächste Termin [37]?

Ich möchte außerdem wissen, wie alt man mindestens sein [38]. Meine Tochter ist fünfzehn und würde mich gern [39]. Über eine Einladung zu einem persönlichen Gespräch würde ich mich sehr [40].

Mit freundlichen Grüßen
Helene Kurz`, 'begleiten Erfahrung anbieten muss Verfügung freuen teilnehmen statt helfen gehen Interesse kennen geben Zeit bekommt'.split(' '), [
    ['Interesse','„Mit großem Interesse habe ich … gelesen“ ist eine höfliche Einleitung für eine Anfrage zu einem Bericht.'],
    ['helfen','Helene möchte das Tierheim unterstützen. Nach „würde gern“ steht der Infinitiv „helfen“.'],
    ['Erfahrung','Helene kennt Hunde aus ihrer Familie. Man sagt „Erfahrung im Umgang mit Tieren haben“.'],
    ['Verfügung','„Zur Verfügung stehen“ heißt hier, dass Helene Zeit hat und helfen kann.'],
    ['gehen','Die Verbindung lautet „mit einem Hund spazieren gehen“. Das „zu“ steht vor „gehen“.'],
    ['teilnehmen','Man nimmt an einer Schulung teil. Nach „müssen“ braucht man den ganzen Infinitiv „teilnehmen“.'],
    ['statt','Das Verb „stattfinden“ ist trennbar. In der Frage steht „findet“ vorne und „statt“ am Ende.'],
    ['muss','Das Mindestalter ist eine Pflicht. Man fragt „Wie alt muss man sein?“ Im Nebensatz steht „muss“ am Ende.'],
    ['begleiten','Die Tochter möchte mit ihrer Mutter mitkommen. „Jemanden begleiten“ verlangt den Akkusativ „mich“.'],
    ['freuen','Der höfliche Wunsch am Schluss lautet „Über eine Einladung würde ich mich freuen“.'],
  ]),
  createSet(5, `Hallo Alex,

unser Sportverein wird im September fünfzig Jahre alt. Wir planen einen Tag der offenen Tür, damit auch Familien aus der Umgebung uns kennenlernen. Ich soll mich um das Programm für die Kinder kümmern. Du hast doch schon öfter Kinderfeste organisiert. Was kommt bei den Kleinen gut an? Wir brauchen auch noch Leute, die am Nachmittag helfen. Hättest du Zeit und Lust?

Viele Grüße
Maja`, [
    'Welche Erfahrungen Sie mit Kinderfesten haben',
    'Welche Spiele Sie für den Tag empfehlen',
    'Was der Verein dafür vorbereiten muss',
    'Ob und wie Sie selbst helfen können',
  ], `Hallo Paul,

danke für deinen Tipp mit dem Flohmarkt! Am Samstag habe ich dort zum ersten Mal selbst Sachen verkauft. [21] es am Morgen noch dunkel war, standen die ersten Händler schon vor dem Eingang. Ich hatte Glück und bekam einen Platz direkt neben [22] Imbiss.

Eine Frau kaufte alle Bücher, [23] ich als Kind so gern gelesen hatte. Für ihre Tochter suchte sie außerdem [24] kleinen Rucksack. Leider hatte ich keinen dabei. Am meisten habe ich mich darüber gefreut, [25] endlich jemand mein altes Radio haben wollte. Es war fast so alt wie ich, [26] es funktionierte noch einwandfrei.

Vom Geld möchte ich [27] neue Schuhe kaufen. Die brauche ich für unsere Wanderung. Hast du schon angefangen, die Strecke [28] planen? Ruf mich doch an, sobald du mehr [29]. Dann können wir auch gleich besprechen, was wir alles [30] müssen.

Bis Freitag
Lotte`, [
    ['Trotzdem Deshalb Obwohl','Obwohl','Es war noch dunkel und trotzdem waren die Händler da. Bei „obwohl“ steht das Verb „war“ am Satzende.'],
    ['einen einem eine','einem','„Neben“ beschreibt hier einen festen Ort. „Der Imbiss“ wird im Dativ zu „einem Imbiss“.'],
    ['die denen der','die','„Ich“ ist das Subjekt. Gelesen hat Lotte die Bücher, darum steht das Relativpronomen im Akkusativ Plural.'],
    ['ein einem einen','einen','Was suchte die Frau? „Der Rucksack“ ist ein männliches Akkusativobjekt, also „einen kleinen Rucksack“.'],
    ['ob denn dass','dass','„Darüber“ kündigt den Grund der Freude an. „Ich habe mich darüber gefreut, dass …“ nennt eine Tatsache.'],
    ['sondern aber weil','aber','Das Radio ist alt und funktioniert trotzdem. „Aber“ verbindet die beiden Hauptsätze. „Sondern“ braucht vorher eine Verneinung.'],
    ['mir mich sich','mir','Lotte kauft Schuhe für sich selbst. Man kauft jemandem etwas, also „ich kaufe mir Schuhe“.'],
    ['um zu für','zu','Nach „anfangen“ benutzt man den Infinitiv mit „zu“. Hier heißt es „die Strecke zu planen“.'],
    ['wissen weißt weiß','weißt','Das Verb „wissen“ ist unregelmäßig. Es heißt „ich weiß“, aber „du weißt“.'],
    ['mitgenommen mitnimmst mitnehmen','mitnehmen','Nach „müssen“ steht der Infinitiv. Das trennbare Verb bleibt als Infinitiv zusammen.'],
  ], `Sehr geehrter Herr Aydin,

für vergangenen Sonntag hatte ich bei Ihnen eine Führung durch Ihre Stadt für zehn Personen online [31]. Der Rundgang hat uns sehr gut gefallen. Leider habe ich auf dem Rückweg [32], dass meine Brille fehlt. Ich kann mich genau daran [33], dass ich sie im Museum noch getragen habe.

Zum Schluss haben wir im Hof eine Pause [34]. Vielleicht liegt die Brille noch dort auf einer Bank. Sie hat einen roten Rahmen und befindet [35] in einer schwarzen Tasche. Könnten Sie bitte beim Museum [36], ob jemand die Brille abgegeben hat?

Sollte sie wieder auftauchen, schicken Sie sie mir bitte per [37] an die unten angegebene Adresse. Die Kosten dafür [38] ich selbstverständlich. Für den Fall, dass Sie noch Fragen [39], erreichen Sie mich täglich ab 17 Uhr.

Vielen Dank für Ihre [40]!

Mit freundlichen Grüßen
Eva Klein`, 'gemacht Post nachfragen verlassen erinnere sich Hilfe gebucht haben erinnern bemerkt geht übernehme Empfang vergessen'.split(' '), [
    ['gebucht','Wer einen Platz bei einer Führung reserviert, hat eine Führung gebucht.'],
    ['bemerkt','Auf dem Rückweg fällt Eva zum ersten Mal auf, dass die Brille fehlt. Sie hat es bemerkt.'],
    ['erinnern','„Sich daran erinnern, dass …“ beschreibt eine Erinnerung. Nach „kann“ steht der Infinitiv.'],
    ['gemacht','Die feste Verbindung lautet „eine Pause machen“. Im Perfekt heißt es „wir haben eine Pause gemacht“.'],
    ['sich','Das Verb heißt „sich befinden“. Zur Brille in der dritten Person passt „sie befindet sich“.'],
    ['nachfragen','Eva möchte eine Auskunft vom Museum. „Bei jemandem nachfragen, ob …“ drückt das aus.'],
    ['Post','Eine Sendung an eine Adresse verschickt man „per Post“.'],
    ['übernehme','„Die Kosten übernehmen“ heißt bezahlen. Das Subjekt ist „ich“, daher die Endung „-e“.'],
    ['haben','Man hat Fragen. Zum höflichen „Sie“ gehört die Verbform „haben“.'],
    ['Hilfe','Eva bedankt sich für die Unterstützung bei der Suche. „Vielen Dank für Ihre Hilfe“ ist eine höfliche Schlussformel.'],
  ]),
  createSet(6, `Hallo Alex,

ich habe vor, im Sommer eine Woche ohne Handy und Computer zu verbringen. In letzter Zeit sitze ich jeden Abend stundenlang vor dem Bildschirm und schlafe danach schlecht. Am liebsten würde ich für ein paar Tage in die Berge fahren. Meine Freunde glauben, dass ich das ohne Internet keinen Tag schaffe. Was meinst du? Vielleicht möchtest du sogar mitkommen?

Liebe Grüße
Tom`, [
    'Was Sie von Toms Plan halten',
    'Wann und wofür Sie selbst das Handy benutzen',
    'Welche Aktivitäten Sie für die Woche vorschlagen',
    'Ob Sie mitkommen können und warum',
  ], `Liebe Fatima,

nun bin ich schon vier Wochen in meiner neuen Firma. Du hast mich gefragt, [21] mir die Arbeit gefällt. Ja, sehr! Besonders nett finde ich die Kollegin, mit [22] ich das Büro teile. Sie hat mir am ersten Tag alles in Ruhe [23].

Jeden Morgen besprechen wir kurz, was zu tun ist. [24] kann jeder selbst entscheiden, womit er anfängt. Ich beantworte meistens zuerst die E-Mails, [25] ich morgens am besten schreiben kann. In der Mittagspause gehen wir oft zusammen in [26] Park hinter der Firma.

Nächsten Monat soll ich zum ersten Mal allein zu einem Kunden fahren. Mein Chef hat gesagt: „An deiner Stelle [27] ich den Zug nehmen.“ Das ist sicher bequemer [28] eine lange Autofahrt. Weißt du vielleicht, [29] man günstige Fahrkarten bekommt? Ich würde die Reise gern so früh wie möglich [30].

Herzliche Grüße
Milan`, [
    ['ob dass wenn','ob','„Gefällt dir die Arbeit?“ kann man mit Ja oder Nein beantworten. Indirekt fragt man, ob die Arbeit gefällt.'],
    ['die dem der','der','„Mit“ verlangt den Dativ. Bei einer Kollegin heißt es „mit der“.'],
    ['erklären erklärt erklärte','erklärt','Nach „hat“ steht das Partizip II. Verben mit „er-“ bilden es ohne zusätzliches „ge-“.'],
    ['Nachdem Bevor Danach','Danach','Erst die Besprechung, danach die Entscheidung. „Danach“ beginnt einen Hauptsatz, das Verb „kann“ folgt sofort.'],
    ['denn weil deshalb','weil','Der Grund steht in einem Nebensatz mit „kann“ am Ende. Nach „denn“ müsste es „ich kann“ heißen.'],
    ['den dem der','den','Wohin gehen die Kollegen? Bei einem Ziel steht „in“ mit Akkusativ, also „in den Park“.'],
    ['würde würdest würden','würde','„An deiner Stelle würde ich …“ ist ein Ratschlag. Die Verbform richtet sich nach „ich“.'],
    ['wie so als','als','„Bequemer“ ist ein Komparativ. Zwei verschiedene Möglichkeiten vergleicht man dann mit „als“.'],
    ['wer wo wem','wo','Milan sucht eine Verkaufsstelle. „Man“ ist schon das Subjekt, gefragt wird nach dem Ort.'],
    ['geplant plant planen','planen','Mit „würde gern“ steht der Infinitiv ohne „zu“ am Satzende.'],
  ], `Sehr geehrte Damen und Herren,

vor drei Monaten bin ich Mitglied in Ihrem Schwimmverein [31]. Bisher habe ich immer dienstags am Training für Anfänger teilgenommen. [32] einer Änderung meiner Arbeitszeiten kann ich diesen Termin ab Mai nicht mehr wahrnehmen.

Ich möchte gern in die Gruppe am Donnerstag [33]. Gibt es dort noch einen freien [34]? Ich habe gehört, dass das Training donnerstags in einem anderen Bad stattfindet. Bitte schicken Sie mir die genaue [35], damit ich den Weg finde.

Außerdem interessiere ich mich [36] den Schwimmkurs für Kinder. Mein Sohn ist sechs Jahre alt und kann noch nicht schwimmen. Ab welchem [37] dürfen Kinder bei Ihnen mitmachen? Muss ein Elternteil während des Unterrichts im Bad [38]? Falls der Kurs schon voll ist, setzen Sie meinen Sohn bitte auf die [39].

Ich danke Ihnen für Ihre Mühe und hoffe, bald von Ihnen zu [40].

Mit freundlichen Grüßen
Alina Weiß`, 'bleiben Platz zum Warteliste Alter für sobald geworden hören wechseln wegen lassen Adresse gegen früher'.split(' '), [
    ['geworden','Früher war Alina kein Mitglied. Die Veränderung beschreibt man mit „Mitglied werden“, im Perfekt „bin Mitglied geworden“.'],
    ['wegen','Die Änderung ist der Grund für das Problem. „Wegen einer Änderung“ antwortet auf die Frage „Warum?“.'],
    ['wechseln','Alina möchte von einer Gruppe in eine andere. Man sagt „in eine andere Gruppe wechseln“.'],
    ['Platz','Wer noch teilnehmen kann, bekommt einen freien Platz in der Gruppe.'],
    ['Adresse','Um das andere Schwimmbad zu finden, braucht Alina Straße und Hausnummer, also die genaue Adresse.'],
    ['für','Das Verb „sich interessieren“ steht mit „für“ und Akkusativ. Hier folgt „den Schwimmkurs“.'],
    ['Alter','„Ab welchem Alter?“ fragt nach der unteren Altersgrenze. Nach „ab“ steht der Dativ.'],
    ['bleiben','Alina fragt, ob ein Elternteil die ganze Zeit dort sein muss. „Im Bad bleiben“ bedeutet, nicht wegzugehen.'],
    ['Warteliste','Ist der Kurs voll, kann der Name auf eine Warteliste kommen. Man setzt jemanden auf diese Liste.'],
    ['hören','„Ich hoffe, bald von Ihnen zu hören“ bedeutet, dass man auf eine Antwort wartet.'],
  ]),
];
