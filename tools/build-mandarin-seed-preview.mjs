import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { parseTsv, parseFreq } from '../src/dictdata.js';
import { candidates } from '../src/engine.js';

export const MANDARIN_SEED_PROMPTS = [
  ['shi4', '今天是星期一，我要準時上班。', 'shi-family'],
  ['yi4', '這個主意很有意思，值得討論。', 'yi-family'],
  ['li3', '請把行李放在門口旁邊。', 'li-family'],
  ['ma3', '週末我們要去騎馬。', 'ma-family'],
  ['ma1', '媽媽今天會晚一點回家。', 'ma-family'],
  ['ma4', '請不要在公共場合罵人。', 'ma-family'],
  ['hua1', '春天公園裡的花開了。', 'hua-family'],
  ['hua4', '美術課要畫一幅風景畫。', 'hua-family'],
  ['xing2', '這條路可以通行大型車輛。', 'xing-family'],
  ['xing4', '請填寫姓名、性別與出生日期。', 'xing-family'],
  ['zhong1', '我們在市中心集合。', 'zhong-family'],
  ['zhong4', '這個箱子很重，請兩個人搬。', 'zhong-family'],
  ['chang2', '他平常習慣走路上班。', 'chang-family'],
  ['chang4', '她喜歡在家唱歌。', 'chang-family'],
  ['fa1', '公司今天會發公告。', 'fa-family'],
  ['fa3', '請遵守交通法規。', 'fa-family'],
  ['dian4', '手機快沒電了，請幫我充電。', 'dian-family'],
  ['dian3', '請在表格上打勾，不要漏掉重點。', 'dian-family'],
  ['shang4', '我每天早上搭車上班。', 'shang-family'],
  ['shang1', '這家商店今天提早打烊。', 'shang-family'],
  ['taiwan', '我們下個月要到臺灣東部旅行。', 'taiwan-place'],
  ['zhongguo', '這篇文章介紹中國歷史。', 'china-place'],
  ['beijing', '她第一次到北京出差。', 'beijing-place'],
  ['xuexiao', '孩子每天早上走路去學校。', 'school-word']
];

export function buildMandarinSeedPreview(dict, prompts = MANDARIN_SEED_PROMPTS) {
  const cases = [];
  const skipped = [];
  prompts.forEach(([input, context, group], index) => {
    const hits = candidates(input, { cmn: dict }, ['cmn'], 12)
      .filter((item, i, all) => all.findIndex(other => other.text === item.text) === i);
    if (hits.length < 2) {
      skipped.push({ input, reason: 'fewer-than-two-runtime-candidates', count: hits.length });
      return;
    }
    const candidateRows = hits.map((hit, i) => ({
      id: 'cand-' + createHash('sha256').update(hit.text).digest('hex').slice(0, 12),
      text: hit.text
    }));
    const order = candidateRows.map(item => item.id);
    cases.push({
      id: 'cmn-seed-' + String(index + 1).padStart(3, '0'),
      input,
      context,
      candidates: candidateRows,
      baselineOrder: order,
      candidateOrder: order,
      split: index % 5 === 0 ? 'test' : index % 5 === 1 ? 'dev' : 'train',
      leakageGroup: group,
      annotationStatus: 'draft',
      annotations: [],
      review: {}
    });
  });
  if (cases.length < 20) {
    throw new Error(`Only ${cases.length}/20 prompts produced at least two real runtime candidates; skipped: ${JSON.stringify(skipped)}`);
  }
  return {
    schemaVersion: 1,
    datasetId: 'cmn-tw-reviewed-goldset-v1-seed-preview',
    language: 'cmn',
    dialect: 'zh-TW',
    profileId: 'cmn-TW-reviewed-v1',
    purpose: 'Unreviewed project-authored prompt/context seed preview. Not a gold set and not eligible for metrics.',
    provenance: {
      kind: 'project-authored',
      licenseStatus: 'not-applicable',
      textRightsStatus: 'not-applicable',
      attribution: 'Prompts and contexts are project-authored. Candidate headwords are reproduced verbatim from 教育部《重編國語辭典修訂本》 (CC BY-ND 3.0 Taiwan); attribution: 教育部. Candidate text is not modified.'
    },
    cases,
    generation: {
      candidateSource: 'bundled data/cmn.tsv via src/engine.js candidates()',
      promptCount: prompts.length,
      generatedCaseCount: cases.length,
      skipped
    }
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dict = parseTsv(readFileSync(new URL('../data/cmn.tsv', import.meta.url), 'utf8'), 'cmn');
  dict.applyFreq(parseFreq(readFileSync(new URL('../data/freq.tsv', import.meta.url), 'utf8')));
  const result = buildMandarinSeedPreview(dict);
  const output = process.argv[2] || '/tmp/mandarin-seed-preview.json';
  writeFileSync(output, JSON.stringify(result, null, 2) + '\n');
  console.log(`Wrote ${result.cases.length} unreviewed cases to ${output}; skipped ${result.generation.skipped.length} prompts.`);
}
