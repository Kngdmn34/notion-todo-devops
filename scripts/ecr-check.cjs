const { ECRClient, DescribeRepositoriesCommand, CreateRepositoryCommand, GetAuthorizationTokenCommand } =
  require(require('path').join(__dirname, '..', 'backend', 'node_modules', '@aws-sdk', 'client-ecr'));

const c = new ECRClient({
  region: 'us-east-1',
  endpoint: 'http://127.0.0.1:4566',
  credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
  requestHandler: { requestTimeout: 20000, connectionTimeout: 5000, throwOnRequestTimeout: true },
});

(async () => {
  let uri;
  try {
    const d = await c.send(new DescribeRepositoriesCommand({ repositoryNames: ['notion-todo/backend'] }));
    uri = d.repositories?.[0]?.repositoryUri;
  } catch {
    const r = await c.send(new CreateRepositoryCommand({ repositoryName: 'notion-todo/backend' }));
    uri = r.repository?.repositoryUri;
  }
  console.log('repositoryUri:', uri);
  const a = await c.send(new GetAuthorizationTokenCommand({}));
  console.log('proxyEndpoint:', a.authorizationData?.[0]?.proxyEndpoint);
  process.exit(0);
})().catch((e) => { console.error('ERR', e.name, e.message); process.exit(1); });
