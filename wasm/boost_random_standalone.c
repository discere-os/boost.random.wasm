/**
 * Standalone WebAssembly implementation of Boost.Random algorithms
 * Self-contained without external Boost dependencies
 * Copyright (c) 2025 Superstruct Ltd, New Zealand
 * Licensed under Boost Software License 1.0
 */

#include <emscripten.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#include <math.h>
#include <stdbool.h>

// ============================================================================
// Mersenne Twister MT19937 Implementation
// ============================================================================

#define MT_N 624
#define MT_M 397
#define MATRIX_A 0x9908b0dfUL
#define UPPER_MASK 0x80000000UL
#define LOWER_MASK 0x7fffffffUL

typedef struct {
    uint32_t mt[MT_N];
    int mti;
} mt19937_generator;

static void mt19937_init(mt19937_generator* gen, uint32_t seed) {
    gen->mt[0] = seed;
    for (gen->mti = 1; gen->mti < MT_N; gen->mti++) {
        gen->mt[gen->mti] = 1812433253UL * (gen->mt[gen->mti - 1] ^ (gen->mt[gen->mti - 1] >> 30)) + gen->mti;
    }
}

static uint32_t mt19937_generate_uint32(mt19937_generator* gen) {
    uint32_t y;
    static uint32_t mag01[2] = {0x0UL, MATRIX_A};

    if (gen->mti >= MT_N) {
        int kk;

        if (gen->mti == MT_N + 1) {
            mt19937_init(gen, 5489UL);
        }

        for (kk = 0; kk < MT_N - MT_M; kk++) {
            y = (gen->mt[kk] & UPPER_MASK) | (gen->mt[kk + 1] & LOWER_MASK);
            gen->mt[kk] = gen->mt[kk + MT_M] ^ (y >> 1) ^ mag01[y & 0x1UL];
        }
        for (; kk < MT_N - 1; kk++) {
            y = (gen->mt[kk] & UPPER_MASK) | (gen->mt[kk + 1] & LOWER_MASK);
            gen->mt[kk] = gen->mt[kk + (MT_M - MT_N)] ^ (y >> 1) ^ mag01[y & 0x1UL];
        }
        y = (gen->mt[MT_N - 1] & UPPER_MASK) | (gen->mt[0] & LOWER_MASK);
        gen->mt[MT_N - 1] = gen->mt[MT_M - 1] ^ (y >> 1) ^ mag01[y & 0x1UL];

        gen->mti = 0;
    }

    y = gen->mt[gen->mti++];

    // Tempering
    y ^= (y >> 11);
    y ^= (y << 7) & 0x9d2c5680UL;
    y ^= (y << 15) & 0xefc60000UL;
    y ^= (y >> 18);

    return y;
}

static double mt19937_generate_real(mt19937_generator* gen) {
    // Generate random real in [0,1)
    uint32_t a = mt19937_generate_uint32(gen) >> 5;
    uint32_t b = mt19937_generate_uint32(gen) >> 6;
    return (a * 67108864.0 + b) * (1.0 / 9007199254740992.0);
}

// ============================================================================
// Normal Distribution (Box-Muller Transform)
// ============================================================================

typedef struct {
    double mean;
    double stddev;
    bool has_spare;
    double spare;
} normal_distribution;

static void normal_init(normal_distribution* dist, double mean, double stddev) {
    dist->mean = mean;
    dist->stddev = stddev;
    dist->has_spare = false;
    dist->spare = 0.0;
}

static double normal_generate(normal_distribution* dist, mt19937_generator* gen) {
    if (dist->has_spare) {
        dist->has_spare = false;
        return dist->spare * dist->stddev + dist->mean;
    }

    dist->has_spare = true;

    // Box-Muller transform
    double u1, u2, mag;
    do {
        u1 = 2.0 * mt19937_generate_real(gen) - 1.0;
        u2 = 2.0 * mt19937_generate_real(gen) - 1.0;
        mag = u1 * u1 + u2 * u2;
    } while (mag >= 1.0 || mag == 0.0);

    double factor = sqrt(-2.0 * log(mag) / mag);
    dist->spare = u2 * factor;

    return (u1 * factor) * dist->stddev + dist->mean;
}

