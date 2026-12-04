// One-time migration: shrink every existing avatar to 64x64 JPEG and point crew_profiles.avatar at the new file.
//
// Setup (in an empty folder on your own machine, Node 18+):
//   npm init -y
//   npm i @supabase/supabase-js sharp
//
// Run (service role key = Supabase Dashboard > Project Settings > API. Keep it secret: never put it in the app):
//   SUPABASE_URL=https://xxxx.supabase.co SUPABASE_SERVICE_ROLE_KEY=... node migrate-avatars.mjs --dry-run
//   SUPABASE_URL=https://xxxx.supabase.co SUPABASE_SERVICE_ROLE_KEY=... node migrate-avatars.mjs
//   Add --delete-old to the real run to also delete each old full-size file once its profile points at the new one.
//   Without it the old files are kept (they are no longer referenced; storage is tiny, so keeping them is harmless).
//
// Safe to re-run: files already ending in -64.jpg are skipped.

import { createClient } from '@supabase/supabase-js';
import sharp from 'sharp';

const SUPABASE_URL = process.env.SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY first.');
  process.exit(1);
}

const SIZE = 64; // keep in sync with AVATAR_SIZE in App.js
const QUALITY = 70;
const BUCKET = 'avatars';
const MARKER = `/storage/v1/object/public/${BUCKET}/`;
const DRY = process.argv.includes('--dry-run');
const DELETE_OLD = process.argv.includes('--delete-old');

const supabase = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

const pathFromUrl = (url) => {
  const i = url ? url.indexOf(MARKER) : -1;
  return i >= 0 ? decodeURIComponent(url.slice(i + MARKER.length).split('?')[0]) : null;
};

async function fetchAllRows() {
  const rows = [];
  for (let from = 0; ; from += 500) {
    const { data, error } = await supabase
      .from('crew_profiles')
      .select('id, user_id, avatar')
      .not('avatar', 'is', null)
      .order('id')
      .range(from, from + 499);
    if (error) throw error;
    rows.push(...data);
    if (data.length < 500) break;
  }
  return rows;
}

const rows = await fetchAllRows();
console.log(`${rows.length} profiles with an avatar${DRY ? ' (dry run, nothing will be changed)' : ''}\n`);

let converted = 0, skipped = 0, failed = 0, bytesBefore = 0, bytesAfter = 0;
const oldPaths = [];

for (const row of rows) {
  const oldPath = pathFromUrl(row.avatar);
  if (!oldPath) { console.log(`skip  #${row.id}: not a ${BUCKET} bucket URL`); skipped++; continue; }
  if (oldPath.endsWith('-64.jpg')) { skipped++; continue; }

  try {
    const { data: blob, error: dlError } = await supabase.storage.from(BUCKET).download(oldPath);
    if (dlError) throw dlError;
    const input = Buffer.from(await blob.arrayBuffer());

    const output = await sharp(input)
      .rotate() // apply EXIF orientation
      .resize(SIZE, SIZE, { fit: 'cover', position: 'centre' })
      .jpeg({ quality: QUALITY, mozjpeg: true })
      .toBuffer();

    bytesBefore += input.length;
    bytesAfter += output.length;
    console.log(`${DRY ? 'would convert' : 'convert'}  #${row.id}  ${(input.length / 1024).toFixed(0)} KB -> ${(output.length / 1024).toFixed(1)} KB`);

    if (!DRY) {
      const newPath = `${row.user_id || 'migrated'}/${Date.now()}-64.jpg`;
      const { error: upError } = await supabase.storage.from(BUCKET).upload(newPath, output, {
        contentType: 'image/jpeg',
        cacheControl: '31536000',
        upsert: false,
      });
      if (upError) throw upError;

      const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(newPath);
      const { error: dbError } = await supabase.from('crew_profiles').update({ avatar: pub.publicUrl }).eq('id', row.id);
      if (dbError) {
        await supabase.storage.from(BUCKET).remove([newPath]); // undo the upload
        throw dbError;
      }
      oldPaths.push(oldPath);
    }
    converted++;
  } catch (e) {
    console.error(`FAIL  #${row.id}: ${e.message}`);
    failed++;
  }
}

if (DELETE_OLD && !DRY && oldPaths.length) {
  const { error } = await supabase.storage.from(BUCKET).remove(oldPaths);
  console.log(error ? `\nCould not delete old files: ${error.message}` : `\nDeleted ${oldPaths.length} old files`);
} else if (!DRY && oldPaths.length) {
  console.log(`\n${oldPaths.length} old files kept (no longer referenced). Use --delete-old on the run itself to remove them.`);
}

console.log(`\nDone. converted=${converted} skipped=${skipped} failed=${failed}`);
if (converted) console.log(`Total ${(bytesBefore / 1024 / 1024).toFixed(2)} MB -> ${(bytesAfter / 1024 / 1024).toFixed(2)} MB`);
