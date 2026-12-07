const { ECSClient, DescribeTaskDefinitionCommand, RegisterTaskDefinitionCommand, UpdateServiceCommand, DescribeServicesCommand } =
  require(require('path').join(__dirname, '..', 'backend', 'node_modules', '@aws-sdk', 'client-ecs'));

const client = new ECSClient({
  region: 'us-east-1',
  endpoint: 'http://127.0.0.1:4566',
  credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
  requestHandler: { requestTimeout: 60000, throwOnRequestTimeout: true },
});

const CLUSTER = 'notion-todo';
const FAMILIES = [
  { family: 'notion-todo-backend', service: 'notion-todo-backend-svc' },
  { family: 'notion-todo-frontend', service: 'notion-todo-frontend-svc' },
];

(async () => {
  for (const { family, service } of FAMILIES) {
    const current = await client.send(new DescribeTaskDefinitionCommand({ taskDefinition: family }));
    const td = current.taskDefinition;

    const registered = await client.send(
      new RegisterTaskDefinitionCommand({
        family,
        containerDefinitions: td.containerDefinitions,
        cpu: td.cpu,
        memory: td.memory,
        networkMode: td.networkMode,
        requiresCompatibilities: td.requiresCompatibilities,
        executionRoleArn: td.executionRoleArn,
        taskRoleArn: td.taskRoleArn,
      }),
    );
    const newRevision = registered.taskDefinition.revision;
    console.log(`${family}: registered revision ${newRevision}`);

    await client.send(
      new UpdateServiceCommand({
        cluster: CLUSTER,
        service,
        taskDefinition: `${family}:${newRevision}`,
        forceNewDeployment: true,
      }),
    );
    console.log(`${service}: update issued (forceNewDeployment)`);
  }

  for (let i = 0; i < 10; i++) {
    await new Promise((r) => setTimeout(r, 10000));
    const d = await client.send(
      new DescribeServicesCommand({
        cluster: CLUSTER,
        services: FAMILIES.map((f) => f.service),
      }),
    );
    for (const s of d.services) {
      console.log(`t+${(i + 1) * 10}s ${s.serviceName}: running=${s.runningCount}/${s.desiredCount} pending=${s.pendingCount}`);
    }
    const done = d.services.every((s) => s.runningCount === s.desiredCount && s.pendingCount === 0);
    if (done) { console.log('SETTLED'); break; }
  }
  process.exit(0);
})().catch((e) => { console.error('ERR', e.name, e.message); process.exit(1); });
