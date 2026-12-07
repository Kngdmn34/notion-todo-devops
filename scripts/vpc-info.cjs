const { EC2Client, DescribeVpcsCommand, DescribeSubnetsCommand, CreateDefaultVpcCommand, CreateDefaultSubnetCommand } =
  require(require('path').join(__dirname, '..', 'backend', 'node_modules', '@aws-sdk', 'client-ec2'));

const client = new EC2Client({
  region: 'us-east-1',
  endpoint: 'http://127.0.0.1:4566',
  credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
  requestHandler: { requestTimeout: 30000, throwOnRequestTimeout: true },
});

(async () => {
  let vpcs = (await client.send(new DescribeVpcsCommand({}))).Vpcs ?? [];
  if (!vpcs.length) {
    const c = await client.send(new CreateDefaultVpcCommand({}));
    vpcs = [c.Vpc];
    console.log('created default VPC');
  }
  const vpc = vpcs[0];
  console.log('VPC:', vpc.VpcId, vpc.IsDefault ? '(default)' : '');

  let subnets = (await client.send(new DescribeSubnetsCommand({ Filters: [{ Name: 'vpc-id', Values: [vpc.VpcId] }] }))).Subnets ?? [];
  if (subnets.length < 2) {
    for (let i = subnets.length; i < 2; i++) {
      const s = await client.send(new CreateDefaultSubnetCommand({}));
      console.log('created subnet:', s.Subnet?.SubnetId);
    }
    subnets = (await client.send(new DescribeSubnetsCommand({ Filters: [{ Name: 'vpc-id', Values: [vpc.VpcId] }] }))).Subnets ?? [];
  }
  console.log('subnets:', subnets.map((s) => `${s.SubnetId}(${s.AvailabilityZone})`).join(' '));
  process.exit(0);
})().catch((e) => { console.error('ERR', e.name, e.message); process.exit(1); });
