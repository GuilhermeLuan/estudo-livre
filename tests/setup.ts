import { urlDoWorker } from "./banco-do-worker";

process.env.TEST_DATABASE_URL = urlDoWorker(process.env.TEST_DATABASE_URL!, process.env.VITEST_POOL_ID!);
