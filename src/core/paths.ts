/** Android's packer unzips .gz assets and drops the ending, so mobile builds ship them under another ending (tools/mobile.mjs). */
export const packed = (p: string) => { const e = (globalThis as { DD_PACK?: string }).DD_PACK; return e ? p.replace(/\.gz$/, e) : p; };
