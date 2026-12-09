import type { SimId } from '../types'
import type { VenueKind } from './venues'

export interface LegendRecordSource { title: string; url: string; revid: number; permalink: string; retrieved: string }
export interface LegendRecord {
  time: string
  seconds: number
  driver: string
  car: string
  year: string
  class: string
  type: 'Race lap record'
  source: LegendRecordSource
}
export interface LegendSimEntry { sim: SimId; layout?: string; ids: string[]; len?: number }
export interface LegendCard {
  id: string
  venue: string
  venueName: string
  country?: string
  layoutName: string
  era?: string
  /** Exact Wikipedia infobox layout label the record belongs to. */
  wikiLayout?: string
  lengthM?: number
  lengthSource?: 'wikipedia' | 'published'
  fictional: boolean
  kind: VenueKind
  record: LegendRecord | null
  noRecordReason?: string
  sims: LegendSimEntry[]
  /** Key into outlines.json, or null for the placeholder. */
  outline: string | null
}
export interface LegendsData {
  generatedAt: string
  attribution: { records: string; outlines: string }
  cards: LegendCard[]
}
export interface LegendOutline { path: string; lengthM: number; targetM: number; errPct: number; width: number; height: number; wayIds: number[]; source: string }
