import { describe, it, expect } from 'vitest';
import miniCountries from './fixtures/mini.json';
import {
  buildGraph,
  shortestPath,
  crossings,
  withinCrossings,
  doublyLandlocked,
  countryName,
  dailyIndex,
  scoreGame,
  scoreTimedGame,
  initialGame,
  gameReducer,
} from './borders.js';

describe('borders.js contract', () => {
  const graph = buildGraph(miniCountries);

  it('buildGraph builds symmetric adjacency lists sorted alphabetically and drops unknown codes', () => {
    const custom = [
      { cca3: 'AAA', borders: ['BBB', 'ZZZ'] },
      { cca3: 'BBB', borders: [] }, // asymmetric in input
      { cca3: 'CCC' }, // no borders field
    ];
    const g = buildGraph(custom);
    expect(g.get('AAA')).toEqual(['BBB']);
    expect(g.get('BBB')).toEqual(['AAA']);
    expect(g.get('CCC')).toEqual([]);
    expect(g.has('ZZZ')).toBe(false);
  });

  it('shortestPath finds deterministic shortest path by alphabetical neighbor order', () => {
    expect(shortestPath(graph, 'KAZ', 'FRA')).toEqual([
      'KAZ',
      'RUS',
      'POL',
      'DEU',
      'FRA',
    ]);
  });

  it('shortestPath handles same country and unreachable/unknown codes', () => {
    expect(shortestPath(graph, 'DEU', 'DEU')).toEqual(['DEU']);
    expect(shortestPath(graph, 'KAZ', 'GBR')).toBeNull();
    expect(shortestPath(graph, 'KAZ', 'XXX')).toBeNull();
    expect(shortestPath(graph, 'XXX', 'XXX')).toBeNull();
  });

  it('crossings returns border count or null', () => {
    expect(crossings(graph, 'KAZ', 'FRA')).toBe(4);
    expect(crossings(graph, 'KAZ', 'KAZ')).toBe(0);
    expect(crossings(graph, 'KAZ', 'GBR')).toBeNull();
  });

  it('withinCrossings returns sorted reachable codes within k borders excluding start', () => {
    expect(withinCrossings(graph, 'KAZ', 1)).toEqual([
      'CHN',
      'KGZ',
      'RUS',
      'TKM',
      'UZB',
    ]);
    expect(withinCrossings(graph, 'KAZ', 0)).toEqual([]);
    expect(withinCrossings(graph, 'XXX', 2)).toEqual([]);
  });

  it('doublyLandlocked finds countries whose neighbors are all landlocked', () => {
    // In miniCountries, LIE has all neighbors (AUT, CHE) present and landlocked
    expect(doublyLandlocked(miniCountries)).toEqual(['LIE']);

    // Custom subset where only LIE and UZB have all-landlocked neighbors
    const custom = [
      { cca3: 'LIE', landlocked: true, borders: ['AUT', 'CHE'] },
      { cca3: 'AUT', landlocked: true, borders: ['LIE', 'CHE', 'ITA'] },
      { cca3: 'CHE', landlocked: true, borders: ['LIE', 'AUT', 'ITA'] },
      { cca3: 'ITA', landlocked: false, borders: ['AUT', 'CHE'] },
      { cca3: 'UZB', landlocked: true, borders: ['KAZ', 'KGZ'] },
      { cca3: 'KAZ', landlocked: true, borders: ['UZB', 'RUS'] },
      { cca3: 'KGZ', landlocked: true, borders: ['UZB', 'CHN'] },
      { cca3: 'CHN', landlocked: false, borders: ['KGZ'] },
      { cca3: 'RUS', landlocked: false, borders: ['KAZ'] },
    ];
    expect(doublyLandlocked(custom)).toEqual(['LIE', 'UZB']);

    // Island with landlocked: true and no neighbors must be excluded
    const edge = [
      { cca3: 'ISL', landlocked: true, borders: [] },
      { cca3: 'AAA', landlocked: true, borders: ['BBB'] },
      { cca3: 'BBB', landlocked: false, borders: ['AAA'] },
    ];
    expect(doublyLandlocked(edge)).toEqual([]);
  });

  it('countryName falls back from Russian common to English common to cca3', () => {
    expect(
      countryName({
        cca3: 'DEU',
        name: { common: 'Germany' },
        translations: { rus: { common: 'Германия' } },
      })
    ).toBe('Германия');
    expect(countryName({ cca3: 'DEU', name: { common: 'Germany' } })).toBe(
      'Germany'
    );
    expect(countryName({ cca3: 'DEU' })).toBe('DEU');
  });

  it('dailyIndex computes charCode sum modulo n and returns -1 for n < 1', () => {
    expect(dailyIndex('2026-12-17', 0)).toBe(-1);
    expect(dailyIndex('2026-12-17', -5)).toBe(-1);
    const idx = dailyIndex('2026-12-17', 100);
    expect(idx).toBeGreaterThanOrEqual(0);
    expect(idx).toBeLessThan(100);
    expect(dailyIndex('2026-12-17', 100)).toBe(idx);
  });

  it('scoreGame calculates score with minimum 100 and returns 0 when unfinished', () => {
    expect(
      scoreGame({ finished: true, steps: 6, optimal: 4, hints: 1 })
    ).toBe(600);
    expect(
      scoreGame({ finished: true, steps: 4, optimal: 4, hints: 0 })
    ).toBe(1000);
    expect(
      scoreGame({ finished: true, steps: 20, optimal: 2, hints: 5 })
    ).toBe(100);
    expect(
      scoreGame({ finished: false, steps: 4, optimal: 4, hints: 0 })
    ).toBe(0);
  });

  it('scoreTimedGame deducts 25 points per 10 seconds with minimum 100', () => {
    expect(
      scoreTimedGame({
        finished: true,
        steps: 4,
        optimal: 4,
        hints: 0,
        elapsedSeconds: 25,
      })
    ).toBe(950);
    expect(
      scoreTimedGame({
        finished: false,
        steps: 4,
        optimal: 4,
        hints: 0,
        elapsedSeconds: 25,
      })
    ).toBe(0);
  });

  it('gameReducer handles START, MOVE, UNDO, HINT, GIVE_UP immutably and ignores invalid actions', () => {
    // Invalid START returns exact same reference
    expect(
      gameReducer(initialGame, { type: 'START', from: 'DEU', to: 'DEU' }, graph)
    ).toBe(initialGame);
    expect(
      gameReducer(initialGame, { type: 'START', from: 'DEU', to: 'XXX' }, graph)
    ).toBe(initialGame);

    const s1 = gameReducer(
      initialGame,
      { type: 'START', from: 'DEU', to: 'POL' },
      graph
    );
    expect(s1).toEqual({
      from: 'DEU',
      to: 'POL',
      path: ['DEU'],
      hints: 0,
      status: 'playing',
    });

    // UNDO at start does nothing (same ref)
    expect(gameReducer(s1, { type: 'UNDO' }, graph)).toBe(s1);

    // Invalid MOVE (not a neighbor) returns same ref
    expect(gameReducer(s1, { type: 'MOVE', to: 'KAZ' }, graph)).toBe(s1);

    // Valid MOVE to neighbor
    const s2 = gameReducer(s1, { type: 'MOVE', to: 'FRA' }, graph);
    expect(s2.path).toEqual(['DEU', 'FRA']);
    expect(s2.status).toBe('playing');

    // UNDO removes last move
    const s3 = gameReducer(s2, { type: 'UNDO' }, graph);
    expect(s3.path).toEqual(['DEU']);

    // HINT increments hints
    const s4 = gameReducer(s3, { type: 'HINT' }, graph);
    expect(s4.hints).toBe(1);

    // Winning MOVE
    const won = gameReducer(s4, { type: 'MOVE', to: 'POL' }, graph);
    expect(won.status).toBe('won');
    expect(won.path).toEqual(['DEU', 'POL']);

    // Actions after won are ignored (same ref)
    expect(gameReducer(won, { type: 'UNDO' }, graph)).toBe(won);
    expect(gameReducer(won, { type: 'HINT' }, graph)).toBe(won);
    expect(gameReducer(won, { type: 'GIVE_UP' }, graph)).toBe(won);
  });

  it('gameReducer handles GIVE_UP and ignores subsequent actions', () => {
    const s1 = gameReducer(
      initialGame,
      { type: 'START', from: 'DEU', to: 'FRA' },
      graph
    );
    const gaveUp = gameReducer(s1, { type: 'GIVE_UP' }, graph);
    expect(gaveUp.status).toBe('gaveup');
    expect(gameReducer(gaveUp, { type: 'MOVE', to: 'FRA' }, graph)).toBe(
      gaveUp
    );
  });
});
