// Vite `?raw` imports (bundled text files, e.g. the CSP Lua app sources)
declare module '*?raw' {
  const content: string
  export default content
}
