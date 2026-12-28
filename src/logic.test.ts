import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mergeFilms, parseFilms, serializeFilms, type Film } from './films.ts'
import { assignLanes, buildScale, endPosition, storyPeriods } from './scale.ts'
import { formatRange, parseYear } from './years.ts'

test('lecture des années', () => {
  assert.equal(parseYear('1944'), 1944)
  assert.equal(parseYear('-52'), -52)
  assert.equal(parseYear('52 av. J.-C.'), -52)
  assert.equal(parseYear('180 ap. J.-C.'), 180)
  assert.equal(parseYear('65 000 000 avant notre ère'), -65000000)
  assert.equal(parseYear('  '), null)
  for (const bad of ['0', 'hier', '19x4', '1939-1945']) assert.equal(parseYear(bad), undefined)
})

test('écriture des périodes', () => {
  assert.equal(formatRange(1939, 1945), '1939 – 1945')
  assert.equal(formatRange(-58, -52), '58 – 52 av. J.-C.')
  assert.equal(formatRange(-10, 14), '10 av. J.-C. – 14')
  assert.equal(formatRange(1944, null), '1944')
})

test("l'échelle est continue et croissante, de la préhistoire au futur", () => {
  const spans = [-65000000, -52, 180, 1944, 2049].map((y) => ({ start: y, end: y }))
  const scale = buildScale(storyPeriods(spans, 2026), spans, 1000, 1)
  const xs = [-65000000, -3300, -52, 180, 476, 1789, 1944, 2000, 2026, 2049].map(scale.x)
  for (let i = 1; i < xs.length; i++) assert.ok(xs[i] > xs[i - 1])
  assert.ok(xs[0] >= 0 && xs.at(-1)! <= scale.width)
})

test('les films qui se chevauchent changent de ligne', () => {
  const items = [{ x: 0, width: 100 }, { x: 50, width: 100 }, { x: 120, width: 50 }]
  assert.deepEqual(assignLanes(items, 10), [0, 1, 0])
})

test('sauvegarde, relecture et fusion', () => {
  const film: Film = {
    id: 'a', title: 'Gladiator', release: 2000, storyStart: 180, storyEnd: null, summary: 's', opinion: 'o',
    notes: [{ id: 'n', text: 'Commode', createdAt: '2026-01-01' }], createdAt: '2026-01-01', updatedAt: '2026-01-01',
  }
  assert.deepEqual(parseFilms(serializeFilms([film])), [film])
  const newer = { ...film, opinion: 'mieux', updatedAt: '2026-02-01' }
  assert.equal(mergeFilms([film], [newer])[0].opinion, 'mieux')
  assert.equal(mergeFilms([newer], [film])[0].opinion, 'mieux')
  assert.throws(() => parseFilms('{"x":1}'))
})

test('un récit s’arrête entre les dates qui encadrent sa fin', () => {
  const anchors = [{ year: 1939, top: 0, bottom: 50 }, { year: 1945, top: 80, bottom: 130 }, { year: 1955, top: 230, bottom: 280 }]
  assert.equal(endPosition(anchors, 1945, 300), 130)
  assert.equal(endPosition(anchors, 1950, 300), 180)
  assert.equal(endPosition(anchors, 1960, 300), 300)
})
