// Curriculum records shared by the browser and the scoring gateway.
const expandedTopics = [
  {
    "id": "syntax",
    "title": "CSS sintaksisi va xatolarni tuzatish",
    "blurb": "Selektordan boshlab butun uslublar jadvaligacha kod yozing. Brauzer qaysi deklaratsiyani nega tashlab ketishini kuzating.",
    "thumb": "<b style=\"color:#1e40af;font:700 26px monospace\">{ : }</b>",
    "sections": [
      {
        "id": "foundations",
        "title": "Qoidaning tuzilishi",
        "blurb": "Qoidaning tuzilishi bo‘yicha amaliy mashqlar.",
        "steps": [
          {
            "id": "first-rule",
            "title": "Birinchi e’lon",
            "kind": "practice",
            "learn": "<p>Selektor bezatiladigan elementni tanlaydi. Figurali qavs ichida xossa va qiymat yoziladi.</p>",
            "example": "h2 {\n  color: teal;\n}",
            "task": "<p>Maktab e’lonining sarlavhasini ko‘k rangga kiriting. Bo‘sh muharrirda h1 uchun to‘liq qoida yozing.</p>",
            "hint": "Avval HTMLdagi teg nomini toping. Rang deklaratsiyasi selektordan keyingi blok ichida turadi.",
            "html": "<div class=\"workshop\">\n  <h1>Kitob haftaligi</h1>\n  <p>Dushanba kuni kutubxonada uchrashamiz.</p>\n</div>",
            "css": "/* CSS kodingizni shu yerga yozing. */\n",
            "checks": [
              [
                "h1",
                "color",
                "blue"
              ],
              [
                "p",
                "color",
                "#1b1f24"
              ]
            ]
          },
          {
            "id": "fill-values",
            "title": "Belgi uchun ikki qiymat",
            "kind": "practice",
            "learn": "<p>Deklaratsiya xossaning nomi bilangina ishlamaydi. Ikki nuqtadan keyin shu xossaga mos qiymat kerak.</p>",
            "example": ".label {\n  color: navy;\n  padding: 4px;\n}",
            "task": "<p>«Yangi» belgisining matnini oq, fonini yashil qiling. Bo‘sh qolgan ikki qiymatni to‘ldiring.</p>",
            "hint": "Qaysi xossa harflarni, qaysi biri ularning orqasidagi yuzani bo‘yaydi?",
            "html": "<div class=\"workshop\"><span class=\"badge\">Yangi</span></div>",
            "css": ".badge {\n  color:;\n  background-color:;\n}\n",
            "checks": [
              [
                ".badge",
                "color",
                "white"
              ],
              [
                ".badge",
                "background-color",
                "green"
              ],
              [
                ".badge",
                "repair"
              ]
            ]
          },
          {
            "id": "punctuation",
            "title": "Ikki deklaratsiyani ajrating",
            "kind": "debug",
            "learn": "<p>Nuqtali vergul yonma-yon deklaratsiyalarni ajratadi. Yopuvchi qavs oldidagi oxirgi nuqtali vergul ixtiyoriy, lekin keyin yangi qator qo‘shish uchun qulay.</p>",
            "example": "p {\n  color: maroon;\n  padding: 3px;\n}",
            "task": "<p>Xabarda ikki deklaratsiya qo‘shilib ketgan. Matn to‘q ko‘k (navy), shrift o‘lchami 20px bo‘lishi uchun ularni ajrating.</p>",
            "hint": "Brauzer birinchi qiymat qayerda tugaganini qanday biladi?",
            "html": "<div class=\"workshop\">\n  <p class=\"notice\">Ertaga fan olimpiadasi bo‘ladi.</p>\n</div>",
            "css": ".notice {\n  color: navy font-size: 20px;\n}\n",
            "checks": [
              [
                ".notice",
                "color",
                "navy"
              ],
              [
                ".notice",
                "font-size",
                "20px"
              ],
              [
                ".notice",
                "repair"
              ]
            ]
          },
          {
            "id": "colon",
            "title": "Tenglik belgisini tuzating",
            "kind": "debug",
            "learn": "<p>CSS deklaratsiyasida xossa bilan qiymatni ikki nuqta ajratadi. HTML atributlaridagi tenglik belgisi bu yerda ishlamaydi.</p>",
            "example": ".note {\n  background-color: linen;\n}",
            "task": "<p>Dars jadvali sarlavhasining fonini gold rangiga kiriting. Berilgan deklaratsiyadagi ajratgichni tuzating.</p>",
            "hint": "Fon rangining nomi to‘g‘ri. Xossa nomidan keyingi belgiga qarang.",
            "html": "<div class=\"workshop\"><h2 class=\"schedule\">Bugungi darslar</h2></div>",
            "css": ".schedule {\n  background-color = gold;\n}\n",
            "checks": [
              [
                ".schedule",
                "background-color",
                "gold"
              ],
              [
                ".schedule",
                "repair"
              ]
            ]
          },
          {
            "id": "units",
            "title": "Yo‘qolgan birlik",
            "kind": "debug",
            "learn": "<p>Shrift o‘lchamida noldan farqli uzunlik uchun birlik kerak. Sonning o‘zi rang yoki uzunlik kabi har qanday xossaga mos kelavermaydi.</p>",
            "example": ".caption {\n  font-size: 14px;\n}",
            "task": "<p>Yangilik sarlavhasining shrift o‘lchami 26px bo‘lsin. Berilgan sondan keyin nima yetishmayapti?</p>",
            "hint": "O‘lchov birligi son bilan birga, oraliqsiz yoziladi.",
            "html": "<div class=\"workshop\">\n  <h2 class=\"headline\">Robototexnika to‘garagi ochildi</h2>\n</div>",
            "css": ".headline {\n  font-size: 26;\n}\n",
            "checks": [
              [
                ".headline",
                "font-size",
                "26px"
              ],
              [
                ".headline",
                "repair"
              ]
            ]
          },
          {
            "id": "quiz-foundations",
            "title": "Qoidaning tuzilishi — test",
            "questions": [
              {
                "q": "h2 { color: teal; } qoidasida h2 nima qiladi?",
                "options": [
                  "Elementni tanlaydi",
                  "Rangni belgilaydi",
                  "Blokni yopadi",
                  "Qiymatni tekshiradi"
                ],
                "answer": 0,
                "why": "h2 — selektor. U deklaratsiya qaysi elementlarga qo‘llanishini bildiradi."
              },
              {
                "q": "Qaysi deklaratsiya matn rangini o‘zgartiradi?",
                "options": [
                  "color navy;",
                  "color: navy;",
                  "color = navy;",
                  "navy: color;"
                ],
                "answer": 1,
                "why": "Xossa nomidan keyin ikki nuqta, undan keyin rang qiymati keladi."
              },
              {
                "q": "p { color: red } qoidasining oxirida nuqtali vergul yo‘q. Natija qanday?",
                "options": [
                  "Faqat birinchi so‘z bo‘yaladi",
                  "Keyingi qoida ham qizil bo‘ladi",
                  "Paragraf qizil bo‘ladi",
                  "Butun qoida bekor bo‘ladi"
                ],
                "answer": 2,
                "why": "Blokdagi oxirgi deklaratsiyadan keyin nuqtali vergulni tushirib qoldirish mumkin."
              },
              {
                "q": "font-size: 18 deklaratsiyasi nega kutilgan natijani bermaydi?",
                "options": [
                  "Xossa nomida chiziqcha bor",
                  "Son juda kichik",
                  "Qiymat tirnoqda emas",
                  "Uzunlik birligi yo‘q"
                ],
                "answer": 3,
                "why": "Noldan farqli bu son uchun uzunlik birligi kerak, masalan px."
              },
              {
                "q": "p { color: red padding: 8px; } kodida ikki deklaratsiyani qayerda ajratish kerak?",
                "options": [
                  "red dan keyin",
                  "p dan keyin",
                  "color dan oldin",
                  "8px dan oldin"
                ],
                "answer": 0,
                "why": "Nuqtali vergul birinchi deklaratsiyani tugatadi va padding alohida o‘qiladi."
              }
            ]
          }
        ]
      },
      {
        "id": "application",
        "title": "Kodni tekshirish",
        "blurb": "Kodni tekshirish bo‘yicha amaliy mashqlar.",
        "steps": [
          {
            "id": "property-name",
            "title": "Xossa nomidagi xato",
            "kind": "debug",
            "learn": "<p>Brauzer tanimagan xossani o‘tkazib yuboradi va blokdagi keyingi deklaratsiyani o‘qishda davom etadi.</p>",
            "example": ".tag {\n  font-weight: bold;\n}",
            "task": "<p>Narx yozuvini qalin (700) qiling. Uning yashil rangini saqlang.</p>",
            "hint": "Shrift qalinligi xossasidagi harflarning tartibini tekshiring.",
            "html": "<div class=\"workshop\"><strong class=\"price\">18 000 so‘m</strong></div>",
            "css": ".price {\n  color: green;\n  font-weight: 400;\n  font-wieght: 700;\n}\n",
            "checks": [
              [
                ".price",
                "font-weight",
                "700"
              ],
              [
                ".price",
                "color",
                "green"
              ],
              [
                ".price",
                "repair"
              ]
            ]
          },
          {
            "id": "braces",
            "title": "Ikki blok chegarasi",
            "kind": "debug",
            "learn": "<p>Har bir ochuvchi figurali qavsning yopuvchi jufti bor. Brauzer fayl oxirida ayrim xatolarni tiklay olsa ham, keyingi qoida kutilmagan blok ichida qolishi mumkin.</p>",
            "example": "h3 {\n  color: teal;\n}\n\np {\n  color: navy;\n}",
            "task": "<p>Sarlavha binafsha (purple), izoh kulrang (gray) bo‘lsin. Ikki mustaqil qoidaning bloklarini to‘liq yoping.</p>",
            "hint": "Ikkinchi selektor boshlanishidan avval birinchi blok tugaganmi?",
            "html": "<div class=\"workshop\">\n  <h3>Til klubi</h3>\n  <p>Har chorshanba uchrashamiz.</p>\n</div>",
            "css": "h3 {color: purple; p {\n  color: gray;\n}\n",
            "checks": [
              [
                "h3",
                "color",
                "purple"
              ],
              [
                "p",
                "color",
                "gray"
              ],
              [
                "h3",
                "balanced"
              ]
            ]
          },
          {
            "id": "invalid-value",
            "title": "Yaroqsiz qiymatni toping",
            "kind": "debug",
            "learn": "<p>Xossa nomi to‘g‘ri bo‘lsa ham, qiymat uning talabiga mos kelmasligi mumkin. Bitta yaroqsiz deklaratsiya butun qoidani bekor qilmaydi.</p>",
            "example": ".flag {\n  color: #336699;\n}",
            "task": "<p>Belgining fonini #ffeeaa rangiga tuzating. Ichki bo‘shliq 8px, matn rangi navy bo‘lib qolsin.</p>",
            "hint": "HEX yozuvida 0–9 raqamlari va a–f harflari qatnashadi. Rangni har bir juftlik bo‘yicha tekshiring.",
            "html": "<div class=\"workshop\"><span class=\"flag\">Band joy</span></div>",
            "css": ".flag {\n  padding: 8px;\n  color: navy;\n  background-color: #ffeezz;\n}\n",
            "checks": [
              [
                ".flag",
                "background-color",
                "#ffeeaa"
              ],
              [
                ".flag",
                "padding",
                "8px"
              ],
              [
                ".flag",
                "color",
                "navy"
              ],
              [
                ".flag",
                "repair"
              ]
            ]
          },
          {
            "id": "two-rules",
            "title": "Afisha kodini tiklang",
            "kind": "practice",
            "learn": "<p>Izoh brauzerga buyruq bermaydi. Sintaksisi to‘g‘ri deklaratsiya ham boshqa elementga yozilsa, vazifani bajarmaydi.</p>",
            "example": ".note {\n  /* Matn rangi */\n  color: teal;\n}",
            "task": "<p>Afisha sarlavhasini maroon rangiga kiriting, sanani 18px shrift bilan yozing. Izohni saqlab, ikkala qoidadagi xatoni tuzating.</p>",
            "hint": "Har bir selektor yoniga HTMLdagi tegni qo‘yib o‘qing. Sana uchun uzunlik birligi bormi?",
            "html": "<div class=\"workshop\">\n  <h2 class=\"poster\">Bahor konserti</h2>\n  <p class=\"date\">18-mart</p>\n</div>",
            "css": "/* Afisha */ .poster {\n  color = maroon;\n}\n.date {\n  font-size: 18;\n}\n",
            "checks": [
              [
                ".poster",
                "color",
                "maroon"
              ],
              [
                ".date",
                "font-size",
                "18px"
              ],
              [
                ".poster",
                "comment"
              ],
              [
                ".poster",
                "repair"
              ]
            ]
          },
          {
            "id": "profile-repair",
            "title": "Profil kartasini ishga tushiring",
            "kind": "practice",
            "learn": "<p>Katta blokni tekshirganda avval qavslarni, so‘ng har bir deklaratsiyani alohida o‘qing. Bir xatoni tuzatish boshqasini avtomatik tuzatmaydi.</p>",
            "example": ".author {\n  color: teal;\n  font-size: 16px;\n}",
            "task": "<p>Profil kartasidagi uchta xatoni tuzating. Matn ko‘k, shrift 20px, ichki bo‘shliq to‘rt tomonda 16px bo‘lsin. Blokni yoping.</p>",
            "hint": "Matn rangining ajratgichiga, shrift birligiga va blokning oxiriga navbat bilan qarang.",
            "html": "<div class=\"workshop\">\n  <article class=\"profile\">\n    <b>Madina</b>\n    <p>Shaxmat klubi sardori</p>\n  </article>\n</div>",
            "css": ".profile { color = blue; font-size: 20; padding: 16px;\n",
            "checks": [
              [
                ".profile",
                "color",
                "blue"
              ],
              [
                ".profile",
                "font-size",
                "20px"
              ],
              [
                ".profile",
                "padding",
                "16px"
              ],
              [
                ".profile",
                "balanced"
              ],
              [
                ".profile",
                "repair"
              ]
            ]
          },
          {
            "id": "quiz-application",
            "title": "Kodni tekshirish — test",
            "questions": [
              {
                "q": "p { colr: red; padding: 8px; } qanday ishlaydi?",
                "options": [
                  "Faqat rang qo‘llanadi",
                  "Tashqi bo‘shliq qo‘llanadi",
                  "Ichki bo‘shliq qo‘llanadi",
                  "Ikkala deklaratsiya bekor bo‘ladi"
                ],
                "answer": 2,
                "why": "Brauzer noma’lum colr xossasini tashlab ketadi, padding esa yaroqli."
              },
              {
                "q": "CSSda qaysi yozuv haqiqiy izoh?",
                "options": [
                  "// Izoh",
                  "# Izoh",
                  "<!-- Izoh -->",
                  "/* Izoh */"
                ],
                "answer": 3,
                "why": "CSS izohi /* bilan boshlanib, */ bilan tugaydi."
              },
              {
                "q": "HTMLda faqat h2 bor. h3 { color: red; } nega ta’sir qilmaydi?",
                "options": [
                  "Selektor mos kelmaydi",
                  "Rang nomi yaroqsiz",
                  "Blok bo‘sh",
                  "Xossa nomi noto‘g‘ri"
                ],
                "answer": 0,
                "why": "Qoida sintaktik jihatdan to‘g‘ri, ammo sahifada unga mos h3 yo‘q."
              },
              {
                "q": "Ikki qoida mustaqil bo‘lishi uchun birinchi deklaratsiyalar bloki nima bilan tugaydi?",
                "options": [
                  "Ochiluvchi qavs bilan",
                  "Yopuvchi figurali qavs bilan",
                  "Vergul bilan",
                  "Ikki nuqta bilan"
                ],
                "answer": 1,
                "why": "Yopuvchi figurali qavs birinchi blokning chegarasini belgilaydi."
              },
              {
                "q": "p { color: blue; color: #zzzzzz; } da qaysi rang qoladi?",
                "options": [
                  "Oq",
                  "Shaffof",
                  "Ko‘k",
                  "Qora"
                ],
                "answer": 2,
                "why": "Ikkinchi qiymat HEX rang emas. Oldingi yaroqli deklaratsiya ishlaydi."
              }
            ]
          }
        ]
      }
    ]
  },
  {
    "id": "selectors",
    "title": "CSS selektorlari",
    "blurb": "Bir xil sahifadagi elementlardan aynan keraklilarini tanlang. Selektorni o‘zgartirganda yonidagi elementlarni ham kuzating.",
    "thumb": "<b style=\"color:#6b21a8;font:700 26px monospace\">.a #b</b>",
    "sections": [
      {
        "id": "foundations",
        "title": "Nimani tanlaymiz?",
        "blurb": "Nimani tanlaymiz? bo‘yicha amaliy mashqlar.",
        "steps": [
          {
            "id": "paragraphs",
            "title": "Maqoladagi paragraflar",
            "kind": "practice",
            "learn": "<p>Teg nomidan tuzilgan selektor shu turdagi barcha elementlarga mos keladi. Sarlavha esa alohida teg.</p>",
            "example": "h3 {\n  color: brown;\n}",
            "task": "<p>Maqoladagi ikkala paragrafni teal rangiga kiriting. Sarlavha o‘z rangida qolsin.</p>",
            "hint": "Paragraflarning HTML kodida takrorlanadigan teg nomiga qarang.",
            "html": "<div class=\"workshop\">\n  <article>\n    <h2>Suvni tejaymiz</h2>\n    <p>Jo‘mrakni yoping.</p>\n    <p>Suvni behuda oqizmang.</p>\n  </article>\n</div>",
            "css": "/* CSS kodingizni shu yerga yozing. */\n",
            "checks": [
              [
                "p",
                "color",
                "teal"
              ],
              [
                "h2",
                "color",
                "#1b1f24"
              ]
            ]
          },
          {
            "id": "classes",
            "title": "Muhim xabarlar",
            "kind": "practice",
            "learn": "<p>Bitta sinf turli teglarga berilishi mumkin. Nuqta bilan boshlangan selektor teg nomidan qat’i nazar shu sinfni tanlaydi.</p>",
            "example": ".urgent {\n  color: red;\n}",
            "task": "<p>Muhim deb belgilangan ikki xabarni maroon rangiga kiriting. Oddiy xabar avvalgi rangida qolsin.</p>",
            "hint": "HTMLda ikki elementning class atributi bir xil. Uchinchi xabarda bu belgi yo‘q.",
            "html": "<div class=\"workshop\">\n  <p class=\"important\">Ro‘yxat bugun yopiladi.</p>\n  <strong class=\"important\">Joylar cheklangan.</strong>\n  <p class=\"plain\">Mashg‘ulot juma kuni.</p>\n</div>",
            "css": "/* CSS kodingizni shu yerga yozing. */\n",
            "checks": [
              [
                ".important",
                "color",
                "maroon"
              ],
              [
                ".plain",
                "color",
                "#1b1f24"
              ]
            ]
          },
          {
            "id": "unique",
            "title": "Bitta tadbirni ajrating",
            "kind": "practice",
            "learn": "<p>ID sahifadagi yagona elementni belgilaydi. Sinf selektoridagi nuqta o‘rnida ID uchun panjara belgisi ishlatiladi.</p>",
            "example": "#today {\n  background-color: beige;\n}",
            "task": "<p>Faqat ID qiymati final bo‘lgan tadbirning fonini gold qiling. Saralash bosqichining foni shaffof qolsin.</p>",
            "hint": "Ikki element ham paragraf. Ularni bir-biridan ajratadigan atributni toping.",
            "html": "<div class=\"workshop\">\n  <p id=\"final\">Final — shanba</p>\n  <p id=\"qualifier\">Saralash — payshanba</p>\n</div>",
            "css": "/* CSS kodingizni shu yerga yozing. */\n",
            "checks": [
              [
                "#final",
                "background-color",
                "gold"
              ],
              [
                "#qualifier",
                "background-color",
                "transparent"
              ]
            ]
          },
          {
            "id": "group",
            "title": "Ikki turga bitta qoida",
            "kind": "practice",
            "learn": "<p>Vergul selektorlarni guruhlaydi. Universal selektor (*) esa barcha elementlarni tanlaydi; uning ta’sir doirasi kengroq.</p>",
            "example": "h1,\nh3 {\n  color: teal;\n}",
            "task": "<p>h2 va kichik izoh (small) rangini navy qiling. Ularni bitta guruhlangan qoidada yozing. Paragraf rangini saqlang.</p>",
            "hint": "Vergul o‘rniga bo‘sh joy yozilsa, selektor ichki elementni izlay boshlaydi.",
            "html": "<div class=\"workshop\">\n  <h2>Haftalik sharh</h2>\n  <p>Yangiliklar to‘plami</p>\n  <small>12-aprel</small>\n</div>",
            "css": "/* CSS kodingizni shu yerga yozing. */\n",
            "checks": [
              [
                "h2, small",
                "color",
                "navy"
              ],
              [
                "p",
                "color",
                "#1b1f24"
              ],
              [
                "h2, small",
                "group",
                "color"
              ]
            ]
          },
          {
            "id": "menu-links",
            "title": "Menyu ichidagi havolalar",
            "kind": "practice",
            "learn": "<p>Ajdod va uning ichidagi element selektorlari orasiga bo‘sh joy qo‘yiladi. Ichki element bir necha qavat pastda ham bo‘lishi mumkin.</p>",
            "example": "article em {\n  color: navy;\n}",
            "task": "<p>Menyudagi ikkala havolani yashil qiling. Pastdagi yordam havolasi navy rangida qolsin.</p>",
            "hint": "Menyu havolasining o‘zi menu sinfiga ega emas. Uni o‘rab turgan elementga qarang.",
            "html": "<div class=\"workshop\">\n  <nav class=\"menu\">\n    <a href=\"#a\">Darslar</a> · <span><a href=\"#b\">Jadval</a></span>\n  </nav>\n  <a class=\"help\" href=\"#c\">Yordam</a>\n</div>",
            "css": "a {\n  color: navy;\n}\n",
            "checks": [
              [
                ".menu a",
                "color",
                "green"
              ],
              [
                ".help",
                "color",
                "navy"
              ]
            ]
          },
          {
            "id": "quiz-foundations",
            "title": "Nimani tanlaymiz? — test",
            "questions": [
              {
                "q": "p selektori nimani tanlaydi?",
                "options": [
                  "ID qiymati p bo‘lgan elementni",
                  "Barcha p elementlarini",
                  "Faqat birinchi paragrafni",
                  "p sinfidagi elementlarni"
                ],
                "answer": 1,
                "why": "Teg nomi bilan yozilgan selektor shu turdagi barcha elementlarga mos keladi."
              },
              {
                "q": "Bitta sinf ham h2, ham p ga berilgan. Qaysi selektor ikkalasini tanlaydi?",
                "options": [
                  "h2.note",
                  "#note",
                  ".note",
                  "p.note"
                ],
                "answer": 2,
                "why": "Nuqtadan keyin sinf nomini yozish element turini cheklamaydi."
              },
              {
                "q": "<span id=\"badge\"> uchun qaysi selektor aynan ID bo‘yicha tanlaydi?",
                "options": [
                  ".badge",
                  "badge",
                  "span.badge",
                  "#badge"
                ],
                "answer": 3,
                "why": "Panjara belgisi id atributining qiymatini bildiradi."
              },
              {
                "q": "h2, small selektoridagi vergul nimani anglatadi?",
                "options": [
                  "Ikki guruhning har ikkisi tanlanadi",
                  "small h2 ichida turishi kerak",
                  "h2 small ichida turishi kerak",
                  "Faqat ikkala teg bir vaqtda mos kelsa tanlanadi"
                ],
                "answer": 0,
                "why": "Vergul mustaqil selektorlarni bitta qoida uchun guruhlaydi."
              },
              {
                "q": ".workshop * kimga mos keladi?",
                "options": [
                  "Faqat matn bo‘laklariga",
                  "workshop ichidagi barcha elementlarga",
                  "Faqat workshop elementining o‘ziga",
                  "Faqat birinchi ichki elementga"
                ],
                "answer": 1,
                "why": "Yulduzcha universal selektor, oldidagi ajdod esa uning doirasini cheklaydi."
              }
            ]
          }
        ]
      },
      {
        "id": "application",
        "title": "Selektorlar raqobati",
        "blurb": "Selektorlar raqobati bo‘yicha amaliy mashqlar.",
        "steps": [
          {
            "id": "direct-child",
            "title": "Faqat birinchi qavat",
            "kind": "debug",
            "learn": "<p>Bevosita ichki element bilan chuqurroq joylashgan element bir xil emas. Katta belgisi (&gt;) bitta qavatga tushadi.</p>",
            "example": "main > h2 {\n  color: teal;\n}",
            "task": "<p>Ro‘yxat selektori ortiqcha bandni ham bo‘yamoqda. Faqat tashqi ro‘yxatning bevosita bandlari fonini beige qiling.</p>",
            "hint": "Matn rangi meros bo‘lib o‘tadi, fon esa odatda o‘tmaydi. Ichki bandning o‘z fonini tekshiring.",
            "html": "<div class=\"workshop\">\n  <ul class=\"agenda\">\n    <li>Ochilish</li>\n    <li>\n      Seminar\n      <ul>\n        <li>Amaliy qism</li>\n      </ul>\n    </li>\n  </ul>\n</div>",
            "css": ".agenda li {\n  background-color: beige;\n}\n",
            "checks": [
              [
                ".agenda > li",
                "background-color",
                "beige"
              ],
              [
                ".agenda ul li",
                "background-color",
                "transparent"
              ]
            ]
          },
          {
            "id": "two-classes",
            "title": "Ikkala belgi ham kerak",
            "kind": "practice",
            "learn": "<p>Ketma-ket yozilgan ikki sinf bitta elementda uchrashi kerak. Ular orasidagi bo‘sh joy esa ikkita element orasidagi munosabatni bildiradi.</p>",
            "example": ".badge.new {\n  color: green;\n}",
            "task": "<p>Faqat card va featured sinflarining ikkalasiga ega kartaning fonini gold qiling.</p>",
            "hint": "Ikkala shartni alohida-alohida qanoatlantiradigan kartalar ham bor. Ularni ajratib tekshiring.",
            "html": "<div class=\"workshop\">\n  <div class=\"card featured\">Tanlangan kitob</div>\n  <div class=\"card\">Oddiy kitob</div>\n  <p class=\"featured\">Hafta muallifi</p>\n</div>",
            "css": "/* CSS kodingizni shu yerga yozing. */\n",
            "checks": [
              [
                ".card.featured",
                "background-color",
                "gold"
              ],
              [
                ".card:not(.featured), p",
                "background-color",
                "transparent"
              ]
            ]
          },
          {
            "id": "repair-id",
            "title": "Nishonga tegmagan selektor",
            "kind": "debug",
            "learn": "<p>To‘g‘ri yozilgan deklaratsiya ham selektor mos kelmasa ishlamaydi. Brauzer buni sintaksis xatosi deb hisoblamaydi.</p>",
            "example": "#entry {\n  color: purple;\n}",
            "task": "<p>Saqlash tugmasini teal rangiga kiriting. Xato selektorni tuzating, bekor qilish tugmasining matni qora qolsin.</p>",
            "hint": "HTMLda save so‘zi class atributidami yoki id atributidami?",
            "html": "<div class=\"workshop\">\n  <button id=\"save\">Saqlash</button><button class=\"cancel\">Bekor qilish</button>\n</div>",
            "css": "button {\n  color: black;\n}\n\n.save {\n  color: teal;\n}\n",
            "checks": [
              [
                "#save",
                "color",
                "teal"
              ],
              [
                ".cancel",
                "color",
                "black"
              ]
            ]
          },
          {
            "id": "specificity",
            "title": "Qaysi qoida ustun?",
            "kind": "practice",
            "learn": "<p>Bir xil sharoitda aniqroq selektor ustun keladi. Aniqlik bir xil bo‘lsa, keyinroq yozilgan deklaratsiya qo‘llanadi.</p>",
            "example": ".news p {\n  color: teal;\n}",
            "task": "<p>Faol havola purple, qolgan havola navy bo‘lsin. Berilgan umumiy qoidani saqlang va !important ishlatmang.</p>",
            "hint": "Hozir sinf selektori ID ishtirokidagi qoidaga yutqazyapti. Faol havolaning ajdodini ham ko‘rsata olasizmi?",
            "html": "<div class=\"workshop\">\n  <nav id=\"club\"><a class=\"active\">Klub</a> · <a>Jadval</a></nav>\n</div>",
            "css": "#club a {\n  color: navy;\n}\n\n.active {\n  color: purple;\n}\n",
            "checks": [
              [
                ".active",
                "color",
                "purple"
              ],
              [
                "#club a:not(.active)",
                "color",
                "navy"
              ],
              [
                ".active",
                "no-important"
              ]
            ]
          },
          {
            "id": "school-home",
            "title": "Maktab sahifasini bezang",
            "kind": "practice",
            "learn": "<p>Menyu va kartalar bir sahifada bo‘lsa, har bir qoidaning chegarasini aniq belgilang. :hover ko‘rsatkich ustida turganda, :focus-visible esa odatda klaviatura bilan o‘tganda ishlaydi.</p>",
            "example": "footer a {\n  color: maroon;\n}",
            "task": "<p>Menyu havolalarini teal, tanlangan kartaning sarlavhasini purple qiling. Pastdagi havola navy, oddiy kartaning sarlavhasi esa avvalgi rangida qolsin.</p>",
            "hint": "Menyu uchun ajdodga, karta sarlavhasi uchun esa kartaning ikkala sinfiga qarang.",
            "html": "<div class=\"workshop\">\n  <nav class=\"menu\"><a>Fanlar</a> · <a>Klublar</a></nav>\n  <article class=\"card selected\"><h3>Robototexnika</h3></article>\n  <article class=\"card\"><h3>Grafika</h3></article>\n  <footer><a>Aloqa</a></footer>\n</div>",
            "css": "a {\n  color: navy;\n}\n",
            "checks": [
              [
                ".menu a",
                "color",
                "teal"
              ],
              [
                "footer a",
                "color",
                "navy"
              ],
              [
                ".selected h3",
                "color",
                "purple"
              ],
              [
                ".card:not(.selected) h3",
                "color",
                "#1b1f24"
              ]
            ]
          },
          {
            "id": "quiz-application",
            "title": "Selektorlar raqobati — test",
            "questions": [
              {
                "q": ".menu > a qaysi havolani tanlaydi?",
                "options": [
                  ".menu ichidagi istalgan chuqurlikdagi havolani",
                  ".menu dan keyingi havolani",
                  "menu sinfli havolaning o‘zini",
                  "Ota elementi .menu bo‘lgan havolani"
                ],
                "answer": 3,
                "why": "Katta belgisi ajdod emas, aynan bevosita ota element bilan bog‘laydi."
              },
              {
                "q": ".card.new va .card .new o‘rtasidagi farq nima?",
                "options": [
                  "Birinchisida ikki sinf bitta elementda",
                  "Birinchisida ikkita teg bor",
                  "Ikkinchisida ikkala sinf bitta elementda",
                  "Ikkalasi ham faqat bevosita bolani tanlaydi"
                ],
                "answer": 0,
                "why": "Bo‘sh joy ajdod bilan ichki elementni ajratadi; bo‘sh joy bo‘lmasa ikkala shart bir elementga tegishli."
              },
              {
                "q": "Bir qatlamda .item va #main .item matn rangini beradi. Ikkalasi mos kelsa, odatda qaysi biri ustun?",
                "options": [
                  "Har doim birinchi yozilgan qoida",
                  "#main .item",
                  ".item",
                  "Qisqaroq qiymatli qoida"
                ],
                "answer": 1,
                "why": "ID qatnashgan selektor aniqroq. Bu misolda kelib chiqish, qatlam va muhimlik bir xil."
              },
              {
                "q": "a:hover odatda qachon mos keladi?",
                "options": [
                  "Havola ochilgandan keyin",
                  "Havola sahifada birinchi bo‘lganda",
                  "Ko‘rsatkich havola ustida turganda",
                  "Havolaga Tab bilan kelganda har doim"
                ],
                "answer": 2,
                "why": "Hover ko‘rsatkich holatiga tegishli. Klaviatura fokusi uchun alohida selektor kerak."
              },
              {
                "q": "Bir xil selektor bilan bir xil qatlamda avval navy, keyin teal rang yozildi. Qaysi rang chiqadi?",
                "options": [
                  "navy",
                  "Har ikkisi aralashadi",
                  "Ota elementning rangi",
                  "teal"
                ],
                "answer": 3,
                "why": "Boshqa ustuvorlik shartlari teng bo‘lsa, keyingi deklaratsiya ustun keladi."
              }
            ]
          }
        ]
      }
    ]
  },
  {
    "id": "colors",
    "title": "Ranglar",
    "blurb": "Rangni nomi, kanallari yoki kodi orqali tanlang. Matn, fon va chegaraning ranglarini alohida boshqaring.",
    "thumb": "<b style=\"color:#047857;font:700 26px monospace\">RGB</b>",
    "sections": [
      {
        "id": "foundations",
        "title": "Rang kanallari",
        "blurb": "Rang kanallari bo‘yicha amaliy mashqlar.",
        "steps": [
          {
            "id": "named-ink",
            "title": "Kitob sarlavhasining siyohi",
            "kind": "practice",
            "learn": "<p>Brauzer ayrim ranglarni nomi bilan taniydi. Matn rangini color xossasi belgilaydi.</p>",
            "example": "small {\n  color: olive;\n}",
            "task": "<p>Kitob sarlavhasiga rang nomi bilan navy matn rangini bering.</p>",
            "hint": "Matn rangini o‘zgartiradigan deklaratsiyani sarlavha qoidasiga yozing.",
            "html": "<div class=\"workshop\"><h2 class=\"book\">Yulduzlar xaritasi</h2></div>",
            "css": "/* CSS kodingizni shu yerga yozing. */\n",
            "checks": [
              [
                ".book",
                "color",
                "navy"
              ],
              [
                ".book",
                "format",
                "color",
                "named"
              ]
            ]
          },
          {
            "id": "ink-paper",
            "title": "Siyoh va qog‘oz",
            "kind": "practice",
            "learn": "<p>Matn va uning orqasidagi sirtni ikki xil xossa bo‘yaydi. Biri o‘zgarganda ikkinchisi o‘z rangida qolishi mumkin.</p>",
            "example": ".note {\n  background-color: ivory;\n  color: black;\n}",
            "task": "<p>Chiptaning foni navy, undagi yozuv oq bo‘lsin.</p>",
            "hint": "Avval fonni, so‘ng harflarning fon ustida qanday ko‘rinishini tekshiring.",
            "html": "<div class=\"workshop\"><p class=\"ticket\">Kirish chiptasi · 12-qator</p></div>",
            "css": ".ticket {\n  padding: 12px;\n}\n",
            "checks": [
              [
                ".ticket",
                "background-color",
                "navy"
              ],
              [
                ".ticket",
                "color",
                "white"
              ]
            ]
          },
          {
            "id": "rgb-mix",
            "title": "Laboratoriya yorlig‘i",
            "kind": "practice",
            "learn": "<p>RGB rangida kanallar qizil, yashil va ko‘k tartibida yoziladi. Zamonaviy yozuvda kanallar bo‘sh joy bilan ham ajratiladi.</p>",
            "example": ".label {\n  color: rgb(40 80 120);\n}",
            "task": "<p>Yorliq matnini RGB shaklida yozing: qizil kanal 24, yashil 100, ko‘k 72.</p>",
            "hint": "Kanallarni bitta rgb funksiyasiga joylang. Vergulli yozuv ham ishlaydi.",
            "html": "<div class=\"workshop\"><b class=\"sample\">O‘simlik namunasi</b></div>",
            "css": "/* CSS kodingizni shu yerga yozing. */\n",
            "checks": [
              [
                ".sample",
                "color",
                "#186448"
              ],
              [
                ".sample",
                "format",
                "color",
                "rgb"
              ]
            ]
          },
          {
            "id": "channels",
            "title": "Bitta kanalni sozlang",
            "kind": "practice",
            "learn": "<p>Bitta kanalni kuchaytirish rang tusini o‘zgartiradi. Qolgan kanallarni saqlab, farqni ko‘z bilan solishtirish mumkin.</p>",
            "example": ".signal {\n  background-color: rgb(60 90 30);\n}",
            "task": "<p>Ikkinchi namunaning yashil kanalini 160 ga ko‘taring. Qizil 32, ko‘k 64 bo‘lib qolsin. Birinchi namunani o‘zgartirmang.</p>",
            "hint": "Ikki namunaning boshlang‘ich rangi bir xil. Qoidani faqat ikkinchisiga yozing.",
            "html": "<div class=\"workshop\">\n  <p class=\"before\">Avval</p>\n  <p class=\"after\">Keyin</p>\n</div>",
            "css": ".before,\n.after {\n  color: white;\n  background-color: rgb(32 80 64);\n  padding: 8px;\n}\n",
            "checks": [
              [
                ".after",
                "background-color",
                "#20a040"
              ],
              [
                ".before",
                "background-color",
                "#205040"
              ]
            ]
          },
          {
            "id": "alpha",
            "title": "Faqat fon shaffof bo‘lsin",
            "kind": "practice",
            "learn": "<p>Alfa kanali shu rangning shaffofligini boshqaradi. Elementga berilgan opacity esa ichidagi yozuvga ham ta’sir qiladi.</p>",
            "example": ".tip {\n  background-color: rgb(20 40 80 / 25%);\n}",
            "task": "<p>Xabar fonini yarim shaffof ko‘k (0, 0, 255) qiling. Matn va elementning o‘zi to‘liq ko‘rinsin.</p>",
            "hint": "Alfa qiymatini elementga emas, fon rangining o‘ziga qo‘shing.",
            "html": "<div class=\"workshop\"><div style=\"background:#ffedbc;padding:12px\"><p class=\"overlay\">Mashg‘ulot 14:00 da</p></div></div>",
            "css": ".overlay {\n  padding: 12px;\n  color: black;\n}\n",
            "checks": [
              [
                ".overlay",
                "background-color",
                "rgba(0,0,255,.5)"
              ],
              [
                ".overlay",
                "opacity",
                "1"
              ],
              [
                ".overlay",
                "color",
                "black"
              ]
            ]
          },
          {
            "id": "quiz-foundations",
            "title": "Rang kanallari — test",
            "questions": [
              {
                "q": "Matnni oq, uning orqasini navy qilish uchun qaysi juftlik mos?",
                "options": [
                  "border-color: white; color: navy;",
                  "background-color: navy; border-color: white;",
                  "color: white; background-color: navy;",
                  "color: navy; background-color: white;"
                ],
                "answer": 2,
                "why": "Color harflarni, background-color esa element yuzasini bo‘yaydi."
              },
              {
                "q": "rgb(255 0 0) rangida qaysi kanal eng yuqori?",
                "options": [
                  "Yashil",
                  "Ko‘k",
                  "Alfa",
                  "Qizil"
                ],
                "answer": 3,
                "why": "RGB yozuvida birinchi kanal qizil, keyingilari yashil va ko‘k."
              },
              {
                "q": "rgb(0 80 0) o‘rniga rgb(0 180 0) yozilsa nima o‘zgaradi?",
                "options": [
                  "Yashil kanal kuchayadi",
                  "Qizil kanal kuchayadi",
                  "Rang shaffoflashadi",
                  "Ko‘k kanal kamayadi"
                ],
                "answer": 0,
                "why": "Faqat o‘rtadagi son oshdi. Alfa qiymati o‘zgarmadi."
              },
              {
                "q": "Fonning qaysi yozuvi yarim shaffof ko‘kni beradi?",
                "options": [
                  "rgb(0 0 255 / 100%)",
                  "rgb(0 0 255 / 50%)",
                  "rgb(0 0 128)",
                  "rgb(128 128 255)"
                ],
                "answer": 1,
                "why": "Qiya chiziqdan keyingi qiymat alfa kanalidir. Rang kanalini kamaytirish shaffoflik bermaydi."
              },
              {
                "q": "Fon qisman ko‘rinsin, matn to‘liq ko‘rinsin. Qaysi usul mos?",
                "options": [
                  "Matn rangini transparent qilish",
                  "Faqat chegara rangini o‘zgartirish",
                  "Fon rangiga alfa qo‘shish",
                  "Butun kartaga opacity: .5 berish"
                ],
                "answer": 2,
                "why": "Alfali fon rangida faqat shu fon shaffof bo‘ladi."
              }
            ]
          }
        ]
      },
      {
        "id": "application",
        "title": "Palitra va o‘qish qulayligi",
        "blurb": "Palitra va o‘qish qulayligi bo‘yicha amaliy mashqlar.",
        "steps": [
          {
            "id": "hex-six",
            "title": "Palitradan rang ko‘chiring",
            "kind": "practice",
            "learn": "<p>Olti xonali HEX kodida har bir juftlik bitta kanalga tegishli. 00 eng past, ff esa eng yuqori qiymatdir.</p>",
            "example": ".logo {\n  color: #663399;\n}",
            "task": "<p>To‘garak nomining rangini olti xonali HEX shaklida #245a84 qiling.</p>",
            "hint": "Panjara belgisidan keyin uchta juft raqam yoki harf bo‘lishini tekshiring.",
            "html": "<div class=\"workshop\"><h3 class=\"club\">Astronomiya</h3></div>",
            "css": "/* CSS kodingizni shu yerga yozing. */\n",
            "checks": [
              [
                ".club",
                "color",
                "#245a84"
              ],
              [
                ".club",
                "format",
                "color",
                "hex6"
              ]
            ]
          },
          {
            "id": "hex-short",
            "title": "Qisqa kodni tiklang",
            "kind": "debug",
            "learn": "<p>Uch xonali HEX kodining har bir belgisi ikki marta takrorlanadi. Masalan, #abc bilan #aabbcc bir xil rang.</p>",
            "example": ".dot {\n  background-color: #acf;\n}",
            "task": "<p>Yorliq fonidagi yaroqsiz rangni tuzating. #aaddff rangini aynan uch xonali HEX bilan yozing.</p>",
            "hint": "Har bir juft bir xil belgidan iborat. Har juftlikdan bittadan belgi oling.",
            "html": "<div class=\"workshop\"><span class=\"tag\">Yangi nashr</span></div>",
            "css": ".tag {\n  background-color: #agf;\n}\n",
            "checks": [
              [
                ".tag",
                "background-color",
                "#aaddff"
              ],
              [
                ".tag",
                "format",
                "background-color",
                "hex3"
              ]
            ]
          },
          {
            "id": "repair-palette",
            "title": "Ikki rangdagi xatoni toping",
            "kind": "debug",
            "learn": "<p>RGB funksiyasida vergulli va bo‘sh joyli yozuvlarni aralashtirmang. HEX kodida esa faqat o‘n oltilik raqamlar ishlaydi.</p>",
            "example": ".note {\n  border-color: #448866;\n  color: rgb(40, 60, 80);\n}",
            "task": "<p>Eslatma matnini RGB bilan (32, 64, 96), chegarasini olti xonali HEX bilan #448866 qiling. Ikkala yaroqsiz qiymatni tuzating.</p>",
            "hint": "Matn uchun ajratgichlarni, chegara uchun esa oxirgi juftlikni tekshiring.",
            "html": "<div class=\"workshop\"><p class=\"note\">Manbani ko‘rsating.</p></div>",
            "css": ".note {\n  padding: 12px;\n  border: 3px solid;\n  color: rgb(32, 64 96);\n  border-color: #4488gg;\n}\n",
            "checks": [
              [
                ".note",
                "color",
                "#204060"
              ],
              [
                ".note",
                "border-color",
                "#448866"
              ],
              [
                ".note",
                "format",
                "color",
                "rgb"
              ],
              [
                ".note",
                "format",
                "border-color",
                "hex6"
              ]
            ]
          },
          {
            "id": "contrast",
            "title": "E’lonni o‘qiladigan qiling",
            "kind": "practice",
            "learn": "<p>Ochiq fonda och rangli harflar yo‘qolib qoladi. Matn va fon rangini juft tanlasangiz, ularni bir-biridan ajratish osonlashadi.</p>",
            "example": ".ad {\n  color: #13263a;\n  background-color: #fff;\n}",
            "task": "<p>Karta matnini #172554, fonini #eff6ff qiling. 12px ichki bo‘shliq va 2px yaxlit chegarani saqlang.</p>",
            "hint": "Faqat rang qiymatlari o‘zgaradi. Ichki bo‘shliqni matn rangiga aloqador xossa deb o‘ylamang.",
            "html": "<div class=\"workshop\">\n  <article class=\"ad\">To‘garakka yozilish juma kuni tugaydi.</article>\n</div>",
            "css": ".ad {\n  color: #eee;\n  background-color: white;\n  padding: 12px;\n  border: 2px solid navy;\n}\n",
            "checks": [
              [
                ".ad",
                "color",
                "#172554"
              ],
              [
                ".ad",
                "background-color",
                "#eff6ff"
              ],
              [
                ".ad",
                "padding",
                "12px"
              ],
              [
                ".ad",
                "border",
                "2px solid navy"
              ]
            ]
          },
          {
            "id": "signals",
            "title": "Uch holat uchun rang tanlang",
            "kind": "practice",
            "learn": "<p>HSL rangni tus, to‘yinganlik va yorug‘lik orqali ifodalaydi. Masalan, <code>hsl(210 80% 50% / 60%)</code> fonni qisman shaffof qiladi. <code>hsla()</code> ham shu rang yozuvining bir ko‘rinishi. Shaffof sirt kerak bo‘lsa, transparent qiymati bor.</p>",
            "example": ".badge {\n  background-color: hsl(210 80% 90%);\n}",
            "task": "<p>Xabarlar fonini ajrating: muvaffaqiyat uchun honeydew nomini, ogohlantirish uchun RGB (255, 244, 204), xato uchun HSL (0°, 100%, 95%) yozing. Matnlar qora qolsin.</p>",
            "hint": "Avval uch xil selektor tuzing. Fon palitrasini almashtirganda yozuv ham bo‘yalib ketmaganini tekshiring.",
            "html": "<div class=\"workshop\">\n  <p class=\"ok\">Saqlandi</p>\n  <p class=\"warn\">Vaqt oz qoldi</p>\n  <p class=\"error\">Maydon bo‘sh</p>\n</div>",
            "css": "p {\n  color: black;\n  padding: 10px;\n}\n",
            "checks": [
              [
                ".ok",
                "background-color",
                "honeydew"
              ],
              [
                ".warn",
                "background-color",
                "#fff4cc"
              ],
              [
                ".error",
                "background-color",
                "hsl(0 100% 95%)"
              ],
              [
                "p",
                "color",
                "black"
              ],
              [
                ".ok",
                "format",
                "background-color",
                "named"
              ],
              [
                ".warn",
                "format",
                "background-color",
                "rgb"
              ],
              [
                ".error",
                "format",
                "background-color",
                "hsl"
              ]
            ]
          },
          {
            "id": "quiz-application",
            "title": "Palitra va o‘qish qulayligi — test",
            "questions": [
              {
                "q": "#3af kodining to‘liq ko‘rinishi qaysi?",
                "options": [
                  "#33aaff",
                  "#3af000",
                  "#0033af",
                  "#3aafff"
                ],
                "answer": 0,
                "why": "Uch xonali HEX yozuvida har bir belgi alohida ikki marta takrorlanadi."
              },
              {
                "q": "Qaysi rang kodi yaroqsiz?",
                "options": [
                  "#abcd",
                  "#12gg44",
                  "#abc",
                  "#1166aa"
                ],
                "answer": 1,
                "why": "HEX raqamlari orasida g yo‘q. To‘rt xonali HEX esa alfa kanalini ham berishi mumkin."
              },
              {
                "q": "HSL yozuvida uchinchi asosiy qiymat nimani boshqaradi?",
                "options": [
                  "To‘yinganlikni",
                  "Shaffoflikni",
                  "Yorug‘likni",
                  "Tus burchagini"
                ],
                "answer": 2,
                "why": "HSL tartibi: tus, to‘yinganlik, yorug‘lik. Alfa alohida beriladi."
              },
              {
                "q": "background-color: transparent berilgan element ortida nima ko‘rinadi?",
                "options": [
                  "Har doim oq fon",
                  "Har doim qora fon",
                  "Faqat chegara",
                  "Orqadagi sirt"
                ],
                "answer": 3,
                "why": "Shaffof fon o‘z rangini to‘sib qo‘ymaydi, shuning uchun orqadagi sirt ko‘rinadi."
              },
              {
                "q": "Oq yuzada kichik matn uchun qaysi rang eng aniq ajralib turadi?",
                "options": [
                  "#172554",
                  "#eeeeee",
                  "#ffffee",
                  "#fafafa"
                ],
                "answer": 0,
                "why": "To‘q ko‘k rang oq yuzadan boshqa variantlarga qaraganda ancha ravshan ajraladi."
              }
            ]
          }
        ]
      }
    ]
  },
  {
    "id": "width",
    "title": "Kenglik",
    "blurb": "Kartani qat’iy kenglikdan moslashuvchan kenglikka olib o‘ting. Ota element torayganda natijani tekshiring.",
    "thumb": "<b style=\"color:#0e7490;font:700 26px monospace\">↔</b>",
    "sections": [
      {
        "id": "foundations",
        "title": "Kenglikni belgilash",
        "blurb": "Kenglikni belgilash bo‘yicha amaliy mashqlar.",
        "steps": [
          {
            "id": "fixed-card",
            "title": "Kutubxona kartasining kengligi",
            "kind": "practice",
            "learn": "<p>Pikseldagi kenglik ota element kengaysa ham o‘zgarishsiz qoladi. Hozir kartada chegara va ichki bo‘shliq yo‘q.</p>",
            "example": ".ticket {\n  width: 180px;\n}",
            "task": "<p>Kutubxona kartasining kengligini 220px qiling.</p>",
            "hint": "Kenglikni matnga emas, uning atrofidagi article elementiga bering.",
            "html": "<div class=\"workshop\">\n  <article class=\"library\" data-piece>Kutubxona · 042</article>\n</div>",
            "css": "/* CSS kodingizni shu yerga yozing. */\n",
            "checks": [
              [
                ".library",
                "rect-width",
                "220"
              ]
            ]
          },
          {
            "id": "fractions",
            "title": "Joyni ulushlarga ajrating",
            "kind": "practice",
            "learn": "<p>Foizli kenglik ota element ajratgan joydan hisoblanadi. Ota element ikki baravar kengaysa, yarim kenglikdagi ichki element ham ikki baravar kengayadi.</p>",
            "example": ".segment {\n  width: 25%;\n}",
            "task": "<p>Rejadagi birinchi tasma ota element kengligining yarmi, ikkinchisi to‘rtdan uch qismi bo‘lsin. Ikkalasini turli kengliklarda sinang.</p>",
            "hint": "Tasmalar alohida qatorda. Har biriga rejaning qaysi ulushi kerakligini hisoblang.",
            "html": "<div class=\"workshop\">\n  <section class=\"plan\" data-frame>\n    <div class=\"half\" data-piece>Kitoblar</div>\n    <div class=\"three\" data-piece>Daftarlar</div>\n  </section>\n</div>",
            "css": "/* CSS kodingizni shu yerga yozing. */\n",
            "checks": [
              [
                ".half",
                "width-at",
                ".plan",
                "200:100,360:180"
              ],
              [
                ".three",
                "width-at",
                ".plan",
                "200:150,360:270"
              ]
            ]
          },
          {
            "id": "auto-banner",
            "title": "Banner yonida joy qoldiring",
            "kind": "practice",
            "learn": "<p>Odatdagi blokda width: auto tashqi bo‘shliqlarni hisobga olib, qolgan kenglikni egallaydi. 100% ga yana margin qo‘shilsa, natija kengroq chiqadi.</p>",
            "example": ".strip {\n  margin: 0 8px;\n  width: auto;\n}",
            "task": "<p>Bannerga avtomatik kenglik bering. Ikki tomondagi 12px tashqi bo‘shliq saqlansin va banner qolgan joyni to‘ldirsin.</p>",
            "hint": "Tor va keng holatda bir xil piksel qiymatini ishlatish mumkinmi?",
            "html": "<div class=\"workshop\">\n  <section class=\"wall\" data-frame>\n    <div class=\"banner\" data-piece>Fan haftaligi</div>\n  </section>\n</div>",
            "css": ".banner {\n  margin: 0 12px;\n  width: 140px;\n}\n",
            "checks": [
              [
                ".banner",
                "width-at",
                ".wall",
                "200:176,380:356"
              ],
              [
                ".banner",
                "margin-left",
                "12px"
              ],
              [
                ".banner",
                "margin-right",
                "12px"
              ]
            ]
          },
          {
            "id": "cap",
            "title": "Yangilik satrini cheklang",
            "kind": "practice",
            "learn": "<p>Max-width elementning kengayishiga yuqori chegara qo‘yadi. Ota element undan tor bo‘lsa, karta ham torayishi mumkin.</p>",
            "example": ".story {\n  max-width: 32rem;\n}",
            "task": "<p>Yangilik kartasi bo‘sh kenglikni to‘ldirsin, lekin 280px dan kengaymasin.</p>",
            "hint": "Qat’iy kenglik o‘rniga yuqori chegarani tanlang.",
            "html": "<div class=\"workshop\">\n  <section class=\"feed\" data-frame>\n    <article class=\"news\" data-piece>Mahallamizda yangi bog‘ ochildi.</article>\n  </section>\n</div>",
            "css": "/* CSS kodingizni shu yerga yozing. */\n",
            "checks": [
              [
                ".news",
                "width-at",
                ".feed",
                "200:200,350:280,440:280"
              ]
            ]
          },
          {
            "id": "quiz-foundations",
            "title": "Kenglikni belgilash — test",
            "questions": [
              {
                "q": "Ota quti 400px. Uning 25 foizi necha piksel?",
                "options": [
                  "25px",
                  "75px",
                  "160px",
                  "100px"
                ],
                "answer": 3,
                "why": "400 ni to‘rtga bo‘lamiz."
              },
              {
                "q": "300px li ota quti 500px gacha kengaydi. width: 50% berilgan bola qancha kengayadi?",
                "options": [
                  "100px",
                  "200px",
                  "50px",
                  "250px"
                ],
                "answer": 0,
                "why": "Bola 150px dan 250px ga o‘tadi."
              },
              {
                "q": "Matn ichidagi oddiy span uchun width nega ta’sir qilmaydi?",
                "options": [
                  "Piksel taqiqlangan",
                  "U inline element",
                  "Unda matn bor",
                  "Width faqat rasmlarga tegishli"
                ],
                "answer": 1,
                "why": "Oddiy inline qutining kengligi matnga bog‘liq."
              },
              {
                "q": "Karta tor joyga sig‘sin, keng joyda 320px dan oshmasin. Qaysi juftlik mos?",
                "options": [
                  "width: 640px va height: auto",
                  "min-width: 320px va padding: 0",
                  "width: 100% va max-width: 320px",
                  "width: 320px va min-width: 100%"
                ],
                "answer": 2,
                "why": "Foiz mavjud joyga moslashadi, max-width esa yuqori chegara qo‘yadi."
              },
              {
                "q": "Blokda width: auto va yon marginlar bor. Odatda nima yuz beradi?",
                "options": [
                  "Marginlar yo‘qoladi",
                  "Kenglik nolga tenglashadi",
                  "Matn markazlanadi",
                  "Qolgan joyni blok egallaydi"
                ],
                "answer": 3,
                "why": "Oddiy oqimdagi blok yon bo‘shliqlarni hisobga oladi."
              }
            ]
          }
        ]
      },
      {
        "id": "application",
        "title": "Tor ekranga moslashish",
        "blurb": "Tor ekranga moslashish bo‘yicha amaliy mashqlar.",
        "steps": [
          {
            "id": "floor",
            "title": "O‘rin raqamiga joy ajrating",
            "kind": "practice",
            "learn": "<p>Min-width eng kichik kenglikni belgilaydi. Qiymat kattaroq kenglikka to‘sqinlik qilmaydi.</p>",
            "example": ".number {\n  width: 20%;\n  min-width: 48px;\n}",
            "task": "<p>O‘rin raqami ota elementning chorak kengligini olsin, lekin 80px dan toraymasin.</p>",
            "hint": "Ota element 200px bo‘lganda choragi eng kichik kenglikdan kam chiqadi.",
            "html": "<div class=\"workshop\">\n  <section class=\"seats\" data-frame>\n    <div class=\"seat\" data-piece>A–17</div>\n  </section>\n</div>",
            "css": "/* CSS kodingizni shu yerga yozing. */\n",
            "checks": [
              [
                ".seat",
                "width-at",
                ".seats",
                "200:80,400:100,520:130"
              ]
            ]
          },
          {
            "id": "inline-width",
            "title": "Havolaning kengligi nega o‘zgarmadi?",
            "kind": "debug",
            "learn": "<p>Oddiy satr ichidagi havolaga width berish uning qutisini kengaytirmaydi. Satrda qoladigan, lekin o‘lcham qabul qiladigan ko‘rsatish turini tanlash mumkin.</p>",
            "example": ".tag {\n  display: inline-block;\n  width: 90px;\n}",
            "task": "<p>Yuklash havolasi satrda qolsin va kengligi 140px bo‘lsin. CSSda kenglik bor, ammo hozir ko‘rinishda ishlamayapti.</p>",
            "hint": "Havola matni egallagan joy bilan havolaning butun qutisini farqlang.",
            "html": "<div class=\"workshop\">\n  <p>Fayl: <a href=\"#file\" class=\"download\" data-piece>Yuklash</a></p>\n</div>",
            "css": ".download {\n  display: inline;\n  width: 140px;\n}\n",
            "checks": [
              [
                ".download",
                "rect-width",
                "140"
              ],
              [
                ".download",
                "inline-box"
              ]
            ]
          },
          {
            "id": "overflow",
            "title": "Toraymaydigan panelni tuzating",
            "kind": "debug",
            "learn": "<p>Content-box rejimida width ichki bo‘shliq va chegarani o‘z ichiga olmaydi. Ular 100% kenglikka tashqaridan qo‘shilib ketishi mumkin.</p>",
            "example": ".tile {\n  box-sizing: border-box;\n  width: 75%;\n}",
            "task": "<p>Panel ota element ichiga aniq sig‘sin. 16px ichki bo‘shliq va 3px yaxlit navy chegarani saqlang.</p>",
            "hint": "Panelning tashqi ikki chetini ota elementning ichki chetlari bilan solishtiring.",
            "html": "<div class=\"workshop\">\n  <section class=\"screen\" data-frame>\n    <div class=\"panel\" data-piece>Buyurtma tafsilotlari</div>\n  </section>\n</div>",
            "css": ".panel {\n  width: 100%;\n  padding: 16px;\n  border: 3px solid navy;\n  box-sizing: content-box;\n}\n",
            "checks": [
              [
                ".panel",
                "width-at",
                ".screen",
                "210:210,420:420"
              ],
              [
                ".panel",
                "padding",
                "16px"
              ],
              [
                ".panel",
                "border",
                "3px solid navy"
              ]
            ]
          },
          {
            "id": "profile-width",
            "title": "Moslashuvchan profil",
            "kind": "practice",
            "learn": "<p>Profil katta ekranda haddan tashqari cho‘zilmasligi, telefonda esa ajratilgan joyga sig‘ishi kerak. Ulush va yuqori chegarani birga ishlating.</p>",
            "example": ".preview {\n  width: 80%;\n  max-width: 360px;\n}",
            "task": "<p>Profil tashqi kengligi ota elementning 90% iga teng bo‘lsin, lekin 300px dan oshmasin. 12px ichki bo‘shliq qo‘shing.</p>",
            "hint": "Foiz nimaga nisbatan hisoblanishini va ichki bo‘shliq qaysi kenglik ichida qolishini tekshiring.",
            "html": "<div class=\"workshop\">\n  <section class=\"directory\" data-frame>\n    <article class=\"person\" data-piece>\n      <b>Aziza Karimova</b>\n      <p>Biologiya klubi</p>\n    </article>\n  </section>\n</div>",
            "css": "/* CSS kodingizni shu yerga yozing. */\n",
            "checks": [
              [
                ".person",
                "width-at",
                ".directory",
                "220:198,300:270,430:300"
              ],
              [
                ".person",
                "padding",
                "12px"
              ]
            ]
          },
          {
            "id": "quiz-application",
            "title": "Tor ekranga moslashish — test",
            "questions": [
              {
                "q": "250px joyda min-width: 300px berilsa nima bo‘ladi?",
                "options": [
                  "Min-width balandlikni oshiradi",
                  "Element joyidan chiqishi mumkin",
                  "Quti 250px ga qisqaradi",
                  "Matn yo‘qoladi"
                ],
                "answer": 1,
                "why": "Eng kichik kenglik mavjud joydan kattaroq."
              },
              {
                "q": "Content-box qutida width: 120px va ikki yonda 10px padding bor. Chegarasiz umumiy kenglik qancha?",
                "options": [
                  "130px",
                  "100px",
                  "140px",
                  "120px"
                ],
                "answer": 2,
                "why": "Chap va o‘ng ichki bo‘shliq kenglikka qo‘shiladi."
              },
              {
                "q": "Karta kengligini tekshirish uchun qaysi sinov foizni qat’iy pikseldan ajratadi?",
                "options": [
                  "Faqat shriftni o‘zgartirish",
                  "Rangni almashtirish",
                  "Bir marta keng ekranda ko‘rish",
                  "Ota qutini ikki xil kenglikda o‘lchash"
                ],
                "answer": 3,
                "why": "Ota kengligi o‘zgarsa, foizli o‘lcham ham o‘zgaradi."
              },
              {
                "q": "Width: 90% va max-width: 270px. Ota 400px bo‘lsa natija qancha?",
                "options": [
                  "270px",
                  "360px",
                  "400px",
                  "90px"
                ],
                "answer": 0,
                "why": "Hisoblangan 360px yuqori chegaradan katta."
              },
              {
                "q": "Havola satrda qolsin va kenglik olsin. Qaysi display mos?",
                "options": [
                  "inline",
                  "inline-block",
                  "none",
                  "contents"
                ],
                "answer": 1,
                "why": "Inline-block satr ichida qatnashadi va kenglikni qabul qiladi."
              }
            ]
          }
        ]
      }
    ]
  },
  {
    "id": "height",
    "title": "Balandlik",
    "blurb": "Qisqa va uzun matn uchun balandlik tanlang. Kontent ko‘payganda qaysi quti o‘sishini kuzating.",
    "thumb": "<b style=\"color:#92400e;font:700 26px monospace\">↕</b>",
    "sections": [
      {
        "id": "foundations",
        "title": "Balandlik manbai",
        "blurb": "Balandlik manbai bo‘yicha amaliy mashqlar.",
        "steps": [
          {
            "id": "fixed-banner",
            "title": "Sahna e’loni",
            "kind": "practice",
            "learn": "<p>Qisqa sarlavhali bannerga qat’iy balandlik berish mumkin. Ko‘p matn keladigan joyda esa bunday tanlovni qayta tekshirish kerak.</p>",
            "example": ".logo {\n  height: 64px;\n}",
            "task": "<p>Konsert bannerining balandligini 96px qiling.</p>",
            "hint": "Kenglik yotiq, balandlik tik yo‘nalishda o‘lchanadi.",
            "html": "<div class=\"workshop\">\n  <header class=\"concert\" data-piece>Ochiq sahna</header>\n</div>",
            "css": "/* CSS kodingizni shu yerga yozing. */\n",
            "checks": [
              [
                ".concert",
                "rect-height",
                "96"
              ]
            ]
          },
          {
            "id": "half-height",
            "title": "Ustunning yarmi",
            "kind": "practice",
            "learn": "<p>Ichki elementning foizli balandligi uchun ota elementda aniq balandlik bo‘lishi kerak. Shunda foizni hisoblash uchun asos bor.</p>",
            "example": ".fill {\n  height: 25%;\n}",
            "task": "<p>Ko‘k tasma idish balandligining aynan yarmini egallasin. Idish balandligi o‘zgarsa ham nisbat saqlansin.</p>",
            "hint": "Hisobni tasma matni balandligidan emas, ota element balandligidan boshlang.",
            "html": "<div class=\"workshop\">\n  <div class=\"tank\" data-frame><div class=\"level\" data-piece>50%</div></div>\n</div>",
            "css": ".tank {\n  height: 160px;\n}\n",
            "checks": [
              [
                ".level",
                "height-at",
                ".tank",
                "120:60,200:100"
              ]
            ]
          },
          {
            "id": "natural",
            "title": "Izoh bilan o‘sadigan quti",
            "kind": "practice",
            "learn": "<p>Height: auto odatdagi blokni ichidagi matnga moslaydi. Qisqa izoh ortidan behuda bo‘sh joy qolmaydi.</p>",
            "example": ".review {\n  height: auto;\n}",
            "task": "<p>Izoh qutisini tabiiy balandlikka qaytaring. Bir qator matnda ixcham tursin, qatorlar ko‘paysa barcha matn ko‘rinsin.</p>",
            "hint": "Har xil matn uzunligini bitta qat’iy balandlik bilan ifodalab bo‘ladimi?",
            "html": "<div class=\"workshop\">\n  <article class=\"comment\" data-piece>Dars menga yoqdi.</article>\n</div>",
            "css": ".comment {\n  height: 160px;\n}\n",
            "checks": [
              [
                ".comment",
                "grow",
                "0"
              ]
            ]
          },
          {
            "id": "minimum",
            "title": "Bo‘sh xabar joyi",
            "kind": "practice",
            "learn": "<p>Min-height qisqa xabar uchun ham yetarli joy qoldiradi. Uzun xabar esa ushbu qiymatdan balandroq bo‘la oladi.</p>",
            "example": ".notice {\n  min-height: 40px;\n}",
            "task": "<p>Bildirishnoma kamida 72px baland bo‘lsin. Matn ko‘payganda pastki satrlar qutidan chiqmasin.</p>",
            "hint": "Eng kichik balandlik yuqori chegara vazifasini bajarmaydi.",
            "html": "<div class=\"workshop\">\n  <aside class=\"notice\" data-piece>Ulanish tiklandi.</aside>\n</div>",
            "css": "/* CSS kodingizni shu yerga yozing. */\n",
            "checks": [
              [
                ".notice",
                "grow",
                "72"
              ]
            ]
          },
          {
            "id": "quiz-foundations",
            "title": "Balandlik manbai — test",
            "questions": [
              {
                "q": "Height: 50% qachon kutilgan natijani beradi?",
                "options": [
                  "Ota qutining balandligi aniq bo‘lganda",
                  "Faqat ota keng bo‘lganda",
                  "Matn qisqa bo‘lganda",
                  "Faqat border bo‘lganda"
                ],
                "answer": 0,
                "why": "Foizni hisoblash uchun tayanch balandlik kerak."
              },
              {
                "q": "180px baland ota ichida 25% necha piksel?",
                "options": [
                  "135px",
                  "45px",
                  "90px",
                  "25px"
                ],
                "answer": 1,
                "why": "180 ning choragi 45 ga teng."
              },
              {
                "q": "Matni har xil uzunlikda bo‘lgan kartaga nima mos?",
                "options": [
                  "width: 0",
                  "overflow: hidden va height: 8px",
                  "height: auto",
                  "height: 1px"
                ],
                "answer": 2,
                "why": "Tabiiy balandlik kontentga joy beradi."
              },
              {
                "q": "Min-height: 80px berilgan e’lon matni 120px joy talab qiladi. Nima kutiladi?",
                "options": [
                  "Matn kesiladi",
                  "Quti doim 80px qoladi",
                  "Quti 40px bo‘ladi",
                  "Quti 120px gacha o‘sadi"
                ],
                "answer": 3,
                "why": "Minimal balandlik o‘sishni cheklamaydi."
              },
              {
                "q": "Oddiy inline span balandligi nega 60px bo‘lmadi?",
                "options": [
                  "Height bu turdagi inline qutiga tatbiq etilmaydi",
                  "Piksel faqat kenglikda ishlaydi",
                  "Ota quti block element",
                  "Ota quti keng"
                ],
                "answer": 0,
                "why": "Inline-block orqali o‘lcham berish mumkin."
              }
            ]
          }
        ]
      },
      {
        "id": "application",
        "title": "Kontent o‘zgarganda",
        "blurb": "Kontent o‘zgarganda bo‘yicha amaliy mashqlar.",
        "steps": [
          {
            "id": "scroll-area",
            "title": "E’lonlarni aylantirib o‘qing",
            "kind": "practice",
            "learn": "<p>Max-height yuqori chegara belgilaydi. Uzun matnni quti ichida o‘qish uchun tik yo‘nalishda aylantirish ham kerak.</p>",
            "example": ".feed {\n  max-height: 90px;\n  overflow-y: auto;\n}",
            "task": "<p>E’lonlar ko‘paysa, quti 120px da to‘xtasin va pastki qatorlarga aylantirib o‘tish mumkin bo‘lsin. Qisqa matnda quti ixcham tursin.</p>",
            "hint": "Bir xossa balandlikni cheklaydi, ikkinchisi sig‘magan kontent bilan nima qilishni belgilaydi.",
            "html": "<div class=\"workshop\">\n  <div class=\"bulletin\" data-piece>\n    Fan olimpiadasi<br>Ijodiy uchrashuv<br>Kitob yarmarkasi<br>Ochiq\n    eshiklar kuni<br>Sport bayrami<br>Musiqa kechasi\n  </div>\n</div>",
            "css": "/* CSS kodingizni shu yerga yozing. */\n",
            "checks": [
              [
                ".bulletin",
                "scroll-cap",
                "120"
              ]
            ]
          },
          {
            "id": "definite-parent",
            "title": "Foiz uchun asos toping",
            "kind": "debug",
            "learn": "<p>Ota elementning balandligi faqat kontentga bog‘liq bo‘lsa, ichki elementdagi foiz kutilgan natijani bermasligi mumkin.</p>",
            "example": ".chart {\n  height: 120px;\n}\n\n.bar {\n  height: 75%;\n}",
            "task": "<p>O‘lchagich balandligi 200px bo‘lsin. Ichki tasma ota elementning 60% ini egallasin. Nega tasma hozir deyarli ko‘rinmayapti?</p>",
            "hint": "Ichki qoidadagi foiz bor. Uning hisoblanish asosini ota elementda izlang.",
            "html": "<div class=\"workshop\">\n  <div class=\"gauge\" data-frame>\n    <div class=\"meter-fill\" data-piece>Quvvat</div>\n  </div>\n</div>",
            "css": ".gauge {\n  height: auto;\n}\n\n.meter-fill {\n  height: 60%;\n}\n",
            "checks": [
              [
                ".gauge",
                "rect-height",
                "200"
              ],
              [
                ".meter-fill",
                "height-at",
                ".gauge",
                "160:96,250:150"
              ]
            ]
          },
          {
            "id": "clipped-story",
            "title": "Kesilgan hikoyani tiklang",
            "kind": "debug",
            "learn": "<p>Height va overflow: hidden birga ishlatilsa, davom etayotgan matn yashirinib qolishi mumkin. Maqola uchun tabiiy oqim ko‘pincha qulayroq.</p>",
            "example": ".summary {\n  min-height: 32px;\n}",
            "task": "<p>Hikoya qisqa bo‘lsa kamida 48px joy olsin. Uzun hikoya to‘liq ko‘rinsin va o‘quvchi quti ichida aylantirishga majbur bo‘lmasin.</p>",
            "hint": "Pastki satrlarni yashirish muammoni hal qilmaydi. Quti o‘zi o‘sa oladimi?",
            "html": "<div class=\"workshop\">\n  <article class=\"story\" data-piece>\n    Yo‘lda shabada esardi.<br>Bolalar daraxtlar orasidan yurishdi.<br>Oldinda\n    kutubxona ko‘rindi.\n  </article>\n</div>",
            "css": ".story {\n  height: 48px;\n  overflow: hidden;\n}\n",
            "checks": [
              [
                ".story",
                "grow",
                "48"
              ]
            ]
          },
          {
            "id": "screen-panel",
            "title": "Ekranga mos o‘qish paneli",
            "kind": "practice",
            "learn": "<p>Bir vh brauzer ko‘rish sohasi balandligining yuzdan bir qismidir. Panel ekran bilan o‘zgarishi mumkin, ammo uzun matn uchun qulay yuqori chegara ham kerak.</p>",
            "example": ".reader {\n  max-height: 50vh;\n  overflow-y: auto;\n}",
            "task": "<p>Uzun ro‘yxat paneli ekran balandligining 30% idan ham, 240px dan ham oshmasin. Qisqa ro‘yxat ixcham bo‘lsin, uzun ro‘yxat aylantirilsin.</p>",
            "hint": "Ikki yuqori chegaraning kichigini tanlaydigan CSS funksiyasini eslang.",
            "html": "<div class=\"workshop\">\n  <section class=\"reader\" data-piece>\n    Ertalabki mashqlar<br>Jamoaviy mashg‘ulot<br>Mustaqil ish<br>Guruh\n    hisoboti<br>Natijalar<br>Fikr almashish<br>Yakun\n  </section>\n</div>",
            "css": "/* CSS kodingizni shu yerga yozing. */\n",
            "checks": [
              [
                ".reader",
                "scroll-cap",
                "viewport"
              ]
            ]
          },
          {
            "id": "quiz-application",
            "title": "Kontent o‘zgarganda — test",
            "questions": [
              {
                "q": "Uzun matnli panelga max-height berildi. Ichida aylantirish uchun nima kerak?",
                "options": [
                  "height: none",
                  "display: inline",
                  "overflow-y: auto",
                  "color: auto"
                ],
                "answer": 2,
                "why": "Matn sig‘maganda foydalanuvchi pastga aylantira oladi."
              },
              {
                "q": "Oyna balandligi 800px bo‘lsa 30vh qancha?",
                "options": [
                  "30px",
                  "80px",
                  "270px",
                  "240px"
                ],
                "answer": 3,
                "why": "Bir vh oyna balandligining yuzdan biriga teng."
              },
              {
                "q": "Qisqa izoh tagida bo‘sh joy qolmoqda. Qaysi xossa sabab bo‘lishi mumkin?",
                "options": [
                  "Katta qat’iy height",
                  "Matn rangi",
                  "Outline rangi",
                  "Ota qutining max-width qiymati"
                ],
                "answer": 0,
                "why": "Qat’iy balandlik matn qisqarganda o‘zgarmaydi."
              },
              {
                "q": "Maqola qisqa bo‘lsa ixcham, uzun bo‘lsa 200px gacha o‘ssin. Qaysi cheklov mos?",
                "options": [
                  "width: 200px",
                  "max-height: 200px",
                  "min-height: 200px",
                  "height: 200px"
                ],
                "answer": 1,
                "why": "Maksimal balandlik faqat yuqori chegara qo‘yadi."
              },
              {
                "q": "Kontent yo‘qolib qolishini qaysi sinov aniqlaydi?",
                "options": [
                  "Faqat bo‘sh qutini o‘lchash",
                  "Bir so‘z yozish",
                  "Matnni uzaytirib oxiriga yetish mumkinligini tekshirish",
                  "Fon rangini solishtirish"
                ],
                "answer": 2,
                "why": "Uzun matn o‘sish va aylantirishdagi xatolarni ochib beradi."
              }
            ]
          }
        ]
      }
    ]
  },
  {
    "id": "padding",
    "title": "Ichki bo‘shliq",
    "blurb": "Matn bilan chegara orasidagi joyni sozlang. Ichki va tashqi bo‘shliqni rangli yuzalarda solishtiring.",
    "thumb": "<b style=\"color:#be123c;font:700 26px monospace\">▣</b>",
    "sections": [
      {
        "id": "foundations",
        "title": "Qisqa yozuv tartibi",
        "blurb": "Qisqa yozuv tartibi bo‘yicha amaliy mashqlar.",
        "steps": [
          {
            "id": "card-space",
            "title": "Matnga nafas beramiz",
            "kind": "practice",
            "learn": "<p>Ichki bo‘shliq kontent bilan chegara orasida joylashadi. Elementning fon rangi bu joyga ham yoyiladi.</p>",
            "example": ".note {\n  padding: 6px;\n}",
            "task": "<p>Kitob kartasiga to‘rt tomondan 16px ichki bo‘shliq bering. Bitta qiymatli padding qisqa yozuvini ishlating.</p>",
            "hint": "To‘rt tomon bir xil bo‘lganda qiymatni takrorlash shartmi?",
            "html": "<div class=\"workshop\">\n  <article class=\"book\" data-piece>Adabiyot to‘plami</article>\n</div>",
            "css": "/* CSS kodingizni shu yerga yozing. */\n",
            "checks": [
              [
                ".book",
                "padding",
                "16px"
              ],
              [
                ".book",
                "format",
                "padding",
                "one"
              ]
            ]
          },
          {
            "id": "left-indent",
            "title": "Belgiga joy oching",
            "kind": "practice",
            "learn": "<p>Padding-left faqat chap tomondagi ichki bo‘shliqni boshqaradi. Boshqa tomonlarga alohida qiymat berish mumkin.</p>",
            "example": ".note {\n  padding-top: 12px;\n}",
            "task": "<p>Eslatmaning chap ichki bo‘shlig‘i 28px, qolgan uch tomoni 8px bo‘lsin.</p>",
            "hint": "Umumiy qiymat berilgandan keyin bitta tomon uchun yozilgan deklaratsiya uni almashtirishi mumkin.",
            "html": "<div class=\"workshop\">\n  <aside class=\"note\" data-piece>Eslatma: daftar olib keling.</aside>\n</div>",
            "css": ".note {\n  padding: 8px;\n}\n",
            "checks": [
              [
                ".note",
                "padding",
                "8px 8px 8px 28px"
              ]
            ]
          },
          {
            "id": "button-inset",
            "title": "Qulay tugma",
            "kind": "practice",
            "learn": "<p>Ikki qiymatli padding yozuvida avval yuqori va pastki, so‘ng chap va o‘ng tomonlar belgilanadi.</p>",
            "example": ".chip {\n  padding: 4px 10px;\n}",
            "task": "<p>Buyurtma tugmasiga tik yo‘nalishda 10px, yotiq yo‘nalishda 22px ichki bo‘shliq bering. Ikki qiymatli qisqa yozuvdan foydalaning.</p>",
            "hint": "Tugmani balandroq qilish uchun qaysi juft tomonlarni o‘zgartirish kerak?",
            "html": "<div class=\"workshop\"><button class=\"order\">Buyurtma berish</button></div>",
            "css": "/* CSS kodingizni shu yerga yozing. */\n",
            "checks": [
              [
                ".order",
                "padding",
                "10px 22px"
              ],
              [
                ".order",
                "format",
                "padding",
                "two"
              ]
            ]
          },
          {
            "id": "three-values",
            "title": "Sarlavha ostiga joy",
            "kind": "practice",
            "learn": "<p>Uch qiymatli yozuv yuqori, ikki yon va pastki tomonlarni ketma-ket belgilaydi. Chap va o‘ng bir qiymatni bo‘lishadi.</p>",
            "example": "header {\n  padding: 8px 12px 20px;\n}",
            "task": "<p>Sarlavha panelining yuqorisida 6px, yonlarida 18px, pastida 24px ichki bo‘shliq bo‘lsin. Uch qiymatli padding yozing.</p>",
            "hint": "Pastki bo‘shliq yon tomonlarnikidan kattaroq bo‘lishi kerak.",
            "html": "<div class=\"workshop\">\n  <header class=\"intro\" data-piece>Hafta rejasi</header>\n</div>",
            "css": "/* CSS kodingizni shu yerga yozing. */\n",
            "checks": [
              [
                ".intro",
                "padding",
                "6px 18px 24px"
              ],
              [
                ".intro",
                "format",
                "padding",
                "three"
              ]
            ]
          },
          {
            "id": "four-values",
            "title": "To‘rt tomonli yorliq",
            "kind": "practice",
            "learn": "<p>To‘rtta qiymat yuqoridan boshlanib, soat strelkasi bo‘ylab o‘qiladi. Chap tomon oxirida keladi.</p>",
            "example": "aside {\n  padding: 2px 4px 6px 8px;\n}",
            "task": "<p>Yorliqning yuqori, o‘ng, pastki va chap ichki bo‘shliqlarini mos ravishda 4px, 12px, 16px va 20px qiling. To‘rt qiymatli qisqa yozuv ishlating.</p>",
            "hint": "Qog‘oz chetiga to‘rtta sonni o‘z joyiga yozib chiqing.",
            "html": "<div class=\"workshop\"><div class=\"label\" data-piece>Chiqish eshigi</div></div>",
            "css": "/* CSS kodingizni shu yerga yozing. */\n",
            "checks": [
              [
                ".label",
                "padding",
                "4px 12px 16px 20px"
              ],
              [
                ".label",
                "format",
                "padding",
                "four"
              ]
            ]
          },
          {
            "id": "quiz-foundations",
            "title": "Qisqa yozuv tartibi — test",
            "questions": [
              {
                "q": "Tugma yozuvi chegaraga juda yaqin. Nimani oshirasiz?",
                "options": [
                  "width qiymatini nolga tushiraman",
                  "padding",
                  "margin",
                  "outline-offset"
                ],
                "answer": 1,
                "why": "Padding matn bilan chegara orasida joy ochadi."
              },
              {
                "q": "Padding: 8px 20px bo‘lsa chap tomon qancha?",
                "options": [
                  "28px",
                  "12px",
                  "20px",
                  "8px"
                ],
                "answer": 2,
                "why": "Ikkinchi qiymat ikki yon tomonga tegishli."
              },
              {
                "q": "Faqat yuqoridagi ichki bo‘shliq qaysi xossa bilan beriladi?",
                "options": [
                  "margin-top",
                  "padding-left",
                  "top",
                  "padding-top"
                ],
                "answer": 3,
                "why": "Padding-top quti ichining yuqori tomoniga tegishli."
              },
              {
                "q": "Padding: 4px 8px 12px yozuvida pastki tomon qancha?",
                "options": [
                  "12px",
                  "8px",
                  "4px",
                  "24px"
                ],
                "answer": 0,
                "why": "Uchinchi qiymat pastki tomonni belgilaydi."
              },
              {
                "q": "To‘rtta qiymat qaysi tartibda qo‘llanadi?",
                "options": [
                  "Yuqori, past, chap, o‘ng",
                  "Yuqori, o‘ng, past, chap",
                  "Chap, yuqori, o‘ng, past",
                  "O‘ng, chap, yuqori, past"
                ],
                "answer": 1,
                "why": "Tartib tepadan boshlanib soat mili bo‘ylab ketadi."
              }
            ]
          }
        ]
      },
      {
        "id": "application",
        "title": "Ichki bo‘shliq va o‘lcham",
        "blurb": "Ichki bo‘shliq va o‘lcham bo‘yicha amaliy mashqlar.",
        "steps": [
          {
            "id": "field",
            "title": "Kiritish maydonini kengaytiring",
            "kind": "practice",
            "learn": "<p>Input ichidagi matn maydon chetiga tegib turmasligi kerak. Margin maydonning tashqarisini suradi, matnning ichki joyini esa padding belgilaydi.</p>",
            "example": ".search {\n  padding: 6px 14px;\n}",
            "task": "<p>Ism maydonida qiymatning yuqori va pastida 8px, chap va o‘ngida 12px ichki bo‘shliq qoldiring.</p>",
            "hint": "Maydonni bosib yozib ko‘ring. Matn qayerdan boshlanayotganiga qarang.",
            "html": "<div class=\"workshop\">\n  <label>Ism <input class=\"name\" value=\"Aziza\"></label>\n</div>",
            "css": "/* CSS kodingizni shu yerga yozing. */\n",
            "checks": [
              [
                ".name",
                "padding",
                "8px 12px"
              ]
            ]
          },
          {
            "id": "relative-inset",
            "title": "Kenglikka bog‘liq bo‘shliq",
            "kind": "practice",
            "learn": "<p>Bu sahifada matn yotiq yo‘nalishda yoziladi. Foizli padding, hatto yuqori va pastki tomonlarda ham, ota qutining ichki kengligiga nisbatan hisoblanadi.</p>",
            "example": ".poster {\n  padding-top: 8%;\n}",
            "task": "<p>Afisha ichki bo‘shlig‘i hamma tomonda ota element kengligining 5% iga teng bo‘lsin. Ota element torayganda ham tekshiring.</p>",
            "hint": "200px kenglikda besh foiz nechta piksel bo‘ladi? 400px kenglikda-chi?",
            "html": "<div class=\"workshop\">\n  <section class=\"wall\" data-frame>\n    <p class=\"poster\" data-piece>Ijodiy uchrashuv</p>\n  </section>\n</div>",
            "css": ".poster {\n  margin: 0;\n}\n",
            "checks": [
              [
                ".poster",
                "padding-at",
                ".wall",
                "200:10,400:20"
              ]
            ]
          },
          {
            "id": "negative-inset",
            "title": "Manfiy ichki bo‘shliqni tuzating",
            "kind": "debug",
            "learn": "<p>Margin manfiy bo‘lishi mumkin, padding esa manfiy qiymat qabul qilmaydi. Yaroqsiz deklaratsiya qo‘llanmaydi.</p>",
            "example": ".tag {\n  padding-right: 6px;\n}",
            "task": "<p>Belgida chap ichki bo‘shliq 12px, qolganlari nol bo‘lsin. Yaroqsiz qiymatni tuzating.</p>",
            "hint": "Qiymatning moduliga va uning oldidagi ishoraga alohida qarang.",
            "html": "<div class=\"workshop\"><span class=\"badge\" data-piece>Mehmon</span></div>",
            "css": ".badge {\n  padding-left: -12px;\n}\n",
            "checks": [
              [
                ".badge",
                "padding",
                "0px 0px 0px 12px"
              ]
            ]
          },
          {
            "id": "wrong-space",
            "title": "Joy qutining qaysi tomonida?",
            "kind": "debug",
            "learn": "<p>Fon chegaradan ichkarida ko‘rinadi. Qutini uzoqlashtirish va matnni chegaradan uzoqlashtirish ikki xil vazifa.</p>",
            "example": "aside {\n  margin: 0;\n  padding: 8px;\n}",
            "task": "<p>Xabardagi 18px bo‘shliq tashqarida qolib ketgan. Uni to‘rt tomondan ichkariga o‘tkazing, tashqi bo‘shliqni nol qiling.</p>",
            "hint": "Sariq fon bo‘shliqni ham qoplashi kerak.",
            "html": "<div class=\"workshop\">\n  <div data-frame><div class=\"message\" data-piece>Parol yangilandi.</div></div>\n</div>",
            "css": ".message {\n  margin: 18px;\n  padding: 0;\n}\n",
            "checks": [
              [
                ".message",
                "padding",
                "18px"
              ],
              [
                ".message",
                "margin",
                "0px"
              ]
            ]
          },
          {
            "id": "product-spacing",
            "title": "Mahsulot kartasini yig‘ing",
            "kind": "practice",
            "learn": "<p>Karta atrofidagi ichki joy bilan tugma matni atrofidagi joyning vazifasi boshqa. Sarlavha, tavsif va narxni bir-biridan ajratish ham o‘qishni yengillashtiradi.</p>",
            "example": ".buy {\n  padding: 6px 12px;\n}",
            "task": "<p>Kartada 20px ichki bo‘shliq bo‘lsin. Sarlavha va tavsif ostiga 8px, narx ostiga 12px ichki bo‘shliq bering. Tugma ichida tik 8px va yotiq 16px joy qoldiring.</p>",
            "hint": "Avval tashqi kartani, keyin uning ichidagi har bir qatorni tekshiring.",
            "html": "<div class=\"workshop\">\n  <article class=\"product\" data-piece>\n    <h3>Chiroq</h3>\n    <p>Stol uchun ixcham chiroq</p>\n    <div class=\"price\">65 000 so‘m</div>\n    <button>Sotib olish</button>\n  </article>\n</div>",
            "css": ".product h3,\n.product p {\n  margin: 0;\n}\n",
            "checks": [
              [
                ".product",
                "padding",
                "20px"
              ],
              [
                ".product h3, .product p",
                "padding-bottom",
                "8px"
              ],
              [
                ".price",
                "padding-bottom",
                "12px"
              ],
              [
                "button",
                "padding",
                "8px 16px"
              ]
            ]
          },
          {
            "id": "quiz-application",
            "title": "Ichki bo‘shliq va o‘lcham — test",
            "questions": [
              {
                "q": "Padding: -6px yozilsa nima bo‘ladi?",
                "options": [
                  "Ichki bo‘shliq 6px ga qisqaradi",
                  "Margin 6px bo‘ladi",
                  "Quti qisqarishi shart",
                  "Deklaratsiya yaroqsiz bo‘ladi"
                ],
                "answer": 3,
                "why": "Padding manfiy qiymatni qabul qilmaydi."
              },
              {
                "q": "Odatdagi yotiq yozuvda ota kengligi 300px. Padding-top: 10% qancha?",
                "options": [
                  "30px",
                  "10px",
                  "Ota balandligining yarmi",
                  "3px"
                ],
                "answer": 0,
                "why": "Tik tomondagi foizli padding ham ota kengligiga bog‘liq."
              },
              {
                "q": "Content-box kengligi 80px, padding: 5px 10px. Chegarasiz tashqi kenglik qancha?",
                "options": [
                  "80px",
                  "100px",
                  "90px",
                  "110px"
                ],
                "answer": 1,
                "why": "Kenglikka ikki yonda 10px dan qo‘shiladi."
              },
              {
                "q": "Qo‘shni kartalar orasidagi tashqi masofa kerak. Qaysi xossa mos?",
                "options": [
                  "color",
                  "outline-style",
                  "margin",
                  "padding-top"
                ],
                "answer": 2,
                "why": "Margin chegara tashqarisida joy ajratadi."
              },
              {
                "q": "Padding-left: 20px dan keyin padding: 4px yozildi. Chapda nima qoladi?",
                "options": [
                  "20px",
                  "24px",
                  "16px",
                  "4px"
                ],
                "answer": 3,
                "why": "Keyingi qisqa yozuv to‘rtta tomonni ham belgilaydi."
              }
            ]
          }
        ]
      }
    ]
  },
  {
    "id": "outline-topic",
    "title": "Tashqi kontur",
    "blurb": "Tanlov va klaviatura fokusi uchun tashqi kontur chizing. Kontur yonidagi elementlarni siljitmasligini o‘lchang.",
    "thumb": "<b style=\"color:#3730a3;font:700 26px monospace\">◎</b>",
    "sections": [
      {
        "id": "foundations",
        "title": "Chiziq va masofa",
        "blurb": "Chiziq va masofa bo‘yicha amaliy mashqlar.",
        "steps": [
          {
            "id": "selected",
            "title": "Tanlangan javob varaqasi",
            "kind": "practice",
            "learn": "<p>Tashqi kontur element chegarasidan tashqarida chiziladi. U quti o‘lchamiga qo‘shilmaydi.</p>",
            "example": ".note {\n  outline: 1px dotted gray;\n}",
            "task": "<p>Tanlangan varaqaga 2px yaxlit teal tashqi kontur bering. Uning kengligi 180px bo‘lib qolsin.</p>",
            "hint": "Chegara bilan kontur bir xil ko‘rinsa ham, joy band qilishida farq bor.",
            "html": "<div class=\"workshop\">\n  <div class=\"sheet\" data-piece>2-variant tanlandi</div>\n</div>",
            "css": ".sheet {\n  width: 180px;\n}\n",
            "checks": [
              [
                ".sheet",
                "outline",
                "2px solid teal"
              ],
              [
                ".sheet",
                "rect-width",
                "180"
              ]
            ]
          },
          {
            "id": "thickness",
            "title": "Kontur qalinligini o‘zgartiring",
            "kind": "practice",
            "learn": "<p>Kontur qalinligi, rangi va uslubini alohida o‘zgartirish mumkin. Qalinroq kontur matn joyini qisqartirmaydi.</p>",
            "example": ".active {\n  outline-width: 3px;\n}",
            "task": "<p>Tanlov atrofidagi navy rangli uzuq chiziqni 5px qalinlikka keltiring. Rang va uslub saqlansin.</p>",
            "hint": "Tayyor konturda aynan qaysi qismni almashtirish kerak?",
            "html": "<div class=\"workshop\"><p class=\"choice\" data-piece>Jamoa B</p></div>",
            "css": ".choice {\n  outline: 1px dashed navy;\n}\n",
            "checks": [
              [
                ".choice",
                "outline",
                "5px dashed navy"
              ]
            ]
          },
          {
            "id": "pattern",
            "title": "Rang va uslub bilan ajrating",
            "kind": "practice",
            "learn": "<p>Nuqtali va uzuq chiziqlar bir xil qalinlikda ham turlicha ko‘rinadi. Tanlovni faqat rangga bog‘lab qo‘ymang.</p>",
            "example": ".sample {\n  outline-style: double;\n}",
            "task": "<p>Xaritadagi bekat konturini 3px qalinlikdagi purple rangli nuqtali chiziqqa aylantiring.</p>",
            "hint": "Avval chiziq ko‘rinishini, keyin rangini tekshiring.",
            "html": "<div class=\"workshop\"><div class=\"stop\" data-piece>Markaziy bekat</div></div>",
            "css": ".stop {\n  outline: 3px solid gray;\n}\n",
            "checks": [
              [
                ".stop",
                "outline",
                "3px dotted purple"
              ]
            ]
          },
          {
            "id": "shorthand",
            "title": "Kontur uchun bitta deklaratsiya",
            "kind": "practice",
            "learn": "<p>Outline qisqa yozuvi qalinlik, uslub va rangni jamlaydi. Outline-offset esa undan alohida yoziladi.</p>",
            "example": ".tag {\n  outline: 2px dotted green;\n}",
            "task": "<p>Talaba kartasiga bitta outline deklaratsiyasi bilan 4px yaxlit maroon kontur bering.</p>",
            "hint": "Uch qiymatni bitta xossaga yig‘ing. Ularni vergul bilan ajratish kerakmi?",
            "html": "<div class=\"workshop\">\n  <article class=\"student\" data-piece>Bahrom · 9-sinf</article>\n</div>",
            "css": "/* CSS kodingizni shu yerga yozing. */\n",
            "checks": [
              [
                ".student",
                "outline",
                "4px solid maroon"
              ],
              [
                ".student",
                "format",
                "outline",
                "shorthand"
              ]
            ]
          },
          {
            "id": "quiz-foundations",
            "title": "Chiziq va masofa — test",
            "questions": [
              {
                "q": "Kartani ajratib, qo‘shnisini siljitmaslik uchun nima chizasiz?",
                "options": [
                  "Katta margin",
                  "Qalin content-box chegarasi",
                  "outline",
                  "Qo‘shimcha padding"
                ],
                "answer": 2,
                "why": "Tashqi kontur joylashuv o‘lchamiga qo‘shilmaydi."
              },
              {
                "q": "Outline rangi va kengligi berilgan, lekin chiziq yo‘q. Nimani tekshirasiz?",
                "options": [
                  "width",
                  "margin-left",
                  "border-style",
                  "outline-style"
                ],
                "answer": 3,
                "why": "None uslubida kontur chizilmaydi."
              },
              {
                "q": "Tashqi kontur bilan chegara orasida joy ochadigan xossa qaysi?",
                "options": [
                  "outline-offset",
                  "outline-color",
                  "padding-right",
                  "border-radius"
                ],
                "answer": 0,
                "why": "Musbat siljish konturni chegaradan uzoqlashtiradi."
              },
              {
                "q": "Outline: 3px dashed navy qanday ko‘rinadi?",
                "options": [
                  "Ichki bo‘shliq",
                  "To‘q ko‘k uzuq chiziqli kontur",
                  "Yaxlit qora chegara",
                  "Ko‘k fon"
                ],
                "answer": 1,
                "why": "Dashed chiziq bo‘laklarini, navy esa rangni bildiradi."
              },
              {
                "q": "Qaysi o‘zgarish faqat kontur rangini almashtiradi?",
                "options": [
                  "border-color",
                  "background-color",
                  "outline-color",
                  "outline-width"
                ],
                "answer": 2,
                "why": "Outline-color tashqi chiziqning rangiga ta’sir qiladi."
              }
            ]
          }
        ]
      },
      {
        "id": "application",
        "title": "Tanlov va fokus",
        "blurb": "Tanlov va fokus bo‘yicha amaliy mashqlar.",
        "steps": [
          {
            "id": "gap",
            "title": "Kontur bilan karta orasida havo",
            "kind": "practice",
            "learn": "<p>Outline-offset kontur va element orasini ochadi. Oraliqning o‘zi qutining kengligini o‘zgartirmaydi.</p>",
            "example": ".tile {\n  outline-offset: 2px;\n}",
            "task": "<p>Ko‘rgazma kartasining 3px yaxlit teal konturi bilan karta orasida 6px masofa qoldiring.</p>",
            "hint": "Tashqi bo‘shliq butun kartani siljitadi. Bu yerda esa faqat chiziqni uzoqlashtirish kerak.",
            "html": "<div class=\"workshop\"><div class=\"exhibit\" data-piece>1-eksponat</div></div>",
            "css": ".exhibit {\n  outline: 3px solid teal;\n  margin: 12px;\n}\n",
            "checks": [
              [
                ".exhibit",
                "outline",
                "3px solid teal"
              ],
              [
                ".exhibit",
                "outline-offset",
                "6px"
              ]
            ]
          },
          {
            "id": "missing-style",
            "title": "Ko‘rinmas kontur",
            "kind": "debug",
            "learn": "<p>Faqat rang va qalinlikning o‘zi yetmaydi. Kontur uslubi none bo‘lsa, chiziq chizilmaydi.</p>",
            "example": ".note {\n  outline-style: dashed;\n}",
            "task": "<p>Ajratilgan satr atrofida 4px yaxlit navy tashqi kontur paydo bo‘lsin. Berilgan qoidaga yetishmayotgan qismni toping.</p>",
            "hint": "Qalinlik va rang allaqachon berilgan. Brauzer qanday chiziq chizishni biladimi?",
            "html": "<div class=\"workshop\"><p class=\"selected\" data-piece>Guruh sardori</p></div>",
            "css": ".selected {\n  outline-width: 4px;\n  outline-color: navy;\n  outline-style: none;\n}\n",
            "checks": [
              [
                ".selected",
                "outline",
                "4px solid navy"
              ]
            ]
          },
          {
            "id": "steady-size",
            "title": "Siljigan kartani tuzating",
            "kind": "debug",
            "learn": "<p>Chegara content-box qutisini kattalashtiradi. Tashqi kontur bilan ajratilgan karta esa qo‘shnisi bilan bir xil joy egallashi mumkin.</p>",
            "example": ".marked {\n  outline: 2px dashed brown;\n}",
            "task": "<p>Tanlangan kartadagi chegarani olib tashlab, o‘rniga 4px yaxlit teal tashqi kontur chizing. Ikkala kartaning tashqi kengligi 140px bo‘lsin.</p>",
            "hint": "Ko‘rinishi o‘xshash chiziqning qaysi biri quti hisobiga kirishini tekshiring.",
            "html": "<div class=\"workshop\">\n  <div class=\"tile chosen\" data-piece>Tanlangan</div>\n  <div class=\"tile\" data-piece>Keyingi mavzu</div>\n</div>",
            "css": ".tile {\n  width: 140px;\n  margin: 10px;\n}\n\n.chosen {\n  border: 4px solid teal;\n}\n",
            "checks": [
              [
                ".chosen",
                "outline",
                "4px solid teal"
              ],
              [
                ".chosen",
                "border-width",
                "0px"
              ],
              [
                ".tile",
                "rect-width",
                "140"
              ]
            ]
          },
          {
            "id": "keyboard-ring",
            "title": "Klaviaturada ko‘rinadigan fokus",
            "kind": "practice",
            "learn": "<p>Tab tugmasi bilan forma bo‘ylab yuring. :focus-visible ayni elementda klaviatura fokusi borligini ko‘rsatishga yordam beradi.</p>",
            "example": "a:focus-visible {\n  outline: 2px dashed purple;\n}",
            "task": "<p>Maydon va tugmaga klaviaturada o‘tilganda 3px yaxlit navy tashqi kontur va 3px oraliq ko‘rinsin. Fokus boshqa elementga o‘tganda avvalgi kontur yo‘qolsin. Quti o‘lchami o‘zgarmasin.</p>",
            "hint": "Avval maydonga, keyin tugmaga Tab bilan o‘ting. Ikkalasiga umumiy qoida yoza olasizmi?",
            "html": "<div class=\"workshop\">\n  <label>Ism <input class=\"field\"></label>\n  <button class=\"send\">Yuborish</button>\n</div>",
            "css": ".field,\n.send {\n  margin: 6px;\n}\n",
            "checks": [
              [
                ".field, .send",
                "focus-ring"
              ]
            ]
          },
          {
            "id": "quiz-application",
            "title": "Tanlov va fokus — test",
            "questions": [
              {
                "q": "Tab bilan tugmaga o‘tganda qaysi holat foydali?",
                "options": [
                  ":focus-visible",
                  ":first-child",
                  ":empty",
                  ":visited"
                ],
                "answer": 0,
                "why": "Klaviatura fokusi ayni qaysi elementda ekanini ko‘rsatish kerak."
              },
              {
                "q": "Fokus konturini o‘chirganingizda nima zarur?",
                "options": [
                  "Sahifani yangilash",
                  "O‘rniga ko‘rinadigan fokus belgisi berish",
                  "Matnni yashirish",
                  "Tugmani kattalashtirmaslik"
                ],
                "answer": 1,
                "why": "Klaviaturadan foydalanuvchi faol elementni ajrata olishi kerak."
              },
              {
                "q": "180px qutiga 4px tashqi kontur qo‘shildi. Joylashuv kengligi qancha?",
                "options": [
                  "184px",
                  "172px",
                  "180px",
                  "188px"
                ],
                "answer": 2,
                "why": "Kontur quti o‘lchamiga kirmaydi."
              },
              {
                "q": "Faqat chap tomonga chiziq kerak. Qaysi xossa mos?",
                "options": [
                  "outline-left",
                  "outline-gap",
                  "padding-line",
                  "border-left"
                ],
                "answer": 3,
                "why": "Chegarani tomonlar bo‘yicha berish mumkin."
              },
              {
                "q": "Fokus belgisi ishlashini qanday tekshirasiz?",
                "options": [
                  "Tab bilan ketma-ket ikki elementga o‘taman",
                  "Faqat sahifani ochaman",
                  "Ekranni kattalashtiraman",
                  "Matnni belgilayman"
                ],
                "answer": 0,
                "why": "Kontur faol element bilan birga ko‘chishi kerak."
              }
            ]
          }
        ]
      }
    ]
  },
  {
    "id": "box-model",
    "title": "Quti modeli",
    "blurb": "Kontent, ichki bo‘shliq, chegara va tashqi bo‘shliqni o‘lchang. Yakunda mahsulot kartasini tor va keng joyga moslang.",
    "thumb": "<b style=\"color:#115e59;font:700 26px monospace\">▤</b>",
    "sections": [
      {
        "id": "foundations",
        "title": "Qutini hisoblash",
        "blurb": "Qutini hisoblash bo‘yicha amaliy mashqlar.",
        "steps": [
          {
            "id": "layers",
            "title": "Qutining to‘rt sohasi",
            "kind": "practice",
            "learn": "<p>Kontentni ichki bo‘shliq o‘raydi, undan keyin chegara keladi. Tashqi bo‘shliq chegaradan tashqarida qoladi.</p>",
            "example": ".sample {\n  padding: 6px;\n  margin: 10px;\n  border: 1px solid gray;\n}",
            "task": "<p>Yorliq kontenti kengligini 100px qiling. 12px ichki bo‘shliq, 2px yaxlit navy chegara va 8px tashqi bo‘shliq bering.</p>",
            "hint": "Rangli yuzaning qaysi qismi margin ichida ko‘rinadi? Modeldagi qiymatlarni o‘zgartirib ko‘ring.",
            "html": "<div class=\"workshop\">\n  <div data-frame><div class=\"label\" data-piece>Kontent</div></div>\n</div>",
            "css": "/* CSS kodingizni shu yerga yozing. */\n",
            "checks": [
              [
                ".label",
                "width",
                "100px"
              ],
              [
                ".label",
                "box-sizing",
                "content-box"
              ],
              [
                ".label",
                "padding",
                "12px"
              ],
              [
                ".label",
                "border",
                "2px solid navy"
              ],
              [
                ".label",
                "margin",
                "8px"
              ],
              [
                ".label",
                "box-width",
                "100"
              ]
            ]
          },
          {
            "id": "content-width",
            "title": "Rasm izohini o‘lchang",
            "kind": "practice",
            "learn": "<p>Content-box rejimida CSS kengligi faqat kontentga tegishli. Chap va o‘ng ichki bo‘shliq hamda chegaralar keyin qo‘shiladi.</p>",
            "example": "figure {\n  width: 120px;\n  padding: 5px;\n  border: 1px solid;\n}",
            "task": "<p>Izohning kontent kengligi 180px, har tomondagi ichki bo‘shlig‘i 10px va chegarasi 2px yaxlit teal bo‘lsin. Odatdagi hisobda chegara bilan kengligi 204px chiqadi.</p>",
            "hint": "Jami kenglikka yuqori va pastki bo‘shliqlar qo‘shiladimi?",
            "html": "<div class=\"workshop\"><div class=\"caption\" data-piece>Chinor bargi</div></div>",
            "css": "/* CSS kodingizni shu yerga yozing. */\n",
            "checks": [
              [
                ".caption",
                "box-sizing",
                "content-box"
              ],
              [
                ".caption",
                "width",
                "180px"
              ],
              [
                ".caption",
                "padding",
                "10px"
              ],
              [
                ".caption",
                "border",
                "2px solid teal"
              ],
              [
                ".caption",
                "box-width",
                "180"
              ]
            ]
          },
          {
            "id": "target-width",
            "title": "Yetishmayotgan kenglikni hisoblang",
            "kind": "practice",
            "learn": "<p>Jami kenglik ma’lum bo‘lsa, kontent kengligini teskari hisob bilan topish mumkin.</p>",
            "example": ".tile {\n  width: 80px;\n  padding: 5px;\n} /* Jami: 90px */",
            "task": "<p>Content-box rejimini saqlang. Har tomonda 12px ichki bo‘shliq va 2px yaxlit navy chegara bilan umumiy kenglik odatdagi hisobda 240px bo‘lsin. Kontent kengligini hisoblang.</p>",
            "hint": "240 dan ikkita yon bo‘shliq va ikkita yon chegara qalinligini ayiring.",
            "html": "<div class=\"workshop\"><div class=\"pass\" data-piece>Muzey chiptasi</div></div>",
            "css": ".pass {\n  padding: 12px;\n  border: 2px solid navy;\n}\n",
            "checks": [
              [
                ".pass",
                "width",
                "212px"
              ],
              [
                ".pass",
                "box-sizing",
                "content-box"
              ],
              [
                ".pass",
                "padding",
                "12px"
              ],
              [
                ".pass",
                "border",
                "2px solid navy"
              ],
              [
                ".pass",
                "box-width",
                "212"
              ]
            ]
          },
          {
            "id": "target-height",
            "title": "Tik o‘lchamni hisoblang",
            "kind": "practice",
            "learn": "<p>Umumiy balandlik uchun yuqori va pastki tomonlar hisoblanadi. Tashqi bo‘shliq chegara ichidagi balandlikka kirmaydi.</p>",
            "example": ".row {\n  height: 30px;\n  padding: 4px 0;\n} /* Jami: 38px */",
            "task": "<p>Panel odatdagi hisobda 100px baland bo‘lsin. Har tomonda 8px ichki bo‘shliq va 2px yaxlit teal chegara bor. Content-box rejimida kontent balandligini toping.</p>",
            "hint": "Yotiq o‘lchamlar o‘rniga yuqori va pastki qatlamlarni qo‘shing.",
            "html": "<div class=\"workshop\"><div class=\"panel\" data-piece>Ovoz balandligi</div></div>",
            "css": ".panel {\n  padding: 8px;\n  border: 2px solid teal;\n}\n",
            "checks": [
              [
                ".panel",
                "height",
                "80px"
              ],
              [
                ".panel",
                "box-sizing",
                "content-box"
              ],
              [
                ".panel",
                "padding",
                "8px"
              ],
              [
                ".panel",
                "border",
                "2px solid teal"
              ],
              [
                ".panel",
                "box-height",
                "80"
              ]
            ]
          },
          {
            "id": "equal-cards",
            "title": "Tashqarisi teng, ichi turlicha",
            "kind": "practice",
            "learn": "<p>Border-box bir xil tashqi o‘lcham ichida turlicha ichki bo‘shliq ishlatishga imkon beradi. Kontent uchun qolgan joy esa o‘zgaradi.</p>",
            "example": ".tile {\n  width: 150px;\n  box-sizing: border-box;\n}",
            "task": "<p>Ikki kartaning chegara bilan kengligi 200px, balandligi 80px bo‘lsin. Birinchisiga 8px, ikkinchisiga 16px ichki bo‘shliq bering.</p>",
            "hint": "Avval ikkala kartaga umumiy tashqi o‘lchamni bering. Keyin ichki farqni kiriting.",
            "html": "<div class=\"workshop\">\n  <div class=\"card compact\" data-piece>A tarif</div>\n  <div class=\"card roomy\" data-piece>B tarif</div>\n</div>",
            "css": ".card {\n  margin-bottom: 8px;\n}\n",
            "checks": [
              [
                ".card",
                "rect-width",
                "200"
              ],
              [
                ".card",
                "rect-height",
                "80"
              ],
              [
                ".compact",
                "padding",
                "8px"
              ],
              [
                ".roomy",
                "padding",
                "16px"
              ]
            ]
          },
          {
            "id": "quiz-foundations",
            "title": "Qutini hisoblash — test",
            "questions": [
              {
                "q": "Quti markazidan tashqariga qatlamlar qanday ketadi?",
                "options": [
                  "Kontent, margin, border, padding",
                  "Margin, kontent, border, padding",
                  "Border, padding, kontent, margin",
                  "Kontent, padding, border, margin"
                ],
                "answer": 3,
                "why": "Ichki bo‘shliq kontentni, chegara esa ichki bo‘shliqni o‘raydi."
              },
              {
                "q": "Content-box kengligi 160px, har yonda 10px padding va 2px border. Quti kengligi qancha?",
                "options": [
                  "184px",
                  "172px",
                  "160px",
                  "180px"
                ],
                "answer": 0,
                "why": "160 ga ikki marta 12 qo‘shiladi."
              },
              {
                "q": "Border-box kengligi 200px, ikki yonda 12px padding va 2px border. Kontent kengligi qancha?",
                "options": [
                  "228px",
                  "172px",
                  "200px",
                  "186px"
                ],
                "answer": 1,
                "why": "200 dan ikki marta 14 ayriladi."
              },
              {
                "q": "Margin qayerda joylashadi?",
                "options": [
                  "Padding bilan kontent orasida",
                  "Shriftning ichida",
                  "Chegara tashqarisida",
                  "Kontent ichida"
                ],
                "answer": 2,
                "why": "Margin elementni qo‘shnisidan uzoqlashtiradi."
              },
              {
                "q": "Bir xil border-box kengligida padding oshsa odatda nima qisqaradi?",
                "options": [
                  "Margin",
                  "Outline-offset",
                  "Ota quti kengligi",
                  "Kontent uchun joy"
                ],
                "answer": 3,
                "why": "Ichki bo‘shliq belgilangan kenglik ichidan olinadi."
              }
            ]
          }
        ]
      },
      {
        "id": "application",
        "title": "Joylashuvni tuzatish",
        "blurb": "Joylashuvni tuzatish bo‘yicha amaliy mashqlar.",
        "steps": [
          {
            "id": "sizing",
            "title": "Hisob usulini almashtiring",
            "kind": "practice",
            "learn": "<p>Border-box rejimida chegara va ichki bo‘shliq berilgan kenglik ichida joy oladi. Margin har ikki rejimda ham tashqarida qoladi.</p>",
            "example": ".tile {\n  box-sizing: border-box;\n  width: 240px;\n}",
            "task": "<p>Narx kartasining width qiymati 180px bo‘lib qolsin. 14px ichki bo‘shliq va 3px yaxlit navy chegara shu kenglik ichiga sig‘sin.</p>",
            "hint": "Hisob usulini almashtirish uchun ichki bo‘shliqni kamaytirish shart emas.",
            "html": "<div class=\"workshop\">\n  <article class=\"price\" data-piece>Oylik tarif</article>\n</div>",
            "css": ".price {\n  width: 180px;\n  padding: 14px;\n  border: 3px solid navy;\n}\n",
            "checks": [
              [
                ".price",
                "box-sizing",
                "border-box"
              ],
              [
                ".price",
                "rect-width",
                "180"
              ],
              [
                ".price",
                "padding",
                "14px"
              ],
              [
                ".price",
                "border",
                "3px solid navy"
              ]
            ]
          },
          {
            "id": "inside-out",
            "title": "Surat tagiga imzo",
            "kind": "practice",
            "learn": "<p>Karta bilan atrofidagi elementlar orasidagi masofa uning ichidagi matn bilan chegara orasidagi masofadan mustaqil.</p>",
            "example": "figure {\n  margin: 8px;\n  padding: 4px;\n}",
            "task": "<p>Imzo atrofiga 10px tashqi va 16px ichki bo‘shliq bering. Fon faqat ichki bo‘shliqni qoplasin.</p>",
            "hint": "Ota elementning foni ko‘rinib turadigan joy qaysi qatlam?",
            "html": "<div class=\"workshop\">\n  <section data-frame>\n    <div class=\"signature\" data-piece>Surat: Orol bo‘yi</div>\n  </section>\n</div>",
            "css": "/* CSS kodingizni shu yerga yozing. */\n",
            "checks": [
              [
                ".signature",
                "padding",
                "16px"
              ],
              [
                ".signature",
                "margin",
                "10px"
              ]
            ]
          },
          {
            "id": "wide-form",
            "title": "Sig‘may qolgan maydon",
            "kind": "debug",
            "learn": "<p>100% kenglikdagi content-box elementga ichki bo‘shliq qo‘shilsa, u ota qutidan oshib ketishi mumkin.</p>",
            "example": ".field {\n  width: 80%;\n  box-sizing: border-box;\n}",
            "task": "<p>Formadagi maydon ota elementning to‘liq kengligini olsin. 10px ichki bo‘shliq va 2px yaxlit teal chegara har ikki ekranda ham ichkarida qolsin.</p>",
            "hint": "Maydonni toraytirish uchun taxminiy piksel ayirish boshqa ekranlarda yordam beradimi?",
            "html": "<div class=\"workshop\">\n  <div class=\"form\" data-frame>\n    <input class=\"field\" aria-label=\"Qidiruv\" value=\"Qidirish\">\n  </div>\n</div>",
            "css": ".field {\n  box-sizing: content-box;\n  width: 100%;\n  padding: 10px;\n  border: 2px solid teal;\n}\n",
            "checks": [
              [
                ".field",
                "width-at",
                ".form",
                "200:200,410:410"
              ],
              [
                ".field",
                "padding",
                "10px"
              ],
              [
                ".field",
                "border",
                "2px solid teal"
              ]
            ]
          },
          {
            "id": "broken-grid",
            "title": "Ikki ustunni tiklang",
            "kind": "debug",
            "learn": "<p>Bir qatorda ikki yarim kenglikdagi karta bor. Har biriga qo‘shilgan ichki bo‘shliq qaysi kenglik ichida hisoblanishi butun qatorga ta’sir qiladi.</p>",
            "example": ".column {\n  width: 33.333%;\n  box-sizing: border-box;\n}",
            "task": "<p>Ustunlarning har biri ota qatorning yarmiga teng bo‘lsin. Ikkalasi bitta qatorda qolsin. 12px ichki bo‘shliqni saqlab, noto‘g‘ri hisob usulini tuzating.</p>",
            "hint": "Har bir ustun chegarasi bilan yarim joy egallashi kerak. Ustunlarning tik joylashuvini ham tekshiring.",
            "html": "<div class=\"workshop\">\n  <section class=\"grid\" data-frame>\n    <div class=\"col\" data-piece>Fanlar</div>\n    <div class=\"col\" data-piece>To‘garaklar</div>\n  </section>\n</div>",
            "css": ".grid {\n  display: flex;\n  flex-wrap: wrap;\n}\n\n.col {\n  width: 50%;\n  padding: 12px;\n  box-sizing: content-box;\n}\n",
            "checks": [
              [
                ".col",
                "width-at",
                ".grid",
                "220:110,400:200"
              ],
              [
                ".col",
                "same-row"
              ],
              [
                ".col",
                "padding",
                "12px"
              ]
            ]
          },
          {
            "id": "product-panel",
            "title": "Do‘kon uchun yakuniy karta",
            "kind": "practice",
            "learn": "<p>Haqiqiy kartada matn uzunligi ham, mavjud joy ham o‘zgaradi. Qatlamlarni birgalikda sinang: ichki joy, chegara, tashqi masofa va ajratuvchi kontur.</p>",
            "example": ".offer {\n  width: 80%;\n  max-width: 320px;\n  min-height: 100px;\n}",
            "task": "<p>Karta ota element kengligining 100% ini olsin, lekin 300px dan oshmasin. Border-box rejimida balandligi kamida 120px, ichki bo‘shlig‘i 16px, yuqori va pastki tashqi bo‘shlig‘i 12px bo‘lsin. 2px yaxlit navy chegara, oq fon, navy matn va 2px uzuq teal tashqi kontur qo‘shing.</p>",
            "hint": "Avval qutining joylashuvini, so‘ng matn va chiziqlarni sozlang. Uzun tavsifga ham joy qoladimi?",
            "html": "<div class=\"workshop\">\n  <section class=\"catalog\" data-frame>\n    <article class=\"offer\">\n      <b>Chizma to‘plami</b>\n      <p>Qalam, chizg‘ich va transportir</p>\n      <strong>32 000 so‘m</strong>\n    </article>\n  </section>\n</div>",
            "css": "/* CSS kodingizni shu yerga yozing. */\n",
            "checks": [
              [
                ".offer",
                "width-at",
                ".catalog",
                "220:220,420:300"
              ],
              [
                ".offer",
                "grow",
                "120"
              ],
              [
                ".offer",
                "box-sizing",
                "border-box"
              ],
              [
                ".offer",
                "padding",
                "16px"
              ],
              [
                ".offer",
                "margin-top",
                "12px"
              ],
              [
                ".offer",
                "margin-bottom",
                "12px"
              ],
              [
                ".offer",
                "border",
                "2px solid navy"
              ],
              [
                ".offer",
                "color",
                "navy"
              ],
              [
                ".offer",
                "background-color",
                "white"
              ],
              [
                ".offer",
                "outline",
                "2px dashed teal"
              ]
            ]
          },
          {
            "id": "quiz-application",
            "title": "Joylashuvni tuzatish — test",
            "questions": [
              {
                "q": "Ikki ustunga 50% kenglik va padding berildi. Ular bir satrga sig‘ishi uchun nima yordam beradi?",
                "options": [
                  "width: 100%",
                  "box-sizing: border-box",
                  "box-sizing: content-box",
                  "margin: 50%"
                ],
                "answer": 1,
                "why": "Padding ustunlarning 50 foizli kengligi ichiga kiradi."
              },
              {
                "q": "Kontent balandligi 60px, yuqori va pastda 8px padding hamda 1px chegara bor. Umumiy balandlik qancha?",
                "options": [
                  "76px",
                  "60px",
                  "78px",
                  "69px"
                ],
                "answer": 2,
                "why": "60 ga ikki marta 9 qo‘shiladi."
              },
              {
                "q": "300px shakldagi maydon width: 100% bo‘lsa ham tashqariga chiqdi. Nega?",
                "options": [
                  "Foiz balandlikdan hisoblangan",
                  "Outline bo‘lmagan",
                  "Margin nol bo‘lgan",
                  "Content-box hisobida padding va border ustiga qo‘shilgan"
                ],
                "answer": 3,
                "why": "Foizli kenglikning o‘zi ichki bo‘shliq va chegarani qamramasligi mumkin."
              },
              {
                "q": "DevTools quti chizmasida qaysi qiymatni o‘zgartirib matnni chegaradan uzoqlashtirasiz?",
                "options": [
                  "Padding",
                  "Margin",
                  "Outline",
                  "Ota element rangi"
                ],
                "answer": 0,
                "why": "Padding kattalashsa, kontent bilan chegara orasidagi masofa ortadi."
              },
              {
                "q": "Bir quti 240px, ikki yonda 10px margin bor. Yotiq yo‘nalishda jami qancha joy kerak?",
                "options": [
                  "220px",
                  "260px",
                  "240px",
                  "250px"
                ],
                "answer": 1,
                "why": "Qutining o‘ziga ikki yon tashqi bo‘shliq ham qo‘shiladi."
              }
            ]
          }
        ]
      }
    ]
  },
  {
    "id": "backgrounds",
    "title": "Fonlar",
    "isNew": true,
    "blurb": "Fon rangi, shaffoflik, fon rasmi, takrorlanish, joylashuv, o‘lcham, qotirish va qisqa background yozuvi.",
    "thumb": "<i style=\"background:url(bg/tree.svg) center/contain no-repeat,#e8f5e9;border-radius:8px\"></i><b style=\"color:#2f7a3a;font:700 18px monospace\">bg</b>",
    "sections": [
      {
        "id": "bg-colour",
        "title": "Fon rangi va shaffoflik",
        "blurb": "Element yuzasini bo‘yash va shaffof qilish bo‘yicha amaliy mashqlar.",
        "steps": [
          {
            "id": "page-tint",
            "title": "Sahifa foni",
            "kind": "practice",
            "learn": "<p>`background-color` element yuzasini — matn, ichki bo‘shliq va chegara ostidagi maydonni bo‘yaydi.</p>",
            "example": ".box {\n  background-color: lightyellow;\n}",
            "task": "<p>`.page` blokining foni `lightblue` bo‘lsin.</p>",
            "hint": "Fon rangi butun blok yuzasiga yoyiladi, matn rangi esa o‘zgarmaydi.",
            "html": "<div class=\"workshop\">\n  <section class=\"page\">\n    <h3>Kutubxona yangiliklari</h3>\n    <p>Yangi kitoblar javonga qo‘yildi.</p>\n  </section>\n</div>",
            "css": ".page {\n  padding: 16px;\n}\n",
            "checks": [
              [
                ".page",
                "background-color",
                "lightblue"
              ]
            ]
          },
          {
            "id": "three-surfaces",
            "title": "Uch xil yuza",
            "kind": "practice",
            "learn": "<p>Har bir element o‘z fonini oladi. Ichki elementning foni tashqi element fonining ustida chiziladi.</p>",
            "example": "h3 {\n  background-color: navy;\n}\n\np {\n  background-color: #f0f9ff;\n}",
            "task": "<p>`.head` foni `#1e3a8a`, `.body` foni `#eff6ff`, harorat ko‘rsatilgan `.mark` foni esa `yellow` bo‘lsin.</p>",
            "hint": "Uchala selektorga alohida `background-color` yozing.",
            "html": "<div class=\"workshop\">\n  <article class=\"card\">\n    <h3 class=\"head\">Ob-havo</h3>\n    <p class=\"body\">Bugun quyoshli, <span class=\"mark\">+24°</span> bo‘ladi.</p>\n  </article>\n</div>",
            "css": ".head {\n  color: white;\n  padding: 8px;\n}\n\n.body {\n  padding: 8px;\n}\n",
            "checks": [
              [
                ".head",
                "background-color",
                "#1e3a8a"
              ],
              [
                ".body",
                "background-color",
                "#eff6ff"
              ],
              [
                ".mark",
                "background-color",
                "yellow"
              ]
            ]
          },
          {
            "id": "fade-card",
            "title": "Arxivdagi e’lon",
            "kind": "practice",
            "learn": "<p>`opacity` butun elementni — fonni ham, matnni ham — shaffof qiladi. 1 to‘liq ko‘rinadi, 0 umuman ko‘rinmaydi.</p>",
            "example": ".old {\n  opacity: 0.5;\n}",
            "task": "<p>Eskirgan e’lon `.old` xira ko‘rinsin: `opacity` qiymati `0.4` bo‘lsin.</p>",
            "hint": "Qiymat 0 bilan 1 orasidagi son bo‘ladi.",
            "html": "<div class=\"workshop\">\n  <p class=\"fresh\">Bugungi e’lon: sinf soat 14:00 da.</p>\n  <p class=\"old\">O‘tgan haftadagi e’lon: sinf soat 15:00 da.</p>\n</div>",
            "css": ".fresh,\n.old {\n  background-color: lightgreen;\n  padding: 12px;\n}\n",
            "checks": [
              [
                ".old",
                "opacity",
                "0.4"
              ],
              [
                ".fresh",
                "opacity",
                "1"
              ]
            ]
          },
          {
            "id": "glass-banner",
            "title": "Shaffof fonli yozuv",
            "kind": "practice",
            "learn": "<p>Faqat fonni shaffof qilish uchun rangga alfa kanal qo‘shiladi: `rgba(0, 0, 0, 0.6)`. Matn to‘liq ko‘rinishda qoladi.</p>",
            "example": ".label {\n  background-color: rgba(255, 255, 255, 0.7);\n}",
            "task": "<p>`.banner` foni `rgba(0, 0, 0, 0.6)`, matni `white` bo‘lsin. `opacity` ishlatmang — matn xiralashmasin.</p>",
            "hint": "Alfa — rgba ichidagi to‘rtinchi son.",
            "html": "<div class=\"workshop\">\n  <div class=\"scene\"><p class=\"banner\">Tog‘lar bo‘ylab sayohat</p></div>\n</div>",
            "css": ".scene {\n  background-image: url(\"bg/hills.svg\");\n  background-size: cover;\n  padding: 48px 16px;\n}\n\n.banner {\n  padding: 12px;\n}\n",
            "checks": [
              [
                ".banner",
                "background-color",
                "rgba(0, 0, 0, 0.6)"
              ],
              [
                ".banner",
                "color",
                "white"
              ],
              [
                ".banner",
                "opacity",
                "1"
              ]
            ]
          },
          {
            "id": "fix-surface",
            "title": "Ko‘rinmayotgan fon",
            "kind": "debug",
            "learn": "<p>Xossa nomidagi bitta harf xatosi butun deklaratsiyani bekor qiladi. Brauzer noma’lum xossani jimgina tashlab yuboradi.</p>",
            "example": ".alert {\n  background-color: #fee2e2;\n}",
            "task": "<p>Ogohlantirishning foni ko‘rinmayapti. Xatoni tuzating: fon `#fee2e2`, matn `#7f1d1d` bo‘lsin.</p>",
            "hint": "Xossa nomini harfma-harf tekshiring.",
            "html": "<div class=\"workshop\">\n  <p class=\"alert\">Diqqat: topshiriq muddati ertaga tugaydi.</p>\n</div>",
            "css": ".alert {\n  color: #7f1d1d;\n  background-colour: #fee2e2;\n  padding: 12px;\n}\n",
            "checks": [
              [
                ".alert",
                "background-color",
                "#fee2e2"
              ],
              [
                ".alert",
                "color",
                "#7f1d1d"
              ]
            ]
          },
          {
            "id": "quiz-bg-colour",
            "title": "Fon rangi va shaffoflik — test",
            "questions": [
              {
                "q": "Faqat element yuzasining rangini qaysi xossa belgilaydi?",
                "options": [
                  "color",
                  "border-color",
                  "background-color",
                  "text-color"
                ],
                "answer": 2,
                "why": "`color` harflarni, `background-color` esa element yuzasini bo‘yaydi."
              },
              {
                "q": "Kartaga `opacity: 0.5` berilsa nima bo‘ladi?",
                "options": [
                  "Faqat fon shaffoflashadi",
                  "Fon ham, matn ham shaffoflashadi",
                  "Faqat matn shaffoflashadi",
                  "Hech narsa o‘zgarmaydi"
                ],
                "answer": 1,
                "why": "`opacity` butun elementga, uning ichidagi hamma narsaga ta’sir qiladi."
              },
              {
                "q": "`rgba(0, 0, 0, 0.6)` dagi oxirgi son nimani bildiradi?",
                "options": [
                  "Ko‘k kanalni",
                  "Yorqinlikni",
                  "Alfa, ya’ni shaffoflikni",
                  "Fon o‘lchamini"
                ],
                "answer": 2,
                "why": "To‘rtinchi qiymat — alfa kanal: 0 shaffof, 1 to‘liq ko‘rinadi."
              },
              {
                "q": "Qaysi `opacity` qiymatida element umuman ko‘rinmaydi?",
                "options": [
                  "1",
                  "0",
                  "100",
                  "0.9"
                ],
                "answer": 1,
                "why": "`opacity: 0` elementni butunlay shaffof qiladi, lekin u joyini egallab turaveradi."
              }
            ]
          }
        ]
      },
      {
        "id": "bg-images",
        "title": "Fon rasmi va takrorlanish",
        "blurb": "Fon rasmini qo‘yish, takrorlash va joylashtirish bo‘yicha amaliy mashqlar.",
        "steps": [
          {
            "id": "paper-texture",
            "title": "Qog‘oz naqshi",
            "kind": "practice",
            "learn": "<p>`background-image: url(\"...\")` elementga fon rasmini qo‘yadi. Odatda rasm butun yuza bo‘ylab takrorlanadi.</p>",
            "example": ".sheet {\n  background-image: url(\"bg/paper.svg\");\n}",
            "task": "<p>`.letter` blokiga `bg/paper.svg` rasmini fon qilib qo‘ying.</p>",
            "hint": "Yo‘lni qo‘shtirnoq ichida `url()` ga yozing.",
            "html": "<div class=\"workshop\">\n  <div class=\"letter\">\n    <h3>Hurmatli o‘quvchi!</h3>\n    <p>Sizni ochiq darsga taklif qilamiz.</p>\n  </div>\n</div>",
            "css": ".letter {\n  padding: 20px;\n  color: #5b3a1a;\n}\n",
            "checks": [
              [
                ".letter",
                "image",
                "bg/paper.svg"
              ]
            ]
          },
          {
            "id": "sky-strip",
            "title": "Osmon chizig‘i",
            "kind": "practice",
            "learn": "<p>`background-repeat: repeat-x` rasmni faqat gorizontal takrorlaydi, `repeat-y` esa faqat vertikal.</p>",
            "example": ".top {\n  background-repeat: repeat-x;\n}",
            "task": "<p>`.sky` foniga `bg/stripe.svg` rasmini qo‘ying va uni faqat gorizontal takrorlang.</p>",
            "hint": "Rasm ingichka vertikal chiziq — uni yon tomonga ko‘paytirish kifoya.",
            "html": "<div class=\"workshop\">\n  <header class=\"sky\"><h3>Ertalabki osmon</h3></header>\n</div>",
            "css": ".sky {\n  height: 160px;\n  padding: 12px;\n  background-color: white;\n}\n",
            "checks": [
              [
                ".sky",
                "image",
                "bg/stripe.svg"
              ],
              [
                ".sky",
                "background-repeat",
                "repeat-x"
              ]
            ]
          },
          {
            "id": "single-tree",
            "title": "Bitta daraxt",
            "kind": "practice",
            "learn": "<p>Rasm bir marta chizilishi uchun `background-repeat: no-repeat` yoziladi.</p>",
            "example": ".logo {\n  background-repeat: no-repeat;\n}",
            "task": "<p>`.garden` dagi daraxt rasmi takrorlanmasin — faqat bitta daraxt ko‘rinsin.</p>",
            "hint": "Rasm allaqachon qo‘yilgan, faqat takrorlanishni o‘chiring.",
            "html": "<div class=\"workshop\">\n  <div class=\"garden\"><p>Maktab bog‘iga yangi ko‘chat ekildi.</p></div>\n</div>",
            "css": ".garden {\n  height: 150px;\n  padding: 12px;\n  background-color: #f0fdf4;\n  background-image: url(\"bg/tree.svg\");\n}\n",
            "checks": [
              [
                ".garden",
                "image",
                "bg/tree.svg"
              ],
              [
                ".garden",
                "background-repeat",
                "no-repeat"
              ]
            ]
          },
          {
            "id": "corner-tree",
            "title": "Burchakdagi rasm",
            "kind": "practice",
            "learn": "<p>`background-position` rasmning joyini belgilaydi: `right top`, `center`, `left bottom` yoki aniq masofa.</p>",
            "example": ".card {\n  background-position: left bottom;\n}",
            "task": "<p>`.note` dagi daraxt o‘ng yuqori burchakda tursin (`right top`). Matn rasmga tegmasligi uchun o‘ngdan joy qoldirilgan.</p>",
            "hint": "Avval gorizontal, keyin vertikal joyni yozing.",
            "html": "<div class=\"workshop\">\n  <div class=\"note\">\n    <h3>Ekologiya kuni</h3>\n    <p>Shanba kuni hamma bog‘ga chiqadi.</p>\n  </div>\n</div>",
            "css": ".note {\n  min-height: 130px;\n  padding: 12px 110px 12px 12px;\n  background-color: #ecfdf5;\n  background-image: url(\"bg/tree.svg\");\n  background-repeat: no-repeat;\n}\n",
            "checks": [
              [
                ".note",
                "image",
                "bg/tree.svg"
              ],
              [
                ".note",
                "background-repeat",
                "no-repeat"
              ],
              [
                ".note",
                "same",
                "background-position",
                "right top"
              ]
            ]
          },
          {
            "id": "fix-repeat",
            "title": "Takrorlanish xatosi",
            "kind": "debug",
            "learn": "<p>`background-repeat` qiymatlari: `repeat`, `repeat-x`, `repeat-y`, `no-repeat`, `space`, `round`. Boshqa so‘z yozilsa, deklaratsiya bekor bo‘ladi.</p>",
            "example": ".icon {\n  background-repeat: no-repeat;\n  background-position: center;\n}",
            "task": "<p>Daraxt butun panel bo‘ylab takrorlanib ketyapti. Ikkita xatoni tuzating: rasm takrorlanmasin va markazda tursin.</p>",
            "hint": "Ham qiymatni, ham xossa nomini tekshiring.",
            "html": "<div class=\"workshop\">\n  <div class=\"panel\"><p>Bog‘ xaritasi</p></div>\n</div>",
            "css": ".panel {\n  height: 150px;\n  background-color: #fefce8;\n  background-image: url(\"bg/tree.svg\");\n  background-repeat: none;\n  background-postion: center;\n}\n",
            "checks": [
              [
                ".panel",
                "background-repeat",
                "no-repeat"
              ],
              [
                ".panel",
                "same",
                "background-position",
                "center"
              ]
            ]
          },
          {
            "id": "quiz-bg-images",
            "title": "Fon rasmi va takrorlanish — test",
            "questions": [
              {
                "q": "`background-repeat` yozilmasa fon rasmi qanday chiziladi?",
                "options": [
                  "Bir marta",
                  "Ikki yo‘nalishda takrorlanadi",
                  "Faqat gorizontal takrorlanadi",
                  "Umuman ko‘rinmaydi"
                ],
                "answer": 1,
                "why": "Standart qiymat `repeat`: rasm gorizontal va vertikal takrorlanadi."
              },
              {
                "q": "Rasm faqat gorizontal takrorlanishi uchun nima yoziladi?",
                "options": [
                  "background-repeat: repeat-y;",
                  "background-repeat: no-repeat;",
                  "background-repeat: horizontal;",
                  "background-repeat: repeat-x;"
                ],
                "answer": 3,
                "why": "`repeat-x` — x o‘qi, ya’ni gorizontal bo‘yicha takrorlash."
              },
              {
                "q": "`background-position: right top;` bo‘lsa rasm qayerda turadi?",
                "options": [
                  "O‘ng yuqori burchakda",
                  "Chap pastki burchakda",
                  "Markazda",
                  "O‘ng pastki burchakda"
                ],
                "answer": 0,
                "why": "Birinchi so‘z gorizontal (right), ikkinchisi vertikal (top) joyni bildiradi."
              }
            ]
          }
        ]
      },
      {
        "id": "bg-layout",
        "title": "O‘lcham, qotirish va qisqa yozuv",
        "blurb": "background-size, background-attachment va background qisqa yozuvi bo‘yicha amaliy mashqlar.",
        "steps": [
          {
            "id": "cover-hero",
            "title": "Butun yuzani qoplash",
            "kind": "practice",
            "learn": "<p>`background-size: cover` rasmni element yuzasini to‘liq qoplaydigan qilib kattalashtiradi. Ortiqcha qismi kesilishi mumkin.</p>",
            "example": ".hero {\n  background-size: cover;\n}",
            "task": "<p>`.hero` foniga `bg/hills.svg` rasmini qo‘ying va u butun yuzani qoplasin (`cover`).</p>",
            "hint": "Rasm qo‘yilgach, o‘lchamini `background-size` bilan boshqaring.",
            "html": "<div class=\"workshop\">\n  <section class=\"hero\">\n    <h3>Yozgi lager</h3>\n    <p>Ro‘yxatdan o‘tish ochiq!</p>\n  </section>\n</div>",
            "css": ".hero {\n  height: 180px;\n  padding: 16px;\n  color: #1f2937;\n}\n",
            "checks": [
              [
                ".hero",
                "image",
                "bg/hills.svg"
              ],
              [
                ".hero",
                "background-size",
                "cover"
              ]
            ]
          },
          {
            "id": "contain-logo",
            "title": "Rasm to‘liq ko‘rinsin",
            "kind": "practice",
            "learn": "<p>`background-size: contain` rasmni kesmasdan, to‘liq sig‘adigan qilib o‘lchaydi.</p>",
            "example": ".frame {\n  background-size: contain;\n}",
            "task": "<p>`.frame` dagi daraxt kesilmasdan to‘liq ko‘rinsin (`contain`), takrorlanmasin va markazda tursin.</p>",
            "hint": "Uchta fon xossasi kerak bo‘ladi.",
            "html": "<div class=\"workshop\">\n  <div class=\"frame\"></div>\n  <p>Rasm ramkaga to‘liq sig‘ishi kerak.</p>\n</div>",
            "css": ".frame {\n  width: 220px;\n  height: 120px;\n  border: 2px solid #86efac;\n  background-image: url(\"bg/tree.svg\");\n}\n",
            "checks": [
              [
                ".frame",
                "background-size",
                "contain"
              ],
              [
                ".frame",
                "background-repeat",
                "no-repeat"
              ],
              [
                ".frame",
                "same",
                "background-position",
                "center"
              ]
            ]
          },
          {
            "id": "fixed-scene",
            "title": "Qotirilgan fon",
            "kind": "practice",
            "learn": "<p>`background-attachment: fixed` fonni ko‘rish oynasiga qotiradi: sahifa aylantirilganda matn siljiydi, rasm esa joyida qoladi. Standart qiymat — `scroll`.</p>",
            "example": ".page {\n  background-attachment: fixed;\n}",
            "task": "<p>`.scene` foni sahifa aylantirilganda joyida qolsin.</p>",
            "hint": "Fon qotirilishini `background-attachment` boshqaradi.",
            "html": "<div class=\"workshop\">\n  <div class=\"scene\">\n    <p>Pastga aylantiring: matn siljiydi, tog‘lar esa joyida qoladi.</p>\n  </div>\n</div>",
            "css": ".scene {\n  height: 160px;\n  padding: 16px;\n  background-image: url(\"bg/hills.svg\");\n  background-size: cover;\n}\n",
            "checks": [
              [
                ".scene",
                "image",
                "bg/hills.svg"
              ],
              [
                ".scene",
                "background-attachment",
                "fixed"
              ]
            ]
          },
          {
            "id": "shorthand",
            "title": "Qisqa yozuv",
            "kind": "practice",
            "learn": "<p>`background` qisqa yozuvi bir nechta xossani bitta qatorda yozadi. Odatiy tartib: rang, rasm, takrorlanish, qotirish, joylashuv.</p>",
            "example": ".card {\n  background: #f8fafc url(\"bg/paper.svg\") repeat-x left top;\n}",
            "task": "<p>`.tip` uchun bitta `background` deklaratsiyasini yozing: rang `#fffbe6`, rasm `bg/tree.svg`, takrorlanmasin, joyi `right top`.</p>",
            "hint": "Qiymatlarni bo‘sh joy bilan ajrating, vergul qo‘ymang.",
            "html": "<div class=\"workshop\">\n  <div class=\"tip\">\n    <h3>Maslahat</h3>\n    <p>Har kuni 20 daqiqa kitob o‘qing.</p>\n  </div>\n</div>",
            "css": ".tip {\n  min-height: 130px;\n  padding: 12px 110px 12px 12px;\n}\n",
            "checks": [
              [
                ".tip",
                "background-color",
                "#fffbe6"
              ],
              [
                ".tip",
                "image",
                "bg/tree.svg"
              ],
              [
                ".tip",
                "background-repeat",
                "no-repeat"
              ],
              [
                ".tip",
                "same",
                "background-position",
                "right top"
              ],
              [
                ".tip",
                "format",
                "background",
                "shorthand"
              ]
            ]
          },
          {
            "id": "fix-shorthand",
            "title": "Buzilgan qisqa yozuv",
            "kind": "debug",
            "learn": "<p>Qisqa yozuvda vergul yangi fon qatlamini boshlaydi, rang esa faqat oxirgi qatlamda bo‘lishi mumkin. Noto‘g‘ri tartib butun deklaratsiyani bekor qiladi.</p>",
            "example": ".badge {\n  background: #1d4ed8 url(\"bg/paper.svg\") no-repeat center;\n}",
            "task": "<p>Nishon foni ko‘rinmayapti. Qisqa yozuvni tuzating: rang `#1d4ed8`, rasm `bg/paper.svg`, takrorlanmasin, markazda tursin.</p>",
            "hint": "Ortiqcha vergulni toping.",
            "html": "<div class=\"workshop\"><div class=\"badge\">A’lochi</div></div>",
            "css": ".badge {\n  background:\n    url(\"bg/paper.svg\") #1d4ed8 no-repeat,\n    center;\n  color: white;\n  width: 220px;\n  height: 60px;\n  padding: 10px 14px;\n}\n",
            "checks": [
              [
                ".badge",
                "background-color",
                "#1d4ed8"
              ],
              [
                ".badge",
                "image",
                "bg/paper.svg"
              ],
              [
                ".badge",
                "background-repeat",
                "no-repeat"
              ],
              [
                ".badge",
                "same",
                "background-position",
                "center"
              ]
            ]
          },
          {
            "id": "quiz-bg-layout",
            "title": "O‘lcham, qotirish va qisqa yozuv — test",
            "questions": [
              {
                "q": "`cover` va `contain` farqi nimada?",
                "options": [
                  "Farqi yo‘q",
                  "`cover` rasmni takrorlaydi, `contain` takrorlamaydi",
                  "`cover` yuzani to‘liq qoplaydi (kesilishi mumkin), `contain` rasmni to‘liq ko‘rsatadi",
                  "`contain` rasmni kattalashtirib kesadi"
                ],
                "answer": 2,
                "why": "`cover` bo‘sh joy qoldirmaydi, `contain` esa rasmni kesmaydi."
              },
              {
                "q": "`background-attachment: fixed;` nima qiladi?",
                "options": [
                  "Rasmni takrorlamaydi",
                  "Sahifa aylantirilganda fonni joyida qoldiradi",
                  "Rasmni markazga qo‘yadi",
                  "Fonni shaffof qiladi"
                ],
                "answer": 1,
                "why": "Fon ko‘rish oynasiga nisbatan qotiriladi."
              },
              {
                "q": "Qaysi qisqa yozuv to‘g‘ri?",
                "options": [
                  "background: no-repeat, #fff url(\"bg/tree.svg\");",
                  "background: url(\"bg/tree.svg\"), #fff, right top;",
                  "background-image: #fff no-repeat;",
                  "background: #fff url(\"bg/tree.svg\") no-repeat right top;"
                ],
                "answer": 3,
                "why": "Qiymatlar bo‘sh joy bilan ajratiladi. Vergul yangi qatlam boshlaydi."
              }
            ]
          }
        ]
      }
    ]
  },
  {
    "id": "text-formatting",
    "title": "Matnni formatlash",
    "isNew": true,
    "blurb": "Matn rangi, tekislash, yo‘nalish, vertikal tekislash, bezaklar, harf o‘zgartirish, oraliqlar va bo‘sh joylar.",
    "thumb": "<b style=\"font:700 22px Georgia,serif;letter-spacing:2px;text-decoration:underline wavy #b45309;color:#7c2d12\">Aa</b>",
    "sections": [
      {
        "id": "text-align",
        "title": "Matn rangi va tekislash",
        "blurb": "Matn rangi, gorizontal tekislash va yozuv yo‘nalishi bo‘yicha amaliy mashqlar.",
        "steps": [
          {
            "id": "heading-colors",
            "title": "Sarlavha ranglari",
            "kind": "practice",
            "learn": "<p>`color` harflar rangini, `background-color` esa ular ortidagi yuzani belgilaydi. O‘qish qulay bo‘lishi uchun ular yetarlicha farq qilishi kerak.</p>",
            "example": "h1 {\n  color: white;\n  background-color: black;\n}",
            "task": "<p>`.title` matni `white`, foni `#0f766e` bo‘lsin.</p>",
            "hint": "Ikki xossa kerak: biri harflar, biri fon uchun.",
            "html": "<div class=\"workshop\">\n  <h3 class=\"title\">Sinf jurnali</h3>\n  <p>Bugungi mavzu: matnni formatlash.</p>\n</div>",
            "css": ".title {\n  padding: 10px;\n}\n",
            "checks": [
              [
                ".title",
                "color",
                "white"
              ],
              [
                ".title",
                "background-color",
                "#0f766e"
              ]
            ]
          },
          {
            "id": "center-title",
            "title": "Markazdagi sarlavha",
            "kind": "practice",
            "learn": "<p>`text-align` qator ichidagi matnni gorizontal tekislaydi: `left`, `right`, `center`, `justify`.</p>",
            "example": "h2 {\n  text-align: right;\n}",
            "task": "<p>`.title` matni markazda tursin.</p>",
            "hint": "Blokni emas, uning ichidagi matnni tekislaysiz.",
            "html": "<div class=\"workshop\">\n  <h3 class=\"title\">Bitiruv kechasi</h3>\n  <p class=\"date\">25-may, soat 18:00</p>\n</div>",
            "css": ".title {\n  border-bottom: 2px solid #94a3b8;\n}\n",
            "checks": [
              [
                ".title",
                "text-align",
                "center"
              ]
            ]
          },
          {
            "id": "justify-news",
            "title": "Gazeta ustuni",
            "kind": "practice",
            "learn": "<p>`text-align: justify` qatorlarni ikki chetga tekislaydi: so‘zlar orasidagi bo‘sh joy cho‘ziladi. Oxirgi qator odatdagidek chapda qoladi.</p>",
            "example": ".column {\n  text-align: justify;\n}",
            "task": "<p>`.news` paragrafi ikki chetga tekislansin (`justify`).</p>",
            "hint": "Ustun tor bo‘lsa natija yaxshi ko‘rinadi.",
            "html": "<div class=\"workshop\">\n  <p class=\"news\">\n    Maktabimizda yangi kutubxona ochildi. Unda ikki mingdan ortiq kitob, o‘qish\n    zali va kompyuterlar bor. Kutubxona har kuni soat sakkizdan beshgacha\n    ishlaydi.\n  </p>\n</div>",
            "css": ".news {\n  width: 260px;\n}\n",
            "checks": [
              [
                ".news",
                "text-align",
                "justify"
              ]
            ]
          },
          {
            "id": "last-line",
            "title": "Oxirgi qator",
            "kind": "practice",
            "learn": "<p>`text-align-last` faqat oxirgi qatorni tekislaydi. U `justify` bilan birga ishlatilganda foydali.</p>",
            "example": "p {\n  text-align: justify;\n  text-align-last: center;\n}",
            "task": "<p>`.quote` ikki chetga tekislansin, oxirgi qatori — muallif ismi — esa o‘ngda tursin.</p>",
            "hint": "Ikki xossa kerak: biri butun matn, biri oxirgi qator uchun.",
            "html": "<div class=\"workshop\">\n  <p class=\"quote\">\n    Bilim — eng qimmatli boylik: uni hech kim tortib ololmaydi, ulashgan sari\n    esa ko‘payadi. — Xalq maqoli\n  </p>\n</div>",
            "css": ".quote {\n  width: 280px;\n  font-style: italic;\n}\n",
            "checks": [
              [
                ".quote",
                "text-align",
                "justify"
              ],
              [
                ".quote",
                "text-align-last",
                "right"
              ]
            ]
          },
          {
            "id": "rtl-note",
            "title": "Teskari yo‘nalish",
            "kind": "practice",
            "learn": "<p>`direction: rtl` matn yo‘nalishini o‘ngdan chapga qiladi. `unicode-bidi: bidi-override` bilan birga yozilsa, harflar ham teskari tartibda chiqadi.</p>",
            "example": ".arabic {\n  direction: rtl;\n}",
            "task": "<p>`.mirror` matni o‘ngdan chapga yozilsin: `direction: rtl` va `unicode-bidi: bidi-override`.</p>",
            "hint": "Ikkala xossa ham kerak — biri yetarli emas.",
            "html": "<div class=\"workshop\">\n  <p class=\"mirror\">Oynadagi yozuv</p>\n  <p>Oddiy yozuv</p>\n</div>",
            "css": ".mirror {\n  background-color: #f1f5f9;\n  padding: 8px;\n}\n",
            "checks": [
              [
                ".mirror",
                "direction",
                "rtl"
              ],
              [
                ".mirror",
                "unicode-bidi",
                "bidi-override"
              ]
            ]
          },
          {
            "id": "quiz-text-align",
            "title": "Matn rangi va tekislash — test",
            "questions": [
              {
                "q": "Harflar rangini qaysi xossa belgilaydi?",
                "options": [
                  "font-color",
                  "text-color",
                  "color",
                  "background-color"
                ],
                "answer": 2,
                "why": "Matn rangi uchun xossa nomi oddiygina `color`."
              },
              {
                "q": "`text-align: justify;` nima qiladi?",
                "options": [
                  "Matnni markazga qo‘yadi",
                  "Qatorlarni ikki chetga tekislaydi",
                  "Matnni o‘ngga suradi",
                  "Harflar orasini kengaytiradi"
                ],
                "answer": 1,
                "why": "So‘zlar orasidagi bo‘sh joy cho‘zilib, qatorlar ikki chetga tegadi."
              },
              {
                "q": "`text-align-last` qaysi qatorga ta’sir qiladi?",
                "options": [
                  "Birinchi qatorga",
                  "Hamma qatorga",
                  "Faqat sarlavhaga",
                  "Oxirgi qatorga"
                ],
                "answer": 3,
                "why": "Nomi aytib turibdi: last — oxirgi qator."
              },
              {
                "q": "`direction: rtl;` qanday yo‘nalishni beradi?",
                "options": [
                  "O‘ngdan chapga",
                  "Chapdan o‘ngga",
                  "Yuqoridan pastga",
                  "Pastdan yuqoriga"
                ],
                "answer": 0,
                "why": "rtl — right to left, ya’ni o‘ngdan chapga."
              }
            ]
          }
        ]
      },
      {
        "id": "text-decoration",
        "title": "Vertikal tekislash va bezaklar",
        "blurb": "vertical-align va text-decoration bo‘yicha amaliy mashqlar.",
        "steps": [
          {
            "id": "footnote",
            "title": "Izoh raqami",
            "kind": "practice",
            "learn": "<p>`vertical-align` qator ichidagi elementni vertikal joylashtiradi. `super` uni yuqori indeks kabi ko‘taradi, `sub` esa tushiradi.</p>",
            "example": "sup {\n  vertical-align: super;\n}",
            "task": "<p>`.ref` izoh raqami yuqori indeksga ko‘tarilsin (`super`).</p>",
            "hint": "Bu xossa qator ichidagi elementlarga ta’sir qiladi.",
            "html": "<div class=\"workshop\">\n  <p>Suv 100 gradusda qaynaydi<span class=\"ref\">1</span>.</p>\n</div>",
            "css": ".ref {\n  font-size: 12px;\n  color: #b45309;\n}\n",
            "checks": [
              [
                ".ref",
                "vertical-align",
                "super"
              ]
            ]
          },
          {
            "id": "middle-icon",
            "title": "O‘rtadagi belgi",
            "kind": "practice",
            "learn": "<p>`vertical-align: middle` qator ichidagi blokni matn o‘rtasiga tekislaydi. U ko‘pincha rasm va belgilar uchun ishlatiladi.</p>",
            "example": "img {\n  vertical-align: middle;\n}",
            "task": "<p>`.icon` belgisi matnning o‘rtasiga tekislansin (`middle`).</p>",
            "hint": "Belgi `inline-block` — qator ichida turadi.",
            "html": "<div class=\"workshop\">\n  <p class=\"line\"><span class=\"icon\"></span> Yangi xabar keldi</p>\n</div>",
            "css": ".icon {\n  display: inline-block;\n  width: 28px;\n  height: 28px;\n  border-radius: 50%;\n  background-color: #6366f1;\n}\n",
            "checks": [
              [
                ".icon",
                "vertical-align",
                "middle"
              ]
            ]
          },
          {
            "id": "plain-links",
            "title": "Tagi chizilmagan havolalar",
            "kind": "practice",
            "learn": "<p>Havolalar odatda tagi chizilgan holda chiqadi. `text-decoration: none` chiziqni olib tashlaydi.</p>",
            "example": "nav a {\n  text-decoration: none;\n}",
            "task": "<p>`.menu` ichidagi havolalarning tagi chizilmasin.</p>",
            "hint": "Selektor menyu ichidagi `a` elementlarini tanlasin.",
            "html": "<div class=\"workshop\">\n  <nav class=\"menu\">\n    <a href=\"#\">Bosh sahifa</a> · <a href=\"#\">Darslar</a> ·\n    <a href=\"#\">Aloqa</a>\n  </nav>\n</div>",
            "css": ".menu a {\n  color: #1d4ed8;\n  font-weight: bold;\n}\n",
            "checks": [
              [
                ".menu a",
                "text-decoration-line",
                "none"
              ]
            ]
          },
          {
            "id": "wavy-error",
            "title": "Imlo xatosi chizig‘i",
            "kind": "practice",
            "learn": "<p>Bezak chizig‘ini alohida xossalar boshqaradi: `text-decoration-line` (qayerda), `text-decoration-style` (qanday), `text-decoration-color` (qaysi rangda).</p>",
            "example": ".note {\n  text-decoration-line: underline;\n  text-decoration-style: dotted;\n}",
            "task": "<p>`.typo` so‘zining tagiga `red` rangli to‘lqinsimon (`wavy`) chiziq tortilsin.</p>",
            "hint": "Uchta bezak xossasi kerak.",
            "html": "<div class=\"workshop\">\n  <p>Bu gapda <span class=\"typo\">xato</span> so‘z bor.</p>\n</div>",
            "css": ".typo {\n  font-weight: bold;\n}\n",
            "checks": [
              [
                ".typo",
                "text-decoration-line",
                "underline"
              ],
              [
                ".typo",
                "text-decoration-style",
                "wavy"
              ],
              [
                ".typo",
                "text-decoration-color",
                "red"
              ]
            ]
          },
          {
            "id": "fix-decoration",
            "title": "Bezak xatosi",
            "kind": "debug",
            "learn": "<p>`text-decoration` qisqa yozuvida chiziq turi `underline`, `overline` yoki `line-through` bo‘ladi. Noto‘g‘ri so‘z butun deklaratsiyani bekor qiladi. Qalinlik `text-decoration-thickness` bilan beriladi.</p>",
            "example": "a {\n  text-decoration: underline dotted green;\n  text-decoration-thickness: 3px;\n}",
            "task": "<p>Havola tagidagi chiziq ko‘rinmayapti. Tuzating: `blue` rangli nuqtali (`dotted`) tag chiziq, qalinligi `2px` bo‘lsin.</p>",
            "hint": "Chiziq turining nomini tekshiring.",
            "html": "<div class=\"workshop\">\n  <p>Batafsil: <a class=\"link\" href=\"#\">qoidalar sahifasi</a></p>\n</div>",
            "css": ".link {\n  color: #1e3a8a;\n  text-decoration: underlined dotted blue;\n}\n",
            "checks": [
              [
                ".link",
                "text-decoration-line",
                "underline"
              ],
              [
                ".link",
                "text-decoration-style",
                "dotted"
              ],
              [
                ".link",
                "text-decoration-color",
                "blue"
              ],
              [
                ".link",
                "text-decoration-thickness",
                "2px"
              ]
            ]
          },
          {
            "id": "quiz-text-decoration",
            "title": "Vertikal tekislash va bezaklar — test",
            "questions": [
              {
                "q": "Izoh raqamini yuqori indeks kabi ko‘tarish uchun nima yoziladi?",
                "options": [
                  "vertical-align: super;",
                  "vertical-align: top-index;",
                  "text-align: top;",
                  "text-decoration: super;"
                ],
                "answer": 0,
                "why": "`super` qiymati elementni yuqori indeks holatiga ko‘taradi."
              },
              {
                "q": "Havola tagidagi chiziqni qanday olib tashlash mumkin?",
                "options": [
                  "text-decoration: hidden;",
                  "text-decoration: none;",
                  "underline: none;",
                  "text-style: normal;"
                ],
                "answer": 1,
                "why": "`none` bezak chizig‘ini butunlay o‘chiradi."
              },
              {
                "q": "To‘lqinsimon chiziq uchun qaysi qiymat ishlatiladi?",
                "options": [
                  "dashed",
                  "double",
                  "wavy",
                  "dotted"
                ],
                "answer": 2,
                "why": "`text-decoration-style: wavy` — to‘lqinsimon chiziq."
              },
              {
                "q": "Qaysi yozuv to‘g‘ri ishlaydi?",
                "options": [
                  "text-decoration: underlined red;",
                  "text-decoration: red-underline;",
                  "text-decoration: line wavy red;",
                  "text-decoration: underline wavy red;"
                ],
                "answer": 3,
                "why": "Chiziq turi `underline`, uslubi `wavy`, rangi `red` — hammasi bitta qisqa yozuvda."
              }
            ]
          }
        ]
      },
      {
        "id": "text-spacing",
        "title": "Harflar va qatorlar",
        "blurb": "text-transform, text-indent, letter-spacing va line-height bo‘yicha amaliy mashqlar.",
        "steps": [
          {
            "id": "shout",
            "title": "Bosh harflar",
            "kind": "practice",
            "learn": "<p>`text-transform: uppercase` matnni HTML ni o‘zgartirmasdan bosh harflarda ko‘rsatadi.</p>",
            "example": ".badge {\n  text-transform: uppercase;\n}",
            "task": "<p>`.label` matni to‘liq bosh harflarda ko‘rinsin.</p>",
            "hint": "HTML dagi matnni o‘zgartirmang — faqat CSS.",
            "html": "<div class=\"workshop\">\n  <p><span class=\"label\">yangi</span> Ingliz tili to‘garagi ochildi.</p>\n</div>",
            "css": ".label {\n  background-color: #dc2626;\n  color: white;\n  padding: 2px 8px;\n}\n",
            "checks": [
              [
                ".label",
                "text-transform",
                "uppercase"
              ]
            ]
          },
          {
            "id": "names",
            "title": "Ismlar bosh harf bilan",
            "kind": "practice",
            "learn": "<p>`text-transform: capitalize` har bir so‘zning birinchi harfini bosh harfga aylantiradi. `lowercase` esa hammasini kichik qiladi.</p>",
            "example": "h2 {\n  text-transform: capitalize;\n}",
            "task": "<p>`.names` ro‘yxatidagi ism va familiyalar bosh harf bilan boshlansin.</p>",
            "hint": "Har bir so‘zning birinchi harfi kerak.",
            "html": "<div class=\"workshop\">\n  <ul class=\"names\">\n    <li>aziza karimova</li>\n    <li>bekzod rahimov</li>\n    <li>dilnoza aliyeva</li>\n  </ul>\n</div>",
            "css": ".names li {\n  padding: 2px 0;\n}\n",
            "checks": [
              [
                ".names li",
                "text-transform",
                "capitalize"
              ]
            ]
          },
          {
            "id": "indent",
            "title": "Xatboshi",
            "kind": "practice",
            "learn": "<p>`text-indent` faqat birinchi qatorni ichkariga suradi — kitoblardagi xatboshi kabi.</p>",
            "example": "p {\n  text-indent: 2em;\n}",
            "task": "<p>`.story` paragrafining birinchi qatori `32px` ichkaridan boshlansin.</p>",
            "hint": "Qolgan qatorlar joyida qoladi.",
            "html": "<div class=\"workshop\">\n  <p class=\"story\">\n    Qadim zamonda bir dono chol yashagan ekan. U har kuni ertalab bog‘ida\n    daraxtlarni sug‘orib, qushlarga don separ ekan.\n  </p>\n</div>",
            "css": ".story {\n  width: 300px;\n}\n",
            "checks": [
              [
                ".story",
                "text-indent",
                "32px"
              ]
            ]
          },
          {
            "id": "letters",
            "title": "Harflar orasi",
            "kind": "practice",
            "learn": "<p>`letter-spacing` harflar orasidagi masofani o‘zgartiradi. Musbat qiymat kengaytiradi, manfiy qiymat esa siqadi.</p>",
            "example": "h1 {\n  letter-spacing: 2px;\n}",
            "task": "<p>`.logo` harflari orasidagi masofa `4px` bo‘lsin.</p>",
            "hint": "Masofani piksel bilan yozing.",
            "html": "<div class=\"workshop\"><p class=\"logo\">KITOBXON</p></div>",
            "css": ".logo {\n  font-weight: bold;\n  color: #7c3aed;\n}\n",
            "checks": [
              [
                ".logo",
                "letter-spacing",
                "4px"
              ]
            ]
          },
          {
            "id": "line-height",
            "title": "Qatorlar orasi",
            "kind": "practice",
            "learn": "<p>`line-height` qator balandligini belgilaydi. Birliksiz son shrift o‘lchamiga ko‘paytiriladi: `1.5` — shriftning bir yarim baravari.</p>",
            "example": "p {\n  line-height: 1.5;\n}",
            "task": "<p>`.article` qatorlari orasi kengroq bo‘lsin: `line-height` qiymati `1.8`.</p>",
            "hint": "Birliksiz son yozing.",
            "html": "<div class=\"workshop\">\n  <p class=\"article\">\n    Uzun matnni o‘qish oson bo‘lishi uchun qatorlar orasida yetarli joy bo‘lishi\n    kerak. Aks holda ko‘z qatorni adashtirib qo‘yadi.\n  </p>\n</div>",
            "css": ".article {\n  width: 300px;\n  font-size: 16px;\n}\n",
            "checks": [
              [
                ".article",
                "same",
                "line-height",
                "1.8"
              ]
            ]
          },
          {
            "id": "quiz-text-spacing",
            "title": "Harflar va qatorlar — test",
            "questions": [
              {
                "q": "`text-transform: capitalize;` nima qiladi?",
                "options": [
                  "Hamma harflarni bosh harf qiladi",
                  "Har bir so‘zning birinchi harfini bosh harf qiladi",
                  "Hamma harflarni kichik qiladi",
                  "Faqat birinchi so‘zni bosh harf qiladi"
                ],
                "answer": 1,
                "why": "capitalize — har bir so‘z bosh harf bilan boshlanadi."
              },
              {
                "q": "`text-indent` qaysi qatorga ta’sir qiladi?",
                "options": [
                  "Birinchi qatorga",
                  "Oxirgi qatorga",
                  "Hamma qatorlarga",
                  "Faqat sarlavhaga"
                ],
                "answer": 0,
                "why": "Xatboshi faqat birinchi qatorni ichkariga suradi."
              },
              {
                "q": "Harflar orasidagi masofani qaysi xossa o‘zgartiradi?",
                "options": [
                  "word-spacing",
                  "line-height",
                  "letter-spacing",
                  "text-indent"
                ],
                "answer": 2,
                "why": "letter — harf, spacing — oraliq."
              },
              {
                "q": "`font-size: 20px; line-height: 1.5;` bo‘lsa qator balandligi qancha?",
                "options": [
                  "1.5px",
                  "20px",
                  "15px",
                  "30px"
                ],
                "answer": 3,
                "why": "Birliksiz son shrift o‘lchamiga ko‘paytiriladi: 20 × 1.5 = 30px."
              }
            ]
          }
        ]
      },
      {
        "id": "text-space",
        "title": "So‘z oralig‘i va bo‘sh joylar",
        "blurb": "word-spacing, white-space va matn xatolarini tuzatish bo‘yicha amaliy mashqlar.",
        "steps": [
          {
            "id": "word-gap",
            "title": "So‘zlar orasi",
            "kind": "practice",
            "learn": "<p>`word-spacing` so‘zlar orasidagi bo‘sh joyni o‘zgartiradi. Harflar orasiga ta’sir qilmaydi.</p>",
            "example": ".motto {\n  word-spacing: 6px;\n}",
            "task": "<p>`.slogan` so‘zlari orasidagi qo‘shimcha masofa `10px` bo‘lsin.</p>",
            "hint": "So‘zlar orasini, harflar orasini emas.",
            "html": "<div class=\"workshop\"><p class=\"slogan\">O‘qing, izlaning, yarating</p></div>",
            "css": ".slogan {\n  font-size: 18px;\n  color: #0f766e;\n}\n",
            "checks": [
              [
                ".slogan",
                "word-spacing",
                "10px"
              ]
            ]
          },
          {
            "id": "no-wrap",
            "title": "Bir qatorda",
            "kind": "practice",
            "learn": "<p>`white-space: nowrap` matnni qatorga ko‘chirmaydi: u qancha uzun bo‘lsa ham bitta qatorda qoladi.</p>",
            "example": ".tag {\n  white-space: nowrap;\n}",
            "task": "<p>`.tagline` matni tor qutida ham bitta qatorda qolsin.</p>",
            "hint": "Qatorga ko‘chishni o‘chiring.",
            "html": "<div class=\"workshop\">\n  <div class=\"box\"><p class=\"tagline\">Har kuni bir qadam oldinga</p></div>\n</div>",
            "css": ".box {\n  width: 140px;\n  border: 1px dashed #94a3b8;\n}\n",
            "checks": [
              [
                ".tagline",
                "white-space",
                "nowrap"
              ]
            ]
          },
          {
            "id": "poem",
            "title": "Bo‘sh joylarni saqlash",
            "kind": "practice",
            "learn": "<p>Odatda brauzer bir nechta bo‘sh joy va qator ko‘chirishni bitta bo‘sh joyga aylantiradi. `white-space: pre` ularni HTML dagidek saqlaydi.</p>",
            "example": ".code {\n  white-space: pre;\n}",
            "task": "<p>`.poem` she’ri HTML dagi qatorlar va bo‘sh joylar bilan ko‘rinsin (`pre`).</p>",
            "hint": "Matnni o‘zgartirmang, faqat bo‘sh joylar qanday ko‘rinishini boshqaring.",
            "html": "<div class=\"workshop\"><p class=\"poem\">Bahor keldi,\n    gullar ochildi,\n        qushlar sayradi.</p></div>",
            "css": ".poem {\n  font-family: Georgia, serif;\n  color: #9d174d;\n}\n",
            "checks": [
              [
                ".poem",
                "white-space",
                "pre"
              ]
            ]
          },
          {
            "id": "fix-align",
            "title": "Noto‘g‘ri qiymatlar",
            "kind": "debug",
            "learn": "<p>Har bir xossa faqat o‘z qiymatlarini qabul qiladi. `text-align` uchun `middle` yo‘q, `text-transform` uchun `upper` yo‘q — bunday deklaratsiyalar e’tiborsiz qoldiriladi.</p>",
            "example": "h3 {\n  text-align: center;\n  text-transform: uppercase;\n}",
            "task": "<p>Sarlavha markazda va bosh harflarda bo‘lishi kerak edi, lekin ikkala deklaratsiya ham ishlamayapti. Qiymatlarni tuzating.</p>",
            "hint": "To‘g‘ri kalit so‘zlarni eslang.",
            "html": "<div class=\"workshop\"><h3 class=\"heading\">sport musobaqasi</h3></div>",
            "css": ".heading {\n  text-align: middle;\n  text-transform: upper;\n}\n",
            "checks": [
              [
                ".heading",
                "text-align",
                "center"
              ],
              [
                ".heading",
                "text-transform",
                "uppercase"
              ]
            ]
          },
          {
            "id": "readable-article",
            "title": "O‘qishga qulay maqola",
            "kind": "debug",
            "learn": "<p>O‘nlik sonda nuqta ishlatiladi, uzunlikka birlik qo‘shiladi, `text-align` ning ikki chetga tekislash qiymati — `justify`. Uchala xato ham deklaratsiyani bekor qiladi.</p>",
            "example": "p {\n  line-height: 1.6;\n  text-indent: 24px;\n  text-align: justify;\n}",
            "task": "<p>Maqola formati ishlamayapti. Uchta xatoni tuzating: qator balandligi `1.6`, xatboshi `24px`, ikki chetga tekislash.</p>",
            "hint": "Vergul, birlik va qiymat nomini tekshiring.",
            "html": "<div class=\"workshop\">\n  <p class=\"article\">\n    Sport — sog‘lom hayot kaliti. Har kuni ozgina harakat qilish kayfiyatni\n    ko‘taradi, diqqatni jamlashga yordam beradi va darslarni yaxshiroq\n    o‘zlashtirishga imkon beradi.\n  </p>\n</div>",
            "css": ".article {\n  width: 300px;\n  font-size: 16px;\n  line-height: 1, 6;\n  text-indent: 24;\n  text-align: justified;\n}\n",
            "checks": [
              [
                ".article",
                "same",
                "line-height",
                "1.6"
              ],
              [
                ".article",
                "text-indent",
                "24px"
              ],
              [
                ".article",
                "text-align",
                "justify"
              ]
            ]
          },
          {
            "id": "quiz-text-space",
            "title": "So‘z oralig‘i va bo‘sh joylar — test",
            "questions": [
              {
                "q": "Matn tor qutida ham bir qatorda qolishi uchun nima yoziladi?",
                "options": [
                  "white-space: nowrap;",
                  "text-wrap: none;",
                  "white-space: pre-line;",
                  "word-spacing: 0;"
                ],
                "answer": 0,
                "why": "`nowrap` qatorga ko‘chirishni o‘chiradi."
              },
              {
                "q": "`white-space: pre;` nima qiladi?",
                "options": [
                  "Matnni bosh harf qiladi",
                  "Bo‘sh joylar va qator ko‘chirishlarni HTML dagidek saqlaydi",
                  "Matnni markazga qo‘yadi",
                  "So‘zlar orasini olib tashlaydi"
                ],
                "answer": 1,
                "why": "pre — preformatted: matn yozilganidek ko‘rinadi."
              },
              {
                "q": "So‘zlar orasidagi masofani qaysi xossa o‘zgartiradi?",
                "options": [
                  "letter-spacing",
                  "text-indent",
                  "line-height",
                  "word-spacing"
                ],
                "answer": 3,
                "why": "word — so‘z, spacing — oraliq."
              }
            ]
          }
        ]
      }
    ]
  },
  {
    "id": "text-shadow",
    "title": "Matn soyasi",
    "isNew": true,
    "blurb": "text-shadow bilan soya, xira soya, yorug‘lik effekti, bir nechta soya va matn hoshiyasi.",
    "thumb": "<b style=\"font:800 26px system-ui,sans-serif;color:#e0e7ff;text-shadow:2px 2px 0 #4f46e5,0 0 6px #6366f1\">S</b>",
    "sections": [
      {
        "id": "shadow-basics",
        "title": "Soya asoslari",
        "blurb": "Soyaning siljishi, rangi va xiraligi bo‘yicha amaliy mashqlar.",
        "steps": [
          {
            "id": "first-shadow",
            "title": "Birinchi soya",
            "kind": "practice",
            "learn": "<p>`text-shadow` matnga soya qo‘shadi. Birinchi qiymat gorizontal, ikkinchisi vertikal siljish. Rang yozilmasa, soya matn rangida bo‘ladi.</p>",
            "example": "h1 {\n  text-shadow: 3px 3px;\n}",
            "task": "<p>`.title` ga o‘ngga `2px`, pastga `2px` siljigan soya bering.</p>",
            "hint": "Ikki uzunlik yetarli.",
            "html": "<div class=\"workshop\"><h3 class=\"title\">Soyali sarlavha</h3></div>",
            "css": ".title {\n  color: #334155;\n  font-size: 28px;\n}\n",
            "checks": [
              [
                ".title",
                "same",
                "text-shadow",
                "2px 2px"
              ]
            ]
          },
          {
            "id": "colored",
            "title": "Rangli soya",
            "kind": "practice",
            "learn": "<p>Soya rangi qiymatlar oxirida (yoki boshida) yoziladi.</p>",
            "example": "h1 {\n  text-shadow: 2px 2px green;\n}",
            "task": "<p>`.title` soyasi `2px 2px` siljisin va `red` rangda bo‘lsin.</p>",
            "hint": "Ikki uzunlikdan keyin rangni yozing.",
            "html": "<div class=\"workshop\"><h3 class=\"title\">Qizil soya</h3></div>",
            "css": ".title {\n  color: #1e293b;\n  font-size: 28px;\n}\n",
            "checks": [
              [
                ".title",
                "same",
                "text-shadow",
                "2px 2px red"
              ]
            ]
          },
          {
            "id": "blurred",
            "title": "Xira soya",
            "kind": "practice",
            "learn": "<p>Uchinchi uzunlik — xiralik radiusi. U qancha katta bo‘lsa, soya shuncha yoyilib, yumshoq ko‘rinadi.</p>",
            "example": "h1 {\n  text-shadow: 2px 2px 8px gray;\n}",
            "task": "<p>`.title` soyasi `2px 2px`, xiraligi `5px`, rangi `red` bo‘lsin.</p>",
            "hint": "Tartib: gorizontal, vertikal, xiralik, rang.",
            "html": "<div class=\"workshop\"><h3 class=\"title\">Yumshoq soya</h3></div>",
            "css": ".title {\n  color: #1e293b;\n  font-size: 28px;\n  text-shadow: 2px 2px red;\n}\n",
            "checks": [
              [
                ".title",
                "same",
                "text-shadow",
                "2px 2px 5px red"
              ]
            ]
          },
          {
            "id": "glow",
            "title": "Yorug‘lik effekti",
            "kind": "practice",
            "learn": "<p>Siljish `0 0` bo‘lsa, soya matnning har tomoniga teng yoyiladi va yorug‘lik (neon) effekti hosil bo‘ladi.</p>",
            "example": ".sign {\n  text-shadow: 0 0 10px cyan;\n}",
            "task": "<p>Qorong‘i fondagi `.neon` yozuvi atrofida `#facc15` rangli, `8px` xiralikdagi yorug‘lik bo‘lsin (siljishsiz).</p>",
            "hint": "Ikkala siljish ham nol bo‘ladi.",
            "html": "<div class=\"workshop\">\n  <div class=\"board\"><p class=\"neon\">OCHIQ</p></div>\n</div>",
            "css": ".board {\n  background-color: #0f172a;\n  padding: 16px;\n}\n\n.neon {\n  color: white;\n  font-size: 28px;\n  font-weight: bold;\n}\n",
            "checks": [
              [
                ".neon",
                "same",
                "text-shadow",
                "0 0 8px #facc15"
              ]
            ]
          },
          {
            "id": "up-left",
            "title": "Chap yuqoriga soya",
            "kind": "practice",
            "learn": "<p>Manfiy siljish soyani chapga (gorizontal) yoki yuqoriga (vertikal) suradi.</p>",
            "example": "h2 {\n  text-shadow: -2px 0 blue;\n}",
            "task": "<p>`.stamp` soyasi chapga `3px` va yuqoriga `3px` siljisin, rangi `#94a3b8` bo‘lsin.</p>",
            "hint": "Ikkala siljish ham manfiy son.",
            "html": "<div class=\"workshop\"><p class=\"stamp\">MUHR</p></div>",
            "css": ".stamp {\n  color: #475569;\n  font-size: 30px;\n  font-weight: bold;\n}\n",
            "checks": [
              [
                ".stamp",
                "same",
                "text-shadow",
                "-3px -3px #94a3b8"
              ]
            ]
          },
          {
            "id": "quiz-shadow-basics",
            "title": "Soya asoslari — test",
            "questions": [
              {
                "q": "`text-shadow: 4px 2px 6px navy;` dagi `6px` nima?",
                "options": [
                  "Vertikal siljish",
                  "Gorizontal siljish",
                  "Xiralik radiusi",
                  "Shrift o‘lchami"
                ],
                "answer": 2,
                "why": "Tartib: gorizontal, vertikal, xiralik, rang."
              },
              {
                "q": "Yorug‘lik (neon) effekti uchun qaysi yozuv mos?",
                "options": [
                  "text-shadow: 0 0 8px yellow;",
                  "text-shadow: 8px 8px 0 yellow;",
                  "text-shadow: yellow;",
                  "text-shadow: 8px yellow;"
                ],
                "answer": 0,
                "why": "Siljish nol, xiralik katta bo‘lsa, soya matn atrofida teng yoyiladi."
              }
            ]
          }
        ]
      },
      {
        "id": "shadow-layers",
        "title": "Bir nechta soya",
        "blurb": "Soya qatlamlari, matn hoshiyasi va soya xatolari bo‘yicha amaliy mashqlar.",
        "steps": [
          {
            "id": "double-glow",
            "title": "Ikki rangli yorug‘lik",
            "kind": "practice",
            "learn": "<p>Bir nechta soya vergul bilan ajratib yoziladi. Birinchi yozilgan soya eng ustda chiziladi.</p>",
            "example": "h1 {\n  text-shadow:\n    0 0 4px white,\n    0 0 10px orange;\n}",
            "task": "<p>`.party` yozuviga ikkita soya bering: avval `0 0 3px #ff0000`, keyin `0 0 5px #0000ff`.</p>",
            "hint": "Soyalarni vergul bilan ajrating, tartibni saqlang.",
            "html": "<div class=\"workshop\"><p class=\"party\">Bayram kechasi</p></div>",
            "css": ".party {\n  color: white;\n  font-size: 30px;\n  font-weight: bold;\n  background-color: #1e1b4b;\n  padding: 12px;\n}\n",
            "checks": [
              [
                ".party",
                "same",
                "text-shadow",
                "0 0 3px #ff0000, 0 0 5px #0000ff"
              ]
            ]
          },
          {
            "id": "outline-text",
            "title": "Matn hoshiyasi",
            "kind": "practice",
            "learn": "<p>To‘rt tomonga 1px dan siljigan to‘rtta soya harflar atrofida ingichka hoshiya hosil qiladi.</p>",
            "example": ".title {\n  text-shadow:\n    -1px 0 navy,\n    0 1px navy,\n    1px 0 navy,\n    0 -1px navy;\n}",
            "task": "<p>`.outlined` oq harflari atrofida qora hoshiya bo‘lsin. Shu tartibda yozing: `-1px 0 black, 0 1px black, 1px 0 black, 0 -1px black`.</p>",
            "hint": "To‘rtta soya: chap, past, o‘ng, yuqori.",
            "html": "<div class=\"workshop\"><p class=\"outlined\">HOSHIYA</p></div>",
            "css": ".outlined {\n  color: white;\n  font-size: 34px;\n  font-weight: bold;\n}\n",
            "checks": [
              [
                ".outlined",
                "same",
                "text-shadow",
                "-1px 0 black, 0 1px black, 1px 0 black, 0 -1px black"
              ]
            ]
          },
          {
            "id": "poster",
            "title": "Afisha sarlavhasi",
            "kind": "practice",
            "learn": "<p>Aniq soya va keng yorug‘likni birlashtirib, chiroyli afisha sarlavhasini yasash mumkin.</p>",
            "example": "h1 {\n  text-shadow:\n    1px 1px 2px black,\n    0 0 12px gold;\n}",
            "task": "<p>`.poster` sarlavhasiga ikkita soya bering: `2px 2px 4px #000000` va `0 0 20px #38bdf8`.</p>",
            "hint": "Avval aniq soya, keyin yorug‘lik.",
            "html": "<div class=\"workshop\">\n  <div class=\"wall\"><h3 class=\"poster\">Kino kechasi</h3></div>\n</div>",
            "css": ".wall {\n  background-color: #334155;\n  padding: 16px;\n}\n\n.poster {\n  color: white;\n  font-size: 30px;\n}\n",
            "checks": [
              [
                ".poster",
                "same",
                "text-shadow",
                "2px 2px 4px #000000, 0 0 20px #38bdf8"
              ]
            ]
          },
          {
            "id": "fix-shadow",
            "title": "Ishlamayotgan soya",
            "kind": "debug",
            "learn": "<p>Soyada ikkala siljish ketma-ket yoziladi, rang esa ular orasiga emas, boshiga yoki oxiriga qo‘yiladi. Aks holda deklaratsiya bekor bo‘ladi.</p>",
            "example": "p {\n  text-shadow: 3px 3px gray;\n}",
            "task": "<p>Yozuv soyasi ko‘rinmayapti. Tuzating: `3px 3px` siljish, rangi `#64748b`.</p>",
            "hint": "Rang qayerda turganiga qarang.",
            "html": "<div class=\"workshop\"><p class=\"sign\">Kutubxona</p></div>",
            "css": ".sign {\n  color: #1e293b;\n  font-size: 30px;\n  text-shadow: 3px #64748b 3px;\n}\n",
            "checks": [
              [
                ".sign",
                "same",
                "text-shadow",
                "3px 3px #64748b"
              ]
            ]
          },
          {
            "id": "no-shadow",
            "title": "Soyani olib tashlash",
            "kind": "debug",
            "learn": "<p>`text-shadow` meros qilib olinadi: ota elementdagi soya ichki elementlarga ham o‘tadi. Uni o‘chirish uchun `none` yoziladi, `0` esa noto‘g‘ri qiymat.</p>",
            "example": ".price {\n  text-shadow: none;\n}",
            "task": "<p>Paneldagi narx soyasiz, aniq ko‘rinishi kerak, lekin u hali ham soyali. `.price` dagi xatoni tuzating.</p>",
            "hint": "Soyani o‘chiradigan kalit so‘zni yozing.",
            "html": "<div class=\"workshop\">\n  <div class=\"panel\">\n    <p>Kitob narxi: <span class=\"price\">25 000 so‘m</span></p>\n  </div>\n</div>",
            "css": ".panel {\n  font-size: 22px;\n  text-shadow: 2px 2px 3px #f59e0b;\n}\n\n.price {\n  font-weight: bold;\n  text-shadow: 0;\n}\n",
            "checks": [
              [
                ".price",
                "same",
                "text-shadow",
                "none"
              ],
              [
                ".panel",
                "same",
                "text-shadow",
                "2px 2px 3px #f59e0b"
              ]
            ]
          },
          {
            "id": "quiz-shadow-layers",
            "title": "Bir nechta soya — test",
            "questions": [
              {
                "q": "Bir nechta soya qanday ajratib yoziladi?",
                "options": [
                  "Nuqtali vergul bilan",
                  "Bo‘sh joy bilan",
                  "Vergul bilan",
                  "Har biri alohida text-shadow deklaratsiyasida"
                ],
                "answer": 2,
                "why": "Soyalar ro‘yxati vergul bilan ajratiladi; ikkinchi deklaratsiya birinchisini almashtiradi."
              },
              {
                "q": "Ota elementdan o‘tgan soyani ichki elementda qanday o‘chirish mumkin?",
                "options": [
                  "text-shadow: 0;",
                  "text-shadow: none;",
                  "text-shadow: off;",
                  "shadow: hidden;"
                ],
                "answer": 1,
                "why": "`none` — soya yo‘q degani."
              },
              {
                "q": "`text-shadow: -4px 0 gray;` soyani qayerga suradi?",
                "options": [
                  "Chapga",
                  "O‘ngga",
                  "Pastga",
                  "Yuqoriga"
                ],
                "answer": 0,
                "why": "Manfiy gorizontal siljish soyani chapga suradi."
              }
            ]
          }
        ]
      }
    ]
  }
];
if (typeof module !== "undefined") module.exports = expandedTopics;
