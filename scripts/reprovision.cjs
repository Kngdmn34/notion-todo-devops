const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const base = path.join(__dirname, '..', 'backend', 'node_modules', '@aws-sdk');
const { SecretsManagerClient, CreateSecretCommand } = require(path.join(base, 'client-secrets-manager'));
const { ECRClient, CreateRepositoryCommand, DescribeRepositoriesCommand, GetAuthorizationTokenCommand } = require(path.join(base, 'client-ecr'));
const { ECSClient, CreateClusterCommand, RegisterTaskDefinitionCommand, CreateServiceCommand, DescribeServicesCommand, UpdateServiceCommand } = require(path.join(base, 'client-ecs'));
const { ElasticLoadBalancingV2Client, CreateTargetGroupCommand, DescribeTargetGroupsCommand, CreateLoadBalancerCommand, DescribeLoadBalancersCommand, CreateListenerCommand, DescribeListenersCommand } = require(path.join(base, 'client-elastic-load-balancing-v2'));

const REGION = 'us-east-1';
const opt = {
  region: REGION,
  endpoint: 'http://127.0.0.1:4566',
  credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
  requestHandler: { requestTimeout: 30000, throwOnRequestTimeout: true },
};
const VPC_ID = process.env.VPC_ID || 'vpc-fb39587624bc3ffaa';
const SUBNETS = (process.env.SUBNETS || 'subnet-247a7269ece63bb99,subnet-07638770525336acb').split(',');
const CLUSTER = 'notion-todo';
const SECRET_ID = 'dev/notion-todo/backend-secrets';

const sm = new SecretsManagerClient(opt);
const ecr = new ECRClient(opt);
const ecs = new ECSClient(opt);
const elb = new ElasticLoadBalancingV2Client(opt);

const envFile = fs.readFileSync(path.join(__dirname, '..', 'infra', '.env'), 'utf8');
const env = {};
for (const line of envFile.split(/\r?\n/)) {
  const m = line.match(/^([A-Z_]+)=(.*)$/);
  if (m) env[m[1]] = m[2];
}

const sh = (cmd, opts2 = {}) => execSync(cmd, { stdio: 'inherit', timeout: 600000, ...opts2 });
const log = (m) => console.log('==', m);

async function ensureSecret() {
  try {
    await sm.send(new CreateSecretCommand({
      Name: SECRET_ID,
      SecretString: JSON.stringify({
        POSTGRES_USER: env.POSTGRES_USER,
        POSTGRES_PASSWORD: env.POSTGRES_PASSWORD,
        POSTGRES_DB: env.POSTGRES_DB,
        JWT_SECRET: env.JWT_SECRET || 'local-dev-jwt-secret-0123456789',
      }),
    }));
    log('secret created');
  } catch (e) {
    if (e.name === 'ResourceExistsException') log('secret already exists');
    else throw e;
  }
}

async function ensureRepo(name) {
  try {
    await ecr.send(new CreateRepositoryCommand({ repositoryName: name }));
    log(`ecr repo created: ${name}`);
  } catch (e) {
    if (e.name === 'RepositoryAlreadyExistsException') log(`ecr repo exists: ${name}`);
    else throw e;
  }
}

async function pushImage(repo, localTag) {
  const auth = await ecr.send(new GetAuthorizationTokenCommand({}));
  const [user, pass] = Buffer.from(auth.authorizationData[0].authorizationToken, 'base64').toString().split(':');
  const registry = new URL(auth.authorizationData[0].proxyEndpoint).host;
  execSync(`docker login ${registry} -u ${JSON.stringify(user)} --password-stdin`, { input: pass, stdio: ['pipe', 'inherit', 'inherit'] });
  const target = `${registry}/${repo}:latest`;
  sh(`docker tag ${localTag} ${target}`);
  sh(`docker push ${target}`);
  log(`pushed ${target}`);
}

