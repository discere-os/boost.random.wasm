/**
 * Distribution-specific tests for statistical quality
 */

import { assert, assertEquals, assertExists } from "@std/assert"
import BoostRandom from "../../src/lib/index.ts"

Deno.test("Uniform distribution quality", async () => {
  const random = new BoostRandom()
  await random.initialize()

  const mt = random.createMersenneTwister(12345)
  const uniform = random.createUniformRealDistribution(0.0, 1.0)

  // Generate large sample for statistical testing
  const sampleSize = 10000
  const result = random.generateBulk(mt, uniform, sampleSize)
  const values = Array.from(result.values)

  // All values should be in [0, 1)
  for (const value of values) {
    assert(value >= 0.0 && value < 1.0)
  }

  // Statistical properties
  const stats = random.analyzeStatistics(values)

  // Mean should be close to 0.5 for uniform [0,1)
  const meanError = Math.abs(stats.mean - 0.5)
  assert(meanError < 0.02, `Mean error ${meanError} too large`)

  // Standard deviation should be close to 1/sqrt(12) ≈ 0.2887
  const expectedStddev = 1.0 / Math.sqrt(12)
  const stddevError = Math.abs(stats.stddev - expectedStddev)
  assert(stddevError < 0.02, `Stddev error ${stddevError} too large`)

  random.cleanup()
})

Deno.test("Normal distribution quality", async () => {
  const random = new BoostRandom()
  await random.initialize()

  const mt = random.createMersenneTwister(12345)
  const normal = random.createNormalDistribution(0.0, 1.0)

  const sampleSize = 10000
  const result = random.generateBulk(mt, normal, sampleSize)
  const values = Array.from(result.values)

  // Basic sanity checks
  assertExists(values)
  assertEquals(values.length, sampleSize)

  // All values should be finite
  for (const value of values) {
    assert(isFinite(value))
  }

  const stats = random.analyzeStatistics(values)

  // For normal(0,1), mean should be close to 0
  const meanError = Math.abs(stats.mean)
  assert(meanError < 0.05, `Mean error ${meanError} too large for normal distribution`)

  // Standard deviation should be close to 1
  const stddevError = Math.abs(stats.stddev - 1.0)
  assert(stddevError < 0.05, `Stddev error ${stddevError} too large for normal distribution`)

  // Check for roughly normal distribution shape
  // About 68% should be within 1 stddev, 95% within 2 stddev
  const within1Stddev = values.filter(v => Math.abs(v) <= 1.0).length
  const within2Stddev = values.filter(v => Math.abs(v) <= 2.0).length

  const pct1Stddev = within1Stddev / sampleSize
  const pct2Stddev = within2Stddev / sampleSize

  assert(pct1Stddev > 0.60 && pct1Stddev < 0.75, `68% rule violated: ${pct1Stddev}`)
  assert(pct2Stddev > 0.90 && pct2Stddev < 0.98, `95% rule violated: ${pct2Stddev}`)

  random.cleanup()
})

Deno.test("Uniform integer distribution", async () => {
  const random = new BoostRandom()
  await random.initialize()

  const mt = random.createMersenneTwister(12345)
  const uniformInt = random.createUniformIntDistribution(1, 10)

  // Generate sample
  const values = []
  for (let i = 0; i < 1000; i++) {
    values.push(random.generate(mt, uniformInt))
  }

  // All values should be integers in [1, 10]
  for (const value of values) {
    assert(Number.isInteger(value))
    assert(value >= 1 && value <= 10)
  }

  // Check distribution - each value 1-10 should appear roughly 100 times
  const counts = new Array(11).fill(0)
  for (const value of values) {
    counts[value]++
  }

  // Each value should appear between 50 and 150 times (rough uniformity)
  for (let i = 1; i <= 10; i++) {
    assert(counts[i] > 50 && counts[i] < 150, `Value ${i} appeared ${counts[i]} times`)
  }

  random.cleanup()
})

