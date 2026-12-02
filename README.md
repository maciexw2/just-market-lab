# Just Market Lab

Just Market Lab pokazuje historię notowań wybranego tickera, prognozę regresji grzbietowej i wyniki testów historycznych. Panel modelu przedstawia przedział niepewności na wykresie 3D. Aplikacja wyświetla też nagłówki z Yahoo Finance i układa z nich oraz z metryk krótki briefing.

**Projekt ma wyłącznie charakter edukacyjny i badawczy. Prognozy są szacunkami modelu. Żaden wynik ani komentarz w aplikacji nie stanowi porady finansowej.**

## Zrzuty ekranu

Panel AAPL pokazuje sześć miesięcy historii, prognozę na 14 sesji oraz porównanie błędu modelu z prognozą utrzymującą ostatnią cenę zamknięcia. Oba zrzuty pochodzą z trybu demonstracyjnego i pokazują dane syntetyczne.

![Panel AAPL z wykresem cen, prognozą na 14 sesji i wynikami backtestu](docs/screenshots/dashboard.webp)

Widok modelu pozwala obrócić wykres 3D i porównać przebieg prognozy z dolną i górną granicą przedziału 95%.

![Panel modelu z wykresem 3D i suwakiem obrotu](docs/screenshots/model.webp)

## Uruchomienie

Użyj Node.js 22 lub nowszego oraz npm.

```sh
npm ci
npm run dev
```