const backendEnv = [
  { name: 'NODE_ENV', value: 'production' },
  { name: 'HOST', value: '0.0.0.0' },
  { name: 'RATE_LIMIT_WINDOW_MS', value: '60000' },
  { name: 'RATE_LIMIT_MAX_REQUESTS', value: '120' },
  { name: 'GUEST_SESSION_MINT_MAX', value: '10' },
  { name: 'PORT', value: '4000' },
  { name: 'POSTGRES_HOST', value: 'host.docker.internal' },
  { name: 'POSTGRES_PORT', value: '5432' },
  { name: 'REDIS_URL', value: 'redis://host.docker.internal:6379' },
  { name: 'DB_SECRET_ARN', value: SECRET_ID },
  { name: 'FLOCI_ENDPOINT', value: 'http://host.docker.internal:4566' },
  { name: 'AWS_ENDPOINT_URL', value: 'http://host.docker.internal:4566' },
  { name: 'AWS_ENDPOINT_URL_SECRETSMANAGER', value: 'http://host.docker.internal:4566' },
  { name: 'AWS_REGION', value: REGION },
];

async function ensureTaskDef(family, image, port) {
  const td = await ecs.send(
    new RegisterTaskDefinitionCommand({
      family,
      networkMode: 'bridge',
      requiresCompatibilities: ['EC2'],
      cpu: '256',
      memory: '512',
      containerDefinitions: [
        {
          name: 'app',
          image,
          essential: true,
          portMappings: [{ containerPort: port, hostPort: 0, protocol: 'tcp' }],
          environment: family.includes('backend') ? backendEnv : [{ name: 'NODE_ENV', value: 'production' }, { name: 'PORT', value: String(port) }],
          logConfiguration: { logDriver: 'awslogs', options: { 'awslogs-group': `/ecs/notion-todo/${family}`, 'awslogs-region': REGION, 'awslogs-stream': family } },
        },
      ],
    }),
  );
  log(`taskdef ${family} rev ${td.taskDefinition?.revision}`);
  return family;
}

async function ensureService(name, family, tgArn) {
  try {
    await ecs.send(
      new CreateServiceCommand({
        cluster: CLUSTER,
        serviceName: name,
        taskDefinition: family,
        desiredCount: 2,
        launchType: 'EC2',
        loadBalancers: [{ targetGroupArn: tgArn, containerName: 'app', containerPort: 4000 }],
      }),
    );
    log(`service created: ${name}`);
  } catch (e) {
    if (e.name === 'ServiceAlreadyExistsException' || /already exists/.test(e.message)) {
      await ecs.send(new UpdateServiceCommand({ cluster: CLUSTER, service: name, taskDefinition: family, desiredCount: 2, forceNewDeployment: true }));
      log(`service updated: ${name}`);
    } else throw e;
  }
}

async function ensureTg(name, port) {
  try {
    const t = await elb.send(
      new CreateTargetGroupCommand({
        Name: name,
        Protocol: 'HTTP',
        Port: port,
        VpcId: VPC_ID,
        TargetType: 'instance',
        HealthCheckProtocol: 'HTTP',
        HealthCheckPort: String(port),
        HealthCheckPath: port === 4000 ? '/health' : '/',
        HealthyThresholdCount: 2,
        UnhealthyThresholdCount: 3,
        HealthCheckIntervalSeconds: 10,
        HealthCheckTimeoutSeconds: 5,
      }),
    );
    log(`target group created: ${name}`);
    return t.TargetGroups[0].TargetGroupArn;
  } catch (e) {
    if (e.name === 'DuplicateTargetGroupNameException') {
      const d = await elb.send(new DescribeTargetGroupsCommand({ Names: [name] }));
      log(`target group exists: ${name}`);
      return d.TargetGroups[0].TargetGroupArn;
    }
    throw e;
  }
}

