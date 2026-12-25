// The three searches behind the hero animation, kept apart from the drawing so they can be tested.
// `target` is an index into the sorted list 1, 2, 3 ... `size`.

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
