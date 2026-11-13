import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    fileParallelism: false,
    poolOptions: {
      forks: {
        singleFork: true,
      },
    },
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: process.env.TEST_DATABASE_URL || 'postgres://postgres:postgrespassword@localhost:5432/spd_test',
      TEST_DATABASE_URL: process.env.TEST_DATABASE_URL || 'postgres://postgres:postgrespassword@localhost:5432/spd_test',
    },
  },
});
