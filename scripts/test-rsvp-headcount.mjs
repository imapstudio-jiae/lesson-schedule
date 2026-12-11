// 🎄 크리스마스 참석 인원(headcount) 단위 테스트
//   실행: npm test   (node scripts/test-rsvp-headcount.mjs)
//   Supabase 호출은 전부 가짜 fetch 로 바꿔 끼워서 네트워크를 타지 않는다.
import assert from 'node:assert/strict';
import {
  estimateRsvpHeadcount,
  listChristmasRsvp,
  updateChristmasRsvpHeadcount,
  RSVP_HEADCOUNT_MIN,
  RSVP_HEADCOUNT_MAX
} from '../src/supabase.js';

let pass = 0;
const failures = [];

function test(name, fn) {
  try {
    fn();
    pass += 1;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    failures.push({ name, message: err.message });
    console.log(`  ✗ ${name}\n    ${err.message}`);
  }
}

async function testAsync(name, fn) {
  try {
    await fn();
    pass += 1;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    failures.push({ name, message: err.message });
    console.log(`  ✗ ${name}\n    ${err.message}`);
  }
}

// ── 1. 이름으로 인원 추정 ─────────────────────────────────────
console.log('\n[estimateRsvpHeadcount] 이름으로 추정');
const nameCases = [
  // 기본값
  ['최성현', 1],
  ['정유나', 1],
  ['', 1],
  ['   ', 1],
  ['가족 이름 없음', 1],
  // 구분자로 이어진 여러 명
  ['윤솔ㆍ윤율', 2],
  ['윤솔ᆞ윤율', 2], // 공지 페이지 key 에 쓰인 다른 가운뎃점
  ['윤솔 · 윤율', 2],
  ['박시연과 박시연엄마', 2],
  ['김지애와 이지성', 2],
  ['엄마랑 아들', 2],
  ['김하나, 이둘, 박셋', 3],
  ['김하나,이둘', 2],
  ['한수연/박채린', 2],
  ['김지애+이지성', 2],
  ['A & B', 2],
  ['이지성 및 김지애', 2],
  ['김지애\n이지성', 2],
  // 외 N명 / 외 N인
  ['김철수 외 2명', 3],
  ['김철수외2명', 3],
  ['김철수 외 1인', 2],
  // 이름 옆 단독 N명 / N인
  ['김철수 2명', 2],
  ['박영희(3명)', 3],
  ['가족 4명', 4],
  ['5명', 5],
  // 상한선
  ['단체 40명', RSVP_HEADCOUNT_MAX]
];
for (const [input, expected] of nameCases) {
  test(`${JSON.stringify(input)} → ${expected}`, () => {
    assert.equal(estimateRsvpHeadcount(input), expected);
  });
}
test('이름이 문자열이 아니어도 1', () => {
  assert.equal(estimateRsvpHeadcount(null), RSVP_HEADCOUNT_MIN);
  assert.equal(estimateRsvpHeadcount(undefined), RSVP_HEADCOUNT_MIN);
  assert.equal(estimateRsvpHeadcount(7), RSVP_HEADCOUNT_MIN);
});

// ── 2. listChristmasRsvp — 저장된 headcount 우선 ──────────────
console.log('\n[listChristmasRsvp] 저장된 headcount 우선 + rawData 보존');
const rsvpRows = [
  {
    key: 'rsvp.christmas2026.v1.윤솔ᆞ윤율',
    data: { name: '윤솔ㆍ윤율', attending: true, t: '2026-12-07T13:48:22.306Z', src: 'notice' },
    updated_at: '2026-12-07T13:48:23.554907+00:00'
  },
  {
    key: 'rsvp.christmas2026.v1.박시연과_박시연엄마',
    data: {
      name: '박시연과 박시연엄마',
      attending: true,
      t: '2026-12-10T04:13:58.655Z',
      src: 'notice',
      headcount: 3
    },
    updated_at: '2026-12-10T04:13:59.831256+00:00'
  },
  {
    key: 'rsvp.christmas2026.v1.정유나',
    data: { name: '정유나', attending: false, t: '2026-12-09T08:05:47.075Z', src: 'notice' },
    updated_at: '2026-12-09T08:05:48.581314+00:00'
  },
  { key: 'rsvp.christmas2026.v1.이름없음', data: { attending: true }, updated_at: '2026-12-09T08:05:48+00:00' }
];

