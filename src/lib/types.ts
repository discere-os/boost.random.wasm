/**
 * Type definitions for Boost.Random WebAssembly port
 * Copyright (c) 2025 Superstruct Ltd, New Zealand
 * Licensed under Boost Software License 1.0
 */

/**
 * Configuration options for BoostRandom initialization
 */
export interface BoostRandomOptions {
  /** Enable SIMD optimizations for bulk generation (default: true) */
  simdOptimizations?: boolean
  /** Maximum memory usage in MB (default: 64) */
  maxMemoryMB?: number
}

/**
 * Base interface for all random number generators
 */
export interface RandomGenerator {
  /** Internal generator handle (do not access directly) */
  readonly handle: number
  /** Generator type identifier */
  readonly type: string
  /** Whether the generator has been destroyed */
  readonly destroyed: boolean
}

/**
 * Mersenne Twister 19937 generator
 * Period: 2^19937 - 1, excellent statistical properties
 */
export interface MersenneTwister extends RandomGenerator {
  readonly type: 'mt19937'
}

/**
 * Sobol quasi-random sequence generator
 * Produces low-discrepancy sequences for Monte Carlo integration
 */
export interface SobolGenerator extends RandomGenerator {
  readonly type: 'sobol'
  /** Number of dimensions in the sequence */
  readonly dimensions: number
}

/**
 * Base interface for all probability distributions
 */
export interface Distribution {
  /** Internal distribution handle (do not access directly) */
  readonly handle: number
  /** Distribution type identifier */
  readonly type: string
  /** Whether the distribution has been destroyed */
  readonly destroyed: boolean
}

/**
 * Uniform real distribution [min, max)
 */
export interface UniformRealDistribution extends Distribution {
  readonly type: 'uniform_real'
  /** Minimum value (inclusive) */
  readonly min: number
  /** Maximum value (exclusive) */
  readonly max: number
}

/**
 * Uniform integer distribution [min, max]
 */
export interface UniformIntDistribution extends Distribution {
  readonly type: 'uniform_int'
  /** Minimum value (inclusive) */
  readonly min: number
  /** Maximum value (inclusive) */
  readonly max: number
}

/**
 * Normal (Gaussian) distribution
 */
export interface NormalDistribution extends Distribution {
  readonly type: 'normal'
  /** Mean (μ) */
  readonly mean: number
  /** Standard deviation (σ) */
  readonly stddev: number
}

/**
 * Poisson distribution
 */
export interface PoissonDistribution extends Distribution {
  readonly type: 'poisson'
  /** Mean (λ) - average number of events */
  readonly mean: number
}

/**
 * Result from bulk generation operations
 */
export interface BulkGenerationResult {
  /** Generated values */
  values: Float64Array
  /** Number of values generated */
  count: number
  /** Whether SIMD optimization was used */
  simdUsed: boolean
  /** Generation time in milliseconds */
  elapsedMs: number
}

/**
 * Statistical quality metrics for generated sequences
 */
export interface StatisticalQuality {
  /** Sample mean */
  mean: number
  /** Sample variance */
  variance: number
  /** Sample standard deviation */
  stddev: number
  /** Minimum value */
  min: number
  /** Maximum value */
  max: number
  /** Number of samples */
  count: number
}

/**
 * Performance benchmarking results
 */
export interface PerformanceBenchmark {
  /** Operation name */
  operation: string
  /** Number of values generated */
  count: number
  /** Total time in milliseconds */
  totalTimeMs: number
  /** Values per second */
  valuesPerSecond: number
  /** Megabytes processed per second (for bulk ops) */
  mbPerSecond?: number
  /** Whether SIMD was used */
  simdUsed: boolean
}

/**
 * Quasi-random sequence point (multi-dimensional)
 */
export interface QuasiRandomPoint {
  /** Coordinate values [0,1) */
  coordinates: number[]
  /** Dimension count */
  dimensions: number
  /** Sequence index */
  index: number
}

/**
 * Generator factory function type
 */
export type GeneratorFactory<T extends RandomGenerator> = (
  ...args: unknown[]
) => T

/**
 * Distribution factory function type
 */
export type DistributionFactory<T extends Distribution> = (
  ...args: unknown[]
) => T

/**
 * Bulk generation function type
 */
export type BulkGenerator<T extends Distribution> = (
  generator: RandomGenerator,
  distribution: T,
  count: number
) => BulkGenerationResult