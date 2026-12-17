import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { flagUrl } from '../api/data.js';
import { useCountries } from '../context/CountriesContext.jsx';
import { countryName, crossings } from '../lib/borders.js';
import { clearActiveGame, loadActiveGame } from '../lib/storage.js';
import { getDailyTarget, todayISO, VARIANT } from '../lib/variant.js';

export function HomePage() {
  const { countries, graph, byCode, doubly, loading, error, reload } =
    useCountries();
  const navigate = useNavigate();

  const [fromCode, setFromCode] = useState(VARIANT.startCode);
  const [toCode, setToCode] = useState('FRA');
  const [fromQuery, setFromQuery] = useState('');
  const [toQuery, setToQuery] = useState('');
  const [timedMode, setTimedMode] = useState(false);

  const [savedGame, setSavedGame] = useState(() => loadActiveGame());
  const [workerState, setWorkerState] = useState({
    running: false,
    result: null,
    error: null,
  });

  const sortedCountries = useMemo(() => {
    return [...countries].sort((a, b) =>
      countryName(a).localeCompare(countryName(b), 'ru')
    );
  }, [countries]);

  const filterList = (query) => {
    const q = query.trim().toLowerCase();
    if (!q) return sortedCountries;
    return sortedCountries.filter((c) => {
      const ru = countryName(c).toLowerCase();
      const en = (c.name?.common || '').toLowerCase();
      const code = (c.cca3 || '').toLowerCase();
      return ru.includes(q) || en.includes(q) || code.includes(q);
    });
  };

  const fromOptions = useMemo(
    () => filterList(fromQuery),
    [sortedCountries, fromQuery]
  );
  const toOptions = useMemo(
    () => filterList(toQuery),
    [sortedCountries, toQuery]
  );

  const optimalCount = useMemo(() => {
    if (!fromCode || !toCode || fromCode === toCode) return null;
    return crossings(graph, fromCode, toCode);
  }, [graph, fromCode, toCode]);

  const dailyTarget = useMemo(
    () => getDailyTarget(graph, VARIANT.startCode),
    [graph]
  );

  const handleStart = (e) => {
    e.preventDefault();
    if (!fromCode || !toCode || fromCode === toCode) return;
    clearActiveGame();
    const params = new URLSearchParams({ from: fromCode, to: toCode });
    if (timedMode) params.set('timed', '1');
    navigate(`/play?${params.toString()}`);
  };

  const handleDaily = () => {
    if (!dailyTarget) return;
    clearActiveGame();
    const params = new URLSearchParams({
      from: VARIANT.startCode,
      to: dailyTarget,
      daily: '1',
    });
    if (timedMode) params.set('timed', '1');
    navigate(`/play?${params.toString()}`);
  };

  const handleRunWorker = () => {
    if (workerState.running || countries.length === 0) return;
    setWorkerState({ running: true, result: null, error: null });

    const worker = new Worker(
      new URL('../workers/diameterWorker.js', import.meta.url),
      { type: 'module' }
    );

    worker.onmessage = (event) => {
      const data = event.data;
      if (data?.error) {
        setWorkerState({ running: false, result: null, error: data.error });
      } else {
        setWorkerState({ running: false, result: data, error: null });
      }
      worker.terminate();
    };

    worker.onerror = (err) => {
      setWorkerState({
        running: false,
        result: null,
        error: err.message || 'Ошибка Web Worker',
      });
      worker.terminate();
    };

    worker.postMessage({ countries });
  };

  if (loading) {
    return (
      <div className="card status-card">
        <p>Загружаем карту границ (250 стран)...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="card error-card">
        <h2>Не удалось загрузить данные</h2>
        <p>{error}</p>
        <button type="button" className="btn btn-primary" onClick={reload}>
          Повторить попытку
        </button>
      </div>
    );
  }

  const fromCountry = byCode.get(fromCode);
  const toCountry = byCode.get(toCode);
  const dailyCountry = dailyTarget ? byCode.get(dailyTarget) : null;

  return (
    <div className="stack">
      <section className="card">
        <div className="section-head">
          <div>
            <h1>Новая игра</h1>
            <p className="muted">
              Доберитесь от стартовой страны до цели, переходя только по
              сухопутным границам.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-accent"
            onClick={handleDaily}
            disabled={!dailyTarget}
          >
            Задание дня ({todayISO()})
          </button>
        </div>

        {dailyCountry && (
          <div className="daily-preview">
            <span>
              Маршрут дня для варианта {VARIANT.number}:{' '}
              <strong>
                {VARIANT.startName} ({VARIANT.startCode}) →{' '}
                {countryName(dailyCountry)} ({dailyTarget})
              </strong>
            </span>
          </div>
        )}

        {savedGame && (
          <div className="resume-banner">
            <div>
              <strong>Есть незавершённая игра:</strong>{' '}
              {countryName(byCode.get(savedGame.game.from))} →{' '}
              {countryName(byCode.get(savedGame.game.to))} (шагов:{' '}
              {savedGame.game.path.length - 1})
            </div>
            <div className="btn-row">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => navigate('/play?resume=1')}
              >
                Продолжить
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  clearActiveGame();
                  setSavedGame(null);
                }}
              >
                Сбросить
              </button>
            </div>
          </div>
        )}

        <form onSubmit={handleStart} className="new-game-form">
          <div className="picker-grid">
            <div className="picker-box">
              <label htmlFor="from-search">Старт</label>
              <input
                id="from-search"
                type="text"
                className="input"
                placeholder="Поиск страны или кода (DEU, Германия)..."
                value={fromQuery}
                onChange={(e) => setFromQuery(e.target.value)}
              />
              <select
                aria-label="Стартовая страна"
                className="select"
                value={fromCode}
                onChange={(e) => setFromCode(e.target.value)}
              >
                {fromOptions.map((c) => (
                  <option key={c.cca3} value={c.cca3}>
                    {countryName(c)} ({c.cca3})
                  </option>
                ))}
              </select>
              {fromCountry && (
                <div className="selected-pill">
                  <img
                    src={flagUrl(fromCountry.cca2)}
                    alt={countryName(fromCountry)}
                    width="32"
                    height="22"
                  />
                  <span>{countryName(fromCountry)}</span>
                  <Link to={`/country/${fromCountry.cca3}`} className="link">
                    справка
                  </Link>
                </div>
              )}
            </div>

            <div className="picker-box">
              <label htmlFor="to-search">Цель</label>
              <input
                id="to-search"
                type="text"
                className="input"
                placeholder="Поиск страны или кода (FRA, Франция)..."
                value={toQuery}
                onChange={(e) => setToQuery(e.target.value)}
              />
              <select
                aria-label="Целевая страна"
                className="select"
                value={toCode}
                onChange={(e) => setToCode(e.target.value)}
              >
                {toOptions.map((c) => (
                  <option key={c.cca3} value={c.cca3}>
                    {countryName(c)} ({c.cca3})
                  </option>
                ))}
              </select>
              {toCountry && (
                <div className="selected-pill">
                  <img
                    src={flagUrl(toCountry.cca2)}
                    alt={countryName(toCountry)}
                    width="32"
                    height="22"
                  />
                  <span>{countryName(toCountry)}</span>
                  <Link to={`/country/${toCountry.cca3}`} className="link">
                    справка
                  </Link>
                </div>
              )}
            </div>
          </div>

          <div className="route-status-row">
            {fromCode === toCode ? (
              <span className="warn-text">
                Выберите две разные страны.
              </span>
            ) : optimalCount === null ? (
              <span className="warn-text">
                По суше не добраться: страны не соединены сухопутными границами.
              </span>
            ) : (
              <span className="ok-text">
                Путь существует · минимум границ: <strong>{optimalCount}</strong>
              </span>
            )}
          </div>

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={timedMode}
              onChange={(e) => setTimedMode(e.target.checked)}
            />
            <span>
              Режим «на время» (−25 очков каждые 10 секунд)
            </span>
          </label>

          <div className="btn-row">
            <button
              type="submit"
              className="btn btn-primary"
              disabled={fromCode === toCode}
            >
              Начать игру
            </button>
          </div>
        </form>
      </section>

      <section className="card">
        <h2>Вариант {VARIANT.number}: {VARIANT.taskTitle}</h2>
        <p className="muted">{VARIANT.taskDescription}</p>
        <div className="doubly-box">
          <strong>Дважды без выхода к морю ({doubly.length}):</strong>{' '}
          {doubly.map((code) => (
            <Link key={code} to={`/country/${code}`} className="chip-link">
              {countryName(byCode.get(code))} ({code})
            </Link>
          ))}
        </div>
      </section>

      <section className="card">
        <div className="section-head">
          <div>
            <h2>Самая далёкая пара стран (Web Worker)</h2>
            <p className="muted">
              Поиск диаметра графа по всем странам мира выполняется в фоновом
              потоке без зависания интерфейса.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleRunWorker}
            disabled={workerState.running}
          >
            {workerState.running ? 'Считаем в Web Worker...' : 'Найти пару'}
          </button>
        </div>

        {workerState.error && (
          <p className="warn-text">{workerState.error}</p>
        )}

        {workerState.result && (
          <div className="worker-result">
            <p>
              <strong>
                {countryName(byCode.get(workerState.result.from))} (
                {workerState.result.from}) →{' '}
                {countryName(byCode.get(workerState.result.to))} (
                {workerState.result.to})
              </strong>{' '}
              — {workerState.result.distance} границ
            </p>
            <p className="muted small">
              Путь: {workerState.result.path.join(' → ')}
            </p>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                clearActiveGame();
                navigate(
                  `/play?from=${workerState.result.from}&to=${workerState.result.to}`
                );
              }}
            >
              Сыграть этот маршрут
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
