const { execSync } = require('child_process');
const path = require('path');

module.exports = async function globalSetup() {
  console.log('\n[setup] Running seed...');
  try {
    execSync('node seed/seed.js', {
      cwd: path.resolve(__dirname, '..'),
      stdio: 'inherit',
      env: { ...process.env },
    });
    console.log('[setup] Seed complete.');
  } catch (err) {
    console.warn('[setup] Seed failed (infra may not be running):', err.message);
  }
};
