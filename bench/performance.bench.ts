/**
 * Performance benchmarks for Boost.Random WASM
 */

import BoostRandom from "../src/lib/index.ts"

let random: BoostRandom
let mt: any
let uniform: any
let normal: any

// Setup before benchmarks
await (async () => {
  random = new BoostRandom({ simdOptimizations: true })
  await random.initialize()

  mt = random.createMersenneTwister(12345)
  uniform = random.createUniformRealDistribution(0.0, 1.0)
  normal = random.createNormalDistribution(0.0, 1.0)
})()

// Single value generation benchmarks
Deno.bench("Single uniform real generation", () => {
  random.generate(mt, uniform)
})

Deno.bench("Single normal generation", () => {
  random.generate(mt, normal)
})

// Bulk generation benchmarks
Deno.bench("Bulk uniform 100 values", () => {
  random.generateBulk(mt, uniform, 100)
})

Deno.bench("Bulk uniform 1K values", () => {
  random.generateBulk(mt, uniform, 1000)
})

Deno.bench("Bulk uniform 10K values", () => {
  random.generateBulk(mt, uniform, 10000)
})

Deno.bench("Bulk normal 100 values", () => {
  random.generateBulk(mt, normal, 100)
})

Deno.bench("Bulk normal 1K values", () => {
  random.generateBulk(mt, normal, 1000)
})

Deno.bench("Bulk normal 10K values", () => {
  random.generateBulk(mt, normal, 10000)
})

// SIMD vs scalar comparison (create non-SIMD instance)
const randomScalar = new BoostRandom({ simdOptimizations: false })
await randomScalar.initialize()
const mtScalar = randomScalar.createMersenneTwister(12345)
const uniformScalar = randomScalar.createUniformRealDistribution(0.0, 1.0)

Deno.bench("Bulk uniform 10K (SIMD enabled)", () => {
  random.generateBulk(mt, uniform, 10000)
})

Deno.bench("Bulk uniform 10K (SIMD disabled)", () => {
  randomScalar.generateBulk(mtScalar, uniformScalar, 10000)
})

// Memory allocation overhead (using public API)
const sizes = [100, 1000, 10000]

for (const size of sizes) {
  Deno.bench(`Bulk generation overhead ${size} values`, () => {
    const mt = random.createMersenneTwister(42)
    const uniform = random.createUniformRealDistribution(0.0, 1.0)
    const result = random.generateBulk(mt, uniform, size)
    // Cleanup is automatic
  })
}

// Statistical analysis benchmark
const testData = Array.from({ length: 10000 }, (_, i) => i / 10000)

Deno.bench("Statistical analysis 10K values", () => {
  random.analyzeStatistics(testData)
})

// Generator creation overhead
Deno.bench("Mersenne Twister creation", () => {
  const gen = random.createMersenneTwister(Math.random() * 1000000)
  // Note: In real usage, generators should be cleaned up
  // This is just for benchmarking creation overhead
})

Deno.bench("Distribution creation", () => {
  const dist = random.createUniformRealDistribution(0.0, 1.0)
  // Note: In real usage, distributions should be cleaned up
})

// Cleanup after benchmarks
globalThis.addEventListener("unload", () => {
  random?.cleanup()
  randomScalar?.cleanup()
})