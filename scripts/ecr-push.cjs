const { execSync } = require('child_process');
const { ECRClient, CreateRepositoryCommand, GetAuthorizationTokenCommand, DescribeRepositoriesCommand } =
  require(require('path').join(__dirname, '..', 'backend', 'node_modules', '@aws-sdk', 'client-ecr'));

const ENDPOINT = 'http://127.0.0.1:4566';
const REGION = 'us-east-1';
const REPO = 'notion-todo/backend';

const client = new ECRClient({
  region: REGION,
  endpoint: ENDPOINT,
  credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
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
  console.log('repositoryUri:', uri);

  const auth = await client.send(new GetAuthorizationTokenCommand({}));
  const token = Buffer.from(auth.authorizationData[0].authorizationToken, 'base64').toString();
  const [user, pass] = token.split(':');
  const registry = new URL(auth.authorizationData[0].proxyEndpoint).host;

  execSync(`docker login ${registry} -u ${JSON.stringify(user)} --password-stdin`, {
    input: pass,
    stdio: ['pipe', 'inherit', 'inherit'],
  });

  const sourceImage = process.argv[2] || 'infra-backend-1:latest';
  const target = `${registry}/${REPO}:latest`;
  execSync(`docker tag ${sourceImage} ${target}`, { stdio: 'inherit' });
  console.log('pushing', target);
  execSync(`docker push ${target}`, { stdio: 'inherit', timeout: 600000 });
  console.log('PUSH_OK', target);
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
