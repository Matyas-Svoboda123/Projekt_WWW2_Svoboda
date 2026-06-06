# GameLog – Herní backlog tracker

## Popis struktury projektu

Projekt se skládá z pěti souborů. Soubor index.html obsahuje celou strukturu stránky, navigaci, tři stránky (Přehled, Můj seznam, Statistiky) a modal pro detail hry. Soubor style.css obsahuje veškeré styly, barvy, rozložení a responzivní rozložení pro desktop, tablet a mobil. Soubor app.js obsahuje veškerou logiku aplikace – volání RAWG API, práci s localStorage, vykreslování karet, filtrování, vyhledávání, správu backlogu a statistiky. Soubor manifest.json je konfigurace PWA s názvem a režimem zobrazení. Soubor sw.js je service worker který cachuje soubory a zajišťuje offline funkčnost.

## Seznam použitých API endpointů
 
Aplikace používá veřejné RAWG API z rawg.io.
 
Tento endpoint načítá hry pro hlavní stránku, seřazené podle Metacritic skóre. Volá se třikrát paralelně pro stránky 1, 2 a 3 aby se načetlo 60 her najednou.

GET https://api.rawg.io/api/games?key=API_KEY&ordering=-metacritic&metacritic=60,100&page_size=20&page=1

 
Tento endpoint se volá při psaní do vyhledávacího pole. Vrací až 8 výsledků které se zobrazí v dropdownu pod polem.

GET https://api.rawg.io/api/games?key=API_KEY&search=název_hry&page_size=8

 
Tento endpoint načítá detail konkrétní hry po kliknutí na kartu. Vrací popis hry který se zobrazí v modalu.

GET https://api.rawg.io/api/games/{id}?key=API_KEY


## Vysvětlení principu fungování jednotlivých částí

Při spuštění se zavolá RAWG API a načte se 60 her seřazených podle Metacritic skóre. Uživatel může kliknout na Načíst více a přidat dalších 20 her. Při psaní do vyhledávacího pole se po 350ms automaticky hledá přes RAWG API a výsledky se zobrazí v dropdownu pod polem.

Backlog se ukládá do localStorage v prohlížeči. Každá hra má uložený stav, hodnocení, poznámky a základní informace jako název, obrázek, žánry a platformy.

Aplikace má tři stránky. Na přehledu jsou karty všech her s filtry a vyhledáváním. Na stránce Můj seznam jsou pouze hry které jsi přidal, rozdělené podle stavu. Na statistikách jsou grafy žánrů, platforem, distribuce hodnocení a výpis všech poznámek s možností editace.

## Use-case diagram

```
Uživatel
   │
   ├── Vyhledá hru ──────────────► RAWG API
   │
   ├── Přidá hru do backlogu
   │     ├── nastaví stav (Hraju / Dohráno / Wishlist)
   │     ├── ohodnotí hvězdičkami
   │     └── napíše poznámku
   │                    │
   │                    ▼
   │              localStorage
   │
   ├── Prohlíží seznam her
   │     ├── filtruje podle žánru
   │     └── třídí podle názvu / hodnocení
   │
   └── Zobrazí statistiky
         ├── grafy žánrů a platforem
         └── přehled všech poznámek
```

## Stručný popis účelu aplikace

GameLog je webová aplikace kde si můžeš ukládat hry které hraješ, dohráls nebo chceš zahrát. Řeší problém hráčů kteří mají hry rozehrané na více platformách a nemají přehled o svém backlogu. Aplikace vše centralizuje na jednom místě bez nutnosti registrace.