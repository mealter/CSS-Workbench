'use strict';
module.exports = {
  "week-1": {
    "id": "week-1",
    "title": "1-hafta testi",
    "questions": [
      {
        "id": "q1",
        "question": "CSS nima uchun ishlatiladi?",
        "options": [
          "Ma’lumotlar bazasini boshqarish uchun",
          "Veb-sahifaning tashqi ko‘rinishini bezash uchun",
          "Internetga ulanish uchun",
          "HTML faylini yaratish uchun"
        ],
        "answer": 1,
        "topic": "CSS asoslari"
      },
      {
        "id": "q2",
        "question": "HTML va CSS o‘rtasidagi asosiy farq nimada?",
        "options": [
          "CSS sahifa tuzilishini, HTML esa ranglarni belgilaydi.",
          "Ularning vazifasi bir xil.",
          "HTML faqat rasmlar uchun ishlatiladi.",
          "HTML sahifaning tuzilishini, CSS esa uning ko‘rinishini belgilaydi."
        ],
        "answer": 3,
        "topic": "CSS asoslari"
      },
      {
        "id": "q3",
        "question": "Tashqi CSS faylini HTML hujjatiga ulash uchun qaysi teg ishlatiladi?",
        "options": [
          "`<link>`",
          "`<script>`",
          "`<img>`",
          "`<div>`"
        ],
        "answer": 0,
        "topic": "CSS asoslari"
      },
      {
        "id": "q4",
        "question": "Quyidagi CSS qoidasida `color` nima deb ataladi?",
        "options": [
          "Selektor",
          "Qiymat",
          "Xossa",
          "HTML tegi"
        ],
        "answer": 2,
        "topic": "CSS sintaksisi",
        "code": "p {\n  color: blue;\n}"
      },
      {
        "id": "q5",
        "question": "Qaysi CSS qoidasi to‘g‘ri yozilgan?",
        "options": [
          "`p { color = red; }`",
          "`p { color: red; }`",
          "`p { color red; }`",
          "`p (color: red;)`"
        ],
        "answer": 1,
        "topic": "CSS sintaksisi"
      },
      {
        "id": "q6",
        "question": "Quyidagi kodda matn rangini belgilashga xalaqit berayotgan xato qaysi?",
        "options": [
          "`green` rang nomi noto‘g‘ri.",
          "Selektor oldidagi nuqta ortiqcha.",
          "Figurali qavslar noto‘g‘ri ishlatilgan.",
          "Tenglik belgisi o‘rniga ikki nuqta qo‘yilishi kerak."
        ],
        "answer": 3,
        "topic": "CSS sintaksisi",
        "code": ".title {\n  color = green;\n}"
      },
      {
        "id": "q7",
        "question": "Quyidagi kod nima uchun kutilgan natijani bermaydi?",
        "options": [
          "Qiymatning o‘lchov birligi ko‘rsatilmagan.",
          "`padding` xossasi mavjud emas.",
          "`.card` selektori noto‘g‘ri yozilgan.",
          "Padding qiymati har doim manfiy bo‘lishi kerak."
        ],
        "answer": 0,
        "topic": "CSS sintaksisi",
        "code": ".card {\n  padding: 20;\n}"
      },
      {
        "id": "q8",
        "question": "Quyidagi HTML elementini class orqali tanlash uchun qaysi selektor ishlatiladi?",
        "options": [
          "`#news`",
          "`news`",
          "`.news`",
          "`p.news-class`"
        ],
        "answer": 2,
        "topic": "CSS selektorlari",
        "code": "<p class=\"news\">Yangiliklar</p>"
      },
      {
        "id": "q9",
        "question": "Quyidagi elementni ID orqali tanlash uchun qaysi selektor to‘g‘ri?",
        "options": [
          "`#title`",
          "`.title`",
          "`title`",
          "`*title`"
        ],
        "answer": 0,
        "topic": "CSS selektorlari",
        "code": "<h1 id=\"title\">Bosh sahifa</h1>"
      },
      {
        "id": "q10",
        "question": "Quyidagi CSS qoidasi qaysi elementlarga ta’sir qiladi?",
        "options": [
          "Faqat `h1` elementlariga",
          "Faqat `h2` elementlariga",
          "Barcha HTML elementlariga",
          "Barcha `h1` va `h2` elementlariga"
        ],
        "answer": 3,
        "topic": "CSS selektorlari",
        "code": "h1, h2 {\n  color: red;\n}"
      },
      {
        "id": "q11",
        "question": "Quyidagi HTML kodida faqat menyu ichidagi havolalarni tanlash uchun qaysi selektor kerak?",
        "options": [
          "`a`",
          "`.menu a`",
          "`.menu`",
          "`#menu a`"
        ],
        "answer": 1,
        "topic": "CSS selektorlari",
        "code": "<div class=\"menu\">\n  <a href=\"#\">Bosh sahifa</a>\n  <a href=\"#\">Darslar</a>\n</div>\n\n<a href=\"#\">Batafsil</a>"
      },
      {
        "id": "q12",
        "question": "CSS kodida izoh yozishning to‘g‘ri usuli qaysi?",
        "options": [
          "`// Bu izoh`",
          "`<!-- Bu izoh -->`",
          "`/* Bu izoh */`",
          "`# Bu izoh`"
        ],
        "answer": 2,
        "topic": "CSS izohlari"
      },
      {
        "id": "q13",
        "question": "Quyidagi kod ishlatilganda matn qanday rangda bo‘ladi?",
        "options": [
          "Ko‘k",
          "Qizil",
          "Shaffof",
          "Qizil va ko‘k aralashmasi"
        ],
        "answer": 0,
        "topic": "CSS izohlari",
        "code": "p {\n  /* color: red; */\n  color: blue;\n}"
      },
      {
        "id": "q14",
        "question": "Rasmda A harfi bilan ko‘rsatilgan bo‘shliqni qaysi CSS xossasi boshqaradi?",
        "options": [
          "`border`",
          "`padding`",
          "`outline`",
          "`margin`"
        ],
        "answer": 3,
        "topic": "Tashqi bo‘shliq",
        "illustration": 14
      },
      {
        "id": "q15",
        "question": "Quyidagi kod elementning qaysi tomoniga tashqi bo‘shliq beradi?",
        "options": [
          "Yuqori tomoniga",
          "Chap tomoniga",
          "O‘ng tomoniga",
          "Pastki tomoniga"
        ],
        "answer": 1,
        "topic": "Tashqi bo‘shliq",
        "code": ".box {\n  margin-left: 30px;\n}"
      },
      {
        "id": "q16",
        "question": "Quyidagi kodda yuqori va pastki margin necha piksel bo‘ladi?",
        "options": [
          "25 piksel",
          "35 piksel",
          "10 piksel",
          "0 piksel"
        ],
        "answer": 2,
        "topic": "Tashqi bo‘shliq",
        "code": ".box {\n  margin: 10px 25px;\n}"
      },
      {
        "id": "q17",
        "question": "Kengligi belgilangan blok elementni o‘z konteyneri ichida gorizontal markazga joylashtirish uchun qaysi kod ishlatiladi?",
        "options": [
          "`margin: 0 auto;`",
          "`margin: auto 0;`",
          "`margin-left: 0;`",
          "`margin: center;`"
        ],
        "answer": 0,
        "topic": "Tashqi bo‘shliq"
      },
      {
        "id": "q18",
        "question": "Rasmda A harfi bilan ko‘rsatilgan masofani qaysi CSS xossasi yordamida o‘zgartirish mumkin?",
        "options": [
          "`margin`",
          "`outline`",
          "`border`",
          "`padding`"
        ],
        "answer": 3,
        "topic": "Ichki bo‘shliq",
        "illustration": 18
      },
      {
        "id": "q19",
        "question": "Quyidagi kod qanday natija beradi?",
        "options": [
          "Tugmaning to‘rt tomoniga 20 piksel tashqi bo‘shliq beradi.",
          "Tugmaning to‘rt tomoniga 20 piksel ichki bo‘shliq beradi.",
          "Tugma chegarasini 20 piksel qalinlashtiradi.",
          "Tugmaning faqat balandligini 20 piksel qiladi."
        ],
        "answer": 1,
        "topic": "Ichki bo‘shliq",
        "code": "button {\n  padding: 20px;\n}"
      },
      {
        "id": "q20",
        "question": "Quyidagi kodda chap tomondagi padding necha pikselga teng?",
        "options": [
          "10 piksel",
          "20 piksel",
          "40 piksel",
          "30 piksel"
        ],
        "answer": 2,
        "topic": "Ichki bo‘shliq",
        "code": ".card {\n  padding: 10px 20px 30px 40px;\n}"
      },
      {
        "id": "q21",
        "question": "Rasmda tugmaning matni uning chetlariga juda yaqin joylashgan. Bu muammoni qaysi xossa yordamida hal qilish mumkin?",
        "options": [
          "`padding`",
          "`margin`",
          "`outline`",
          "`background-repeat`"
        ],
        "answer": 0,
        "topic": "Ichki bo‘shliq",
        "illustration": 21
      },
      {
        "id": "q22",
        "question": "Fon rasmining takrorlanishini to‘xtatish uchun qaysi kod ishlatiladi?",
        "options": [
          "`background-repeat: none;`",
          "`background-repeat: stop;`",
          "`background-repeat: no;`",
          "`background-repeat: no-repeat;`"
        ],
        "answer": 3,
        "topic": "Fon takrorlanishi"
      },
      {
        "id": "q23",
        "question": "Rasmda fon rasmi faqat gorizontal yo‘nalishda takrorlangan. Qaysi qiymat ishlatilgan?",
        "options": [
          "`repeat-y`",
          "`repeat-x`",
          "`no-repeat`",
          "`repeat`"
        ],
        "answer": 1,
        "topic": "Fon takrorlanishi",
        "illustration": 23
      },
      {
        "id": "q24",
        "question": "Quyidagi CSS kodi fon rasmini qanday takrorlaydi?",
        "options": [
          "Faqat gorizontal yo‘nalishda.",
          "Gorizontal va vertikal yo‘nalishlarda.",
          "Faqat vertikal yo‘nalishda.",
          "Fon rasmi umuman takrorlanmaydi."
        ],
        "answer": 2,
        "topic": "Fon takrorlanishi",
        "code": ".banner {\n  background-repeat: repeat-y;\n}",
        "illustration": 24
      },
      {
        "id": "q25",
        "question": "`outline` va `border` o‘rtasidagi asosiy farq nima?",
        "options": [
          "`outline` joy egallamaydi, `border` esa quti o‘lchamini hisoblashda qatnashadi.",
          "`outline` faqat matnga qo‘llanadi.",
          "`border` faqat rasmlarga qo‘llanadi.",
          "Ular o‘rtasida hech qanday farq yo‘q."
        ],
        "answer": 0,
        "topic": "Tashqi kontur"
      },
      {
        "id": "q26",
        "question": "Qaysi kod elementga 3 piksel qalinlikdagi, uzluksiz, qizil tashqi kontur beradi?",
        "options": [
          "`outline: red;`",
          "`outline: 3px red;`",
          "`outline: 3 solid red;`",
          "`outline: 3px solid red;`"
        ],
        "answer": 3,
        "topic": "Tashqi kontur"
      },
      {
        "id": "q27",
        "question": "Rasmda elementning chegarasi bilan tashqi konturi orasidagi masofa A harfi bilan belgilangan. Bu masofani qaysi xossa boshqaradi?",
        "options": [
          "`outline-width`",
          "`outline-offset`",
          "`border-width`",
          "`margin`"
        ],
        "answer": 1,
        "topic": "Tashqi kontur",
        "illustration": 27
      },
      {
        "id": "q28",
        "question": "Quyidagi rasmda qanday chegara uslubi ishlatilgan?",
        "options": [
          "`solid`",
          "`double`",
          "`dashed`",
          "`dotted`"
        ],
        "answer": 2,
        "topic": "Chegara",
        "illustration": 28
      },
      {
        "id": "q29",
        "question": "Elementning faqat pastki tomoniga chegara berish uchun qaysi xossa ishlatiladi?",
        "options": [
          "`border-bottom`",
          "`border-left`",
          "`border-top`",
          "`border-right`"
        ],
        "answer": 0,
        "topic": "Chegara"
      },
      {
        "id": "q30",
        "question": "Quyidagi kodda chegara nima sababdan ko‘rinmayapti?",
        "options": [
          "`4px` qiymati juda kichik.",
          "`blue` rangini border uchun ishlatib bo‘lmaydi.",
          "`border-color` xossasi noto‘g‘ri yozilgan.",
          "Chegara uslubi (`border-style`) ko‘rsatilmagan."
        ],
        "answer": 3,
        "topic": "Chegara",
        "code": ".box {\n  border-width: 4px;\n  border-color: blue;\n}"
      }
    ]
  }
};
