import {spawn} from 'node:child_process';
const children=[];
let closing=false;
function stop(code) {
  if (closing) return;
  closing=true;
  for (const child of children) child.kill();
  process.exitCode=code;
}
function run(args,cwd) {
  const child=spawn(process.execPath,args,{cwd,stdio:'inherit'});
  children.push(child);
  child.on('exit',code=>stop(code ?? 0));
}
process.on('SIGINT',()=>stop(0));
process.on('SIGTERM',()=>stop(0));
run(['--watch','dist/src/main.js'],'apps/api');
run(['../../node_modules/typescript/bin/tsc','-p','.','--watch','--preserveWatchOutput'],'apps/api');
run(['../../node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','5173','--strictPort'],'apps/web');
