// Vercel runs this file as an ES module and keeps import paths as written, so imports end in `.js`
// although the files are `.ts`. The handler itself stays next to its tests.
export { default } from '../src/worker/index.js'
