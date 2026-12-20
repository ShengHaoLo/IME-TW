// Pure dictionary index and lookup primitives. No DOM, network or language-specific parsing.
export class Dictionary {
  constructor(entries) {
    this.index = new Map();
    this.entries = entries;
    this.textList = null;
    this.textSet = null;
    entries.forEach((e, i) => { e.o = i; });
    for (const e of entries) {
      for (const k of e.keys) {
        if (!this.index.has(k)) this.index.set(k, []);
        this.index.get(k).push(e);
      }
    }
    this.sortedKeys = [...this.index.keys()].sort();
    this.maxKey = Math.min(32, this.sortedKeys.reduce((m, k) => Math.max(m, k.length), 0));
  }

  // `freq` maps headword -> corpus count; homophones then come out most frequent first.
  applyFreq(freq) {
    for (const e of this.entries) {
      const f = freq.get(e.text);
      if (f !== undefined) e.f = f;
    }
    for (const list of this.index.values()) list.sort((a, b) => (b.f || 0) - (a.f || 0) || a.o - b.o);
  }

  // Entries whose text starts with `prefix` and is longer than it, most frequent first.
  continuations(prefix, limit = 24) {
    if (!this.textList) this.textList = [...this.entries].sort((a, b) => (a.text < b.text ? -1 : a.text > b.text ? 1 : 0));
    const list = this.textList;
    let lo = 0;
    let hi = list.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (list[mid].text < prefix) lo = mid + 1; else hi = mid;
    }
    const out = [];
    for (let i = lo; i < list.length && list[i].text.startsWith(prefix); i++) {
      if (list[i].text !== prefix) out.push(list[i]);
    }
    return out.sort((a, b) => (b.f || 0) - (a.f || 0) || a.o - b.o).slice(0, limit);
  }

  // Exact key matches first, then completions (shortest key, then frequency/file order).
  lookup(key, limit = 30) {
    if (!key) return [];
    const out = [...(this.index.get(key) || [])];
    if (out.length < limit) {
      const keys = this.sortedKeys;
      let lo = 0;
      let hi = keys.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (keys[mid] < key) lo = mid + 1; else hi = mid;
      }
      const near = [];
      for (let i = lo; i < keys.length && keys[i].startsWith(key) && near.length < 3000; i++) {
        if (keys[i] !== key) near.push(keys[i]);
      }
      near.sort((a, b) => a.length - b.length || (this.index.get(b)[0].f || 0) - (this.index.get(a)[0].f || 0) || this.index.get(a)[0].o - this.index.get(b)[0].o);
      for (const k of near) out.push(...this.index.get(k));
    }
    return [...new Set(out)].slice(0, limit);
  }
}