async function ensureAlb() {
  try {
    const a = await elb.send(
      new CreateLoadBalancerCommand({
        Name: 'notion-todo-alb',
        Subnets: SUBNETS,
        Scheme: 'internet-facing',
        Type: 'application',
      }),
    );
    log('ALB created');
    return a.LoadBalancers[0].LoadBalancerArn;
  } catch (e) {
    if (/already exists/i.test(e.message)) {
      const d = await elb.send(new DescribeLoadBalancersCommand({ LoadBalancerArns: [], Names: ['notion-todo-alb'] }).catch(() => null));
      if (d) return d.LoadBalancers[0].LoadBalancerArn;
    }
    throw e;
  }
}

async function ensureListener(albArn, tgArn, port) {
  try {
    await elb.send(
      new CreateListenerCommand({
        LoadBalancerArn: albArn,
        Protocol: 'HTTP',
        Port: port,
        DefaultActions: [{ Type: 'forward', TargetGroupArn: tgArn }],
      }),
    );
    log(`listener created on :${port}`);
  } catch (e) {
    if (e.name === 'DuplicateListenerException') log(`listener exists on :${port}`);
    else throw e;
  }
}

(async () => {
  await ensureSecret();

  const registryHost = (await ecr.send(new GetAuthorizationTokenCommand({}))).authorizationData[0].proxyEndpoint;
  const reg = new URL(registryHost).host;
  await ensureRepo('notion-todo/backend');
  await ensureRepo('notion-todo/frontend');
  await pushImage('notion-todo/backend', 'infra-backend-1:latest');
  await pushImage('notion-todo/frontend', 'notion-todo/frontend:latest');

  try { await ecs.send(new CreateClusterCommand({ clusterName: CLUSTER })); log('cluster created'); } catch (e) { if (/already exists/i.test(e.message)) log('cluster exists'); else throw e; }

  const backendTg = await ensureTg('notion-todo-backend-tg', 4000);
  const frontendTg = await ensureTg('notion-todo-frontend-tg', 3000);
  const albArn = await ensureAlb();
  await ensureListener(albArn, backendTg, 80);
  await ensureListener(albArn, frontendTg, 8080);

  await ensureTaskDef('notion-todo-backend', `${reg}/notion-todo/backend:latest`, 4000);
  await ensureTaskDef('notion-todo-frontend', `${reg}/notion-todo/frontend:latest`, 3000);
  await ensureService('notion-todo-backend-svc', 'notion-todo-backend', backendTg);
  try {
    await ecs.send(
      new CreateServiceCommand({
        cluster: CLUSTER,
        serviceName: 'notion-todo-frontend-svc',
        taskDefinition: 'notion-todo-frontend',
        desiredCount: 1,
        launchType: 'EC2',
        loadBalancers: [{ targetGroupArn: frontendTg, containerName: 'app', containerPort: 3000 }],
      }),
    );
    log('frontend service created');
  } catch (e) {
    if (/already exists/i.test(e.message)) {
      await ecs.send(new UpdateServiceCommand({ cluster: CLUSTER, service: 'notion-todo-frontend-svc', taskDefinition: 'notion-todo-frontend', desiredCount: 1, forceNewDeployment: true }));
      log('frontend service updated');
    } else throw e;
  }

  for (let i = 0; i < 10; i++) {
    await new Promise((r) => setTimeout(r, 10000));
    const d = await ecs.send(new DescribeServicesCommand({ cluster: CLUSTER, services: ['notion-todo-backend-svc', 'notion-todo-frontend-svc'] }));
    const line = d.services.map((s) => `${s.serviceName.replace('notion-todo-', '')}=${s.runningCount}/${s.desiredCount}`).join(' ');
    console.log(`t+${(i + 1) * 10}s ${line}`);
    if (d.services.every((s) => s.runningCount === s.desiredCount)) break;
  }
  log('done');
  process.exit(0);
})().catch((e) => { console.error('FATAL', e.name, e.message); process.exit(1); });
