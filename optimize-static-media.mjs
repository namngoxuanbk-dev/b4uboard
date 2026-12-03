import {createHash} from 'node:crypto';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';

// Preserve the source templates while making the web build cache each image separately.
const output = 'dist/web/media';
mkdirSync(output, {recursive: true});
const written = new Set();
const images = /data:image\/(webp|jpeg|png|avif|gif);base64,([A-Za-z0-9+/=]+)/g;
for (const file of ['dist/index.html', 'dist/web/campus-motion.css', 'dist/web/campus-spectrum.css']) {
  const prefix = file.endsWith('.css') ? './media/' : './web/media/';
  let source = readFileSync(file, 'utf8').replace(images, (_, extension, payload) => {
    const bytes = Buffer.from(payload, 'base64');
    const name = createHash('sha256').update(bytes).digest('hex').slice(0, 24) + '.' + extension;
    if (!written.has(name)) {
      writeFileSync(output + '/' + name, bytes);
      written.add(name);
    }
    return prefix + name;
  });
  if (file.endsWith('.html')) {
    source = source.replace(
      /<img\b[^>]*src="\.\/web\/media\/[^>]+>/g,
      tag => tag.replace(/\s+(?:loading|decoding)="[^"]*"/g, '').replace('<img', '<img loading="lazy" decoding="async"'),
    );
  }
  writeFileSync(file, source);
}
