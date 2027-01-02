/** New tournament heroes. Original track previews and brand logos stay as the fallback. */
import clubman from '../assets/tournaments/hero-clubman-cup.webp'
import vintage from '../assets/tournaments/hero-vintage-cup.webp'
import endurance from '../assets/tournaments/hero-endurance-series.webp'
import transit from '../assets/tournaments/hero-ford-transit-series.webp'
import offroad from '../assets/tournaments/hero-4x4-off-road-series.webp'
import fangio from '../assets/tournaments/hero-fangio-cup.webp'
import clark from '../assets/tournaments/hero-clark-cup.webp'
import lauda from '../assets/tournaments/hero-lauda-cup.webp'
import senna from '../assets/tournaments/hero-senna-cup.webp'
import schumacher from '../assets/tournaments/hero-schumacher-cup.webp'
import h24 from '../assets/tournaments/hero-24-hour-endurance.webp'
import h48 from '../assets/tournaments/hero-48-hour-endurance.webp'
import h72 from '../assets/tournaments/hero-72-hour-endurance.webp'
import vw from '../assets/tournaments/hero-vw-club.webp'
import alfa from '../assets/tournaments/hero-alfa-romeo-club-corsa.webp'
import honda from '../assets/tournaments/hero-honda-type-r-club-trophy.webp'
import peugeot from '../assets/tournaments/hero-peugeot-sport-club-cup.webp'
import audi from '../assets/tournaments/hero-audi-quattro-club-cup.webp'
import ford from '../assets/tournaments/hero-ford-performance-club-cup.webp'
import toyota from '../assets/tournaments/hero-toyota-gr-club-cup.webp'
import mercedes from '../assets/tournaments/hero-mercedes-amg-club-cup.webp'
import hyundai from '../assets/tournaments/hero-hyundai-n-club-cup.webp'
import renault from '../assets/tournaments/hero-renault-sport-club-cup.webp'
import opel from '../assets/tournaments/hero-opel-club-cup.webp'
import bmw from '../assets/tournaments/hero-bmw-m-club-cup.webp'
import lotus from '../assets/tournaments/hero-lotus-club-trophy.webp'
import mclaren from '../assets/tournaments/hero-mclaren-club-trophy.webp'
import porsche from '../assets/tournaments/hero-porsche-club-cup.webp'
import ferrari from '../assets/tournaments/hero-ferrari-club-challenge.webp'
import lambo from '../assets/tournaments/hero-lamborghini-supercar-trophy.webp'
import pagani from '../assets/tournaments/hero-pagani-hypercar-invitational.webp'
import nissan from '../assets/tournaments/hero-nissan-gt-r-supercar-cup.webp'

export const TOURNAMENT_HEROES: Record<string, string> = {
  'hero-cup': clubman,
  'hero-vintage': vintage,
  'hero-endurance': endurance,
  'hero-transit': transit,
  'hero-offroad4x4': offroad,
  '1950': fangio,
  '1960': clark,
  '1970': lauda,
  '1980': senna,
  '1990': schumacher,
  '24': h24,
  '48': h48,
  '72': h72,
  vwclub: vw,
  'club-alfa-romeo': alfa,
  'club-honda': honda,
  'club-peugeot': peugeot,
  'club-audi': audi,
  'club-ford': ford,
  'club-toyota': toyota,
  'club-mercedes': mercedes,
  'club-hyundai': hyundai,
  'club-renault': renault,
  'club-opel': opel,
  'club-bmw': bmw,
  'club-lotus': lotus,
  'club-mclaren': mclaren,
  'club-porsche': porsche,
  'club-ferrari': ferrari,
  'club-lamborghini': lambo,
  'club-pagani': pagani,
  'club-nissan': nissan
}

export const tournamentHero = (key: string | undefined) => (key ? TOURNAMENT_HEROES[key] : undefined)
