import type { SalonGame, State } from '../game/api.ts'
import { bills, interestPercent, loanSize, supportPay } from '../game/studio.ts'
import { allStoresClosed } from '../game/spa.ts'
import { t } from '../i18n/index.ts'

// Paying principal can reduce tonight's interest, so reserve the post-payment bill.
function payable(s: State) {
  let low = 0, high = Math.min(s.studio.debt, s.cash)
  while (low < high) {
    const n = Math.ceil((high + low) / 2)
    const after = { ...s, studio: { ...s.studio, debt: s.studio.debt - n } }
    if (s.cash - n >= bills(after).total) low = n
    else high = n - 1
  }
  return low
}

export function accounts(s: State) {
  const due = bills(s)
  const { debt, borrowed, repaid } = s.studio
  const limit = payable(s)
  const closed = allStoresClosed(s)
  const gel = s.receipts.filter(b => b.service === 'gel').length
  const row = (title:string, amount:number, note:string) =>
    '<div class="expense"><div><b>'+t(title)+'</b><small>'+note+'</small></div><strong>'+amount+'</strong></div>'
  const payLines = due.technicians.map(({rank,base,perJob,jobs,total},i)=>
    t('Tech {n}',{n:i+1})+' · '+t(rank)+' · '+base+' + '+perJob+' × '+jobs+' = '+total)
  if(due.helpers) payLines.push(t('Support')+' · '+supportPay+' × '+due.helpers+' = '+supportPay*due.helpers)
  const wages = payLines.length ? '<details><summary>'+t('Pay by employee')+'</summary>'+payLines.join('<br>')+'</details>' : ''
  const loan = closed && due.shortfall ?
    '<button class="primary" id="borrow">'+t('Borrow {n} coins',{n:loanSize})+'</button>' :
    '<small>'+t('If you’re short at bedtime, élan borrows {n} coins at a time to pay the bills.',{n:loanSize})+'</small>'
  const pay = !debt ? '' : limit ?
    '<form id="repay"><label>'+t('Repay up to {n} coins',{n:limit})+'<input id="amount" type="number" min="1" max="'+limit+'" required step="1" value="'+Math.min(50,limit)+'"></label>'+
    '<button class="primary">'+t('Repay')+'</button><button id="payMax" type="button">'+t(limit===debt?'Pay off loan':'Pay maximum')+'</button></form>' :
    '<small>'+t('Earn more before repaying. Today’s bills have priority.')+'</small>'
  return '<div class="accounts"><section><h2>'+t('Day {n}',{n:s.day})+' · '+t(closed?'Closing bills':'Estimated costs')+'</h2>'+
    row('Water bill',due.water,t('2 + 1 × {n} visits',{n:s.receipts.length}))+
    row('Electricity',due.electricity,t('5 + 1 × {n} gel sets',{n:gel}))+
    row('Rent',due.rent,t('25 to start · 35 at level 3 · 50 with two desks · 65 with the wing'))+
    row('Employee wages',due.wages,wages?'':t('No employees hired'))+wages+
    (due.spa ? row('Massage & Spa', due.spa.total, t('Rent')+' '+due.spa.rent+' · '+t('Employee wages')+' '+due.spa.wages) : '')+
    (due.perfume ? row('Perfume Shop', due.perfume.total, t('Rent')+' '+due.perfume.rent+' · '+t('Employee wages')+' '+due.perfume.wages) : '')+
    row('Interest',due.interest,t('{n}% of unpaid earlier loans, rounded up',{n:interestPercent}))+
    '<div class="bill-total">'+t('Due at bedtime')+' <strong>'+t('{n} coins',{n:due.total})+'</strong></div>'+
    '<p class="rack-note">'+(due.shortfall?t('Short by {n} coins.',{n:due.shortfall}):t('{n} coins left after bills.',{n:s.cash-due.total}))+
    ' '+t('Bills are paid automatically when you go to bed.')+'</p></section>'+
    '<section><h2>'+t('Salon loan')+'</h2><div class="balance"><small>'+t('Outstanding principal')+'</small><strong>'+t('{n} coins',{n:debt})+'</strong></div>'+
    '<p>'+t('Interest starts the day after you borrow. Pay down the balance to reduce interest. It never compounds.')+'</p>'+
    (borrowed||repaid?'<p>'+t('Today · {borrowed} borrowed · {repaid} repaid',{borrowed,repaid})+'</p>':'')+
    loan+pay+'<p id="accountNote" role="status"></p></section></div>'
}

export function bindAccounts(root:HTMLElement,game:SalonGame,redraw:()=>void){
  const update=(message:string)=>{
    redraw()
    document.getElementById('accountNote')!.textContent=message
  }
  const borrow=root.querySelector<HTMLButtonElement>('#borrow')
  if(borrow) borrow.onclick=()=>{
    if(game.borrow()) update(t('{n} coins added. Bills are paid when you go to bed.',{n:loanSize}))
  }
  const form=root.querySelector<HTMLFormElement>('#repay')
  if(!form)return
  const pay=(amount:number)=>{
    if(game.repay(amount))update(t('Last payment · {n} coins.',{n:amount})+(game.state.studio.debt?'':' '+t('Loan paid off.')))
  }
  const input=form.querySelector('input')!
  form.onsubmit=e=>{e.preventDefault();pay(input.valueAsNumber)}
  form.querySelector<HTMLButtonElement>('#payMax')!.onclick=()=>pay(Number(input.max))
}
