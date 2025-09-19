/**
 * Node.js compatibility layer for boost-random.wasm
 * Provides polyfills and utilities for Node.js environments
 */

// Fetch polyfill for Node.js < 18
declare global {
  var fetch: typeof fetch | undefined
}

// Polyfill fetch if not available
if (typeof globalThis.fetch === 'undefined') {
  try {
    // Try to use built-in fetch (Node.js 18+)
    const nodeFetch = (globalThis as any).fetch
    if (nodeFetch) {
      globalThis.fetch = nodeFetch
    }
  } catch {
    // Fallback warning
    console.warn('fetch is not available. Please upgrade to Node.js 18+ or install undici')
  }
}

// Node.js specific WASM loading utilities
export function loadWasmBinary(wasmPath: string): ArrayBuffer | null {
  if (typeof Deno !== 'undefined') {
    // Deno environment
    try {
      const wasmBuffer = Deno.readFileSync(wasmPath)
      return wasmBuffer.buffer
    } catch (error) {
      console.warn(`Failed to load WASM binary in Deno: ${wasmPath}`, error)
      return null
    }
  }

  // Node.js environment
  if (typeof process !== 'undefined' && process.versions?.node) {
    try {
      const fs = require('fs')
      const path = require('path')

      // Resolve path relative to this module
      const fullPath = path.resolve(__dirname, '..', '..', wasmPath)
      const buffer = fs.readFileSync(fullPath)

      // Convert Node.js Buffer to ArrayBuffer
      return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength)
    } catch (error) {
      console.warn(`Failed to load WASM binary in Node.js: ${wasmPath}`, error)
      return null
    }
  }

  // Browser environment - no local file access
  return null
}

// Performance timing polyfill
if (typeof performance === 'undefined') {
  (globalThis as any).performance = {
    now(): number {
      if (typeof process !== 'undefined' && process.hrtime) {
        const [seconds, nanoseconds] = process.hrtime()
        return seconds * 1000 + nanoseconds / 1000000
      }
      return Date.now()
    }
  }
}

// TextEncoder/TextDecoder polyfills (usually available in modern Node.js)
if (typeof TextEncoder === 'undefined') {
  try {
    const util = require('util')
    ;(globalThis as any).TextEncoder = util.TextEncoder
    ;(globalThis as any).TextDecoder = util.TextDecoder
  } catch {
    console.warn('TextEncoder/TextDecoder not available')
  }
}

// Export utilities for NPM package
export const nodeCompat = {
  loadWasmBinary,
  isNode: typeof process !== 'undefined' && process.versions?.node,
  isDeno: typeof Deno !== 'undefined',
  isBrowser: typeof window !== 'undefined'
}

export default nodeCompat