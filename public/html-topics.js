'use strict';

// Each topic uses a stable ID and the existing section/step structure. The
// editor adapter supplies the HTML validator when the course is connected.
const htmlTopics = [{
  id:'html-intro',
  course:'html',
  title:'HTMLga kirish',
  blurb:'HTML yordamida brauzerga sahifa mazmunini tanishtiring.',
  thumb:'<b style="color:#b45309;font:700 25px monospace">&lt;HTML&gt;</b>',
  sections:[{
    title:'Birinchi sahifa',
    blurb:'Teglar yordamida matn va sarlavha yarating.',
    steps:[{
      id:'greeting', title:'Birinchi salom', editor:'html',
      learn:'<p>HTML — veb-sahifa mazmunini belgilash tili. Masalan, <code>&lt;p&gt;</code> va <code>&lt;/p&gt;</code> orasiga yozilgan matn abzas bo‘lib ko‘rinadi.</p>',
      example:'<p>Assalomu alaykum!</p>',
      task:'<p>Abzas yarating va uning ichiga <strong>Salom, dunyo!</strong> deb yozing.</p>',
      hint:'Abzasning ochuvchi va yopuvchi teglarini yozing, matnni ularning orasiga joylashtiring.',
      html:'', css:'',
      checks:[{kind:'text',selector:'p',text:'Salom, dunyo!',label:'Salom matni `p` elementi ichida',message:'`p` elementi ichidagi matnni tekshiring.'}]
    },{
      id:'heading-and-paragraph', title:'Sarlavha va xabar', editor:'html',
      learn:'<p><code>h1</code> sahifaning asosiy sarlavhasini, <code>p</code> esa abzasni bildiradi. Brauzer har birini alohida element sifatida ko‘rsatadi.</p>',
      example:'<h1>Tabiat</h1>\n<p>Daraxtlar havoni tozalaydi.</p>',
      task:'<p><code>h1</code> ichiga <strong>Kitob haftaligi</strong>, undan keyingi abzasga <strong>Kutubxonaga xush kelibsiz.</strong> deb yozing.</p>',
      hint:'Har bir matnni o‘z teg jufti orasiga yozing. Avval sarlavha, keyin abzas keladi.',
      html:'', css:'',
      checks:[
        {kind:'text',selector:'h1',text:'Kitob haftaligi',label:'Asosiy sarlavha yozilgan',message:'`h1` ichidagi sarlavhani tekshiring.'},
        {kind:'text',selector:'p',text:'Kutubxonaga xush kelibsiz.',label:'Abzas yozilgan',message:'`p` ichidagi xabarni tekshiring.'},
        {kind:'order',first:'h1',second:'p',label:'Sarlavha abzasdan oldin',message:'Avval sarlavhani, keyin abzasni joylashtiring.'}
      ]
    },{
      id:'school-profile', title:'O‘zingizni tanishtiring', editor:'html',
      learn:'<p>HTML ichidagi matnni tahrirlasangiz, brauzer yangi mazmunni ko‘rsatadi. Teg nomlari element vazifasini bildiradi.</p>',
      example:'<h1>Kitobxon</h1>\n<p>Men to‘garakka qatnayman.</p>',
      task:'<p>Sarlavhadagi namunaviy so‘zni o‘z ismingiz bilan almashtiring. Abzasga maktabingiz nomini yozing.</p>',
      hint:'Teglarni saqlang. Faqat ularning orasidagi namunaviy matnni o‘zgartiring.',
      html:'<h1>Ismingiz</h1>\n<p>Maktabingiz</p>\n', css:'',
      checks:[
        {kind:'changed-text',selector:'h1',text:'Ismingiz',label:'Sarlavhada ismingiz bor',message:'`h1` dagi namunaviy matnni ismingizga almashtiring.'},
        {kind:'changed-text',selector:'p',text:'Maktabingiz',label:'Abzasda maktabingiz bor',message:'`p` dagi namunaviy matn o‘rniga maktabingiz nomini yozing.'}
      ]
    },{
      id:'quiz-intro',title:'HTMLga kirish — test',questions:[
        {q:'HTML sahifada asosan nima uchun ishlatiladi?',options:['Mazmun va uning tuzilishini belgilash uchun','Ranglarni hisoblash uchun','Internet tezligini oshirish uchun','Ma’lumotlar bazasini boshqarish uchun'],answer:0,why:'HTML elementlari sahifa mazmuni va tuzilishini ifodalaydi.'},
        {q:'Qaysi til sahifaning ko‘rinishini bezashga xizmat qiladi?',options:['HTML','CSS','SQL','Markdown'],answer:1,why:'CSS rang, o‘lcham va joylashuv kabi ko‘rinishni boshqaradi.'},
        {q:'Brauzer `<p>Salom</p>` ni qanday ko‘rsatadi?',options:['Teglarni qalin matn sifatida','Faqat ochuvchi tegni','Salom yozilgan abzas sifatida','Bo‘sh rasm sifatida'],answer:2,why:'Brauzer teglarni talqin qiladi va abzas mazmunini ko‘rsatadi.'},
        {q:'HTML qanday til hisoblanadi?',options:['Ma’lumotlar bazasi tili','Protsessor tili','Uslublash tili','Belgilash tili'],answer:3,why:'HTML elementlar orqali hujjat mazmunini belgilaydi.'},
        {q:'Sahifadagi tugma bosilganda murakkab xatti-harakatni qaysi til boshqarishi mumkin?',options:['JavaScript','HTML','CSS','PNG'],answer:0,why:'JavaScript sahifaga dasturlashtirilgan xatti-harakat qo‘shadi.'}
      ]
    }]
  }]
}];
htmlTopics.push({
  id:'html-document', course:'html', title:'HTML hujjatining tuzilishi',
  blurb:'Hujjatning bosh qismi, mazmuni va brauzer yorlig‘ini ajrating.',
  thumb:'<b style="color:#b45309;font:700 25px monospace">&lt;head&gt;</b>',
  sections:[{title:'Hujjat qismlari',blurb:'HTML hujjatining asosiy qismlarini yozing.',steps:[
    {id:'document-skeleton',title:'Hujjatning asosiy qismlari',editor:'html',
      learn:'<p><code>&lt;!DOCTYPE html&gt;</code> hujjat turini bildiradi. <code>html</code> ichidagi <code>head</code> xizmat ma’lumotlarini, <code>body</code> esa sahifa mazmunini saqlaydi.</p>',
      example:'<!DOCTYPE html>\n<html>\n  <head></head>\n  <body></body>\n</html>',
      task:'<p>Berilgan boshlanishdan so‘ng <code>html</code> elementini yarating. Uning ichida avval <code>head</code>, keyin <code>body</code> bo‘lsin. Ikkalasini yoping.</p>',
      hint:'Avval tashqi elementni yozing, ichiga ikkita qo‘shni bo‘lim joylashtiring.',html:'<!DOCTYPE html>\n',css:'',
      checks:[{kind:'doctype',label:'DOCTYPE boshida yozilgan',message:'Hujjat boshiga `<!DOCTYPE html>` qo‘ying.'},{kind:'document',label:'`head` va `body` kerakli tartibda',message:'`html` ichida avval `head`, keyin `body` joylashganini tekshiring.'}]},
    {id:'tab-title',title:'Brauzer yorlig‘idagi nom',editor:'html',
      learn:'<p><code>title</code> matni brauzer yorlig‘ida ko‘rinadi. U sahifa ichidagi <code>h1</code> sarlavhasining o‘rnini bosmaydi.</p>',
      example:'<head>\n  <title>Sport klubi</title>\n</head>',
      task:'<p><code>head</code> ichiga <code>title</code> qo‘shing va uning matnini <strong>Maktab kutubxonasi</strong> qiling.</p>',
      hint:'Yorliq nomini ko‘rinadigan sahifa qismiga emas, hujjatning bosh qismiga joylashtiring.',
      html:'<!DOCTYPE html>\n<html lang="uz">\n  <head></head>\n  <body>\n    <h1>Kutubxona</h1>\n  </body>\n</html>\n',css:'',
      checks:[{kind:'title',text:'Maktab kutubxonasi',label:'Yorliq nomi `head` ichida',message:'`head` ichidagi `title` matnini tekshiring.'},{kind:'body-text',selector:'h1',text:'Kutubxona',label:'Sahifadagi sarlavha saqlangan',message:'`body` ichidagi Kutubxona sarlavhasini saqlang.'}]},
    {id:'visible-body',title:'Ko‘rinadigan mazmun',editor:'html',
      learn:'<p>Brauzer sahifaning ko‘rinadigan mazmunini <code>body</code> ichidan oladi. Hujjat haqidagi ma’lumotlar esa <code>head</code> da bo‘ladi.</p>',
      example:'<body>\n  <p>Bugun uchrashamiz.</p>\n</body>',
      task:'<p><code>body</code> ichiga <strong>Bugun fan kuni.</strong> matnli abzas qo‘shing. Yorliq nomini saqlang.</p>',
      hint:'Ko‘rinishi kerak bo‘lgan abzasni yopuvchi `body` tegidan oldin yozing.',
      html:'<!DOCTYPE html>\n<html lang="uz">\n  <head>\n    <title>Yangilik</title>\n  </head>\n  <body></body>\n</html>\n',css:'',
      checks:[{kind:'body-text',selector:'p',text:'Bugun fan kuni.',label:'Xabar `body` ichida',message:'Abzas va uning matni `body` ichida bo‘lsin.'},{kind:'title',text:'Yangilik',label:'Yorliq nomi saqlangan',message:'`title` matnini saqlang.'}]},
    {id:'repair-head-body',title:'Qismlarni to‘g‘ri joylashtiring',editor:'html',
      learn:'<p><code>title</code> bosh qismga, ko‘rinadigan sarlavha esa sahifa qismiga tegishli. Brauzer xato joylashgan teglarni o‘zi ko‘chirishi mumkin.</p>',
      example:'<head>\n  <title>To‘garak</title>\n</head>\n<body>\n  <h1>Dars jadvali</h1>\n</body>',
      task:'<p>Hujjatni tuzating. <strong>Sport</strong> yorliq nomi, <strong>Musobaqa</strong> esa sahifadagi asosiy sarlavha bo‘lsin. Avval bosh qism, keyin sahifa qismi kelsin.</p>',
      hint:'Ikki matnning vazifasini aniqlang, keyin teglarni mos bo‘limlarga ko‘chiring.',
      html:'<!DOCTYPE html>\n<html>\n  <body>\n    <title>Sport</title>\n  </body>\n  <head>\n    <h1>Musobaqa</h1>\n  </head>\n</html>\n',css:'',
      checks:[{kind:'document',label:'Bo‘limlar to‘g‘ri tartibda',message:'`head` ni `body` dan oldin joylashtiring.'},{kind:'title',text:'Sport',label:'Yorliqda Sport',message:'Sport nomini `head` ichidagi `title` ga yozing.'},{kind:'body-text',selector:'h1',text:'Musobaqa',label:'Sahifada Musobaqa sarlavhasi',message:'Sarlavhani `body` ichiga ko‘chiring.'}]},
    {id:'language',title:'Hujjat tilini belgilang',editor:'html',
      learn:'<p><code>lang</code> atributi hujjat tilini bildiradi. O‘zbek tili uchun <code>uz</code> kodi ishlatiladi.</p>',
      example:'<html lang="en">\n  <head></head>\n  <body></body>\n</html>',
      task:'<p><code>html</code> elementining tilini o‘zbekcha qilib belgilang. Mavjud tuzilmani saqlang.</p>',
      hint:'Til kodi qaysi ochuvchi tegga tegishli ekaniga e’tibor bering.',
      html:'<!DOCTYPE html>\n<html>\n  <head>\n    <title>Maktab</title>\n  </head>\n  <body>\n    <h1>Assalomu alaykum</h1>\n  </body>\n</html>\n',css:'',
      checks:[{kind:'document-attribute',tag:'html',name:'lang',value:'uz',label:'Hujjat tili `uz`',message:'`html` ochuvchi tegidagi `lang` qiymatini tekshiring.'},{kind:'document',label:'Hujjat qismlari saqlangan',message:'`head` va `body` tuzilishini saqlang.'}]},
    {id:'complete-document',title:'Mustaqil hujjat',editor:'html',
      learn:'<p>To‘liq hujjat turi, til, yorliq nomi va ko‘rinadigan mazmuni bilan birga tayyorlanadi.</p>',
      example:'<!DOCTYPE html>\n<html lang="uz">\n  <head>\n    <title>Sport</title>\n  </head>\n  <body>\n    <h1>Klub</h1>\n  </body>\n</html>',
      task:'<p>Noldan o‘zbekcha hujjat yarating. Yorliq nomi <strong>Tabiat</strong>, sahifadagi <code>h1</code> esa <strong>Yashil maktab</strong> bo‘lsin.</p>',
      hint:'Tashqi tuzilmadan boshlang. Yorliq nomi va sarlavhani turli bo‘limlarga joylashtiring.',html:'',css:'',
      checks:[{kind:'doctype',label:'DOCTYPE hujjat boshida',message:'DOCTYPE ni `html` dan oldin yozing.'},{kind:'document',label:'Hujjat qismlari to‘g‘ri',message:'`html`, `head` va `body` teglarini tekshiring.'},{kind:'document-attribute',tag:'html',name:'lang',value:'uz',label:'Til `uz`',message:'`html` tilini `uz` qiling.'},{kind:'title',text:'Tabiat',label:'Yorliq nomi',message:'Yorliq nomini `head` ichiga yozing.'},{kind:'body-text',selector:'h1',text:'Yashil maktab',label:'Sahifa sarlavhasi',message:'`h1` ni kerakli matn bilan `body` ichiga yozing.'}]},
    {id:'quiz-document',title:'Hujjat tuzilishi — test',questions:[
      {q:'Brauzer yorlig‘i nomi qaysi elementga yoziladi?',options:['h1','title','body','p'],answer:1,why:'Yorliq nomi `head` ichidagi `title` elementida bo‘ladi.'},
      {q:'Ko‘rinadigan abzas odatda qayerga yoziladi?',options:['head ichiga','DOCTYPE ichiga','body ichiga','title ichiga'],answer:2,why:'Sahifaning ko‘rinadigan mazmuni `body` ichida joylashadi.'},
      {q:'O‘zbek tilini ko‘rsatadigan atribut qaysi?',options:['lang="uz"','title="uz"','class="uz"','style="uz"'],answer:0,why:'`lang` atributi til kodini bildiradi.'},
      {q:'`<!DOCTYPE html>` ning vazifasi nima?',options:['Sahifaga sarlavha chizadi','Matn rangini belgilaydi','Rasmni joylashtiradi','Hujjat turini bildiradi'],answer:3,why:'DOCTYPE brauzerga HTML hujjat turini bildiradi.'},
      {q:'Standart hujjatda `html` ichidagi qismlar qaysi tartibda keladi?',options:['body, head','head, body','title, html','p, DOCTYPE'],answer:1,why:'Bosh qismdan so‘ng sahifa mazmuni joylashadi.'}
    ]}
  ]}]
});
function htmlText(selector,text,label){return {kind:'text',selector,text,label,message:label+' shartini tekshiring.'};}
function htmlCount(selector,count,label){return {kind:'count',selector,count,label,message:label+' shartini tekshiring.'};}
function htmlTag(name,tagType,label){return {kind:'source-tag',name,tagType,label,message:label+' shartini tekshiring.'};}
function htmlRule(kind,label,extra={}){return {kind,label,message:label+' shartini tekshiring.',...extra};}
function htmlLesson(id,title,learn,task,hint,html,checks){
  return {id,title,editor:'html',learn:'<p>'+learn+'</p>',task:'<p>'+task+'</p>',hint,html,css:'',checks};
}
htmlTopics.push({id:'html-syntax',course:'html',title:'HTML sintaksisi',
  blurb:'Teglarni ochish, yopish va ichma-ich joylashtirishni mashq qiling.',thumb:'<b style="color:#b45309;font:700 25px monospace">&lt;/&gt;</b>',
  sections:[{title:'Teglar va elementlar',blurb:'Teg juftlari va bo‘sh elementlarni tekshiring.',steps:[
    htmlLesson('opening-tag','Ochuvchi tegni to‘ldiring','Element matni odatda ochuvchi va yopuvchi teg orasida turadi.','Namuna boshiga <code>p</code> ning ochuvchi tegini qo‘ying. Matn <strong>Yangi dars</strong> bo‘lib qolsin.','Yopuvchi teg qaysi nom bilan yozilganiga qarang.','Yangi dars</p>',[
      htmlText('p','Yangi dars','Abzas matni'),htmlTag('p','open','Ochuvchi teg')]),
    htmlLesson('closing-tag','Yopuvchi tegni yozing','Ba’zi elementlarning yopuvchi tegini brauzer o‘zi tiklaydi. Ushbu mashqda uni o‘zingiz yozing.','<code>h1</code> sarlavhasini yopuvchi teg bilan tugating.','Yopuvchi teg nomidan oldin qiya chiziq qo‘yiladi.','<h1>Fan haftaligi',[
      htmlText('h1','Fan haftaligi','Sarlavha matni'),htmlTag('h1','close','Yopuvchi teg')]),
    htmlLesson('multiple-paragraphs','Uchta abzas','Har bir abzas o‘z elementi bo‘lishi mumkin. Bu mashqda ularni alohida yopib yozing.','Uchta abzas yozing: <strong>Bahor keldi.</strong>, <strong>Gullar ochildi.</strong> va <strong>Qushlar qaytdi.</strong>','Har bir gapga o‘z teg juftini bering.','',[
      htmlCount('p',3,'Uchta abzas'),htmlText('p:nth-of-type(1)','Bahor keldi.','Birinchi abzas'),htmlText('p:nth-of-type(2)','Gullar ochildi.','Ikkinchi abzas'),htmlText('p:nth-of-type(3)','Qushlar qaytdi.','Uchinchi abzas'),htmlRule('nesting','Teglar to‘g‘ri yopilgan',{explicit:true})]),
    htmlLesson('repair-nesting','Ichma-ich teglarni tuzating','Ichkarida ochilgan element tashqaridagi elementdan oldin yopiladi.','Koddagi ichma-ich joylashuvni tuzating. <strong>muhim</strong> so‘zi <code>strong</code> ichida va abzas ichida qolsin.','Qaysi teg eng oxirida ochilganini toping.','<p>Bu <strong>muhim</p></strong>',[
      htmlText('p strong','muhim','Ajratilgan so‘z abzas ichida'),htmlRule('nesting','Teglarning yopilish tartibi')]),
    htmlLesson('void-elements','Bo‘sh elementlar','<code>br</code> va <code>hr</code> bo‘sh elementlardir. Ular uchun yopuvchi teg kerak emas.','Abzasda <strong>Bir</strong> va <strong>Ikki</strong> so‘zlari orasiga <code>br</code> qo‘ying. Abzasdan keyin <code>hr</code> yozing. Bo‘sh elementlarni yopuvchi teg bilan yozmang.','Qator uzilishi abzas ichida, ajratgich esa undan keyin bo‘ladi.','<p>BirIkki</p>',[
      htmlText('p','BirIkki','Abzasdagi ikki so‘z'),htmlCount('p br',1,'Abzas ichida bitta `br`'),htmlCount('hr',1,'Bitta `hr`'),htmlRule('order','Abzas ajratgichdan oldin',{first:'p',second:'hr'}),htmlRule('void-closing','Bo‘sh elementlarda yopuvchi teg yo‘q')]),
    htmlLesson('short-document','Qisqa hujjat yozing','Teglarni tartibli joylashtirish kodni o‘qishni osonlashtiradi. Brauzer bo‘sh joy va qator tashlashning turli usullarini qabul qiladi.','<code>h1</code> da <strong>To‘garak</strong>, keyingi <code>p</code> da <strong>Bugun mashg‘ulot bor.</strong> yozing. Shu mashqda ikkala yopuvchi tegni ham ko‘rsating.','Ikki elementni ketma-ket yozib, teg juftlarini tekshiring.','',[
      htmlText('h1','To‘garak','Sarlavha'),htmlText('p','Bugun mashg‘ulot bor.','Abzas'),htmlRule('order','Sarlavha abzasdan oldin',{first:'h1',second:'p'}),htmlRule('nesting','Teglar to‘liq yopilgan',{explicit:true})]),
    {id:'quiz-syntax',title:'HTML sintaksisi — test',questions:[
      {q:'`<p>Salom</p>` yozuvida `</p>` nimani bildiradi?',options:['Yopuvchi tegni','Atributni','Izohni','Yangi qatorni'],answer:0,why:'Qiya chiziqli teg `p` elementini yopadi.'},
      {q:'Qaysi yozuvda teglar to‘g‘ri joylashgan?',options:['<p><strong>Matn</p></strong>','<p><strong>Matn</strong></p>','<p></strong>Matn</p>','<strong><p>Matn</strong>'],answer:1,why:'Ichkarida ochilgan `strong` avval yopiladi.'},
      {q:'Qaysi element odatda yopuvchi tegsiz yoziladi?',options:['p','strong','br','h1'],answer:2,why:'`br` bo‘sh elementdir.'},
      {q:'`<h1>Fan</h1>` da element mazmuni qaysi?',options:['h1','</h1>','<h1>','Fan'],answer:3,why:'Ikki teg orasidagi matn element mazmunidir.'},
      {q:'HTML kodida chekinish va qator tashlashning asosiy foydasi nima?',options:['Kodni o‘qishni osonlashtiradi','Har bir qatorni yangi sahifaga chiqaradi','Har doim shriftni kattalashtiradi','DOCTYPE ni almashtiradi'],answer:0,why:'Tartibli kod ichma-ich tuzilmani ko‘rishni osonlashtiradi.'}
    ]}
  ]}]
});
htmlTopics.push({id:'html-attributes',course:'html',title:'HTML atributlari',
  blurb:'Teglarga qo‘shimcha ma’lumot berishni o‘rganing.',thumb:'<b style="color:#b45309;font:700 25px monospace">id="…"</b>',
  sections:[{title:'Atributlar va qiymatlar',blurb:'ID, sinf, til va boshqa atributlarni sinab ko‘ring.',steps:[
    htmlLesson('heading-id','Sarlavhaga ID bering','Atribut ochuvchi teg ichida yoziladi. ID sahifadagi bitta elementni aniqlashga xizmat qiladi.','Sarlavhaga <code>id="news"</code> qo‘shing. Shu ID boshqa elementda bo‘lmasin.','Atributni ochuvchi teg nomidan keyin joylashtiring.','<h1>Yangiliklar</h1>',[
      htmlRule('attribute','Sarlavhaning ID qiymati',{selector:'h1',name:'id',value:'news'}),htmlRule('unique-id','ID yagona',{selector:'#news'}),htmlText('h1','Yangiliklar','Sarlavha matni')]),
    htmlLesson('shared-class','Bir xil sinf','Bir xil <code>class</code> qiymati bir nechta elementga berilishi mumkin.','Ikkala abzasga <code>note</code> sinfini bering. Matnlarni saqlang.','Har bir abzasning ochuvchi tegini alohida tekshiring.','<p>Ertaga dars bor.</p>\n<p>Daftaringizni oling.</p>',[
      htmlCount('p.note',2,'Ikkala abzasda `note` sinfi'),htmlText('p:nth-of-type(1)','Ertaga dars bor.','Birinchi xabar'),htmlText('p:nth-of-type(2)','Daftaringizni oling.','Ikkinchi xabar')]),
    htmlLesson('multiple-classes','Ikkita sinf','Bir elementning bir nechta sinfi bitta <code>class</code> atributida bo‘sh joy bilan ajratiladi.','Belgiga <code>badge</code> va <code>new</code> sinflarini bering.','Ikkala nomni bitta atribut qiymatiga yozish mumkin.','<span>Yangi</span>',[
      htmlText('span.badge.new','Yangi','Ikkala sinfli belgi'),htmlCount('span',1,'Bitta belgi')]),
    htmlLesson('title-attribute','Qo‘shimcha izoh','<code>title</code> atributi elementga qisqa qo‘shimcha ma’lumot biriktiradi.','<code>abbr</code> o‘rnida tayyorlangan <code>span</code> ga <code>title="Axborot texnologiyalari"</code> qo‘shing.','Atribut qiymatini qo‘shtirnoqqa olish o‘qishni osonlashtiradi.','<span>AT</span>',[
      htmlRule('attribute','Qo‘shimcha izoh',{selector:'span',name:'title',value:'Axborot texnologiyalari'}),htmlText('span','AT','Qisqartma')]),
    htmlLesson('element-language','Matn tilini belgilang','Alohida elementning tili umumiy hujjat tilidan farq qilishi mumkin.','<strong>Hello</strong> abzasining <code>lang</code> qiymatini <code>en</code> qiling.','Til atributi kerakli abzasning ochuvchi tegida bo‘ladi.','<p>Hello</p>',[
      htmlRule('attribute','Abzas tili',{selector:'p',name:'lang',value:'en'}),htmlText('p','Hello','Abzas matni')]),
    htmlLesson('inline-style','Matn rangini belgilang','<code>style</code> atributiga CSS deklaratsiyasi yozish mumkin. Katta loyihalarda alohida CSS fayli qulayroq.','Abzasga inline uslub orqali <code>color: blue</code> bering.','Qiymatni <code>style</code> atributiga yozing, xossa va qiymatni ikki nuqta ajratadi.','<p>Osmon</p>',[
      htmlRule('style','Matnning inline rangi',{selector:'p',name:'color',value:'blue'}),htmlText('p','Osmon','Matn')]),
    htmlLesson('repair-attribute','Atribut xatosini tuzating','Atribut nomi bilan qiymati tenglik belgisi orqali bog‘lanadi. Qo‘shtirnoq qiymat chegarasini aniq ko‘rsatadi.','Xato atributni tuzating: abzasning sinfi <code>notice</code> bo‘lsin.','Atribut nomidan keyin qiymat qanday ajratilganiga qarang.','<p class"notice">Dars boshlandi.</p>',[
      htmlText('p.notice','Dars boshlandi.','Sinf va xabar')]),
    htmlLesson('profile-attributes','Profil atributlari','Bitta elementda bir nechta turli atribut bo‘lishi mumkin.','<code>article</code> ga yagona <code>profile</code> ID va <code>card</code> sinfini bering. Sarlavhaga <code>title="O‘quvchi"</code> qo‘shing. Matnlarni saqlang.','Tashqi karta va sarlavhaning ochuvchi teglarini alohida tahrirlang.','<article>\n  <h2>Aziza</h2>\n  <p>Shaxmat klubi</p>\n</article>',[
      htmlCount('article#profile.card',1,'Profil ID va sinfi'),htmlRule('unique-id','Profil ID yagona',{selector:'#profile'}),htmlRule('attribute','Sarlavha izohi',{selector:'article h2',name:'title',value:'O‘quvchi'}),htmlText('article p','Shaxmat klubi','Klub matni')]),
    {id:'quiz-attributes',title:'Atributlar — test',questions:[
      {q:'Atribut odatda qayerda yoziladi?',options:['Yopuvchi tegdan keyin','Ochuvchi teg ichida','Faqat izoh ichida','Faqat matn o‘rnida'],answer:1,why:'Atribut elementning ochuvchi tegida beriladi.'},
      {q:'`class="card active"` nimani bildiradi?',options:['Bitta nomida bo‘sh joyli ID','Ikkita alohida element','Bir elementda ikkita sinf','Faqat `active` ID'],answer:2,why:'Sinf nomlari bo‘sh joy bilan ajratiladi.'},
      {q:'Qaysi atribut qisqa qo‘shimcha ma’lumot beradi?',options:['title','lang','id','class'],answer:0,why:'`title` elementga qo‘shimcha izoh biriktiradi.'},
      {q:'Qaysi ID ishlatilishi to‘g‘ri?',options:['Bir xil ID ni barcha kartalarga berish','ID ni faqat CSS fayliga yozish','Har bir so‘zga bitta ID berish','Bir sahifada ID ni yagona saqlash'],answer:3,why:'ID hujjat ichida yagona bo‘lishi kerak.'},
      {q:'Quyidagi qiymatlardan qaysi biri HTML da qo‘shtirnoqsiz ham yozilishi mumkin?',options:['Ikki so‘zli qiymat','Bo‘sh joysiz `uz`','Tenglik belgili matn','Qo‘shtirnoq belgisi'],answer:1,why:'Ba’zi sodda qiymatlar qo‘shtirnoqsiz ham yaroqli. Qo‘shtirnoq ishlatish o‘qishni osonlashtiradi.'}
    ]}
  ]}]
});
htmlTopics.push({id:'html-comments',course:'html',title:'HTML izohlari',
  blurb:'Izoh yozing va mazmunni vaqtincha yashirishni mashq qiling.',thumb:'<b style="color:#b45309;font:700 25px monospace">&lt;!-- --&gt;</b>',
  sections:[{title:'Izohlar',blurb:'Brauzer ko‘rsatmaydigan HTML izohlarini yozing.',steps:[
    htmlLesson('comment-heading','Sarlavha ustidagi izoh','HTML izohi <code>&lt;!--</code> bilan boshlanib, <code>--&gt;</code> bilan tugaydi. Izoh sahifada ko‘rinmaydi.','Sarlavhadan oldin <strong>Sarlavha</strong> so‘zi bor HTML izohini qo‘shing.','Izoh tegini sarlavhaning yuqorisiga yozing.','<h1>Fan haftaligi</h1>',[
      htmlText('h1','Fan haftaligi','Sarlavha'),htmlRule('comment-before','Izoh sarlavhadan oldin',{selector:'h1',text:'Sarlavha'})]),
    htmlLesson('multiline-comment','Ko‘p qatorli izoh','Bitta HTML izohi bir necha qatorga yoyilishi mumkin.','Kamida ikki qatorli HTML izohi yozing. Unda <strong>Reja</strong> so‘zi bo‘lsin. Abzasni saqlang.','Izoh chegaralari orasida Enter bosib, ikkinchi qatorni yozing.','<p>Bugungi mavzu</p>',[
      htmlRule('comment-multiline','Ko‘p qatorli izoh',{text:'Reja'}),htmlText('p','Bugungi mavzu','Abzas saqlangan')]),
    htmlLesson('hide-paragraph','Abzasni vaqtincha yashiring','HTML kodini izoh ichiga olsangiz, u natijada ko‘rinmaydi, lekin manbada qoladi.','<strong>Eski e’lon</strong> abzasini o‘chirmasdan HTML izohi ichiga oling. Ikkinchi abzas ko‘rinib qolsin.','Butun birinchi element izoh chegaralari orasida turishi kerak.','<p>Eski e’lon</p>\n<p>Yangi e’lon</p>',[
      htmlRule('commented','Eski abzas izoh ichida',{selector:'p',text:'Eski e’lon'}),htmlText('p','Yangi e’lon','Yangi e’lon ko‘rinadi')]),
    htmlLesson('repair-comment','Izoh belgisini tuzating','HTML va CSS izohlari turlicha yoziladi. HTML da qiya chiziqli CSS izohi ishlatilmaydi.','Koddagi CSS uslubidagi izohni HTML izohiga aylantiring. <strong>Eslatma</strong> so‘zini saqlang.','HTML izohi undov va ikkita chiziq bilan boshlanadi.','/* Eslatma */\n<p>Dars boshlandi.</p>',[
      htmlRule('comment','HTML izohida Eslatma',{text:'Eslatma'}),htmlRule('no-text','Eski belgi natijada ko‘rinmaydi',{text:'/* Eslatma */'}),htmlText('p','Dars boshlandi.','Xabar saqlangan')]),
    htmlLesson('organize-comments','Sahifaga izoh qo‘shing','Izohlar koddagi bo‘limlarning vazifasini tushuntirishga yordam beradi.','<strong>Mavzu</strong> so‘zi bor izohni sarlavhadan oldin, <strong>Xabar</strong> so‘zi bor izohni abzasdan oldin joylashtiring.','Har izohni u tushuntiradigan elementdan oldin yozing.','<h1>Klub</h1>\n<p>Uchrashuv juma kuni.</p>',[
      htmlRule('comment-before','Mavzu izohi sarlavhadan oldin',{selector:'h1',text:'Mavzu'}),htmlRule('comment-before','Xabar izohi abzasdan oldin',{selector:'p',text:'Xabar'}),htmlText('h1','Klub','Sarlavha'),htmlText('p','Uchrashuv juma kuni.','Abzas')]),
    {id:'quiz-comments',title:'HTML izohlari — test',questions:[
      {q:'Qaysi yozuv HTML izohi?',options:['/* Izoh */','<!-- Izoh -->','// Izoh','# Izoh'],answer:1,why:'HTML izohi `<!--` va `-->` orasida yoziladi.'},
      {q:'HTML izohi odatda sahifada qanday ko‘rinadi?',options:['Katta sarlavha bo‘ladi','Qizil matn bo‘ladi','Ko‘rinmaydi','Avtomatik tugmaga aylanadi'],answer:2,why:'Brauzer HTML izohining mazmunini sahifa matni sifatida ko‘rsatmaydi.'},
      {q:'Abzasni o‘chirmasdan vaqtincha yashirishning bir usuli qaysi?',options:['Uni HTML izohi ichiga olish','Uning teg nomini ko‘paytirish','DOCTYPE ichiga yozish','Yopuvchi tegini olib tashlash'],answer:0,why:'Izoh ichidagi markup sahifada element sifatida yaratilmaydi.'},
      {q:'CSS ichidagi `/* izoh */` haqida qaysi fikr to‘g‘ri?',options:['Bu HTML ning yagona izoh sintaksisi','Bu brauzer yorlig‘i nomi','Bu HTML abzasidir','Bu CSS izohining yozilishidir'],answer:3,why:'CSS va HTML izohlarining belgilari turlicha.'},
      {q:'HTML izohi necha qatordan iborat bo‘lishi mumkin?',options:['Faqat bir qatordan','Bir yoki bir necha qatordan','Faqat ikki qatordan','Qator tashlash taqiqlangan'],answer:1,why:'Izoh chegaralari orasida bir necha qator bo‘lishi mumkin.'}
    ]}
  ]}]
});
htmlTopics.push({id:'html-debugging',course:'html',title:'Sintaksis xatolarini tuzatish',
  blurb:'Brauzer tiklab yuborishi mumkin bo‘lgan xatolarni manbada toping.',thumb:'<b style="color:#b45309;font:700 25px monospace">&lt;!&gt;</b>',
  sections:[{title:'Xatoni toping',blurb:'Teg, atribut va hujjat xatolarini tuzating.',steps:[
    htmlLesson('wrong-close','Noto‘g‘ri yopuvchi teg','Ochuvchi va yopuvchi teg nomlari mos bo‘lishi kerak.','Sarlavhaning yopuvchi tegini tuzating va <strong>Yangilik</strong> matnini saqlang.','Ochilgan sarlavha darajasini yopuvchi teg bilan solishtiring.','<h1>Yangilik</h2>',[
      htmlText('h1','Yangilik','Sarlavha'),htmlRule('nesting','Teglar mos yopilgan')]),
    htmlLesson('missing-close','Yetishmayotgan teg','HTML ayrim yopuvchi teglarni ixtiyoriy deb hisoblaydi. Bu mashqda abzas yopuvchi tegini aniq yozish talab qilinadi.','Abzasga yopuvchi teg qo‘shing.','Teg nomidan oldin qiya chiziq qo‘yishni unutmang.','<p>Ertaga uchrashamiz.',[
      htmlText('p','Ertaga uchrashamiz.','Abzas'),htmlTag('p','close','Abzasning yopuvchi tegi')]),
    htmlLesson('misspelled-tag','Teg nomini tuzating','Brauzer notanish teg nomini siz istagan sarlavha deb qabul qilmaydi.','<code>h11</code> xatosini <code>h1</code> ga tuzating. Matnni saqlang.','Asosiy sarlavha nomida bitta raqam bor.','<h11>Fan olami</h11>',[
      htmlText('h1','Fan olami','Asosiy sarlavha'),htmlRule('no-tag','Xato teg olib tashlangan',{name:'h11'}),htmlRule('nesting','Teglar mos yopilgan')]),
    htmlLesson('crossed-tags','Kesishgan teglar','Ichkarida ochilgan element tashqi elementdan oldin yopiladi.','Abzas va <code>em</code> teglarining yopilish tartibini tuzating.','Oxirgi ochilgan teg birinchi yopiladi.','<p>Bu <em>muhim</p></em>',[
      htmlText('p em','muhim','Abzas ichidagi urg‘u'),htmlRule('nesting','Yopilish tartibi')]),
    htmlLesson('broken-quote','Qo‘shtirnoqni yoping','Atribut qiymatining ochuvchi qo‘shtirnog‘i yopilishi kerak.','<code>title</code> qiymatini <strong>Kitob</strong> qilib, singan qo‘shtirnoqni tuzating.','Atribut qiymati tugagan joyni ko‘rsating.','<p title="Kitob>O‘qish vaqti</p>',[
      htmlRule('attribute','Izoh qiymati',{selector:'p',name:'title',value:'Kitob'}),htmlRule('attribute-syntax','Atribut sintaksisi'),htmlText('p','O‘qish vaqti','Abzas')]),
    htmlLesson('broken-equals','Atribut ajratgichi','Atribut nomi bilan qiymatini tenglik belgisi bog‘laydi. Qo‘shtirnoq tavsiya etiladi, sodda qiymatlar esa qo‘shtirnoqsiz ham yaroqli.','Abzasga <code>note</code> sinfini beradigan xato yozuvni tuzating.','Nom bilan qiymat orasidagi belgini tekshiring.','<p class"note">Xabar</p>',[
      htmlText('p.note','Xabar','Sinfli abzas'),htmlRule('attribute-syntax','Atribut sintaksisi')]),
    htmlLesson('broken-comment','Tugallanmagan izoh','Izohning boshlanishi va oxiri alohida belgilar bilan ko‘rsatiladi.','Izohni tuzating va keyingi <strong>E’lon</strong> sarlavhasi ko‘rinadigan bo‘lsin.','Izoh tugashidagi oxirgi belgini tekshiring.','<!-- Mavzu --\n<h1>E’lon</h1>',[
      htmlRule('comment','Mavzu izohi',{text:'Mavzu'}),htmlText('h1','E’lon','Ko‘rinadigan sarlavha'),htmlRule('nesting','Izoh va teglar tugallangan')]),
    htmlLesson('broken-document','Bo‘limlarni tuzating','Hujjatda bosh qism va sahifa qismi to‘g‘ri tartibda bo‘lishi kerak.','Bosh va sahifa qismlarini tuzating. Yorliq <strong>Klub</strong>, sahifadagi sarlavha <strong>Uchrashuv</strong> bo‘lsin.','Qaysi matn yorliqqa, qaysi biri sahifaga tegishli?','<!DOCTYPE html>\n<html>\n  <body>\n    <title>Klub</title>\n  </body>\n  <head>\n    <h1>Uchrashuv</h1>\n  </head>\n</html>',[
      htmlRule('doctype','DOCTYPE'),htmlRule('document','Hujjat qismlari'),htmlRule('title','Yorliq',{text:'Klub'}),htmlRule('body-text','Sahifa sarlavhasi',{selector:'h1',text:'Uchrashuv'})]),
    htmlLesson('combined-errors','Bir nechta xatoni tuzating','Bir xato tuzatilgandan so‘ng qolgan teg va atributlarni ham tekshiring.','Sarlavhani <code>h1</code>, abzas sinfini <code>note</code> qiling. Ikkala elementni ham yoping va matnlarni saqlang.','Teg nomini, atribut ajratgichini va yopuvchi teglarni navbat bilan tekshiring.','<h11>Sayohat</h11><p class"note">Yo‘lga chiqamiz.',[
      htmlText('h1','Sayohat','Sarlavha'),htmlText('p.note','Yo‘lga chiqamiz.','Sinfli abzas'),htmlRule('no-tag','Xato teg olib tashlangan',{name:'h11'}),htmlRule('attribute-syntax','Atribut sintaksisi'),htmlRule('nesting','Teglar yopilgan',{explicit:true})]),
    htmlLesson('profile-repair','Profil sahifasini tiklang','Butun sahifani tuzatishda avval tuzilma, keyin atribut va mazmunni tekshirish qulay.','Hujjatni tuzating: til <code>uz</code>, yorliq <strong>Profil</strong>, sahifadagi <code>h1</code> <strong>Aziza</strong>, <code>p</code> sinfi <code>bio</code> va matni <strong>Shaxmat klubi</strong> bo‘lsin. Teglarni yoping.','Hujjatning tashqi qismlaridan boshlang, keyin abzas atributini tekshiring.','<!DOCTYPE html><html lang="uz><head><title>Profil</title></head><body><h1>Aziza</h2><p class"bio">Shaxmat klubi</body></html>',[
      htmlRule('doctype','DOCTYPE'),htmlRule('document','Hujjat tuzilishi'),htmlRule('document-attribute','O‘zbek tili',{tag:'html',name:'lang',value:'uz'}),htmlRule('title','Yorliq',{text:'Profil'}),htmlRule('body-text','Sarlavha',{selector:'h1',text:'Aziza'}),htmlRule('body-text','Tarjimai hol',{selector:'p.bio',text:'Shaxmat klubi'}),htmlRule('attribute-syntax','Atributlar'),htmlRule('nesting','Teglar yopilishi',{explicit:true})]),
    {id:'quiz-debugging',title:'Xatolarni tuzatish — test',questions:[
      {q:'`<h1>Salom</h2>` da qaysi qism noto‘g‘ri?',options:['Yopuvchi teg nomi','Matn','Ochuvchi teg','Qiya chiziqning mavjudligi'],answer:0,why:'`h1` elementining yopuvchi tegi `</h1>` bo‘ladi.'},
      {q:'`<p class"note">` ni qanday tuzatish mumkin?',options:['class ni yopuvchi tegga ko‘chirish','class dan so‘ng `=` qo‘yish','p ni olib tashlash','Qiymatni boshqa elementga yozish'],answer:1,why:'Atribut nomi bilan qiymati tenglik belgisi orqali bog‘lanadi.'},
      {q:'Brauzer `<p>Matn` yozuvini ko‘rsatsa, qaysi fikr to‘g‘ri?',options:['Har qanday ichma-ichlik to‘g‘ri','Barcha teglar manbada aniq yopilgan','Abzasning yopuvchi tegi HTML da ayrim holatda ixtiyoriy','Sahifada hech narsa yo‘q'],answer:2,why:'HTML ayrim yopuvchi teglarni tashlab ketishga ruxsat beradi.'},
      {q:'`<p><em>Matn</p></em>` ni qanday tuzatish kerak?',options:['Faqat p ni o‘chirish','em ni bo‘sh qoldirish','Barcha qavslarni olib tashlash','Avval em, keyin p ni yopish'],answer:3,why:'Ichkaridagi element tashqaridagidan oldin yopiladi.'},
      {q:'`<h11>` haqida qaysi fikr to‘g‘ri?',options:['U HTML ning standart h1–h6 sarlavhalaridan biri emas','U h1 ga teng','U har doim sintaksisni to‘xtatadi','U doctype vazifasini bajaradi'],answer:0,why:'Standart sarlavha darajalari h1 dan h6 gacha.'}
    ]}
  ]}]
});
htmlTopics.push({id:'html-headings',course:'html',title:'Sarlavhalar',
  blurb:'Sahifa va maqola tuzilishini sarlavhalar bilan ifodalang.',thumb:'<b style="color:#b45309;font:700 25px monospace">H1–H6</b>',
  sections:[{title:'Sarlavha darajalari',blurb:'Asosiy mavzu va uning bo‘limlarini ajrating.',steps:[
    htmlLesson('main-heading','Asosiy sarlavha','<code>h1</code> asosiy mavzuni bildiradi. Sarlavha darajasi faqat matn kattaligi uchun tanlanmaydi.','<strong>Tabiat klubi</strong> matnli <code>h1</code> yarating.','Matnni asosiy sarlavha teg juftiga joylashtiring.','',[
      htmlText('h1','Tabiat klubi','Asosiy sarlavha')]),
    htmlLesson('six-levels','Olti daraja','HTML da <code>h1</code> dan <code>h6</code> gacha oltita sarlavha darajasi mavjud.','Ketma-ket <code>h1</code> dan <code>h6</code> gacha oltita sarlavha yarating. Matnlari mos ravishda <strong>1</strong> dan <strong>6</strong> gacha bo‘lsin.','Har bir daraja uchun teg nomidagi sonni o‘zgartiring.','',[
      ...[1,2,3,4,5,6].map(n=>htmlText('h'+n,String(n),n+'-darajali sarlavha')),
      ...[1,2,3,4,5].map(n=>htmlRule('order',n+'-daraja keyingisidan oldin',{first:'h'+n,second:'h'+(n+1)}))]),
    htmlLesson('title-subtitle','Mavzu va bo‘lim','<code>h2</code> asosiy mavzu ichidagi bo‘lim sarlavhasini bildirishi mumkin.','<code>h1</code> ga <strong>Kitob haftaligi</strong>, keyingi <code>h2</code> ga <strong>Uchrashuvlar</strong> yozing.','Bosh mavzuni yuqoriroq darajaga qo‘ying.','',[
      htmlText('h1','Kitob haftaligi','Asosiy mavzu'),htmlText('h2','Uchrashuvlar','Bo‘lim'),htmlRule('order','Mavzu bo‘limdan oldin',{first:'h1',second:'h2'})]),
    htmlLesson('article-outline','Maqola rejasi','Sarlavhalar o‘quvchi va yordamchi texnologiyalarga hujjat rejasini tushunishga yordam beradi.','Maqolada tartib bilan <code>h1</code> <strong>Bog‘</strong>, <code>h2</code> <strong>Daraxtlar</strong> va <code>h3</code> <strong>Olma</strong> yozing.','Olma daraxtlar bo‘limi ichidagi kichik mavzu.','',[
      htmlText('h1','Bog‘','Maqola mavzusi'),htmlText('h2','Daraxtlar','Bo‘lim'),htmlText('h3','Olma','Kichik bo‘lim'),htmlRule('order','Mavzu bo‘limdan oldin',{first:'h1',second:'h2'}),htmlRule('order','Bo‘lim kichik bo‘limdan oldin',{first:'h2',second:'h3'})]),
    htmlLesson('repair-levels','Rejaga mos darajalar','Tashqi ko‘rinishi o‘xshash bo‘lsa ham sarlavha darajasi hujjatdagi vazifasini bildiradi.','Berilgan rejaga moslab teglarni tuzating: <strong>Maktab</strong> — <code>h1</code>, <strong>To‘garaklar</strong> — <code>h2</code>, <strong>Shaxmat</strong> — <code>h3</code>.','Matnlarni o‘zgartirmasdan har ikkala teg nomini almashtiring.','<h3>Maktab</h3>\n<h1>To‘garaklar</h1>\n<h2>Shaxmat</h2>',[
      htmlText('h1','Maktab','Asosiy mavzu'),htmlText('h2','To‘garaklar','Bo‘lim'),htmlText('h3','Shaxmat','Kichik bo‘lim')]),
    htmlLesson('school-page','Maktab sahifasi','Bir sahifada asosiy sarlavha, bo‘lim sarlavhalari va ularning abzaslari birga ishlaydi.','<code>h1</code> da <strong>Maktab hayoti</strong> yozing. Undan keyin <code>h2</code> <strong>Kutubxona</strong> va <code>p</code> <strong>Kitoblar ochiq.</strong> joylashsin.','Avval sahifa mavzusini, keyin bo‘lim va uning matnini yozing.','',[
      htmlText('h1','Maktab hayoti','Asosiy sarlavha'),htmlText('h2','Kutubxona','Bo‘lim sarlavhasi'),htmlText('p','Kitoblar ochiq.','Bo‘lim matni'),htmlRule('order','Asosiy sarlavha oldin',{first:'h1',second:'h2'}),htmlRule('order','Bo‘lim matndan oldin',{first:'h2',second:'p'})]),
    {id:'quiz-headings',title:'Sarlavhalar — test',questions:[
      {q:'Asosiy mavzuni qaysi teg bilan belgilash mumkin?',options:['p','h1','br','hr'],answer:1,why:'`h1` asosiy sarlavha vazifasini bajaradi.'},
      {q:'HTML da standart sarlavha darajalari nechta?',options:['Uchta','To‘rtta','Oltita','O‘nta'],answer:2,why:'Darajalar `h1` dan `h6` gacha.'},
      {q:'`h2` odatda nimani bildiradi?',options:['Asosiy mavzu ichidagi bo‘limni','Har doim rasmni','Izohni','Brauzer yorlig‘ini'],answer:0,why:'`h2` hujjatdagi bo‘lim sarlavhasi bo‘lishi mumkin.'},
      {q:'Sarlavha darajasini tanlashda nimaga qaraladi?',options:['Faqat matn rangiga','Faqat yozuv uzunligiga','Faqat ekran kengligiga','Hujjatdagi mavzu tuzilishiga'],answer:3,why:'Daraja mavzularning o‘zaro tuzilishini ifodalaydi.'},
      {q:'`h2` bo‘limi ichidagi kichik mavzuga qaysi daraja mos?',options:['title','h3','hr','DOCTYPE'],answer:1,why:'`h3` `h2` bo‘limidagi kichik mavzuni belgilashi mumkin.'}
    ]}
  ]}]
});
htmlTopics.push({id:'html-paragraphs',course:'html',title:'Abzaslar va yangi qator',
  blurb:'Abzas, mazmunli qator uzilishi va mavzu ajratgichini ishlating.',thumb:'<b style="color:#b45309;font:700 25px monospace">&lt;p&gt; ↵</b>',
  sections:[{title:'Matnni joylashtirish',blurb:'Abzas va mazmunli qatorlarni yarating.',steps:[
    htmlLesson('first-paragraph','Bitta abzas','<code>p</code> bir butun fikr yoki abzasni belgilaydi.','<strong>Bugun bog‘da ishlaymiz.</strong> matnli abzas yarating.','Ochuvchi va yopuvchi abzas teglari orasiga matn yozing.','',[
      htmlText('p','Bugun bog‘da ishlaymiz.','Abzas matni')]),
    htmlLesson('three-paragraphs','Uchta fikr','Manbadagi bir nechta bo‘sh joy odatda natijada bitta bo‘sh joy sifatida ko‘rinadi. Alohida fikrlar uchun alohida abzas ishlating.','Matnni uchta abzasga ajrating: <strong>Bahor keldi.</strong>, <strong>Gullar ochildi.</strong>, <strong>Bolalar sayr qildi.</strong>','Har bir gapga alohida <code>p</code> elementi yarating.','<p>Bahor keldi. Gullar ochildi. Bolalar sayr qildi.</p>',[
      htmlCount('p',3,'Uchta abzas'),htmlText('p:nth-of-type(1)','Bahor keldi.','Birinchi abzas'),htmlText('p:nth-of-type(2)','Gullar ochildi.','Ikkinchi abzas'),htmlText('p:nth-of-type(3)','Bolalar sayr qildi.','Uchinchi abzas')]),
    htmlLesson('postal-address','Manzil qatorlari','<code>br</code> manzil kabi bitta mazmun ichidagi zarur qator uzilishiga mos keladi.','Bir abzasda uch qatorli manzil yozing: <strong>Toshkent</strong>, <strong>Yoshlik ko‘chasi</strong>, <strong>12-uy</strong>. Qatorlarni <code>br</code> bilan ajrating.','Uch qator orasiga ikkita uzilish kerak.','',[
      htmlRule('lines','Manzilning uch qatori',{selector:'p',lines:['Toshkent','Yoshlik ko‘chasi','12-uy']}),htmlCount('p br',2,'Ikkita qator uzilishi')]),
    htmlLesson('poem','She’r satrlari','She’rning satr chegaralari ma’no uchun muhim bo‘lishi mumkin.','Bir abzasda <strong>Quyosh chiqdi</strong>, <strong>Bog‘ga nur sochdi</strong>, <strong>Yangi kun boshlandi</strong> satrlarini <code>br</code> bilan ajrating.','Har bir satrni alohida abzasga aylantirmasdan, orasiga uzilish kiriting.','',[
      htmlRule('lines','She’rning uch satri',{selector:'p',lines:['Quyosh chiqdi','Bog‘ga nur sochdi','Yangi kun boshlandi']}),htmlCount('p br',2,'Ikkita qator uzilishi')]),
    htmlLesson('thematic-break','Mavzularni ajrating','<code>hr</code> matndagi mavzu o‘zgarishini bildiradi. Bu bo‘sh elementdir.','<strong>Ertalab</strong> va <strong>Kechqurun</strong> abzaslari orasiga bitta <code>hr</code> qo‘ying.','Ajratgich ikkala abzasning orasida turadi.','<p>Ertalab</p>\n<p>Kechqurun</p>',[
      htmlCount('hr',1,'Bitta mavzu ajratgichi'),htmlText('p:nth-of-type(1)','Ertalab','Birinchi abzas'),htmlText('p:nth-of-type(2)','Kechqurun','Ikkinchi abzas'),htmlRule('order','Birinchi abzas ajratgichdan oldin',{first:'p:nth-of-type(1)',second:'hr'}),htmlRule('order','Ikkinchi abzas ajratgichdan keyin',{first:'hr',second:'p:nth-of-type(2)'})]),
    htmlLesson('repair-article','Maqola tuzilishini tuzating','Vertikal bo‘sh joy yaratish uchun ketma-ket <code>br</code> qo‘shish o‘rniga mustaqil fikrlarni abzaslarga ajrating.','<strong>Musobaqa boshlandi.</strong> va <strong>Jamoalar tayyor.</strong> gaplarini ikkita alohida abzasga ajrating. <code>br</code> ishlatmang.','Har bir mustaqil gap uchun bitta abzas tanlang.','<p>Musobaqa boshlandi.<br><br>Jamoalar tayyor.</p>',[
      htmlCount('p',2,'Ikkita abzas'),htmlCount('br',0,'Ortiqcha qator uzilishi yo‘q'),htmlText('p:nth-of-type(1)','Musobaqa boshlandi.','Birinchi abzas'),htmlText('p:nth-of-type(2)','Jamoalar tayyor.','Ikkinchi abzas')]),
    htmlLesson('school-news','Maktab yangiligi','Sarlavha, abzas, mazmunli qator uzilishi va mavzu ajratgichi bir sahifada birgalikda ishlashi mumkin.','<code>h1</code> da <strong>Fan kuni</strong> yozing. Birinchi abzasda <strong>Juma kuni</strong> va <strong>Soat 10:00</strong> qatorlarini <code>br</code> bilan ajrating. Keyin <code>hr</code> va <strong>Barchani kutamiz.</strong> abzasini qo‘shing.','Avval sarlavha va ikki qatorli abzasni, keyin ajratgich va yakuniy xabarni yozing.','',[
      htmlText('h1','Fan kuni','Sarlavha'),htmlRule('lines','Vaqt qatorlari',{selector:'p:first-of-type',lines:['Juma kuni','Soat 10:00']}),htmlCount('hr',1,'Mavzu ajratgichi'),htmlText('p:last-of-type','Barchani kutamiz.','Yakuniy xabar'),htmlRule('order','Sarlavha va vaqt',{first:'h1',second:'p:first-of-type'}),htmlRule('order','Vaqt ajratgichdan oldin',{first:'p:first-of-type',second:'hr'}),htmlRule('order','Yakuniy xabar ajratgichdan keyin',{first:'hr',second:'p:last-of-type'})]),
    {id:'quiz-paragraphs',title:'Abzaslar — test',questions:[
      {q:'Mustaqil fikrni abzas sifatida qaysi teg belgilaydi?',options:['br','hr','p','title'],answer:2,why:'`p` abzas elementidir.'},
      {q:'Pochta manzilining bir abzasidagi qatorlarni qanday ajratish mumkin?',options:['br bilan','title bilan','doctype bilan','head bilan'],answer:0,why:'`br` mazmunli qator uzilishini bildiradi.'},
      {q:'Manbada yozilgan ketma-ket bo‘sh joylar odatda qanday ko‘rsatiladi?',options:['Har biri yangi sahifa bo‘ladi','Har biri alohida abzas bo‘ladi','Har biri rasm bo‘ladi','Odatda bitta bo‘sh joyga yig‘iladi'],answer:3,why:'Oddiy HTML matnida bo‘sh joylar odatda birlashtiriladi.'},
      {q:'`hr` ning mos vazifasi qaysi?',options:['Shriftni qalin qilish','Mavzular orasidagi ajralishni bildirish','Rang nomini kiritish','Yorliq nomini belgilash'],answer:1,why:'`hr` mavzu chegarasini ifodalaydi.'},
      {q:'She’r satrlarini bitta abzasda ajratish uchun nima mos?',options:['br','head','html','title'],answer:0,why:'She’rdagi ma’noli satr chegaralarida `br` ishlatilishi mumkin.'}
    ]}
  ]}]
});
htmlTopics.push({id:'html-formatting',course:'html',title:'Matnni formatlash',
  blurb:'Matn qismlarini ma’nosiga mos elementlar bilan belgilang.',thumb:'<b style="color:#b45309;font:700 25px monospace">B i</b>',
  sections:[{title:'Matnni ajratish',blurb:'Ko‘rinish va ma’no o‘rtasidagi farqni kuzating.',steps:[
    htmlLesson('bold-word','Qalin yozuv','<code>b</code> matnga alohida e’tibor qaratishi mumkin. Kuchli muhimlikni bildirish uchun <code>strong</code> ishlatiladi.','Abzas ichidagi <strong>Chiroq</strong> so‘zini <code>b</code> elementiga oling. Qolgan matnni saqlang.','Kerakli so‘z atrofida ochuvchi va yopuvchi teg yozing.','<p>Chiroq sotuvda.</p>',[
      htmlText('p b','Chiroq','Qalin ajratilgan so‘z'),htmlText('p','Chiroq sotuvda.','Abzas matni')]),
    htmlLesson('strong-warning','Muhim ogohlantirish','<code>strong</code> mazmunning kuchli ahamiyatini bildiradi, odatda qalin ko‘rinadi.','<strong>Diqqat!</strong> so‘zini abzas ichida <code>strong</code> bilan belgilang.','Muhim qismini alohida elementga oling.','<p>Diqqat! Eshik yopiladi.</p>',[
      htmlText('p strong','Diqqat!','Muhim so‘z'),htmlText('p','Diqqat! Eshik yopiladi.','Xabar')]),
    htmlLesson('italic-name','Asar nomi','<code>i</code> boshqa matndan ajratilgan atama yoki asar nomi uchun ishlatilishi mumkin.','Abzasdagi <strong>O‘tkan kunlar</strong> asar nomini <code>i</code> ichiga oling.','Faqat asar nomini ajrating.','<p>O‘tkan kunlar asarini o‘qiymiz.</p>',[
      htmlText('p i','O‘tkan kunlar','Asar nomi'),htmlText('p','O‘tkan kunlar asarini o‘qiymiz.','Abzas')]),
    htmlLesson('emphasis','Urg‘u berish','<code>em</code> matnga ma’noviy urg‘u beradi. <code>i</code> esa har doim urg‘u ma’nosini anglatmaydi.','<strong>bugun</strong> so‘zini <code>em</code> bilan ajrating va gapni saqlang.','Urg‘u beriladigan so‘z element ichida turadi.','<p>Biz bugun uchrashamiz.</p>',[
      htmlText('p em','bugun','Urg‘u berilgan so‘z'),htmlText('p','Biz bugun uchrashamiz.','Gap')]),
    htmlLesson('highlight','Kerakli jumla','<code>mark</code> kontekstda e’tibor berilishi kerak bo‘lgan matnni belgilaydi.','<strong>Arizalar juma kuni yopiladi.</strong> jumlasini <code>mark</code> ichiga oling.','Belgilash tegini butun jumla atrofida yozing.','<p>Arizalar juma kuni yopiladi.</p>',[
      htmlText('p mark','Arizalar juma kuni yopiladi.','Belgilangan jumla')]),
    {id:'quiz-formatting-first',title:'Matnni ajratish — test',questions:[
      {q:'Kuchli muhimlikni qaysi element bildiradi?',options:['i','strong','small','br'],answer:1,why:'`strong` matnning kuchli ahamiyatini ifodalaydi.'},
      {q:'Ma’noviy urg‘u uchun qaysi element mos?',options:['b','hr','em','del'],answer:2,why:'`em` matnga urg‘u beradi.'},
      {q:'Qidirilgan yoki e’tiborli parchani belgilash uchun qaysi teg ishlatiladi?',options:['mark','title','head','html'],answer:0,why:'`mark` kontekstda e’tiborli matnni belgilaydi.'},
      {q:'`b` va `strong` haqida qaysi fikr to‘g‘ri?',options:['Har doim bir xil semantik ma’noga ega','Ikkalasi faqat rasm uchun','Hech biri matnni o‘ray olmaydi','strong kuchli muhimlik ma’nosini bildiradi'],answer:3,why:'`strong` muhimlikni bildiradi, `b` esa boshqa vazifada ishlatiladi.'},
      {q:'Asar nomini boshqa matndan ajratish uchun qaysi teg ishlatilishi mumkin?',options:['i','hr','br','html'],answer:0,why:'`i` ayrim hollarda asar nomi kabi matnni ajratadi.'}
    ]}
  ]},{title:'O‘zgarishlar va e’lon',blurb:'Qo‘shimcha ma’lumot va tahrirlarni belgilang.',steps:[
    htmlLesson('secondary','Qo‘shimcha ma’lumot','<code>small</code> yon ma’lumot yoki mayda izoh uchun ishlatilishi mumkin.','<strong>Yetkazib berish bepul.</strong> matnini <code>small</code> ichiga oling.','Asosiy mahsulot nomini o‘zgartirmang.','<p>Daftar. Yetkazib berish bepul.</p>',[
      htmlText('p small','Yetkazib berish bepul.','Qo‘shimcha ma’lumot'),htmlText('p','Daftar. Yetkazib berish bepul.','To‘liq matn')]),
    htmlLesson('old-price','Eski narx','<code>del</code> hujjatdan olib tashlangan yoki almashtirilgan ma’lumotni belgilaydi.','Eski <strong>50 000 so‘m</strong> narxni <code>del</code> bilan belgilang. Yangi narxni saqlang.','Faqat eski narx atrofida teg yozing.','<p>50 000 so‘m 40 000 so‘m</p>',[
      htmlText('p del','50 000 so‘m','Eski narx'),htmlRule('contains','Yangi narx',{selector:'p',text:'40 000 so‘m'})]),
    htmlLesson('inserted','Yangi ma’lumot','<code>ins</code> hujjatga qo‘shilgan ma’lumotni belgilashi mumkin.','<strong>Juma kuni</strong> matnini <code>ins</code> bilan belgilang.','Qo‘shilgan matnni teg juftiga oling.','<p>Juma kuni</p>',[
      htmlText('p ins','Juma kuni','Qo‘shilgan matn')]),
    htmlLesson('repair-formatting','Ichma-ich matnni tuzating','Formatlash elementlari bir-birining ichida yozilganda yopilish tartibi muhim. <code>u</code> ham ma’lum matnni ajratadi, uni har qanday bezak uchun tanlash shart emas.','Abzasdagi <code>strong</code> va <code>em</code> teglarini to‘g‘ri yoping. <strong>yangi</strong> so‘zi ikkalasining ichida bo‘lsin.','Ichkarida ochilgan tegni birinchi yoping.','<p><strong><em>yangi</strong></em></p>',[
      htmlText('p strong em','yangi','Ichma-ich ajratilgan so‘z'),htmlRule('nesting','Teglar tartibi')]),
    htmlLesson('product-announcement','Mahsulot e’loni','E’londa mahsulot nomi, o‘zgargan narx va qo‘shimcha shartlar turli ma’nolarni bildiradi.','Abzas yarating: <strong>Daftar</strong> ni <code>strong</code>, eski <strong>20 000</strong> ni <code>del</code>, yangi <strong>15 000</strong> ni <code>ins</code>, <strong>Chegirma</strong> ni <code>mark</code> va <strong>Bir dona uchun</strong> ni <code>small</code> bilan belgilang.','Har bir matnning vazifasiga qarab mos element tanlang.','',[
      htmlText('p strong','Daftar','Mahsulot'),htmlText('p del','20 000','Eski narx'),htmlText('p ins','15 000','Yangi narx'),htmlText('p mark','Chegirma','E’tiborli xabar'),htmlText('p small','Bir dona uchun','Qo‘shimcha shart')]),
    {id:'quiz-formatting-second',title:'Matn va o‘zgarishlar — test',questions:[
      {q:'Olib tashlangan eski narx qaysi element bilan belgilanishi mumkin?',options:['small','mark','del','br'],answer:2,why:'`del` olib tashlangan ma’lumotni bildiradi.'},
      {q:'Hujjatga qo‘shilgan matn uchun qaysi element mos?',options:['ins','h1','head','hr'],answer:0,why:'`ins` qo‘shilgan ma’lumotni ifodalaydi.'},
      {q:'`small` qaysi mazmun uchun ishlatilishi mumkin?',options:['Faqat asosiy sarlavha','Faqat HTML izohi','Faqat rasm','Qo‘shimcha shart yoki yon ma’lumot'],answer:3,why:'`small` qo‘shimcha matnni belgilashi mumkin.'},
      {q:'`u` dan foydalanish haqida qaysi fikr to‘g‘ri?',options:['Har qanday matnni bezash uchun shart','U ayrim matnlarni ajratish uchun ishlatiladi','U faqat havola yaratadi','U yopuvchi tegga ega bo‘la olmaydi'],answer:1,why:'`u` ma’lum turdagi matnni ajratadi, shunchaki bezak har doim uning vazifasi emas.'},
      {q:'Qaysi yozuvda ichma-ich teglar to‘g‘ri yopilgan?',options:['<strong><em>Matn</em></strong>','<strong><em>Matn</strong></em>','<strong>Matn</em>','<em><strong>Matn</em>'],answer:0,why:'Ichkaridagi `em` avval, tashqaridagi `strong` keyin yopiladi.'}
    ]}
  ]}]
});
htmlTopics.push({id:'html-indices',course:'html',title:'Yuqori va pastki indekslar',
  blurb:'Darajalar, kimyoviy formulalar va izoh belgilarini yozing.',thumb:'<b style="color:#b45309;font:700 25px monospace">x² H₂O</b>',
  sections:[{title:'Indekslar',blurb:'Daraja va formula qismlarini to‘g‘ri elementga joylashtiring.',steps:[
    htmlLesson('square','Sonning darajasi','<code>sup</code> yuqori indeksni bildiradi, masalan son darajasida ishlatiladi.','Abzasda x ning kvadratini yozing. <strong>2</strong> raqami <code>sup</code> elementi ichida bo‘lsin.','Asos va daraja alohida yoziladi.','',[
      htmlText('p','x2','Ifoda'),htmlText('p sup','2','Yuqori indeks')]),
    htmlLesson('water','Suv formulasi','<code>sub</code> pastki indeksni bildiradi va kimyoviy formulalarda ishlatilishi mumkin.','Abzasda H₂O formulasini yozing. <strong>2</strong> raqamini <code>sub</code> elementi bilan yarating.','H va O orasidagi raqam pastki indeks bo‘ladi.','',[
      htmlText('p','H2O','Formula'),htmlText('p sub','2','Pastki indeks')]),
    htmlLesson('gases','Ikki gaz formulasi','Bir matnda bir nechta pastki indeks bo‘lishi mumkin.','Bir abzasda CO₂ va O₂ formulalarini <strong> va </strong> so‘zi bilan ajratib yozing. Ikkala 2 raqamini <code>sub</code> qiling.','Har bir formuladagi raqam uchun alohida element yarating.','',[
      htmlText('p','CO2 va O2','Ikki formula'),htmlCount('p sub',2,'Ikkita pastki indeks'),htmlText('p sub:nth-of-type(1)','2','Birinchi indeks'),htmlText('p sub:nth-of-type(2)','2','Ikkinchi indeks')]),
    htmlLesson('powers','Bir nechta daraja','Daraja ko‘rsatkichlarining har biri o‘z yuqori indeks elementida bo‘lishi mumkin.','Abzasda x² + y³ = z⁴ ifodasini yozing. 2, 3 va 4 raqamlarini alohida <code>sup</code> elementlariga joylashtiring.','Asosiy harflarni oddiy matn, darajalarni yuqori indeks qiling.','',[
      htmlText('p','x2 + y3 = z4','Ifoda'),htmlCount('p sup',3,'Uchta yuqori indeks'),htmlText('p sup:nth-of-type(1)','2','Birinchi daraja'),htmlText('p sup:nth-of-type(2)','3','Ikkinchi daraja'),htmlText('p sup:nth-of-type(3)','4','Uchinchi daraja')]),
    htmlLesson('science-page','Fan sahifasi','Yuqori indeks izoh raqami sifatida, pastki indeks esa formula qismi sifatida ishlatilishi mumkin.','<code>h1</code> da <strong>Fan</strong> yozing. Birinchi abzasda x², ikkinchisida H₂O va uchinchisida <strong>Izoh</strong> so‘zidan keyin yuqori indeksli 1 yozing. Indekslar uchun teg ishlating.','Matematik ifoda, formula va izoh belgisini uchta abzasga ajrating.','',[
      htmlText('h1','Fan','Sahifa sarlavhasi'),htmlText('p:nth-of-type(1)','x2','Matematik ifoda'),htmlText('p:nth-of-type(1) sup','2','Daraja'),htmlText('p:nth-of-type(2)','H2O','Formula'),htmlText('p:nth-of-type(2) sub','2','Formula indeksi'),htmlText('p:nth-of-type(3)','Izoh1','Izoh belgisi'),htmlText('p:nth-of-type(3) sup','1','Yuqori izoh raqami')]),
    {id:'quiz-indices',title:'Indekslar — test',questions:[
      {q:'Yuqori indeksni qaysi teg bildiradi?',options:['sub','small','sup','strong'],answer:2,why:'`sup` yuqori indeksni belgilaydi.'},
      {q:'H₂O dagi 2 ni qaysi teg bilan yozish mumkin?',options:['sub','sup','hr','head'],answer:0,why:'Formula raqami pastki indeks bo‘lib, `sub` bilan yoziladi.'},
      {q:'`x<sup>2</sup>` nimani ifodalashi mumkin?',options:['Ikki alohida abzasni','HTML izohini','Brauzer yorlig‘ini','x ning ikkinchi darajasini'],answer:3,why:'`sup` ichidagi 2 daraja ko‘rsatkichi bo‘lishi mumkin.'},
      {q:'Matndan keyingi yuqori izoh raqamini qaysi teg bilan belgilash mumkin?',options:['sub','sup','hr','p'],answer:1,why:'`sup` yuqori indeksli izoh belgisida ishlatilishi mumkin.'},
      {q:'Qaysi HTML H₂O formulasini teglar bilan to‘g‘ri belgilaydi?',options:['H<sub>2</sub>O','H<sup>2</sup>O','H<br>2O','<sub>H2O</sub>'],answer:0,why:'Faqat 2 raqami pastki indeksga joylashtiriladi.'}
    ]}
  ]}]
});
if(typeof module!=='undefined')module.exports=htmlTopics;
