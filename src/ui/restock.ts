import type { RestockRule, SalonGame, State } from '../game/api.ts'
import { deliveryPrice, restockLimits, restockSets, ruleFor, stock, usedUp } from '../content/recipes.ts'
import { t } from '../i18n/index.ts'
import { symbol } from './pictures.ts'

const coins = (n:number) => t('{n} coins',{n})

/** Manager mode's Restock tab: one master switch and a daily limit, then a rule for each bought polish and art. */
export function restockView(s:State, left:(id:string)=>string) {
  const r = s.restock
  const items = s.supplies.filter(usedUp)
  const option = (value:string|number, label:string, selected:boolean) =>
    '<option value="'+value+'"'+(selected?' selected':'')+'>'+label+'</option>'
  const head = '<section class="manager restock-master"><div><b>'+t('Auto-restock')+'</b><small>'+
    t('Today · {orders} orders · {spent} of {limit} coins',{orders:r.orders,spent:r.spent,limit:r.limit})+'</small></div>'+
    '<label class="restock-limit">'+t('Daily limit')+' <select data-restock-limit>'+
      restockLimits.map(n=>option(n,coins(n),n===r.limit)).join('')+'</select></label>'+
    '<button data-restock-switch aria-pressed="'+r.on+'">'+t(r.on?'On · Turn off':'Off · Turn on')+'</button></section>'+
    '<p class="rack-note">'+t('Staff reorder what runs low before the next set starts. Turning Auto-restock on or changing a rule orders anything already under its rule right away. Delivery adds 20%. Past the daily limit, or without the coins, staff make do with what is in stock.')+'</p>'
  if (!items.length) return head+'<p class="rack-note">'+t('Buy a polish or nail art first. Starter items and tools never run out, so they need no rule.')+'</p>'
  return head+'<div class="stock restock-rules">'+items.map(id=>{
    const item=stock(id), name=t(item.name), rule=ruleFor(id,r)
    const icon=item.color?'<i class="bottle" style="--shade:'+item.color+'"></i>':symbol('Nail art').outerHTML
    const unit=t(item.kind==='Polish'?'1 bottle':'1 pack')
    return '<article'+(rule.on?'':' class="off"')+'>'+icon+'<div><small>'+t(item.kind)+'</small><b>'+name+'</b>'+left(id)+
      '<span class="restock-rule">'+
        '<label><input type="checkbox" data-rule-on="'+id+'"'+(rule.on?' checked':'')+' aria-label="'+t('Reorder {name}',{name})+'"> '+t('Reorder')+'</label>'+
        '<select data-rule-under="'+id+'" aria-label="'+t('When to reorder {name}',{name})+'">'+
          restockSets.map(n=>option(n,t(n===1?'Under {n} set':'Under {n} sets',{n}),n===rule.under)).join('')+'</select>'+
        '<select data-rule-amount="'+id+'" aria-label="'+t('How much {name} to order',{name})+'">'+
          (['single','case'] as const).map(a=>option(a,(a==='case'?t('Case of {count}',{count:5}):unit)+' · '+coins(deliveryPrice(id,a)),a===rule.amount)).join('')+'</select>'+
      '</span></div></article>'
  }).join('')+'</div>'
}

export function bindRestock(root:HTMLElement, game:SalonGame, redraw:()=>void) {
  const each = <E extends HTMLElement>(selector:string, fn:(el:E)=>void) => root.querySelectorAll<E>(selector).forEach(fn)
  // redraw() rebuilds the dialog, so put keyboard focus back on the same control afterwards.
  const done = (changed:boolean, selector:string) => {
    if (!changed) return
    redraw()
    document.querySelector<HTMLElement>('dialog[open] '+selector)?.focus()
  }
  each<HTMLButtonElement>('[data-restock-switch]', b => b.onclick = () =>
    done(game.setRestock({ on: !game.state.restock.on }), '[data-restock-switch]'))
  each<HTMLSelectElement>('[data-restock-limit]', el => el.onchange = () =>
    done(game.setRestock({ limit: Number(el.value) }), '[data-restock-limit]'))
  const rule = (key:string, id:string, change:Partial<RestockRule>) =>
    done(game.setRestockRule(id, change), '['+key+'="'+id+'"]')
  each<HTMLInputElement>('[data-rule-on]', el => el.onchange = () => rule('data-rule-on', el.dataset.ruleOn!, { on: el.checked }))
  each<HTMLSelectElement>('[data-rule-under]', el => el.onchange = () => rule('data-rule-under', el.dataset.ruleUnder!, { under: Number(el.value) }))
  each<HTMLSelectElement>('[data-rule-amount]', el => el.onchange = () => rule('data-rule-amount', el.dataset.ruleAmount!, { amount: el.value as RestockRule['amount'] }))
}
