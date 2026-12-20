import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { parseTsv, parseFreq } from '../src/dictdata.js';
import { candidates } from '../src/engine.js';
export const MANDARIN_SEED_PROMPTS = [
  ['shi4','今天是星期一，我要準時上班。','shi-family','是'],['yi4','這個主意很有意思，值得討論。','yi-family','意'],
  ['li3','請把行李放在門口旁邊。','li-family','李'],['ma3','週末我們要去騎馬。','ma-family','馬'],
  ['ma1','媽媽今天會晚一點回家。','ma-family','媽'],['ma4','請不要在公共場合罵人。','ma-family','罵'],
  ['hua1','春天公園裡的花開了。','hua-family','花'],['hua4','美術課要畫一幅風景畫。','hua-family','畫'],
  ['xing2','這條路可以通行大型車輛。','xing-family','行'],['xing4','請填寫姓名、性別與出生日期。','xing-family','性'],
  ['zhong1','我們在市中心集合。','zhong-family','中'],['zhong4','這個箱子很重，請兩個人搬。','zhong-family','重'],
  ['chang2','他平常習慣走路上班。','chang-family','常'],['chang4','她喜歡在家唱歌。','chang-family','唱'],
  ['fa1','公司今天會發公告。','fa-family','發'],['fa3','請遵守交通法規。','fa-family','法'],
  ['dian4','手機快沒電了，請幫我充電。','dian-family','電'],['dian3','請在表格上打勾，不要漏掉重點。','dian-family','點'],
  ['shang4','我每天早上搭車上班。','shang-family','上'],['shang1','這家商店今天提早打烊。','shang-family','商'],
  ['taiwan','我們下個月要到臺灣東部旅行。','taiwan-place','臺灣'],['zhongguo','這篇文章介紹中國歷史。','china-place','中國'],
  ['beijingren','我朋友是北京人，從小在當地長大。','beijing-place','北京人'],['xuexiao','孩子每天早上走路去學校。','school-word','學校']
];
function summarizeGeneration(cases) {
  const result = {};
  for (const split of ['all','train','dev','test']) {
    const rows = split === 'all' ? cases : cases.filter(item => item.split === split);
    const present = rows.filter(item => item.targetMatchStatus === 'present');
    const judgmentCounts = Object.fromEntries(['unreviewed','target-present','target-absent','ambiguous','context-insufficient'].map(status => [status, rows.filter(item => item.targetJudgmentStatus === status).length]));
    const metrics = { prompts: rows.length, targetPresent: present.length, targetMissing: rows.length-present.length,
      targetPresenceRate: rows.length ? present.length/rows.length : null, judgmentCounts, recallAtK: {} };
    for (const k of [1,5,12]) metrics.recallAtK[k] = rows.length
      ? rows.filter(item => item.candidates.slice(0,k).some(c => c.text === item.targetText)).length/rows.length : null;
    result[split] = metrics;
  }
  return result;
}
export function buildMandarinSeedPreview(dict, prompts = MANDARIN_SEED_PROMPTS) {
  const cases=[], skipped=[];
  const groups=[...new Set(prompts.map(([, , group])=>group))].sort();
  const splitByGroup=new Map(groups.map((group,index)=>[group,index%5===0?'test':index%5===1?'dev':'train']));
  prompts.forEach(([input,context,group,expected],index)=>{
    const hits=candidates(input,{cmn:dict},['cmn'],12).filter((item,i,all)=>all.findIndex(other=>other.text===item.text)===i);
    const targetPresent=hits.some(item=>item.text===expected);
    if(hits.length<2||!targetPresent) skipped.push({input,reason:hits.length<2?'fewer-than-two-runtime-candidates':'expected-context-candidate-missing',expected,count:hits.length});
    const candidateRows=hits.map(hit=>({id:'cand-'+createHash('sha256').update(hit.text).digest('hex').slice(0,12),text:hit.text}));
    const order=candidateRows.map(item=>item.id);
    cases.push({id:'cmn-seed-'+String(index+1).padStart(3,'0'),input,context,targetText:expected,
      targetMatchStatus:targetPresent?'present':'absent',targetJudgmentStatus:'unreviewed',candidates:candidateRows,baselineOrder:order,candidateOrder:order,
      split:splitByGroup.get(group),leakageGroup:group,annotationStatus:'draft',annotations:[],review:{}});
  });
  if(prompts.length>=20&&cases.length<20) throw new Error(`Only ${cases.length}/20 prompts were represented in the generation preview.`);
  return {schemaVersion:1,datasetId:'cmn-tw-reviewed-goldset-v1-seed-preview',language:'cmn',dialect:'zh-TW',profileId:'cmn-TW-reviewed-v1',
    purpose:'Unreviewed project-authored prompt/context seed preview. Generation diagnostics only; not a gold set and not eligible for human ranking metrics.',
    provenance:{kind:'project-authored',licenseStatus:'not-applicable',textRightsStatus:'not-applicable',
      attribution:'Prompts and contexts are project-authored. Candidate headwords are reproduced verbatim from 教育部《重編國語辭典修訂本》 (CC BY-ND 3.0 Taiwan); attribution: 教育部. Candidate text is not modified.'},
    cases,generation:{candidateSource:'bundled data/cmn.tsv via src/engine.js candidates()',promptCount:prompts.length,
      representedPromptCount:cases.length,candidateListCount:cases.filter(item=>item.candidates.length>0).length,
      targetPresentCount:cases.filter(item=>item.targetMatchStatus==='present').length,
      targetMissingCount:cases.filter(item=>item.targetMatchStatus==='absent').length,metrics:summarizeGeneration(cases),skipped}};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const dict=parseTsv(readFileSync(new URL('../data/cmn.tsv',import.meta.url),'utf8'),'cmn');
  dict.applyFreq(parseFreq(readFileSync(new URL('../data/freq.tsv',import.meta.url),'utf8')));
  const result=buildMandarinSeedPreview(dict),output=process.argv[2]||'/tmp/mandarin-seed-preview.json';
  writeFileSync(output,JSON.stringify(result,null,2)+'\n');
  console.log(`Wrote ${result.cases.length} prompt records; target present ${result.generation.targetPresentCount}, missing ${result.generation.targetMissingCount}.`);
}
