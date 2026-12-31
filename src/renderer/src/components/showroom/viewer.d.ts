import type {Wallet,Upgrade,StudioLook} from './upgrades.js'
export type ShopProfile={label:string;read:()=>Wallet;commit:(id:string,tuning:Partial<StudioLook>,confirmed:boolean)=>Upgrade;readParts?:()=>{balance:number;alloys:string[];decals:string[];open:boolean;reason?:string};buyPart?:(kind:'alloy'|'decal',id:string,price:number,label:string)=>Promise<void>}
type DisplayCar={uid:string;id:string;name:string;photo:()=>Promise<Blob|null>;load:()=>Promise<null|{name:string;model:ArrayBuffer;textures:Array<{name:string;data:ArrayBuffer}>;skin:string|null}>}
export type ShowOptions={profile:ShopProfile;selected?:string|null;cars:DisplayCar[];installed:()=>Promise<DisplayCar[]>;purchase?:null|{id:string;name:string;price:number;owned:boolean;label:string;disabled:boolean;buy:()=>boolean|void}}
export function mountShowroom(parent: HTMLElement, close?: () => void, options?: ShowOptions): () => void
