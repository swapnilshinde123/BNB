declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    /** Holds the public data version that keys the API cache. */
    CACHE_KV?: KVNamespace;
    BUCKET?: R2Bucket;
  }
}
