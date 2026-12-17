import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { loadCountries } from '../api/data.js';
import { buildGraph, doublyLandlocked } from '../lib/borders.js';

const CountriesContext = createContext(null);

export function CountriesProvider({ children }) {
  const [countries, setCountries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    loadCountries()
      .then((data) => {
        if (!cancelled) {
          setCountries(data);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message || 'Не удалось загрузить список стран');
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const value = useMemo(() => {
    const graph = buildGraph(countries);
    const byCode = new Map(countries.map((c) => [c.cca3, c]));
    const doubly = doublyLandlocked(countries);
    return {
      countries,
      graph,
      byCode,
      doubly,
      loading,
      error,
      reload: () => setAttempt((a) => a + 1),
    };
  }, [countries, loading, error]);

  return (
    <CountriesContext.Provider value={value}>
      {children}
    </CountriesContext.Provider>
  );
}

export function useCountries() {
  const ctx = useContext(CountriesContext);
  if (!ctx) {
    throw new Error('useCountries must be used inside CountriesProvider');
  }
  return ctx;
}
