const { ECSClient, CreateServiceCommand, DescribeServicesCommand, ListTasksCommand, DescribeTasksCommand } =
  require(require('path').join(__dirname, '..', 'backend', 'node_modules', '@aws-sdk', 'client-ecs'));

const TG_ARN = 'arn:aws:elasticloadbalancing:us-east-1:000000000000:targetgroup/notion-todo-backend-tg/80c6e4a2021a47e6';

const client = new ECSClient({
  region: 'us-east-1',
  endpoint: 'http://127.0.0.1:4566',
  credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
  requestHandler: { requestTimeout: 30000, throwOnRequestTimeout: true },
});

(async () => {
  try {
    const s = await client.send(
      new CreateServiceCommand({
        cluster: 'notion-todo',
        serviceName: 'notion-todo-backend-svc',
        taskDefinition: 'notion-todo-backend:1',
        desiredCount: 2,
        launchType: 'EC2',
        loadBalancers: [
          { targetGroupArn: TG_ARN, containerName: 'backend', containerPort: 4000 },
        ],
      }),
    );
    console.log('service:', s.service?.serviceArn, 'status:', s.service?.status, 'desired:', s.service?.desiredCount);
  } catch (e) {
    console.error('service ERR', e.name, e.message);
  }

  for (let i = 0; i < 8; i++) {
    await new Promise((r) => setTimeout(r, 10000));
    const d = await client.send(new DescribeServicesCommand({ cluster: 'notion-todo', services: ['notion-todo-backend-svc'] }));
    const svc = d.services?.[0];
    console.log(`t+${(i + 1) * 10}s: status=${svc?.status} running=${svc?.runningCount}/${svc?.desiredCount} pending=${svc?.pendingCount} events=${svc?.events?.[0]?.message?.slice(0, 90)}`);
    if (svc?.runningCount === 2) break;
  }
  const list = await client.send(new ListTasksCommand({ cluster: 'notion-todo', serviceName: 'notion-todo-backend-svc' }));
  console.log('tasks:', list.taskArns?.length);
  process.exit(0);
})().catch((e) => { console.error('ERR', e.name, e.message); process.exit(1); });
