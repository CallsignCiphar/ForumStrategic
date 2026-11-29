import assert from 'node:assert/strict';
/** The Mac's port5433 belongs to another project; only GitHub's disposable service may use it. */
export function assertIsolatedPlatformTarget(value: string | undefined) {
  assert.ok(value, 'An explicit isolated database URL is required');
  const url = new URL(value);
  assert.equal(url.hostname, '127.0.0.1');
  assert.equal(url.pathname, '/psf_platform_v1');
  if (process.env.GITHUB_ACTIONS === 'true') assert.equal(url.port, '5433');
  else {
    assert.equal(url.port, '15433', 'Only the owned November loopback QA database is allowed locally');
    const media=process.env.MEDIA_DIR||'';
    assert.ok(media.startsWith('/private/tmp/psf-november-integration-20261103/')||/^(?:\/private)?\/tmp\/psf-portal-qa\.[A-Za-z0-9]+\/media$/.test(media));
    assert.equal(new URL(process.env.SMTP_URL!).port, '11025');
    assert.ok(!process.env.RESEND_API_KEY);
  }
  const owner = new URL(process.env.DATABASE_OWNER_URL!);
  assert.equal(owner.host, url.host); assert.equal(owner.pathname, url.pathname);
  return url;
}
