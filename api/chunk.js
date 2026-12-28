export const config = { api: { bodyParser: false } };
import formidable from 'formidable';
import fs from 'fs';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ ok: false, msg: 'Sirf POST chalega' });

  const token = process.env.TELEGRAM_TOKEN || process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID || "-1003847641214";
  if (!token) return res.status(500).json({ ok: false, msg: 'Token nahi mila' });

  try {
    const form = formidable({ maxFileSize: 4 * 1024 * 1024 });
    const [fields, files] = await new Promise((resolve, reject) => {
      form.parse(req, (err, f, fl) => err ? reject(err) : resolve([f, fl]));
    });
    const get = (v) => Array.isArray(v) ? v[0] : v || '';
    const titleRaw = String(get(fields.title) || '');
    const title = titleRaw.toLowerCase();
    const category = String(get(fields.category) || 'normal').toLowerCase();
    const isReporter = String(get(fields.isReporter) || '') === 'yes';
    const index = String(get(fields.index) || '0');
    const total = String(get(fields.total) || '1');
    const videoId = String(get(fields.videoId) || '');

    // ===== 4 SENSOR - SIRF PEHLE TUKDE PAR =====
    if (index === '0') {
      const copyrightWords = ['tseries', 'sony', 'zee', 'star plus', 'netflix', 'bollywood movie', 'full movie'];
      for (const w of copyrightWords) {
        if (title.includes(w)) return res.status(400).json({ ok: false, sensor: 1, msg: 'Copyright video nahi chalegi - Kisi aur ka gana / film hai' });
      }
      const watermarkWords = ['tiktok', 'youtube', 'instagram reels', 'watermark', 'made by', 'credit:'];
      for (const w of watermarkWords) {
        if (title.includes(w)) return res.status(400).json({ ok: false, sensor: 2, msg: 'Watermark wali video nahi chalegi - Kisi aur ka naam / logo hai' });
      }
      const gandiWords = ['adult', 'xxx', 'porn', 'nude', 'sex'];
      let isGandi = false;
      for (const w of gandiWords) { if (title.includes(w)) isGandi = true; }
      if (isGandi && !isReporter) return res.status(400).json({ ok: false, sensor: 3, msg: 'Gandi video nahi chalegi - Aam aadmi gandi video nahi daal sakta' });
      if (isReporter && isGandi) return res.status(400).json({ ok: false, sensor: 4, msg: 'Reporter sirf News wali video daal sakta hai - Gandi wali nahi' });
    }

    const chunkFile = files.chunk?.[0] || files.chunk;
    if (!chunkFile) return res.status(400).json({ ok: false, msg: 'Tukda nahi mila' });

    const buffer = fs.readFileSync(chunkFile.filepath);
    const blob = new Blob([buffer], { type: 'application/octet-stream' });
    const fd = new FormData();
    fd.append('chat_id', chatId);
    fd.append('caption', 'BF-TUKDA|' + videoId + '|' + index + '/' + total + '|' + titleRaw.slice(0, 100));
    fd.append('document', blob, 'tukda-' + index + '.bin');

    const tgRes = await fetch('https://api.telegram.org/bot' + token + '/sendDocument', { method: 'POST', body: fd });
    const tgData = await tgRes.json();
    if (!tgData.ok) return res.status(500).json({ ok: false, msg: 'Tukda godam me nahi gaya', detail: tgData });

    return res.status(200).json({ ok: true, index: Number(index), file_id: tgData.result.document.file_id, message_id: tgData.result.message_id });
  } catch (err) {
    return res.status(500).json({ ok: false, msg: 'Error aa gaya', error: String(err) });
  }
}
