/* Ariza kodu tablosu. G = konu: [aciliyet 1-3, elektriksel mi, ne olur, sebepler, kontroller] */
(function (g) {
'use strict';
const G = {
rail:[3,0,'Common rail’deki mazot basıncı beynin istediği değerde değil. Çekiş düşer, motor korumaya geçer ya da stop eder.',['Tıkalı mazot filtresi','Mazot hattında hava kaçağı','Enjektör geri dönüş kaçağı','Basınç/debi ayar valfi','Yüksek basınç pompası'],['Mazot filtresi en son ne zaman değişti, bak','El pompası ve şeffaf hortumda hava kabarcığı ara','Mazot kokusu veya sızıntı var mı bak','Enjektör geri dönüş testini yap','Canlı ekranda gaz verince rail basıncı yükseliyor mu izle']],
kacak:[3,0,'Beyin yakıt sisteminde kaçak algıladı. Yüksek basınçlı mazot tehlikelidir, yangın riski vardır.',['Yüksek basınç borusu veya rakoru','Enjektörden geri kaçak','Pompa contası'],['Motoru durdur, sızıntıyı motor kapalıyken ara','Çalışan motorda borulara elini yaklaştırma','Geri dönüş testini yap']],
railsen:[2,1,'Rail basınç sensörünün sinyali hatalı. Beyin gerçek basıncı bilemez; zor çalışma ve güç kaybı olur.',['Sensör soketi','Kablo kopuk veya kısa devre','Sensörün kendisi'],['Soketi sök, pas ve yağ var mı bak','Sensöre 5 V geliyor mu ölç','Motor dururken basınç sıfıra yakın olmalı']],
ayar:[2,1,'Yakıt basıncını ayarlayan valfin elektrik devresinde sorun var.',['Valf soketi','Kablo hasarı','Valf bobini'],['Pompa üstündeki soketi kontrol et','Bobin direncini ölç','Kabloda ezilme ara']],
enj:[3,1,'Bu silindirin enjektör devresinde hata var. Motor tekler, titrer veya hiç çalışmaz.',['Enjektör soketi','Enjektör kablosu','Enjektör','Beyindeki enjektör sürücüsü'],['Enjektörler çalışırken yüksek voltaj taşır, soketi motor kapalıyken sök','Sokette yağ ve pas ara','Hata aynı silindirde mi kalıyor, silip tekrar oku']],
denge:[2,0,'Bu silindir diğerlerinden farklı güç üretiyor. Beyin farkı kapatmaya çalışıyor ama sınırına geldi.',['Enjektör kirli veya aşınmış','Enjektör pulundan kaçak','Kompresyon düşük'],['Enjektör dibinde siyah kurum ve “çuf çuf” sesi ara','Geri dönüş testini yap','Kompresyon ölçtür']],
enjbes:[3,1,'Enjektörlerin ortak beslemesinde sorun var. Birden çok silindir aynı anda etkilenir.',['Tesisatta kısa devre','Bir enjektörde kısa devre','Beyin sürücüsü'],['Enjektör tesisatını gözle kontrol et','Enjektörleri motor kapalıyken tek tek ayırıp hatayı izle']],
tekleme:[2,0,'Motor teklemesi algılandı.',['Enjektör','Kompresyon kaybı','Yakıtta hava'],['Hangi silindir olduğuna bak','Enjektör dengesini kontrol et','Kompresyon ölçtür']],
maf:[2,1,'Hava ölçerin (MAF) sinyali hatalı. Siyah duman, güç kaybı ve EGR hatası yapabilir.',['Kirli veya bozuk hava ölçer','Soket teması','Ölçerden sonra hava kaçağı','Tıkalı hava filtresi'],['Hava filtresine bak','Emme hortumlarında yırtık ara','Soketi kontrol et','Gaz verince MAF değeri yükselmeli']],
map:[2,1,'Manifold/turbo basınç sensörünün sinyali hatalı.',['Sensör deliği kurumla tıkalı','Soket teması','Sensör'],['Sensörü söküp kurumunu temizle','Motor dururken değer hava basıncına eşit olmalı','Soketi kontrol et']],
baro:[1,1,'Hava basıncı sensörünün değeri hatalı. Bu sensör çoğu beyinde kartın üzerindedir.',['Beyin içi sensör','Sensör beslemesi'],['Kodu sil, geri geliyor mu izle','Değer deniz seviyesinde 100 kPa civarı olmalı, rakımla düşer']],
turboaz:[2,0,'Turbo yeterli basınç üretmiyor. Çekiş zayıflar.',['Patlak veya çıkmış turbo hortumu','Emiş kaçağı','Wastegate açık kalmış','Turbo yıpranmış'],['Turbo hortumlarında yağ izi ve yırtık ara','Gaz verince manifold basıncını canlı izle','Turbo milinde boşluk var mı baktır']],
turbocok:[3,0,'Turbo basıncı sınırı aştı. Uzun sürerse motora zarar verir.',['Wastegate sıkışmış','Kontrol hortumu çıkmış','Basınç sensörü yanlış okuyor'],['Aracı zorlama','Wastegate kolu serbest hareket ediyor mu bak','Vakum/basınç hortumlarını kontrol et']],
turbovalf:[2,1,'Turbo basınç kontrol devresinde elektriksel hata var.',['Kontrol valfi','Soket veya kablo'],['Bu motorun bazı sürümlerinde bu valf hiç yoktur, önce araçta var mı bak','Soketi ve kabloyu kontrol et']],
iat:[1,1,'Emme havası sıcaklık sensörünün sinyali hatalı. Bu sensör çoğu zaman hava ölçerin içindedir.',['Soket teması','Hava ölçer','Kablo'],['-40 °C görünüyorsa kablo açık, çok yüksekse kısa devre düşün','Soğuk motorda dış hava sıcaklığına yakın olmalı']],
su:[2,1,'Motor suyu sıcaklık sensörünün sinyali hatalı. Zor çalışma ve sürekli dönen fan yapabilir.',['Sensör','Soket teması','Su eksik, sensör havada kalmış'],['Su seviyesine motor soğukken bak','Soğuk motorda dış hava sıcaklığına yakın olmalı','Soketi kontrol et']],
termo:[1,0,'Motor beklenen sürede ısınmıyor. Yakıt tüketimi artar, kalorifer zayıf üfler.',['Termostat açık kalmış','Su eksik','Sıcaklık sensörü'],['Yolda sıcaklık 80 °C altına düşüyorsa termostatı değiştir']],
hararet:[3,0,'Motor aşırı ısındı. Devam etmek silindir kapağını yakabilir.',['Su eksik','Fan çalışmıyor','Termostat kapalı kalmış','Devirdaim pompası'],['Güvenli yerde hemen dur, motoru kapat','Soğumadan kapağı açma','Fan ve su seviyesine bak']],
mazotisi:[1,1,'Mazot sıcaklık sensörünün sinyali hatalı.',['Soket teması','Kablo','Sensör'],['Mazot hattındaki sensör soketine bak','Soğuk motorda hava sıcaklığına yakın olmalı']],
krank:[3,1,'Krank sensöründen doğru sinyal gelmiyor. Motor aniden stop edebilir ya da hiç çalışmaz.',['Krank sensörü','Kablo hasarı','Sinyal halkası kirli veya hasarlı'],['Marşta canlı ekranda devir görünüyor mu bak','Sensör ucunu metal tozundan temizle','Kabloyu gözle kontrol et']],
eksantrik:[2,1,'Eksantrik sensörünün sinyali hatalı. Uzun marş ve zor çalışma yapar.',['Sensör','Soket veya kablo','Sensör aralığı','Triger kayışı atlaması'],['Soketi kontrol et','Sorun kayış değişiminden sonra başladıysa triger ayarını kontrol ettir']],
kizdirma:[1,1,'Kızdırma (ısıtma) devresinde hata var. Soğukta zor çalışma ve ilk anda duman yapar.',['Kızdırma rölesi','Kızdırma bujisi','Röle sigortası veya kablosu'],['Kontak açılınca bujilere 12 V geliyor mu ölç','Her bujinin direncini ölç (genelde 1 ohm’un altı)','Sıcakken sorunsuzsa acil değildir']],
egr:[2,0,'EGR (egzoz geri dönüş) akışı hedeften farklı. Güç kaybı, duman ve düzensiz rölanti yapabilir.',['EGR valfi kurumlu veya sıkışmış','Hava ölçer yanlış okuyor','Emme kaçağı'],['EGR’yi söküp kurumunu temizle','Hava ölçeri de kontrol et','Kodu silip 50 km sonra tekrar oku']],
egrelk:[2,1,'EGR valfinin elektrik devresi veya konum sinyali hatalı.',['Soket teması','Valf motoru veya bobini','Kurumdan sıkışma'],['Soketi kontrol et','Valf serbest açılıp kapanıyor mu bak','Temizlikten sonra kodu sil']],
kelebek:[2,1,'Emme/EGR kelebeği devresinde hata var.',['Kelebek motoru','Soket','Kurum'],['Kelebek serbest dönüyor mu bak','Soketi kontrol et']],
kat:[1,0,'Katalizör beklenen kadar temizlemiyor.',['Katalizör yıpranmış','Egzoz kaçağı'],['Egzozda kaçak ara','Diğer kodlar varsa önce onları çöz']],
dpf:[2,0,'Partikül filtresi verimi veya basıncı uygun değil.',['Filtre dolu','Fark basınç sensörü'],['Bu motorun çoğu sürümünde partikül filtresi yoktur, önce araçta var mı bak','Fark basınç hortumlarını kontrol et']],
fan:[2,1,'Radyatör fanı devresinde hata var. Trafikte hararet yapabilir.',['Fan rölesi','Fan motoru','Fan direnci','Sigorta'],['Klimayı aç, fan dönmeli','Röle ve sigortayı kontrol et','Dururken su sıcaklığını canlı izle']],
isitici:[1,1,'Ek ısıtıcı (PTC) devresinde hata var. Kalorifer geç ısınır, sürüşü etkilemez.',['Isıtıcı rölesi','Isıtıcı','Kablo'],['Röle ve sigortaya bak']],
klima:[1,1,'Klima gaz basınç sensörü veya devresi hatalı. Klima devreye girmeyebilir.',['Klima gazı az','Sensör','Soket'],['Gaz miktarını ölçtür','Soketi kontrol et']],
hiz:[1,1,'Araç hız bilgisi hatalı. Hız göstergesi ve rölanti etkilenebilir.',['Hız sensörü','Kablo','ABS’den gelen bilgi'],['Yürürken canlı hız değeri gösterge ile uyuyor mu bak']],
pedal:[3,1,'Gaz pedalı sensöründeki iki sinyal birbiriyle uyuşmuyor ya da biri yok. Araç güvenlik için gücü kısar.',['Pedal sensörü','Soket teması','Kablo'],['Canlı ekranda pedala yavaşça bas, değer düzgün artmalı','Pedal soketini kontrol et','Çözmeden uzun yola çıkma']],
fren:[2,1,'Fren pedalı anahtarının sinyali tutarsız. Stop lambaları da etkilenebilir.',['Fren anahtarı','Anahtar ayarı','Soket'],['Stop lambaları yanıp sönüyor mu hemen bak','Pedal üstündeki anahtarı kontrol et']],
debriyaj:[1,1,'Debriyaj pedalı anahtarının sinyali hatalı.',['Debriyaj anahtarı','Anahtar ayarı'],['Pedal üstündeki anahtarı kontrol et']],
volt:[2,1,'Araç voltajı normal sınırın dışında. Düşük voltaj başka sahte kodlar da üretir.',['Zayıf akü','Şarj dinamosu','Gevşek kutup başı veya şase'],['Akü ekranındaki testi yap','Kutup başlarını temizle ve sık','Sonra kodları silip tekrar oku']],
role:[3,1,'Motor beynini besleyen ana röle devresinde hata var. Motor aniden stop edebilir.',['Ana röle','Sigorta','Kablo teması'],['Motor bölmesindeki röle ve sigortaları kontrol et']],
besv:[3,1,'Sensörlere giden 5 V besleme bozuk. Birçok sensör aynı anda hata verir.',['Bir sensör 5 V’u kısa devre ediyor','Tesisat hasarı','Beyin'],['Sensör soketlerini tek tek çıkar, 5 V geri geliyor mu ölç']],
ecu:[3,0,'Motor beyninin iç kontrolü hata verdi.',['Düşük akü voltajı','Yarım kalmış yazılım','Beyin arızası'],['Önce aküyü ve beyin beslemesini kontrol et','Kodu sil, geri gelirse beyin tamircisine göster']],
kodlama:[2,0,'Motor beyninin araç kodlaması yapılmamış veya eksik.',['Beyin değişmiş','Kodlama yarım kalmış'],['Peugeot teşhis cihazıyla (DiagBox) kodlama gerekir']],
immo:[3,1,'İmmobilizer (anahtar tanıma) hatası. Motor çalışmayabilir veya hemen stop eder.',['Anahtar çipi','Kontak anten halkası','BSI ile beyin haberleşmesi'],['Yedek anahtarla dene','Akü yeni bağlandıysa kontağı kapatıp 1 dakika bekle']],
can:[2,1,'Beyinler arasındaki haberleşme koptu.',['Akü zayıflamış veya sökülmüş','Haberleşme kablosu','Karşıdaki beyin'],['Aküyü kontrol et, kodu sil','Geri gelirse adı geçen beynin beslemesine bak']],
emis:[2,0,'Emilen hava miktarı ölçülenle uyuşmuyor.',['Emme kaçağı','Hava ölçer','EGR açık kalmış'],['Hava filtresinden manifolda kadar hortumları kontrol et','EGR ve hava ölçere bak']],
mazotsu:[3,0,'Mazotta su algılandı. Su, pompa ve enjektörleri bozar.',['Kötü mazot','Filtrede su birikmiş','Sensör'],['Filtrenin suyunu boşalt','Filtreyi değiştir']],
lamba:[1,1,'Göstergedeki bir uyarı lambasının devresinde hata var.',['Gösterge','Kablo'],['Kontak açılınca lamba yanıyor mu bak']],
guven:[3,0,'Beynin güvenlik denetimi hata buldu; yakıtı kesmiş veya gücü kısmış olabilir.',['Pedal sensörü','Krank sensörü','Beyin'],['Yanındaki diğer kodları önce çöz','Tekrar ederse beyni kontrol ettir']],
marj:[2,1,'Marş rölesi devresinde hata var.',['Röle','Kontak','Kablo'],['Marş basarken röle sesi geliyor mu dinle']],
sarj:[2,1,'Şarj dinamosu kontrol devresinde hata var.',['Dinamo','Kablo','Kayış'],['Akü ekranındaki testi yap']],
pompa:[2,1,'Yakıt pompası kontrol devresinde hata var.',['Röle veya sigorta','Pompa','Kablo'],['Bu motorun bazı sürümlerinde elektrikli pompa yoktur, önce araçta var mı bak','Röle ve sigortaya bak']],
sanz:[1,0,'Şanzıman sistemi arıza bildirdi.',['Şanzıman beyni'],['Araç düz vitesse bu kodu silip tekrar oku']]
};
/* kod|konu|ad   (U = ureticiye ozel, ad 2WZ-TV/DV4TD listesinden) */
const T = `P0001|ayar|Yakıt debi valfi devresi açık
P0002|ayar|Yakıt debi valfi akımı uygun değil
P0003|ayar|Yakıt debi valfi şaseye kısa
P0004|ayar|Yakıt debi valfi artıya kısa
P0045|turbovalf|Turbo basınç kontrol devresi
P0069|map|Manifold ve hava basıncı uyuşmuyor
P0087|rail|Rail basıncı çok düşük
P0088|rail|Rail basıncı çok yüksek
P0089|rail|Yakıt basınç regülatörü iyi çalışmıyor
P0090|ayar|Yakıt basınç valfi devresi
P0091|ayar|Yakıt basınç valfi devresi düşük
P0092|ayar|Yakıt basınç valfi devresi yüksek
P0093|kacak|Yakıt sisteminde büyük kaçak
P0094|kacak|Yakıt sisteminde küçük kaçak
P0095|iat|Emme havası sensörü 2 devresi
P0096|iat|Emme havası sensörü 2 değeri mantıksız
P0097|iat|Emme havası sensörü 2 düşük
P0098|iat|Emme havası sensörü 2 yüksek
P0100|maf|Hava ölçer devresi
P0101|maf|Hava ölçer değeri mantıksız
P0102|maf|Hava ölçer sinyali düşük
P0103|maf|Hava ölçer sinyali yüksek
P0104|maf|Hava ölçer sinyali kesik kesik
P0105|map|Manifold basınç sensörü devresi
P0106|map|Manifold/hava basıncı değeri mantıksız
P0107|map|Manifold/hava basıncı sinyali düşük
P0108|map|Manifold/hava basıncı sinyali yüksek
P0110|iat|Emme havası sensörü devresi
P0111|iat|Emme havası sensörü değeri mantıksız
P0112|iat|Emme havası sensörü düşük
P0113|iat|Emme havası sensörü yüksek
P0115|su|Motor suyu sensörü devresi
P0116|su|Motor suyu sensörü değeri mantıksız
P0117|su|Motor suyu sensörü düşük
P0118|su|Motor suyu sensörü yüksek
P0128|termo|Motor ısınmıyor (termostat)
P0180|mazotisi|Mazot sıcaklık sensörü devresi
P0181|mazotisi|Mazot sıcaklık değeri mantıksız
P0182|mazotisi|Mazot sıcaklık sensörü düşük
P0183|mazotisi|Mazot sıcaklık sensörü yüksek
P0190|railsen|Rail basınç sensörü devresi
P0191|railsen|Rail basınç sensörü değeri mantıksız
P0192|railsen|Rail basınç sensörü düşük
P0193|railsen|Rail basınç sensörü yüksek
P0200|enj|Enjektör devresi
P0201|enj|1. silindir enjektör devresi
P0202|enj|2. silindir enjektör devresi
P0203|enj|3. silindir enjektör devresi
P0204|enj|4. silindir enjektör devresi
P0215|role|Motor durdurma/ana röle devresi
P0217|hararet|Motor aşırı ısındı
P0222|pedal|Gaz pedalı sensörü 1. sinyal düşük
P0223|pedal|Gaz pedalı sensörü 1. sinyal yüksek
P0227|pedal|Gaz pedalı sensörü 2. sinyal düşük
P0228|pedal|Gaz pedalı sensörü 2. sinyal yüksek
P0230|pompa|Yakıt pompası devresi
P0234|turbocok|Turbo basıncı fazla
P0235|map|Turbo basınç sensörü devresi
P0236|map|Turbo basınç sensörü değeri mantıksız
P0237|map|Turbo basınç sensörü düşük
P0238|map|Turbo basınç sensörü yüksek
P0243|turbovalf|Wastegate valfi devresi
P0251|ayar|Pompa yakıt ölçüm kontrolü
P0261|enj|1. silindir enjektör devresi düşük
P0262|enj|1. silindir enjektör devresi yüksek
P0263|denge|1. silindir dengesi bozuk
P0264|enj|2. silindir enjektör devresi düşük
P0265|enj|2. silindir enjektör devresi yüksek
P0266|denge|2. silindir dengesi bozuk
P0267|enj|3. silindir enjektör devresi düşük
P0268|enj|3. silindir enjektör devresi yüksek
P0269|denge|3. silindir dengesi bozuk
P0270|enj|4. silindir enjektör devresi düşük
P0271|enj|4. silindir enjektör devresi yüksek
P0272|denge|4. silindir dengesi bozuk
P0299|turboaz|Turbo basıncı yetersiz
P0300|tekleme|Rastgele tekleme
P0301|tekleme|1. silindir tekliyor
P0302|tekleme|2. silindir tekliyor
P0303|tekleme|3. silindir tekliyor
P0304|tekleme|4. silindir tekliyor
P0335|krank|Krank sensörü devresi
P0336|krank|Krank sensörü sinyali mantıksız
P0337|krank|Krank sensörü sinyali düşük
P0338|krank|Krank sensörü sinyali yüksek
P0339|krank|Krank sensörü sinyali kesik kesik
P0340|eksantrik|Eksantrik sensörü devresi
P0341|eksantrik|Eksantrik sensörü sinyali mantıksız
P0342|eksantrik|Eksantrik sensörü sinyali düşük
P0343|eksantrik|Eksantrik sensörü sinyali yüksek
P0344|eksantrik|Eksantrik sensörü sinyali kesik kesik
P0380|kizdirma|Kızdırma devresi
P0381|kizdirma|Kızdırma lambası devresi
P0400|egr|EGR akışı
P0401|egr|EGR akışı yetersiz
P0402|egr|EGR akışı fazla
P0403|egrelk|EGR kontrol devresi
P0404|egrelk|EGR kontrolü sınır dışında
P0405|egrelk|EGR konum sensörü düşük
P0406|egrelk|EGR konum sensörü yüksek
P0409|egrelk|EGR konum sensörü devresi
P0420|kat|Katalizör verimi düşük
P0480|fan|Fan 1 kontrol devresi
P0481|fan|Fan 2 kontrol devresi
P0487|kelebek|EGR kelebeği devresi
P0488|kelebek|EGR kelebeği sınır dışında
P0489|egrelk|EGR kontrol devresi düşük
P0490|egrelk|EGR kontrol devresi yüksek
P0495|fan|Fan devri yüksek
P0500|hiz|Araç hız sensörü
P0501|hiz|Araç hız bilgisi mantıksız
P0504|fren|Fren anahtarı sinyalleri uyuşmuyor
P0513|immo|Yanlış immobilizer anahtarı
P0530|klima|Klima basınç sensörü devresi
P0532|klima|Klima basınç sensörü düşük
P0533|klima|Klima basınç sensörü yüksek
P0560|volt|Sistem voltajı
P0562|volt|Sistem voltajı düşük
P0563|volt|Sistem voltajı yüksek
P0571|fren|Fren anahtarı devresi
P0573|fren|Fren anahtarı devresi yüksek
P0600|can|Seri haberleşme hattı
P0601|ecu|Beyin yazılım toplamı hatalı
P0602|kodlama|Beyin programlama hatası
P0603|ecu|Beyin kalıcı bellek hatası
P0604|ecu|Beyin RAM hatası
P0605|ecu|Beyin ROM hatası
P0606|ecu|Beyin işlemci hatası
P0607|ecu|Beyin performans hatası
P0615|marj|Marş rölesi devresi
P0620|sarj|Dinamo kontrol devresi
P0627|pompa|Yakıt pompası kontrolü açık devre
P0641|besv|5 V sensör beslemesi A
P0651|besv|5 V sensör beslemesi B
P0658|besv|Aktüatör beslemesi A düşük
P0659|besv|Aktüatör beslemesi A yüksek
P0670|kizdirma|Kızdırma modülü kontrol devresi
P0671|kizdirma|1. silindir kızdırma bujisi
P0672|kizdirma|2. silindir kızdırma bujisi
P0673|kizdirma|3. silindir kızdırma bujisi
P0674|kizdirma|4. silindir kızdırma bujisi
P0683|kizdirma|Kızdırma modülü haberleşmesi
P0685|role|Beyin ana rölesi devresi
P0691|fan|Fan 1 devresi düşük
P0692|fan|Fan 1 devresi yüksek
P0693|fan|Fan 2 devresi düşük
P0694|fan|Fan 2 devresi yüksek
P0697|besv|5 V sensör beslemesi C
P0700|sanz|Şanzıman arıza bildirdi
P0704|debriyaj|Debriyaj anahtarı devresi
P0830|debriyaj|Debriyaj anahtarı A devresi
P2002|dpf|Partikül filtresi verimi düşük
P2100|kelebek|Kelebek motoru devresi açık
P2135|pedal|Kelebek/pedal sinyalleri uyuşmuyor
P2137|pedal|Gaz pedalı sinyalleri uyuşmuyor
P2141|kelebek|EGR kelebeği devresi düşük
P2142|kelebek|EGR kelebeği devresi yüksek
P2146|enjbes|Enjektör A grubu beslemesi açık
P2147|enjbes|Enjektör A grubu beslemesi düşük
P2148|enjbes|Enjektör A grubu beslemesi yüksek
P2149|enjbes|Enjektör B grubu beslemesi açık
P2263|turboaz|Turbo sistemi performansı
P2264|mazotsu|Mazotta su sensörü devresi
P2269|mazotsu|Mazotta su var
P2279|emis|Emme sisteminde kaçak
P2299|pedal|Fren ve gaz pedalı aynı anda basılı
P2413|egr|EGR sistemi performansı
U0001|can|Yüksek hızlı CAN hattı
U0100|can|Motor beyniyle haberleşme yok
U0121|can|ABS beyniyle haberleşme yok
U0122|can|ESP beyniyle haberleşme yok
U0140|can|BSI (gövde beyni) ile haberleşme yok
U0155|can|Gösterge paneliyle haberleşme yok
U0167|immo|İmmobilizer ile haberleşme yok
U0416|can|ESP beyninden geçersiz veri`;
const O = `P1113|rail|Rail basıncı çok düşük (kontrol sapması)
P1114|guven|Enjeksiyon elektriksel olarak kesildi
P1164|railsen|Rail basınç sensörü kayması
P1165|rail|Rail basıncı ile valf akımı uyuşmuyor
P1166|rail|Rail basıncı çok yüksek (kontrol sapması)
P1167|rail|Rail basıncı dalgalanıyor
P1169|enjbes|Piezo enjektör voltajı uygun değil
P1192|guven|Yakıt hidrolik olarak kesildi
P1197|enjbes|Piezo sürücü voltaj kontrolü
P1198|rail|Yakıt debisi yetersiz
P1210|ayar|Basınç kontrol valfi devresi açık
P1349|kizdirma|Kızdırma rölesi devresi artıya kısa
P1350|kizdirma|Kızdırma rölesi devresi açık veya şaseye kısa
P1351|kizdirma|Kızdırma rölesi çekmiyor
P1352|kizdirma|Kızdırma rölesi yapışık kalmış
P1366|enj|1. silindir piezo enjektör
P1367|enj|2. silindir piezo enjektör
P1368|enj|3. silindir piezo enjektör
P1369|enj|4. silindir piezo enjektör
P1403|isitici|Ek ısıtıcı 1 devresi
P1404|isitici|Ek ısıtıcı 2 devresi
P1459|egrelk|EGR konum bilgisi hatalı, valf sıkışmış olabilir
P1461|egrelk|EGR valf konumu sınır dışında
P1602|lamba|Kızdırma lambası devresi
P1606|lamba|Arıza lambası devresi
P1608|lamba|Hararet lambası devresi
P1613|kodlama|Beyin araç kodlaması yapılmamış
P1621|ecu|Beyin iç haberleşmesi
P1627|pedal|Pedal değeri mantıksız
P1630|hiz|Hız bilgisi mantıksız
P1641|enjbes|Piezo sürücü başlatılamadı
P1667|guven|Pedal 2. sinyal dönüşümü mantıksız
P1668|guven|Yakıt kesme mantıksız
P1669|guven|Motor devri mantıksız
P1672|guven|Azami devir denetimi
P1673|guven|Zamanlama denetimi`;
const M = {}; const yukle = (s, oz) => s.split('\n').forEach(l => { const [k, g_, ad] = l.split('|'); M[k] = { kod: k, konu: g_, ad, ozel: oz }; });
yukle(T, false); yukle(O, true);
const SIS = { P: 'Motor ve aktarma', C: 'Yürüyen aksam (ABS, direksiyon)', B: 'Gövde (airbag, klima, konfor)', U: 'Beyinler arası haberleşme' };
const ALT = { 0: 'Yakıt ve hava ölçümü', 1: 'Yakıt ve hava ölçümü', 2: 'Enjektör ve yakıt devresi', 3: 'Ateşleme / kızdırma / tekleme', 4: 'Emisyon (EGR, egzoz)', 5: 'Hız, rölanti, voltaj', 6: 'Motor beyni ve çıkışları', 7: 'Şanzıman', 8: 'Şanzıman' };
function bul(k) {
  const m = M[k];
  if (m) { const x = G[m.konu]; return { ...m, bilinen: true, sev: x[0], elektrik: !!x[1], ne: x[2], sebep: x[3], kontrol: x[4] }; }
  const oz = k[1] === '1' || (k[0] === 'P' && k[1] === '3'), alt = k[0] === 'P' && (k[1] === '0' || k[1] === '2') ? ALT[k[2]] : null;
  return { kod: k, bilinen: false, ozel: oz, sev: 2, elektrik: false, ad: alt || SIS[k[0]],
    ne: 'Bu kodun açıklaması tabloda yok, uydurma yorum yapmıyorum. Bölümü: ' + SIS[k[0]] + (alt ? ' / ' + alt : '') + '. ' + (oz ? 'Peugeot’ya özel bir kod.' : 'Genel OBD kodu.'), sebep: [], kontrol: ['Kodu not al', 'Silip tekrar oku; geri geliyorsa Peugeot teşhis cihazıyla (DiagBox) baktır'] };
}
const X = { bul, M, G }; if (typeof module !== 'undefined') module.exports = X; g.DTC = X;
})(typeof window !== 'undefined' ? window : globalThis);
