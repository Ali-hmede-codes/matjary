import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  fitImageDimensions,
  OPTIMIZE_IMAGE_MAX_SIDE,
  shouldOptimizeImage,
} from './image-optimize.ts';

test('large photos shrink to the optimization ceiling without upscaling', () => {
  assert.equal(OPTIMIZE_IMAGE_MAX_SIDE, 2400);
  assert.deepEqual(fitImageDimensions(4000, 3000), {
    width: 2400,
    height: 1800,
  });
  assert.deepEqual(fitImageDimensions(3000, 4000), {
    width: 1800,
    height: 2400,
  });
  assert.deepEqual(fitImageDimensions(1600, 1200), {
    width: 1600,
    height: 1200,
  });
  assert.deepEqual(fitImageDimensions(3000, 1000, 1500), {
    width: 1500,
    height: 500,
  });
  assert.deepEqual(fitImageDimensions(0, 10), { width: 0, height: 0 });
});

test('only large supported photos are candidates for optimization', () => {
  assert.equal(shouldOptimizeImage('image/jpeg', 2_000_000), true);
  assert.equal(shouldOptimizeImage('image/webp', 500_000), true);
  assert.equal(shouldOptimizeImage('image/png', 100_000), false);
  assert.equal(shouldOptimizeImage('image/jpeg', 0), false);
  assert.equal(shouldOptimizeImage('image/gif', 2_000_000), false);
  assert.equal(shouldOptimizeImage('video/mp4', 2_000_000), false);
});
