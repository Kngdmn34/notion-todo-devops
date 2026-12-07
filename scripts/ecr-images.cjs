const { ECRClient, DescribeImagesCommand, ListImagesCommand } =
  require(require('path').join(__dirname, '..', 'backend', 'node_modules', '@aws-sdk', 'client-ecr'));

const c = new ECRClient({
  region: 'us-east-1',
  endpoint: 'http://127.0.0.1:4566',
  credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
  requestHandler: { requestTimeout: 20000, throwOnRequestTimeout: true },
});

(async () => {
  const l = await c.send(new ListImagesCommand({ repositoryName: 'notion-todo/backend' }));
  console.log('imageIds:', JSON.stringify(l.imageIds));
  const d = await c.send(new DescribeImagesCommand({ repositoryName: 'notion-todo/backend', imageIds: l.imageIds }));
  for (const img of d.imageDetails ?? []) {
    console.log('tags:', img.imageTags?.join(','), 'size:', img.imageSizeInBytes, 'pushed:', img.imagePushedAt?.toISOString());
  }
  process.exit(0);
})().catch((e) => { console.error('ERR', e.name, e.message); process.exit(1); });
