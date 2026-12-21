// Line colours. A level stores the index; tools refer to colours by name.
// base: the colour of the line and the ball; dark: rim and shaded side; light: highlight.

export const PALETTE = [
  { name: 'blue', base: '#2f8ff2', dark: '#1560c4', light: '#9ed4ff' },
  { name: 'red', base: '#f2463a', dark: '#bd241f', light: '#ffa596' },
  { name: 'yellow', base: '#ffc21c', dark: '#dd9300', light: '#ffe994' },
  { name: 'purple', base: '#8f4ce2', dark: '#6328b3', light: '#cdaaff' },
  { name: 'green', base: '#4fb81f', dark: '#2c8710', light: '#b1ea83' },
  { name: 'pink', base: '#f66ba0', dark: '#cf3f78', light: '#ffbcd5' },
  { name: 'orange', base: '#ff8a1e', dark: '#d46200', light: '#ffc98a' },
  { name: 'brown', base: '#8b4c2b', dark: '#5a2b14', light: '#c8926b' },
  { name: 'gray', base: '#8d8d95', dark: '#5f5f68', light: '#d0d0d8' },
  { name: 'teal', base: '#1fb9b1', dark: '#0c8882', light: '#97ece6' },
];

export const colourIndex = (name) => {
  const i = PALETTE.findIndex((c) => c.name === name);
  if (i < 0) throw new Error(`unknown colour "${name}"`);
  return i;
};
