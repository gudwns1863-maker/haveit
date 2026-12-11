// 해브잇 데이터 저장소
// - 서버 설정(config.js)이 비어 있으면 이 기기에만 저장해요.
// - 설정이 있으면 Supabase에 저장하고, 같은 가족끼리 실시간으로 함께 봐요.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

const LS = 'haveit-v1', OUT = 'haveit-outbox';
const KINDS = ['item', 'shop', 'skip', 'code', 'meta', 'photo'];
const empty = () => Object.fromEntries(KINDS.map(k => [k, {}]));

export const S = {
  cloud: false,        // 서버에 연결됐나요?
  configured: !!(SUPABASE_URL && SUPABASE_ANON_KEY),
  docs: empty(),       // kind -> id -> data
  family: null,        // {id,name,code,members:[{me,name}]}
  onChange: () => {},
  onFamily: () => {},
};

let sb = null, chan = null, hid = null, outbox = [], flushing = false, retry = null;

/* 이 기기 저장 */
function saveLocal() {
  try { localStorage.setItem(LS, JSON.stringify({ hid, docs: S.docs, family: S.family })); } catch (e) {}
}
function saveOutbox() {
  try { localStorage.setItem(OUT, JSON.stringify(outbox)); } catch (e) {}
}
S.load = () => {
  try {
    const j = JSON.parse(localStorage.getItem(LS) || 'null');
    if (j) { hid = j.hid || null; S.family = j.family || null; for (const k of KINDS) S.docs[k] = (j.docs && j.docs[k]) || {}; }
    outbox = JSON.parse(localStorage.getItem(OUT) || '[]');
  } catch (e) {}
};

/* 쓰기: 화면에는 바로 반영하고, 서버에는 차례대로 보내요 */
S.put = (kind, data) => {
  S.docs[kind][data.id] = JSON.parse(JSON.stringify(data));
  saveLocal(); queue({ op: 'put', kind, id: data.id, data: S.docs[kind][data.id] });
};
S.del = (kind, id) => {
  delete S.docs[kind][id];
  saveLocal(); queue({ op: 'del', kind, id });
};
function queue(o) {
  outbox = outbox.filter(x => !(x.kind === o.kind && x.id === o.id)).concat(o);
  saveOutbox(); flush();
}
async function flush() {
  if (!sb || !hid || flushing) return;
  flushing = true;
  try {
    while (outbox.length) {
      const o = outbox[0];
      const r = o.op === 'put'
        ? await sb.from('docs').upsert({ household_id: hid, kind: o.kind, id: o.id, data: o.data, updated_at: new Date().toISOString() })
        : await sb.from('docs').delete().match({ household_id: hid, kind: o.kind, id: o.id });
      if (r.error) throw r.error;
      if (outbox[0] === o) outbox.shift();
      saveOutbox();
    }
  } catch (e) {
    clearTimeout(retry); retry = setTimeout(flush, 8000);
  } finally { flushing = false; }
}
addEventListener('online', () => flush());

/* 서버 연결 */
S.init = async () => {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !window.supabase) return false;
  try {
    sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true } });
    let { data: { session } } = await sb.auth.getSession();
    if (!session) {
      const r = await sb.auth.signInAnonymously();
      if (r.error) throw r.error;
      session = r.data.session;
    }
    S.uid = session && session.user ? session.user.id : null;
    const { data: fam, error } = await sb.rpc('ensure_household');
    if (error) throw error;
    await setFamily(fam);
    S.cloud = true;
    addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') pull().then(() => S.onChange()); });
    return true;
  } catch (e) {
    console.warn('서버 연결 실패', e);
    return false;
  }
};

async function setFamily(fam) {
  const first = hid === null;
  if (hid && hid !== fam.id) {
    // 다른 가족으로 바뀌었어요: 이 기기에 남은 예전 기록은 버리고 새로 받아요.
    S.docs = empty(); outbox = []; saveOutbox();
  }
  hid = fam.id; S.family = fam;
  if (first) {
    // 처음 연결: 연결 전에 이 기기에서 적어 둔 것을 모두 올려요.
    for (const k of KINDS) for (const id in S.docs[k]) outbox.push({ op: 'put', kind: k, id, data: S.docs[k][id] });
    saveOutbox();
  }
  await flush();
  await pull();
  listen();
  saveLocal(); S.onFamily();
}

