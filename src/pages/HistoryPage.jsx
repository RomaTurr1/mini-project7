import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useCountries } from '../context/CountriesContext.jsx';
import { countryName } from '../lib/borders.js';
import { clearHistory, loadHistory } from '../lib/storage.js';

export function HistoryPage() {
  const { byCode } = useCountries();
  const [history, setHistory] = useState(() => loadHistory());

  const bestScore = history.reduce(
    (max, item) => (item.score > max ? item.score : max),
    0
  );

  const handleClear = () => {
    clearHistory();
    setHistory([]);
  };

  return (
    <div className="stack">
      <section className="card">
        <div className="section-head">
          <div>
            <h1>История игр</h1>
            <p className="muted">
              Последние 20 игр в этом браузере · Лучший результат:{' '}
              <strong>{bestScore} очков</strong>
            </p>
          </div>
          {history.length > 0 && (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={handleClear}
            >
              Очистить
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <div className="empty-state">
            <p className="muted">Пока нет сыгранных партий.</p>
            <Link to="/" className="btn btn-primary">
              Начать первую игру
            </Link>
          </div>
        ) : (
          <div className="history-table-wrap">
            <table className="history-table">
              <thead>
                <tr>
                  <th>Дата</th>
                  <th>Маршрут</th>
                  <th>Ходы / Оптимум</th>
                  <th>Подсказки</th>
                  <th>Итог</th>
                </tr>
              </thead>
              <tbody>
                {history.map((item) => {
                  const fromName = byCode.get(item.from)
                    ? countryName(byCode.get(item.from))
                    : item.from;
                  const toName = byCode.get(item.to)
                    ? countryName(byCode.get(item.to))
                    : item.to;
                  const dateText = item.date
                    ? new Date(item.date).toLocaleString('ru-RU', {
                        day: '2-digit',
                        month: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : '—';

                  return (
                    <tr key={item.id}>
                      <td>{dateText}</td>
                      <td>
                        <Link to={`/country/${item.from}`} className="link">
                          {fromName}
                        </Link>{' '}
                        →{' '}
                        <Link to={`/country/${item.to}`} className="link">
                          {toName}
                        </Link>
                      </td>
                      <td>
                        {item.steps} / {item.optimal ?? '—'}
                      </td>
                      <td>{item.hints ?? 0}</td>
                      <td>
                        {item.status === 'won' ? (
                          <strong className="ok-text">{item.score} очк.</strong>
                        ) : (
                          <span className="warn-text">Сдался</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
