/**
 * Basic functionality tests for Boost.Random WASM
 */

import { assert, assertEquals, assertExists, assertThrows } from "@std/assert"
import BoostRandom from "../../src/lib/index.ts"

Deno.test("BoostRandom initialization", async () => {
  const random = new BoostRandom()
  assertExists(random)
  assert(!random.isInitialized())

  await random.initialize()
  assert(random.isInitialized())

  random.cleanup()
})

Deno.test("Generator creation", async () => {
  const random = new BoostRandom()
  await random.initialize()

  // Mersenne Twister
  const mt = random.createMersenneTwister(12345)
  assertExists(mt)
  assertEquals(mt.type, 'mt19937')
  assert(!mt.destroyed)

  // Sobol generator
  const sobol = random.createSobolGenerator(2)
  assertExists(sobol)
  assertEquals(sobol.type, 'sobol')
  assertEquals(sobol.dimensions, 2)
  assert(!sobol.destroyed)

  // Invalid dimensions should throw
  assertThrows(() => {
    random.createSobolGenerator(0)
  })

  assertThrows(() => {
    random.createSobolGenerator(33)
  })

  random.cleanup()
})

Deno.test("Distribution creation", async () => {
  const random = new BoostRandom()
  await random.initialize()

  // Uniform real
  const uniform = random.createUniformRealDistribution(0.0, 1.0)
  assertExists(uniform)
  assertEquals(uniform.type, 'uniform_real')
  assertEquals(uniform.min, 0.0)
  assertEquals(uniform.max, 1.0)

  // Uniform int
  const uniformInt = random.createUniformIntDistribution(1, 100)
  assertExists(uniformInt)
  assertEquals(uniformInt.type, 'uniform_int')
  assertEquals(uniformInt.min, 1)
  assertEquals(uniformInt.max, 100)

  // Normal
  const normal = random.createNormalDistribution(0.0, 1.0)
  assertExists(normal)
  assertEquals(normal.type, 'normal')
  assertEquals(normal.mean, 0.0)
  assertEquals(normal.stddev, 1.0)

  // Poisson
  const poisson = random.createPoissonDistribution(3.5)
  assertExists(poisson)
  assertEquals(poisson.type, 'poisson')
  assertEquals(poisson.mean, 3.5)

  // Invalid parameters should throw
  assertThrows(() => {
    random.createUniformRealDistribution(1.0, 1.0) // min >= max
  })

  assertThrows(() => {
    random.createNormalDistribution(0.0, 0.0) // stddev <= 0
  })

  assertThrows(() => {
    random.createPoissonDistribution(-1.0) // mean <= 0
  })

  random.cleanup()
})

Deno.test("Single value generation", async () => {
  const random = new BoostRandom()
  await random.initialize()

  const mt = random.createMersenneTwister(42)
  const uniform = random.createUniformRealDistribution(0.0, 1.0)
  const uniformInt = random.createUniformIntDistribution(1, 100)
  const normal = random.createNormalDistribution(0.0, 1.0)
  const poisson = random.createPoissonDistribution(3.0)

  // Generate values and check basic properties
  const uniformValue = random.generate(mt, uniform)
  assert(typeof uniformValue === 'number')
  assert(uniformValue >= 0.0 && uniformValue < 1.0)

  const intValue = random.generate(mt, uniformInt)
  assert(Number.isInteger(intValue))
  assert(intValue >= 1 && intValue <= 100)

  const normalValue = random.generate(mt, normal)
  assert(typeof normalValue === 'number')
  assert(isFinite(normalValue))

  const poissonValue = random.generate(mt, poisson)
  assert(Number.isInteger(poissonValue))
  assert(poissonValue >= 0)

  random.cleanup()
})

Deno.test("Seeding and reproducibility", async () => {
  const random = new BoostRandom()
  await random.initialize()

  const mt = random.createMersenneTwister()
  const uniform = random.createUniformRealDistribution(0.0, 1.0)

  // Generate sequence with seed 123
  random.seed(mt, 123)
  const sequence1 = []
  for (let i = 0; i < 10; i++) {
    sequence1.push(random.generate(mt, uniform))
  }

  // Generate sequence with same seed
  random.seed(mt, 123)
  const sequence2 = []
  for (let i = 0; i < 10; i++) {
    sequence2.push(random.generate(mt, uniform))
  }

  // Sequences should be identical
  assertEquals(sequence1, sequence2)

  // Different seed should produce different sequence
  random.seed(mt, 456)
  const sequence3 = []
  for (let i = 0; i < 10; i++) {
    sequence3.push(random.generate(mt, uniform))
  }

  assert(JSON.stringify(sequence1) !== JSON.stringify(sequence3))

  random.cleanup()
})

Deno.test("Bulk generation", async () => {
  const random = new BoostRandom()
  await random.initialize()

  const mt = random.createMersenneTwister(42)
  const uniform = random.createUniformRealDistribution(0.0, 1.0)
  const normal = random.createNormalDistribution(0.0, 1.0)

  // Small bulk generation
  const smallResult = random.generateBulk(mt, uniform, 10)
  assertEquals(smallResult.count, 10)
  assertEquals(smallResult.values.length, 10)
  assert(typeof smallResult.elapsedMs === 'number')
  assert(typeof smallResult.simdUsed === 'boolean')

  // All values should be in range
  for (const value of smallResult.values) {
    assert(value >= 0.0 && value < 1.0)
  }

  // Large bulk generation (should trigger SIMD)
  const largeResult = random.generateBulk(mt, normal, 1000)
  assertEquals(largeResult.count, 1000)
  assertEquals(largeResult.values.length, 1000)

  // For large counts, SIMD should be used
  if (random.options.simdOptimizations) {
    assert(largeResult.simdUsed)
  }

  random.cleanup()
})

Deno.test("Statistical analysis", async () => {
  const random = new BoostRandom()
  await random.initialize()

  // Test with known values
  const testValues = [1, 2, 3, 4, 5]
  const stats = random.analyzeStatistics(testValues)

  assertEquals(stats.count, 5)
  assertEquals(stats.mean, 3)
  assertEquals(stats.min, 1)
  assertEquals(stats.max, 5)
  assertEquals(stats.variance, 2)
  assertEquals(stats.stddev, Math.sqrt(2))

  // Empty array should throw
  assertThrows(() => {
    random.analyzeStatistics([])
  })

  random.cleanup()
})

Deno.test("Error handling", async () => {
  const random = new BoostRandom()

  // Using before initialization should throw
  assertThrows(() => {
    random.createMersenneTwister()
  })

  await random.initialize()

  const mt = random.createMersenneTwister()
  const uniform = random.createUniformRealDistribution(0.0, 1.0)

  // Invalid bulk generation count
  assertThrows(() => {
    random.generateBulk(mt, uniform, 0)
  })

  assertThrows(() => {
    random.generateBulk(mt, uniform, -10)
  })

  random.cleanup()
})

Deno.test("Cleanup and resource management", async () => {
  const random = new BoostRandom()
  await random.initialize()

  // Create some generators and distributions
  const mt = random.createMersenneTwister()
  const uniform = random.createUniformRealDistribution(0.0, 1.0)

  // Should work before cleanup
  const value = random.generate(mt, uniform)
  assert(typeof value === 'number')

  // Cleanup
  random.cleanup()
  assert(!random.isInitialized())

  // Should throw after cleanup
  assertThrows(() => {
    random.generate(mt, uniform)
  })
})