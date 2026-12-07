const {
  ElasticLoadBalancingV2Client,
  DescribeTargetHealthCommand,
  RegisterTargetsCommand,
} = require(require('path').join(__dirname, '..', 'backend', 'node_modules', '@aws-sdk', 'client-elastic-load-balancing-v2'));

const TG_ARN = 'arn:aws:elasticloadbalancing:us-east-1:000000000000:targetgroup/notion-todo-backend-tg/80c6e4a2021a47e6';

const client = new ElasticLoadBalancingV2Client({
  region: 'us-east-1',
  endpoint: 'http://127.0.0.1:4566',
  credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
  requestHandler: { requestTimeout: 30000, throwOnRequestTimeout: true },
});

(async () => {
  const h = await client.send(new DescribeTargetHealthCommand({ TargetGroupArn: TG_ARN }));
  console.log('raw:', JSON.stringify(h, null, 1)?.slice(0, 2000));
  process.exit(0);
})().catch((e) => { console.error('ERR', e.name, e.message); process.exit(1); });