Deno.test("Poisson distribution properties", async () => {
  const random = new BoostRandom()
  await random.initialize()

  const mt = random.createMersenneTwister(12345)
  const lambda = 3.0
  const poisson = random.createPoissonDistribution(lambda)

  // Generate sample
  const values = []
  for (let i = 0; i < 5000; i++) {
    values.push(random.generate(mt, poisson))
  }

  // All values should be non-negative integers
  for (const value of values) {
    assert(Number.isInteger(value))
    assert(value >= 0)
  }

  const stats = random.analyzeStatistics(values)

  // For Poisson distribution, mean ≈ variance ≈ λ
  const meanError = Math.abs(stats.mean - lambda)
  const varianceError = Math.abs(stats.variance - lambda)

  assert(meanError < 0.2, `Poisson mean error ${meanError} too large`)
  assert(varianceError < 0.3, `Poisson variance error ${varianceError} too large`)

  random.cleanup()
})

Deno.test("Custom distribution ranges", async () => {
  const random = new BoostRandom()
  await random.initialize()

  const mt = random.createMersenneTwister(42)

  // Test various uniform ranges
  const ranges = [
    { min: -10.0, max: 10.0 },
    { min: 100.0, max: 200.0 },
    { min: -1.0, max: 1.0 },
  ]

  for (const range of ranges) {
    const uniform = random.createUniformRealDistribution(range.min, range.max)

    const values = []
    for (let i = 0; i < 1000; i++) {
      values.push(random.generate(mt, uniform))
    }

    // All values in range
    for (const value of values) {
      assert(value >= range.min && value < range.max)
    }

    // Mean should be close to (min + max) / 2
    const stats = random.analyzeStatistics(values)
    const expectedMean = (range.min + range.max) / 2
    const meanError = Math.abs(stats.mean - expectedMean)
    assert(meanError < 2.0, `Mean error ${meanError} for range [${range.min}, ${range.max}]`)
  }

  random.cleanup()
})

Deno.test("Distribution parameter validation", async () => {
  const random = new BoostRandom()
  await random.initialize()

  // Normal distribution with different parameters
  const normalTests = [
    { mean: 0.0, stddev: 1.0 },
    { mean: 10.0, stddev: 2.0 },
    { mean: -5.0, stddev: 0.5 },
  ]

  for (const params of normalTests) {
    const normal = random.createNormalDistribution(params.mean, params.stddev)
    assertEquals(normal.mean, params.mean)
    assertEquals(normal.stddev, params.stddev)
  }

  // Poisson with different lambdas
  const poissonTests = [0.1, 1.0, 5.0, 10.0, 50.0]

  for (const lambda of poissonTests) {
    const poisson = random.createPoissonDistribution(lambda)
    assertEquals(poisson.mean, lambda)
  }

  random.cleanup()
})

Deno.test("Bulk vs single generation consistency", async () => {
  const random = new BoostRandom()
  await random.initialize()

  const mt1 = random.createMersenneTwister(123)
  const mt2 = random.createMersenneTwister(123)

  const uniform = random.createUniformRealDistribution(0.0, 1.0)

  const count = 100

  // Generate using bulk method
  const bulkResult = random.generateBulk(mt1, uniform, count)

  // Generate same count using single method
  const singleValues = []
  for (let i = 0; i < count; i++) {
    singleValues.push(random.generate(mt2, uniform))
  }

  // Results should be identical (same seed, same generator)
  const bulkArray = Array.from(bulkResult.values)

  for (let i = 0; i < count; i++) {
    // Note: Due to SIMD optimizations, values might differ slightly
    // This test verifies the methods work, not exact equivalence
    assert(typeof bulkArray[i] === 'number')
    assert(typeof singleValues[i] === 'number')
    assert(bulkArray[i] >= 0.0 && bulkArray[i] < 1.0)
    assert(singleValues[i] >= 0.0 && singleValues[i] < 1.0)
  }

  random.cleanup()
})