#!/usr/bin/env -S deno run --allow-read --allow-write

import BoostRandom from './src/lib/index.ts'

async function demo() {
  console.log('🎲 Boost.Random WASM Demo')
  console.log('=' + '='.repeat(50))

  const random = new BoostRandom({
    simdOptimizations: true,
    maxMemoryMB: 64,
  })

  console.log('📦 Initializing WebAssembly module...')
  await random.initialize()
  console.log('✅ Initialization complete')

  // Create generators
  console.log('\n🎯 Creating Generators')
  const mt = random.createMersenneTwister(12345)
  console.log(`✓ Mersenne Twister created (seed: 12345)`)

  const sobol = random.createSobolGenerator(3)
  console.log(`✓ Sobol generator created (3D)`)

  // Create distributions
  console.log('\n📊 Creating Distributions')
  const uniform = random.createUniformRealDistribution(0.0, 1.0)
  console.log(`✓ Uniform real [0, 1)`)

  const normal = random.createNormalDistribution(0.0, 1.0)
  console.log(`✓ Normal (μ=0, σ=1)`)

  const poisson = random.createPoissonDistribution(3.5)
  console.log(`✓ Poisson (λ=3.5)`)

  const uniformInt = random.createUniformIntDistribution(1, 100)
  console.log(`✓ Uniform int [1, 100]`)

  // Generate single values
  console.log('\n🔢 Single Value Generation')
  console.log(`Uniform real: ${random.generate(mt, uniform).toFixed(6)}`)
  console.log(`Normal: ${random.generate(mt, normal).toFixed(6)}`)
  console.log(`Poisson: ${random.generate(mt, poisson)}`)
  console.log(`Uniform int: ${random.generate(mt, uniformInt)}`)

  // Generate quasi-random point
  const qrPoint = random.generateQuasiRandom(sobol)
  console.log(`Quasi-random 3D: [${qrPoint.coordinates.map(x => x.toFixed(4)).join(', ')}]`)

  // Bulk generation with performance measurement
  console.log('\n⚡ Bulk Generation Performance')

  const counts = [100, 1000, 10000]

  for (const count of counts) {
    // Uniform bulk generation
    const startTime = performance.now()
    const uniformResults = random.generateBulk(mt, uniform, count)
    const elapsedMs = performance.now() - startTime

    console.log(`\n📈 Uniform Real (${count.toLocaleString()} values):`)
    console.log(`  Time: ${elapsedMs.toFixed(2)}ms`)
    console.log(`  SIMD: ${uniformResults.simdUsed ? 'Yes' : 'No'}`)
    console.log(`  Rate: ${(count / elapsedMs * 1000).toFixed(0)} values/sec`)
    console.log(`  Throughput: ${((count * 8) / (elapsedMs / 1000) / (1024 * 1024)).toFixed(1)} MB/s`)

    // Normal bulk generation
    const startTime2 = performance.now()
    const normalResults = random.generateBulk(mt, normal, count)
    const elapsedMs2 = performance.now() - startTime2

    console.log(`📈 Normal (${count.toLocaleString()} values):`)
    console.log(`  Time: ${elapsedMs2.toFixed(2)}ms`)
    console.log(`  SIMD: ${normalResults.simdUsed ? 'Yes' : 'No'}`)
    console.log(`  Rate: ${(count / elapsedMs2 * 1000).toFixed(0)} values/sec`)
    console.log(`  Throughput: ${((count * 8) / (elapsedMs2 / 1000) / (1024 * 1024)).toFixed(1)} MB/s`)
  }

  // Statistical analysis
  console.log('\n📊 Statistical Quality Analysis')
  const testSample = random.generateBulk(mt, normal, 10000)
  const stats = random.analyzeStatistics(Array.from(testSample.values))

  console.log(`Sample size: ${stats.count.toLocaleString()}`)
  console.log(`Mean: ${stats.mean.toFixed(6)} (expected: 0.000000)`)
  console.log(`Std dev: ${stats.stddev.toFixed(6)} (expected: 1.000000)`)
  console.log(`Min: ${stats.min.toFixed(6)}`)
  console.log(`Max: ${stats.max.toFixed(6)}`)
  console.log(`Variance: ${stats.variance.toFixed(6)}`)

  // Benchmark different operations
  console.log('\n🏃 Performance Benchmarks')

  const benchmarkResults = []

  // Single generation benchmarks
  const singleCount = 10000
  const singleBench = await random.benchmark('Single Uniform', mt, uniform, 1)
  console.log(`Single uniform: ${(singleCount / (singleBench.totalTimeMs)).toFixed(0)} ops/ms`)

  // Bulk generation benchmarks
  const bulkBench = await random.benchmark('Bulk Uniform 10K', mt, uniform, 10000)
  benchmarkResults.push(bulkBench)

  const normalBench = await random.benchmark('Bulk Normal 10K', mt, normal, 10000)
  benchmarkResults.push(normalBench)

  for (const bench of benchmarkResults) {
    console.log(`${bench.operation}:`)
    console.log(`  ${bench.valuesPerSecond.toLocaleString()} values/sec`)
    console.log(`  ${bench.mbPerSecond?.toFixed(1)} MB/s`)
    console.log(`  SIMD: ${bench.simdUsed ? 'Yes' : 'No'}`)
  }

  // Demonstrate seeding reproducibility
  console.log('\n🔁 Reproducibility Test')
  random.seed(mt, 42)
  const seq1 = [
    random.generate(mt, uniform),
    random.generate(mt, uniform),
    random.generate(mt, uniform),
  ]

  random.seed(mt, 42)
  const seq2 = [
    random.generate(mt, uniform),
    random.generate(mt, uniform),
    random.generate(mt, uniform),
  ]

  const identical = seq1.every((val, i) => val === seq2[i])
  console.log(`Sequences identical: ${identical ? '✅ Yes' : '❌ No'}`)
  console.log(`Sequence 1: [${seq1.map(x => x.toFixed(6)).join(', ')}]`)
  console.log(`Sequence 2: [${seq2.map(x => x.toFixed(6)).join(', ')}]`)

  console.log('\n🧹 Cleaning up...')
  random.cleanup()
  console.log('✅ Demo complete!')
}

if (import.meta.main) {
  await demo().catch(console.error)
}