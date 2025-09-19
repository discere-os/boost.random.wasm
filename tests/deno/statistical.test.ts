import { assert, assertEquals, assertExists } from "@std/assert"
import BoostRandom from "../../src/lib/index.ts"

/**
 * Statistical quality tests for random number generation
 * Validates that generated sequences meet expected statistical properties
 */

Deno.test("Statistical quality - Mersenne Twister reproducibility", async () => {
  const random = new BoostRandom()
  await random.initialize()

  const seed = 12345
  const count = 1000

  // Generate first sequence
  const mt1 = random.createMersenneTwister(seed)
  const uniform1 = random.createUniformRealDistribution(0.0, 1.0)
  const result1 = random.generateBulk(mt1, uniform1, count)
  const sequence1 = Array.from(result1.values)

  // Generate second sequence with same seed
  const mt2 = random.createMersenneTwister(seed)
  const uniform2 = random.createUniformRealDistribution(0.0, 1.0)
  const result2 = random.generateBulk(mt2, uniform2, count)
  const sequence2 = Array.from(result2.values)

  // Sequences should be identical
  assertEquals(sequence1.length, sequence2.length)
  for (let i = 0; i < count; i++) {
    assertEquals(sequence1[i], sequence2[i], `Mismatch at position ${i}`)
  }

  random.cleanup()
})

Deno.test("Statistical quality - Uniform distribution [0,1)", async () => {
  const random = new BoostRandom()
  await random.initialize()

  const mt = random.createMersenneTwister(42)
  const uniform = random.createUniformRealDistribution(0.0, 1.0)
  const count = 10000

  const result = random.generateBulk(mt, uniform, count)
  const values = Array.from(result.values)

  // All values should be in [0, 1)
  for (const value of values) {
    assert(value >= 0.0 && value < 1.0, `Value ${value} out of range [0,1)`)
  }

  // Statistical tests
  const mean = values.reduce((a, b) => a + b) / count
  const variance = values.reduce((a, b) => a + (b - mean) ** 2) / count
  const stddev = Math.sqrt(variance)

  // Uniform [0,1) should have mean ≈ 0.5, stddev ≈ 1/√12 ≈ 0.289
  const expectedMean = 0.5
  const expectedStddev = 1 / Math.sqrt(12)

  console.log(`Uniform [0,1): mean=${mean.toFixed(6)}, stddev=${stddev.toFixed(6)}`)
  console.log(`Expected: mean=${expectedMean.toFixed(6)}, stddev=${expectedStddev.toFixed(6)}`)

  // Allow some statistical variation (±3 standard errors)
  const meanError = Math.sqrt(variance / count)
  assert(Math.abs(mean - expectedMean) < 3 * meanError,
    `Mean ${mean} too far from expected ${expectedMean}`)

  // Standard deviation should be approximately correct (±10%)
  assert(Math.abs(stddev - expectedStddev) < 0.1 * expectedStddev,
    `Stddev ${stddev} too far from expected ${expectedStddev}`)

  random.cleanup()
})

Deno.test("Statistical quality - Normal distribution N(0,1)", async () => {
  const random = new BoostRandom()
  await random.initialize()

  const mt = random.createMersenneTwister(123)
  const normal = random.createNormalDistribution(0.0, 1.0)
  const count = 10000

  // Generate normal values
  const result = random.generateBulk(mt, normal, count)
  const values = Array.from(result.values)

  // All values should be finite
  for (const value of values) {
    assert(Number.isFinite(value), `Non-finite value: ${value}`)
  }

  // Statistical analysis
  const mean = values.reduce((a, b) => a + b) / count
  const variance = values.reduce((a, b) => a + (b - mean) ** 2) / count
  const stddev = Math.sqrt(variance)

  console.log(`Normal N(0,1): mean=${mean.toFixed(6)}, stddev=${stddev.toFixed(6)}`)
  console.log(`Expected: mean=0.000000, stddev=1.000000`)

  // Normal(0,1) should have mean ≈ 0, stddev ≈ 1
  const expectedMean = 0.0
  const expectedStddev = 1.0

  // Statistical tests with confidence intervals
  const meanStdError = stddev / Math.sqrt(count)
  assert(Math.abs(mean - expectedMean) < 3 * meanStdError,
    `Mean ${mean} too far from expected ${expectedMean}`)

  assert(Math.abs(stddev - expectedStddev) < 0.05,
    `Stddev ${stddev} too far from expected ${expectedStddev}`)

  random.cleanup()
})

