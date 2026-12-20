export function decodeDDS(bytes: Uint8Array, maxSize?: number, pixelBudget?: number): { pixels: Uint8Array; width: number; height: number }
export function encodeDDS(rgba: Uint8Array, width: number, height: number): Uint8Array
export function ddsSize(bytes: Uint8Array): { height: number; width: number } | null
