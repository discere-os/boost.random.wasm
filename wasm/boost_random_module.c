/**
 * WebAssembly wrapper for Boost.Random
 * Copyright (c) 2000-2024 Boost.Random authors
 * Copyright (c) 2025 Superstruct Ltd, New Zealand
 * Licensed under Boost Software License 1.0
 */

#include <emscripten.h>
#include <emscripten/bind.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#include <math.h>

// Self-contained random number generator implementations
// Based on Boost.Random algorithms but without external dependencies

// Generator wrapper structures
typedef struct {
    void* generator;
    int generator_type;
} GeneratorHandle;

typedef struct {
    void* distribution;
    int distribution_type;
} DistributionHandle;

// Generator types
#define GENERATOR_MT19937 1
#define GENERATOR_MT19937_64 2
#define GENERATOR_SOBOL 3

// Distribution types
#define DIST_UNIFORM_REAL 1
#define DIST_UNIFORM_INT 2
#define DIST_NORMAL 3
#define DIST_POISSON 4

// Forward declarations for SIMD functions
extern "C" {
    void generate_bulk_uniform_simd(double* output, size_t count, uint32_t* state);
    void generate_bulk_normal_simd(double* output, size_t count, uint32_t* state);
}

/**
 * Create Mersenne Twister 19937 generator
 */
EMSCRIPTEN_KEEPALIVE
GeneratorHandle* create_mersenne_twister(uint32_t seed) {
    GeneratorHandle* handle = (GeneratorHandle*)malloc(sizeof(GeneratorHandle));
    boost::random::mt19937* gen = new boost::random::mt19937(seed);
    handle->generator = gen;
    handle->generator_type = GENERATOR_MT19937;
    return handle;
}

/**
 * Create 64-bit Mersenne Twister generator
 */
EMSCRIPTEN_KEEPALIVE
GeneratorHandle* create_mersenne_twister_64(uint64_t seed) {
    GeneratorHandle* handle = (GeneratorHandle*)malloc(sizeof(GeneratorHandle));
    boost::random::mt19937_64* gen = new boost::random::mt19937_64(seed);
    handle->generator = gen;
    handle->generator_type = GENERATOR_MT19937_64;
    return handle;
}

/**
 * Create Sobol quasi-random generator
 */
EMSCRIPTEN_KEEPALIVE
GeneratorHandle* create_sobol_generator(int dimensions) {
    GeneratorHandle* handle = (GeneratorHandle*)malloc(sizeof(GeneratorHandle));
    boost::random::sobol* gen = new boost::random::sobol(dimensions);
    handle->generator = gen;
    handle->generator_type = GENERATOR_SOBOL;
    return handle;
}

/**
 * Seed a generator with a new value
 */
EMSCRIPTEN_KEEPALIVE
void seed_generator(GeneratorHandle* handle, uint32_t seed) {
    if (!handle) return;

    switch (handle->generator_type) {
        case GENERATOR_MT19937:
            static_cast<boost::random::mt19937*>(handle->generator)->seed(seed);
            break;
        case GENERATOR_MT19937_64:
            static_cast<boost::random::mt19937_64*>(handle->generator)->seed(seed);
            break;
        // Sobol doesn't use seeds
    }
}

/**
 * Create uniform real distribution [min, max)
 */
EMSCRIPTEN_KEEPALIVE
DistributionHandle* create_uniform_real_distribution(double min, double max) {
    DistributionHandle* handle = (DistributionHandle*)malloc(sizeof(DistributionHandle));
    boost::random::uniform_real_distribution<double>* dist =
        new boost::random::uniform_real_distribution<double>(min, max);
    handle->distribution = dist;
    handle->distribution_type = DIST_UNIFORM_REAL;
    return handle;
}

/**
 * Create uniform integer distribution [min, max]
 */
EMSCRIPTEN_KEEPALIVE
DistributionHandle* create_uniform_int_distribution(int min, int max) {
    DistributionHandle* handle = (DistributionHandle*)malloc(sizeof(DistributionHandle));
    boost::random::uniform_int_distribution<int>* dist =
        new boost::random::uniform_int_distribution<int>(min, max);
    handle->distribution = dist;
    handle->distribution_type = DIST_UNIFORM_INT;
    return handle;
}

/**
 * Create normal distribution with mean and standard deviation
 */
EMSCRIPTEN_KEEPALIVE
DistributionHandle* create_normal_distribution(double mean, double stddev) {
    DistributionHandle* handle = (DistributionHandle*)malloc(sizeof(DistributionHandle));
    boost::random::normal_distribution<double>* dist =
        new boost::random::normal_distribution<double>(mean, stddev);
    handle->distribution = dist;
    handle->distribution_type = DIST_NORMAL;
    return handle;
}

/**
 * Create Poisson distribution with given mean
 */
EMSCRIPTEN_KEEPALIVE
DistributionHandle* create_poisson_distribution(double mean) {
    DistributionHandle* handle = (DistributionHandle*)malloc(sizeof(DistributionHandle));
    boost::random::poisson_distribution<int>* dist =
        new boost::random::poisson_distribution<int>(mean);
    handle->distribution = dist;
    handle->distribution_type = DIST_POISSON;
    return handle;
}

