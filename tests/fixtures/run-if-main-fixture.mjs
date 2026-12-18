/**
 * Entry-guard fixture for tests/shared-cli.test.mjs: prints one line synchronously when its
 * main runs, so a spawn can tell "main executed" from "the guard silently skipped it" across
 * runIfMain's process.exit(0). Never matched by the `tests/*.test.mjs` runner glob.
 */
import { writeSync } from 'node:fs'
import { runIfMain } from '../../shared/cli.mjs'

async function main() {
  writeSync(1, 'fixture-main-ran\n')
}

runIfMain(import.meta.url, main, { label: 'run-if-main-fixture' })
