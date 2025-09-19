#!/bin/bash
# build-dual.sh - Dual build system for boost.random.wasm
#
# Copyright (c) 2000-2024 Boost.Random authors
# Copyright (c) 2025 Superstruct Ltd, New Zealand
# Licensed under Boost Software License 1.0

set -euo pipefail

VARIANT="${1:-all}"
BUILD_DIR="${BUILD_DIR:-./build-dual}"
INSTALL_PREFIX="${INSTALL_PREFIX:-./install}"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

log_info() { echo -e "${BLUE}[INFO]${NC} $1"; }
log_success() { echo -e "${GREEN}[SUCCESS]${NC} $1"; }
log_warning() { echo -e "${YELLOW}[WARNING]${NC} $1"; }
log_error() { echo -e "${RED}[ERROR]${NC} $1"; }

# Check dependencies (Boost.Random depends on several other Boost libraries)
check_prerequisites() {
    log_info "Checking build prerequisites..."

    if ! command -v emcc &> /dev/null; then
        log_error "Emscripten not found. Please install and activate EMSDK."
        exit 1
    fi

    # Create necessary directories
    mkdir -p "${INSTALL_PREFIX}/include/boost"
    mkdir -p "${INSTALL_PREFIX}/wasm"

    log_success "Prerequisites check completed"
}

# Build SIDE_MODULE (production)
build_side_module() {
    log_info "Building boost-random-side.wasm for production..."
    mkdir -p "${BUILD_DIR}-side"
    cd "${BUILD_DIR}-side"

    # Use standalone implementation (no Boost dependencies)
    STANDALONE_IMPL="../wasm/boost_random_standalone.c"

    # SIMD optimizations for bulk generation
    SIMD_SOURCES="../wasm/boost_random_simd.c"

    emcc ${STANDALONE_IMPL} \
        -I../include \
        -I. \
        -O3 -flto -msimd128 \
        -sSIDE_MODULE=1 \
        -sSTANDALONE_WASM=1 \
        -sEXPORTED_FUNCTIONS='["_create_mersenne_twister","_create_normal_distribution","_generate_uniform_real","_generate_normal","_generate_bulk_uniform","_generate_bulk_normal","_seed_generator","_create_uniform_int_distribution","_create_poisson_distribution","_generate_poisson","_create_sobol_generator","_generate_quasi_random","_destroy_generator","_destroy_distribution"]' \
        -DBOOST_RANDOM_NO_LIB \
        -DBOOST_ALL_NO_LIB \
        -DEMSCRIPTEN_KEEPALIVE \
        -o boost-random-side.wasm

    # Install artifacts
    mkdir -p "${INSTALL_PREFIX}/wasm"
    cp boost-random-side.wasm "${INSTALL_PREFIX}/wasm/"

    log_success "SIDE_MODULE: ${INSTALL_PREFIX}/wasm/boost-random-side.wasm"
    cd ..
}

# Build MAIN_MODULE (testing/NPM)
build_main_module() {
    log_info "Building boost-random-main.js for testing..."
    mkdir -p "${BUILD_DIR}-main"
    cd "${BUILD_DIR}-main"

    # Use standalone implementation (no Boost dependencies)
    STANDALONE_IMPL="../wasm/boost_random_standalone.c"

    # SIMD optimizations for bulk generation
    SIMD_SOURCES="../wasm/boost_random_simd.c"

    emcc ${STANDALONE_IMPL} \
        -I../include \
        -I. \
        -O3 -flto -msimd128 \
        -sMODULARIZE=1 \
        -sEXPORT_ES6=1 \
        -sEXPORT_NAME="BoostRandomModule" \
        -sEXPORTED_FUNCTIONS='["_create_mersenne_twister","_create_normal_distribution","_generate_uniform_real","_generate_normal","_generate_bulk_uniform","_generate_bulk_normal","_seed_generator","_create_uniform_int_distribution","_create_poisson_distribution","_generate_poisson","_create_sobol_generator","_generate_quasi_random","_destroy_generator","_destroy_distribution","_malloc","_free"]' \
        -sEXPORTED_RUNTIME_METHODS='["cwrap","ccall","UTF8ToString","HEAPU8","HEAPU32","HEAPF64"]' \
        -sALLOW_MEMORY_GROWTH=1 \
        -sINITIAL_MEMORY=67108864 \
        -sMAXIMUM_MEMORY=536870912 \
        -sENVIRONMENT=web,webview,worker \
        -sNODEJS_CATCH_EXIT=0 \
        -sNODEJS_CATCH_REJECTION=0 \
        -DBOOST_RANDOM_NO_LIB \
        -DBOOST_ALL_NO_LIB \
        -DEMSCRIPTEN_KEEPALIVE \
        -o boost-random-main.js

    # Install artifacts
    mkdir -p "${INSTALL_PREFIX}/wasm"
    cp boost-random-main.js "${INSTALL_PREFIX}/wasm/"
    cp boost-random-main.wasm "${INSTALL_PREFIX}/wasm/"

    log_success "MAIN_MODULE: ${INSTALL_PREFIX}/wasm/boost-random-main.js"
    cd ..
}

# Copy headers for development
copy_headers() {
    log_info "Copying Boost.Random headers..."

    # Copy the complete header tree
    cp -r include/boost "${INSTALL_PREFIX}/include/"

    log_success "Headers installed to ${INSTALL_PREFIX}/include/boost/"
}

case "$VARIANT" in
    side) check_prerequisites && copy_headers && build_side_module ;;
    main) check_prerequisites && copy_headers && build_main_module ;;
    all) check_prerequisites && copy_headers && build_side_module && build_main_module ;;
    clean) rm -rf "${BUILD_DIR}"-* "${INSTALL_PREFIX}" ;;
    headers) check_prerequisites && copy_headers ;;
    *)
        echo "Usage: $0 [side|main|all|headers|clean]"
        echo "  side     - Build SIDE_MODULE for production"
        echo "  main     - Build MAIN_MODULE for testing"
        echo "  all      - Build both modules"
        echo "  headers  - Copy headers only"
        echo "  clean    - Remove build artifacts"
        exit 1
        ;;
esac