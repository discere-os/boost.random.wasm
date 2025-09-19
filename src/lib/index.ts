/**
 * WebAssembly port of Boost.Random with SIMD optimization
 * Copyright (c) 2025 Superstruct Ltd, New Zealand
 * Licensed under Boost Software License 1.0
 */

import type {
  BoostRandomOptions,
  BulkGenerationResult,
  MersenneTwister,
  NormalDistribution,
  PerformanceBenchmark,
  PoissonDistribution,
  QuasiRandomPoint,
  RandomGenerator,
  SobolGenerator,
  StatisticalQuality,
  UniformIntDistribution,
  UniformRealDistribution,
} from './types.ts'

export default class BoostRandom {
  private module: any = null
  private initialized = false
  private generators = new Set<number>()
  private distributions = new Set<number>()

  constructor(private options: BoostRandomOptions = {}) {
    this.options = {
      simdOptimizations: true,
      maxMemoryMB: 64,
      ...options,
    }
  }

  /**
   * Initialize the WebAssembly module
   */
  async initialize(): Promise<void> {
    if (this.initialized) return

    try {
      const moduleFactory = await this.loadModuleFactory()
      const wasmBinary = await this.loadWasmBinary()

      this.module = await moduleFactory({
        wasmBinary,
        locateFile: (path: string) => {
          if (path.endsWith('.wasm')) {
            return new URL('../../install/wasm/' + path, import.meta.url).href
          }
          return path
        },
      })

      this.setupBindings()
      this.initialized = true
    } catch (error) {
      throw new Error(`Failed to initialize BoostRandom: ${error}`)
    }
  }

  private async loadModuleFactory(): Promise<Function> {
    // Deno-first development environment
    if (typeof globalThis.Deno !== 'undefined') {
      const moduleFactory = (await import('../../install/wasm/boost-random-main.js')).default
      return moduleFactory
    }

    // Web/CDN runtime - try CDN locations with proper ES6 imports
    const cdnUrls = [
      'https://wasm.discere.cloud/boost.random/latest/main/',
      'https://cdn.jsdelivr.net/npm/@discere-os/boost.random.wasm/dist/',
    ]

    for (const url of cdnUrls) {
      try {
        const moduleFactory = (await import(`${url}boost-random-main.js`)).default
        return moduleFactory
      } catch {
        continue
      }
    }

    throw new Error('Failed to load module factory from any source')
  }

  private async loadWasmBinary(): Promise<ArrayBuffer | undefined> {
    // Deno-first development environment
    if (typeof globalThis.Deno !== 'undefined') {
      try {
        const wasmPath = new URL('../../install/wasm/boost-random-main.wasm', import.meta.url).pathname
        const wasmBuffer = await Deno.readFile(wasmPath)
        return wasmBuffer.buffer
      } catch (error) {
        console.warn('Failed to load local WASM binary:', error)
        return undefined
      }
    }

    // Web/CDN runtime - try CDN locations
    const cdnUrls = [
      'https://wasm.discere.cloud/boost.random/latest/main/',
      'https://cdn.jsdelivr.net/npm/@discere-os/boost.random.wasm/dist/',
    ]

    for (const url of cdnUrls) {
      try {
        const response = await fetch(`${url}boost-random-main.wasm`)
        if (response.ok) {
          return await response.arrayBuffer()
        }
      } catch {
        continue
      }
    }

    // Fallback to undefined for embedded WASM
    return undefined
  }

  private setupBindings(): void {
    if (!this.module) throw new Error('Module not initialized')

    // Bind WASM functions with cwrap for type safety
    this._createMersenneTwister = this.module.cwrap('create_mersenne_twister', 'number', ['number'])
    this._createSobolGenerator = this.module.cwrap('create_sobol_generator', 'number', ['number'])
    this._seedGenerator = this.module.cwrap('seed_generator', null, ['number', 'number'])

    this._createUniformRealDistribution = this.module.cwrap('create_uniform_real_distribution', 'number', ['number', 'number'])
    this._createUniformIntDistribution = this.module.cwrap('create_uniform_int_distribution', 'number', ['number', 'number'])
    this._createNormalDistribution = this.module.cwrap('create_normal_distribution', 'number', ['number', 'number'])
    this._createPoissonDistribution = this.module.cwrap('create_poisson_distribution', 'number', ['number'])

    this._generateUniformReal = this.module.cwrap('generate_uniform_real', 'number', ['number', 'number'])
    this._generateUniformInt = this.module.cwrap('generate_uniform_int', 'number', ['number', 'number'])
    this._generateNormal = this.module.cwrap('generate_normal', 'number', ['number', 'number'])
    this._generatePoisson = this.module.cwrap('generate_poisson', 'number', ['number', 'number'])
    this._generateQuasiRandom = this.module.cwrap('generate_quasi_random', 'number', ['number'])

    this._generateBulkUniform = this.module.cwrap('generate_bulk_uniform', null, ['number', 'number', 'number', 'number'])
    this._generateBulkNormal = this.module.cwrap('generate_bulk_normal', null, ['number', 'number', 'number', 'number'])

    this._destroyGenerator = this.module.cwrap('destroy_generator', null, ['number'])
    this._destroyDistribution = this.module.cwrap('destroy_distribution', null, ['number'])
  }

