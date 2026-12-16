import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { recipes, supplies, stock, stepsFor, asDesign, formula, hasRecipe, moves } from '../src/content/recipes.ts'
import { recommendations } from '../src/content/salon.ts'

test('each style has a distinct formula, a stocked shade and a complete supply check', () => {
  assert.equal(recipes.length,28)
  assert.equal(new Set(recipes.map(r=>r.id)).size,recipes.length)
  assert.equal(new Set(recipes.map(r=>formula(asDesign(r)))).size,recipes.length)
  assert.equal(new Set(supplies.map(s=>s.id)).size,supplies.length)
  for (const r of recipes) {
    assert.equal(stock(r.needs[0]).color,r.color)
    assert.deepEqual(stepsFor(asDesign(r)),r.steps)
    for (const step of r.steps) assert.ok(moves[step],r.name)
    const paid=r.needs.filter(id=>stock(id).price>0)
    assert.ok(hasRecipe(r.id,paid),r.name)
    for(const item of paid) assert.equal(hasRecipe(r.id,paid.filter(id=>id!==item)),false,r.name+' requires '+item)
  }
  assert.equal(hasRecipe('unknown',[]),false)
})

test('wet magnetic polish, dry chrome and hand-built paw prints have different layer orders', () => {
  const steps=id=>stepsFor(asDesign(recipes.find(r=>r.id===id)))
  assert.deepEqual(steps('cat'),['stripe','cure','gloss'])
  assert.deepEqual(steps('chrome'),['cure','chrome','gloss'])
  assert.deepEqual(stepsFor(recommendations(['Cats'],'Christmas')[2]),['cure','pad','toes','gloss'])
  assert.deepEqual(steps('bloom'),['bloom','float','cure'])
})

test('the portable recipe book matches the game prices and layer sequences', () => {
  const guide=readFileSync(new URL('../docs/nail-recipes.md',import.meta.url),'utf8')
  for (const r of recipes) {
    const items=r.needs.map(stock).filter(s=>s.price)
    const cost=items.reduce((sum,s)=>sum+s.price,0)
    const list=items.map(s=>s.name+' ('+s.price+')').join(', ')||'Included'
    assert.ok(guide.includes('| '+r.name+' | '+formula(asDesign(r))+' | '+list+' | '+cost+' |'),r.name)
  }
})
