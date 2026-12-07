const {
  ElasticLoadBalancingV2Client,
  CreateTargetGroupCommand,
  CreateLoadBalancerCommand,
  CreateListenerCommand,
  DescribeLoadBalancersCommand,
} = require(require('path').join(__dirname, '..', 'backend', 'node_modules', '@aws-sdk', 'client-elastic-load-balancing-v2'));

const client = new ElasticLoadBalancingV2Client({
  region: 'us-east-1',
  endpoint: 'http://127.0.0.1:4566',
  credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
  requestHandler: { requestTimeout: 30000, throwOnRequestTimeout: true },
});

(async () => {
  let tg;
  try {
    tg = await client.send(
      new CreateTargetGroupCommand({
        Name: 'notion-todo-backend-tg',
        Protocol: 'HTTP',
        Port: 4000,
        VpcId: 'vpc-fb39587624bc3ffaa',
        TargetType: 'instance',
        HealthCheckProtocol: 'HTTP',
        HealthCheckPort: '4000',
        HealthCheckPath: '/health',
        HealthyThresholdCount: 2,
        UnhealthyThresholdCount: 3,
        HealthCheckIntervalSeconds: 10,
        HealthCheckTimeoutSeconds: 5,
      }),
    );
    console.log('targetGroup:', tg.TargetGroups?.[0]?.TargetGroupArn);
  } catch (e) {
    console.error('tg ERR', e.name, e.message);
  }

  let alb;
  try {
    alb = await client.send(
      new CreateLoadBalancerCommand({
        Name: 'notion-todo-alb',
        Subnets: ['subnet-247a7269ece63bb99', 'subnet-07638770525336acb'],
        Scheme: 'internet-facing',
        Type: 'application',
      }),
    );
    console.log('loadBalancer:', alb.LoadBalancers?.[0]?.LoadBalancerArn, alb.LoadBalancers?.[0]?.DNSName, alb.LoadBalancers?.[0]?.State);
  } catch (e) {
    console.error('alb ERR', e.name, e.message);
  }

  if (tg && alb) {
    try {
      const l = await client.send(
        new CreateListenerCommand({
          LoadBalancerArn: alb.LoadBalancers[0].LoadBalancerArn,
          Protocol: 'HTTP',
          Port: 80,
          DefaultActions: [{ Type: 'forward', TargetGroupArn: tg.TargetGroups[0].TargetGroupArn }],
        }),
      );
      console.log('listener:', l.Listeners?.[0]?.ListenerArn);
    } catch (e) {
      console.error('listener ERR', e.name, e.message);
    }
    const d = await client.send(new DescribeLoadBalancersCommand({ LoadBalancerArns: [alb.LoadBalancers[0].LoadBalancerArn] }));
    console.log('DNS:', d.LoadBalancers?.[0]?.DNSName, 'state:', d.LoadBalancers?.[0]?.State?.Code);
  }
  process.exit(0);
})().catch((e) => { console.error('ERR', e.name, e.message); process.exit(1); });
