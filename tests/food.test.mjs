import { test } from 'node:test'
import assert from 'node:assert/strict'
import { foods, foodById, bagSize, bagColumns, low, slowFactor, hungerRate, thirstRate } from '../src/content/food.ts'

test('the menus keep the original Phase 4 items and sell an energy drink at the café', () => {
  const menu = foods.map(f => [f.place, f.name, f.price, f.hunger, f.thirst, f.stamina ?? 0])
  assert.deepEqual(menu, [
    ['restaurant', 'Noodle soup', 8, 60, 10, 0],
    ['restaurant', 'Rice bowl', 7, 55, 0, 0],
    ['restaurant', 'Sandwich', 5, 35, 0, 0],
    ['cafe', 'Iced tea', 3, 0, 45, 0],
    ['cafe', 'Coffee', 4, 0, 40, 0],
    ['cafe', 'Fruit smoothie', 5, 10, 50, 0],
    ['cafe', 'Energy drink', 8, 0, 10, 40],
    ['cafe', 'Croissant', 3, 20, 0, 0],
  ])
})

test('every item restores something, has a unique id and a verb that fits what it mostly restores', () => {
  assert.equal(new Set(foods.map(f => f.id)).size, foods.length)
  for (const food of foods) {
    assert.ok(food.hunger + food.thirst + (food.stamina ?? 0) > 0, food.id)
    assert.equal(food.verb, food.thirst > food.hunger ? 'Drink' : 'Eat', food.id)
    assert.equal(foodById(food.id), food)
  }
  assert.equal(foodById('nope'), undefined)
})

test('the bag is 4 by 3 and the rates reach low in about 2.5 and 3.5 shifts', () => {
  assert.equal(bagSize, 12)
  assert.equal(bagColumns, 4)
  assert.equal(low, 25)
  assert.equal(slowFactor, 0.8)
  assert.equal(Math.round((100 - low) / thirstRate), 300)
  assert.equal(Math.round((100 - low) / hungerRate), 420)
})
