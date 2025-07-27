module.exports = {
  presets: ['next/babel'],
  env: {
    test: {
      presets: [
        ['next/babel', { 'preset-typescript': { allowDeclareFields: true } }]
      ]
    }
  }
};