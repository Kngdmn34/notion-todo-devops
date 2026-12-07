const { ECSClient, DescribeServicesCommand, ListTasksCommand, UpdateServiceCommand } =
  require(require('path').join(__dirname, '..', 'backend', 'node_modules', '@aws-sdk', 'client-ecs'));

const force = process.argv[2] === 'force';
const client = new ECSClient({
  region: 'us-east-1',
  endpoint: 'http://127.0.0.1:4566',
  credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
  requestHandler: { requestTimeout: 30000, throwOnRequestTimeout: true },
});

(async () => {
  if (force) {
    await client.send(
      new UpdateServiceCommand({
        cluster: 'notion-todo',
        service: 'notion-todo-backend-svc',
        forceNewDeployment: true,
        desiredCount: 2,
      }),
    );
    console.log('forced new deployment');
  }
  const d = await client.send(new DescribeServicesCommand({ cluster: 'notion-todo', services: ['notion-todo-backend-svc'] }));
  const svc = d.services?.[0];
  console.log('service:', svc?.status, `running=${svc?.runningCount}/${svc?.desiredCount}`);
  const list = await client.send(new ListTasksCommand({ cluster: 'notion-todo' }));
  console.log('tasks listed:', list.taskArns?.length ?? 0);
  process.exit(0);
})().catch((e) => { console.error('ERR', e.name, e.message); process.exit(1); });
