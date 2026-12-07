const { ECSClient, RegisterTaskDefinitionCommand, RunTaskCommand, ListTasksCommand, DescribeTasksCommand, CreateClusterCommand } =
  require(require('path').join(__dirname, '..', 'backend', 'node_modules', '@aws-sdk', 'client-ecs'));

const ENDPOINT = 'http://127.0.0.1:4566';
const REGION = 'us-east-1';
const IMAGE = '000000000000.dkr.ecr.us-east-1.localhost:4566/notion-todo/backend:latest';
const CLUSTER = 'notion-todo';
const FAMILY = 'notion-todo-backend';

const client = new ECSClient({
  region: REGION,
  endpoint: ENDPOINT,
  credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
  requestHandler: { requestTimeout: 30000, throwOnRequestTimeout: true },
});

const env = [
  { name: 'NODE_ENV', value: 'production' },
  { name: 'HOST', value: '0.0.0.0' },
  { name: 'PORT', value: '4000' },
  { name: 'POSTGRES_HOST', value: 'host.docker.internal' },
  { name: 'POSTGRES_PORT', value: '5432' },
  { name: 'REDIS_URL', value: 'redis://host.docker.internal:6379' },
  { name: 'DB_SECRET_ARN', value: 'dev/notion-todo/backend-secrets' },
  { name: 'FLOCI_ENDPOINT', value: 'http://host.docker.internal:4566' },
  { name: 'AWS_ENDPOINT_URL', value: 'http://host.docker.internal:4566' },
  { name: 'AWS_ENDPOINT_URL_SECRETSMANAGER', value: 'http://host.docker.internal:4566' },
  { name: 'AWS_REGION', value: 'us-east-1' },
];

(async () => {
  try {
    await client.send(new CreateClusterCommand({ clusterName: CLUSTER }));
    console.log('cluster ready:', CLUSTER);
  } catch (e) {
    console.log('cluster:', e.name);
  }

  const td = await client.send(
    new RegisterTaskDefinitionCommand({
      family: FAMILY,
      networkMode: 'bridge',
      requiresCompatibilities: ['EC2'],
      cpu: '256',
      memory: '512',
      containerDefinitions: [
        {
          name: 'backend',
          image: IMAGE,
          essential: true,
          portMappings: [{ containerPort: 4000, hostPort: 0, protocol: 'tcp' }],
          environment: env,
          logConfiguration: {
            logDriver: 'awslogs',
            options: { 'awslogs-group': '/ecs/notion-todo', 'awslogs-region': REGION, 'awslogs-stream': 'backend' },
          },
        },
      ],
    }),
  );
  const tdArn = td.taskDefinition?.taskDefinitionArn;
  console.log('taskDefinition:', tdArn);

  const run = await client.send(
    new RunTaskCommand({ cluster: CLUSTER, taskDefinition: FAMILY, count: 1, launchType: 'EC2' }),
  );
  console.log('failures:', JSON.stringify(run.failures ?? []));
  console.log('tasks:', JSON.stringify(run.tasks?.map((t) => ({ arn: t.taskArn, last: t.lastStatus }))));

  for (let i = 0; i < 6; i++) {
    await new Promise((r) => setTimeout(r, 10000));
    const list = await client.send(new ListTasksCommand({ cluster: CLUSTER, family: FAMILY }));
    if (!list.taskArns?.length) { console.log('no tasks listed (yet)'); continue; }
    const desc = await client.send(new DescribeTasksCommand({ cluster: CLUSTER, tasks: list.taskArns }));
    for (const t of desc.tasks ?? []) {
      console.log('task', t.taskArn?.split('/').pop(), t.lastStatus, t.containers?.map((c) => `${c.name}:${c.lastStatus}`).join(','));
    }
    if (desc.tasks?.some((t) => t.lastStatus === 'RUNNING' || t.lastStatus === 'STOPPED')) break;
  }
  process.exit(0);
})().catch((e) => { console.error('ERR', e.name, e.message); process.exit(1); });