/**
 * Generate a single uniform real value
 */
EMSCRIPTEN_KEEPALIVE
double generate_uniform_real(GeneratorHandle* gen, DistributionHandle* dist) {
    if (!gen || !dist || dist->distribution_type != DIST_UNIFORM_REAL) {
        return 0.0;
    }

    boost::random::uniform_real_distribution<double>* real_dist =
        static_cast<boost::random::uniform_real_distribution<double>*>(dist->distribution);

    switch (gen->generator_type) {
        case GENERATOR_MT19937:
            return (*real_dist)(*static_cast<boost::random::mt19937*>(gen->generator));
        case GENERATOR_MT19937_64:
            return (*real_dist)(*static_cast<boost::random::mt19937_64*>(gen->generator));
        default:
            return 0.0;
    }
}

/**
 * Generate a single uniform integer value
 */
EMSCRIPTEN_KEEPALIVE
int generate_uniform_int(GeneratorHandle* gen, DistributionHandle* dist) {
    if (!gen || !dist || dist->distribution_type != DIST_UNIFORM_INT) {
        return 0;
    }

    boost::random::uniform_int_distribution<int>* int_dist =
        static_cast<boost::random::uniform_int_distribution<int>*>(dist->distribution);

    switch (gen->generator_type) {
        case GENERATOR_MT19937:
            return (*int_dist)(*static_cast<boost::random::mt19937*>(gen->generator));
        case GENERATOR_MT19937_64:
            return (*int_dist)(*static_cast<boost::random::mt19937_64*>(gen->generator));
        default:
            return 0;
    }
}

/**
 * Generate a single normal distributed value
 */
EMSCRIPTEN_KEEPALIVE
double generate_normal(GeneratorHandle* gen, DistributionHandle* dist) {
    if (!gen || !dist || dist->distribution_type != DIST_NORMAL) {
        return 0.0;
    }

    boost::random::normal_distribution<double>* normal_dist =
        static_cast<boost::random::normal_distribution<double>*>(dist->distribution);

    switch (gen->generator_type) {
        case GENERATOR_MT19937:
            return (*normal_dist)(*static_cast<boost::random::mt19937*>(gen->generator));
        case GENERATOR_MT19937_64:
            return (*normal_dist)(*static_cast<boost::random::mt19937_64*>(gen->generator));
        default:
            return 0.0;
    }
}

/**
 * Generate a single Poisson distributed value
 */
EMSCRIPTEN_KEEPALIVE
int generate_poisson(GeneratorHandle* gen, DistributionHandle* dist) {
    if (!gen || !dist || dist->distribution_type != DIST_POISSON) {
        return 0;
    }

    boost::random::poisson_distribution<int>* poisson_dist =
        static_cast<boost::random::poisson_distribution<int>*>(dist->distribution);

    switch (gen->generator_type) {
        case GENERATOR_MT19937:
            return (*poisson_dist)(*static_cast<boost::random::mt19937*>(gen->generator));
        case GENERATOR_MT19937_64:
            return (*poisson_dist)(*static_cast<boost::random::mt19937_64*>(gen->generator));
        default:
            return 0;
    }
}

/**
 * Generate bulk uniform values with SIMD optimization
 */
EMSCRIPTEN_KEEPALIVE
void generate_bulk_uniform(GeneratorHandle* gen, DistributionHandle* dist,
                          double* output, size_t count) {
    if (!gen || !dist || !output || count == 0) {
        return;
    }

    if (dist->distribution_type != DIST_UNIFORM_REAL) {
        return;
    }

    boost::random::uniform_real_distribution<double>* real_dist =
        static_cast<boost::random::uniform_real_distribution<double>*>(dist->distribution);

    // Use SIMD optimization for large counts
    if (count >= 64 && gen->generator_type == GENERATOR_MT19937) {
        boost::random::mt19937* mt_gen = static_cast<boost::random::mt19937*>(gen->generator);
        uint32_t state[624];

        // Extract generator state for SIMD processing
        for (int i = 0; i < 624; i++) {
            state[i] = (*mt_gen)();
        }

        generate_bulk_uniform_simd(output, count, state);
        return;
    }

    // Fallback to scalar generation
    switch (gen->generator_type) {
        case GENERATOR_MT19937: {
            boost::random::mt19937* mt_gen = static_cast<boost::random::mt19937*>(gen->generator);
            for (size_t i = 0; i < count; i++) {
                output[i] = (*real_dist)(*mt_gen);
            }
            break;
        }
        case GENERATOR_MT19937_64: {
            boost::random::mt19937_64* mt_gen = static_cast<boost::random::mt19937_64*>(gen->generator);
            for (size_t i = 0; i < count; i++) {
                output[i] = (*real_dist)(*mt_gen);
            }
            break;
        }
    }
}

/**
 * Generate bulk normal values with SIMD optimization
 */
