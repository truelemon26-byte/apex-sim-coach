export type StudioLook={theme:string;floor:string;light:string;furniture:string[];wall:string;trim:string;beam:string;rim:string;resin:string;intensity:number;finish:number}
export type StudioState={owned:string[];look:StudioLook}
export type Wallet=StudioState & {balance:number}
export type Upgrade=Wallet & {cost:number;label:string}
export function normalize(data?:StudioState,grants?:string[]):StudioState
export function transact(wallet:Wallet,id:string,tuning:Partial<StudioLook>,confirmed:boolean):Upgrade
