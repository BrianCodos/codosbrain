import {execFileSync} from 'node:child_process';
import {readFileSync,existsSync} from 'node:fs';

// Inspect application source only. Never open credentials, environment files or personal data.
const files=execFileSync('git',['ls-files','--cached','--others','--exclude-standard','-z'],{encoding:'utf8'}).split('\0').filter(Boolean);
const findings=[];
for(const file of files){
  if(/(?:^|\/)(?:data|\.test-data|\.git|\.aws|\.codex|\.agents)\//.test(file)||/(?:^|\/)(?:\.env(?:\..*)?|auth\.json|credentials\.json)$|\.(?:sqlite(?:-wal|-shm)?|pem|key|connectors-key)$/.test(file)) {
    findings.push(`${file}: private material must not be tracked or published`); continue;
  }
  if(!existsSync(file)||!/^((src|server|shared|scripts)\/.*\.(tsx?|m?js)|[^/]+\.(json|ya?ml))$/.test(file)||file==='package-lock.json') continue;
  const source=readFileSync(file,'utf8');
  const secret=/(?:AIza[\w-]{35}|sk-proj-[\w-]{40,}|gh[pousr]_[A-Za-z0-9]{30,}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----)/;
  if(secret.test(source)) findings.push(`${file}: potential credential; inspect locally, never print the matching value`);
  if(file.startsWith('src/')){
    if(/dangerouslySetInnerHTML|\.innerHTML\s*=|\beval\(/.test(source)) findings.push(`${file}: executable HTML/code requires explicit security review`);
    if(/import\s+(?!type\b)[^;\n]*from\s*['"][^'"]*server\//.test(source)) findings.push(`${file}: client must import server types only`);
  }
}
if(findings.length){console.error(findings.join('\n'));process.exitCode=1;}
else console.log(`PASS: ${files.length} repository paths checked; no private tracked paths, high-confidence credential patterns or client execution sinks found. Not a penetration test or a history scan.`);
