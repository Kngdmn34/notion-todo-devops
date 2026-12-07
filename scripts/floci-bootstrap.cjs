const path = require('path');
const { execFileSync } = require('child_process');

const AWS = path.join(__dirname, '..', 'backend', 'node_modules', '@aws-sdk');
const { SecretsManagerClient, GetSecretValueCommand } = require(path.join(AWS, 'client-secrets-manager'));
const {
  ElasticLoadBalancingV2Client,
  CreateTargetGroupCommand,
  CreateLoadBalancerCommand,
  CreateListenerCommand,
  RegisterTargetsCommand,
  DescribeTargetGroupsCommand,
  DescribeLoadBalancersCommand,
  DescribeListenersCommand,
  DescribeTargetHealthCommand,
} = require(path.join(AWS, 'client-elastic-load-balancing-v2'));
const { EC2Client, DescribeVpcsCommand, DescribeSubnetsCommand } = require(path.join(AWS, 'client-ec2'));

const ENDPOINT = process.env.FLOCI_ENDPOINT || 'http://127.0.0.1:4566';
const REGION = process.env.AWS_REGION || 'us-east-1';
const SECRET_ID = process.env.DB_SECRET_ARN || 'dev/notion-todo/backend-secrets';
const TG_NAME = 'notion-todo-backend-tg';
const ALB_NAME = 'notion-todo-alb';
const BACKEND_PORT = 4000;

const creds = { accessKeyId: 'test', secretAccessKey: 'test' };
const sm = new SecretsManagerClient({ region: REGION, endpoint: ENDPOINT, credentials: creds });
const elb = new ElasticLoadBalancingV2Client({
  region: REGION, endpoint: ENDPOINT, credentials: creds,
  requestHandler: { requestTimeout: 30000, throwOnRequestTimeout: true },
});
const ec2 = new EC2Client({ region: REGION, endpoint: ENDPOINT, credentials: creds });

function step(msg) { console.log(`\n▶ ${msg}`); }
function ok(msg) { console.log(`  ✓ ${msg}`); }

async function ensureSecret() {
  step(`Secret ${SECRET_ID}`);
  try {
    const r = await sm.send(new GetSecretValueCommand({ SecretId: SECRET_ID }));
    ok(`already present (keys: ${Object.keys(JSON.parse(r.SecretString)).join(', ')})`);
    return false;
  } catch (e) {
    if (e.name !== 'ResourceNotFoundException') throw e;
  }
  execFileSync(process.execPath, [path.join(__dirname, '..', 'backend', 'scripts', 'putDbSecret.cjs')], {
    stdio: 'inherit',
    env: { ...process.env, FLOCI_ENDPOINT: ENDPOINT, DB_SECRET_ARN: SECRET_ID },
  });
  ok('created');
  return true;
}

function backendIps() {
  const out = execFileSync('docker', [
    'inspect', 'infra-backend-1-1', 'infra-backend-2-1',
    '--format', '{{.Name}} {{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}',
  ], { encoding: 'utf8' });
  return out.trim().split('\n').map((l) => {
    const [name, ip] = l.trim().split(/\s+/);
    return { name, ip };
  }).filter((x) => x.ip);
}

async function firstVpcSubnets() {
  const v = await ec2.send(new DescribeVpcsCommand({}));
  const vpc = (v.Vpcs || [])[0];
  if (!vpc) throw new Error('No VPC in Floci; is the floci container healthy?');
  const s = await ec2.send(new DescribeSubnetsCommand({}));
  const subnets = (s.Subnets || []).filter((x) => x.VpcId === vpc.VpcId).map((x) => x.SubnetId);
  if (subnets.length < 2) throw new Error('Need >=2 subnets for an ALB');
  return { vpcId: vpc.VpcId, subnets };
}

async function ensureAlb() {
  step('ALB / target group / listener');
  const tgs = await elb.send(new DescribeTargetGroupsCommand({ Names: [TG_NAME] })).catch(() => ({ TargetGroups: [] }));
  let tgArn = (tgs.TargetGroups || [])[0]?.TargetGroupArn;

  const { vpcId, subnets } = await firstVpcSubnets();

  if (!tgArn) {
    const tg = await elb.send(new CreateTargetGroupCommand({
      Name: TG_NAME, Protocol: 'HTTP', Port: BACKEND_PORT, VpcId: vpcId,
      TargetType: 'instance',
      HealthCheckProtocol: 'HTTP', HealthCheckPort: String(BACKEND_PORT), HealthCheckPath: '/health',
      HealthyThresholdCount: 2, UnhealthyThresholdCount: 3,
      HealthCheckIntervalSeconds: 10, HealthCheckTimeoutSeconds: 5,
    }));
    tgArn = tg.TargetGroups[0].TargetGroupArn;
    ok(`target group created (${TG_NAME})`);
  } else {
    ok(`target group exists (${TG_NAME})`);
  }

  const albs = await elb.send(new DescribeLoadBalancersCommand({ Names: [ALB_NAME] })).catch(() => ({ LoadBalancers: [] }));
  let albArn = (albs.LoadBalancers || [])[0]?.LoadBalancerArn;

  if (!albArn) {
    const alb = await elb.send(new CreateLoadBalancerCommand({
      Name: ALB_NAME, Subnets: subnets, Scheme: 'internet-facing', Type: 'application',
    }));
    albArn = alb.LoadBalancers[0].LoadBalancerArn;
    ok(`load balancer created (${ALB_NAME})`);
  } else {
    ok(`load balancer exists (${ALB_NAME})`);
  }

  const listeners = await elb.send(new DescribeListenersCommand({ LoadBalancerArn: albArn }));
  if (!(listeners.Listeners || []).some((l) => l.Port === 80)) {
    await elb.send(new CreateListenerCommand({
      LoadBalancerArn: albArn, Protocol: 'HTTP', Port: 80,
      DefaultActions: [{ Type: 'forward', TargetGroupArn: tgArn }],
    }));
    ok('listener :80 -> target group created');
  } else {
    ok('listener :80 exists');
  }

  return tgArn;
}

async function registerTargets(tgArn) {
  step('Register backend targets');
  const targets = backendIps();
  if (targets.length === 0) throw new Error('No backend container IPs found; is the stack up?');
  await elb.send(new RegisterTargetsCommand({
    TargetGroupArn: tgArn,
    Targets: targets.map((t) => ({ Id: t.ip, Port: BACKEND_PORT })),
  }));
  ok(`registered: ${targets.map((t) => `${t.name}(${t.ip})`).join(', ')}`);

  await new Promise((r) => setTimeout(r, 2000));
  const h = await elb.send(new DescribeTargetHealthCommand({ TargetGroupArn: tgArn }));
  const states = (h.HealthDescriptions || []).map((d) => `${d.Target.Id}:${d.Target.Port}=${d.TargetHealth?.State || 'unknown'}`);
  console.log(`  health: ${states.join(' | ') || '(Floci reports no state; verify via HTTP)'}`);
}

(async () => {
  console.log(`Floci bootstrap @ ${ENDPOINT}`);
  const secretCreated = await ensureSecret();
  const tgArn = await ensureAlb();
  await registerTargets(tgArn);

  console.log('\nBootstrap complete.');
  if (secretCreated) {
    console.log('NOTE: secret was (re)created — restart the backends so they reload it:');
    console.log('      docker compose -f infra/docker-compose.yml restart backend-1 backend-2');
  }
  console.log('Verify the edge path:  curl -s -o /dev/null -w "%{http_code}\\n" http://127.0.0.1/health');
})().catch((e) => { console.error('\nBootstrap failed:', e.name, e.message); process.exit(1); });