const cases = ['Nominativ', 'Akkusativ', 'Dativ', 'Genitiv'];
const definite = ['der die das die', 'den die das die', 'dem der dem den', 'des der des der'];
const indefinite = ['ein eine ein –', 'einen eine ein –', 'einem einer einem –', 'eines einer eines –'];
const weak = ['-e -e -e -en', '-en -e -e -en', '-en -en -en -en', '-en -en -en -en'];
const mixed = ['-er -e -es -en', '-en -e -es -en', '-en -en -en -en', '-en -en -en -en'];
const strong = ['-er -e -es -e', '-en -e -es -e', '-em -er -em -en', '-en -er -en -er'];

function table(headers, rows, labels = cases, heading = 'Kasus') {
  return `<div class="case-scroll"><table lang="de"><thead><tr><th>${heading}</th>${headers.split(' ').map(h => `<th>${h}</th>`).join('')}</tr></thead>
  <tbody>${rows.map((row,i) => `<tr><th scope="row">${labels[i]}</th>${row.split(' ').map(v => `<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

function lesson(t) {
  const forms = rows => table('M F N Pl.', rows);
  const section = (number,title,body) => `<article><h2><span>${number}</span> ${title}</h2>${body}</article>`;
  return section(1,t('Найдите роль слова','Die Rolle erkennen','Find the role', 'Визначте роль слова'),`
    <p>${t('Сначала проверьте предлог, затем глагол. Без предлога ищите, кто действует, что передают и кому.','Prüfe zuerst die Präposition, dann das Verb. Wer handelt, was wird übergeben und wem?', 'Check the preposition first, then the verb. Who acts, what changes hands and who receives it?', 'Спочатку перевірте прийменник, потім дієслово. Якщо прийменника немає, з’ясуйте, хто діє, що передають і кому.')}</p>
    <div class="case-example" lang="de"><b>Der Vater</b> gibt <b>dem Kind</b> <b>den Schlüssel</b> <b>der Mutter</b>.<br><small>${t('Отец даёт ребёнку мамин ключ.','Wer gibt wem was? Wem gehört der Schlüssel?', 'The father gives the child the mother’s key.', 'Батько дає дитині мамин ключ.')}</small></div>
    ${cases.map((name,i)=>`<p><b>${name}</b> · ${['Wer / was? → der Vater','Wen / was? → den Schlüssel','Wem? → dem Kind','Wessen? → der Mutter'][i]}<br>${[
      t('Кто или что? Подлежащее.','Subjekt','Subject', 'Хто або що? Підмет.'),
      t('Кого или что? Здесь это предмет, который дают.','Was gibt er?', 'What does he give?', 'Кого або що? Тут це предмет, який дають.'),
      t('Кому? Получатель. Также учите глаголы целиком.','Empfänger. Lerne auch feste Verbindungen.', 'Recipient. Learn fixed verb patterns too.', 'Кому? Отримувач. Також запам’ятовуйте дієслова разом із залежними словами.')+' helfen + Dat. → Ich helfe dir.',
      t('Чей? Показывает принадлежность.','Besitz','Whose? Shows possession.', 'Чий? Указує на належність.')
    ][i]}</p>`).join('')}`)
  + section(2,t('Куда или где?', 'Wohin oder wo?', 'Where to or where?', 'Куди чи де?'),`
    <p>${t('При описании места выбирайте между двумя падежами у этих девяти предлогов.', 'Bei räumlicher Bedeutung haben diese neun Präpositionen zwei Möglichkeiten.', 'For spatial uses of these nine prepositions, choose between two cases.', 'Описуючи місце, з цими дев’ятьма прийменниками вибирайте один із двох відмінків.')}</p>
    <b lang="de">an · auf · hinter · in · neben · über · unter · vor · zwischen</b>
    <div class="case-pair"><div>Wohin? → Akkusativ<br>Ich gehe <b>in den Park</b>.<br>${t('Иду в парк. Цель — попасть внутрь.', 'Der Park ist das Ziel.', 'I walk into the park.', 'Іду в парк. Мета — потрапити всередину.')}</div>
    <div>Wo? → Dativ<br>Ich laufe <b>im Park</b>.<br>${t('Бегаю в парке. Я уже внутри.', 'Ich bin schon dort.', 'I run inside the park.', 'Бігаю в парку. Я вже всередині.')}</div></div>
    <p>im = in dem · ins = in das · am = an dem · zum = zu dem · zur = zu der</p>
    <p>${t('Само движение падеж не определяет. Эти предлоги требуют своего падежа даже при указании цели.', 'Bewegung allein entscheidet nicht. Diese Präpositionen haben einen festen Kasus.', 'Motion alone does not decide the case. These prepositions take a fixed case.', 'Сам рух не визначає відмінка. Ці прийменники вимагають певного відмінка навіть тоді, коли вказують на мету руху.')}</p>
    <p><b>Dat.</b> aus, bei, mit, nach, seit, von, zu → Ich gehe <b>zum Arzt</b>.<br><b>Akk.</b> durch, für, gegen, ohne, um → Ich gehe <b>durch den Park</b>.</p>`)
  + section(3,t('Выберите артикль','Artikel wählen','Choose the article', 'Виберіть артикль'),`
    <p>${t('Учите существительное вместе с родом. Читайте таблицу по строке падежа и столбцу рода или числа.', 'Lerne das Genus mit. Wähle die Zeile nach Kasus und die Spalte nach Genus oder Numerus.', 'Learn the gender with the noun. Pick the row by case and the column by gender or number.', 'Вивчайте іменник разом із родом. У таблиці знайдіть рядок відмінка й стовпець роду або числа.')}</p>
    <p>M · der Mann　 F · die Frau　 N · das Kind　 Pl. · die Kinder</p>
    <h3>${t('Определённый','Bestimmt','Definite', 'Означений')} · der, die, das</h3>${forms(definite)}
    <h3>${t('Неопределённый','Unbestimmt','Indefinite', 'Неозначений')} · ein, eine</h3>${forms(indefinite)}
    <p>${t('Во множественном числе ein нет. Сравните первое и повторное упоминание.', 'Kein ein im Plural. Erst neu, dann bekannt.', 'No plural of ein. Compare first mention and later reference.', 'У множині немає ein. Порівняйте першу та повторну згадки.')}</p>
    <p lang="de">Ich sehe <b>einen Hund</b>. <b>Der Hund</b> spielt. Ich sehe <b>Hunde</b>.</p>
    <p>${t('Запомните цепочку мужского рода','Merke dir die maskuline Reihe','Remember the masculine sequence', 'Запам’ятайте послідовність форм чоловічого роду')} · <b>der → den → dem → des</b>.</p>`)
  + section(4,t('Замените имя местоимением','Personalpronomen','Personal pronouns', 'Замініть ім’я займенником'),`
    <p>Ich sehe <b>den Mann → ihn</b>. Ich helfe <b>dem Mann → ihm</b>.</p>
    ${table('Akk. Dat.', ['mich mir','dich dir','ihn ihm','sie ihr','es ihm','uns uns','euch euch','sie ihnen','Sie Ihnen'], ['ich','du','er','sie','es','wir','ihr','sie','Sie'], 'Nom.')}</th><th>Nom.</th>', '<th>Nom.</th>')}
    <p>${t('Последние две строки — «они» и вежливое «Вы». Личный Genitiv редок. Для «мой» и «твой» используйте притяжательные слова.', 'Die letzten Zeilen zeigen Plural und Höflichkeitsform. Der Genitiv der Personalpronomen ist selten. Besitz zeigt ein Possessivartikel.', 'The last rows are plural “they” and formal “you”. Genitive personal pronouns are rare. Use possessives for ownership.', 'Останні два рядки — «вони» та ввічливе «Ви». Особові займенники в Genitiv трапляються рідко. Для «мій» і «твій» використовуйте присвійні форми.')}</p>
    <p>ich → mein · du → dein · er/es → sein · sie → ihr · wir → unser · ihr → euer · Sie → Ihr</p>
    <p>${t('Окончание зависит от следующего существительного, как у ein. Во множественном числе', 'Die Endung richtet sich wie bei ein nach dem Nomen. Im Plural', 'Endings follow the noun, as with ein. In the plural', 'Закінчення залежить від наступного іменника, як у ein. У множині')} · meine / meine / meinen / meiner.</p>
    <p>Ich sehe <b>meinen</b> Bruder. Ich helfe <b>meiner</b> Schwester.</p>`)
  + section(5,t('Добавьте окончание прилагательного','Adjektivendungen','Add the adjective ending', 'Додайте закінчення прикметника'),`
    <p>${t('Перед существительным проверьте, есть ли у артикля окончание. После sein прилагательное не меняется.', 'Hat der Artikel eine Endung? Nach sein bleibt das prädikative Adjektiv unverändert.', 'Check whether the article has an ending. A predicate adjective after sein stays unchanged.', 'Перед іменником перевірте, чи має артикль закінчення. Після sein прикметник не змінюється.')}</p>
    <p>Der <b>neue</b> Bus ist <b>neu</b>.</p>
    <h3>der, die, das → der gute Kaffee</h3>${forms(weak)}
    <p>${t('Только -e и -en. В Dativ, Genitiv и во всём множественном числе всегда -en.', 'Nur -e und -en. Im Dativ, Genitiv und Plural immer -en.', 'Only -e and -en. Always -en in the dative, genitive and plural.', 'Лише -e та -en. У Dativ, Genitiv і в усіх відмінках множини завжди -en.')}</p>
    <h3>ein, mein, kein → ein guter Kaffee</h3>${forms(mixed)}
    <p>ein <b>guter</b> Kaffee · ein <b>gutes</b> Brot · meine <b>guten</b> Freunde</p>
    <h3>Ø → guter Kaffee</h3>${forms(strong)}
    <p>${t('Без артикля ориентируйтесь на окончания der, die, das. Исключение — Genitiv мужского и среднего рода.', 'Ohne Artikel helfen die Endungen des bestimmten Artikels. Ausnahme im Genitiv Maskulinum und Neutrum.', 'Without an article, follow the definite article endings except in the masculine and neuter genitive.', 'Без артикля орієнтуйтеся на закінчення der, die, das. Виняток — Genitiv чоловічого й середнього роду.')}</p>
    <p>mit <b>gutem</b> Kaffee · trotz <b>starken</b> Regens</p>`)
  + section(6,t('Проверьте существительное','Nomen prüfen','Check the noun', 'Перевірте іменник'),`
    <p><b>Dativ Plural</b> · +n → die Kinder → mit den Kinder<b>n</b>.<br>${t('После -n или -s ничего не добавляйте.', 'Kein zusätzliches n nach -n oder -s.', 'No extra n after -n or -s.', 'Після -n або -s нічого не додавайте.')} mit den Frauen · mit den Autos</p>
    <p><b>Genitiv M / N</b> · ${t('обычно','meist','usually', 'зазвичай')} -(e)s → des Vater<b>s</b> · des Kind<b>es</b>.</p>
    <p><b>n-Deklination</b> · ${t('У слабых существительных мужского рода вне Nominativ ед. числа появляется -(e)n.', 'Schwache Maskulina haben außer im Nominativ Singular -(e)n.', 'Weak masculine nouns take -(e)n except in the nominative singular.', 'Іменники чоловічого роду слабкої відміни мають закінчення -(e)n в усіх формах, крім Nominativ однини.')}</p>
    <p>der Student → den Studenten → dem Studenten → des Studenten</p>`)
  + section(7,t('Какой падеж требует предлог?', 'Welchen Kasus verlangt die Präposition?', 'Which case follows the preposition?', 'Якого відмінка вимагає прийменник?'),`
    <p>${t('Запоминайте предлог вместе с короткой фразой. Подставьте der Mann и послушайте, что получилось.', 'Lerne die Präposition mit einer kurzen Wendung. Setze der Mann ein.', 'Learn each preposition in a short phrase. Try inserting der Mann.', 'Запам’ятовуйте прийменник разом із короткою фразою. Підставте der Mann і послухайте, що вийшло.')}</p>
    <div class="case-pair" lang="de">
      <div><b>Akkusativ · den / ihn</b><br>durch · für · gegen · ohne · um<p>für den Mann → für ihn<br>ohne den Mann → ohne ihn</p></div>
      <div><b>Dativ · dem / ihm</b><br>aus · bei · mit · nach · seit · von · zu · gegenüber<p>mit dem Mann → mit ihm<br>bei dem Mann → bei ihm</p></div>
    </div>
    <p>${t('В устойчивых сочетаниях глагола с предлогом учите сразу три части. Вопросы «где?» и «куда?» здесь не помогут.', 'Lerne feste Verbindungen als Einheit. Wo und wohin helfen hier nicht.', 'Learn fixed verb and preposition combinations as a unit. Spatial questions do not apply here.', 'У сталих сполученнях дієслова з прийменником учіть одразу три складники. Запитання «де?» і «куди?» тут не допоможуть.')}</p>
    <p lang="de">warten auf + Akk. → Ich warte <b>auf den Bus</b>.<br>teilnehmen an + Dat. → Ich nehme <b>an dem Kurs</b> teil.</p>`)
  + section(8,t('Падеж после глагола', 'Verben und Kasus', 'Verbs and cases', 'Відмінок після дієслова'),`
    <p>${t('Если перед дополнением нет предлога, проверьте, как глагол употребляется в немецком. Например, по-русски мы звоним кому-то, а по-немецки спрашиваем Wen rufe ich an?', 'Ohne Präposition bestimmt oft das Verb den Kasus. Lerne es mit einer Frage.', 'Without a preposition, the verb often determines the case. Learn it with a question.', 'Якщо перед додатком немає прийменника, перевірте, як дієслово вживається в німецькій мові. Наприклад, українською ми телефонуємо комусь, а німецькою запитуємо Wen rufe ich an?')}</p>
    <div class="case-pair" lang="de">
      <div><b>Wen oder was? · Akkusativ</b><p>sehen · besuchen · anrufen · fragen · treffen · brauchen · kaufen · suchen</p>Ich rufe <b>den Arzt</b> an.<br>Ich rufe <b>ihn</b> an.</div>
      <div><b>Wem? · Dativ</b><p>helfen · danken · antworten · folgen · vertrauen · gratulieren · gehören · gefallen</p>Ich antworte <b>dem Arzt</b>.<br>Ich antworte <b>ihm</b>.</div>
    </div>
    <h3>geben · zeigen · schicken · schenken</h3>
    <p>${t('У одного глагола могут быть два дополнения. Получатель стоит в Dativ, а предмет — в Akkusativ.', 'Zwei Objekte sind möglich. Der Empfänger steht im Dativ, die Sache im Akkusativ.', 'A verb can take two objects. The recipient takes the dative and the thing takes the accusative.', 'Одне дієслово може мати два додатки. Отримувач стоїть у Dativ, а предмет — в Akkusativ.')}</p>
    <p>Ich gebe <b>dem Kind</b> (wem?) <b>den Ball</b> (was?).</p>`)
  + section(9,t('А если есть модальный глагол?', 'Und mit Modalverb?', 'What about modal verbs?', 'А якщо є модальне дієслово?'),`
    <p>können · müssen · dürfen · sollen · wollen · mögen (möchte)</p>
    <p>${t('Если в конце стоит инфинитив, мысленно уберите модальный глагол. Падеж дополнения выбирайте по смысловому глаголу или предлогу.', 'Steht am Ende ein Infinitiv, denke das Modalverb weg. Das Vollverb oder die Präposition bestimmt den Kasus.', 'When there is an infinitive, mentally remove the modal verb. The main verb or the preposition determines the case.', 'Якщо в кінці стоїть інфінітив, подумки приберіть модальне дієслово. Відмінок додатка визначайте за основним дієсловом або прийменником.')}</p>
    <div class="case-example" lang="de">Ich muss <b>ihn anrufen</b>. → anrufen + Akk.<br>Ich muss <b>ihm helfen</b>. → helfen + Dat.<br>Ich muss <b>mit ihm</b> sprechen. → mit + Dat.</div>
    <p>${t('Без второго глагола возможен прямой объект.', 'Ohne zweites Verb ist ein Akkusativobjekt möglich.', 'A direct object is possible without a second verb.', 'Без другого дієслова можливий прямий додаток.')} Ich möchte <b>einen Kaffee</b>.</p>`);
}

// Each column supplies one exercise type across the ten variants.
const places = [
  ['Park','in','den','dem'], ['Küche','in','die','der'], ['Büro','in','das','dem'],
  ['Garten','in','den','dem'], ['Terrasse','auf','die','der'], ['Balkon','auf','den','dem'],
  ['Zimmer','in','das','dem'], ['Brücke','auf','die','der'], ['Hof','auf','den','dem'], ['Café','in','das','dem']
];
const people = [
  ['er','ihn','ihm'], ['du','dich','dir'], ['sie (Anna)','sie','ihr'], ['ich','mich','mir'],
  ['wir','uns','uns'], ['ihr','euch','euch'], ['sie (Anna und Tim)','sie','ihnen'], ['Sie','Sie','Ihnen'],
  ['es (das Kind)','es','ihm'], ['er (Max)','ihn','ihm']
];
const objects = ['Stift','Tasche','Buch','Tisch','Lampe','Heft','Schrank','Uhr','Rad','Mantel'];
const plurals = ['Kinder','Autos','Freunde','Frauen','Gäste','Lehrer','Schüler','Teams','Kollegen','Eltern'];
const owners = ['Vater','Kind','Student','Bruder','Lehrer','Junge','Mädchen','Mann','Arzt','Hund'];
const genitives = ['Vaters','Kindes','Studenten','Bruders','Lehrers','Jungen','Mädchens','Mannes','Arztes','Hundes'];

const prepPairs = [
  ['für','Das ist für ___ Lehrer.', 'mit','Ich fahre mit ___ Lehrer.'],
  ['durch','Wir gehen durch ___ Wald.', 'aus','Wir kommen aus ___ Wald.'],
  ['ohne','Sie reist ohne ___ Pass.', 'bei','Sie wohnt bei ___ Onkel.'],
  ['gegen','Der Ball fliegt gegen ___ Baum.', 'von','Ein Blatt fällt von ___ Baum.'],
  ['um','Wir laufen um ___ See.', 'nach','Wir essen nach ___ Kurs.'],
  ['warten auf','Ich warte auf ___ Bus.', 'teilnehmen an','Ich nehme an ___ Kurs teil.'],
  ['für','Ich lerne für ___ Test.', 'seit','Ich lerne seit ___ Sommer.'],
  ['ohne','Er kommt ohne ___ Hund.', 'zu','Er geht zu ___ Arzt.'],
  ['durch','Wir fahren durch ___ Tunnel.', 'gegenüber','Wir wohnen gegenüber ___ Bahnhof.'],
  ['gegen','Sie spielt gegen ___ Meister.', 'mit','Sie spricht mit ___ Meister.']
];
const verbPairs = [
  ['muss','anrufen','helfen'], ['kann','besuchen','antworten'],
  ['will','fragen','danken'], ['soll','treffen','folgen'],
  ['möchte','sehen','gratulieren'], ['darf','anrufen','vertrauen'],
  ['soll','suchen','helfen'], ['muss','besuchen','danken'],
  ['kann','fragen','antworten'], ['will','treffen','gratulieren']
];

export function questions(i) {
  const [place,prep,acc,dat] = places[i];
  const [person,a,d] = people[i];
  const noun = objects[i], plural = plurals[i];
  const gender = i % 3;
  const item = (topic,phrase,answer,options,why) => {
    const choices = [...new Set([answer,...options])];
    for (let j = choices.length-1; j > 0; j--) {
      const k = Math.floor(Math.random()*(j+1));
      [choices[j],choices[k]] = [choices[k],choices[j]];
    }
    return {topic,phrase,answer,choices,why};
  };
  const pronouns = [a,d,i===7?'Ihr':'ihr','ihm','ihn'].filter((v,j,arr)=>arr.indexOf(v)===j).slice(0,4);
  const patterns = [
    ['Ich fahre zum Bahnhof. → zum Bahnhof',2,'zum = zu dem → zu + Dativ'],
    ['Ich kaufe Blumen für Anna. → für Anna',1,'für + Akkusativ'],
    ['Der Zug kommt. → Der Zug',0,'Wer oder was kommt? → der Zug'],
    ['Das ist Leas Tasche. → Leas',3,'Wessen Tasche? → Leas'],
    ['Ich komme aus Berlin. → aus Berlin',2,'aus + Dativ'],
    ['Wir gehen ohne Max. → ohne Max',1,'ohne + Akkusativ'],
    ['Mir gefällt das Bild. → das Bild',0,'Was gefällt mir? → das Bild'],
    ['Das ist die Tür des Hauses. → des Hauses',3,'Wessen Tür? → des Hauses'],
    ['Wir wohnen bei Oma. → bei Oma',2,'bei + Dativ'],
    ['Wir laufen durch den Wald. → durch den Wald',1,'durch + Akkusativ']
  ];
  const [sentence,role,reason] = patterns[i];
  const [accPrep,accPhrase,datPrep,datPhrase] = prepPairs[i];
  const [modal,accVerb,datVerb] = verbPairs[i];
  const [connector,infinitive,form,rule] = [
    ['mit','sprechen','ihm','mit + Dativ'], ['auf','warten','ihn','warten auf + Akkusativ'],
    ['zu','gehen','ihm','zu + Dativ'], ['für','kochen','ihn','für + Akkusativ'],
    ['bei','wohnen','ihm','bei + Dativ'], ['ohne','reisen','ihn','ohne + Akkusativ'],
    ['von','lernen','ihm','von + Dativ'], ['gegen','spielen','ihn','gegen + Akkusativ'],
    ['mit','arbeiten','ihm','mit + Dativ'], ['auf','warten','ihn','warten auf + Akkusativ']
  ][i];
  const [transfer,recipient,thing] = [
    ['gebe','Kind','Ball'], ['zeige','Lehrer','Text'], ['schicke','Freund','Brief'],
    ['schenke','Bruder','Pullover'], ['gebe','Arzt','Pass'], ['zeige','Gast','Garten'],
    ['schicke','Vater','Link'], ['schenke','Kind','Drachen'], ['gebe','Sohn','Schlüssel'],
    ['zeige','Mädchen','Weg']
  ][i];
  const verbTask = (isAcc,withModal) => {
    const verb = isAcc ? accVerb : datVerb;
    const finite = verb === 'anrufen' ? 'rufe ___ an' : verb.slice(0,-1)+' ___';
    return item(withModal ? 'Modalverb · er' : 'Verb · er',
      withModal ? `Ich ${modal} ___ ${verb}.` : `Ich ${finite}.`,
      isAcc ? 'ihn' : 'ihm', ['er','ihn','ihm'],
      isAcc ? `${verb} + Akkusativ · Wen? → ihn` : `${verb} + Dativ · Wem? → ihm`);
  };
  const ending = /[ns]$/.test(plural) ? '' : 'n';
  const base = ['der','die','das'][gender];
  const adj = ['neuer','neue','neues'][gender];
  return [
    item('Kasus',sentence,cases[role],cases,reason),
    item('Präposition · der',accPhrase,'den',['der','den','dem'],accPrep+' + Akkusativ · der → den'),
    item('Wohin?',`Ich gehe ${prep} ___ ${place}.`,acc,['den','die','das',dat],`Wohin? → Akkusativ · ${prep} ${acc} ${place}`),
    item('Wo?',`Ich bin ${prep} ___ ${place}.`,dat,['dem','der',acc],`Wo? → Dativ · ${prep} ${dat} ${place}`),
    item(`ein · ${base} ${noun}`,`Ich brauche ___ ${noun}.`,['einen','eine','ein'][gender],['ein','eine','einen','einem'],'brauchen + Akkusativ · '+base+' → '+['einen','eine','ein'][gender]),
    item('Präposition · der',datPhrase,'dem',['der','den','dem'],datPrep+' + Dativ · der → dem'),
    item(person,'Paul sieht ___.',a,pronouns,`sehen + Akkusativ · ${person} → ${a}`),
    item(person,'Paul hilft ___.',d,pronouns,`helfen + Dativ · ${person} → ${d}`),
    item(`mein · ${base} ${noun}`,`Was ist mit ___ ${noun}?`,gender===1?'meiner':'meinem',['meinen','meine','meiner','meinem'],`mit + Dativ · ${base} → ${gender===1?'der → meiner':'dem → meinem'}`),
    item('gut · '+['der Kaffee','die Suppe','das Brot','der Kaffee','die Milch','das Brot','der Kaffee','die Äpfel','das Essen','der Tee'][i],[
      'Ich trinke ___ Kaffee.', 'Die ___ Suppe ist heiß.', 'Wir essen ___ Brot.',
      'Ich nehme den ___ Kaffee.', 'Mit ___ Milch schmeckt es besser.',
      'Das ___ Brot ist frisch.', 'Mit dem ___ Kaffee bin ich zufrieden.',
      'Ich kaufe ___ Äpfel.', 'Ich mag das ___ Essen.', 'Er trinkt ___ Tee.'
    ][i], ['guten','gute','gutes','guten','guter','gute','guten','gute','gute','guten'][i],
    ['gute','guten','guter','gutes'], [
      'Ø · Akkusativ M → -en','die · Nominativ F → -e','Ø · Akkusativ N → -es',
      'den · Akkusativ M → -en','mit + Dativ F · Ø → -er','das · Nominativ N → -e',
      'mit dem · Dativ M → -en','Ø · Akkusativ Plural → -e','das · Akkusativ N → -e','Ø · Akkusativ M → -en'
    ][i]),
    item('neu',`${gender===1?'Eine':'Ein'} ___ ${noun} liegt hier.`.replace('liegt', [3,4,6,8].includes(i)?'steht':'liegt'),adj,['neuer','neues','neue','neuen'],`Nominativ · ${base} → ${adj} ${noun}`),
    item('Dativ · '+plural,'Ich spreche von den ___.',plural+ending,[plural,plural+'n',plural+'en'],`Dativ Plural · ${plural} ${ending?'+ n':'→ Ø'}`),
    verbTask(i%2 === 1, false),
    item('Genitiv · '+owners[i],'Das ist das Foto des ___.',genitives[i],[owners[i], [2,5].includes(i)? owners[i]+'s':owners[i]+'en'],`${[2,5].includes(i)?'n-Deklination':'Genitiv · -(e)s'} → des ${genitives[i]}`),
    verbTask(i%2 === 0, true),
    item('Wem? Was?', `Ich ${transfer} ___ ${recipient} ___ ${thing}.`, 'dem … den',
      ['den … dem','dem … dem','das … den'], `Wem? → dem ${recipient} (Dat.) · Was? → den ${thing} (Akk.)`),
    verbTask(i%2 === 1, true),
    item('möchte · '+base+' '+noun, `Ich möchte ___ ${noun}.`,
      ['einen','eine','ein'][gender], ['ein','eine','einen','einem'], `Was möchte ich? → Akkusativ · ${base} ${noun}`),
    item('Modalverb + Präposition · er', `Ich ${modal} ${connector} ___ ${infinitive}.`,
      form, ['er','ihn','ihm'], `${rule} · er → ${form}`)
  ];
}

export function mountTheory(app,language) {
  const t = (ru, de, en, uk) => ({ ru, de, en, uk })[language];
  const practice = t('Тренажёр','Üben','Practice', 'Тренажер');
  const theory = t('Теория','Theorie','Theory', 'Теорія');
  const variant = t('Вариант','Variante','Set', 'Варіант');
  app.innerHTML = `<section class="cases"><header><div><small>Deutsch B1 · Grammatik</small>
    <h1>${t('Падежи','Die vier Fälle','German cases', 'Відмінки')}</h1></div>
    <div><button data-read>${theory}</button> <button data-train>${practice}</button></div></header>
    <div data-lesson>${lesson(t)}<button data-train>${practice} →</button></div>
    <div data-quiz hidden><label>${variant} <select>${Array.from({length:10},(_,i)=>`<option value="${i}">${i+1} / 10</option>`).join('')}</select></label>
    <article aria-live="polite"></article></div></section>`;
  const root = app.querySelector('.cases');
  const read = root.querySelector('[data-lesson]'), quiz = root.querySelector('[data-quiz]');
  const select = quiz.querySelector('select'), card = quiz.querySelector('article');
  let list, index, errors, chosen;
  function start(items = questions(+select.value)) {
    list = items;
    index = 0;
    errors = [];
    paint();
  }
  function paint() {
    const q = list[index];
    if (!q) {
      card.innerHTML = `<h2>${t('Верно','Richtig','Correct', 'Правильно')} · ${list.length-errors.length} / ${list.length}</h2>
        ${errors.length?`<button data-retry>${t('Повторить ошибки','Fehler üben','Retry mistakes', 'Повторити помилки')} (${errors.length})</button>`:''}
        <button data-new>${variant} ${(+select.value+1)%10+1} →</button>`;
      return;
    }
    const answers = q.answer.split(' … ');
    const example = chosen ? q.phrase.replaceAll('___', () => `<b>${answers.shift()}</b>`) : q.phrase;
    card.innerHTML = `<small>${index+1} / ${list.length} · ${q.topic}</small>
      <h2 lang="de">${example}</h2>
      ${q.choices.map((v,j)=>`<button lang="de" data-pick="${j}" ${chosen?'disabled':''} class="${!chosen?'':v===q.answer?'right':v===chosen?'wrong':''}">${v}</button>`).join('')}
      ${chosen?`<p><strong>${chosen===q.answer?t('Верно','Richtig','Correct', 'Правильно'):t('Правильный ответ','Richtige Antwort','Correct answer', 'Правильна відповідь')+' · '+q.answer}</strong><br>${q.why}</p>
      <button data-next>${index+1===list.length?t('Итог','Ergebnis','Results', 'Підсумок'):t('Дальше','Weiter','Next', 'Далі')} →</button>`:''}`;
  }
  select.onchange = () => { chosen = null; start(); };
  root.onclick = e => {
    const button = e.target.closest('button');
    if (!button) return;
    e.stopPropagation();
    const action = button.dataset;
    if ('train' in action || 'read' in action) {
      read.hidden = 'train' in action;
      quiz.hidden = !read.hidden;
      if (!list && read.hidden) start();
      root.scrollIntoView();
    } else if ('pick' in action && !chosen) {
      const q = list[index];
      chosen = q.choices[action.pick];
      if (chosen !== q.answer) errors.push(q);
      paint();
    } else if ('next' in action) {
      chosen = null;
      index++;
      paint();
    } else if ('retry' in action) start(errors);
    else if ('new' in action) {
      select.value = (+select.value+1)%10;
      start();
    }
    root.querySelector('[data-read]').setAttribute('aria-pressed',String(!read.hidden));
    root.querySelector('[data-train]').setAttribute('aria-pressed',String(read.hidden));
    if (read.hidden) card.querySelector('button:enabled')?.focus({preventScroll:true});
  };
  root.querySelector('[data-read]').setAttribute('aria-pressed','true');
}