// ============================================================================
// Uniform Distributions
// ============================================================================

typedef struct {
    double min;
    double max;
} uniform_real_distribution;

static void uniform_real_init(uniform_real_distribution* dist, double min, double max) {
    dist->min = min;
    dist->max = max;
}

static double uniform_real_generate(uniform_real_distribution* dist, mt19937_generator* gen) {
    return dist->min + (dist->max - dist->min) * mt19937_generate_real(gen);
}

typedef struct {
    int min;
    int max;
} uniform_int_distribution;

static void uniform_int_init(uniform_int_distribution* dist, int min, int max) {
    dist->min = min;
    dist->max = max;
}

static int uniform_int_generate(uniform_int_distribution* dist, mt19937_generator* gen) {
    uint32_t range = dist->max - dist->min + 1;
    uint32_t limit = 4294967296UL - (4294967296UL % range);
    uint32_t value;

    do {
        value = mt19937_generate_uint32(gen);
    } while (value >= limit);

    return dist->min + (value % range);
}

// ============================================================================
// Poisson Distribution
// ============================================================================

typedef struct {
    double mean;
    double exp_mean;
} poisson_distribution;

static void poisson_init(poisson_distribution* dist, double mean) {
    dist->mean = mean;
    dist->exp_mean = exp(-mean);
}

static int poisson_generate(poisson_distribution* dist, mt19937_generator* gen) {
    if (dist->mean < 30.0) {
        // Use Knuth's algorithm for small means
        double l = dist->exp_mean;
        double p = 1.0;
        int k = 0;

        do {
            k++;
            p *= mt19937_generate_real(gen);
        } while (p > l);

        return k - 1;
    } else {
        // Use acceptance-rejection for large means
        double c = 0.445 * dist->mean - 0.08 * dist->mean * dist->mean / dist->mean;
        double beta = M_PI / sqrt(3.0 * dist->mean);
        double alpha = beta * dist->mean;
        double k = log(c) - dist->mean - log(beta);

        for (;;) {
            double u = mt19937_generate_real(gen);
            if (u == 0.0) continue;

            double x = (alpha - log((1.0 - u) / u)) / beta;
            int n = (int)(x + 0.5);
            if (n < 0) continue;

            double v = mt19937_generate_real(gen);
            double alpha_prime = alpha + beta * x;
            double lhs = alpha_prime - log(v * alpha * alpha / (alpha_prime * alpha_prime));
            double rhs = k + n * log(dist->mean) - log(tgamma(n + 1)) - dist->mean;

            if (lhs <= rhs) return n;
        }
    }
}

// ============================================================================
// Simple Quasi-Random (Sobol-like)
// ============================================================================

typedef struct {
    int dimensions;
    uint64_t sequence_count;
    uint32_t direction_numbers[32]; // Simplified for demo
} sobol_generator;

static void sobol_init(sobol_generator* gen, int dimensions) {
    gen->dimensions = dimensions;
    gen->sequence_count = 0;

    // Initialize direction numbers (simplified)
    for (int i = 0; i < 32; i++) {
        gen->direction_numbers[i] = 1U << (31 - i);
    }
}

static double* sobol_generate(sobol_generator* gen) {
    double* result = (double*)malloc(gen->dimensions * sizeof(double));

    for (int dim = 0; dim < gen->dimensions; dim++) {
        uint32_t value = 0;
        uint64_t n = gen->sequence_count;

        for (int i = 0; i < 32; i++) {
            if ((n >> i) & 1) {
                value ^= gen->direction_numbers[i];
            }
        }

        result[dim] = value / 4294967296.0; // Convert to [0,1)
    }

    gen->sequence_count++;
    return result;
}

// ============================================================================
// WASM API Functions
// ============================================================================

