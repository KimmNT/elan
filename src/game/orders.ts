import { services, trendPremium } from '../content/salon.ts'
import type { Bill, Design, Guest, Offer, Service } from './api.ts'

export function collection(now: number) {
  const weeks = Math.floor((now - Date.UTC(2026, 11, 14)) / 604800000)
  return ['Opening Day', 'After the Rain', 'Noir'][((weeks % 3) + 3) % 3]
}

export function quote(service: Service, design: Design, featured: boolean, season: string, kind: Offer['kind'] = 'Direct',
  trend?: string): Offer {
  const { base, tip } = services[service]
  const art = design.id.startsWith('recipe-') ? 15 : design.accent === 'Plain' ? 0 : design.accent === 'Glitter' ? 10 : 15
  // Seasonal art and this week's trending sets share one premium line on the bill.
  const seasonal = design.event === season ? 10 : design.event !== undefined && design.event === trend ? trendPremium : 0
  return { kind, service, design, price: base + art + seasonal, tip, bonus: featured ? Math.floor((base + art) / 5) : 0,
    base, art, seasonal }
}

export function invoice(guest: Guest, quality: number): Bill {
  const order = guest.order!
  const matches = guest.favorites.filter(tag => order.design.tags.includes(tag))
  const direct = order.kind === 'Direct'
  const request = guest.offers[0].design
  const directFit = request.color !== order.design.color ? 0
    : request.accent === 'Plain' || request.accent === order.design.accent ? 100 : 60
  const fit = direct ? directFit : matches.length >= 2 ? 100 : matches.length === 1 ? 60 : 0
  const score = Math.round(quality * .55 + fit * .45)
  const stars = score >= 90 ? 5 : score >= 75 ? 4 : score >= 60 ? 3 : score >= 40 ? 2 : 1
  const tip = stars >= 4 && (!direct || fit === 100) ? order.tip : 0
  const directComment = fit === 100 ? 'Just the shade I asked for!' : fit === 60
    ? 'Right shade, but I wanted ' + request.accent.toLowerCase() + '.'
    : 'I asked for ' + request.shade.toLowerCase() + '.'
  const style = direct ? directComment : fit === 100 ? 'You really know my taste!'
    : fit === 60 ? 'I like the nod to ' + matches[0].toLowerCase() + '.'
    : 'Next time, try something inspired by ' + guest.favorites[0].toLowerCase() + '.'
  const comment = style + (quality >= 75 ? ' Lovely clean edges.' : ' A little more care around the edges next time.')
  const art = direct && fit !== 100 ? 0 : order.art
  const seasonal = direct && fit !== 100 ? 0 : order.seasonal
  const price = order.base + art + seasonal
  const bonus = order.bonus ? Math.floor((order.base + art) / 5) : 0
  return { ...order, art, seasonal, price, bonus, guestId: guest.id, name: guest.name, staff: guest.staff, quality,
    ...(guest.staff ? { technician: guest.technician } : {}),
    fit, score, stars, tip, comment, reputation: services[order.service].reputation,
    total: price + tip + bonus }
}