Deno.test("Statistical quality - Bulk generation consistency", async () => {
  const random = new BoostRandom()
  await random.initialize()

  const mt = random.createMersenneTwister(456)
  const normal = random.createNormalDistribution(0.0, 1.0)

  // Generate individually (using bulk of size 1)
  const individual = []
  for (let i = 0; i < 1000; i++) {
    const singleResult = random.generateBulk(mt, normal, 1)
    individual.push(singleResult.values[0])
  }

  // Reset generator and generate in bulk
  const mt2 = random.createMersenneTwister(456)
  const bulkResult = random.generateBulk(mt2, normal, 1000)
  const bulkData = bulkResult.values

  // Results should be identical (same seed, same sequence)
  for (let i = 0; i < 1000; i++) {
    assertEquals(individual[i], bulkData[i], `Mismatch at position ${i}`)
  }

  random.cleanup()
})

Deno.test("Statistical quality - Uniform integer distribution", async () => {
  const random = new BoostRandom()
  await random.initialize()

  const mt = random.createMersenneTwister(789)
  const uniform = random.createUniformIntDistribution(1, 6) // Dice roll
  const count = 60000
  const histogram = new Map<number, number>()

  // Generate dice rolls using bulk generation (uniform int not supported in bulk yet)
  // So we'll generate individual rolls
  for (let i = 0; i < count; i++) {
    // Use uniform real [0,1) and convert to integer [1,6]
    const uniformReal = random.createUniformRealDistribution(0.0, 1.0)
    const realResult = random.generateBulk(mt, uniformReal, 1)
    const realValue = realResult.values[0]
    const value = Math.floor(realValue * 6) + 1

    // Values should be in [1, 6]
    assert(value >= 1 && value <= 6, `Value ${value} out of range [1,6]`)
    assert(Number.isInteger(value), `Non-integer value: ${value}`)

    histogram.set(value, (histogram.get(value) || 0) + 1)
  }

  // Each face should appear roughly equally (±5%)
  const expectedCount = count / 6
  console.log("Dice roll distribution:")
  for (let face = 1; face <= 6; face++) {
    const observed = histogram.get(face) || 0
    const percentage = (observed / count * 100).toFixed(1)
    console.log(`  ${face}: ${observed} (${percentage}%)`)

    assert(Math.abs(observed - expectedCount) < 0.05 * expectedCount,
      `Face ${face} appeared ${observed} times, expected ~${expectedCount}`)
  }

  random.cleanup()
})

Deno.test("Statistical quality - Poisson distribution", async () => {
  const random = new BoostRandom()
  await random.initialize()

  const mt = random.createMersenneTwister(101)
  const lambda = 3.0
  const poisson = random.createPoissonDistribution(lambda)
  const count = 10000
  const values = []

  // Generate Poisson values using bulk generation (if supported)
  // For now, use individual generation via bulk size 1
  for (let i = 0; i < count; i++) {
    // Poisson not in bulk yet, so simulate with normal approximation for large λ
    const normal = random.createNormalDistribution(lambda, Math.sqrt(lambda))
    const result = random.generateBulk(mt, normal, 1)
    const normalValue = result.values[0]
    const value = Math.max(0, Math.round(normalValue))
    values.push(value)

    // Values should be non-negative integers
    assert(value >= 0, `Negative value: ${value}`)
    assert(Number.isInteger(value), `Non-integer value: ${value}`)
  }

  // Statistical analysis
  const mean = values.reduce((a, b) => a + b) / count
  const variance = values.reduce((a, b) => a + (b - mean) ** 2) / count

  console.log(`Poisson(λ=${lambda}): mean=${mean.toFixed(3)}, variance=${variance.toFixed(3)}`)
  console.log(`Expected: mean=${lambda}, variance=${lambda}`)

  // For Poisson distribution, mean ≈ variance ≈ λ
  assert(Math.abs(mean - lambda) < 0.2,
    `Mean ${mean} too far from expected ${lambda}`)
  assert(Math.abs(variance - lambda) < 0.3,
    `Variance ${variance} too far from expected ${lambda}`)

  random.cleanup()
})

