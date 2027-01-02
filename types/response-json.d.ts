// Cloudflare's worker types make `response.json()` return `unknown`; the browser's own types
// return `any`. This keeps the standard browser behaviour for the website's client code.
declare global {
  interface Body {
    json(): Promise<any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  }
}
export {};
