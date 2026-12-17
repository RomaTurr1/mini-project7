# Через границы (Мини-проект № 7)

Веб-приложение на React (Vite + `react-router-dom` + `vitest`): игра-маршрут по сухопутным границам стран мира с поиском кратчайшего пути алгоритмом BFS.

## Вариант

- **Номер варианта:** 15 (выбран случайным образом)
- **Стартовая страна:** `DEU` — Германия
- **Задача варианта:** подсказка «тепло / холодно» — после каждого хода показывается, стало ли до цели меньше границ по сравнению с предыдущим положением.

## Реализованные возможности

- Маршруты: `/` (новая игра), `/play` (игровой процесс), `/country/:code` (карточка страны), `/history` (история последних 20 игр), `*` (страница 404).
- Контракт алгоритмов и редьюсера в `src/lib/borders.js` + юнит-тесты в `src/lib/borders.test.js`.
- **«Задание дня»**: детерминированный выбор цели от `DEU` по `dailyIndex(todayISO, n)`.
- **Бережные запросы**: `countries.json` загружается один раз за сессию (`loadCountries`), справка Википедии кешируется в `Map` (`getSummary`).
- **Сохранение игры и история**: активная партия и последние 20 игр сохраняются в `localStorage` с `JSON.parse` в `try/catch`.
- **«Поделиться результатом»**: копирование итога вида `DEU → NOR: 3 из 3, 1000 очков` в буфер обмена.
- **Продвинутый уровень**:
  - Режим «на время» (`scoreTimedGame`: −25 очков каждые 10 секунд);
  - Схема пройденного и кратчайшего пути на SVG по координатам `latlng` (`RouteMapSvg`);
  - Web Worker (`src/workers/diameterWorker.js`) для поиска самой далёкой пары стран в мире без зависания интерфейса.

## Запуск и проверка

```bash
npm install
npm run dev      # локальный сервер разработки
npm test         # запуск тестов Vitest
npm run build    # продакшн-сборка
```

## Журнал данных (проверка на реальных данных `world-countries@5.1.0`)

### (а) Несимметричные границы

Найдена **1** односторонняя связь:
- `LKA` (Шри-Ланка) содержит `IND` в `borders`, но у `IND` (Индия) отсутствует `LKA` в `borders`.

### (б) Страны, у которых в `capital` не одна столица

- **0 столиц (`capital: []`):** `ATA` (Антарктида), `BVT` (Остров Буве), `HMD` (Остров Херд и острова Макдональд), `MAC` (Макао), `UMI` (Внешние малые острова США).
- **3 столицы:** `BES` (Карибские Нидерланды: `["Kralendijk", "Oranjestad", "The Bottom"]`), `ZAF` (Южно-Африканская Республика: `["Pretoria", "Bloemfontein", "Cape Town"]`).

### (в) Проверка Википедии для маршрута «Задания дня» (`2026-12-17`)

Для варианта 15 (`DEU`) на `2026-12-17` индекс дня `90` из `135` достижимых стран:
- Маршрут: `DEU -> POL -> RUS -> NOR`
- Результаты запросов к `https://ru.wikipedia.org/api/rest_v1/page/summary/{title}`:
  - `DEU` (`Германия`) → title: `Германия`, `type: "standard"`
  - `POL` (`Польша`) → title: `Польша`, `type: "standard"`
  - `RUS` (`Россия`) → title: `Россия`, `type: "standard"`
  - `NOR` (`Норвегия`) → title: `Норвегия`, `type: "standard"`
- Страниц неоднозначности (`disambiguation`) и переименований на этом маршруте не встретилось (обработка `404` и `disambiguation` тем не менее реализована в `src/api/data.js`).

### Код, которым выполнялся поиск

```js
import {
  buildGraph,
  withinCrossings,
  dailyIndex,
  shortestPath,
  countryName,
} from './src/lib/borders.js';

const res = await fetch(
  'https://cdn.jsdelivr.net/npm/world-countries@5.1.0/countries.json'
);
const countries = await res.json();

// (а) Несимметричные границы
const byCode = new Map(countries.map((c) => [c.cca3, c]));
const asym = [];
for (const c of countries) {
  for (const b of c.borders || []) {
    const other = byCode.get(b);
    if (!other) asym.push([c.cca3, b, 'missing_target']);
    else if (!(other.borders || []).includes(c.cca3)) asym.push([c.cca3, b, 'one_way']);
  }
}
console.log('Asymmetric borders:', asym);

// (б) Столицы !== 1
const nonOneCap = countries
  .filter((c) => !Array.isArray(c.capital) || c.capital.length !== 1)
  .map((c) => ({ cca3: c.cca3, name: countryName(c), capital: c.capital }));
console.log('Non-1 capital:', nonOneCap);

// (в) Википедия для маршрута «Задания дня»
const graph = buildGraph(countries);
const reachable = withinCrossings(graph, 'DEU', 250);
const target = reachable[dailyIndex('2026-12-17', reachable.length)];
const route = shortestPath(graph, 'DEU', target);
for (const code of route) {
  const title = countryName(byCode.get(code));
  const wiki = await fetch(
    `https://ru.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`
  ).then((r) => r.json());
  console.log(code, title, wiki.title, wiki.type);
}
```
