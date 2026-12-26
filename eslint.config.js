const react = require('eslint-plugin-react');
module.exports = [{
  files: ['**/*.{js,jsx,mjs}'],
  languageOptions: { ecmaVersion:'latest', sourceType:'module', parserOptions:{ ecmaFeatures:{jsx:true} } },
  plugins: { react },
  rules: { 'no-unreachable':'error', 'no-dupe-keys':'error', 'no-const-assign':'error',
    'no-dupe-args':'error', 'no-dupe-class-members':'error', 'no-eval':'error',
    'react/jsx-no-undef':'error', 'react/jsx-no-duplicate-props':'error' }
}];
