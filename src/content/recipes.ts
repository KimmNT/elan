import type { Design } from '../game/api.ts'
import { colors, trending } from './salon.ts'

type Supply = { id:string; name:string; price:number; kind:'Polish'|'Art'|'Tools'; color?:string }
const polish = (id:string,name:string,color:string,price=0):Supply => ({id,name,color,price,kind:'Polish'})
const art = (id:string,name:string,price=0):Supply => ({id,name,price,kind:'Art'})
const tool = (id:string,name:string,price=0):Supply => ({id,name,price,kind:'Tools'})

// The starter kit covers every walk-in and seasonal order. Purchases are reusable.
export const supplies:Supply[] = [
  polish('rose','Rose pink','#e96f91'),polish('nude','Bare pink','#e6aca4'),
  polish('ice','Silver blue','#c2d5eb'),polish('milk','Milk white','#f8efdf',5),
  polish('honey','Amber jelly','#bf7540',8),polish('wine','Berry syrup','#963856',9),
  polish('ink','Midnight ink','#302935',8),polish('velvet','Magnetic jade','#28574f',14),
  polish('mist','Lilac mist','#ad94ca',6),polish('pearl','Shell blush','#efc5b8',7),
  art('white','White detail gel'),art('spark','Fine glitter'),art('petals','Pressed petals',6),
  art('silver','Mirror powder',12),art('glaze','Pearl powder',9),art('bloom','Blooming gel',12),
  art('clay','Sculpting gel',14),art('gem','Crystal set',10),art('bow','Silk bows',9),
  art('star','Star charms',7),art('matte','Matte top',6),art('glass','Glass top'),
  tool('dot','Dotting pen'),tool('light','Curing lamp'),tool('liner','Fine liner',6),
  tool('sponge','Blending sponge',8),tool('buff','Applicator',7),tool('magnet','Magnet',12),
  tool('pick','Tweezers',5),
  ...colors.slice(1).map(([name,color],i)=>polish('basic-'+(i+1),name,color))
]
export const stock = (id:string) => supplies.find(s=>s.id===id)!
export const stocked = (id:string,owned:string[]) => stock(id).price===0 || owned.includes(id)

