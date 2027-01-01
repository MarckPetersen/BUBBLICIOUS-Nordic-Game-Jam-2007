import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createInput } from '../src/input.js';
import { bubbleLetters } from '../src/lettering.js';
import { loadBest, loadMuted, saveBest, saveMuted } from '../src/storage.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('#1 AC1: every local file is relative and exists', () => {
  const links = [...html.matchAll(/(?:src|href)="(?!data:|https:)([^"]+)"/g)].map((m) => m[1]);
  assert.ok(links.length >= 2);
  for (const link of links) {
    assert.ok(!link.startsWith('/'), link);
    assert.ok(existsSync(new URL(`../${link}`, import.meta.url)), link);
  }
});

test('#2: arrows and A, D, W work, also at the same time', () => {
  const input = createInput();
  input.press('ArrowLeft');
  input.press('KeyW');
  assert.deepEqual(input.read(), { left: true, right: false, boost: true });
  input.release('ArrowLeft');
  input.press('KeyD');
  assert.deepEqual(input.read(), { left: false, right: true, boost: true });
  input.clear();
  assert.deepEqual(input.read(), { left: false, right: false, boost: false });
});

test('#8 AC2: two fingers work together, and each can slide or lift on its own', () => {
  const input = createInput();
  input.touch(1, 'left');
  input.touch(2, 'boost');
  assert.deepEqual(input.read(), { left: true, right: false, boost: true });
  input.touch(1, 'right');
  assert.deepEqual(input.read(), { left: false, right: true, boost: true });
  input.touch(2, null);
  assert.deepEqual(input.read(), { left: false, right: true, boost: false });
});

test('#9 AC5: the sound choice is remembered, and blocked storage does no harm', () => {
  const data = {};
  const store = { getItem: (k) => data[k] ?? null, setItem: (k, v) => (data[k] = v) };
  assert.equal(loadMuted(store), false);
  saveMuted(true, store);
  assert.equal(loadMuted(store), true);
  saveMuted(false, store);
  assert.equal(loadMuted(store), false);
  saveMuted(true, null);
  assert.equal(loadMuted(null), false);
});

test('#10 AC3 and AC4: the preview tags and the image are right', () => {
  const site = 'https://marckpetersen.github.io/BUBBLICIOUS-Nordic-Game-Jam-2007/';
  const tag = (name) => html.match(new RegExp(`property="og:${name}" content="([^"]+)"`))?.[1];
  assert.ok(tag('title') && tag('description'));
  assert.equal(tag('url'), site);
  assert.ok(tag('image').startsWith(site));
  const png = readFileSync(new URL(`../${tag('image').slice(site.length)}`, import.meta.url));
  assert.equal(png.toString('latin1', 1, 4), 'PNG');
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 627]);
});

test('#10 AC1: the README has every agreed part', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  for (const part of ['https://marckpetersen.github.io/BUBBLICIOUS-Nordic-Game-Jam-2007/', '## Controls', '## Credits', '## How to run locally', 'recreation']) {
    assert.ok(readme.includes(part), part);
  }
  const plain = readme.replace(/^> ?/gm, '').replace(/\s+/g, ' ');
  assert.ok(plain.includes('BUBBLICIOUS was originally created at Nordic Game Jam 2007, IT University of Copenhagen, 2-4 February 2007, by: Michael Frost, Gorm Lai, Brajesh Lal, Marck Øberg Petersen, Allan Schiøtz and Kasper Skovgaard Kristensen.'));
  assert.ok(plain.includes('This is an unofficial recreation made in 2027 by Marck Øberg Petersen with AI-assisted tooling. The look is inspired by screenshots of the original Game Maker version. All code and artwork here is new.'));
});

test('every word on the screens can be drawn with the bubble letters', () => {
  for (const [, word] of html.matchAll(/data-letters="([^"]+)"/g)) assert.match(bubbleLetters(word), /^<svg/);
});

test('#7 AC9: the credits are word for word', () => {
  const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  assert.ok(text.includes('BUBBLICIOUS was originally created at Nordic Game Jam 2007, IT University of Copenhagen, 2-4 February 2007, by: Michael Frost, Gorm Lai, Brajesh Lal, Marck Øberg Petersen, Allan Schiøtz and Kasper Skovgaard Kristensen.'));
  assert.ok(text.includes('This is an unofficial recreation made in 2027 by Marck Øberg Petersen with AI-assisted tooling. The look is inspired by screenshots of the original Game Maker version. All code and artwork here is new.'));
});

test('#12: the start screen and the story name the whole team, and links open in a new tab', () => {
  const start = html.slice(html.indexOf('id="screen-start"'), html.indexOf('id="screen-story"'));
  const story = html.slice(html.indexOf('id="screen-story"'), html.indexOf('id="screen-paused"'));
  for (const name of ['Michael Frost', 'Gorm Lai', 'Brajesh Lal', 'Marck Øberg Petersen', 'Allan Schiøtz', 'Kasper Skovgaard Kristensen']) {
    assert.ok(start.includes(name) && story.includes(name), name);
  }
  const links = story.match(/<a [^>]+>/g);
  assert.equal(links.length, 2);
  for (const link of links) assert.match(link, /target="_blank" rel="noopener"/);
});

test('#13: the story names the original tool and platform', () => {
  const story = html.slice(html.indexOf('id="screen-story"'), html.indexOf('id="screen-paused"'));
  for (const fact of ['Game Maker', 'Windows', 'none of the original files']) assert.ok(story.includes(fact), fact);
});

test('#17: the team photo has a description and a caption', () => {
  assert.match(html, /<img src="assets\/team-2007\.jpg"[^>]* alt="[^"]+"/);
  assert.ok(html.includes("<figcaption>Team photo from the game's 2007 page</figcaption>"));
});

test('#7 AC7: the best score is kept, and blocked storage does no harm', () => {
  const data = {};
  const store = { getItem: (k) => data[k] ?? null, setItem: (k, v) => (data[k] = v) };
  assert.equal(loadBest(store), 0);
  assert.equal(saveBest(100, store), true);
  assert.equal(saveBest(90, store), false);
  assert.equal(loadBest(store), 100);

  const blocked = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  assert.equal(saveBest(200, blocked), true);
  assert.equal(loadBest(blocked), 200);
});
