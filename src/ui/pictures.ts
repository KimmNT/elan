import { createElement, Shirt, LampDesk, Magnet, Flower2, Brush, Pipette, PenTool, Sparkles, Gem, Heart,
  Star, Eraser, Droplets, Grid2X2, PawPrint, Paintbrush, Dot, Palette, Ribbon, Flower, BookOpen, ShoppingBag, Boxes, Sprout, Images, Moon, RotateCcw, Play, Hand, Monitor, Receipt, Coins, Sun, Menu, Armchair, ArrowLeft, MousePointerClick, Check, Scissors, Store, Droplet, MoonStar, Utensils, Headphones, Leaf, Music, Coffee, Waves, Dog, Cat, Rabbit, CloudRain, Trees, X, TrendingUp, Settings, DoorOpen, Truck } from 'lucide'
import { stepsFor } from '../content/recipes.ts'
import type { Design } from '../game/api.ts'
import { t, tn } from '../i18n/index.ts'
import { drawTip, example } from './art.ts'

const icons: Record<string, typeof Brush> = {
  cure:LampDesk, stripe:Magnet, daisy:Flower2, bath:Flower2, dot:Dot, pad:PawPrint, toes:PawPrint,
  aura:Eraser, fade:Eraser, chrome:Sparkles, pearl:Sparkles, glitter:Sparkles, soap:Eraser, line:PenTool,
  french:PenTool, micro:PenTool, swirl:PenTool, vein:PenTool, clay:Palette, metal:Palette, rain:Droplets,
  gem:Gem, bow:Ribbon, star:Star, heart:Heart, float:Pipette, check:Grid2X2, spots:Pipette, leopard:Pipette,
  slash:Brush
}

export function toolPicture(move:string) {
  const svg = createElement(icons[move] ?? Paintbrush)
  svg.setAttribute('aria-hidden','true')
  return svg
}

export function nailPicture(d: Design) {
  const canvas = document.createElement('canvas')
  canvas.width = 120
  canvas.height = 210
  drawTip(canvas.getContext('2d')!,d.color,stepsFor(d).map(move => ({move,points:example(move)})))
  return '<img class="nailSample" alt="'+tn(d.shade)+'" src="'+canvas.toDataURL()+'">'
}

const symbols:Record<string,typeof Brush>={
  Wardrobe:Shirt, Fashion:Shirt, Settings:Settings,
  'Salon Update':ShoppingBag, Storage:Boxes, Restock:Truck, Bills:Receipt, 'Assign technician':Hand, Recipes:BookOpen, Lookbook:Images,
  'Close early':Moon, 'Start over':RotateCcw, Resume:Play, 'Day report':Receipt, 'Polish colors':Droplet,
  'Nail art':Flower, Equipment:Scissors, Brushes:Paintbrush, Decline:X, 'Buy supplies':ShoppingBag, Trending:TrendingUp,
  'Décor':Armchair, Back:ArrowLeft, 'Save to lookbook':Heart,
  'Offer a specialty':Sparkles, 'Start painting':Paintbrush, 'Reuse saved set':Paintbrush,
  'Collect payment':Coins, Water:Droplets, Pet:Heart, 'Back to salon':ArrowLeft, 'Back to the street':ArrowLeft, 'Back to {name}':ArrowLeft,
  day:Sun, stars:Star, cash:Coins, menu:Menu, task:MousePointerClick, care:Sparkles,
  door:Hand, desk:Paintbrush, computer:Monitor, till:Receipt, pet:PawPrint, pot:Sprout, sweep:Brush,
  sunset:MoonStar, 'Open day':Sun, outside:DoorOpen, 'Walk outside':DoorOpen,
  'Stay in salon':Store, 'Meet at register':Receipt, 'Plant styles':Sprout, 'Pets & names':PawPrint,
  'Recipe book':BookOpen, 'Practice again':RotateCcw, 'Practice':Paintbrush, 'Continue':Check,
  Cats:Cat, Dogs:Dog, Rabbits:Rabbit, Rain:CloudRain, 'Garden walks':Trees, Flowers:Flower,
  Music:Headphones, 'Music box':Music, 'Jazz cafés':Coffee, 'Sweet treats':Utensils, 'Quiet afternoons':Sun,
  'Ocean waves':Waves, Dancing:Music, 'Fresh herbs':Leaf, Hearts:Heart, Matcha:Coffee,
  'Midnight skies':Moon, Stargazing:Star, 'Beach walks':Sun
}
export function symbol(name:string) {
  const icon=createElement(symbols[name] ?? Sparkles)
  icon.setAttribute('aria-hidden','true')
  icon.setAttribute('class','symbol')
  return icon
}
export function iconLabel(name:string, values?:Record<string,string>) {
  // The icon is chosen by the English name; only the caption is translated.
  return symbol(name).outerHTML + t(name, values)
}
