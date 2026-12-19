module.exports = {
  root: true,
  ignorePatterns: ['frontend/**', 'coverage/**'],
  env: {
    node: true,
    es2022: true
  },
  extends: [
    'standard'
  ],
  parserOptions: {
    ecmaVersion: 2022,
    sourceType: 'module'
  },
  rules: {}
}
