/**
 * SIMD optimizations for Boost.Random bulk generation
 * Copyright (c) 2025 Superstruct Ltd, New Zealand
 * Licensed under Boost Software License 1.0
 */

#include <emscripten.h>
#include <stdint.h>
#include <stdbool.h>
#include <math.h>

#ifdef __wasm_simd128__
#include <wasm_simd128.h>
#endif

// SIMD feature detection
EMSCRIPTEN_KEEPALIVE
bool boost_random_simd_available() {
#ifdef __wasm_simd128__
    return true;
#else
    return false;
#endif
}

/**
 * SIMD-optimized Mersenne Twister implementation
 * Based on the standard MT19937 algorithm with vectorized operations
 */

#ifdef __wasm_simd128__

// MT19937 constants for SIMD
#define MT_N 624
#define MT_M 397
#define MATRIX_A 0x9908b0dfUL
#define UPPER_MASK 0x80000000UL
#define LOWER_MASK 0x7fffffffUL

// SIMD MT19937 state structure
typedef struct {
    uint32_t mt[MT_N];
    int mti;
} mt19937_simd_state;

/**
 * Initialize SIMD MT19937 state from seed array
 */
static void init_mt19937_simd(mt19937_simd_state* state, uint32_t* seed_array) {
    for (int i = 0; i < MT_N; i++) {
        state->mt[i] = seed_array[i];
    }
    state->mti = MT_N;
}

/**
 * Generate next batch of 4 MT19937 values using SIMD
 */
static v128_t generate_mt19937_simd_batch(mt19937_simd_state* state) {
    if (state->mti >= MT_N) {
        // Generate new batch
        v128_t mag01_vec = wasm_u32x4_make(0, MATRIX_A, 0, MATRIX_A);

        for (int kk = 0; kk < MT_N - MT_M; kk += 4) {
            // Load 4 consecutive MT values
            v128_t y = wasm_v128_load(&state->mt[kk]);
            v128_t next = wasm_v128_load(&state->mt[kk + 1]);
            v128_t far = wasm_v128_load(&state->mt[kk + MT_M]);

            // Apply MT19937 transformation
            v128_t upper = wasm_v128_and(y, wasm_u32x4_splat(UPPER_MASK));
            v128_t lower = wasm_v128_and(next, wasm_u32x4_splat(LOWER_MASK));
            v128_t combined = wasm_v128_or(upper, lower);

            // Right shift by 1
            v128_t shifted = wasm_u32x4_shr(combined, 1);

            // Apply matrix multiplication
            v128_t mask = wasm_u32x4_shr(wasm_i32x4_shl(combined, 31), 31);
            v128_t matrix = wasm_v128_and(mask, mag01_vec);

            v128_t result = wasm_v128_xor(wasm_v128_xor(far, shifted), matrix);
            wasm_v128_store(&state->mt[kk], result);
        }

        // Handle remaining elements scalar
        for (int kk = MT_N - MT_M; kk < MT_N - 1; kk++) {
            uint32_t y = (state->mt[kk] & UPPER_MASK) | (state->mt[kk + 1] & LOWER_MASK);
            state->mt[kk] = state->mt[kk + (MT_M - MT_N)] ^ (y >> 1) ^ ((y & 0x1UL) ? MATRIX_A : 0x0UL);
        }

        uint32_t y = (state->mt[MT_N - 1] & UPPER_MASK) | (state->mt[0] & LOWER_MASK);
        state->mt[MT_N - 1] = state->mt[MT_M - 1] ^ (y >> 1) ^ ((y & 0x1UL) ? MATRIX_A : 0x0UL);

        state->mti = 0;
    }

    // Extract and temper 4 values
    v128_t y = wasm_v128_load(&state->mt[state->mti]);

    // Tempering transformations (vectorized)
    y = wasm_v128_xor(y, wasm_u32x4_shr(y, 11));
    y = wasm_v128_xor(y, wasm_v128_and(wasm_i32x4_shl(y, 7), wasm_u32x4_splat(0x9d2c5680UL)));
    y = wasm_v128_xor(y, wasm_v128_and(wasm_i32x4_shl(y, 15), wasm_u32x4_splat(0xefc60000UL)));
    y = wasm_v128_xor(y, wasm_u32x4_shr(y, 18));

    state->mti += 4;
    return y;
}

/**
 * Convert 4 uint32 values to uniform [0,1) doubles using SIMD
 */
static void uint32_to_uniform_real_simd(v128_t uint_vals, double* output) {
    // Convert to double precision and scale to [0,1)
    uint32_t vals[4];
    wasm_v128_store(vals, uint_vals);

    for (int i = 0; i < 4; i++) {
        // Convert to [0,1) range using IEEE double precision
        output[i] = (vals[i] >> 5) * (1.0 / 67108864.0) + // Upper 27 bits
                   ((vals[i] & 0x1f) * (1.0 / 2147483648.0)); // Lower 5 bits
    }
}