let lastGetUrl = '';
globalThis.fetch = async (url) => {
  lastGetUrl = String(url);
  return { ok: true, json: async () => rsvpRows, text: async () => '' };
};

const list = await listChristmasRsvp();

await testAsync('저장된 headcount(3)가 이름 추정(2)보다 우선', async () => {
  const row = list.find((r) => r.name === '박시연과 박시연엄마');
  assert.equal(row.headcount, 3);
});
await testAsync('저장값 없는 줄은 이름에서 추정 (윤솔ㆍ윤율 → 2)', async () => {
  assert.equal(list.find((r) => r.name === '윤솔ㆍ윤율').headcount, 2);
});
await testAsync('한 명짜리 응답은 1', async () => {
  assert.equal(list.find((r) => r.name === '정유나').headcount, 1);
});
await testAsync('rawData 가 그대로 실려 온다', async () => {
  const row = list.find((r) => r.name === '윤솔ㆍ윤율');
  assert.deepEqual(row.rawData, rsvpRows[0].data);
});
await testAsync('이름 없는 응답은 목록에서 빠진다', async () => {
  assert.ok(!list.some((r) => !r.name));
  assert.equal(list.length, 3);
});
await testAsync('rsvp 접두사로만 조회한다', async () => {
  assert.ok(lastGetUrl.includes('rsvp.christmas2026.v1.'));
});

// ── 3. updateChristmasRsvpHeadcount — headcount 만 병합 ───────
console.log('\n[updateChristmasRsvpHeadcount] data 유지 + headcount 만 변경');
const sent = [];
globalThis.fetch = async (url, options) => {
  sent.push({ url: String(url), method: options.method, headers: options.headers, body: JSON.parse(options.body) });
  return { ok: true, json: async () => [], text: async () => '' };
};

const target = {
  key: 'rsvp.christmas2026.v1.박시연',
  name: '박시연',
  attending: true,
  headcount: 1,
  rawData: { name: '박시연', attending: true, t: '2026-12-08T09:43:25.959Z', src: 'notice' }
};

await testAsync('저장 요청이 성공하면 true', async () => {
  assert.equal(await updateChristmasRsvpHeadcount(target, 2), true);
});
await testAsync('key·data 모양이 맞고 name·attending·t·src 가 남는다', async () => {
  const body = sent.at(-1).body;
  assert.equal(body.key, target.key);
  assert.equal(body.data.headcount, 2);
  assert.equal(body.data.name, '박시연');
  assert.equal(body.data.attending, true);
  assert.equal(body.data.t, '2026-12-08T09:43:25.959Z');
  assert.equal(body.data.src, 'notice');
  assert.equal(sent.at(-1).method, 'POST');
  assert.equal(sent.at(-1).headers.Prefer, 'resolution=merge-duplicates');
});
await testAsync('0 이하는 1로, 20 초과는 20으로 저장', async () => {
  await updateChristmasRsvpHeadcount(target, 0);
  assert.equal(sent.at(-1).body.data.headcount, RSVP_HEADCOUNT_MIN);
  await updateChristmasRsvpHeadcount(target, 25);
  assert.equal(sent.at(-1).body.data.headcount, RSVP_HEADCOUNT_MAX);
  await updateChristmasRsvpHeadcount(target, '3');
  assert.equal(sent.at(-1).body.data.headcount, 3);
  await updateChristmasRsvpHeadcount(target, 2.7);
  assert.equal(sent.at(-1).body.data.headcount, 2);
});
await testAsync('rawData 없는 줄도 이름은 살려서 저장', async () => {
  await updateChristmasRsvpHeadcount({ key: 'rsvp.christmas2026.v1.새사람', name: '새사람' }, 2);
  const body = sent.at(-1).body;
  assert.equal(body.data.name, '새사람');
  assert.equal(body.data.headcount, 2);
});
await testAsync('저장 실패(HTTP 500)는 false', async () => {
  globalThis.fetch = async () => ({ ok: false, status: 500, text: async () => 'boom', json: async () => ({}) });
  assert.equal(await updateChristmasRsvpHeadcount(target, 2), false);
});

// ── 결과 ─────────────────────────────────────────────────────
console.log(`\n결과: ${pass}개 통과, ${failures.length}개 실패`);
if (failures.length) {
  console.log('실패 목록:');
  for (const f of failures) console.log(` - ${f.name}: ${f.message}`);
  process.exit(1);
}