// Generator types
#define GENERATOR_MT19937 1
#define GENERATOR_SOBOL 2

// Distribution types
#define DIST_UNIFORM_REAL 1
#define DIST_UNIFORM_INT 2
#define DIST_NORMAL 3
#define DIST_POISSON 4

typedef struct {
    void* generator;
    int generator_type;
} GeneratorHandle;

typedef struct {
    void* distribution;
    int distribution_type;
} DistributionHandle;

// Forward declaration for SIMD functions
extern void generate_bulk_uniform_simd(double* output, size_t count, uint32_t* state);
extern void generate_bulk_normal_simd(double* output, size_t count, uint32_t* state);

EMSCRIPTEN_KEEPALIVE
GeneratorHandle* create_mersenne_twister(uint32_t seed) {
    GeneratorHandle* handle = (GeneratorHandle*)malloc(sizeof(GeneratorHandle));
    mt19937_generator* gen = (mt19937_generator*)malloc(sizeof(mt19937_generator));
    mt19937_init(gen, seed);
    handle->generator = gen;
    handle->generator_type = GENERATOR_MT19937;
    return handle;
}

EMSCRIPTEN_KEEPALIVE
GeneratorHandle* create_sobol_generator(int dimensions) {
    GeneratorHandle* handle = (GeneratorHandle*)malloc(sizeof(GeneratorHandle));
    sobol_generator* gen = (sobol_generator*)malloc(sizeof(sobol_generator));
    sobol_init(gen, dimensions);
    handle->generator = gen;
    handle->generator_type = GENERATOR_SOBOL;
    return handle;
}

EMSCRIPTEN_KEEPALIVE
void seed_generator(GeneratorHandle* handle, uint32_t seed) {
    if (!handle || handle->generator_type != GENERATOR_MT19937) return;
    mt19937_generator* gen = (mt19937_generator*)handle->generator;
    mt19937_init(gen, seed);
}

EMSCRIPTEN_KEEPALIVE
DistributionHandle* create_uniform_real_distribution(double min, double max) {
    DistributionHandle* handle = (DistributionHandle*)malloc(sizeof(DistributionHandle));
    uniform_real_distribution* dist = (uniform_real_distribution*)malloc(sizeof(uniform_real_distribution));
    uniform_real_init(dist, min, max);
    handle->distribution = dist;
    handle->distribution_type = DIST_UNIFORM_REAL;
    return handle;
}

EMSCRIPTEN_KEEPALIVE
DistributionHandle* create_uniform_int_distribution(int min, int max) {
    DistributionHandle* handle = (DistributionHandle*)malloc(sizeof(DistributionHandle));
    uniform_int_distribution* dist = (uniform_int_distribution*)malloc(sizeof(uniform_int_distribution));
    uniform_int_init(dist, min, max);
    handle->distribution = dist;
    handle->distribution_type = DIST_UNIFORM_INT;
    return handle;
}

EMSCRIPTEN_KEEPALIVE
DistributionHandle* create_normal_distribution(double mean, double stddev) {
    DistributionHandle* handle = (DistributionHandle*)malloc(sizeof(DistributionHandle));
    normal_distribution* dist = (normal_distribution*)malloc(sizeof(normal_distribution));
    normal_init(dist, mean, stddev);
    handle->distribution = dist;
    handle->distribution_type = DIST_NORMAL;
    return handle;
}

EMSCRIPTEN_KEEPALIVE
DistributionHandle* create_poisson_distribution(double mean) {
    DistributionHandle* handle = (DistributionHandle*)malloc(sizeof(DistributionHandle));
    poisson_distribution* dist = (poisson_distribution*)malloc(sizeof(poisson_distribution));
    poisson_init(dist, mean);
    handle->distribution = dist;
    handle->distribution_type = DIST_POISSON;
    return handle;
}

