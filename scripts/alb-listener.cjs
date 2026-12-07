const {
  ElasticLoadBalancingV2Client,
  CreateListenerCommand,
  DescribeTargetGroupsCommand,
  DescribeLoadBalancersCommand,
} = require(require('path').join(__dirname, '..', 'backend', 'node_modules', '@aws-sdk', 'client-elastic-load-balancing-v2'));

const ALB_ARN = 'arn:aws:elasticloadbalancing:us-east-1:000000000000:loadbalancer/app/notion-todo-alb/1058f6e4f1d3489d';
const TG_NAME = 'notion-todo-backend-tg';

const client = new ElasticLoadBalancingV2Client({
  region: 'us-east-1',
  endpoint: 'http://127.0.0.1:4566',
  credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
  requestHandler: { requestTimeout: 30000, throwOnRequestTimeout: true },
});

(async () => {
  const tg = await client.send(new DescribeTargetGroupsCommand({ Names: [TG_NAME] }));
  const tgArn = tg.TargetGroups[0].TargetGroupArn;
  console.log('tgArn:', tgArn);
  try {
    const l = await client.send(
      new CreateListenerCommand({
        LoadBalancerArn: ALB_ARN,
        Protocol: 'HTTP',
        Port: 80,
        DefaultActions: [{ Type: 'forward', TargetGroupArn: tgArn }],
      }),
    );
    console.log('listener:', l.Listeners?.[0]?.ListenerArn);
  } catch (e) {
    if (e.name === 'DuplicateListenerException') console.log('listener already exists');
    else console.error('listener ERR', e.name, e.message);
  }
  const d = await client.send(new DescribeLoadBalancersCommand({ LoadBalancerArns: [ALB_ARN] }));
  console.log('DNS:', d.LoadBalancers[0].DNSName, 'state:', d.LoadBalancers[0].State?.Code);
  process.exit(0);
})().catch((e) => { console.error('ERR', e.name, e.message); process.exit(1); });
