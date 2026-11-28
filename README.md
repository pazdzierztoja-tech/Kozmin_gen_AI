# 🎓 Kozminski Escape: Polowanie na ECTS

Modularna gra przeglądarkowa 2D w stylu **Modern Retro-Arcade**, osadzona na kampusie **Akademii Leona Koźmińskiego (ALK)** przy ul. Jagiellońskiej 57/59 w Warszawie.

Wcielasz się w studenta podczas gorącej sesji egzaminacyjnej. Twoim zadaniem jest przemierzanie korytarzy uczelni i zielonego Patio ALK, zebranie kompletu **30 punktów ECTS** oraz uniknięcie spotkania z nieustępliwym **Egzaminatorem**, który z każdym zdobytym punktem przyspiesza pościg.

---

## 📜 Zasady gry

1. **Cel rozgrywki**: Zbierz **30 punktów ECTS**, aby zaliczyć semestr (**„Zaliczony Semestr!”**).
2. **Strefy kampusu**: Plansza (`800 × 540`) odwzorowuje kluczowe punkty kampusu ALK:
   - **Aula A**
   - **Dziekanat**
   - **Patio ALK 🌿** (strefa centralna)
   - **Biblioteka**
   - **Lab Komputerowy**
3. **Egzaminator i Tryb Sesji Poprawkowej**: Egzaminator śledzi gracza po całym kampusie, przyspiesza wraz z liczbą zebranych ECTS i rzuca akademickie komentarze w komiksowych dymkach (w tym cytaty kierunkowe o DCF, SQL, modelach AI i audycie). Po zdobyciu **15 ECTS** na Patio ALK wchodzi drugi wykładowca — **Asystent z arkuszem poprawkowym**. Kontakt bez aktywnej tarczy kończy rozgrywkę ekranem porażki (**„Kampania Wrześniowa” – Ocena 2.0**).
4. **Tabela Rekordów (`localStorage`)**: Najlepszy czas ukończenia sesji (TOP 3) zapisuje się lokalnie w pamięci przeglądarki i jest widoczny bezpośrednio w menu startowym oraz na ekranie zwycięstwa.
5. **Sprint i Stamina**: Możesz przyspieszyć kosztem paska staminy, który automatycznie regeneruje się po puszczeniu sprintu.
6. **Przedmioty i Power-upy**:
   | Ikona | Przedmiot | Działanie |
   | :---: | :--- | :--- |
   | 📜 | **Punkty ECTS** | Zwiększa licznik ECTS (cel: 30 pkt = wygrana). |
   | ☕ | **Kawa z Patio ALK** | Odnawia staminę i daje **5 s** turbo-prędkości. |
   | 💻 | **Gemini AI** | Paraliżuje Egzaminatora i Asystenta (cyber-freeze) na **3,5 s**. |
   | 🪪 | **Legitymacja ALK (Tarcza)** | Absorbuje jedno trafienie wykładowcy. |
   | 🎯 | **Artyleria Dziekańska** | **3 ładunki** na start — odrzuca Egzaminatora (i Asystenta) do najdalszych sal i ogłusza na **4,5 s**. |
7. **Syntezator Audio 8-bit**: Wszystkie efekty dźwiękowe (`ects`, `coffee`, `shield`, `freeze`, `hit`, `win`, `artillery`) są generowane na żywo przez przeglądarkowe **Web Audio API** — bez żadnych zewnętrznych plików `.mp3` ani `.wav`.

---

## 🎮 Tabela sterowania (Komputery i Telefony)

| Akcja | 💻 Komputer (PC / Mac) | 📱 Telefon / Tablet (Dotyk) |
| :--- | :--- | :--- |
| **Ruch w górę** | `W` lub `↑` | Przycisk **▲** (D-Pad po lewej) |
| **Ruch w dół** | `S` lub `↓` | Przycisk **▼** (D-Pad po lewej) |
| **Ruch w lewo** | `A` lub `←` | Przycisk **◀** (D-Pad po lewej) |
| **Ruch w prawo** | `D` lub `→` | Przycisk **▶** (D-Pad po lewej) |
| **Sprint** | Przytrzymaj `Shift` lub `Spacja` | Przytrzymaj przycisk **⚡ SPRINT** (po prawej) |
| **Artyleria Dziekańska** | `R`, `E` lub przycisk **🎯 ARTYLERIA** w HUD | Przycisk **🎯 ARTYLERIA** (ekranowy lub w HUD) |
| **Pauza / Wznowienie** | `P` lub przycisk **⏸️** w HUD | Przycisk **⏸️** w HUD |
| **Wyciszenie dźwięku** | Przycisk **🔊 / 🔇** w HUD | Przycisk **🔊 / 🔇** w HUD |

> **Wskazówka (Mobile-First):** Ekranowe kontrolki dotykowe (`#mobile-controls`) pojawiają się automatycznie na urządzeniach mobilnych oraz ekranach o szerokości poniżej `768px`.

---

## 📂 Drzewo plików projektu

```text
kozminski-escape/
├── index.html          # Szkielet HTML5 (HUD, Canvas 800×540, dymek profesora, modale, D-Pad)
├── css/
│   └── style.css       # Identyfikacja wizualna ALK (granat & złoto), retro-arcade HUD, RWD
├── js/
│   ├── audio.js        # Syntezator Web Audio API (SoundSystem – dźwięki 8-bit w czystym JS)
│   └── game.js         # Silnik gry 2D (mapa kampusu, fizyka, kolizje, AI Egzaminatora, artyleria)
└── README.md           # Dokumentacja projektu, zasady gry i sterowanie
```

---

## 🚀 Jak uruchomić grę?

- **Bezpośrednio w przeglądarce**: otwórz plik `index.html` w Chrome, Edge, Firefox lub Safari.
- **Przez lokalny serwer deweloperski (Vite)**:
  ```bash
  npm install
  npm run dev
  ```
  Następnie otwórz adres `http://localhost:3000`.
