import assert from 'node:assert/strict';
import test from 'node:test';
import type { ArticleSummary } from '@psf/contracts';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { FeatureCard } from '../src/components/cards';
import { ArticleBlocks } from '../src/components/ArticleBlocks';
import { articleHref } from '../src/lib/site';
import { searchResult } from '../src/lib/search-result';

test('a feature image fills the card without competing positioning rules', () => {
  const item = {
    slug: 'example', title: 'Example', summary: 'Standfirst', format: 'Analysis',
    author: {name: 'PSF Desk'}, topic: {slug: 'defence', name: 'Defence'},
    publishedAt: '2026-11-01T00:00:00Z', readingMinutes: 2,
    image: {url: '/example.jpg', alt: 'Example', width: 1200, height: 630},
  } as ArticleSummary;
  const html = renderToStaticMarkup(createElement(FeatureCard, {a: item}));
  const cover = html.match(/class="([^"]*\binset-0\b[^"]*)"><img/);
  assert.ok(cover, 'the fill wrapper surrounds the responsive image');
  assert.match(cover[1], /\babsolute\b/);
  assert.doesNotMatch(cover[1], /\brelative\b/);
});

test('archived specification paragraphs retain their line breaks', () => {
  const specs = 'Length: 108.20 m\nBeam: 14.80 m\nDraught: 4.10 m';
  const html = renderToStaticMarkup(createElement(ArticleBlocks, {legacyHeadings: true, blocks: [
    {type: 'paragraph', text: specs, html: specs},
  ]}));
  assert.match(html, /archive-line-breaks/);
  assert.ok(html.includes(specs));
});

test('public links use a descriptive permalink for the numeric archive article', () => {
  assert.equal(articleHref('571'), '/articles/exclusive-report-on-pakistans-missile-arsenal-land-air-sea-both-conventional-nuclear');
  assert.equal(articleHref('another-article'), '/articles/another-article');
});

test('search previews display archive punctuation and ellipses as readable text', () => {
  const article = {
    slug: 'example', title: 'Pakistan&#39;s coverage', summary: 'Read the report [...]',
    author: {name: 'PSF Desk'}, topic: {name: 'Defence'}, provenance: {source: 'pakstrategic-archive'},
  } as ArticleSummary;
  const result = searchResult({kind: 'article', article});
  assert.equal(result.title, "Pakistan's coverage");
  assert.equal(result.summary, 'Read the report…');
});
