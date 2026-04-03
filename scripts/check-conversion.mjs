import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const compiledEntry = path.join(rootDir, 'dist-electron', 'src', 'core', 'conversion', 'index.js');

if (!fs.existsSync(compiledEntry)) {
  const build = spawnSync('npm', ['run', 'build'], {
    cwd: rootDir,
    stdio: 'inherit',
    shell: process.platform === 'win32'
  });

  if (build.status !== 0) {
    throw new Error('failed to build project before conversion check');
  }
}

const { convertOracleToMySql } = await import(pathToFileURL(compiledEntry).href);

const oracleDir = path.join(rootDir, 'src', 'core', 'conversion', 'fixtures', 'oracle');
const mysqlDir = path.join(rootDir, 'src', 'core', 'conversion', 'fixtures', 'mysql');
const optionsDir = path.join(rootDir, 'src', 'core', 'conversion', 'fixtures', 'options');

const normalize = (value) => value.replace(/\r\n/g, '\n').trim();
const cases = fs.readdirSync(oracleDir).filter((file) => file.endsWith('.sql')).sort();

for (const fileName of cases) {
  const oracleSql = fs.readFileSync(path.join(oracleDir, fileName), 'utf8');
  const mysqlSql = fs.readFileSync(path.join(mysqlDir, fileName), 'utf8');
  const optionsPath = path.join(optionsDir, `${path.parse(fileName).name}.json`);
  const options = fs.existsSync(optionsPath) ? JSON.parse(fs.readFileSync(optionsPath, 'utf8')) : undefined;
  const result = convertOracleToMySql(oracleSql, options);

  if (normalize(result.outputSql) !== normalize(mysqlSql)) {
    throw new Error(`fixture mismatch: ${fileName}\nexpected:\n${mysqlSql}\nactual:\n${result.outputSql}`);
  }
}

console.log(`Conversion fixtures passed: ${cases.length}`);
