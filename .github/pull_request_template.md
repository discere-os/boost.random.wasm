# Pull Request

## Description

Brief description of the changes in this PR.

## Type of Change

- [ ] Bug fix (non-breaking change which fixes an issue)
- [ ] New feature (non-breaking change which adds functionality)
- [ ] Breaking change (fix or feature that would cause existing functionality to not work as expected)
- [ ] Performance improvement
- [ ] Documentation update
- [ ] Build system change
- [ ] Test improvement

## Changes Made

### Core Changes
- [ ] Modified WASM source code (`wasm/boost_random_standalone.c`)
- [ ] Updated TypeScript wrapper (`src/lib/index.ts`, `src/lib/types.ts`)
- [ ] Changed build system (`build-dual.sh`, `CMakeLists.txt`)
- [ ] Updated tests (`tests/deno/`)
- [ ] Modified benchmarks (`bench/`)

### Infrastructure Changes
- [ ] Updated CI/CD pipeline (`.github/workflows/`)
- [ ] Changed NPM build process (`_build_npm.ts`)
- [ ] Modified Deno configuration (`deno.json`)
- [ ] Updated documentation

## Testing

### Required Tests (must pass)
- [ ] `deno task test` - All tests pass
- [ ] `deno task demo` - Demo runs successfully
- [ ] `deno task bench` - Benchmarks complete
- [ ] `deno task build:wasm` - WASM builds successfully

### Performance Impact
- [ ] No performance regression
- [ ] Performance improvement (provide numbers)
- [ ] Performance regression justified (explain why)

**Benchmark Results** (if applicable):
```
Before: 200 MB/s throughput
After:  250 MB/s throughput (+25% improvement)
```

### Statistical Quality
- [ ] Random sequences maintain statistical properties
- [ ] Reproducibility preserved (same seed → same sequence)
- [ ] No introduction of bias or correlation

## Browser Compatibility

- [ ] Chrome/Edge 113+ (WebAssembly SIMD)
- [ ] Deno runtime
- [ ] Node.js 18+ (via NPM package)

## Breaking Changes

If this is a breaking change, describe:
1. What functionality is changed/removed
2. Migration path for existing users
3. Justification for the breaking change

## Documentation

- [ ] Code comments updated
- [ ] TypeScript types updated
- [ ] README updated (if applicable)
- [ ] CHANGELOG.md updated

## Checklist

- [ ] Code follows the project style guidelines
- [ ] Self-review completed
- [ ] Tests added/updated for the changes
- [ ] No console errors or warnings introduced
- [ ] WASM module size impact acceptable
- [ ] Memory usage impact acceptable
- [ ] Licensing compliance maintained

## WASM Module Impact

**SIDE_MODULE size**: ___ KB (previous: ___ KB)
**MAIN_MODULE size**: ___ KB (previous: ___ KB)

## Additional Notes

Any additional information, concerns, or areas that need special attention during review.

---

### For Maintainers

**Review Focus Areas:**
- [ ] Statistical correctness
- [ ] Performance impact
- [ ] Memory safety
- [ ] TypeScript type safety
- [ ] Browser compatibility
- [ ] CI/CD pipeline impact