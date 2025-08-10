import { execSync } from 'child_process';
import fs from 'fs';

// license-checkerを実行
console.log('Generating license information...');
execSync('npx license-checker --json --customPath scripts/license-format.json --out temp-licenses.json', { stdio: 'inherit' });

// 生成されたJSONファイルを読み込み
const rawData = JSON.parse(fs.readFileSync('temp-licenses.json', 'utf8'));

// pathとlicenseFileフィールドを除外
const cleanedData = {};
for (const [packageName, packageInfo] of Object.entries(rawData)) {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { path, licenseFile, ...cleanInfo } = packageInfo;
  cleanedData[packageName] = cleanInfo;
}

// static/licenses-detailed.jsonに保存
fs.writeFileSync('static/licenses-detailed.json', JSON.stringify(cleanedData, null, 2));

// 一時ファイルを削除
fs.unlinkSync('temp-licenses.json');

console.log('License information generated successfully: static/licenses-detailed.json');
