const { execSync } = require('child_process');
const { ECRClient, CreateRepositoryCommand, GetAuthorizationTokenCommand, DescribeRepositoriesCommand } =
  require(require('path').join(__dirname, '..', 'backend', 'node_modules', '@aws-sdk', 'client-ecr'));

const REPO = 'notion-todo/frontend';
const client = new ECRClient({
  region: 'us-east-1',
  endpoint: 'http://127.0.0.1:4566',
  credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
  requestHandler: { requestTimeout: 30000, throwOnRequestTimeout: true },
});

(async () => {
  let uri;
  try {
    const d = await client.send(new DescribeRepositoriesCommand({ repositoryNames: [REPO] }));
    uri = d.repositories[0].repositoryUri;
  } catch {
    const r = await client.send(new CreateRepositoryCommand({ repositoryName: REPO }));
    uri = r.repository.repositoryUri;
  }
  const auth = await client.send(new GetAuthorizationTokenCommand({}));
  const [user, pass] = Buffer.from(auth.authorizationData[0].authorizationToken, 'base64').toString().split(':');
  const registry = new URL(auth.authorizationData[0].proxyEndpoint).host;
  execSync(`docker login ${registry} -u ${JSON.stringify(user)} --password-stdin`, {
    input: pass, stdio: ['pipe', 'inherit', 'inherit'],
  });
  const target = `${registry}/${REPO}:latest`;
  execSync(`docker tag notion-todo/frontend:latest ${target}`, { stdio: 'inherit' });
  execSync(`docker push ${target}`, { stdio: 'inherit', timeout: 900000 });
  console.log('PUSH_OK', target);
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