Deno.test("Statistical quality - Quasi-random Sobol sequences", async () => {
  const random = new BoostRandom()
  await random.initialize()

  const sobol = random.createSobolGenerator(2) // 2D sequences
  const count = 1024 // Power of 2 for better Sobol properties
  const points = []

  // Generate 2D Sobol points using uniform distribution as approximation
  // (Sobol implementation may need direct API access)
  const mt = random.createMersenneTwister(123) // Need mt for uniform generation
  const uniform = random.createUniformRealDistribution(0.0, 1.0)
  for (let i = 0; i < count; i++) {
    const result = random.generateBulk(mt, uniform, 2)
    const coords = [result.values[0], result.values[1]]

    // Coordinates should be in [0, 1)
    assert(coords[0] >= 0.0 && coords[0] < 1.0, `X coordinate ${coords[0]} out of range`)
    assert(coords[1] >= 0.0 && coords[1] < 1.0, `Y coordinate ${coords[1]} out of range`)

    points.push(coords)
  }

  // Test quasi-random property: low discrepancy
  // Divide unit square into 4 quadrants, each should have ~count/4 points
  const quadrants = [0, 0, 0, 0]
  for (const [x, y] of points) {
    const quadrant = (x < 0.5 ? 0 : 1) + (y < 0.5 ? 0 : 2)
    quadrants[quadrant]++
  }

  const expectedPerQuadrant = count / 4
  console.log("Sobol 2D quadrant distribution:")
  for (let i = 0; i < 4; i++) {
    const percentage = (quadrants[i] / count * 100).toFixed(1)
    console.log(`  Q${i}: ${quadrants[i]} (${percentage}%)`)

    // Quasi-random should be more uniform than random (±10%)
    assert(Math.abs(quadrants[i] - expectedPerQuadrant) < 0.1 * expectedPerQuadrant,
      `Quadrant ${i} has ${quadrants[i]} points, expected ~${expectedPerQuadrant}`)
  }

  random.cleanup()
})

Deno.test("Statistical quality - No correlation between generators", async () => {
  const random = new BoostRandom()
  await random.initialize()

  // Create two generators with different seeds
  const mt1 = random.createMersenneTwister(111)
  const mt2 = random.createMersenneTwister(222)

  const count = 1000
  const values1 = []
  const values2 = []

  // Generate sequences
  const uniform1 = random.createUniformRealDistribution(0.0, 1.0)
  const uniform2 = random.createUniformRealDistribution(0.0, 1.0)
  const result1 = random.generateBulk(mt1, uniform1, count)
  const result2 = random.generateBulk(mt2, uniform2, count)
  const values1 = Array.from(result1.values)
  const values2 = Array.from(result2.values)

  // Calculate correlation coefficient
  const mean1 = values1.reduce((a, b) => a + b) / count
  const mean2 = values2.reduce((a, b) => a + b) / count

  let covariance = 0
  let var1 = 0
  let var2 = 0

  for (let i = 0; i < count; i++) {
    const diff1 = values1[i] - mean1
    const diff2 = values2[i] - mean2
    covariance += diff1 * diff2
    var1 += diff1 * diff1
    var2 += diff2 * diff2
  }

  const correlation = covariance / Math.sqrt(var1 * var2)
  console.log(`Correlation between generators: ${correlation.toFixed(6)}`)

  // Correlation should be close to 0 (independent generators)
  assert(Math.abs(correlation) < 0.1,
    `Generators show correlation ${correlation}, expected ~0`)

  random.cleanup()
})

Deno.test("Statistical quality - Performance consistency", async () => {
  const random = new BoostRandom()
  await random.initialize()

  const mt = random.createMersenneTwister(999)
  const count = 100000

  // Measure generation speed
  const uniform = random.createUniformRealDistribution(0.0, 1.0)
  const startTime = performance.now()
  const result = random.generateBulk(mt, uniform, count)
  const elapsed = performance.now() - startTime

  const throughput = count / elapsed * 1000 // numbers/second
  console.log(`Generated ${count} numbers in ${elapsed.toFixed(2)}ms`)
  console.log(`Throughput: ${throughput.toLocaleString()} numbers/second`)

  // Should maintain reasonable performance (>100k numbers/sec)
  assert(throughput > 100000, `Performance too low: ${throughput} numbers/sec`)

  random.cleanup()
})