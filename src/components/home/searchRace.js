// The three searches behind the hero animation, kept apart from the drawing so they can be tested.
// `target` is an index into a sorted list of `size` numbers.

export const binarySearchSteps = (size, target) => {
  const steps = [];
  let low = 0;
  let high = size - 1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    steps.push(middle);
    if (middle === target) break;
    if (middle < target) low = middle + 1;
    else high = middle - 1;
  }
  return steps;
};

// Increasing numbers with uneven gaps, so the grid looks like real data and stays sorted.
export const sortedValues = (size) => {
  const values = [];
  let value = 3;
  for (let i = 0; i < size; i++) {
    values.push(value);
    value += 1 + ((i * 7 + (i % 5) * 3) % 4);
  }
  return values;
};