async function pull() {
  if (!sb || !hid) return;
  const all = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb.from('docs').select('kind,id,data').eq('household_id', hid).range(from, from + 999);
    if (error) return;
    all.push(...data);
    if (data.length < 1000) break;
  }
  const d = empty();
  for (const r of all) if (d[r.kind]) d[r.kind][r.id] = r.data;
  // 아직 서버에 못 보낸 내 변경은 그대로 둬요.
  for (const o of outbox) { if (o.op === 'put') d[o.kind][o.id] = o.data; else delete d[o.kind][o.id]; }
  S.docs = d; saveLocal();
}

function listen() {
  if (chan) sb.removeChannel(chan);
  chan = sb.channel('family-' + hid)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'docs', filter: 'household_id=eq.' + hid }, p => {
      const r = p.eventType === 'DELETE' ? p.old : p.new;
      if (!r || r.household_id !== hid || !S.docs[r.kind]) return;
      if (outbox.some(o => o.kind === r.kind && o.id === r.id)) return; // 내 변경이 더 최신이에요
      if (p.eventType === 'DELETE') delete S.docs[r.kind][r.id]; else S.docs[r.kind][r.id] = r.data;
      saveLocal(); S.onChange();
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'members', filter: 'household_id=eq.' + hid }, () => S.refreshFamily())
    .subscribe();
}

/* 가족 */
async function call(fn, args) {
  if (!sb) throw new Error('offline');
  await flush();
  const { data, error } = await sb.rpc(fn, args);
  if (error) throw error;
  return data;
}
S.refreshFamily = async () => { try { const f = await call('ensure_household'); S.family = f; saveLocal(); S.onFamily(); } catch (e) {} };
S.join = async code => { const f = await call('join_household', { p_code: code }); await setFamily(f); S.onChange(); return f; };
S.leave = async () => { const f = await call('leave_household'); await setFamily(f); S.onChange(); return f; };
S.rename = async name => { const f = await call('set_nickname', { p_name: name }); S.family = f; saveLocal(); S.onFamily(); };
S.renameFamily = async name => { const f = await call('set_family_name', { p_name: name }); S.family = f; saveLocal(); S.onFamily(); };
S.newCode = async () => { const f = await call('new_invite_code'); S.family = f; saveLocal(); S.onFamily(); };
/* 휴대폰 알림 */
S.vapid = async () => { const { data, error } = await sb.rpc('vapid_public'); if (error) throw error; return data; };
S.savePush = async o => { const { error } = await sb.rpc('push_save', o); if (error) throw error; };
S.removePush = async endpoint => { if (sb) await sb.rpc('push_remove', { p_endpoint: endpoint }); };
S.deleteMe = async () => { await call('delete_me'); await sb.auth.signOut(); localStorage.removeItem(LS); localStorage.removeItem(OUT); };

/* 사진 읽기 (서버의 ask 함수가 Claude에게 물어봐요) */
async function shrink(f, max = 1568) {
  const bmp = await createImageBitmap(f);
  const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close && bmp.close();
  return { media_type: 'image/jpeg', data: c.toDataURL('image/jpeg', 0.85).split(',')[1] };
}
S.ai = async (prompt, { images = [], tier = 'default' } = {}) => {
  if (!sb) throw { code: 'offline' };
  const imgs = await Promise.all(images.slice(0, 4).map(f => shrink(f)));
  const { data, error } = await sb.functions.invoke('ask', { body: { prompt, images: imgs, tier } });
  if (error) {
    let st = error.context && error.context.status;
    throw { code: st === 429 ? 'rate_limited' : 'failed' };
  }
  if (!data || typeof data.text !== 'string') throw { code: 'failed' };
  return data;
};
