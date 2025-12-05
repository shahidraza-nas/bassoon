import rootConfig from '../../eslint.config.mjs';

export default [
  ...rootConfig,
  {
    files: ['src/**/*.ts'],
    rules: {
      /*
       * Service-specific rules can be added here
       */
    },
  },
];
