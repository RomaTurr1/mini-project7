import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { flagUrl, getSummary } from '../api/data.js';
import { useCountries } from '../context/CountriesContext.jsx';
import { countryName } from '../lib/borders.js';
import { VARIANT } from '../lib/variant.js';

export function CountryPage() {
  const { code } = useParams();
  const upperCode = (code || '').toUpperCase();
  const { graph, byCode, loading, error } = useCountries();

  const country = byCode.get(upperCode);
  const [wiki, setWiki] = useState(null);
  const [wikiLoading, setWikiLoading] = useState(false);

  useEffect(() => {
    if (!country) {
      setWiki(null);
      return;
    }

    let cancelled = false;
    setWikiLoading(true);
    const title = countryName(country);

    getSummary(title).then((data) => {
      if (!cancelled) {
        setWiki(data);
        setWikiLoading(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [country]);

  if (loading) {
    return (
      <div className="card status-card">
        <p>Загружаем данные о стране...</p>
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

  if (!country) {
    return (
      <div className="card">
        <h1>Страна «{upperCode}» не найдена</h1>
        <p className="muted">Проверьте трёхбуквенный код страны (cca3).</p>
        <Link to="/" className="btn btn-primary">
          На главную
        </Link>
      </div>
    );
  }

  const neighbors = graph.get(upperCode) || [];
  const capitals = Array.isArray(country.capital) ? country.capital : [];
  const capitalText = capitals.length > 0 ? capitals.join(', ') : 'Нет';

  return (
    <div className="stack">
      <section className="card">
        <div className="country-hero">
          <img
            src={flagUrl(country.cca2)}
            alt={countryName(country)}
            width="80"
            height="54"
            className="flag-large"
          />
          <div>
            <h1>
              {countryName(country)}{' '}
              <span className="muted">({country.cca3})</span>
            </h1>
            {country.name?.common &&
              country.name.common !== countryName(country) && (
                <div className="muted">{country.name.common}</div>
              )}
          </div>
        </div>

        <dl className="facts-grid">
          <div>
            <dt>Столица</dt>
            <dd>{capitalText}</dd>
          </div>
          <div>
            <dt>Часть света</dt>
            <dd>{country.region || '—'}</dd>
          </div>
          <div>
            <dt>Площадь</dt>
            <dd>
              {typeof country.area === 'number'
                ? `${country.area.toLocaleString('ru-RU')} км²`
                : '—'}
            </dd>
          </div>
          <div>
            <dt>Выход к морю</dt>
            <dd>{country.landlocked ? 'Нет (landlocked)' : 'Есть'}</dd>
          </div>
        </dl>

        <div className="btn-row">
          {upperCode !== VARIANT.startCode && (
            <Link
              to={`/play?from=${VARIANT.startCode}&to=${upperCode}`}
              className="btn btn-primary btn-sm"
            >
              Играть: {VARIANT.startCode} → {upperCode}
            </Link>
          )}
          <Link to="/" className="btn btn-ghost btn-sm">
            На главную
          </Link>
        </div>
      </section>

      <section className="card">
        <h2>Соседи по суше ({neighbors.length})</h2>
        {neighbors.length === 0 ? (
          <p className="muted">Сухопутных границ нет (островное государство).</p>
        ) : (
          <div className="neighbors-links">
            {neighbors.map((nCode) => {
              const n = byCode.get(nCode);
              return (
                <Link
                  key={nCode}
                  to={`/country/${nCode}`}
                  className="chip-link"
                >
                  {n && (
                    <img
                      src={flagUrl(n.cca2)}
                      alt={countryName(n)}
                      width="20"
                      height="14"
                    />
                  )}
                  <span>
                    {n ? countryName(n) : nCode} ({nCode})
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      <section className="card">
        <h2>Справка из Википедии</h2>
        {wikiLoading ? (
          <p className="muted">Загружаем краткую справку...</p>
        ) : wiki ? (
          <div className="wiki-box">
            {wiki.thumbnail && (
              <img
                src={wiki.thumbnail}
                alt={wiki.title}
                className="wiki-thumb"
              />
            )}
            <div>
              {wiki.status === 'disambiguation' && (
                <span className="badge-warn">Страница неоднозначности</span>
              )}
              <p>{wiki.extract}</p>
              {wiki.url && (
                <a
                  href={wiki.url}
                  target="_blank"
                  rel="noreferrer"
                  className="link"
                >
                  Читать в Википедии →
                </a>
              )}
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}
