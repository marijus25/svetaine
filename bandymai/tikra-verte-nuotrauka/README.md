# Tikra vertė: nuotrauka

1. **Skelbimo duomenys.** Telefone pirmiausia atveriama kamera, kompiuteryje rodomas QR kodas tam pačiam puslapiui. Iki aštuonių **to paties skelbimo** nuotraukų ar ekrano kopijų. Iš jų ištraukiami tik modelis, metai, rida ir skelbimo kaina. Neaiškūs ir prieštaringi duomenys paliekami patikslinti; pilnas OCR tekstas ir skelbimo kadrų atvaizdai nesaugomi.
2. **Automobilio išorė.** Po skelbimo duomenų galimi keturi šaltiniai: priekis, galas ir du šonai; tiesiogiai fotografuoti ar įkelti. Atpažinimas naršyklėje atskiria vieną aiškiai matomą automobilį nuo fono. Jei automobilio nėra, jis per smulkus, ar matyti kelios atskiros panašaus dydžio automobilio formos, prašomas kitas kadras. Užrašus, kurie uždengia kėbulą, patikimiau pašalinti pasirinkus originalią, švarią nuotrauką. Būklės ar defektų automatinis vertinimas neprijungtas.

**Kainos ribos.** Nors palikti kainos sąsajos komponentai, kainos įvertį rodo tik išgalvotas „Orion“ pavyzdys. Rinkos kainos nesiunčiamos ir neperskaičiuojamos pagal išorės nuotraukas.

[Tesseract.js](https://github.com/naptha/tesseract.js) (6.0.1) ir lietuvių OCR duomenys atsisiunčiami tik pradėjus bandymą. Automobiliui iškirpti prireikus atsisiunčiami [TensorFlow.js](https://github.com/tensorflow/tfjs) (4.22.0) ir [TensorFlow DeepLab Pascal](https://www.kaggle.com/models/tensorflow/deeplab/tfjs/pascal/1). Analizė vykdoma atskirai nuo puslapio sąsajos; nesiunčiamos nei nuotraukos, nei nuskaitytas tekstas. Nuotraukos neperduodamos tarp įrenginių ir užvėrus puslapį neišlieka.