  // Bound WASM functions (setup by setupBindings)
  private _createMersenneTwister!: (seed: number) => number
  private _createSobolGenerator!: (dimensions: number) => number
  private _seedGenerator!: (handle: number, seed: number) => void

  private _createUniformRealDistribution!: (min: number, max: number) => number
  private _createUniformIntDistribution!: (min: number, max: number) => number
  private _createNormalDistribution!: (mean: number, stddev: number) => number
  private _createPoissonDistribution!: (mean: number) => number

  private _generateUniformReal!: (gen: number, dist: number) => number
  private _generateUniformInt!: (gen: number, dist: number) => number
  private _generateNormal!: (gen: number, dist: number) => number
  private _generatePoisson!: (gen: number, dist: number) => number
  private _generateQuasiRandom!: (gen: number) => number

  private _generateBulkUniform!: (gen: number, dist: number, ptr: number, count: number) => void
  private _generateBulkNormal!: (gen: number, dist: number, ptr: number, count: number) => void

  private _destroyGenerator!: (handle: number) => void
  private _destroyDistribution!: (handle: number) => void

  /**
   * Create a Mersenne Twister MT19937 generator
   */
  createMersenneTwister(seed = 5489): MersenneTwister {
    this.assertInitialized()
    const handle = this._createMersenneTwister(seed)
    this.generators.add(handle)

    return {
      handle,
      type: 'mt19937',
      destroyed: false,
    } as MersenneTwister
  }

  /**
   * Create a Sobol quasi-random generator
   */
  createSobolGenerator(dimensions: number): SobolGenerator {
    this.assertInitialized()
    if (dimensions < 1 || dimensions > 32) {
      throw new Error('Sobol dimensions must be between 1 and 32')
    }

    const handle = this._createSobolGenerator(dimensions)
    this.generators.add(handle)

    return {
      handle,
      type: 'sobol',
      dimensions,
      destroyed: false,
    } as SobolGenerator
  }

  /**
   * Seed a generator with a new value
   */
  seed(generator: RandomGenerator, seed: number): void {
    this.assertInitialized()
    this.assertNotDestroyed(generator)
    this._seedGenerator(generator.handle, seed)
  }

  /**
   * Create uniform real distribution [min, max)
   */
  createUniformRealDistribution(min = 0.0, max = 1.0): UniformRealDistribution {
    this.assertInitialized()
    if (min >= max) {
      throw new Error('Uniform distribution: min must be less than max')
    }

    const handle = this._createUniformRealDistribution(min, max)
    this.distributions.add(handle)

    return {
      handle,
      type: 'uniform_real',
      min,
      max,
      destroyed: false,
    } as UniformRealDistribution
  }

  /**
   * Create uniform integer distribution [min, max]
   */
  createUniformIntDistribution(min = 0, max = 100): UniformIntDistribution {
    this.assertInitialized()
    if (min > max) {
      throw new Error('Uniform int distribution: min must be <= max')
    }

    const handle = this._createUniformIntDistribution(min, max)
    this.distributions.add(handle)

    return {
      handle,
      type: 'uniform_int',
      min,
      max,
      destroyed: false,
    } as UniformIntDistribution
  }

  /**
   * Create normal distribution with mean and standard deviation
   */
  createNormalDistribution(mean = 0.0, stddev = 1.0): NormalDistribution {
    this.assertInitialized()
    if (stddev <= 0) {
      throw new Error('Normal distribution: standard deviation must be positive')
    }

    const handle = this._createNormalDistribution(mean, stddev)
    this.distributions.add(handle)

    return {
      handle,
      type: 'normal',
      mean,
      stddev,
      destroyed: false,
    } as NormalDistribution
  }

  /**
   * Create Poisson distribution with given mean
   */
  createPoissonDistribution(mean: number): PoissonDistribution {
    this.assertInitialized()
    if (mean <= 0) {
      throw new Error('Poisson distribution: mean must be positive')
    }

    const handle = this._createPoissonDistribution(mean)
    this.distributions.add(handle)

    return {
      handle,
      type: 'poisson',
      mean,
      destroyed: false,
    } as PoissonDistribution
  }

  /**
   * Generate a single value from a distribution
   */
  generate(generator: RandomGenerator, distribution: UniformRealDistribution): number
  generate(generator: RandomGenerator, distribution: UniformIntDistribution): number
  generate(generator: RandomGenerator, distribution: NormalDistribution): number
  generate(generator: RandomGenerator, distribution: PoissonDistribution): number
  generate(generator: RandomGenerator, distribution: any): number {
    this.assertInitialized()
    this.assertNotDestroyed(generator)
    this.assertNotDestroyed(distribution)

    switch (distribution.type) {
      case 'uniform_real':
        return this._generateUniformReal(generator.handle, distribution.handle)
      case 'uniform_int':
        return this._generateUniformInt(generator.handle, distribution.handle)
      case 'normal':
        return this._generateNormal(generator.handle, distribution.handle)
      case 'poisson':
        return this._generatePoisson(generator.handle, distribution.handle)
      default:
        throw new Error(`Unsupported distribution type: ${distribution.type}`)
    }
  }

