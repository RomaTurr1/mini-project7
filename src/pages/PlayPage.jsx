import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { flagUrl } from '../api/data.js';
import { RouteMapSvg } from '../components/RouteMapSvg.jsx';
import { useCountries } from '../context/CountriesContext.jsx';
import {
  countryName,
  crossings,
  gameReducer,
  initialGame,
  scoreGame,
  scoreTimedGame,
  shortestPath,
} from '../lib/borders.js';
import {
  clearActiveGame,
  loadActiveGame,
  saveActiveGame,
  saveGameToHistory,
} from '../lib/storage.js';
import { VARIANT } from '../lib/variant.js';

export function PlayPage() {
  const { graph, byCode, loading, error } = useCountries();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [game, dispatch] = useReducer((state, action) => {
    if (action.type === 'RESTORE') return action.payload;
    if (action.type === 'RESET_AND_START') {
      return gameReducer(
        initialGame,
        { type: 'START', from: action.from, to: action.to },
        graph
      );
    }
    return gameReducer(state, action, graph);
  }, initialGame);

  const [timedMode, setTimedMode] = useState(
    searchParams.get('timed') === '1'
  );
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [hintCountry, setHintCountry] = useState(null);
  const [copied, setCopied] = useState(false);
  const savedHistoryRef = useRef(false);

  const queryFrom = searchParams.get('from');
  const queryTo = searchParams.get('to');
  const isResume = searchParams.get('resume') === '1';

  // Initialize or restore game once graph is ready
  useEffect(() => {
    if (loading || graph.size === 0) return;

    if (isResume) {
      const saved = loadActiveGame();
      if (saved && saved.game?.status === 'playing') {
        dispatch({ type: 'RESTORE', payload: saved.game });
        setTimedMode(Boolean(saved.timedMode));
        setElapsedSeconds(Number(saved.elapsedSeconds) || 0);
        savedHistoryRef.current = false;
        return;
      }
    }

    if (queryFrom && queryTo) {
      savedHistoryRef.current = false;
      setHintCountry(null);
      setCopied(false);
      setTimedMode(searchParams.get('timed') === '1');
      setElapsedSeconds(0);
      dispatch({ type: 'RESET_AND_START', from: queryFrom, to: queryTo });
      return;
    }

    if (game.status === 'idle') {
      const saved = loadActiveGame();
      if (saved && saved.game?.status === 'playing') {
        dispatch({ type: 'RESTORE', payload: saved.game });
        setTimedMode(Boolean(saved.timedMode));
        setElapsedSeconds(Number(saved.elapsedSeconds) || 0);
      }
    }
  }, [loading, graph, queryFrom, queryTo, isResume]);

  // Timer for timed mode
  useEffect(() => {
    if (!timedMode || game.status !== 'playing') return undefined;
    const id = setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [timedMode, game.status]);

  // Persist active game in localStorage on state changes
  useEffect(() => {
    if (game.status === 'playing') {
      saveActiveGame({
        game,
        timedMode,
        elapsedSeconds,
      });
    } else if (game.status === 'won' || game.status === 'gaveup') {
      clearActiveGame();
    }
  }, [game, timedMode, elapsedSeconds]);

  const optimalPath = useMemo(() => {
    if (!game.from || !game.to) return null;
    return shortestPath(graph, game.from, game.to);
  }, [graph, game.from, game.to]);

  const optimalSteps = optimalPath ? optimalPath.length - 1 : null;
  const stepsMade = Math.max(0, game.path.length - 1);

  const finalScore = useMemo(() => {
    if (game.status !== 'won' || optimalSteps === null) return 0;
    return timedMode
      ? scoreTimedGame({
          finished: true,
          steps: stepsMade,
          optimal: optimalSteps,
          hints: game.hints,
          elapsedSeconds,
        })
      : scoreGame({
          finished: true,
          steps: stepsMade,
          optimal: optimalSteps,
          hints: game.hints,
        });
  }, [game.status, game.hints, optimalSteps, stepsMade, timedMode, elapsedSeconds]);

  // Save finished game to history once
  useEffect(() => {
    if (
      (game.status === 'won' || game.status === 'gaveup') &&
      !savedHistoryRef.current &&
      game.from &&
      game.to
    ) {
      savedHistoryRef.current = true;
      saveGameToHistory({
        id: `${Date.now()}-${game.from}-${game.to}`,
        date: new Date().toISOString(),
        from: game.from,
        to: game.to,
        steps: stepsMade,
        optimal: optimalSteps,
        hints: game.hints,
        status: game.status,
        score: finalScore,
        timedMode,
        elapsedSeconds,
      });
    }
  }, [
    game.status,
    game.from,
    game.to,
    game.hints,
    stepsMade,
    optimalSteps,
    finalScore,
    timedMode,
    elapsedSeconds,
  ]);

  // Variant 15: "тепло / холодно" feedback after each move
  const warmColdFeedback = useMemo(() => {
    if (game.status !== 'playing' || game.path.length < 2 || !game.to) {
      return null;
    }
    const prevCode = game.path[game.path.length - 2];
    const currCode = game.path[game.path.length - 1];
    const prevDist = crossings(graph, prevCode, game.to);
    const currDist = crossings(graph, currCode, game.to);

    if (prevDist === null || currDist === null) return null;
    if (currDist < prevDist) {
      return {
        tone: 'warm',
        text: `Теплеет! До цели осталось ${currDist} гр. (было ${prevDist})`,
      };
    }
    if (currDist > prevDist) {
      return {
        tone: 'cold',
        text: `Холодает! До цели осталось ${currDist} гр. (было ${prevDist})`,
      };
    }
    return {
      tone: 'neutral',
      text: `Так же: до цели ${currDist} гр.`,
    };
  }, [graph, game.path, game.status, game.to]);

  if (loading) {
    return (
      <div className="card status-card">
        <p>Загружаем карту границ...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="card error-card">
        <p>{error}</p>
        <Link to="/" className="btn btn-primary">
          На главную
        </Link>
      </div>
    );
  }

  if (game.status === 'idle') {
    return (
      <div className="card">
        <h2>Игра не выбрана</h2>
        <p className="muted">
          Выберите стартовую и целевую страны на главной странице или запустите
          «Задание дня».
        </p>
        <Link to="/" className="btn btn-primary">
          Выбрать маршрут
        </Link>
      </div>
    );
  }

  const currentCode = game.path[game.path.length - 1];
  const currentCountry = byCode.get(currentCode);
  const targetCountry = byCode.get(game.to);
  const neighbors = graph.get(currentCode) || [];
  const unreachable = optimalPath === null;

  const handleHint = () => {
    const nextOptimal = shortestPath(graph, currentCode, game.to);
    dispatch({ type: 'HINT' });
    if (nextOptimal && nextOptimal.length > 1) {
      setHintCountry(nextOptimal[1]);
    }
  };

  const handleMove = (code) => {
    setHintCountry(null);
    dispatch({ type: 'MOVE', to: code });
  };

  const handleUndo = () => {
    setHintCountry(null);
    dispatch({ type: 'UNDO' });
  };

  const handleShare = async () => {
    const text =
      game.status === 'won'
        ? `${game.from} → ${game.to}: ${stepsMade} из ${optimalSteps}, ${finalScore} очков`
        : `${game.from} → ${game.to}: сдался на шаге ${stepsMade} (минимум ${optimalSteps})`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="stack">
      <section className="card">
        <div className="game-top-bar">
          <div className="route-summary">
            <span className="pill-label">Цель:</span>
            {targetCountry && (
              <Link to={`/country/${game.to}`} className="target-chip">
                <img
                  src={flagUrl(targetCountry.cca2)}
                  alt={countryName(targetCountry)}
                  width="28"
                  height="20"
                />
                <strong>
                  {countryName(targetCountry)} ({game.to})
                </strong>
              </Link>
            )}
          </div>
          <div className="stats-row">
            <span>Ходов: <strong>{stepsMade}</strong></span>
            <span>Подсказок: <strong>{game.hints}</strong></span>
            {timedMode && (
              <span>Время: <strong>{elapsedSeconds}с</strong></span>
            )}
          </div>
        </div>

        {unreachable && (
          <div className="warn-banner">
            <strong>По суше не добраться!</strong> Между странами{' '}
            {countryName(byCode.get(game.from))} и{' '}
            {countryName(targetCountry)} нет сухопутного пути.{' '}
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => navigate('/')}
            >
              Выбрать другую пару
            </button>
          </div>
        )}

        <div className="current-country-box">
          {currentCountry && (
            <>
              <img
                src={flagUrl(currentCountry.cca2)}
                alt={countryName(currentCountry)}
                width="80"
                height="54"
                className="flag-large"
              />
              <div>
                <div className="muted small">Вы сейчас здесь</div>
                <h1 className="current-title">
                  <Link to={`/country/${currentCode}`}>
                    {countryName(currentCountry)} ({currentCode})
                  </Link>
                </h1>
              </div>
            </>
          )}
        </div>

        {warmColdFeedback && (
          <div className={`variant-feedback ${warmColdFeedback.tone}`}>
            Вариант {VARIANT.number} (тепло/холодно): {warmColdFeedback.text}
          </div>
        )}

        {hintCountry && game.status === 'playing' && (
          <div className="hint-banner">
            Подсказка: следующий шаг по кратчайшему пути —{' '}
            <strong>
              {countryName(byCode.get(hintCountry))} ({hintCountry})
            </strong>
          </div>
        )}

        <div className="path-trail">
          <span className="muted small">Пройденный путь:</span>
          <div className="trail-chips">
            {game.path.map((code, i) => (
              <span key={`${code}-${i}`} className="trail-item">
                {i > 0 && <span className="arrow">→</span>}
                <Link to={`/country/${code}`} className="trail-code">
                  {countryName(byCode.get(code))} ({code})
                </Link>
              </span>
            ))}
          </div>
        </div>

        {game.status === 'playing' && !unreachable && (
          <>
            <div className="btn-row controls-row">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleUndo}
                disabled={game.path.length <= 1}
              >
                Отменить ход
              </button>
              <button
                type="button"
                className="btn btn-accent"
                onClick={handleHint}
              >
                Подсказка (−100)
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => dispatch({ type: 'GIVE_UP' })}
              >
                Сдаться
              </button>
            </div>

            <h2 className="neighbors-title">
              Соседние страны ({neighbors.length})
            </h2>
            {neighbors.length === 0 ? (
              <p className="muted">У этой страны нет сухопутных границ.</p>
            ) : (
              <div className="neighbors-grid">
                {neighbors.map((code) => {
                  const n = byCode.get(code);
                  const isTarget = code === game.to;
                  const isHinted = code === hintCountry;
                  return (
                    <button
                      key={code}
                      type="button"
                      className={`neighbor-btn ${isTarget ? 'is-target' : ''} ${
                        isHinted ? 'is-hinted' : ''
                      }`}
                      onClick={() => handleMove(code)}
                    >
                      {n && (
                        <img
                          src={flagUrl(n.cca2)}
                          alt={countryName(n)}
                          width="28"
                          height="20"
                        />
                      )}
                      <span>{n ? countryName(n) : code}</span>
                      <span className="code-tag">{code}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}

        {(game.status === 'won' || game.status === 'gaveup') && (
          <div className="result-panel">
            <h2>
              {game.status === 'won'
                ? `Победа! Очки: ${finalScore}`
                : 'Вы сдались (0 очков)'}
            </h2>

            <div className="paths-compare">
              <div className="compare-col">
                <h3>Ваш путь ({stepsMade} гр.)</h3>
                <div className="compare-list">
                  {game.path.map((code, idx) => (
                    <Link
                      key={`u-${code}-${idx}`}
                      to={`/country/${code}`}
                      className="chip-link"
                    >
                      {countryName(byCode.get(code))} ({code})
                    </Link>
                  ))}
                </div>
              </div>

              {optimalPath && (
                <div className="compare-col">
                  <h3>Кратчайший путь ({optimalSteps} гр.)</h3>
                  <div className="compare-list">
                    {optimalPath.map((code, idx) => (
                      <Link
                        key={`o-${code}-${idx}`}
                        to={`/country/${code}`}
                        className="chip-link"
                      >
                        {countryName(byCode.get(code))} ({code})
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {optimalPath && (
              <RouteMapSvg
                userPath={game.path}
                optimalPath={optimalPath}
                byCode={byCode}
              />
            )}

            <div className="btn-row">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleShare}
              >
                {copied ? 'Скопировано!' : 'Поделиться результатом'}
              </button>
              <Link to="/" className="btn btn-primary">
                Новая игра
              </Link>
              <Link to="/history" className="btn btn-ghost">
                История игр
              </Link>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
