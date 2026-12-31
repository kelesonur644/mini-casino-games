# Şans Kulübü

Tarayıcıda çalışan, Türkçe arayüzlü mini oyun salonu. Slot, blackjack, rulet ve beş kart pokeri içerir. Oyunlar tek başına ve yalnızca sanal jetonlarla oynanır; gerçek para, bahis hizmeti veya ödeme sistemi yoktur.

## Çalıştırma

`index.html` dosyasını tarayıcıda açabilir veya proje klasöründe basit bir yerel sunucu başlatabilirsin:

```sh
python3 -m http.server 8000
```

Ardından `http://localhost:8000` adresine git. Bakiye tarayıcının `localStorage` alanında saklanır.

## Oyunlar

- **Slot:** İki veya üç aynı sembolle sanal jeton kazan.
- **Blackjack:** Krupiyeye karşı 21’e yaklaş; kart çek veya dur.
- **Rulet:** Kırmızı, siyah, tek, çift veya sıfıra bahis yap.
- **Beş kart poker:** En fazla üç kart değiştirip krupiyenin elini geç.

Her oyunda 10, 25, 50 veya 100 jetonluk bahis seçilebilir. Başlangıç bakiyesi 1.000 sanal jetondur.
