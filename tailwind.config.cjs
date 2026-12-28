module.exports = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  corePlugins: { preflight: false },
  theme: { extend: { colors: { fortune: { navy: '#10284c', gold: '#c79a45' } } } },
  plugins: [],
};