// Each technique has a tool or material to select and a gesture on the practice nail.
export const moves = {
  cure:['Lamp','Set the layer under the lamp'],
  dot:['Dotting pen','Tap the centre for a tiny white dot'],
  line:['Fine liner','Draw a narrow highlight from top to bottom'],
  bath:['Petals','Place three petals in different spots'],
  jelly:['Jelly brush','Brush a second translucent coat downward'],
  french:['Tip liner','Trace a white arc across the lower tip'],
  micro:['Micro liner','Trace a hairline along the very edge'],
  gloss:['Glass top','Brush from base to tip to seal'],
  soap:['Buffer','Rub back and forth for a satin glow'],
  chrome:['Mirror powder','Rub side to side over the set layer'],
  pearl:['Pearl powder','Buff side to side for a translucent sheen'],
  stripe:['Magnet','Drag diagonally from upper left to lower right'],
  aura:['Blush sponge','Dab the centre to diffuse a rosy halo'],
  fade:['Gradient sponge','Drag upward from the tip to blend'],
  vein:['Marble liner','Draw a winding vein from top to bottom'],
  spots:['Amber pen','Place three irregular tortoiseshell spots'],
  matte:['Matte top','Brush downward to soften the shine'],
  bloom:['Blooming gel','Brush downward to lay a wet film'],
  float:['Ink drops','Tap three separate drops into the wet film'],
  star:['Star charm','Place the star near the centre'],
  slash:['Ink liner','Drag a diagonal slash across the nail'],
  metal:['Sculpting gel','Draw a raised line from top to bottom'],
  swirl:['Swirl liner','Draw a curved line from top to bottom'],
  check:['Square brush','Fill the six marked checkerboard cells'],
  leopard:['Spot pen','Tap three separate spots for broken rings'],
  clay:['Sculpting gel','Draw a curved raised ribbon down the nail'],
  gem:['Crystal pick','Place three crystals in different spots'],
  bow:['Bow tweezers','Place the bow near the centre'],
  pad:['Large dotter','Tap the lower guide for a paw pad'],
  toes:['Small dotter','Tap the three guides above the pad'],
  glitter:['Glitter brush','Sweep glitter up from the tip'],
  daisy:['Petal pen','Place five petals around the centre'],
  heart:['Heart pen','Tap the centre for a heart'],
  rain:['Droplet pen','Place three separate raindrops']
} as const
export type Move = keyof typeof moves
export interface Recipe {
  id:string; name:string; color:string; accent:string; needs:string[]; steps:Move[]; group:string
}
const minimal='Natural & minimal', effects='Effects & finishes', graphic='Art & graphics', gems='3D & embellishments'
function style(group:string,id:string,name:string,materials:string,steps:Move[]):Recipe {
  const needs=materials.split(' ')
  return {group,id,name,color:stock(needs[0]).color!,accent:name,needs,steps}
}
export const recipes:Recipe[]=[
  style(minimal,'minimal','Minimalist','nude white dot glass',['dot','gloss']),
  style(minimal,'clean','Clean Girl','nude liner glass',['line','gloss']),
  style(minimal,'milk','Milky White · Milk Bath','milk petals glass',['bath','jelly','gloss']),
  style(minimal,'jelly','Syrup · Jelly','wine glass',['jelly','jelly','gloss']),
  style(minimal,'french','Classic French','nude white liner glass',['french','gloss']),
  style(minimal,'micro','Micro French','pearl white liner glass',['micro','gloss']),
  style(minimal,'lip','Lip Gloss','rose glass',['jelly','gloss']),
  style(minimal,'soap','Soap Nails','pearl buff glass',['soap','gloss']),
  style(effects,'chrome','Chrome','ink light silver buff glass',['cure','chrome','gloss']),
  style(effects,'glazed','Glazed Donut','milk light glaze buff glass',['cure','pearl','gloss']),
  style(effects,'cat','Cat-eye · Velvet','velvet magnet light glass',['stripe','cure','gloss']),
  style(effects,'aura','Aura','mist rose sponge glass',['aura','gloss']),
  style(effects,'ombre','Ombré · Gradient','rose milk sponge glass',['fade','gloss']),
  style(effects,'marble','Marble','milk ink liner glass',['vein','gloss']),
  style(effects,'tortoise','Tortoiseshell','honey ink dot glass',['spots','jelly','gloss']),
  style(effects,'matte','Matte','wine matte',['matte']),
  style(effects,'bloom','Blooming Gel','nude bloom wine dot light',['bloom','float','cure']),
  style(graphic,'y2k','Y2K','mist spark star pick glass',['glitter','gloss','star']),
  style(graphic,'goth','Grunge · Goth','wine ink liner matte',['slash','matte']),
  style(graphic,'metal','Molten Metal','ink clay silver buff light glass',['metal','cure','chrome','gloss']),
  style(graphic,'swirl','Abstract · Swirl','mist liner white glass',['swirl','gloss']),
  style(graphic,'check','Checkerboard','ink white liner glass',['check','gloss']),
  style(graphic,'animal','Animal Print · Leopard','honey ink dot matte',['leopard','matte']),
  style(gems,'sculpt','3D Sculpted','nude clay light glaze buff',['clay','cure','pearl']),
  style(gems,'junk','Junk · Maximalist','rose spark star gem pick',['glitter','star','gem']),
  style(gems,'coquette','Coquette','pearl white liner bow pick',['micro','bow']),
  style(gems,'kawaii','Kawaii · 3D','mist clay bow pick light',['heart','cure','bow']),
  style(gems,'bling','Bling · Rhinestone','ice spark gem pick glass',['glitter','gloss','gem'])
]
export const hasRecipe = (id:string,owned:string[]) =>
  recipes.some(r=>r.id===id && r.needs.every(need=>stocked(need,owned)))
// A set from this week's trending collection carries the collection name, which earns the trend premium.
export const asDesign = (r:Recipe, trend?:string):Design => ({
  id:'recipe-'+r.id,name:r.name,accent:r.accent,color:r.color,shade:stock(r.needs[0]).name,tags:[],
  ...(trend && trending[trend]?.includes(r.id) ? {event:trend} : {})
})
export const recipeOf = (design:Design) => design.id.startsWith('recipe-') ? design.id.slice(7).split('@')[0] : null
/** Plain polish and accents use the starter kit. A named set needs every one of its supplies. */
export const canPaint = (design:Design, owned:string[]) => {
  const id = recipeOf(design)
  return id === null || hasRecipe(id, owned)
}
export const missingSupplies = (design:Design, owned:string[]) => {
  const recipe = recipes.find(r => r.id === recipeOf(design))
  return recipe ? recipe.needs.filter(need => !stocked(need, owned)).map(need => stock(need)) : []
}
const accents:Record<string,Move[]> = {
  'Paw prints':['cure','pad','toes','gloss'], Glitter:['glitter','gloss'],
  Daisies:['daisy','gloss'], Hearts:['heart','gloss'], Raindrops:['rain','gloss']
}
export function recolor(original: Design, color: string): Design {
  if (color === original.color) return original
  const shade = supplies.find(s => s.color === color)?.name ?? color.toUpperCase()
  const name = original.id.startsWith('polish-')
    ? shade + (original.accent === 'Plain' ? '' : ' · ' + original.accent)
    : original.name + ' · ' + shade
  return { ...original, id: original.id.split('@')[0] + '@' + color.slice(1), color, shade, name }
}

export function stepsFor(design:Design):Move[] {
  return recipes.find(r=>'recipe-'+r.id===design.id.split('@')[0])?.steps ?? accents[design.accent] ?? []
}
export const formula = (d:Design) => [d.shade,...stepsFor(d).map(move=>moves[move][0])].join(' → ')
