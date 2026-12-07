const path = require('path');
const base = path.join(__dirname, '..', 'backend', 'node_modules', '@aws-sdk');
const { SecretsManagerClient, ListSecretsCommand } = require(path.join(base, 'client-secrets-manager'));
const { ECRClient, DescribeRepositoriesCommand } = require(path.join(base, 'client-ecr'));
const { ECSClient, DescribeClustersCommand, DescribeServicesCommand } = require(path.join(base, 'client-ecs'));
const { ElasticLoadBalancingV2Client, DescribeLoadBalancersCommand, DescribeTargetGroupsCommand } = require(path.join(base, 'client-elastic-load-balancing-v2'));

const opts = {
  region: 'us-east-1',
  endpoint: 'http://127.0.0.1:4566',
  credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
  requestHandler: { requestTimeout: 15000, throwOnRequestTimeout: true },
};

(async () => {
  try {
    const s = await new SecretsManagerClient(opts).send(new ListSecretsCommand({}));
    console.log('secrets:', s.SecretList?.map((x) => x.Name).join(', ') || '(none)');
  } catch (e) { console.log('secrets ERR', e.message); }
  try {
    const r = await new ECRClient(opts).send(new DescribeRepositoriesCommand({}));
    console.log('ecr repos:', r.repositories?.map((x) => x.repositoryName).join(', ') || '(none)');
  } catch (e) { console.log('ecr ERR', e.message); }
  try {
    const c = await new ECSClient(opts).send(new DescribeClustersCommand({ clusters: ['notion-todo'] }));
    console.log('ecs cluster:', c.clusters?.[0]?.clusterName ?? '(none)');
    const sv = await new ECSClient(opts).send(new DescribeServicesCommand({ cluster: 'notion-todo', services: ['notion-todo-backend-svc'] }));
    console.log('ecs service:', sv.services?.[0]?.status ?? '(none)');
  } catch (e) { console.log('ecs ERR', e.name); }
  try {
    const l = await new ElasticLoadBalancingV2Client(opts).send(new DescribeLoadBalancersCommand({}));
    console.log('albs:', l.LoadBalancers?.map((x) => x.LoadBalancerName).join(', ') || '(none)');
    const t = await new ElasticLoadBalancingV2Client(opts).send(new DescribeTargetGroupsCommand({}));
    console.log('tgs:', t.TargetGroups?.map((x) => x.TargetGroupName).join(', ') || '(none)');
  } catch (e) { console.log('elb ERR', e.name); }
  process.exit(0);
})();
