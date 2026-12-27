import type { RestockRule, SalonGame, State } from '../game/api.ts'
import { deliveryPrice, restockLimits, restockSets, ruleFor, stock, usedUp } from '../content/recipes.ts'
import { t } from '../i18n/index.ts'
import { symbol } from './pictures.ts'
import { cards, checkbox, dropdown, stepper, toggle } from './controls'

const coins = (n:number) => t('{n} coins',{n})

/** Manager mode's Restock tab: one master switch and a daily limit, then a rule for each bought polish and art. */
export function restockView(s:State, left:(id:string)=>string) {
  const r = s.restock
  const items = s.supplies.filter(usedUp)
  const head = '<section class="manager restock-master"><div><small>'+
    t('Today · {orders} orders · {spent} of {limit} coins',{orders:r.orders,spent:r.spent,limit:r.limit})+'</small></div>'+
    '<div data-restock-master></div><div data-restock-daily></div></section>'+
    '<p class="rack-note">'+t('Staff reorder what runs low before the next set starts. Turning Auto-restock on or changing a rule orders anything already under its rule right away. Delivery adds 20%. Past the daily limit, or without the coins, staff make do with what is in stock.')+'</p>'
  if (!items.length) return head+'<p class="rack-note">'+t('Buy a polish or nail art first. Starter items and tools never run out, so they need no rule.')+'</p>'
  return head+'<div class="stock restock-rules">'+items.map(id=>{
    const item=stock(id), name=t(item.name), rule=ruleFor(id,r)
    const icon=item.color?'<i class="bottle" style="--shade:'+item.color+'"></i>':symbol('Nail art').outerHTML
    return '<article'+(rule.on?'':' class="off"')+'>'+icon+'<div><small>'+t(item.kind)+'</small><b>'+name+'</b>'+left(id)+
      '<div class="restock-controls" data-restock-item="'+id+'"></div></div></article>'
  }).join('')+'</div>'
}

export function bindRestock(root:HTMLElement, game:SalonGame, redraw:()=>void) {
  // The shop redraw restores its scroll position; restore the control that initiated the change too.
  const done = (changed:boolean, selector:string, fallback?:string) => {
    if (!changed) return
    redraw()
    const target = document.querySelector<HTMLElement>('dialog[open] '+selector)
    if (target && !(target instanceof HTMLButtonElement && target.disabled)) target.focus({preventScroll:true})
    else if (fallback) document.querySelector<HTMLElement>('dialog[open] '+fallback)?.focus({preventScroll:true})
  }
  const master = toggle({label:t('Auto-restock'), value:game.state.restock.on,
    change:on=>done(game.setRestock({on}), '[data-restock-master] input')})
  root.querySelector('[data-restock-master]')?.append(master)
  const daily = dropdown({label:t('Daily limit'), value:String(game.state.restock.limit),
    options:restockLimits.map(n=>({value:String(n),label:coins(n)})),
    change:value=>done(game.setRestock({limit:Number(value)}), '[data-restock-daily] select')})
  root.querySelector('[data-restock-daily]')?.append(daily)
  root.querySelectorAll<HTMLElement>('[data-restock-item]').forEach(container=>{
    const id=container.dataset.restockItem!, item=stock(id), name=t(item.name)
    const rule=ruleFor(id,game.state.restock)
    const base='[data-restock-item="'+id+'"]'
    const on=checkbox({label:t('Reorder {name}',{name}), value:rule.on,
      change:value=>done(game.setRestockRule(id,{on:value}),base+' .ec-checkbox input')})
    const under=stepper({label:t('When to reorder {name}',{name}), value:rule.under,
      min:Math.min(...restockSets), max:Math.max(...restockSets),
      less:t('Fewer sets for {name}',{name}), more:t('More sets for {name}',{name}),
      format:n=>t(n===1?'Under {n} set':'Under {n} sets',{n}),
      change:value=>{
        const direction=value < rule.under ? 'less' : 'more'
        const other=direction==='less'?'more':'less'
        done(game.setRestockRule(id,{under:value}),base+' [data-step="'+direction+'"]',base+' [data-step="'+other+'"]')
      }})
    const buttons=under.querySelectorAll('button')
    buttons[0].dataset.step='less'
    buttons[1].dataset.step='more'
    const unit=t(item.kind==='Polish'?'1 bottle':'1 pack')
    const amount=cards({label:t('How much {name} to order',{name}),value:rule.amount,
      options:(['single','case'] as const).map(a=>({value:a,
        label:(a==='case'?t('Case of {count}',{count:5}):unit)+' · '+coins(deliveryPrice(id,a))})),
      change:value=>done(game.setRestockRule(id,{amount:value as RestockRule['amount']}),base+' input[value="'+value+'"]')})
    container.append(on,under,amount)
  })
}