  /**
   * Generate quasi-random point
   */
  generateQuasiRandom(generator: SobolGenerator): QuasiRandomPoint {
    this.assertInitialized()
    this.assertNotDestroyed(generator)

    if (generator.type !== 'sobol') {
      throw new Error('Quasi-random generation requires Sobol generator')
    }

    const ptr = this._generateQuasiRandom(generator.handle)
    if (ptr === 0) {
      throw new Error('Failed to generate quasi-random point')
    }

    // Read the coordinates from memory
    const coordinates: number[] = []
    for (let i = 0; i < generator.dimensions; i++) {
      coordinates.push(this.module.HEAPF64[ptr / 8 + i])
    }

    // Free the allocated memory
    this.module._free(ptr)

    return {
      coordinates,
      dimensions: generator.dimensions,
      index: 0, // TODO: Track sequence index
    }
  }

  /**
   * Generate bulk values with SIMD optimization
   */
  generateBulk(
    generator: RandomGenerator,
    distribution: UniformRealDistribution | NormalDistribution,
    count: number,
  ): BulkGenerationResult {
    this.assertInitialized()
    this.assertNotDestroyed(generator)
    this.assertNotDestroyed(distribution)

    if (count <= 0) {
      throw new Error('Count must be positive')
    }

    const startTime = performance.now()

    // Allocate memory for results
    const ptr = this.module._malloc(count * 8) // 8 bytes per double
    const result = new Float64Array(count)

    try {
      // Call appropriate bulk generation function
      if (distribution.type === 'uniform_real') {
        this._generateBulkUniform(generator.handle, distribution.handle, ptr, count)
      } else if (distribution.type === 'normal') {
        this._generateBulkNormal(generator.handle, distribution.handle, ptr, count)
      } else {
        throw new Error(`Bulk generation not supported for ${(distribution as any).type}`)
      }

      // Copy results from WASM memory
      const heapView = new Float64Array(
        this.module.HEAPU8.buffer,
        ptr,
        count,
      )
      result.set(heapView)
    } finally {
      this.module._free(ptr)
    }

    const elapsedMs = performance.now() - startTime
    const simdUsed = Boolean(this.options.simdOptimizations && count >= 32)

    return {
      values: result,
      count,
      simdUsed,
      elapsedMs,
    }
  }

  /**
   * Calculate statistical quality metrics for a sequence
   */
  analyzeStatistics(values: number[]): StatisticalQuality {
    if (values.length === 0) {
      throw new Error('Cannot analyze empty sequence')
    }

    const count = values.length
    let sum = 0
    let min = values[0]
    let max = values[0]

    // Calculate sum, min, max in one pass
    for (const value of values) {
      sum += value
      if (value < min) min = value
      if (value > max) max = value
    }

    const mean = sum / count

    // Calculate variance in second pass
    let sumSquaredDiff = 0
    for (const value of values) {
      const diff = value - mean
      sumSquaredDiff += diff * diff
    }

    const variance = sumSquaredDiff / count
    const stddev = Math.sqrt(variance)

    return {
      mean,
      variance,
      stddev,
      min,
      max,
      count,
    }
  }

  /**
   * Benchmark performance of generation operations
   */
  async benchmark(
    operation: string,
    generator: RandomGenerator,
    distribution: any,
    count: number,
  ): Promise<PerformanceBenchmark> {
    this.assertInitialized()

    const startTime = performance.now()

    if (count === 1) {
      // Single value generation
      this.generate(generator, distribution)
    } else {
      // Bulk generation
      const result = this.generateBulk(generator, distribution, count)
      const totalTimeMs = performance.now() - startTime

      return {
        operation,
        count,
        totalTimeMs,
        valuesPerSecond: Math.round((count / totalTimeMs) * 1000),
        mbPerSecond: (count * 8) / (totalTimeMs / 1000) / (1024 * 1024),
        simdUsed: result.simdUsed,
      }
    }

    const totalTimeMs = performance.now() - startTime

    return {
      operation,
      count,
      totalTimeMs,
      valuesPerSecond: Math.round((count / totalTimeMs) * 1000),
      simdUsed: false,
    }
  }

  /**
   * Check if module is initialized
   */
  isInitialized(): boolean {
    return this.initialized
  }

  /**
   * Cleanup all resources
   */
  cleanup(): void {
    if (!this.initialized) return

    // Destroy all generators
    for (const handle of this.generators) {
      this._destroyGenerator(handle)
    }
    this.generators.clear()

    // Destroy all distributions
    for (const handle of this.distributions) {
      this._destroyDistribution(handle)
    }
    this.distributions.clear()

    this.module = null
    this.initialized = false
  }

  private assertInitialized(): void {
    if (!this.initialized) {
      throw new Error('BoostRandom not initialized. Call initialize() first.')
    }
  }

  private assertNotDestroyed(obj: { destroyed: boolean }): void {
    if (obj.destroyed) {
      throw new Error('Object has been destroyed')
    }
  }
}

// Export types
export * from './types.ts'