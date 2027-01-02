"use strict";

// Preloaded with NODE_OPTIONS=--require: a wait moves the clock instead of
// taking time. SEH_TEST_CLOCK_OFFSET (ms) starts the process later.
let offset = Number(process.env.SEH_TEST_CLOCK_OFFSET || 0);
const now = Date.now;
Date.now = () => now() + offset;
Atomics.wait = (array, index, value, ms) => {
  offset += ms;
  return "timed-out";
};
