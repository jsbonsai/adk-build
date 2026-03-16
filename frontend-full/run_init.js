const { spawn } = require('child_process');

const child = spawn('npx', ['shadcn@latest', 'init'], {
  stdio: 'pipe',
  cwd: process.cwd()
});

// Send responses to prompts
child.stdin.write('Default\n');
setTimeout(() => child.stdin.write('Slate\n'), 1000);
setTimeout(() => child.stdin.write('y\n'), 2000);
setTimeout(() => child.stdin.end(), 3000);

child.stdout.on('data', (data) => {
  console.log(data.toString());
});

child.stderr.on('data', (data) => {
  console.error(data.toString());
});

child.on('close', (code) => {
  console.log(`Process exited with code ${code}`);
});