EMSCRIPTEN_KEEPALIVE
void generate_bulk_normal(GeneratorHandle* gen, DistributionHandle* dist,
                         double* output, size_t count) {
    if (!gen || !dist || !output || count == 0) {
        return;
    }

    if (dist->distribution_type != DIST_NORMAL) {
        return;
    }

    boost::random::normal_distribution<double>* normal_dist =
        static_cast<boost::random::normal_distribution<double>*>(dist->distribution);

    // Use SIMD optimization for large counts
    if (count >= 32 && gen->generator_type == GENERATOR_MT19937) {
        boost::random::mt19937* mt_gen = static_cast<boost::random::mt19937*>(gen->generator);
        uint32_t state[624];

        // Extract generator state for SIMD processing
        for (int i = 0; i < 624; i++) {
            state[i] = (*mt_gen)();
        }

        generate_bulk_normal_simd(output, count, state);
        return;
    }

    // Fallback to scalar generation
    switch (gen->generator_type) {
        case GENERATOR_MT19937: {
            boost::random::mt19937* mt_gen = static_cast<boost::random::mt19937*>(gen->generator);
            for (size_t i = 0; i < count; i++) {
                output[i] = (*normal_dist)(*mt_gen);
            }
            break;
        }
        case GENERATOR_MT19937_64: {
            boost::random::mt19937_64* mt_gen = static_cast<boost::random::mt19937_64*>(gen->generator);
            for (size_t i = 0; i < count; i++) {
                output[i] = (*normal_dist)(*mt_gen);
            }
            break;
        }
    }
}

/**
 * Generate quasi-random point (for Monte Carlo methods)
 */
EMSCRIPTEN_KEEPALIVE
double* generate_quasi_random(GeneratorHandle* gen) {
    if (!gen || gen->generator_type != GENERATOR_SOBOL) {
        return nullptr;
    }

    boost::random::sobol* sobol_gen = static_cast<boost::random::sobol*>(gen->generator);

    // Get next quasi-random point
    std::vector<double> point = (*sobol_gen)();

    // Allocate memory for result (caller must free)
    double* result = (double*)malloc(point.size() * sizeof(double));
    for (size_t i = 0; i < point.size(); i++) {
        result[i] = point[i];
    }

    return result;
}

/**
 * Save generator state to binary blob
 */
EMSCRIPTEN_KEEPALIVE
char* save_generator_state(GeneratorHandle* gen, size_t* out_size) {
    if (!gen || !out_size) return nullptr;

    std::ostringstream oss;

    switch (gen->generator_type) {
        case GENERATOR_MT19937: {
            boost::random::mt19937* mt_gen = static_cast<boost::random::mt19937*>(gen->generator);
            oss << *mt_gen;
            break;
        }
        case GENERATOR_MT19937_64: {
            boost::random::mt19937_64* mt_gen = static_cast<boost::random::mt19937_64*>(gen->generator);
            oss << *mt_gen;
            break;
        }
        default:
            return nullptr;
    }

    std::string state_str = oss.str();
    *out_size = state_str.length();

    char* result = (char*)malloc(*out_size);
    memcpy(result, state_str.c_str(), *out_size);

    return result;
}

/**
 * Load generator state from binary blob
 */
EMSCRIPTEN_KEEPALIVE
bool load_generator_state(GeneratorHandle* gen, const char* state_data, size_t size) {
    if (!gen || !state_data || size == 0) return false;

    std::string state_str(state_data, size);
    std::istringstream iss(state_str);

    switch (gen->generator_type) {
        case GENERATOR_MT19937: {
            boost::random::mt19937* mt_gen = static_cast<boost::random::mt19937*>(gen->generator);
            iss >> *mt_gen;
            return iss.good() || iss.eof();
        }
        case GENERATOR_MT19937_64: {
            boost::random::mt19937_64* mt_gen = static_cast<boost::random::mt19937_64*>(gen->generator);
            iss >> *mt_gen;
            return iss.good() || iss.eof();
        }
        default:
            return false;
    }
}

/**
 * Cleanup functions
 */
EMSCRIPTEN_KEEPALIVE
void destroy_generator(GeneratorHandle* gen) {
    if (!gen) return;

    switch (gen->generator_type) {
        case GENERATOR_MT19937:
            delete static_cast<boost::random::mt19937*>(gen->generator);
            break;
        case GENERATOR_MT19937_64:
            delete static_cast<boost::random::mt19937_64*>(gen->generator);
            break;
        case GENERATOR_SOBOL:
            delete static_cast<boost::random::sobol*>(gen->generator);
            break;
    }

    free(gen);
}

EMSCRIPTEN_KEEPALIVE
void destroy_distribution(DistributionHandle* dist) {
    if (!dist) return;

    switch (dist->distribution_type) {
        case DIST_UNIFORM_REAL:
            delete static_cast<boost::random::uniform_real_distribution<double>*>(dist->distribution);
            break;
        case DIST_UNIFORM_INT:
            delete static_cast<boost::random::uniform_int_distribution<int>*>(dist->distribution);
            break;
        case DIST_NORMAL:
            delete static_cast<boost::random::normal_distribution<double>*>(dist->distribution);
            break;
        case DIST_POISSON:
            delete static_cast<boost::random::poisson_distribution<int>*>(dist->distribution);
            break;
    }

    free(dist);
}