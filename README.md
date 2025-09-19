# @discere-os/boost.random.wasm

WebAssembly port of Boost.Random - A complete system for random number generation with pseudo-random and quasi-random number generators, statistical distributions, and high-performance algorithms.

[![CI/CD](https://github.com/discere-os/discere-nucleus/actions/workflows/boost.random-wasm-ci.yml/badge.svg)](https://github.com/discere-os/discere-nucleus/actions)
[![JSR](https://jsr.io/badges/@discere-os/boost.random.wasm)](https://jsr.io/@discere-os/boost.random.wasm)
[![npm version](https://badge.fury.io/js/@discere-os%2Fboost.random.wasm.svg)](https://badge.fury.io/js/@discere-os%2Fboost.random.wasm)
[![License](https://img.shields.io/badge/License-BSL--1.0-blue.svg)](LICENSE)
[![Status](https://img.shields.io/badge/status-alpha-orange.svg)](https://github.com/discere-os/discere-nucleus)

## Features

- **Comprehensive Random Number Generation System**: Complete implementation of Boost.Random library
- **Pseudo-Random Number Generators**: Mersenne Twister, Linear Congruential, Lagged Fibonacci, and more
- **Quasi-Random Number Generators**: Low-discrepancy sequences for high-dimensional integration
- **Statistical Distributions**: Uniform, Normal, Exponential, Gamma, Beta, Binomial, Poisson, and many more
- **High-Performance Algorithms**: SIMD-optimized for enhanced performance in WebAssembly
- **Complete TypeScript API**: Type-safe interfaces with comprehensive documentation
- **C++ Standards Compliance**: Full compatibility with C++11 `<random>` facilities
- **Seeding and State Management**: Sophisticated seeding mechanisms and state serialization
- **Quality Assurance**: Extensive test suite ensuring statistical quality

## Random Number Generators

### Pseudo-Random Number Generators
- **Mersenne Twister**: `mt19937`, `mt19937_64` - Industry standard with long period
- **Linear Congruential**: `minstd_rand0`, `minstd_rand` - Fast generators for simple use cases
- **Lagged Fibonacci**: `lagged_fibonacci607`, `lagged_fibonacci1279` - High-quality generators
- **Combined Generators**: `ecuyer1988`, `kreutzer1986` - Multiple generator combinations
- **Tausworthe**: `taus88` - Fast generator with good statistical properties

### Quasi-Random Number Generators
- **Sobol Sequences**: For high-dimensional integration and Monte Carlo methods
- **Niederreiter Sequences**: Alternative low-discrepancy sequences
- **Faure Sequences**: Additional quasi-random sequence implementation

## Statistical Distributions

### Continuous Distributions
- **Uniform**: Uniform real distribution
- **Normal**: Standard and general normal distributions
- **Exponential**: Exponential distribution with configurable rate
- **Gamma**: Gamma distribution with shape and scale parameters
- **Beta**: Beta distribution for probability modeling
- **Chi-Squared**: Chi-squared distribution for statistical testing
- **Student's t**: t-distribution for statistical analysis
- **F-distribution**: F-distribution for variance testing
- **Weibull**: Weibull distribution for reliability analysis
- **Extreme Value**: Gumbel distribution
- **Cauchy**: Cauchy distribution
- **Fisher F**: F-distribution
- **Lognormal**: Log-normal distribution
- **Triangle**: Triangular distribution
- **Uniform on Sphere**: Uniform distribution on n-dimensional sphere

### Discrete Distributions
- **Uniform Integer**: Uniform integer distribution
- **Binomial**: Binomial distribution
- **Negative Binomial**: Negative binomial distribution
- **Geometric**: Geometric distribution
- **Poisson**: Poisson distribution for rare events
- **Hypergeometric**: Hypergeometric distribution
- **Discrete**: General discrete distribution

## Quick Start

```bash
# Install via npm
npm install @discere-os/boost.random.wasm

# Or use with Deno
import BoostRandom from "https://deno.land/x/boost_random_wasm/mod.ts"
```

## Usage

```typescript
import BoostRandom from '@discere-os/boost.random.wasm'

const random = new BoostRandom()
await random.initialize()

// Create a Mersenne Twister generator
const mt = random.createMersenneTwister19937()
random.seed(mt, 12345)

// Generate uniform random numbers
const uniformDist = random.createUniformRealDistribution(0.0, 1.0)
const randomValue = random.generate(uniformDist, mt)

// Generate normal distribution
const normalDist = random.createNormalDistribution(0.0, 1.0)
const normalValue = random.generate(normalDist, mt)

// Generate from discrete distributions
const poissonDist = random.createPoissonDistribution(3.5)
const poissonValue = random.generate(poissonDist, mt)

// Use quasi-random sequences for Monte Carlo
const sobol = random.createSobolGenerator(3) // 3-dimensional
const point = random.generateQuasiRandom(sobol)
```

### Advanced Features

```typescript
// Seeding with seed sequences
const seedSeq = random.createSeedSequence([1, 2, 3, 4, 5])
random.seedFromSequence(mt, seedSeq)

// State serialization
const state = random.saveState(mt)
// ... later ...
random.loadState(mt, state)

// Variate generators (legacy interface)
const variate = random.createVariateGenerator(mt, normalDist)
const sample = random.generateVariate(variate)

// Generate canonical random numbers
const canonical = random.generateCanonical(mt, 32) // 32-bit precision
```

## Performance Optimizations

- **SIMD Acceleration**: Vectorized operations for bulk generation
- **Efficient Algorithms**: Optimized implementations of all generators and distributions
- **Memory Management**: Careful memory allocation for WebAssembly performance
- **Batch Generation**: Generate multiple values efficiently
- **State Caching**: Optimized state management for repeated use

## Mathematical Quality

All generators and distributions maintain the mathematical properties and statistical quality of the original Boost.Random library:

- **Statistical Testing**: Generators pass comprehensive statistical tests (DIEHARD, TestU01)
- **Period Length**: Long periods for all pseudo-random generators
- **Uniform Distribution**: All generators produce properly distributed output
- **Independence**: Proper independence between generated values
- **Reproducibility**: Identical output for identical seeds across platforms

## Browser Compatibility

- **Chrome/Edge 113+**: Full WebGPU + WASM SIMD support ✅
- **Chrome for Android 139+**: Full support ✅
- **Firefox**: Requires WebGPU enabled
- **Safari**: Requires WebGPU support

## 💖 Support This Work

This WebAssembly port is part of a larger effort to bring professional desktop applications to browsers with native performance.

**👨‍💻 About the Maintainer**: [Isaac Johnston (@superstructor)](https://github.com/superstructor) - Building foundational browser-native computing infrastructure through systematic C/C++ to WebAssembly porting.

**📊 Impact**: 70+ open source WASM libraries enabling professional applications like Blender, GIMP, and scientific computing tools to run natively in browsers.

**🚀 Your Support Enables**:
- Continued maintenance and updates
- Performance optimizations
- New library ports and integrations
- Documentation and tutorials
- Cross-browser compatibility testing

**[💖 Sponsor this work](https://github.com/sponsors/superstructor)** to help build the future of browser-native computing.