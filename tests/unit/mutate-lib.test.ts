// Author: gurvinny
//
// The mutation runner can be split by catalogue so several machines (or several
// slots on one) run catalogues side by side. Picking the wrong catalogues is the
// failure that matters here: a misspelt name that silently ran nothing, or a
// substring match that ran one catalogue twice, would report fewer (or doubled)
// mutants under a green exit. These tests drive the selection and the report
// directly, with no Vitest run inside, so they stay in the fast unit suite.
import { describe, it, expect } from 'vitest'
// @ts-expect-error -- plain .mjs build script, no types
import { parseArgs, pickCatalogues, offloadReport } from '../../scripts/mutate-lib.mjs'

const STEMS = ['app-chrome', 'chrome', 'contrast', 'theme-app', 'theme-eq']

describe('parseArgs', () => {
  it('takes every word after --catalogues up to the next flag', () => {
    expect(parseArgs(['--catalogues', 'chrome', 'contrast', '--staged']).catalogues)
      .toEqual(['chrome', 'contrast'])
  })

  it('leaves the default run alone', () => {
    const a = parseArgs([])
    expect(a.catalogues).toBeNull()
    expect(a.only).toBeNull()
    expect(a.list).toBe(false)
    expect(a.staged).toBe(false)
  })

  it('reads --only, --staged and --list-catalogues as before', () => {
    expect(parseArgs(['--only', 'theme']).only).toBe('theme')
    expect(parseArgs(['--staged']).staged).toBe(true)
    expect(parseArgs(['--list-catalogues']).list).toBe(true)
  })

  it('treats --catalogues with no names as an empty list, not as the default run', () => {
    expect(parseArgs(['--catalogues']).catalogues).toEqual([])
  })
})

describe('pickCatalogues', () => {
  it('matches --catalogues names exactly, never as substrings', () => {
    // "chrome" is a substring of "app-chrome": --only would run both.
    expect(pickCatalogues(STEMS, { catalogues: ['chrome'], only: null }))
      .toEqual({ picked: ['chrome'], unknown: [] })
  })

  it('names every unknown catalogue', () => {
    expect(pickCatalogues(STEMS, { catalogues: ['chrome', 'nope', 'theme'], only: null }).unknown)
      .toEqual(['nope', 'theme'])
  })

  it('runs a catalogue named twice once', () => {
    expect(pickCatalogues(STEMS, { catalogues: ['contrast', 'contrast'], only: null }).picked)
      .toEqual(['contrast'])
  })

  it('keeps --only as a substring filter', () => {
    expect(pickCatalogues(STEMS, { catalogues: null, only: 'theme' }).picked)
      .toEqual(['theme-app', 'theme-eq'])
  })

  it('keeps every catalogue in order by default', () => {
    expect(pickCatalogues(STEMS, { catalogues: null, only: null }).picked).toEqual(STEMS)
  })
})

describe('offloadReport', () => {
  it('counts every attempted mutant as a test and survivors plus stale anchors as failures', () => {
    const r = offloadReport([
      { name: 'chrome', caught: 5, allowed: 1, survived: 0, anchors: 0, secs: 12.5 },
      { name: 'contrast', caught: 2, allowed: 0, survived: 1, anchors: 1, secs: 4 },
    ])
    expect(r).toEqual({
      tests: 10,
      failed: 2,
      skipped: 0,
      units: {
        chrome: { tests: 6, failed: 0, secs: 12.5 },
        contrast: { tests: 4, failed: 2, secs: 4 },
      },
    })
  })

  it('reports an empty run as zero tests, so a run that picked nothing cannot pass', () => {
    expect(offloadReport([])).toEqual({ tests: 0, failed: 0, skipped: 0, units: {} })
  })
})
