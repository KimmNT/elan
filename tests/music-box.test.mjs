import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Salon } from '../src/game/salon.ts'
import { defaultLook } from '../src/content/wardrobe.ts'
import { musicBoxPrice } from '../src/content/sound.ts'
import { sharedStore } from '../src/storage/progress.ts'
import { buyMusicBox, musicBoxOffered } from '../src/ui/music-box.ts'

const december = () => Date.UTC(2026, 11, 16)
function storage(value = null) {
  let raw = value && JSON.stringify(value)
  return { getItem: () => raw, setItem: (_, next) => { raw = next }, get raw() { return raw }, set raw(next) { raw = next } }
}
function open(store = storage(), cash = 500) {
  const game = new Salon(store, december)
  if (!game.state.look) assert.ok(game.setLook(defaultLook('female')))
  game.state.cash = cash
  assert.ok(game.save())
  return game
}
const here = { stillHere: () => true, stale: () => false }

test('the music box costs 120 coins and a new owner has none', () => {
  assert.equal(musicBoxPrice, 120)
  assert.equal(open().state.musicBox, false)
})

test('only the Décor store sells the music box, never the salon computer or another store', () => {
  assert.equal(musicBoxOffered('decor'), true)
  assert.equal(musicBoxOffered(undefined), false)
  assert.equal(musicBoxOffered('supply'), false)
  assert.equal(musicBoxOffered('fashion'), false)
})

test('buying charges once and saves coins, spent and the box in one write', () => {
  const store = storage()
  const game = open(store)
  const spent = game.state.spent
  assert.equal(buyMusicBox(game, here), 'bought')
  assert.equal(game.state.cash, 380)
  assert.equal(game.state.spent, spent + 120)
  assert.equal(game.state.musicBox, true)
  const saved = JSON.parse(store.raw)
  assert.equal(saved.version, 17)
  assert.equal(saved.state.cash, 380)
  assert.equal(saved.state.musicBox, true)
})

test('the page is told only after a purchase that saved', () => {
  let told = 0
  const tell = { ...here, bought: () => { told++ } }
  const store = storage()
  const game = open(store)
  assert.equal(buyMusicBox(game, tell), 'bought')
  assert.equal(buyMusicBox(game, tell), 'owned')
  assert.equal(told, 1)
  const broken = storage()
  const fails = open(broken)
  broken.setItem = () => { throw new Error('quota') }
  assert.equal(buyMusicBox(fails, tell), 'unsaved')
  assert.equal(told, 1)
})

test('a second press finds the box already owned and charges nothing', () => {
  const game = open()
  assert.equal(buyMusicBox(game, here), 'bought')
  assert.equal(buyMusicBox(game, here), 'owned')
  assert.equal(game.state.cash, 380)
})

test('too few coins refuses without a change', () => {
  const game = open(storage(), 119)
  assert.equal(buyMusicBox(game, here), 'coins')
  assert.equal(game.state.cash, 119)
  assert.equal(game.state.musicBox, false)
})

test('a lost claim or a stale save refuses before anything is charged or written', () => {
  const store = storage()
  const game = open(store)
  const bytes = store.raw
  assert.equal(buyMusicBox(game, { stillHere: () => false, stale: () => false }), 'lost')
  assert.equal(buyMusicBox(game, { stillHere: () => true, stale: () => true }), 'stale')
  assert.equal(store.raw, bytes)
  assert.equal(game.state.cash, 500)
  assert.equal(game.state.musicBox, false)
})

test('a failed write puts coins, spent and the box back', () => {
  const store = storage()
  const game = open(store)
  const before = { cash: game.state.cash, spent: game.state.spent }
  store.setItem = () => { throw new Error('quota') }
  assert.equal(buyMusicBox(game, here), 'unsaved')
  assert.equal(game.state.cash, before.cash)
  assert.equal(game.state.spent, before.spent)
  assert.equal(game.state.musicBox, false)
})

test('another page saving first makes the write fail and roll back', () => {
  const disk = storage()
  open(disk)
  const tracked = sharedStore(disk)
  const game = new Salon(tracked, december)
  const other = JSON.parse(disk.raw)
  other.state.cash = 499
  disk.raw = JSON.stringify(other)
  // The check passed a moment earlier; the tracked write still refuses over the newer save.
  assert.equal(buyMusicBox(game, here), 'unsaved')
  assert.equal(game.state.musicBox, false)
  assert.equal(JSON.parse(disk.raw).state.cash, 499)
})

test('the box is kept after a reload and through the night, and Start over removes it', () => {
  const store = storage()
  const game = open(store)
  assert.equal(buyMusicBox(game, here), 'bought')
  const reloaded = open(store, 380)
  assert.equal(reloaded.state.musicBox, true)
  assert.ok(reloaded.closeEarly())
  assert.equal(reloaded.sleep(), 'slept')
  assert.equal(reloaded.state.musicBox, true)
  reloaded.reset()
  assert.equal(reloaded.state.musicBox, false)
})

test('a version 15 save loads without a music box; a damaged flag rejects nothing else', () => {
  const game = open()
  const { musicBox, ...v15 } = structuredClone(game.state)
  const migrated = open(storage({ version: 15, state: v15 }))
  assert.equal(migrated.state.musicBox, false)
  assert.equal(migrated.state.cash, 500)
  const odd = open(storage({ version: 16, state: { ...v15, musicBox: 'yes' } }))
  assert.equal(odd.state.musicBox, false)
  assert.equal(odd.state.cash, 500)
})