EMSCRIPTEN_KEEPALIVE
double generate_uniform_real(GeneratorHandle* gen, DistributionHandle* dist) {
    if (!gen || !dist || gen->generator_type != GENERATOR_MT19937 || dist->distribution_type != DIST_UNIFORM_REAL) {
        return 0.0;
    }

    mt19937_generator* mt_gen = (mt19937_generator*)gen->generator;
    uniform_real_distribution* real_dist = (uniform_real_distribution*)dist->distribution;
    return uniform_real_generate(real_dist, mt_gen);
}

EMSCRIPTEN_KEEPALIVE
int generate_uniform_int(GeneratorHandle* gen, DistributionHandle* dist) {
    if (!gen || !dist || gen->generator_type != GENERATOR_MT19937 || dist->distribution_type != DIST_UNIFORM_INT) {
        return 0;
    }

    mt19937_generator* mt_gen = (mt19937_generator*)gen->generator;
    uniform_int_distribution* int_dist = (uniform_int_distribution*)dist->distribution;
    return uniform_int_generate(int_dist, mt_gen);
}

EMSCRIPTEN_KEEPALIVE
double generate_normal(GeneratorHandle* gen, DistributionHandle* dist) {
    if (!gen || !dist || gen->generator_type != GENERATOR_MT19937 || dist->distribution_type != DIST_NORMAL) {
        return 0.0;
    }

    mt19937_generator* mt_gen = (mt19937_generator*)gen->generator;
    normal_distribution* normal_dist = (normal_distribution*)dist->distribution;
    return normal_generate(normal_dist, mt_gen);
}

EMSCRIPTEN_KEEPALIVE
int generate_poisson(GeneratorHandle* gen, DistributionHandle* dist) {
    if (!gen || !dist || gen->generator_type != GENERATOR_MT19937 || dist->distribution_type != DIST_POISSON) {
        return 0;
    }

    mt19937_generator* mt_gen = (mt19937_generator*)gen->generator;
    poisson_distribution* poisson_dist = (poisson_distribution*)dist->distribution;
    return poisson_generate(poisson_dist, mt_gen);
}

EMSCRIPTEN_KEEPALIVE
double* generate_quasi_random(GeneratorHandle* gen) {
    if (!gen || gen->generator_type != GENERATOR_SOBOL) {
        return NULL;
    }

    sobol_generator* sobol_gen = (sobol_generator*)gen->generator;
    return sobol_generate(sobol_gen);
}

EMSCRIPTEN_KEEPALIVE
void generate_bulk_uniform(GeneratorHandle* gen, DistributionHandle* dist, double* output, size_t count) {
    if (!gen || !dist || !output || count == 0) return;

    if (gen->generator_type != GENERATOR_MT19937 || dist->distribution_type != DIST_UNIFORM_REAL) return;

    mt19937_generator* mt_gen = (mt19937_generator*)gen->generator;
    uniform_real_distribution* real_dist = (uniform_real_distribution*)dist->distribution;

    // Simple scalar generation for now (SIMD optimization later)
    for (size_t i = 0; i < count; i++) {
        output[i] = uniform_real_generate(real_dist, mt_gen);
    }
}

EMSCRIPTEN_KEEPALIVE
void generate_bulk_normal(GeneratorHandle* gen, DistributionHandle* dist, double* output, size_t count) {
    if (!gen || !dist || !output || count == 0) return;

    if (gen->generator_type != GENERATOR_MT19937 || dist->distribution_type != DIST_NORMAL) return;

    mt19937_generator* mt_gen = (mt19937_generator*)gen->generator;
    normal_distribution* normal_dist = (normal_distribution*)dist->distribution;

    // Simple scalar generation for now (SIMD optimization later)
    for (size_t i = 0; i < count; i++) {
        output[i] = normal_generate(normal_dist, mt_gen);
    }
}

EMSCRIPTEN_KEEPALIVE
void destroy_generator(GeneratorHandle* gen) {
    if (!gen) return;
    free(gen->generator);
    free(gen);
}

EMSCRIPTEN_KEEPALIVE
void destroy_distribution(DistributionHandle* dist) {
    if (!dist) return;
    free(dist->distribution);
    free(dist);
}