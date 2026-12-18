import type { SalonGame, State } from '../game/api.ts'
import { bills, interestPercent, loanSize, supportPay } from '../game/studio.ts'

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
  const closed = s.phase === 'closed'
  const gel = s.receipts.filter(b => b.service === 'gel').length
  const row = (title:string, amount:number, note:string) =>
    '<div class="expense"><div><b>'+title+'</b><small>'+note+'</small></div><strong>'+amount+'</strong></div>'
  const payLines = due.technicians.map(({rank,base,perJob,jobs,total},i)=>
    'Tech '+(i+1)+' · '+rank+' · '+base+' + '+perJob+' × '+jobs+' = '+total)
  if(due.helpers) payLines.push('Support · '+supportPay+' × '+due.helpers+' = '+supportPay*due.helpers)
  const wages = payLines.length ? '<details><summary>Pay by employee</summary>'+payLines.join('<br>')+'</details>' : ''
  const loan = closed && due.shortfall ?
    '<button class="primary" id="borrow">Borrow '+loanSize+' coins</button>' :
    '<small>A '+loanSize+'-coin loan is available at closing if you’re short.</small>'
  const pay = !debt ? '' : limit ?
    '<form id="repay"><label>Repay up to '+limit+' coins<input id="amount" type="number" min="1" max="'+limit+'" required step="1" value="'+Math.min(50,limit)+'"></label>'+
    '<button class="primary">Repay</button><button id="payMax" type="button">'+(limit===debt?'Pay off loan':'Pay maximum')+'</button></form>' :
    '<small>Earn more before repaying. Today’s bills have priority.</small>'
  return '<div class="accounts"><section><h2>Day '+s.day+' · '+(closed?'Closing bills':'Estimated costs')+'</h2>'+
    row('Water',due.water,'2 + 1 × '+s.receipts.length+' visits')+
    row('Electricity',due.electricity,'5 + 1 × '+gel+' gel sets')+
    row('Rent',due.rent,'25 to start · 35 at level 3 · 50 with two desks · 65 with the wing')+
    row('Employee wages',due.wages,wages?'':'No employees hired')+wages+
    row('Interest',due.interest,interestPercent+'% of unpaid earlier loans, rounded up')+
    '<div class="bill-total">Due on day '+(s.day+1)+' <strong>'+due.total+' coins</strong></div>'+
    '<p class="rack-note">'+(due.shortfall?'Short by '+due.shortfall+' coins.':(s.cash-due.total)+' coins left after bills.')+
    ' Bills are paid automatically when you open.</p></section>'+
    '<section><h2>Salon loan</h2><div class="balance"><small>Outstanding principal</small><strong>'+debt+' coins</strong></div>'+
    '<p>Interest starts the day after you borrow. Pay down the balance to reduce interest. It never compounds.</p>'+
    (borrowed||repaid?'<p>Today · '+borrowed+' borrowed · '+repaid+' repaid</p>':'')+
    loan+pay+'<p id="accountNote" role="status"></p></section></div>'
}

export function bindAccounts(root:HTMLElement,game:SalonGame,redraw:()=>void){
  const update=(message:string)=>{
    redraw()
    document.getElementById('accountNote')!.textContent=message
  }
  const borrow=root.querySelector<HTMLButtonElement>('#borrow')
  if(borrow) borrow.onclick=()=>{
    if(game.borrow()) update(loanSize+' coins added. Open the next day from the closing report.')
  }
  const form=root.querySelector<HTMLFormElement>('#repay')
  if(!form)return
  const pay=(amount:number)=>{
    if(game.repay(amount))update('Last payment · '+amount+' coins. '+(game.state.studio.debt?'':'Loan paid off.'))
  }
  const input=form.querySelector('input')!
  form.onsubmit=e=>{e.preventDefault();pay(input.valueAsNumber)}
  form.querySelector<HTMLButtonElement>('#payMax')!.onclick=()=>pay(Number(input.max))
}
