const path = require('path');
const base = path.join(__dirname, '..', 'backend', 'node_modules', '@aws-sdk');
const { ElasticLoadBalancingV2Client, DescribeTargetGroupsCommand, DescribeTargetHealthCommand, DescribeLoadBalancersCommand, DescribeListenersCommand } = require(path.join(base, 'client-elastic-load-balancing-v2'));

const client = new ElasticLoadBalancingV2Client({
  region: 'us-east-1',
  endpoint: 'http://127.0.0.1:4566',
  credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
  requestHandler: { requestTimeout: 30000, throwOnRequestTimeout: true },
});

(async () => {
  const tgs = await client.send(new DescribeTargetGroupsCommand({ Names: ['notion-todo-backend-tg', 'notion-todo-frontend-tg'] }));
  for (const tg of tgs.TargetGroups ?? []) {
    const h = await client.send(new DescribeTargetHealthCommand({ TargetGroupArn: tg.TargetGroupArn }));
    console.log(tg.TargetGroupName, tg.TargetGroupArn, '->', (h.HealthDescriptions ?? []).map((d) => `${d.Target.Id}:${d.Target.Port} ${d.TargetHealth?.State}`).join(' | ') || 'no targets');
  }
  const albs = await client.send(new DescribeLoadBalancersCommand({}));
  for (const a of albs.LoadBalancers ?? []) {
    console.log('ALB', a.LoadBalancerName, a.State?.Code);
    const l = await client.send(new DescribeListenersCommand({ LoadBalancerArn: a.LoadBalancerArn }));
    for (const li of l.Listeners ?? []) console.log('  listener :', li.Port, '->', li.DefaultActions?.map((x) => x.TargetGroupArn?.split('/')[1]).join(','));
  }
  process.exit(0);
})().catch((e) => { console.error('ERR', e.name, e.message); process.exit(1); });
