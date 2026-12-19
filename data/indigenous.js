// Indigenous languages of Taiwan: writing-system framework only.
//
// IMPORTANT: there is deliberately NO lexicon data here. Word lists and
// readings for each language must come from a licensed source (e.g. 原住民族
// 語言研究發展基金會 / 族語辭典) and be reviewed by speakers of that language
// before anything is added. Do not hand-enter or guess vocabulary.
//
// `slug` is an internal identifier (not an ISO code claim). `lexicon` stays
// empty until a reviewed dataset is imported; `status` tracks that.

export const INDIGENOUS_LANGUAGES = [
  { slug: 'amis', name: '阿美語' },
  { slug: 'atayal', name: '泰雅語' },
  { slug: 'paiwan', name: '排灣語' },
  { slug: 'bunun', name: '布農語' },
  { slug: 'puyuma', name: '卑南語' },
  { slug: 'rukai', name: '魯凱語' },
  { slug: 'tsou', name: '鄒語' },
  { slug: 'saisiyat', name: '賽夏語' },
  { slug: 'tao', name: '雅美語（達悟語）' },
  { slug: 'thao', name: '邵語' },
  { slug: 'kavalan', name: '噶瑪蘭語' },
  { slug: 'truku', name: '太魯閣語' },
  { slug: 'sakizaya', name: '撒奇萊雅語' },
  { slug: 'seediq', name: '賽德克語' },
  { slug: 'hlaalua', name: '拉阿魯哇語' },
  { slug: 'kanakanavu', name: '卡那卡那富語' },
].map((l) => ({ ...l, script: 'latin', lexicon: [], status: 'no-data' }));

export const indigenousLanguage = (slug) =>
  INDIGENOUS_LANGUAGES.find((l) => l.slug === slug) || null;