/**
 * Generate bulk uniform real numbers with SIMD optimization
 */
EMSCRIPTEN_KEEPALIVE
void generate_bulk_uniform_simd(double* output, size_t count, uint32_t* seed_array) {
    if (!output || count == 0) return;

    mt19937_simd_state state;
    init_mt19937_simd(&state, seed_array);

    size_t simd_count = (count / 4) * 4;

    // Process 4 values at a time with SIMD
    for (size_t i = 0; i < simd_count; i += 4) {
        v128_t batch = generate_mt19937_simd_batch(&state);
        uint32_to_uniform_real_simd(batch, &output[i]);
    }

    // Handle remainder scalar
    for (size_t i = simd_count; i < count; i++) {
        v128_t batch = generate_mt19937_simd_batch(&state);
        uint32_t vals[4];
        wasm_v128_store(vals, batch);
        output[i] = (vals[0] >> 5) * (1.0 / 67108864.0) +
                   ((vals[0] & 0x1f) * (1.0 / 2147483648.0));
    }
}

/**
 * Box-Muller transform for normal distribution using SIMD
 * Generates pairs of normal variates from uniform variates
 */
static void box_muller_simd(double u1, double u2, double u3, double u4,
                           double* n1, double* n2, double* n3, double* n4) {
    // Convert to [0,1) excluding 0
    u1 = fmax(u1, 1e-10);
    u2 = fmax(u2, 1e-10);
    u3 = fmax(u3, 1e-10);
    u4 = fmax(u4, 1e-10);

    // Box-Muller transform for 2 pairs
    double r1 = sqrt(-2.0 * log(u1));
    double theta1 = 2.0 * M_PI * u2;
    *n1 = r1 * cos(theta1);
    *n2 = r1 * sin(theta1);

    double r2 = sqrt(-2.0 * log(u3));
    double theta2 = 2.0 * M_PI * u4;
    *n3 = r2 * cos(theta2);
    *n4 = r2 * sin(theta2);
}

/**
 * Generate bulk normal distributed numbers with SIMD optimization
 */
EMSCRIPTEN_KEEPALIVE
void generate_bulk_normal_simd(double* output, size_t count, uint32_t* seed_array) {
    if (!output || count == 0) return;

    mt19937_simd_state state;
    init_mt19937_simd(&state, seed_array);

    size_t simd_count = (count / 4) * 4;
    double uniform_buffer[4];

    // Process 4 values at a time
    for (size_t i = 0; i < simd_count; i += 4) {
        // Generate 4 uniform values
        v128_t batch = generate_mt19937_simd_batch(&state);
        uint32_to_uniform_real_simd(batch, uniform_buffer);

        // Apply Box-Muller transform
        box_muller_simd(uniform_buffer[0], uniform_buffer[1],
                       uniform_buffer[2], uniform_buffer[3],
                       &output[i], &output[i + 1],
                       &output[i + 2], &output[i + 3]);
    }

    // Handle remainder
    for (size_t i = simd_count; i < count; i += 2) {
        v128_t batch = generate_mt19937_simd_batch(&state);
        uint32_to_uniform_real_simd(batch, uniform_buffer);

        double n1, n2, n3, n4;
        box_muller_simd(uniform_buffer[0], uniform_buffer[1],
                       uniform_buffer[2], uniform_buffer[3],
                       &n1, &n2, &n3, &n4);

        output[i] = n1;
        if (i + 1 < count) {
            output[i + 1] = n2;
        }
    }
}

#else // No SIMD support

/**
 * Scalar fallback implementations
 */
EMSCRIPTEN_KEEPALIVE
void generate_bulk_uniform_simd(double* output, size_t count, uint32_t* seed_array) {
    // Fallback: basic linear congruential generator
    uint32_t seed = seed_array[0];

    for (size_t i = 0; i < count; i++) {
        seed = seed * 1103515245 + 12345;
        output[i] = (seed / 65536) % 32768 / 32768.0;
    }
}

EMSCRIPTEN_KEEPALIVE
void generate_bulk_normal_simd(double* output, size_t count, uint32_t* seed_array) {
    // Fallback: Box-Muller with simple LCG
    uint32_t seed = seed_array[0];

    for (size_t i = 0; i < count; i += 2) {
        // Generate two uniform values
        seed = seed * 1103515245 + 12345;
        double u1 = fmax((seed / 65536) % 32768 / 32768.0, 1e-10);

        seed = seed * 1103515245 + 12345;
        double u2 = (seed / 65536) % 32768 / 32768.0;

        // Box-Muller transform
        double r = sqrt(-2.0 * log(u1));
        double theta = 2.0 * M_PI * u2;

        output[i] = r * cos(theta);
        if (i + 1 < count) {
            output[i + 1] = r * sin(theta);
        }
    }
}

#endif // __wasm_simd128__