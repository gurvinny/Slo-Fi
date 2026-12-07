// The parts of mutate.mjs that decide WHAT runs and what gets reported, kept
// pure so the unit suite can test them without running a single mutant.
// Author: gurvinny

/**
 * --staged, --only NAME (substring filter), --list-catalogues, and
 * --catalogues NAME... (every following word up to the next flag, matched
 * exactly). `catalogues` is null when the flag is absent, [] when it is given
 * with no names.
 */
export function parseArgs(args) {
  const out = { staged: args.includes('--staged'), list: args.includes('--list-catalogues'),
                only: null, catalogues: null }
  const o = args.indexOf('--only')
  if (o !== -1) out.only = args[o + 1] ?? null
  const c = args.indexOf('--catalogues')
  if (c !== -1) {
    out.catalogues = []
    for (const a of args.slice(c + 1)) {
      if (a.startsWith('--')) break
      out.catalogues.push(a)
    }
  }
  return out
}

/**
 * The catalogue stems to run, in on-disk order. --catalogues matches stems
 * exactly ("chrome" never pulls in "app-chrome") and reports every name that
 * matches nothing; --only keeps its substring behaviour.
 */
export function pickCatalogues(stems, { catalogues, only }) {
  if (catalogues) {
    const want = new Set(catalogues)
    return { picked: stems.filter((s) => want.has(s)), unknown: [...want].filter((n) => !stems.includes(n)) }
  }
  return { picked: only ? stems.filter((s) => s.includes(only)) : [...stems], unknown: [] }
}

/**
 * offload-json: every attempted mutant is a test; a survivor or a stale anchor
 * is a failure. One unit per catalogue, timed.
 */
export function offloadReport(results) {
  const units = {}
  let tests = 0, failed = 0
  for (const r of results) {
    const t = r.caught + r.allowed + r.survived + r.anchors
    const f = r.survived + r.anchors
    units[r.name] = { tests: t, failed: f, secs: r.secs }
    tests += t
    failed += f
  }
  return { tests, failed, skipped: 0, units }
}