Otwórz [localhost:3000](http://localhost:3000). Wybierz ticker, okres historii (3M, 6M, 1Y lub 2Y) i horyzont prognozy (7, 14 lub 30 sesji). Przycisk **Model** prowadzi do opisu metody i obracanego wykresu 3D. Przycisk **News** prowadzi do nagłówków i linków do artykułów.

Żeby uruchomić tryb demonstracyjny ze zrzutów, zatrzymaj serwer i uruchom go z ustawieniem `MARKET_DEMO_MODE=true`.

```sh
MARKET_DEMO_MODE=true npm run dev
```

W trybie demonstracyjnym aplikacja generuje syntetyczne notowania dla wybranego tickera i pomija pobieranie nagłówków. Domyślny briefing działa na podstawie obliczonych metryk.

### Sprawdzenie typów i uruchomienie wersji produkcyjnej

```sh
npm run typecheck
npm run build
npm start
```

### Zmienne środowiskowe

Opcjonalnie skopiuj `.env.example` do `.env.local` i uruchom serwer ponownie.

| Zmienna | Znaczenie |
| --- | --- |
| `MARKET_DEMO_MODE` | Ustaw `true`, aby użyć danych syntetycznych i wyłączyć pobieranie aktualności. |
| `OPENROUTER_API_KEY` | Klucz potrzebny do trybu OpenRouter Free. Jest odczytywany na serwerze. |
| `OPENROUTER_FREE_MODEL` | Domyślnie `openrouter/free`. Można podać identyfikator modelu z sufiksem `:free`. |
| `OPENROUTER_HTTP_REFERER` | Opcjonalny adres aplikacji przekazywany do OpenRouter. |
| `OPENROUTER_APP_TITLE` | Opcjonalna nazwa aplikacji przekazywana do OpenRouter. |

## Architektura

Aplikacja używa Next.js App Router, React, TypeScript, Tailwind CSS i Recharts. Przeglądarka pobiera wyniki przez trzy trasy Next.js działające w Node.js. Obliczenia prognozy są rozdzielone od pobierania danych i od generowania briefingu.

| Katalog | Odpowiedzialność |
| --- | --- |
| `src/app` | Strona, style i trasy API |
| `src/components` | Wykresy, panel modelu, aktualności, tabele i briefing |
| `src/lib/market` | Pobieranie notowań i nagłówków, pamięć podręczna, dane demonstracyjne |
| `src/lib/forecast` | Budowa cech, regresja grzbietowa, przedziały i testy historyczne |
| `src/lib/llm` | Schemat danych briefingu, wybór dostawcy, Web Worker i tryb Fallback |
| `src/types` | Typy wymieniane między modułami |
| `public/tickers` | Lokalne pliki ikon tickerów |

### Trasy API

| Trasa | Wejście i wynik |
| --- | --- |
| `GET /api/forecast` | Parametry `symbol`, `lookback`, `horizon`. Zwraca sesje OHLCV, źródło danych, wskaźniki, prognozę i wyniki testów. Domyślne wartości to AAPL, 6M i 14 sesji. |
| `GET /api/news` | Wymaga parametru `symbol`. Zwraca tablicę `articles` z tytułami, wydawcami, godzinami publikacji, kategoriami i adresami artykułów. |
| `POST /api/ai-summary` | Przyjmuje metryki z `briefingInput()` i opcjonalnie do trzech nagłówków. Serwer waliduje JSON o rozmiarze do 4096 bajtów. Wynik zawiera `text`, `provider`, `latencyMs` i opcjonalne `reason`. |

```sh
curl 'http://localhost:3000/api/forecast?symbol=NVDA&lookback=6M&horizon=14'
curl 'http://localhost:3000/api/news?symbol=NVDA'
```

### Notowania i pamięć podręczna

Serwer pobiera dzienne ceny otwarcia, maksimum, minimum, zamknięcia i wolumen z Yahoo Finance przez bibliotekę `yahoo-finance2`. Pomija brakujące lub błędne świece, deduplikuje sesje i sortuje je według daty. Prognoza wymaga co najmniej 55 poprawnych sesji.

Notowania są przechowywane przez 15 minut w pamięci danego procesu, osobno dla każdej pary ticker–okres. Jednoczesne zapytania z tym samym kluczem współdzielą pobranie. Przy awarii źródła serwer może użyć zapisanej historii, której czas ważności minął najwyżej siedem dni wcześniej, albo wygenerować oznaczone dane syntetyczne. Dashboard pokazuje, z którego źródła pochodzi seria.

## Metoda prognozy

### Ceny i cechy

Jeśli każda sesja ma cenę skorygowaną, model skaluje tę serię tak, by jej ostatnia wartość odpowiadała ostatniej wyświetlanej cenie zamknięcia. W przeciwnym razie używa zwykłych cen zamknięcia. Wykres historyczny i tabela pokazują wartości OHLC przekazane przez źródło danych.

Dla sesji `t` celem modelu jest logarytmiczna stopa zwrotu następnej sesji. Cechy wejściowe to:

- Ostatnia logarytmiczna stopa zwrotu i średnia z pięciu takich stóp.
- Odchylenie ceny od średniej kroczącej SMA20 w ujęciu względnym.
- RSI14 według Wildera, przeskalowany względem poziomu 50.
- Różnica między MACD (EMA12 minus EMA26) a jego sygnałem EMA9, podzielona przez cenę.
- Odchylenie standardowe logarytmicznych zwrotów z 20 sesji. Na ekranie zmienność roczna to ta wartość pomnożona przez pierwiastek z 252.

### Dopasowanie i projekcja

Regresja grzbietowa używa do 252 par cech i wynikających z nich zwrotów po okresie rozgrzewki. Średnie i odchylenia do standaryzacji są obliczane na zbiorze treningowym danej iteracji. Współczynniki modelu otrzymują karę L2 o wartości 12. Wyraz wolny jest średnią zmiennej objaśnianej.

Jednodniowa estymata łączy 55% wyniku regresji i 25% średniego logarytmicznego zwrotu z ostatnich maksymalnie 60 sesji. Pozostałe 20% odpowiada założeniu zerowego zwrotu. Model ogranicza wynik do wartości bezwzględnej `max(0.001, 0.65 × dzienna zmienność)`. Przy mniej niż ośmiu wierszach treningowych bierze 35% średniego ostatniego zwrotu.

Każdy krok mnoży poprzednią cenę przez `exp(prognozowany logarytmiczny zwrot)`. Obliczona cena trafia do szeregu używanego do wyliczenia cech dla kolejnego kroku. Wykres 3D używa tych samych estymat i granic co główny wykres. Jego trzecia oś rozdziela dolną granicę, estymatę i górną granicę.

### Niepewność i test historyczny

Dla kroku `h` granice przybliżonego przedziału 95% powstają przez pomnożenie estymaty przez `exp(±1.96 × sigma × sqrt(h))`. Parametr `sigma` to maksimum z bieżącego dziennego odchylenia zwrotów, RMSE prognoz jednodniowych z maksymalnie 30 ostatnich iteracji i 0,001. Przedział jest punktowy. Jego pokrycie nie zostało skalibrowane.

Backtest odtwarza do 20 ostatnich punktów startowych, dla których znany jest wynik na końcu wybranego horyzontu. Model jest dopasowywany osobno w każdym punkcie, z użyciem cech i etykiet dostępnych do tej sesji. **MAE** to średni błąd bezwzględny, **RMSE** to pierwiastek ze średniego błędu kwadratowego. Aplikacja podaje też MAE prognozy bazowej, która utrzymuje cenę początkową przez cały horyzont.

Kolejne okna testowe mogą się nakładać. Daty prognozy pomijają weekendy, bez uwzględniania świąt konkretnej giełdy. Wyniki zależą od jakości notowań i założeń modelu. Zdarzenia takie jak publikacja wyników lub zmiana zarządu mogą wpłynąć na cenę.

## Aktualności i briefing

Serwer pobiera nagłówki Yahoo Finance dla wybranego tickera. Wybiera do sześciu artykułów z ostatnich 14 dni, uwzględniając wzmiankę o tickerze lub spółce i oznaczenia dostawcy. Usuwa duplikaty, a wyniki pokazuje od najnowszego. Kategorie, takie jak *Leadership* czy *Earnings*, wynikają z reguł sprawdzających słowa w tytule. Aplikacja sprawdza aktualności co pięć minut, gdy karta jest aktywna.

Briefing zestawia metryki rynku z maksymalnie trzema nagłówkami. LLM wybiera i porządkuje zdania przygotowane z danych wejściowych. Aplikacja akceptuje tylko identyfikatory tych zdań i zachowuje tytuły oraz wydawców w cytatach. Aktualności są kontekstem briefingu. Obliczenia cen i przedziałów korzystają z szeregu cenowego.

| Tryb | Działanie |
| --- | --- |
| Browser LLM | SmolLM2 działa w Web Workerze przez WebGPU i WebLLM. Pierwsze uruchomienie pobiera pliki modelu. Dane briefingu pozostają w przeglądarce. Generowanie można przerwać. |
| OpenRouter Free | Serwer wysyła metryki, wybrane publiczne nagłówki i dopuszczalne zdania do OpenRouter. |
| Fallback | Aplikacja składa briefing z reguł, bez uruchamiania LLM. To tryb domyślny i wynik zastępczy, np. po błędzie dostawcy, przekroczeniu limitu zapytań lub braku WebGPU. |

## Credits i kontakt

- Projekt **JustServices™**
- Discord **maciexw2**
- Wsparcie [serwer Discord JustServices](https://discord.gg/MMbjtFnTEr)

Grafiki tickerów pochodzą z TradingView. [Przykładowa strona instrumentu](https://www.tradingview.com/symbols/AMEX-SPY/)
